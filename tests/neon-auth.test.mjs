import { readFileSync } from 'node:fs';
import { pass, authCookies, ownCookie } from '../api/neon-auth.js';

/** LAUNCH-2: sign-in passes through the game's own address, so the cookie is the game's own. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const authUrl = 'https://auth.test/neondb/auth';
const run = async (path, init = {}, reply = () => new Response('null')) => {
  let sent = null;
  const res = await pass(new Request(`https://duilt.test${path}`, init), { authUrl, fetchFn: async (url, opts) => { sent = { url, ...opts }; return reply(); } });
  return { res, sent };
};

const a = await run('/api/neon-auth?route=sign-in/email&x=1', {
  method: 'POST', body: '{"email":"a@b.c"}',
  headers: { 'content-type': 'application/json', origin: 'https://duilt.test', 'x-forwarded-host': 'duilt.test', 'x-forwarded-for': '1.2.3.4', cookie: 'other=1; __Secure-neon-auth.session_token=T', 'x-captcha-response': 'C' },
}, () => {
  const h = new Headers({ 'content-type': 'application/json', 'set-auth-jwt': 'J', 'x-powered-by': 'x' });
  h.append('set-cookie', '__Secure-neon-auth.session_token=T2; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=None; Partitioned');
  h.append('set-cookie', '__Secure-neon-auth.other=1; Path=/');
  return new Response('{"token":"t"}', { status: 200, headers: h });
});
ok('the route and its own query go on', a.sent.url === `${authUrl}/sign-in/email?x=1` && a.sent.method === 'POST' && a.sent.body === '{"email":"a@b.c"}');
ok('the header Neon refuses stays behind', !a.sent.headers.has('x-forwarded-host') && !a.sent.headers.has('x-forwarded-for'));
ok('the site, the captcha answer and the sign-in cookie go on', a.sent.headers.get('origin') === 'https://duilt.test' && a.sent.headers.get('x-captcha-response') === 'C' && a.sent.headers.get('cookie') === '__Secure-neon-auth.session_token=T');
ok('the answer and its token come back', a.res.status === 200 && a.res.headers.get('set-auth-jwt') === 'J' && (await a.res.text()) === '{"token":"t"}' && !a.res.headers.has('x-powered-by'));
const cookies = a.res.headers.getSetCookie();
ok('both cookies come back as the game\'s own', cookies.length === 2 && cookies[0] === '__Secure-neon-auth.session_token=T2; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax');
ok('never kept by a cache', a.res.headers.get('cache-control') === 'no-store');

const g = await run('/neon-auth/get-session', { headers: { host: 'duilt.test' } });
ok('the route is read from the address too, and a GET has no body', g.sent.url === `${authUrl}/get-session` && g.sent.body === undefined && !g.sent.headers.has('cookie') && g.sent.headers.get('origin') === 'https://duilt.test');
for (const bad of ['../../admin', 'a//b', 'https://evil.test', '']) {
  const r = await run(`/api/neon-auth?route=${encodeURIComponent(bad)}`);
  ok(`refused: "${bad}"`, r.res.status === 404 && r.sent === null);
}
ok('a request too large is refused', (await run('/neon-auth/x', { method: 'POST', body: 'x'.repeat(20000) })).res.status === 413);
const down = await pass(new Request('https://duilt.test/neon-auth/get-session'), { authUrl, fetchFn: async () => { throw new Error('down'); } });
ok('a service that does not answer is a 502', down.status === 502);
ok('helpers cope with nothing', authCookies(null) === '' && ownCookie('a=b; Domain=x.test') === 'a=b; Secure; SameSite=Lax');

const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
ok('the address leads to it, with .env beside it', v.rewrites.some((r) => r.source === '/neon-auth/:path*' && r.destination === '/api/neon-auth?route=:path*') && v.functions['api/neon-auth.js'].includeFiles === '.env');

console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
