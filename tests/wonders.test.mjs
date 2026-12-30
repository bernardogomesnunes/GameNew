// LAND-3: the Rainbow Spring and the Mushroom Wood (world/wonders.js, game/GameWonders.js).
import { ChunkGen } from '../src/world/ChunkGen.js';
import { Chunk } from '../src/world/World.js';
import { generateEndlessWorld, plotByRiver, STARTER_SIZE } from '../src/world/StarterWorld.js';
import { landmarksFor, PLACE_NAMES } from '../src/world/landmarks.js';
import { geyserOf, mushroomsOf, mushroomWoodAt, NEAR_BORDER, warmAt, wondersOf } from '../src/world/wonders.js';
import { roadsFor } from '../src/world/roads.js';
import { AGES } from '../src/config/ages.js';
import { BLOCKS_BY_ID } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { momentForPlace } from '../src/config/moments.js';
import { SINTER, GREEN_MAT, YELLOW_MAT, ORANGE_MAT, RUST_MAT, GLOW_GILLS, GILL_LAMP, RED_PUFF, LILAC_PUFF, PALE_PUFF } from '../src/config/wildLand.js';
import { PlayerController } from '../src/player/PlayerController.js';
import { BLOWS, EVERY, powerAt, THROW } from '../src/game/GameWonders.js';

let n = 0, bad = 0;
const ok = (what, yes, more = '') => { n++; if (!yes) { bad++; console.log(`  FAIL  ${what} ${more}`); } else console.log(`  ok    ${what}`); };
const genOf = (seed, land = 3) => { const g = new ChunkGen({ seed, height: 200, depths: 7, land }); const at = plotByRiver(g); g.biomes.centreX = at.x; g.biomes.centreZ = at.z; return g; };

// ---- one of them is always near the start ---------------------------------------
{
  let outside = 0, close = 0, wet = 0, rough = 0, springs = 0, few = 0;
  const N = 60;
  for (let i = 0; i < N; i++) {
    const g = genOf(i * 7919 + 11), all = wondersOf(g.shaped), w = all[0], dx = Math.abs(w.x - g.biomes.centreX), dz = Math.abs(w.z - g.biomes.centreZ);
    if (Math.max(dx, dz) + w.half > NEAR_BORDER) outside++;
    if (Math.max(dx, dz) - w.half < STARTER_SIZE / 2) close++;
    if (w.wet > 0) wet++;
    if (w.score > 9) rough++;
    if (w.kind === 'spring') springs++;
    if (all.length < 3 || new Set(all.map((o) => o.kind)).size < 2) few++;
  }
  ok('one wonder is wholly inside the Age 5 border in every world', outside === 0, outside);
  ok('and that border is the one the Ages have', AGES.find((a) => (a.n ?? a.id ?? a.age) === 5)?.size === NEAR_BORDER * 2);
  ok('and never on the first plot', close === 0, close);
  ok('on dry ground', wet === 0, wet);
  ok('that is not broken', rough === 0, rough);
  ok('and it is the spring in about half of them', springs > N * 0.25 && springs < N * 0.75, springs);
  ok('and both kinds are in every world', few === 0, few);
}
{
  const g = genOf(71823, 2);
  ok('a world made before them has none', wondersOf(g.shaped).length === 0 && !landmarksFor(g).some((l) => l.wonder));
}

