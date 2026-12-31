// END-3: the floors under the library: their rooms, what happens in them, and the runes.
import { crowd, FOES, GUARDIANS, KEEPSAKES, PLATES, RUNES, TILES, TWISTS, guardianOf, prize, tough } from '../src/config/deepFloors.js';
import { Depths, keepsakeOf } from '../src/duilt/Depths.js';
import { BLOCKS_BY_ID } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { WANDERERS } from '../src/config/wanderers.js';
import { MOBS_BY_ID } from '../src/config/mobs.js';
import { Health, MAX_HEALTH } from '../src/survival/Health.js';
import { BARS, LONG, PIT, WIDE, makeFloor, roller, tileCells } from '../src/world/deepFloor.js';
import { FloorRun } from '../src/world/FloorRun.js';
import { KeeperFight } from '../src/world/KeeperFight.js';

let failed = 0, count = 0;
const ok = (name, yes, extra = '') => { count++; if (!yes) { failed++; console.log(`  FAIL  ${name}${extra === '' ? '' : ` — ${extra}`}`); } else console.log(`  ok    ${name}`); };
const WAY_OUT = 253;

console.log('--- a floor ---');
const plans = [];
for (let n = 1; n <= 20; n++) for (let seed = 1; seed <= 12; seed++) plans.push(makeFloor({ seed: seed * 7717, n }));
{
  const bad = { rooms: [], reach: [], box: [], door: [], spots: [], tiles: [], ids: [], open: [], posts: [] };
  for (const p of plans) {
    const who = `${p.n}`, main = p.rooms.filter((q) => q.i >= 0);
    if (main.length < 4 || main[0].kind !== 'start' || main.at(-1).kind !== 'rest' || !main.some((q) => q.kind === 'fight')) bad.rooms.push(who);
    // Walked from the first door: floor under you, two of air, no more than a step at a time.
    const free = (x, z) => [1, 2].every((y) => { const id = p.get(x, y, z); return id !== undefined && !BLOCKS_BY_ID.get(id)?.solidless && (id === 0 || id === 35 || id === WAY_OUT); }) && !!p.get(x, 0, z);
    const seen = new Set(), edge = [[Math.floor(p.entry.x), Math.floor(p.entry.z)]];
    while (edge.length) { const [x, z] = edge.pop(), k = z * WIDE + x; if (seen.has(k) || !free(x, z)) continue; seen.add(k); edge.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]); }
    const got = (q) => q.doors.every((d) => seen.has(d.z * WIDE + d.x));
    if (![...p.rooms, p.hall].every(got) || !seen.has(Math.floor(p.throne.z) * WIDE + Math.floor(p.throne.x))) bad.reach.push(who);
    p.each((x, y, z, id) => { if (x < 0 || z < 0 || x >= WIDE || z >= LONG || y < -PIT || y > 16) bad.box.push(`${who}: ${x},${y},${z}`); if (id && !BLOCKS_BY_ID.has(id)) bad.ids.push(id); if (id === 255) bad.ids.push(id); });
    // Nothing but the way out leads anywhere: every air cell has six neighbours that are known.
    p.each((x, y, z, id) => { if (id === 0 && [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => p.get(x + a, y + b, z + c) === undefined)) bad.open.push(`${who}: ${x},${y},${z}`); });
    if ([...p.rooms, p.hall].some((q) => (q.kind === 'fight' || q.kind === 'hall') && q.spots.length < 8)) bad.spots.push(who);
    for (const q of p.rooms) if (q.trap === 'tiles') for (const t of q.tiles) if (t.gone && tileCells(q, t).some(([x, , z]) => p.get(x, 0, z))) bad.tiles.push(who);
    if (p.hall.posts.length !== 4) bad.posts.push(who);
  }
  ok('it starts at a door, has a fight in it and ends by a fire', !bad.rooms.length, bad.rooms.slice(0, 5).join());
  ok('every door and the throne can be walked to', !bad.reach.length, bad.reach.slice(0, 9).join());
  ok('all of it lies inside its own box', !bad.box.length, bad.box[0]);
  ok('no room or way is open to the rock round it', !bad.open.length, bad.open.slice(0, 3).join(' '));
  ok('it is made of blocks there are', !bad.ids.length, bad.ids[0]);
  ok('there is room for them to come up in every fight', !bad.spots.length, bad.spots.slice(0, 5).join());
  ok('a tile that is gone is a hole', !bad.tiles.length);
  ok('the hall has four posts', !bad.posts.length);
  const a = makeFloor({ seed: 5, n: 4 }), b = makeFloor({ seed: 5, n: 4 }), c = makeFloor({ seed: 6, n: 4 });
  const sign = (p) => { let s = 0; p.each((x, y, z, id) => { s = (Math.imul(s, 31) + x * 7 + y * 13 + z * 17 + id) | 0; }); return s; };
  ok('the same seed makes the same floor, another one another', sign(a) === sign(b) && sign(a) !== sign(c));
  ok('every trap turns up, and every twist', ['spikes', 'tiles', 'plates'].every((t) => plans.some((p) => p.rooms.some((q) => q.trap === t))) && TWISTS.every((t) => plans.some((p) => p.twist === t.id)));
  ok('the first floor has no twist', plans.filter((p) => p.n === 1).every((p) => !p.twist));
  ok('further down there are more rooms', plans.filter((p) => p.n >= 12).reduce((s, p) => s + p.rooms.length, 0) / plans.filter((p) => p.n >= 12).length > plans.filter((p) => p.n <= 3).reduce((s, p) => s + p.rooms.length, 0) / plans.filter((p) => p.n <= 3).length);
}

