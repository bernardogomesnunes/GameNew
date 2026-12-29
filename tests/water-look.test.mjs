import { World } from '../src/world/World.js';
import { WaterFlow } from '../src/world/WaterFlow.js';
import { ChunkMesher } from '../src/world/ChunkMesher.js';
import { isFlowing, isWater } from '../src/config/blocks.js';
import { DEPTHS_SHOWN, FALLS, LIES, RUNS, SHORE_E, SHORE_N, SHORE_S, SHORE_W, WATER_DIP } from '../src/render/WaterLook.js';
import { ChunkGen } from '../src/world/ChunkGen.js';
import { eyeInWater } from '../src/game/GameDeep.js';

/**
 * Owner, 29 December: "Water does not look good overall." What the mesher
 * tells the water's own shader (render/WaterLook.js), where the surface
 * stands, what is no longer drawn, and that a fall goes into a lake.
 */
let p = 0, f = 0;
const ok = (n, c, more = '') => { if (c) p++; else { f++; console.log('FAIL', n, more); } };
const STONE = 3, WATER = 11;

/** A pool in stone: x, z 4..11, its bed a step deeper every column to the east; the surface at y 12. */
const pool = () => {
  const world = new World({ sizeX: 16, sizeZ: 16, height: 24 });
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y <= 12; y++) {
    const wet = x >= 4 && x <= 11 && z >= 4 && z <= 11 && y >= 12 - (x - 4);
    world.setBlock(x, y, z, wet ? WATER : STONE);
  }
  return world;
};
const quadsOf = (world, id = WATER) => {
  const chunk = world.getChunk(0, 0);
  new ChunkMesher({ add() {}, remove() {} }).rebuild(world, chunk);
  const out = [];
  for (const [key, mesh] of chunk.mesh) {
    if (key !== id && key !== `deep:${id}`) continue;
    const { position: P, normal: N, color: C } = mesh.geometry.attributes;
    for (let q = 0; q < P.count; q += 4) {
      const at = [0, 1, 2, 3].map((k) => [P.array[(q + k) * 3], P.array[(q + k) * 3 + 1], P.array[(q + k) * 3 + 2]]);
      const span = (a) => [Math.min(...at.map((v) => v[a])), Math.max(...at.map((v) => v[a]))];
      out.push({ x: span(0), y: span(1), z: span(2), n: [0, 1, 2].map((a) => N.array[q * 3 + a] / 127), deep: C.array[q * 3] * DEPTHS_SHOWN, shore: Math.round(C.array[q * 3 + 1] * 15), how: C.array[q * 3 + 2] });
    }
  }
  return out;
};

{
  const quads = quadsOf(pool());
  ok('only the surface is drawn: bed and banks hide the rest', quads.length > 0 && quads.every((q) => q.n[1] === 1), quads.length);
  ok('it stands an eighth of a block under its bank', quads.every((q) => q.y[0] === 13 - WATER_DIP && q.y[1] === 13 - WATER_DIP));
  const at = (x, z) => quads.find((q) => q.x[0] <= x && q.x[1] >= x + 1 && q.z[0] <= z && q.z[1] >= z + 1);
  let holes = 0;
  for (let x = 4; x <= 11; x++) for (let z = 4; z <= 11; z++) if (!at(x, z)) holes++;
  ok('with no hole in it', holes === 0, holes);
  ok('it knows how deep it is over each block', [4, 6, 9, 11].every((x) => Math.round(at(x, 7).deep) === x - 3), [4, 6, 9, 11].map((x) => at(x, 7).deep));
  ok('and which sides are shore', at(4, 7).shore === SHORE_W && at(11, 7).shore === SHORE_E && at(7, 4).shore === SHORE_N && at(7, 11).shore === SHORE_S && at(4, 4).shore === (SHORE_W | SHORE_N) && at(7, 7).shore === 0);
  ok('it lies', quads.every((q) => q.how === LIES));
}

// A block of water with air beside it: its sides end where its surface is.
{
  const world = new World({ sizeX: 16, sizeZ: 16, height: 24 });
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) world.setBlock(x, 0, z, STONE);
  for (const y of [1, 2]) world.setBlock(8, y, 8, WATER);
  const sides = quadsOf(world).filter((q) => q.n[1] === 0);
  ok('a side ends at the surface, and the block below joins it', sides.length >= 4 && Math.max(...sides.map((q) => q.y[1])) === 3 - WATER_DIP && sides.every((q) => q.y[1] === 2 || q.y[1] === 3 - WATER_DIP), sides.map((q) => q.y));
  ok('sides are drawn as falling water', sides.every((q) => q.how === FALLS));
}

