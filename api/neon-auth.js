// LAUNCH-2: sign-in through the game's own address. vercel.json sends
// /neon-auth/<route> here, and this passes it to Neon Auth and back, so the
// session cookie belongs to the site the player is on and Safari keeps it.
//
// A plain rewrite does not work: Vercel adds x-forwarded-host, and Neon Auth
// then answers 400 INVALID_HOSTNAME. Only the headers Neon's own server
// library passes on go through, plus the captcha answer.
import { authUrlFromEnv } from './auth-webhook.js';

const SEND = ['user-agent', 'content-type', 'x-neon-client-info', 'x-captcha-response'];
const RETURN = ['content-type', 'set-auth-jwt', 'set-auth-token', 'x-neon-ret-request-id', 'retry-after', 'x-retry-after'];
const COOKIES = '__Secure-neon-auth';
const ROUTE = /^[a-z0-9-]+(\/[a-z0-9-]+)*$/i;
const MAX_BODY = 16 * 1024;

const say = (status, code) => new Response(JSON.stringify({ code, message: code }), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});

/** The cookies of the sign-in service, and no others. */
export function authCookies(header) {
  return String(header ?? '').split(/;\s*/).filter((c) => c.startsWith(COOKIES)).join('; ');
}

/** A cookie made for another site's address, turned into one of our own. */
export function ownCookie(cookie) {
  const parts = cookie.split(/;\s*/).filter((p) => !/^(partitioned|domain=.*|samesite=.*|secure)$/i.test(p));
  return [...parts, 'Secure', 'SameSite=Lax'].join('; ');
}

export async function pass(request, { authUrl, fetchFn = fetch }) {
  if (!authUrl) return say(503, 'NOT_CONFIGURED');
  const url = new URL(request.url, 'https://game.invalid');
  const route = url.searchParams.get('route') || url.pathname.replace(/^\/(api\/)?neon-auth\/?/, '');
  if (!ROUTE.test(route)) return say(404, 'NOT_FOUND');
  url.searchParams.delete('route');
  const headers = new Headers({ 'x-neon-auth-middleware': 'true' });
  for (const h of SEND) if (request.headers.get(h)) headers.set(h, request.headers.get(h));
  // Neon Auth checks this against its list of trusted sites. A plain GET has
  // none: then it is this site, which the browser only calls from itself.
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? url.host;
  headers.set('origin', request.headers.get('origin') || `https://${host}`);
  const cookies = authCookies(request.headers.get('cookie'));
  if (cookies) headers.set('cookie', cookies);
  const body = request.method === 'GET' ? undefined : await request.text();
  if (body && body.length > MAX_BODY) return say(413, 'TOO_LARGE');
  let answer;
  try {
    answer = await fetchFn(`${authUrl}/${route}${url.search}`, { method: request.method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  } catch {
    return say(502, 'SIGN_IN_UNREACHABLE');
  }
  const out = new Headers({ 'cache-control': 'no-store' });
  for (const h of RETURN) if (answer.headers.get(h)) out.set(h, answer.headers.get(h));
  for (const c of answer.headers.getSetCookie()) out.append('set-cookie', ownCookie(c));
  return new Response([204, 304].includes(answer.status) ? null : await answer.arrayBuffer(), { status: answer.status, headers: out });
}

const handler = (request) => pass(request, { authUrl: authUrlFromEnv() });
export const GET = handler;
export const POST = handler;
