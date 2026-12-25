import { CLOUD, deriveUrls } from './cloudConfig.js';
import { describeFailure } from './CloudAuth.js';
import { keepTrying } from './retry.js';
import { clientWrites } from './WriteQueue.js';
import { playerNameFailure } from './playerName.js';

/**
 * SyncEngine transport over the Neon Data API (PostgREST).
 *
 * Every request carries the signed-in user's JWT and nothing else. There is no
 * service key in this bundle and no server of ours in the path — the database's
 * row-level security decides what each request can touch, so the worst a stolen
 * copy of this code can do is ask the database questions it will refuse.
 *
 * Deliberately no Node runtime to keep alive: the only moving parts are Neon's
 * own, which is what makes this survive a platform bumping its runtime versions
 * underneath us.
 */

const BYTEA_PREFIX = '\\x';

/**
 * How many chunks one request fetches or sends. The Data API won't answer
 * with more than 10 MB at once (reported directly, opening a world: "Cloud
 * request failed 400 … response is too large max 10485760 bytes"), and a
 * world fetched in one request outgrows that. A hundred chunks is a few MB
 * even at the biggest chunks seen; a page still refused as too large is
 * halved and asked for again.
 */
const CHUNK_PAGE = 100;
const PARALLEL_PAGE = 40;

