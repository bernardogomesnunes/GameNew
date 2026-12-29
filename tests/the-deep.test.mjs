// UNDER-1: the great caves (src/world/theDeep.js), and opening them under an old world (src/world/deepen.js).
import assert from 'node:assert/strict';
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { World, Chunk } from '../src/world/World.js';
import { DEPTHS, ROOF, CELL, galleryAt, deepChunk } from '../src/world/theDeep.js';
import { deepen } from '../src/world/deepen.js';
import { terrainConfig } from '../src/world/terrainPayload.js';
import { generateEndlessWorld } from '../src/world/StarterWorld.js';
import { LICHEN_STONE, lightOf, BLOCKS_BY_ID } from '../src/config/blocks.js';
import { ITEM_FOR_BLOCK } from '../src/config/items.js';

let passed = 0, failed = 0;
const ok = (name, cond, extra = '') => { if (cond) { passed++; console.log(`  ok  ${name}`); } else { failed++; console.log(`FAIL  ${name} ${extra}`); } };

const WATER = 11, LAVA = 45;
// The caves alone: tests/library.test.mjs has what stands in them.
const make = (seed, depths = 1, home = {}) => new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths, ...home });

ok('a new world has the deep', generateEndlessWorld({ seed: 7 }).world.gen.depths === DEPTHS);
ok('a world from before has none', make(7, 0).depths === 0 && deepChunk(make(7, 0), 0, 0) === null);

for (const seed of [71823, 5, 99]) {
  const gen = make(seed), world = new World({ height: WORLD_HEIGHT, gen });
  const g = galleryAt(gen, 0, 0);
  ok(`${seed}: a gallery under the start`, g && g.x === 0 && g.z === 0);
  ok(`${seed}: it is 40 or more high`, g.roof - g.floor >= 40, `${g.floor} to ${g.roof}`);
  let around = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (galleryAt(gen, i, j)) around++;
  ok(`${seed}: and one on every side`, around === 9, around);

  // The roof stays under the lowest ground, and the library's ground is level.
  let worst = Infinity, level = true, open = 0, high = 0;
  for (let x = -80; x <= 80; x += 3) for (let z = -80; z <= 80; z += 3) {
    const h = gen.heightAt(x, z);
    let top = 0;
    const deep = deepChunk(gen, x >> 4, z >> 4);
    for (let y = 70; y > 2; y--) if (deep && deep.block(x & 15, y, z & 15) === 0) { top = y; break; }
    if (top) worst = Math.min(worst, h - top);
    if (Math.hypot(x, z) < 24 && (world.getBlock(x, g.floor, z) !== 0 || !world.getBlock(x, g.floor - 1, z))) level = false;
    if (Math.hypot(x, z) < 24) { open++; let y = g.floor; while (!world.getBlock(x, y, z)) y++; if (y - g.floor >= 30) high++; }
  }
  ok(`${seed}: ${ROOF} blocks of ground or more over it`, worst >= ROOF, worst);
  ok(`${seed}: the ground for the library is level and clear`, level);
  ok(`${seed}: with 30 blocks or more of air over most of it`, high / open > 0.9, high / open);

  // Every gallery next to home can be walked to: a step up or down of one block at a time.
  const free = (x, y, z) => { const b = world.getBlock(x, y, z); return b === 0 || b === WATER; };
  const stand = (x, y, z) => free(x, y, z) && free(x, y + 1, z) && (!free(x, y - 1, z) || world.getBlock(x, y - 1, z) === WATER) && world.getBlock(x, y - 1, z) !== LAVA;
  const seen = new Set(), queue = [[0, g.floor, 0]], reach = new Set();
  const key = (x, y, z) => (x + 512) * 1048576 + (z + 512) * 512 + y;
  seen.add(key(0, g.floor, 0));
  while (queue.length) {
    const [x, y, z] = queue.pop();
    reach.add(`${Math.round(x / CELL)},${Math.round(z / CELL)}`);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1, -2, -3]) {
      const a = x + dx, b = y + dy, c = z + dz;
      if (Math.max(Math.abs(a), Math.abs(c)) > CELL + 30 || b > 74 || !stand(a, b, c)) continue;
      if (dy > 0 && !free(x, y + 2, z)) continue;
      if (dy < 0 && !free(a, y + 1, c)) continue;
      const k = key(a, b, c);
      if (!seen.has(k)) { seen.add(k); queue.push([a, b, c]); }
    }
  }
  const near = ['1,0', '-1,0', '0,1', '0,-1'].filter((k) => reach.has(k)).length;
  ok(`${seed}: you can walk from the start's gallery to the four beside it`, near === 4, [...reach].join(' '));

  // What is in the walls.
  const count = {};
  for (let cx = -5; cx <= 5; cx++) for (let cz = -5; cz <= 5; cz++) {
    const deep = deepChunk(gen, cx, cz);
    if (!deep) continue;
    for (let lx = 0; lx < 16; lx++) for (let lz = 0; lz < 16; lz++) for (let y = 3; y <= deep.top; y++) {
      const b = deep.block(lx, y, lz);
      if (b > 0) count[b] = (count[b] ?? 0) + 1;
    }
  }
  ok(`${seed}: iron, copper, coal and gold in the walls`, [38, 39, 379, 40].every((id) => count[id] >= 20), JSON.stringify(count));
  ok(`${seed}: few diamonds`, (count[250] ?? 0) <= 40, count[250]);
  ok(`${seed}: lichen glows in them`, count[LICHEN_STONE] >= 80, count[LICHEN_STONE]);
}
ok('lichen gives light and is yours when mined', lightOf(LICHEN_STONE) && ITEM_FOR_BLOCK.get(LICHEN_STONE) === 'lichen_stone' && BLOCKS_BY_ID.get(LICHEN_STONE).name === 'Lichen Stone');

