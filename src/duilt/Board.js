import {
  BOARD_AGE, BEAST_XP, BRINGS, CATCH, COIN_SECONDS, HORN_SECONDS, JOBS_UP, JOB_XP, LETTER, PLAY, PRIZES, PURSE, STALE_DAYS, WANTED, headOf, wantedBeast,
} from '../config/board.js';

const pick = (list, rand) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
const KINDS = ['bring', 'fish', 'play', 'letter'];

/**
 * AGE-8: what hangs on the tavern's board, one board for the world whatever
 * number of taverns stand in it. A nail holds a job or, once that is paid, the
 * day the next goes up:
 *
 *   beast   { id, x, z, from: { x, z } }  taken, then beaten
 *   letter  { to: { kind, x, z } }        taken, then handed over
 *   bring   { item, n }                   handed in out of your bag
 *   fish    { n, have }                   counted as you land them
 *   play    { gold }                      counted when a tavern round ends
 *
 * `ctx` is the world as the board sees it: { age, days, tavern: { x, z }, rand,
 * wild() (a place for a beast, or null), places (found, inside the border), fishes }.
 */
export class Board {
  constructor() { this.nails = Array.from({ length: JOBS_UP }, () => ({ job: null, next: 0 })); this.done = 0; this.beaten = {}; this.purse = PURSE; this.t = 0; this.horn = 0; this.serial = 0; }

  get jobs() { return this.nails.map((n) => n.job).filter(Boolean); }
  job(key) { return this.jobs.find((j) => j.key === key) ?? null; }
  /** The beast you are after, or null. One at a time. */
  get hunt() { return this.jobs.find((j) => j.kind === 'beast' && j.taken) ?? null; }

  tick(dt) {
    this.horn = Math.max(0, this.horn - Math.max(0, dt));
    if (this.purse >= PURSE) { this.t = 0; return; }
    this.t += Math.max(0, dt);
    while (this.t >= COIN_SECONDS && this.purse < PURSE) { this.t -= COIN_SECONDS; this.purse++; }
  }

  /** Puts jobs on the empty nails, and takes down what nobody wanted. Returns how many went up. */
  post(ctx) {
    if (!(ctx.age >= BOARD_AGE) || !ctx.tavern) return 0;
    let up = 0;
    this.nails.forEach((nail, i) => {
      if (nail.job && !nail.job.taken && !nail.job.have && ctx.days - nail.job.day >= STALE_DAYS) nail.job = null;
      if (nail.job || Math.floor(ctx.days) < nail.next) return;
      nail.job = (i === 0 ? this.beastJob(ctx) : null) ?? this.errand(ctx, i);
      if (nail.job) { nail.job.day = ctx.days; nail.job.key = `${nail.job.kind}${++this.serial}`; up++; }
    });
    return up;
  }

  beastJob(ctx) {
    // Those never beaten first, and never the last one again.
    const fresh = WANTED.filter((w) => !this.beaten[w.id]), from = (fresh.length ? fresh : WANTED).filter((w) => w.id !== this.last);
    const at = ctx.wild?.();
    if (!at) return null;
    const w = pick(from.length ? from : WANTED, ctx.rand);
    return { kind: 'beast', id: w.id, x: at.x, z: at.z, from: { ...at.from }, taken: false, ready: false };
  }

  errand(ctx) {
    const up = new Set(this.jobs.map((j) => j.kind));
    const can = KINDS.filter((k) => !up.has(k) && (k !== 'fish' || ctx.fishes) && (k !== 'letter' || ctx.places?.length));
    const kind = pick(can.length ? can : ['bring'], ctx.rand);
    if (kind === 'letter') { const { kind: place, x, z } = pick(ctx.places, ctx.rand); return { kind, to: { kind: place, x, z }, taken: false, ready: false }; }
    if (kind === 'fish') return { kind, n: CATCH.n, have: 0, ready: false };
    if (kind === 'play') return { kind, gold: PLAY.gold, ready: false };
    const wanted = this.jobs.filter((j) => j.kind === 'bring').map((j) => j.item), rows = BRINGS.filter(([id]) => id !== this.lastItem && !wanted.includes(id));
    const [item, n] = pick(rows, ctx.rand);
    return { kind, item, n, ready: false };
  }