// ---- the spring -----------------------------------------------------------------
const cellAt = (gen) => { const kept = new Map(); return (x, y, z) => { const cx = x >> 4, cz = z >> 4, key = `${cx},${cz}`; if (!kept.has(key)) { const c = new Chunk(cx, cz, 200); gen.fill(null, c); kept.set(key, c); } return kept.get(key).get(x & 15, y, z & 15); }; };
{
  const g = genOf(42), s = wondersOf(g.shaped)[0], at = cellAt(g), seen = new Set();
  ok('this world starts by a spring', s.kind === 'spring');
  let shallow = 0, deep = 0, holes = 0, grown = 0, leaks = 0;
  for (let dx = -20; dx <= 20; dx++) for (let dz = -20; dz <= 20; dz++) {
    const x = s.x + dx, z = s.z + dz, d = Math.hypot(dx, dz);
    if (d > 20) continue;
    const h = g.heightAt(x, z), water = g.waterLevelAt(x, z), top = at(x, h - 1, z);
    seen.add(top);
    if (!top) holes++;
    if (water) {
      if (water - h === 1) shallow++; else if (water - h > 3) deep++;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!g.waterLevelAt(x + a, z + b) && g.heightAt(x + a, z + b) < water) leaks++;
      if (at(x, water, z)) grown++;
    } else if (d < 18 && at(x, h, z)) grown++;
  }
  ok('it has all its colours', [SINTER, GREEN_MAT, YELLOW_MAT, ORANGE_MAT, RUST_MAT].every((id) => seen.has(id)), [...seen].join());
  ok('deep water in the middle and warm shallows round it', deep > 20 && shallow > 120, `${deep} ${shallow}`);
  ok('nothing grows in it, no cave opens in it and no water stands over its bank', !grown && !holes && !leaks, `${grown} ${holes} ${leaks}`);
  ok('its water is warm and the river is not', !!warmAt(g.shaped, s.x + 7, s.z) && !warmAt(g.shaped, s.x + 24, s.z));
  const v = geyserOf(s);
  ok('the geyser stands in water at the top of its cone', g.waterLevelAt(v.x, v.z) === v.y && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => g.heightAt(v.x + a, v.z + b) === v.y));
  // A way up it, a block at a time, from somewhere on the ground.
  let y = v.y, x = v.x, z = v.z, best = 9;
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let step = 0; y = v.y; for (let k = 1; k < 9; k++) { const h = g.heightAt(x + a * k, z + b * k); step = Math.max(step, y - h); y = h; } best = Math.min(best, step); }
  ok('and you can walk up to it', best <= 1, best);
  const cells = roadsFor(g);
  let on = 0, by = 0;
  for (const key of cells.keys()) { const [rx, rz] = key.split(',').map(Number), d = Math.hypot(rx - s.x, rz - s.z); if (d < 20) on++; else if (d < 40) by++; }
  ok('a road leads to it and none crosses it', on === 0 && by > 5, `${on} ${by}`);
}

// ---- the wood -------------------------------------------------------------------
{
  const g = genOf(71823), w = wondersOf(g.shaped)[0], at = cellAt(g), count = new Map();
  ok('this world starts by a mushroom wood', w.kind === 'mushroom_wood');
  const all = [...mushroomsOf(g.shaped, w).values()], tall = Math.max(...all.map((m) => m.tree.trunk));
  ok('it has a dozen great mushrooms or more, the tallest as high as a house', all.length >= 12 && tall >= 10, `${all.length} ${tall}`);
  for (let x = w.x - w.half; x <= w.x + w.half; x++) for (let z = w.z - w.half; z <= w.z + w.half; z++) for (let y = w.y - 6; y < w.y + 30; y++) { const id = at(x, y, z); count.set(id, (count.get(id) ?? 0) + 1); }
  ok('red, lilac and pale caps, stems, and gills that glow', [505, 506, 516, 507, GLOW_GILLS].every((id) => (count.get(id) ?? 0) > 10), JSON.stringify([505, 506, 516, 507, GLOW_GILLS].map((id) => count.get(id))));
  ok('with one light in each', count.get(GILL_LAMP) >= all.length * 0.7 && count.get(GILL_LAMP) <= all.length, `${count.get(GILL_LAMP)} of ${all.length}`);
  ok('and old dark trees among them', (count.get(43) ?? 0) + (count.get(748) ?? 0) > 12, `${count.get(43)} ${count.get(748)}`);
  // The way up: each red one of the ring is within a bounce of the one before it.
  const ring = w.caps.slice(0, 5);
  let gap = 0, rise = 0;
  for (let k = 1; k < ring.length; k++) { gap = Math.max(gap, Math.hypot(ring[k].x - ring[k - 1].x, ring[k].z - ring[k - 1].z) - ring[k].r - ring[k - 1].r); rise = Math.max(rise, ring[k].top - ring[k - 1].top); }
  ok('the red ones go up in bounces', gap < 5 && rise <= 4.5, `gap ${gap.toFixed(1)} rise ${rise}`);
  for (const c of ring) { let y = 199; while (y > 0 && ![505, GLOW_GILLS].includes(at(c.x, y, c.z))) y--; if (y + 1 !== c.top) ok('a red cap stands as high as it says', false, `${y + 1} ${c.top}`); }
  let puffs = 0;
  for (let i = 0; i < 14; i++) { const h = genOf(i * 104729 + 7), m = wondersOf(h.shaped).find((o) => o.kind === 'mushroom_wood'); if (!m) continue; const get = cellAt(h); let here = 0; for (let x = m.x - m.half; x <= m.x + m.half; x++) for (let z = m.z - m.half; z <= m.z + m.half; z++) if (mushroomWoodAt(h.shaped, x, z) && [RED_PUFF, LILAC_PUFF, PALE_PUFF].includes(get(x, h.heightAt(x, z), z))) here++; puffs += here; if (i === 3) break; }
  ok('spores grow in it: a few puffballs, a walk\'s worth', puffs / 4 >= 4 && puffs / 4 <= 30, puffs / 4);
  ok('and each gives its own spores', BLOCKS_BY_ID.get(RED_PUFF).drops === 'spores_red' && BLOCKS_BY_ID.get(LILAC_PUFF).drops === 'spores_lilac' && BLOCKS_BY_ID.get(PALE_PUFF).drops === 'spores_pale' && ITEMS_BY_ID.has('spores_pale'));
}

