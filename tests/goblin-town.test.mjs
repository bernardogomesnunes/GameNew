// UNDER-6: the goblin towns, cut into the walls of the great caves.
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { DEPTHS } from '../src/world/theDeep.js';
import { townOf, townNear, townPlan, townChest, inBunker, insideTown, fromTown, inTown, HALF, DEEP, HIGH } from '../src/world/goblinTown.js';
import { overTown } from '../src/world/townSite.js';
import { mineOf } from '../src/world/deepMines.js';
import { librarySite, LIBRARY_BOX } from '../src/world/library.js';
import { World } from '../src/world/World.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { isChest, doorPart, isFluid, shapeOf, LIT_WINDOW, DIAMOND_BLOCK, IRON_BLOCK } from '../src/config/blocks.js';
import { LOOT } from '../src/duilt/Loot.js';
import { TRADERS_BY_ID } from '../src/config/traders.js';
import { WANDERERS, GOBLIN_NAMES } from '../src/config/wanderers.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { talkLine } from '../src/config/talk.js';

let p = 0, f = 0;
const ok = (n, c, more = '') => { if (c) p++; else { f++; console.log('FAIL', n, more); } };
const genOf = (seed, depths = DEPTHS, home = {}) => new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths, ...home });

// --- where ---
for (let seed = 1; seed <= 24; seed++) {
  const gen = genOf(seed), t = townOf(gen, 0, 0);
  ok(`${seed}: a town in the start's gallery`, !!t);
  if (!t) continue;
  const far = Math.max(Math.abs(t.x), Math.abs(t.z));
  ok(`${seed}: 46 to 80 blocks out`, far >= 46 && far <= 80, far);
  const m = mineOf(gen, 0, 0);
  ok(`${seed}: clear of the old mine`, !m || !overTown(t, m.x - 6, m.z - 6, m.x + 6, m.z + 6));
  let low = Infinity;
  for (let a = 0; a <= DEEP; a += 6) for (let s = -HALF; s <= HALF; s += 6) low = Math.min(low, gen.heightAt(...fromTown(t, a, s)));
  ok(`${seed}: 20 blocks of rock over it`, low - (t.y + HIGH) >= 20, low - (t.y + HIGH));
}
ok('a world from before has none', townOf(genOf(5, 3), 0, 0) === null && townNear(genOf(5, 3), 60, 60) === null);
{
  const gen = genOf(5);
  let more = 0;
  for (const [x, z] of [[4, 0], [0, 4], [-4, 0], [0, -4], [4, 4], [-4, 4], [4, -4], [-4, -4]]) if (townOf(gen, x, z)) more++;
  ok('more of them, 512 blocks apart', more >= 2, more);
  ok('and none in between', !townOf(gen, 1, 0) && !townOf(gen, 2, 2) && !townOf(gen, 3, 0));
}

// --- what is there ---
const soft = (id) => id === 0 || doorPart(id) || // a door opens
  ['rug', 'rail', 'lantern', 'chain', 'chandelier', 'campfire', 'torch', 'lichen'].includes(shapeOf(id));