// A fall into a lake.
{
  const world = new World({ sizeX: 32, sizeZ: 32, height: 24 }), flow = new WaterFlow(world);
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) { world.setBlock(x, 0, z, STONE); world.setBlock(x, 1, z, WATER); world.setBlock(x, 2, z, WATER); }
  for (let y = 3; y <= 8; y++) world.setBlock(16, y, 16, STONE);
  world.setBlock(16, 9, 16, WATER);
  flow.touch(16, 9, 16);
  for (let i = 0; i < 200 && flow.busy; i++) flow.step();
  let on = 0, falls = 0;
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) { if (isFlowing(world.getBlock(x, 3, z))) on++; if (isFlowing(world.getBlock(x, 6, z))) falls++; }
  ok('it runs off the top and falls down each side', falls === 4, falls);
  ok('and goes into the lake: no sheet of water on the water', on === 4, on);
  world.setBlock(16, 9, 16, 0); flow.touch(16, 9, 16);
  for (let i = 0; i < 200 && flow.busy; i++) flow.step();
  let left = 0;
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) for (let y = 3; y < 12; y++) if (isWater(world.getBlock(x, y, z))) left++;
  ok('its spring gone, it dries up', left === 0, left);
}

// Owner, 29 December: "when there's a corner block, like it downs one block the water should be flowing".
for (const down of [1, 4]) {
  const world = new World({ sizeX: 16, sizeZ: 16, height: 24 });
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 10; y++) {
    const bed = x < 8 ? 9 : 9 - down, wet = z >= 6 && z <= 8;
    if (y < bed || !wet) world.setBlock(x, y, z, STONE); else if (y === bed) world.setBlock(x, y, z, WATER);
  }
  const quads = quadsOf(world), edge = quads.filter((q) => q.how === RUNS), fall = quads.filter((q) => q.how === FALLS && q.n[0] > 0.9 && q.x[0] < 9), near = (a, b) => Math.abs(a - b) < 1e-3;
  ok(`${down} down: the last blocks before the edge run`, edge.length === 3 && edge.every((q) => q.x[0] === 7 && q.n[0] > 0.3 && q.y[1] === 10 - WATER_DIP && q.y[0] < 9.2), edge);
  ok(`${down} down: and fall all the way to the water below`, fall.length >= 3 && near(Math.min(...fall.map((q) => q.y[0])), 10 - down - WATER_DIP) && near(Math.max(...fall.map((q) => q.y[1])), edge[0].y[0]), fall.map((q) => q.y));
  ok(`${down} down: nothing but the surface lies flat`, quads.filter((q) => q.how === LIES).every((q) => q.n[1] === 1));
}

// A river is level from bank to bank, in a world of now, and wet in the same places as before.
{
  const now = new ChunkGen({ seed: 99, height: 200, homeX: 0, homeZ: 0, depths: 6 }), old = new ChunkGen({ seed: 99, height: 200, homeX: 0, homeZ: 0, depths: 5 });
  const flat = (gen) => {
    let n = 0, level = 0, high = 0;
    for (let k = 0; k < 40; k++) for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) {
      const X = (k % 8) * 170 - 680 + x, Z = (k >> 3) * 230 - 500 + z, w = gen.waterLevelAt(X, Z);
      if (!w || gen.seaLevelAt(X, Z) || w <= gen.heightAt(X, Z)) continue;
      n++;
      const lo = Math.max(0, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => { const v = gen.waterLevelAt(X + i, Z + j); return v > gen.heightAt(X + i, Z + j) ? w - v : 0; }));
      if (!lo) level++; if (lo > 1) high++;
    }
    return { n, level: level / n, high: high / n };
  };
  const a = flat(old), b = flat(now);
  ok('most of a river lies level now', b.n > 100 && b.level > 0.65 && b.level > a.level + 0.3, JSON.stringify([a, b]));
  ok('and hardly any of it stands two blocks over the rest', b.high < 0.08 && a.high > 0.25, JSON.stringify([a.high, b.high]));
  let same = true;
  for (let x = -600; x < 600; x += 7) for (let z = -600; z < 600; z += 7) if (!!now.waterLevelAt(x, z) !== !!old.waterLevelAt(x, z) || now.heightAt(x, z) !== old.heightAt(x, z)) same = false;
  ok('no bed and no bank has moved, so no place has either', same);
}

// Your eye under it.
{
  const world = pool(), eye = (y) => eyeInWater(world, { x: 11.5, y, z: 7.5 });
  ok('under the surface you are in it', eye(12.5) && eye(10));
  ok('between the surface and the top of its block you are not', !eye(12.95) && !eye(13.2));
  ok('one block down there is no such gap', eye(11.95));
}

console.log(`${p} passed, ${f} failed`);
process.exit(f ? 1 : 0);