// ---- found, named, told -----------------------------------------------------------
{
  const g = genOf(42), mine = landmarksFor(g).filter((l) => l.wonder);
  ok('they are places to find, with a name and a story', mine.length >= 3 && mine.every((l) => PLACE_NAMES[l.kind] && momentForPlace(l.kind)));
  const others = landmarksFor(g).filter((l) => !l.wonder);
  ok('and no other place stands on one', mine.every((w) => others.every((l) => Math.max(Math.abs(l.x - w.x), Math.abs(l.z - w.z)) >= l.half + 20)));
}

// ---- what they do to you ----------------------------------------------------------
{
  const cap = { getBlock: (x, y, z) => (y === 9 ? 505 : 0), isCollidable: (x, y) => y <= 9, height: 200 };
  const make = (world) => {
    const p = Object.create(PlayerController.prototype);
    Object.assign(p, { world, position: { x: 0.5, y: 10, z: 0.5 }, velocity: { x: 0, y: 0, z: 0 }, keys: new Set(), binds: { jump: 'Space' }, jumpWait: 0, jumpHeld: false, size: 1 });
    return p;
  };
  const p = make(cap);
  const first = p.bounceFrom(8.2);
  ok('a red cap throws you four blocks up from a jump', first >= 14.5 && (first * first) / 52 > 4, first);
  ok('and each bounce on the same one is lower, until you stand', p.bounceFrom(first) < first && p.bounceFrom(5) === 0);
  p.jumpHeld = true;
  ok('holding Jump goes higher, to a limit', p.bounceFrom(17) > 17 && p.bounceFrom(50) <= 22);
  p.jumpHeld = false; p.sneaking = true;
  ok('sneaking does not bounce', p.bounceFrom(20) === 0);
  const q = make({ ...cap, getBlock: () => 3 }); q.fallPeak = 40;
  ok('stone does not either, and a fall on it is a fall', q.bounceFrom(20) === 0 && q.fallPeak === 40);
  ok('the geyser throws you twenty blocks', Math.abs((THROW * THROW) / 52 - 20) < 0.01);
  const r = make(cap); r.throwUp(THROW); r.fallPeak = 60; r.grounded = true; r.trackFall();
  ok('and you land softly', !r.landing && !r.softLanding);
  r.fallPeak = 40; r.trackFall();
  ok('once', r.landing > 0);
  ok('it blows for eight seconds in every hundred and fifty', EVERY === 150 && BLOWS === 8 && powerAt(3) === 1 && powerAt(20) === 0 && powerAt(-1) === 0);
}
{
  const w = generateEndlessWorld({ seed: 42, land: 3 }), world = w.world ?? w;
  ok('a world made then keeps them', world.gen.land === 3 && wondersOf(world.gen.shaped)[0].kind === 'spring');
}
console.log(`\n${n - bad} passed, ${bad} failed`);
if (bad) process.exit(1);