  coinsFor(job) {
    return job.kind === 'beast' ? wantedBeast(job.id).coins : job.kind === 'letter' ? LETTER.coins : job.kind === 'fish' ? CATCH.coins : job.kind === 'play' ? PLAY.coins : BRINGS.find(([id]) => id === job.item)?.[2] ?? 0;
  }

  /** Whether a job has to be taken before it starts. */
  static takes(job) { return job.kind === 'beast' || job.kind === 'letter'; }

  take(key) {
    const job = this.job(key);
    if (!job || job.taken || !Board.takes(job)) return { ok: false, reason: 'That job is gone.' };
    job.taken = true;
    return { ok: true, job };
  }

  /** Back on the board with a job you took: its nail is empty until tomorrow. */
  drop(key, days) {
    const nail = this.nails.find((n) => n.job?.key === key);
    if (!nail?.job.taken || nail.job.ready) return false;
    this.clear(nail, days);
    return true;
  }
  clear(nail, days) { if (nail.job.kind === 'beast') this.last = nail.job.id; if (nail.job.kind === 'bring') this.lastItem = nail.job.item; nail.job = null; nail.next = Math.floor(days) + 1; }

  // What you did out there. Each returns the job it finished, or null.
  felled(id) { const j = this.hunt; if (!j || j.id !== id || j.ready) return null; j.ready = true; return j; }
  landed() { const j = this.jobs.find((x) => x.kind === 'fish' && !x.ready); if (!j) return null; j.have++; if (j.have < j.n) return null; j.ready = true; return j; }
  played(gold) { const j = this.jobs.find((x) => x.kind === 'play' && !x.ready); if (!j || !(gold >= j.gold)) return null; j.ready = true; return j; }
  arrived(x, z) { const j = this.jobs.find((k) => k.kind === 'letter' && k.taken && !k.ready && Math.hypot(k.to.x - x, k.to.z - z) <= LETTER.reach); if (!j) return null; j.ready = true; return j; }

  /** Whether the barkeep would pay for it now. `bag` is the Inventory. */
  isReady(job, bag) { return job.kind === 'bring' ? bag.endless || bag.countOf(job.item) >= job.n : job.ready; }

  /**
   * Pays for a job. All or nothing: with no room for a prize, nothing is
   * taken. `give(id, n)` says whether it fitted. Returns { ok, coins, xp, prizes, short, reason }.
   */
  pay(key, days, bag) {
    const nail = this.nails.find((n) => n.job?.key === key), job = nail?.job;
    if (!job) return { ok: false, reason: 'That job is gone.' };
    if (!this.isReady(job, bag)) return { ok: false, reason: 'Not done yet.' };
    const due = this.coinsFor(job), coins = Math.min(due, this.purse), prizes = [];
    if (job.kind === 'beast' && !this.beaten[job.id]) prizes.push([headOf(job.id), 1]);
    for (const p of PRIZES) if (p.at === this.done + 1) prizes.push([p.id, p.n]);
    const was = bag.slots.map((s) => s && { ...s }), back = () => { bag.slots = was; bag.changed(); return { ok: false, reason: 'Your bag is full.' }; };
    if (job.kind === 'bring' && !bag.endless) bag.remove(job.item, job.n);
    for (const [id, n] of [...(coins ? [['coin', coins]] : []), ...prizes]) if (bag.add(id, n) > 0) return back();
    this.purse -= coins;
    this.done++;
    if (job.kind === 'beast') this.beaten[job.id] = (this.beaten[job.id] ?? 0) + 1;
    this.clear(nail, days);
    return { ok: true, job, coins, xp: job.kind === 'beast' ? BEAST_XP : JOB_XP, prizes, short: coins < due };
  }