console.log('\n--- playing one ---');
/** A floor played by somebody who fells whoever comes up and walks from room to room. */
function play(plan, { seed = 3, kill = 1.2 } = {}) {
  const roll = roller(seed), cells = new Map(), told = [], hurts = [];
  const run = new FloorRun({
    plan, rand: roll, set: (x, y, z, id) => cells.set(`${x},${y},${z}`, id),
    foe: (kind, at, extra) => ({ kind, x: at.x, z: at.z, age: 0, ...extra }),
    guardian: (kind, at, extra) => ({ kind, ...extra, most: extra.hp }),
    hurt: (hits, how) => hurts.push(how), on: (what, data) => told.push([what, data]),
  });
  const you = { x: plan.entry.x, y: 1, z: plan.entry.z, grounded: true, still: false }, seen = [];
  let most = 0;
  const step = (dt = 0.05) => { run.tick(dt, you); most = Math.max(most, run.foes.length); for (const p of run.foes) { p.age += dt; if (p.age > kill) p.dead = true; } };
  const main = [...plan.rooms.filter((q) => q.i >= 0), plan.hall];
  for (const q of main) {
    you.x = q.x + 0.5; you.z = q.z + 0.5; you.still = false;
    for (let i = 0; i < 4000; i++) {
      step();
      if (q.trap === 'plates' && q.state === 'on' && q.showing < 0 && q.wait <= 0) { const p = q.plates[q.order[q.at]]; you.x = p.x + 0.5; you.z = p.z + 0.5; you.still = true; }
      if (q.kind === 'hall' && run.guard && !run.guard.dead) run.guard.hp -= 0.4;
      if (q.kind === 'hall' && run.guard?.hp <= 0) run.guard.dead = true;
      if (q.state === 'done' || (q.trap && q.trap !== 'plates' && i > 100)) break;
    }
    seen.push(q.state);
  }
  return { run, told, hurts, cells, most, seen, what: (w) => told.filter(([k]) => k === w).length };
}
{
  let good = 0, shutLeft = 0, many = 0;
  for (const p of plans.filter((_, i) => i % 6 === 0)) {
    const r = play(p);
    if (r.run.stage === 'won' && r.what('won') === 1 && r.what('clear') === p.rooms.filter((q) => q.kind === 'fight').length) good++;
    if ([...r.cells.values()].filter((id) => id === BARS).length) shutLeft++;
    if (r.most > 12) many++;
  }
  ok('every floor can be played to its end', good === 40, good);
  ok('no door stays shut behind you', shutLeft === 0, shutLeft);
  ok('never more than a dozen at once', many === 0, many);
  const first = play(makeFloor({ seed: 9, n: 1 })), late = play(makeFloor({ seed: 9, n: 12 }));
  ok('there are more of them further down', late.what('rise') > first.what('rise') * 1.5, `${first.what('rise')} to ${late.what('rise')}`);
  ok('and they are stronger', tough(12) > 2 && tough(100) <= 4);
}
{
  // The traps, each by itself.
  const find = (trap) => { for (let s = 1; ; s++) { const p = makeFloor({ seed: s, n: 1 }), q = p.rooms.find((r) => r.trap === trap); if (q) return { p, q }; } };
  const open = (p) => { const hurts = [], told = []; const run = new FloorRun({ plan: p, set: () => {}, foe: () => ({}), guardian: () => ({}), rand: roller(4), hurt: (h, how) => hurts.push(how), on: (w, d) => told.push([w, d]) }); return { run, hurts, told }; };
  {
    const { p, q } = find('spikes'), { run, hurts } = open(p), s = q.spikes[40], you = { x: s.x + 0.5, y: 1, z: s.z + 0.5, grounded: true };
    for (let i = 0; i < 200; i++) run.tick(0.05, you);
    ok('standing on spikes hurts, once each time they come up', hurts.length >= 3 && hurts.length <= 5, hurts.length);
    const { run: r2, hurts: h2 } = open(p);
    for (let i = 0; i < 200; i++) r2.tick(0.05, { ...you, y: 2.2 });
    ok('not when you jump over them', h2.length === 0);
    ok('every group is down long enough to cross', [0, 1, 2].every((ph) => { let best = 0, now = 0; for (let t = 0; t < 12; t += 0.05) { r2.t = t; now = r2.spikeOut(ph) < 0.6 ? now + 0.05 : 0; best = Math.max(best, now); } return best > 1.2; }));
  }
  {
    const { p, q } = find('tiles'), { run, hurts, told } = open(p), t = q.tiles.find((c) => !c.gone && !q.ledge(c.x0, c.z0)), you = { x: t.x0 + 0.5, y: 1, z: t.z0 + 0.5, grounded: true };
    run.tick(0.05, you); run.tick(0.05, you);
    ok('a tile cracks under you', t.crack > 0);
    for (let i = 0; i < 20; i++) run.tick(0.05, you);
    ok('and falls after its time', t.back > 0 && told.some(([w]) => w === 'tile'));
    run.tick(0.05, { ...you, y: -3, grounded: false });
    ok('falling through hurts and puts you back at the door', hurts[0] === 'pit' && told.some(([w, d]) => w === 'fell' && Math.min(...q.doors.map((o) => Math.hypot(o.x + 0.5 - d.x, o.z + 0.5 - d.z))) < 1.6));
    for (let i = 0; i < TILES.back * 20 + 5; i++) run.tick(0.05, { x: q.doors[0].x, y: 1, z: q.doors[0].z, grounded: true });
    ok('the tile comes back', !(t.back > 0));
  }
  {
    const { p, q } = find('plates'), { run, hurts, told } = open(p), you = { x: q.x + 0.5, y: 1, z: q.z + 0.5, grounded: true, still: false };
    for (let i = 0; i < 400 && (q.state !== 'on' || q.wait > 0 || q.showing >= 0); i++) run.tick(0.05, you);
    ok('the stones light up one after another', told.filter(([w]) => w === 'note').length === q.order.length && q.order.length === PLATES.first);
    ok('never the same one twice running', q.order.every((v, i) => v !== q.order[i - 1]));
    const wrong = q.plates[(q.order[0] + 1) % 9];
    for (let i = 0; i < 12; i++) run.tick(0.05, { ...you, x: wrong.x + 0.5, z: wrong.z + 0.5, still: true });
    ok('the wrong one hurts, and they are shown again', hurts.includes('plate') && (q.wait > 0 || q.showing >= 0) && q.state === 'on');
    for (let i = 0; i < 400 && (q.wait > 0 || q.showing >= 0); i++) run.tick(0.05, { ...you, x: q.x + 2.5, z: q.z + 2.5 });
    for (const k of q.order) {
      const s = q.plates[k];
      // Across the others on the way, without a stop.
      for (let i = 0; i < 4; i++) run.tick(0.05, { ...you, x: q.plates[(k + 4) % 9].x + 0.5, z: q.plates[(k + 4) % 9].z + 0.5 });
      for (let i = 0; i < 12; i++) run.tick(0.05, { ...you, x: s.x + 0.5, z: s.z + 0.5, still: true });
    }
    ok('stood on in order, the door opens', q.state === 'done' && told.some(([w]) => w === 'solved'));
  }
}

