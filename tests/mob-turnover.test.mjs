// MOBS-4: the wild animals round you change while you stay (owner: "Then 24
// mobs"), and nothing bites through a wall.
import assert from 'node:assert/strict';
import { World } from '../src/world/World.js';
import { Mobs } from '../src/world/Mobs.js';
import { MOBS_BY_ID } from '../src/config/mobs.js';
import { BIOMES } from '../src/config/biomes.js';

const pass = (m) => console.log('PASS', m);
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function plains(size = 200) {
  const w = new World({ sizeX: size, sizeZ: size, height: 24 });
  for (let x = 0; x < size; x++) for (let z = 0; z < size; z++) { w.setBlock(x, 4, z, 1, { byHand: false }); w.surfaceHeightMap[x * size + z] = 5; }
  return w;
}
const world = plains();
const player = { x: 100, y: 5, z: 100 }, look = { x: 0, z: -1 };
const put = (mobs, type, x, z) => { const m = mobs.make(MOBS_BY_ID.get(type), x, 5, z); mobs.list.push(m); return m; };

{ // Fifteen minutes in one place, turning round now and then.
  const mobs = new Mobs({ world, rand: rng(3) });
  const kinds = new Set(), ids = new Set();
  let most = 0;
  for (let i = 0; i < 15 * 60 * 5; i++) {
    const a = i / 900;
    mobs.tick(0.2, player, { look: { x: Math.sin(a), z: Math.cos(a) } });
    for (const m of mobs.list) { kinds.add(m.type); ids.add(m.id); }
    most = Math.max(most, mobs.wild());
  }
  const all = [...MOBS_BY_ID.values()].filter((m) => m.biomes.includes('plains')).map((m) => m.id);
  assert.deepEqual(all.filter((k) => !kinds.has(k)), [], 'every kind of the plains came by');
  assert.ok(ids.size > 45, `${ids.size} different animals`);
  assert.ok(most <= mobs.cap, 'never more than the cap');
  pass(`15 minutes at home: ${ids.size} different animals, all ${all.length} kinds of the plains, never over ${mobs.cap}`);
}

{ // What goes, and what never does.
  const mobs = new Mobs({ world, rand: rng(4), cap: 12 });
  const behind = Array.from({ length: 4 }, (_, i) => put(mobs, 'cow', 96 + i * 2, 150));
  const ahead = Array.from({ length: 4 }, (_, i) => put(mobs, 'cow', 96 + i * 2, 45));
  const near = put(mobs, 'cow', 100, 120);
  const mine = put(mobs, 'cow', 100, 152); mine.penId = 'p';
  const horse = put(mobs, 'horse', 104, 152); horse.owned = true;
  const hurt = put(mobs, 'cow', 104, 150); hurt.hp -= 1;
  const r = mobs.turnOver(player, look);
  assert.equal(r.left, 4);
  assert.ok(behind.every((m) => !mobs.list.includes(m)), 'the herd behind you moved on');
  for (const [m, why] of [...ahead.map((m) => [m, 'in front of you']), [near, 'close by'], [mine, 'in your pen'], [horse, 'your horse'], [hurt, 'wounded']]) assert.ok(mobs.list.includes(m), `one ${why} stays`);
  assert.ok(r.came > 0, 'and another herd came');
  const fresh = mobs.list.slice(-r.came);
  assert.ok(fresh.every((m) => m.type !== 'cow'), 'of another kind');
  assert.ok(fresh.every((m) => !mobs.inView(m.x, m.z, player, { x: 0, z: -1 }) || Math.hypot(m.x - player.x, m.z - player.z) > 20), 'not in front of you');
  pass('a herd out of sight leaves; yours, hurt, near and seen ones stay');
}

{ // Too few about: nothing is sent off.
  const mobs = new Mobs({ world, rand: rng(5) });
  for (let i = 0; i < 5; i++) put(mobs, 'cow', 96 + i, 150);
  assert.equal(mobs.turnOver(player, look), null);
  assert.equal(mobs.list.length, 5);
  pass('a land hunted almost empty is left to fill up');
}

{ // A home with no plains near it still sees the animals you can keep.
  const wood = plains();
  const oak = BIOMES.findIndex((b) => b.id === 'forestBirch'), open = BIOMES.findIndex((b) => b.id === 'plains');
  wood.biomeMap.fill(oak);
  wood.gen = { biomeIndexAt: (x) => (x > 230 ? open : oak) };
  const mobs = new Mobs({ world: wood, rand: rng(6) });
  const kinds = new Set();
  for (let i = 0; i < 20 * 60 * 5; i++) { mobs.tick(0.2, player, { look: { x: Math.sin(i / 900), z: Math.cos(i / 900) } }); for (const m of mobs.list) kinds.add(m.type); }
  assert.ok(kinds.has('sheep') && kinds.has('horse'), `sheep and horses came from the plains beyond: ${[...kinds]}`);
  pass('sheep and horses visit a home in the woods');
}

{ // A raptor on the other side of a wall.
  const bites = (wall) => {
    const w = plains(48);
    if (wall) for (let z = 10; z < 38; z++) for (let y = 5; y < 9; y++) w.setBlock(24, y, z, 3, { byHand: false });
    let n = 0;
    const mobs = new Mobs({ world: w, rand: rng(7), cap: 0, onBite: () => n++ });
    put(mobs, 'raptor', 25.4, 24.5);
    for (let i = 0; i < 90; i++) mobs.tick(1 / 30, { x: 23.7, y: 5, z: 24.5 });
    return n;
  };
  assert.ok(bites(false) >= 2, 'in the open it bites');
  assert.equal(bites(true), 0, 'through a wall it cannot');
  pass('nothing bites through a wall');
}
