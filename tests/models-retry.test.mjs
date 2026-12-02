import { readFileSync, readdirSync } from 'node:fs';
import { loadModels, modelKit, resetModels, loadRank, RETRY_DELAYS, MAX_PARALLEL } from '../src/render/Models.js';

/**
 * Owner, on an iPhone: cows sometimes show as the old boxes. loadModels used to
 * fetch all 80 .glb files at once and never retried one that failed, so a
 * dropped request left that species as boxes for the whole session. Driven
 * here with a stub fetch and a fake loader, zero delays.
 */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const warns = [];
console.warn = (...a) => warns.push(a.join(' '));

/**
 * A stub server. fails[file] = requests to that file that throw first;
 * badBytes[file] = responses to that file whose bytes won't parse first.
 */
function server(ids, fails = {}, badBytes = {}) {
  const log = [];
  const failsLeft = { ...fails }, badLeft = { ...badBytes };
  let inFlight = 0, peak = 0;
  const fetch = async (u, o) => {
    const file = u.split('/').pop();
    log.push({ file, cache: o?.cache });
    inFlight++; peak = Math.max(peak, inFlight);
    await new Promise((r) => setTimeout(r, 1));
    inFlight--;
    if (failsLeft[file] > 0) { failsLeft[file]--; throw new TypeError('Load failed'); }
    if (file === 'index.json') return { ok: true, json: async () => ids };
    const bad = badLeft[file] > 0 ? (badLeft[file]--, true) : false;
    return { ok: true, arrayBuffer: async () => ({ id: file.replace('.glb', ''), bad }) };
  };
  const makeLoader = () => ({
    parse(buf, _path, good, bad) {
      if (buf.bad) return bad(new Error('Unexpected token'));
      good({ scene: { id: buf.id } });
    },
  });
  return { fetch, makeLoader, log, peak: () => peak };
}
const makeKit = (id, scene) => ({ id, root: scene });
const run = (srv, extra = {}) => loadModels('models/', {
  fetch: srv.fetch, makeLoader: srv.makeLoader, makeKit, delays: [0, 0, 0, 0], baseURI: 'http://x/', ...extra,
});
const reqs = (srv, file) => srv.log.filter((l) => l.file === file);

// A model that fails twice, then loads.
resetModels();
let s = server(['cow', 'pig'], { 'cow.glb': 2 });
await run(s);
ok('cow fails twice then loads into modelKit', modelKit('cow')?.id === 'cow' && modelKit('pig')?.id === 'pig');
ok('cow was requested 3 times', reqs(s, 'cow.glb').length === 3);

// index.json fails once, then loads.
resetModels();
s = server(['cow'], { 'index.json': 1 });
await run(s);
ok('index.json fails once, models still load', modelKit('cow') !== null);

// index.json always fails: 5 tries, one warning, no throw.
resetModels(); warns.length = 0;
s = server(['cow'], { 'index.json': 99 });
await run(s);
ok('index.json always failing: 5 tries, gives up', reqs(s, 'index.json').length === 5 && modelKit('cow') === null && warns.length === 1);

// Concurrency and order.
resetModels();
const bosses = ['umbra', 'aurelion', 'elder_dragon', 'train_engine', 'catapult'];
const people = ['citizen', 'settler_1', 'trader'];
const animals = ['cow', 'moon_cow', 'sheep', 'pig', 'chicken', 'deer', 'boar', 'goat'];
const ids = [...bosses, ...people, ...animals, ...Array.from({ length: 20 }, (_, i) => `thing_${i}`)];
s = server(ids);
await run(s);
ok(`never more than ${MAX_PARALLEL} requests in flight (peak ${s.peak()})`, s.peak() <= MAX_PARALLEL && s.peak() > 1);
const order = s.log.filter((l) => l.file.endsWith('.glb')).map((l) => l.file.replace('.glb', ''));
const at = (id) => order.indexOf(id);
ok('animals requested before people', Math.max(...animals.map(at)) < Math.min(...people.map(at)));
ok('people requested before bosses and vehicles', Math.max(...people.map(at)) < Math.min(...bosses.map(at)));
ok('every model loaded', ids.every((id) => modelKit(id)));
ok('loadRank: cow 0, citizen_2 1, thing 2, umbra 3', [loadRank('cow'), loadRank('citizen_2'), loadRank('thing'), loadRank('umbra')].join() === '0,1,2,3');

// Always failing: 1 + 4 retries, a warning naming it, no throw.
resetModels(); warns.length = 0;
s = server(['cow', 'pig'], { 'cow.glb': 99 });
let threw = false;
try { await run(s); } catch { threw = true; }
ok('always-failing model does not throw', !threw);
ok('always-failing model: 5 requests (1 + 4 retries)', reqs(s, 'cow.glb').length === 5);
ok('always-failing model: one warning naming it', warns.length === 1 && warns[0].includes('cow') && modelKit('cow') === null);
ok('the other model still loads', modelKit('pig') !== null);
ok('default delays: 4 retries, first 1 s', RETRY_DELAYS.length === 4 && RETRY_DELAYS[0] === 1000);

// A model backing off does not hold a slot: limit 1 still finishes all.
resetModels();
s = server(['cow', 'pig', 'sheep'], { 'cow.glb': 1 });
await run(s, { limit: 1, delays: [5, 5, 5, 5] });
ok('limit 1 with one retry loads all three', ['cow', 'pig', 'sheep'].every((id) => modelKit(id)));

// Parse failure: refetch once with cache reload.
resetModels();
s = server(['cow'], {}, { 'cow.glb': 1 });
await run(s);
const cows = reqs(s, 'cow.glb');
ok('first fetch uses force-cache', cows[0].cache === 'force-cache');
ok('parse failure refetches once with cache reload', cows.length === 2 && cows[1].cache === 'reload' && modelKit('cow') !== null);

// Every view that calls modelKit or dress() does it per frame, so a late model is picked up.
const dir = new URL('../src/render/', import.meta.url);
const methodAt = (src, i) => [...src.slice(0, i).matchAll(/^  (?:async )?(\w+)\([^)]*\)\s*\{/gm)].pop()?.[1];
const lineOf = (src, i) => src.slice(src.lastIndexOf("\n", i) + 1, src.indexOf("\n", i));
const PER_FRAME = /^(update|sync|draw|render|frame|tick|show|place|shown)/i;
for (const file of readdirSync(dir).filter((n) => n.endsWith('.js') && n !== 'Models.js')) {
  const src = readFileSync(new URL(file, dir), 'utf8');
  for (const m of src.matchAll(/\b(modelKit|dress)\(/g)) {
    if (/^\s*(import|\/\/|\*)/.test(lineOf(src, m.index))) continue;
    const method = methodAt(src, m.index);
    ok(`${file}: ${m[1]}() called from ${method}(), per frame`, PER_FRAME.test(method ?? ''));
  }
  // stillCopy close-ups are built each time one opens, so a late model shows on the next open.
  for (const m of src.matchAll(/\bstillCopy\(/g)) {
    if (/^\s*(import|\/\/|\*)/.test(lineOf(src, m.index))) continue;
    const method = methodAt(src, m.index);
    ok(`${file}: stillCopy() called from ${method}(), run on each open`, /^(constructor|dressModels|open|build|pick)/.test(method ?? ''));
  }
}

process.exit(f ? 1 : 0);