// The same land whatever order it is made in, and where the settlement moves the caves move too.
{
  const a = make(41), b = make(41), at = (gen, cx, cz) => { const c = new Chunk(cx, cz, WORLD_HEIGHT); gen.fill(null, c); return c.data; };
  const list = [[0, 0], [4, 0], [-5, 2], [3, -7]];
  const first = list.map(([x, z]) => at(a, x, z)), second = list.toReversed().map(([x, z]) => at(b, x, z)).toReversed();
  ok('chunks are the same in any order', first.every((d, i) => d.length === second[i].length && d.every((v, k) => v === second[i][k])));
  b.biomes.centreX = 300;
  ok('the galleries follow the settlement', galleryAt(b, 0, 0).x === 300);
}

// An old world: opened under what somebody dug and built.
{
  const world = new World({ height: WORLD_HEIGHT, gen: make(71823, 0) });
  const g = galleryAt(make(71823), 0, 0), y = g.floor + 20;
  // A tunnel, a room of planks, and saved chunks round them.
  for (let x = 2; x < 14; x++) for (let h = 0; h < 2; h++) world.setBlock(x, y + h, 5, 0);
  for (let x = 4; x < 9; x++) for (let z = 9; z < 14; z++) world.setBlock(x, y - 1, z, 7);
  for (let cx = -2; cx <= 2; cx++) for (let cz = -2; cz <= 2; cz++) world.getChunk(cx, cz).touched = true;
  const far = world.getChunk(9, 9);
  const top = world.getChunk(0, 0).data.slice(100 * 256);
  const work = deepen(world, { terrain: terrainConfig(world) });
  let step = work.next(), last = 0, rising = true;
  while (!step.done) { if (step.value < last) rising = false; last = step.value; step = work.next(); }
  ok('the caves are cut into the saved rock', step.value > 40000, step.value);
  ok('with a count that only goes up', rising && last === 1);
  ok('open air where a gallery is', world.getBlock(-20, y, -5) === 0 && world.getBlock(-20, y + 8, -5) === 0);
  ok('the tunnel keeps its floor and its roof', [3, 7, 12].every((x) => world.getBlock(x, y - 1, 5) && world.getBlock(x, y + 2, 5) && world.getBlock(x, y - 2, 5)));
  ok('the planks are still there', [4, 6, 8].every((x) => world.getBlock(x, y - 1, 11) === 7));
  ok('the ground above is as it was, but for the water in its rivers', world.getChunk(0, 0).data.slice(100 * 256).every((v, i) => v === top[i] || ([0, 11].includes(v) && [0, 11].includes(top[i]))));
  ok('land nobody touched is made again', !world.hasChunk(far.cx, far.cz) && world.gen.depths === DEPTHS);
  ok('the saved chunks are still yours', world.getChunk(0, 0).touched);
  ok('asked again, there is nothing left to do', deepen(world, { terrain: terrainConfig(world) }).next().done);

  // Saved and opened again it still has them.
  const back = World.deserialize(JSON.parse(JSON.stringify(world.serialize())), { makeGen: (o) => new ChunkGen(o) });
  ok('the save says so', back.gen.depths === DEPTHS && back.getBlock(-20, y, -5) === 0);
  const old = world.serialize(); delete old.depths;
  ok('a save from before says nothing, and has none', World.deserialize(old, { makeGen: (o) => new ChunkGen(o) }).gen.depths === 0);
}

console.log(`\n${passed} passed, ${failed} failed`);
assert.equal(failed, 0);
