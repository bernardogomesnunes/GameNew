import { readFileSync } from 'node:fs';
import { GameReports, band, loadBand, speedBand, deviceKind, errorLabel, reportsOn, setReports, shouldReport, KINDS, MAX_ITEMS, MAX_LABEL } from '../src/net/reports.js';
import { report, readItems } from '../api/report.js';
import { Diagnostics } from '../src/core/Diagnostics.js';

/** LAUNCH-6: crash, speed and Age counts, with nothing in them about the player. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

ok('bands read as words', band(1, [2, 5], 's') === 'under 2 s' && loadBand(7300) === '5 to 10 s' && loadBand(90000) === '40 s or more' && speedBand(60) === '58 fps or more' && speedBand(45) === '45 to 58 fps');
ok('phone, tablet, computer', deviceKind({ touch: true, width: 844, height: 390 }) === 'phone' && deviceKind({ touch: true, width: 1024, height: 768 }) === 'tablet' && deviceKind({ width: 1280, height: 800 }) === 'computer');
ok('an error is its message and its code line', errorLabel({ message: 'x is\n undefined', stack: 'TypeError: x\n at f (/assets/index-ab.js:1:234)\n at g (/assets/b.js:2:2)' }) === 'x is undefined at /assets/index-ab.js:1:234');
ok('an email in a message is taken out', errorLabel({ message: 'bad user anna@mail.test here' }) === 'bad user [email] here');
ok('a label is never too long for the table', errorLabel({ message: 'm'.repeat(900), stack: `/assets/${'z'.repeat(900)}` }).length === MAX_LABEL);

const sent = [];
let on = true;
const r = new GameReports({ send: (b) => { sent.push(JSON.parse(b)); throw new Error('offline'); }, on: () => on, later: () => {} });
ok('the same label goes once a visit', r.add('age', 'Age 2') && !r.add('age', 'Age 2') && !r.add('gossip', 'x'));
ok('browser noise is left out', !r.error('error', { message: 'ResizeObserver loop limit exceeded' }) && !r.error('error', { message: 'Script error.' }));
r.flush(); r.flush();
ok('one request, and a failed one bothers nobody', sent.length === 1 && JSON.stringify(sent[0]) === '{"items":[{"kind":"age","label":"Age 2"}]}');
for (let i = 0; i < 60; i++) r.playing(3.1, 'phone', () => 41);
r.flush();
ok('the speed is told once, after three minutes', sent.length === 2 && sent[1].items.length === 1 && sent[1].items[0].label === 'phone 30 to 45 fps');
for (let i = 0; i < 50; i++) r.add('error', `e${i}`);
ok('a visit sends at most 20', r.said.size === MAX_ITEMS);
on = false;
ok('switched off, nothing is kept', !new GameReports({ send: () => {}, on: () => on, later: () => {} }).add('age', 'Age 3'));
const m = new Map(), store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
ok('the switch is kept on the device', reportsOn(store) && (setReports(false, store), !reportsOn(store)) && (setReports(true, store), reportsOn(store)));
ok('only the deployed game reports', shouldReport({ PROD: true }, { protocol: 'https:' }, {}) && !shouldReport({}, { protocol: 'https:' }, {}) && !shouldReport({ PROD: true }, { protocol: 'http:' }, {}) && !shouldReport({ PROD: true }, { protocol: 'https:' }, { webdriver: true }));

const d = new Diagnostics({ events: {} }), told = [];
d.onError = (k, e) => { told.push([k, e.message]); throw new Error('x'); };
d.recordError(new Error('a')); d.recordCrash(new Error('b'), 'frame-error');
ok('the game tells errors and crashes, and survives a bad listener', JSON.stringify(told) === '[["error","a"],["crash","b"]]' && d.errors.length === 1);

// --- the server's part ---
ok('only well-formed reports are read', JSON.stringify(readItems(JSON.stringify({ items: [{ kind: 'age', label: ' Age 1 ', who: 'anna' }, { kind: 'x', label: 'y' }, { kind: 'age', label: '' }, null, { kind: 'error', label: 'z'.repeat(400) }], id: 1 }))) === JSON.stringify([{ kind: 'age', label: 'Age 1' }, { kind: 'error', label: 'z'.repeat(300) }]) && !readItems('{').length && !readItems('null').length);
const calls = [];
let status = 200;
const go = (init = {}, now = 1e12) => report(new Request('https://duilt.test/api/report', { method: 'POST', body: '{"items":[{"kind":"age","label":"Age 1"}]}', ...init, headers: { origin: 'https://duilt.test', host: 'duilt.test', cookie: 'secret=1', 'x-forwarded-for': '1.2.3.4', ...init.headers } }),
  { authUrl: 'https://auth.test/auth', dataApi: 'https://data.test/rest/v1', now, fetchFn: async (url, opts = {}) => { calls.push({ url, ...opts }); return url.endsWith('/anonymous') ? new Response('{"token":"T"}') : new Response('1', { status }); } });
const first = await go();
ok('a report goes in with the visitor token', first.status === 204 && calls.length === 2 && calls[1].url === 'https://data.test/rest/v1/rpc/add_game_reports' && calls[1].headers.authorization === 'Bearer T' && calls[1].body === '{"p_items":[{"kind":"age","label":"Age 1"}]}');
ok('no cookie or address goes with it', !/secret|1\.2\.3\.4/.test(JSON.stringify(calls)));
await go();
ok('the token is used again', calls.length === 3);
status = 404;
ok('before migration 0012 it is dropped quietly', (await go()).status === 202);
ok('another site is refused', (await go({ headers: { origin: 'https://evil.test' } })).status === 403);
ok('nonsense and floods are refused', (await go({ body: 'x' })).status === 400 && (await go({ body: 'x'.repeat(9000) })).status === 413);

const sql = readFileSync(new URL('../migrations/0012_game_reports.sql', import.meta.url), 'utf8');
ok('the table takes the same kinds and length', sql.split(`(${KINDS.map((k) => `'${k}'`).join(', ')})`).length === 3 && sql.includes(`limit ${MAX_ITEMS} `) && sql.includes(`between 1 and ${MAX_LABEL}`));
ok('nobody reads or writes the table directly', /revoke all on public\.game_reports from public, anonymous, authenticated/.test(sql) && !/create policy/.test(sql));
const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
ok('the function finds the database address', v.functions['api/report.js'].includeFiles === '.env');

console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
