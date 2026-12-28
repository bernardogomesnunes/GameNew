// LAUNCH-6: anonymous counts from the game (src/net/reports.js) go to the
// database through here. Nothing about the sender is passed on or written
// down: only the kind and the label of each report. "Report a problem"
// (src/net/problem.js) comes the same way: the words, Age, device and version.
import { readDotEnv, authUrlFromEnv } from './auth-webhook.js';
import { deriveUrls } from '../src/net/cloudConfig.js';
import { KINDS, MAX_ITEMS, MAX_LABEL } from '../src/net/reports.js';
import { MIN_WORDS, MAX_FIELD, cleanWords } from '../src/net/problem.js';

const MAX_BODY = 8 * 1024;
let token = null; // { value, until }, kept while this function stays warm

const end = (status) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

/** The reports in a request that are well formed, and nothing else in it. */
export function readItems(text) {
  let items;
  try { items = JSON.parse(text)?.items; } catch { return []; }
  if (!Array.isArray(items)) return [];
  return items.slice(0, MAX_ITEMS)
    .filter((i) => KINDS.includes(i?.kind) && typeof i.label === 'string' && i.label.trim())
    .map((i) => ({ kind: i.kind, label: i.label.trim().slice(0, MAX_LABEL) }));
}

/** A player's own report, as add_problem_report() takes it, or null. */
export function readProblem(text) {
  let p;
  try { p = JSON.parse(text)?.problem; } catch { return null; }
  if (typeof p?.words !== 'string') return null;
  const words = cleanWords(p.words);
  if (words.length < MIN_WORDS) return null;
  const field = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_FIELD) : '');
  return { p_words: words, p_age: Number.isInteger(p.age) ? Math.min(12, Math.max(0, p.age)) : 0, p_device: field(p.device), p_version: field(p.version) };
}

/** Neon Auth's token for a visitor without an account; it lasts an hour. */
async function anonymousToken(authUrl, fetchFn, now) {
  if (token && token.until > now) return token.value;
  const res = await fetchFn(`${authUrl}/token/anonymous`, { signal: AbortSignal.timeout(8000) });
  const value = res.ok ? (await res.json())?.token : null;
  if (!value) throw new Error('no token');
  token = { value, until: now + 50 * 60_000 };
  return value;
}

export async function report(request, { authUrl, dataApi, fetchFn = fetch, now = Date.now() }) {
  if (!authUrl || !dataApi) return end(503);
  // Only the game's own pages send these.
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url, 'https://game.invalid').host;
  if (request.headers.get('origin') !== `https://${host}`) return end(403);
  const text = await request.text();
  if (text.length > MAX_BODY) return end(413);
  const problem = readProblem(text);
  const items = problem ? [] : readItems(text);
  if (!problem && !items.length) return end(400);
  try {
    const jwt = await anonymousToken(authUrl, fetchFn, now);
    const res = await fetchFn(`${dataApi}/rpc/${problem ? 'add_problem_report' : 'add_game_reports'}`, {
      method: 'POST', headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' },
      body: JSON.stringify(problem ?? { p_items: items }), signal: AbortSignal.timeout(8000),
    });
    if (res.status === 401) token = null;
    // 404: the migration (0012, or 0013 for a problem) is not applied yet. The game does not retry.
    // A problem the database did not keep (a full day) answers false, and the player is told.
    const kept = res.ok && (!problem || (await res.json()) === true);
    return end(kept ? 204 : 202);
  } catch {
    return end(202);
  }
}

export function POST(request) {
  const base = process.env.VITE_NEON_URL || readDotEnv().VITE_NEON_URL || '';
  return report(request, { authUrl: authUrlFromEnv(), dataApi: deriveUrls(base.replace(/\/$/, '')).dataApi });
}