  /** Every wanted beast brought down once. */
  get all() { return WANTED.every((w) => this.beaten[w.id] > 0); }
  /** The next prize, or null: { at, id, left }. */
  get nextPrize() { const p = PRIZES.find((x) => x.at > this.done); return p ? { ...p, left: p.at - this.done } : null; }
  blowHorn() { if (this.horn > 0) return false; this.horn = HORN_SECONDS; return true; }

  /** `at` is the clock's time, so the purse fills while you are away too. */
  toJSON() {
    return { nails: this.nails.map((n) => ({ job: n.job ? structuredClone(n.job) : null, next: n.next })), done: this.done, beaten: { ...this.beaten }, purse: this.purse, t: Math.round(this.t), at: Date.now(),
      serial: this.serial, ...(this.horn > 0 ? { horn: Math.ceil(this.horn) } : {}), ...(this.last ? { last: this.last } : {}), ...(this.lastItem ? { lastItem: this.lastItem } : {}) };
  }

  loadJSON(d) {
    const whole = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
    this.nails = Array.from({ length: JOBS_UP }, (_, i) => ({ job: goodJob(d?.nails?.[i]?.job), next: Math.max(0, Number(d?.nails?.[i]?.next) || 0) }));
    this.done = whole(d?.done, 1e6);
    this.beaten = Object.fromEntries(WANTED.filter((w) => d?.beaten?.[w.id] > 0).map((w) => [w.id, whole(d.beaten[w.id], 1e6)]));
    this.purse = d ? whole(d.purse ?? PURSE, PURSE) : PURSE;
    this.t = whole(d?.t, COIN_SECONDS);
    this.horn = whole(d?.horn, HORN_SECONDS);
    this.serial = whole(d?.serial, 1e9);
    this.last = wantedBeast(d?.last)?.id; this.lastItem = BRINGS.find(([id]) => id === d?.lastItem)?.[0];
    if (d?.at > 0) this.tick(Math.min(86400, Math.max(0, (Date.now() - d.at) / 1000)));
  }
}

/** A saved job as it should be, or null for one this version does not know. */
function goodJob(j) {
  const at = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z);
  if (!j || typeof j.key !== 'string' || !/^[a-z]+\d+$/.test(j.key)) return null;
  const base = { kind: j.kind, key: j.key, day: Number(j.day) || 0, ready: j.ready === true };
  if (j.kind === 'beast' && wantedBeast(j.id) && at(j) && at(j.from)) return { ...base, id: j.id, x: j.x, z: j.z, from: { x: j.from.x, z: j.from.z }, taken: j.taken === true };
  if (j.kind === 'letter' && at(j.to) && typeof j.to.kind === 'string') return { ...base, to: { kind: j.to.kind, x: j.to.x, z: j.to.z }, taken: j.taken === true };
  if (j.kind === 'fish') return { ...base, n: CATCH.n, have: Math.max(0, Math.min(CATCH.n, Math.floor(Number(j.have) || 0))) };
  if (j.kind === 'play') return { ...base, gold: PLAY.gold };
  const row = BRINGS.find(([id]) => id === j.item);
  return j.kind === 'bring' && row ? { ...base, item: row[0], n: row[1] } : null;
}

/**
 * The trail to a beast's ground: a print every `step` blocks, winding, the
 * same each time for the same job. [{ x, z, turn }], the first one nearest the tavern.
 */
export function trailOf(job, step) {
  const { x: ax, z: az } = job.from, dx = job.x - ax, dz = job.z - az, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len;
  const seed = [...job.key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7), a = seed % 628 / 100, b = (seed >> 5) % 628 / 100, out = [];
  const side = (s) => Math.sin(Math.PI * s / len) * (Math.sin(s / 11 + a) * 6 + Math.sin(s / 4.7 + b) * 1.8);
  for (let s = 0; s <= len; s += step) {
    const w = side(s), v = side(s + 0.5) - side(s - 0.5);
    out.push({ x: ax + ux * s - uz * w, z: az + uz * s + ux * w, turn: Math.atan2(ux - uz * v, uz + ux * v) });
  }
  return out;
}