for (const seed of [71823, 5, 4242]) {
  const gen = genOf(seed), t = townOf(gen, 0, 0), world = new World({ height: WORLD_HEIGHT, gen });
  const t0 = performance.now(), plan = townPlan(gen, t), ms = performance.now() - t0;
  ok(`${seed}: worked out in under 400 ms`, ms < 400, ms);
  const at = (a, h, s) => { const [x, z] = fromTown(t, a, s); return world.getBlock(x, t.y + h, z); };
  const floor = (a, h, s) => { const u = at(a, h - 1, s); return u !== 0 && !isFluid(u) && !['rug', 'lantern'].includes(shapeOf(u)); };
  const stands = (a, h, s) => soft(at(a, h, s)) && soft(at(a, h + 1, s)) && floor(a, h, s);
  // Everywhere you can walk to from the quay: a step up or down at a time.
  const seen = new Set(['-4,0,0']), queue = [[-4, 0, 0]];
  while (queue.length) {
    const [a, h, s] = queue.pop();
    for (const [da, ds] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dh of [0, 1, -1]) {
      const n = [a + da, h + dh, s + ds], key = n.join();
      if (seen.has(key) || Math.abs(n[0]) > 80 || Math.abs(n[2]) > 90 || !stands(...n)) continue;
      if (dh > 0 && !soft(at(a, h + 2, s))) continue;
      seen.add(key); queue.push(n);
    }
  }
  const to = (a, h, s) => seen.has(`${a},${h},${s}`);
  ok(`${seed}: from the quay into the hall`, to(8, 0, 0));
  ok(`${seed}: and on into the bunker`, to(30, 0, 0));
  for (let k = 1; k < 6; k++) ok(`${seed}: up to storey ${k}, on both sides`, to(8, k * 5, 14) && to(8, k * 5, -14));
  ok(`${seed}: over both bridges into the pillars`, plan.people.filter((q) => q.a < -8).every((q) => to(q.a, q.h, q.s)));
  const lost = plan.people.filter((q) => !to(q.a, q.h, q.s));
  ok(`${seed}: every one of its ${plan.people.length} people stands where you can walk to`, !lost.length, JSON.stringify(lost.slice(0, 4)));
  // The library's island: some end of the boardwalk is near it.
  const lib = librarySite(gen);
  ok(`${seed}: the boardwalk comes to the library's island`, [...seen].some((k) => { const [a, , s] = k.split(',').map(Number), [x, z] = fromTown(t, a, s); return Math.hypot(x - lib.x, z - lib.z) < 29; }));
  let into = 0;
  for (const list of plan.walk.values()) for (let i = 0; i < list.length; i += 5) if (list[i] >= lib.x + LIBRARY_BOX.minX && list[i] <= lib.x + LIBRARY_BOX.maxX && list[i + 2] >= lib.z + LIBRARY_BOX.minZ && list[i + 2] <= lib.z + LIBRARY_BOX.maxZ) into++;
  ok(`${seed}: and never into the library itself`, into === 0, into);
  // Its face and its rooms.
  let lit = 0, wet = 0, diamonds = 0, iron = 0;
  for (let s = -HALF; s <= HALF; s++) for (let h = 0; h <= HIGH; h++) for (let a = 0; a <= DEEP; a++) {
    const id = at(a, h, s);
    if (id === LIT_WINDOW) lit++;
    if (isFluid(id)) wet++;
    if (id === DIAMOND_BLOCK) diamonds++;
    if (id === IRON_BLOCK) iron++;
  }
  ok(`${seed}: over 90 lit windows on the face`, lit > 90, lit);
  ok(`${seed}: and no water in any room`, wet === 0, wet);
  ok(`${seed}: iron and two diamond blocks in the bunker`, iron === 10 && diamonds === 2);
  ok(`${seed}: two chests there, and they hold the savings`, plan.chests.length === 2 && plan.chests.every((c) => isChest(world.getBlock(c.x, c.y, c.z)) && townChest(gen, c.x, c.y, c.z) === 'goblin_bunker' && inBunker(t, c.x, c.y, c.z)));
  ok(`${seed}: a and s come back from x and z`, inTown(t, ...fromTown(t, 7, -9)).join() === '7,-9' && insideTown(t, t.x, t.y, t.z));
}
{
  // Two makers of the same land agree, whichever chunk each makes first.
  const one = new World({ height: WORLD_HEIGHT, gen: genOf(5) }), two = new World({ height: WORLD_HEIGHT, gen: genOf(5) }), t = townOf(one.gen, 0, 0);
  const cx = t.x >> 4, cz = t.z >> 4, read = (w, i, j) => { let h = 0; for (let y = 4; y < 60; y++) for (let x = 0; x < 16; x += 3) for (let z = 0; z < 16; z += 3) h = (h * 31 + w.getBlock((cx + i) * 16 + x, y, (cz + j) * 16 + z)) | 0; return h; };
  const order = [[0, 0], [1, 0], [0, 1], [-1, -1], [1, 1]], a = order.map(([i, j]) => read(one, i, j)), b = [...order].reverse().map(([i, j]) => read(two, i, j)).reverse();
  ok('the same blocks in any order', a.join() === b.join());
}

// --- who is there ---
{
  const gen = genOf(5), world = new World({ height: WORLD_HEIGHT, gen }), t = townOf(gen, 0, 0), plan = townPlan(gen, t);
  for (let x = t.x - 48; x <= t.x + 48; x += 16) for (let z = t.z - 48; z <= t.z + 48; z += 16) world.getBlock(x, 20, z);
  const folk = { kind: 'goblin_town', x: t.x, y: t.y, z: t.z, people: plan.people, leave: 130 };
  const w = new Wanderers({ world, rand: Math.random });
  let near = [folk];
  w.towns = () => near;
  const me = { x: t.x, y: t.y + 1, z: t.z };
  w.tick(0.05, me);
  const there = () => w.list.filter((q) => q.landmark === folk);
  ok('its people come when you do', there().length === plan.people.length, there().length);
  ok('each under a name of its own', new Set(there().map((q) => q.name)).size === there().length && GOBLIN_NAMES.length >= plan.people.length);
  ok('one trades, one keeps the book, six stand guard', there().filter((q) => q.trader).length === 1 && there().filter((q) => q.kind === 'goblin_chief').length === 1 && there().filter((q) => q.kind === 'goblin_guard').length === 6);
  for (let i = 0; i < 400; i++) w.tick(0.1, me);
  const fell = there().filter((q) => q.y < q.perch - 0.7);
  ok('nobody has walked off a balcony in 40 seconds', !fell.length, fell.length);
  ok('and nobody minds you', !there().some((q) => q.angry || w.hostileOf(q)));
  w.anger(folk);
  ok('robbed, the guards come and the rest run', there().every((q) => q.angry) && there().filter((q) => q.kind === 'goblin_guard').every((q) => q.perch == null) && there().filter((q) => q.kind === 'goblin_miner').every((q) => q.fear > 0));
  near = [];
  w.tick(0.05, me);
  ok('gone from the list when you are back on the grass', there().length === 0);
  ok('every kind is in the book of people', ['goblin_miner', 'goblin_keeper', 'goblin_guard', 'goblin_chief'].every((k) => WANDERERS[k]?.neutral && talkLine({ who: k, person: { id: 1 } })));
  const lamp = TRADERS_BY_ID.get('lamplender');
  ok('the lamp lender sells things that exist', lamp && [...lamp.goods, ...lamp.rare, ...lamp.buys].every(([id]) => ITEMS_BY_ID.has(id)));
  ok('and the savings are things that exist', LOOT.goblin_bunker.items.every(([id]) => ITEMS_BY_ID.has(id)));
}

console.log(`${p} passed, ${f} failed`);
process.exit(f ? 1 : 0);