console.log('\n--- the Keeper ---');
{
  const plan = makeFloor({ seed: 2, n: 3 }), { hall } = plan, roll = roller(11), did = {}, hurts = [];
  const site = { x: hall.x - hall.hw, y: 0, z: hall.z - hall.hl }, wide = hall.hw * 2 + 1;
  const f = new KeeperFight({ site, wide, posts: hall.posts.map(([x, z]) => [x - site.x, z - site.z]), hp: 300, stage: 0, rand: roll, hurt: (h, how) => hurts.push(how), on: (w) => { did[w] = (did[w] ?? 0) + 1; }, call: () => 0 });
  const p = { x: plan.throne.x, y: 1, z: plan.throne.z, hp: 300, facing: 0, stunned: 0 }, you = { x: hall.x + 0.5, y: 1, z: hall.z + 9.5 };
  let out = 0;
  for (let t = 0; t < 120; t += 0.05) {
    // Round the hall, with a post between you now and then.
    you.x = hall.x + 0.5 + Math.sin(t * 0.35) * 8.5; you.z = hall.z + 0.5 + Math.cos(t * 0.35) * 8.5;
    p.stunned = Math.max(0, p.stunned - 0.05);
    f.tick(p, 0.05, you);
    if (p.x < site.x || p.z < site.z || p.x > site.x + wide || p.z > site.z + wide) out++;
    if (t > 60) p.hp = 140;
  }
  ok('he stays in his hall', out === 0, out);
  ok('he charges, and a post stops him', did.charge > 1 && did.pillar >= 1, JSON.stringify(did));
  ok('he slams and leaps too', did.slam > 0 && did.leap > 0);
  ok('he hits somebody who does not step aside', hurts.length > 2, hurts.length);
  ok('at half his health he has one move more', did.angry === 1 && f.stage === 1);
  ok('his floor never falls', !f.floor.crack(3) && f.floor.solid(5, 5) && !f.floor.solid(-1, 5));
  f.mood = 'hunt';
  ok('a blow takes what it takes', f.takes(p, 12) === 12);
}