/** Postgres `bytea` crosses JSON as a hex string, both directions. */
export function bytesToHex(bytes) {
  let out = BYTEA_PREFIX;
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

// Digit value by char code: the world's chunks are megabytes of hex, and a
// parseInt per byte was seconds of a phone's time.
const HEX = new Uint8Array(128);
for (let i = 0; i < 10; i++) HEX[48 + i] = i;
for (let i = 0; i < 6; i++) { HEX[97 + i] = 10 + i; HEX[65 + i] = 10 + i; }

export function hexToBytes(hex) {
  const body = hex.startsWith(BYTEA_PREFIX) ? hex.slice(2) : hex;
  const out = new Uint8Array(body.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = (HEX[body.charCodeAt(i * 2)] << 4) | HEX[body.charCodeAt(i * 2 + 1)];
  return out;
}

export class NeonTransport {
  /** @param auth a CloudAuth — asked for a fresh token on every request. */
  constructor(auth, { baseUrl = deriveUrls().dataApi, writeQueue = clientWrites, atomicSaves = CLOUD.atomicSaves } = {}) {
    this.auth = auth;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.playerId = null;
    this.writeQueue = writeQueue;
    this.atomicSaves = atomicSaves;
  }

  /**
   * One Data API call, asked again while the database is waking.
   *
   * The token is fetched once, outside the retry: `accessToken` does its own
   * waiting, and nesting the two would turn a genuinely dead service into
   * sixteen attempts and a quarter of a minute of a spinner.
   */
  async request(path, { method = 'GET', body, prefer } = {}) {
    const token = await this.auth.accessToken();
    if (!token) throw new Error('Sign in to sync worlds to the cloud.');
    try {
      return await keepTrying(() => this.send(path, { method, body, prefer, token }));
    } catch (err) {
      // The Data API can turn down a token our own clock still trusted — see
      // CloudAuth.invalidateToken for why that happens even though
      // accessToken() refreshes ahead of its own known expiry. That is worth
      // exactly one clean retry, forced past whatever handed out the dead
      // token, before this becomes a "your session expired" the player has
      // to act on: the difference between an autosave that quietly recovers
      // and one that stops syncing until the tab reloads.
      if (err.expiredToken && this.auth.invalidateToken) {
        this.auth.invalidateToken();
        const freshToken = await this.auth.accessToken().catch(() => null);
        if (freshToken && freshToken !== token) {
          try {
            return await keepTrying(() => this.send(path, { method, body, prefer, token: freshToken }));
          } catch (err2) {
            console.error('[duilt] data request failed after token refresh', method, path, err2);
            if (!err2.detail) err2.detail = describeFailure(err2, `${method} ${path.split('?')[0]}`);
            throw err2;
          }
        }
      }
      // Same reasoning as the token call: the readable sentence goes on the
      // card, the technical one folds up underneath it.
      console.error('[duilt] data request failed', method, path, err);
      if (!err.detail) err.detail = describeFailure(err, `${method} ${path.split('?')[0]}`);
      throw err;
    }
  }

  async send(path, { method, body, prefer, token }) {
    if (method !== 'GET' && method !== 'HEAD') {
      return this.writeQueue.run(() => this.sendNow(path, { method, body, prefer, token }));
    }
    return this.sendNow(path, { method, body, prefer, token });
  }

  async sendNow(path, { method, body, prefer, token }) {
    const headers = { Authorization: `Bearer ${token}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;

    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      // The status rides along on the error: without it the retry cannot tell
      // "not ready yet" from "no, and it will still be no in a second".
      const err = new Error(describeError(res.status, detail));
      err.status = res.status;
      // PostgREST's own JWT plugin answers an expired token with a 400, not
      // a 401 — this is the one shape worth a token refresh and a retry
      // rather than being taken as the database simply saying no.
      err.expiredToken = isExpiredJwtResponse(res.status, detail);
      // Too much in one go, asked or sent: a smaller page will do.
      err.tooLarge = res.status === 413 || /too large/i.test(detail);
      throw err;
    }
    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  /**
   * Finds or creates this account's player row. Everything else hangs off it,
   * and RLS resolves ownership through it, so it has to exist before any write.
   */
  async ensurePlayer() {
    const me = this.auth.summary();
    if (!me) throw new Error('Sign in to sync worlds to the cloud.');
    // Found for one account, it is never the answer for the next one signed in here.
    if (this.playerId && this.playerFor === me.id) return this.playerId;
    this.playerId = null;
    this.playerFor = me.id;

    const existing = await this.request(`/players?select=id&limit=1`);
    if (existing?.length) {
      this.playerId = existing[0].id;
      return this.playerId;
    }

    // device_key records which browser a cloud account was first opened from.
    const created = await this.request('/players', {
      method: 'POST',
      prefer: 'return=representation',
      body: [{
        // Unique in the table, so it carries the account too: a second
        // account on the same phone was refused its row with a 409 (owner,
        // 18 November), and every list and save after that failed.
        device_key: `${deviceKey()}:${me.id}`,
        auth_user_id: me.id,
        display_name: me.name || me.email || null,
      }],
    });
    this.playerId = created[0].id;
    return this.playerId;
  }

  async listWorlds() {
    await this.ensurePlayer();
    const rows = await this.request(
      '/worlds?select=id,name,mode,battle:duilt->battle,block_count,revision,updated_at&deleted_at=is.null&order=updated_at.desc',
    );
    return (rows || []).map((r) => ({
      id: r.id,
      name: r.name,
      mode: r.mode,
      battle: Boolean(r.battle),
      blockCount: r.block_count,
      revision: Number(r.revision),
      updatedAt: Date.parse(r.updated_at),
    }));
  }

  /**
   * Upserts the world row and only the chunks SyncEngine says changed. A world
   * the size of the current one is ~16 chunks; editing one corner uploads one.
   */
  async pushWorld({ worldId, meta, chunks }) {
    if (this.atomicSaves) {
      try { return await this.pushWorldAtomic({ worldId, meta, chunks }); }
      // A database without 0006 has no such functions: saved the older way.
      // Asked again at the next save, so an open tab follows once it is there.
      catch (err) { if (!isMissingThing(err)) throw err; }
    }
    const playerId = await this.ensurePlayer();
    const now = new Date().toISOString();

    await this.request('/worlds?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: [{
        id: worldId,
        player_id: playerId,
        name: meta.name,
        mode: meta.mode,
        // Both NOT NULL, written for a game that only ever had fixed-size
        // worlds. An endless one has no size at all — see World's own
        // notes on why — so it sends 0. Nothing else ever produces that
        // value: even the smallest Creative world is 64×64. pullWorld reads
        // it back as the mark of an endless row.
        size_x: meta.sizeX ?? 0,
        size_z: meta.sizeZ ?? 0,
        height: meta.height,
        spawn: meta.spawn ?? null,
        economy: meta.economy ?? {},
        // Small enough to ride along in the metadata, and useless apart from
        // it: restoring a Duilt world without its bag and buildings is a
        // blank map. See migrations/0003 — this used to be nested inside
        // `economy` for lack of a column, which is how it once went missing
        // from the request body entirely without anything noticing.
        duilt: meta.duilt ?? null,
        // An endless world has no size — see World's own notes on why — so
        // it carries the seed it regenerates from instead. See migrations/0003.
        world_gen: meta.worldGen ?? null,
        block_count: meta.blockCount ?? 0,
        revision: meta.revision ?? 1,
        updated_at: now,
        // No deleted_at: a save never undoes a delete. It used to send null
        // here, so a late save — an upload left over from a dropped
        // connection, another tab still open — quietly brought a world you
        // had deleted back to your list as if it were new.
      }],
    });

    // In batches, as the chunks come back in pages (see CHUNK_PAGE): a world
    // saved whole, or with much changed, is more than one request takes.
    const rows = chunks.map((c) => ({
      world_id: worldId,
      cx: c.cx,
      cz: c.cz,
      rle: bytesToHex(c.bytes),
      revision: meta.revision ?? 1,
      updated_at: now,
    }));
    await inPages(rows.length, (from, size) => this.request('/world_chunks?on_conflict=world_id,cx,cz', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: rows.slice(from, from + size),
    }).then(() => size));
    return { revision: meta.revision ?? 1 };
  }

  /** Staged diffs are invisible until a revision-checked transaction publishes them. */
  async pushWorldAtomic({ worldId, meta, chunks }) {
    await this.ensurePlayer();
    if (!Number.isSafeInteger(meta.revision) || meta.revision < 1) throw new TypeError('Atomic saving requires the next known world revision.');
    const saveId = crypto.randomUUID();
    const begun = await this.request('/rpc/begin_world_save', {
      method: 'POST', body: {
        p_save_id: saveId, p_world_id: worldId, p_expected_revision: meta.revision - 1, p_expected_chunks: chunks.length,
        p_metadata: {
          name: meta.name, mode: meta.mode, size_x: meta.sizeX ?? 0, size_z: meta.sizeZ ?? 0, height: meta.height,
          spawn: meta.spawn ?? null, economy: meta.economy ?? {}, duilt: meta.duilt ?? null,
          world_gen: meta.worldGen ?? null, block_count: meta.blockCount ?? 0,
        },
      },
    });
    if (begun?.committed) return { revision: Number(begun.revision) };
    const rows = chunks.map(c => ({ cx: c.cx, cz: c.cz, rle: bytesToHex(c.bytes) }));
    await inPages(rows.length, (from, size) => this.request('/rpc/stage_world_save', {
      method: 'POST', body: { p_save_id: saveId, p_chunks: rows.slice(from, from + size) },
    }).then(() => size));
    // keepTrying reuses this exact save ID if the committed response is lost.
    const committed = await this.request('/rpc/commit_world_save', { method: 'POST', body: { p_save_id: saveId } });
    const revision = Number(committed?.revision);
    if (revision !== meta.revision) throw new Error('The account did not confirm the expected save revision.');
    return { revision };
  }

  /**
   * Every page at once, a few in flight: a big world's chunks are several MB
   * and one page after another left the loading bar parked for half a minute.
   * The cheap key list says how many pages there are. Any failure returns
   * null and the caller goes back to one page at a time.
   */
  async pullChunkPagesTogether(worldId) {
    try {
      const at = (i) => this.request(`/world_chunks?select=cx,cz,rle&world_id=eq.${worldId}&order=cx.asc,cz.asc&limit=${PARALLEL_PAGE}&offset=${i * PARALLEL_PAGE}`);
      const first = await at(0);
      // A small world is that one request.
      if (!Array.isArray(first)) return null;
      if (first.length < PARALLEL_PAGE) return first;
      const keys = await this.request(`/world_chunks?select=cx,cz&world_id=eq.${worldId}&order=cx.asc,cz.asc`);
      if (!Array.isArray(keys)) return null;
      const pages = Math.ceil(keys.length / PARALLEL_PAGE);
      const got = [first];
      let next = 1;
      const lane = async () => {
        while (next < pages) { const i = next++; got[i] = await at(i); }
      };
      await Promise.all(Array.from({ length: Math.min(4, pages - 1) }, lane));
      const rows = got.flat().filter(Boolean);
      return rows.length === keys.length ? rows : null;
    } catch { return null; }
  }

  // ---- who has a world open (migrations/0007, storage/WorldSession.js) ----
  // Each returns undefined once the table has turned out to be missing, so a
  // database without 0007 behaves as before.

  sessionsMissing(err) {
    if (err?.status === 404 || /world_sessions|PGRST20[05]|42P01/.test(err?.message ?? '')) { this.noSessions = true; return true; }
    return false;
  }

  async readWorldSession(worldId) {
    if (this.noSessions) return undefined;
    try {
      const rows = await this.request(`/world_sessions?select=session_id,device,seen_at&world_id=eq.${worldId}&limit=1`);
      return rows?.[0] ?? null;
    } catch (err) { if (this.sessionsMissing(err)) return undefined; throw err; }
  }

  async claimWorldSession(worldId, { sessionId, device }) {
    if (this.noSessions) return undefined;
    const playerId = await this.ensurePlayer();
    try {
      await this.request('/world_sessions?on_conflict=world_id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
        body: [{ world_id: worldId, player_id: playerId, session_id: sessionId, device, seen_at: new Date().toISOString() }],
      });
      return true;
    } catch (err) { if (this.sessionsMissing(err)) return undefined; throw err; }
  }

  /** true: still this session's; false: another session has it now. */
  async touchWorldSession(worldId, sessionId) {
    if (this.noSessions) return undefined;
    try {
      const rows = await this.request(`/world_sessions?world_id=eq.${worldId}&session_id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'PATCH', prefer: 'return=representation', body: { seen_at: new Date().toISOString() },
      });
      return Array.isArray(rows) && rows.length > 0;
    } catch (err) { if (this.sessionsMissing(err)) return undefined; throw err; }
  }

  async releaseWorldSession(worldId, sessionId) {
    if (this.noSessions) return undefined;
    try {
      await this.request(`/world_sessions?world_id=eq.${worldId}&session_id=eq.${encodeURIComponent(sessionId)}`, { method: 'DELETE', prefer: 'return=minimal' });
      return true;
    } catch (err) { if (this.sessionsMissing(err)) return undefined; throw err; }
  }

  // ---- account deletion (migrations/0009) ----------------------------------

  /**
   * What "Delete my account" would remove, counted and not deleted
   * (`delete_my_account_data(p_dry_run := true)`). Returns undefined when the
   * database has no such function yet, so the panel hides the button.
   */
  async accountDeletePreview() {
    if (this.noAccountDelete) return undefined;
    try {
      return await this.request('/rpc/delete_my_account_data', { method: 'POST', body: { p_dry_run: true } });
    } catch (err) { if (isMissingThing(err)) { this.noAccountDelete = true; return undefined; } throw err; }
  }

  /** Deletes every world, chunk and row this account owns. The database checks whose JWT it is. */
  async deleteAccountData() {
    if (this.noAccountDelete) throw new Error('This database cannot delete accounts yet.');
    const counts = await this.request('/rpc/delete_my_account_data', { method: 'POST', body: { p_dry_run: false } });
    // The player row is gone: a later sign-in makes a new one.
    this.playerId = null;
    return counts;
  }

  // ---- chosen player name (migrations/0010) ---------------------------------
  // Each returns undefined once the functions turn out to be missing, so a
  // database without 0010 behaves as before and the panel hides the name UI.

  /** The chosen name, null when there is none yet, undefined when the database has no names. */
  async getPlayerName() {
    if (this.noNames) return undefined;
    try {
      return (await this.request('/rpc/my_player_name', { method: 'POST', body: {} })) ?? null;
    } catch (err) { if (isMissingThing(err)) { this.noNames = true; return undefined; } throw err; }
  }

  /** Whether nobody else has this name (case ignored). undefined when unsupported. */
  async playerNameAvailable(name) {
    if (this.noNames) return undefined;
    try {
      return await this.request('/rpc/player_name_available', { method: 'POST', body: { p_name: name } });
    } catch (err) { if (isMissingThing(err)) { this.noNames = true; return undefined; } throw err; }
  }

  /** Claims or changes the name. Throws an error carrying `reason`: taken, invalid, signin, other. */
  async claimPlayerName(name) {
    if (this.noNames) throw new Error('This database cannot store player names yet.');
    try {
      return await this.request('/rpc/claim_player_name', { method: 'POST', body: { p_name: name } });
    } catch (err) {
      const f = playerNameFailure(err);
      throw Object.assign(new Error(f.message), { reason: f.reason, status: err.status, cause: err });
    }
  }

  async pullTemplates() {
    await this.ensurePlayer();
    return (await this.request('/templates?select=*&order=created_at.asc')) ?? [];
  }

  async pullWorld(worldId, attempt = 0) {
    await this.ensurePlayer();
    const worlds = await this.request(`/worlds?select=*&id=eq.${worldId}&deleted_at=is.null&limit=1`);
    if (!worlds?.length) return null;
    const w = worlds[0];
    // A page at a time (see CHUNK_PAGE), in a fixed order so no page skips
    // or repeats a chunk.
    let rows = await this.pullChunkPagesTogether(worldId);
    if (!rows) {
      rows = [];
      await inPages(Infinity, async (from, size) => {
        const page = await this.request(`/world_chunks?select=cx,cz,rle&world_id=eq.${worldId}&order=cx.asc,cz.asc&limit=${size}&offset=${from}`);
        rows.push(...(page ?? []));
        return (page?.length ?? 0) < size ? null : size;
      });
    }
    if (this.atomicSaves) {
      const after = await this.request(`/worlds?select=revision&id=eq.${worldId}&deleted_at=is.null&limit=1`);
      if (!after?.length || Number(after[0].revision) !== Number(w.revision)) {
        if (attempt < 2) return this.pullWorld(worldId, attempt + 1);
        const error = new Error('That world changed while it was opening. Try opening it again.');
        error.status = 409;
        throw error;
      }
    }
    // migrations/0003 gave duilt and an endless world's seed their own
    // columns. A row saved before that migration ran has them nested inside
    // `economy` instead — the shape pushWorld used to write, and the only
    // shape some real, already-played rows will ever have, since nothing
    // rewrites a row that is never re-saved. Reading only the new columns
    // for such a row silently came back empty: not "this world has no bag,"
    // but "the two-year settlement in it does, and this doesn't know where
    // to look." Falling back here is what pullWorld should have done from
    // the day the columns were added.
    const legacy = w.economy && typeof w.economy === 'object' ? w.economy : {};
    return {
      meta: {
        id: w.id,
        name: w.name,
        mode: w.mode,
        // The sentinel pushWorld writes for an endless world; nothing else
        // can produce a real 0, since even the smallest fixed world is
        // 64×64, so it reads back as "no size" rather than as a real one.
        sizeX: w.size_x || null,
        sizeZ: w.size_z || null,
        height: w.height,
        spawn: w.spawn,
        economy: legacy.economy ?? w.economy ?? {},
        duilt: w.duilt ?? legacy.duilt ?? null,
        worldGen: w.world_gen ?? legacy.worldGen ?? null,
        blockCount: w.block_count,
        revision: Number(w.revision),
      },
      chunks: (rows || []).map((r) => ({ cx: r.cx, cz: r.cz, bytes: hexToBytes(r.rle) })),
    };
  }

  /**
   * Soft delete. The row stays so a mistaken tap is recoverable, and the chunks
   * go immediately because they are the bulk of the storage.
   */
  async deleteWorld(worldId) {
    await this.ensurePlayer();
    if (this.atomicSaves) {
      const rows = await this.request(`/worlds?select=revision&id=eq.${worldId}&deleted_at=is.null&limit=1`);
      if (!rows?.length) return;
      try {
        await this.request('/rpc/delete_world_atomic', { method: 'POST', body: { p_world_id: worldId, p_expected_revision: Number(rows[0].revision) } });
        return;
      } catch (err) { if (!isMissingThing(err)) throw err; }
    }
    await this.request(`/worlds?id=eq.${worldId}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: { deleted_at: new Date().toISOString() },
    });
    await this.request(`/world_chunks?world_id=eq.${worldId}`, { method: 'DELETE', prefer: 'return=minimal' });
  }

  /**
   * Progression is per account, not per world, so it is written on its own.
   *
   * `snapshot` is GamificationEngine.toJSON() — the same shape loadJSON()
   * reads back. `xp`/`level`/`streak_count`/`last_play_date`/`achievements`
   * are pulled out into their own columns too, so the row stays directly
   * queryable, but `stats` carries the whole thing: that's what pullProgression
   * hands back verbatim, so a restore gets everything an achievement check
   * depends on (totalBlocksBroken, distinct types placed, template counts —
   * not only the headline xp/level/achievements numbers).
   */
  async pushProgression(snapshot) {
    const playerId = await this.ensurePlayer();
    await this.request('/progression?on_conflict=player_id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: [{
        player_id: playerId,
        xp: snapshot.xp ?? 0,
        level: snapshot.level ?? 1,
        streak_count: snapshot.streakCount ?? 0,
        last_play_date: snapshot.lastPlayDate ?? null,
        achievements: snapshot.achievementsUnlocked ?? [],
        stats: snapshot,
        updated_at: new Date().toISOString(),
      }],
    });
  }

  async pullProgression() {
    await this.ensurePlayer();
    const rows = await this.request('/progression?select=*&limit=1');
    return rows?.length ? rows[0] : null;
  }

  /**
   * Best-effort record of a save that didn't make it, after retries gave up.
   * Never thrown from — see CloudWorlds.reportFailure, which is the only
   * caller and swallows whatever this throws. The retry that already
   * happened is the thing that matters; this is only so the failure is
   * visible to a `select * from save_failures` instead of only to whoever
   * is holding the phone it happened on.
   */
  async logSaveFailure({ worldId, code, message }) {
    const playerId = await this.ensurePlayer();
    await this.request('/save_failures', {
      method: 'POST',
      prefer: 'return=minimal',
      body: [{
        player_id: playerId,
        world_id: worldId ?? null,
        code: code != null ? String(code) : null,
        message: message ? String(message).slice(0, 500) : null,
      }],
    });
  }
}

/**
 * True when a Data API error means "this function or table does not exist
 * here", i.e. the database has not had the migration yet (PostgREST: 404,
 * PGRST202/PGRST205, or Postgres 42883/42P01). Used so new UI hides itself
 * on a database that is older than the app.
 */
export function isMissingThing(err) {
  return err?.status === 404 || /PGRST20[25]|42883|42P01|could not find the (function|table)/i.test(err?.message ?? '');
}

/**
 * The Data API's own signature for "this token's exp has passed" — a 400
 * with a PostgREST JWT-plugin message, not the 401/403 an auth failure
 * usually means here. Matched on text rather than a code because PostgREST
 * sends none for this one (`"code":null` alongside it), only the message.
 */
function isExpiredJwtResponse(status, detail) {
  return status === 400 && /\bjwt\b/i.test(detail) && /expired/i.test(detail);
}

function describeError(status, detail) {
  if (status === 401 || status === 403 || isExpiredJwtResponse(status, detail)) {
    return 'Your session expired — sign in again.';
  }
  if (status === 409) return 'That world changed elsewhere. Reload it before saving again.';
  if (/\b(?:world_chunks|worlds|progression|templates)_[a-z_]+_size\b/.test(detail) && /check constraint|23514/i.test(detail)) {
    return 'This world is too large to save to your account. It stays on this device.';
  }
  if (status >= 500) return 'The cloud is unreachable right now. Your local save is untouched.';
  return `Cloud request failed (${status}). ${detail.slice(0, 160)}`;
}

/**
 * Runs `step(from, size)` over `total` things a page at a time: `step`
 * returns how many it handled, or null when there are no more. A page
 * refused as too large is halved and tried again, down to one.
 */
async function inPages(total, step) {
  let from = 0, size = CHUNK_PAGE;
  while (from < total) {
    let done;
    try {
      done = await step(from, Math.min(size, total - from));
    } catch (err) {
      if (err.tooLarge && size > 1) { size = Math.ceil(size / 2); continue; }
      throw err;
    }
    if (done == null) return;
    from += done;
  }
}

const DEVICE_KEY = 'voxelgame:device-key';

function deviceKey() {
  let key = localStorage.getItem(DEVICE_KEY);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, key);
  }
  return key;
}
