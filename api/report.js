// LAUNCH-6: anonymous counts from the game (src/net/reports.js) go to the
// database through here. Nothing about the sender is passed on or written
// down: only the kind and the label of each report.
import { readDotEnv, authUrlFromEnv } from './auth-webhook.js';
import { deriveUrls } from '../src/net/cloudConfig.js';
import { KINDS, MAX_ITEMS, MAX_LABEL } from '../src/net/reports.js';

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
  const items = readItems(text);
  if (!items.length) return end(400);
  try {
    const jwt = await anonymousToken(authUrl, fetchFn, now);
    const res = await fetchFn(`${dataApi}/rpc/add_game_reports`, {
      method: 'POST', headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_items: items }), signal: AbortSignal.timeout(8000),
    });
    if (res.status === 401) token = null;
    // 404: migration 0012 is not applied yet. The game does not retry.
    return end(res.ok ? 204 : 202);
  } catch {
    return end(202);
  }
}

export function POST(request) {
  const base = process.env.VITE_NEON_URL || readDotEnv().VITE_NEON_URL || '';
  return report(request, { authUrl: authUrlFromEnv(), dataApi: deriveUrls(base.replace(/\/$/, '')).dataApi });
}