console.log('\n--- what you bring back ---');
{
  const d = new Depths();
  ok('nothing is saved before you have been there', d.toJSON() === undefined && d.next === 1);
  let floors = 0;
  while (floors < 200) { const offer = d.clear(++floors, 77); if (!offer) break; if (new Set(offer).size !== offer.length) break; d.choose(offer[floors % offer.length]); }
  ok('a rune for every floor until you have them all', RUNES.every((r) => d.runes[r.id] === r.most) && d.count === RUNES.reduce((s, r) => s + r.most, 0), `${d.count} after ${floors}`);
  ok('never more of one than there are', !d.choose('heart'));
  const back = new Depths(); back.loadJSON(JSON.parse(JSON.stringify(d.toJSON())));
  ok('they come back with your world', JSON.stringify(back.toJSON()) === JSON.stringify(d.toJSON()));
  back.loadJSON({ cleared: 'x', runes: { heart: 99, nonsense: 3 }, offer: ['heart', 'nonsense', 'dig'], back: { x: 1 }, owed: 'diamond' });
  ok('a broken save gives nothing away', back.cleared === 0 && back.runes.heart === 5 && !back.runes.nonsense && back.offer.join() === 'dig' && !back.back && !back.owed);
  const e = new Depths(); e.clear(1, 5);
  ok('a rune not chosen waits for you', e.toJSON().offer.length === 3 && !e.choose('no such') && e.choose(e.offer[0]) && !e.offer);
  const m = new Depths(); m.runes.mend = 3;
  ok('the Rune of Mending gives back now and then', Array.from({ length: 20 }, () => m.mends()).filter(Boolean).length === 10);
  const h = new Health();
  h.loadJSON({ value: 24 }, 4);
  ok('a Rune of the Heart is a heart more', h.value === 24 && h.max === MAX_HEALTH + 4 && h.ratio === 1);
  h.hurt(10); h.restore();
  ok('and it is filled when you wake', h.value === 24);
  ok('a prize stays small', [1, 5, 50].every((n) => prize(n).coin <= 200 && prize(n).gold <= 8));
  ok('three floors leave a thing for your house', Object.entries(KEEPSAKES).every(([n, id]) => keepsakeOf(+n) === id && BLOCKS_BY_ID.has(ITEMS_BY_ID.get(id)?.block)) && keepsakeOf(4) === null);
  ok('everybody down there is somebody', Object.keys(FOES).every((k) => WANDERERS[k]?.hollow) && GUARDIANS.every((k) => WANDERERS[k] || MOBS_BY_ID.has(k)) && guardianOf(1) === GUARDIANS[0] && guardianOf(GUARDIANS.length + 1) === GUARDIANS[0]);
  ok('a room never holds a crowd', crowd(1) < 6 && crowd(99) <= 13);
  ok('a rune has its own sign', new Set(RUNES.map((r) => r.sign.join(''))).size === RUNES.length && RUNES.every((r) => r.sign.length === 7 && r.sign.every((l) => l.length === 7)));
}

console.log(failed ? `\n${failed} of ${count} failed` : `\nall ${count} passed`);
process.exit(failed ? 1 : 0);
