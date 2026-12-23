import { World } from '../src/world/World.js';
import { ChunkMesher } from '../src/world/ChunkMesher.js';
import { generateEndlessWorld } from '../src/world/StarterWorld.js';

/**
 * Reported directly: "Still not liking the performance. We should find some
 * way to have it faster lighter and better without compromising gameplay and
 * render distance."
 *
 * Two findings, measured. Building one chunk's mesh took ~23ms — longer than
 * a whole frame, paid on every block you break and every chunk that streams
 * in — most of it Map lookups per cell and growing plain arrays per quad.
 * And ~88% of every chunk's triangles were the walls of caves sealed inside
 * the rock, drawn for every chunk out to the horizon though nobody on the
 * surface could ever see them. ChunkMesher now reads a flat padded copy of
 * the chunk, writes typed arrays, and puts faces that look into sealed air
 * in a separate deep mesh that Game only draws near the player.
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const STONE = 3;
const scene = { add() {}, remove() {} };

function deepAndSurface(chunk) {
  const out = { deep: 0, surface: 0 };
  for (const m of chunk.mesh.values()) out[m.userData.deep ? 'deep' : 'surface'] += m.geometry.index.count / 6;
  return out;
}

// --- a sealed cave goes deep; the same cave opened to the sky doesn't --------

{
  const world = new World({ sizeX: 16, sizeZ: 16, height: 32 });
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 20; y++) world.setBlock(x, y, z, STONE);
  // a 3x3x3 pocket, sealed
  for (let x = 6; x < 9; x++) for (let z = 6; z < 9; z++) for (let y = 8; y < 11; y++) world.setBlock(x, y, z, 0);
  const mesher = new ChunkMesher(scene);
  const chunk = world.getChunk(0, 0);
  mesher.rebuild(world, chunk);
  const sealed = deepAndSurface(chunk);
  ok(`a sealed pocket's six walls are all deep (${sealed.deep} deep quads)`, sealed.deep === 6);
  ok('and the ground above it is ordinary surface', sealed.surface >= 1);

  // a shaft down into it: now it's part of the open world
  for (let y = 11; y < 20; y++) world.setBlock(7, y, 7, 0);
  mesher.rebuild(world, chunk);
  const open = deepAndSurface(chunk);
  ok(`dig a shaft down to it and nothing is deep any more (${open.deep})`, open.deep === 0);
}

// --- a cave at a chunk's corner is still sealed ------------------------------
// The padded copy's corner columns hold no blocks, so they used to read as a
// shaft of open sky to the bottom of the world, and any cave touching one was
// drawn to the horizon: under a big mountain, most of them.

{
  const world = new World({ sizeX: 48, sizeZ: 48, height: 32 });
  for (let x = 0; x < 48; x++) for (let z = 0; z < 48; z++) for (let y = 0; y < 20; y++) world.setBlock(x, y, z, STONE);
  // A two-block pocket across the border, at the middle chunk's corner.
  world.setBlock(16, 8, 15, 0);
  world.setBlock(16, 8, 16, 0);
  const mesher = new ChunkMesher(scene);
  const chunk = world.getChunk(1, 1);
  mesher.rebuild(world, chunk);
  const s = deepAndSurface(chunk);
  ok(`a sealed cave at a chunk's corner is deep, not open to the sky (${s.deep} deep quads)`, s.deep === 4 && s.surface === 1);
}

// --- a wood whose crowns meet is no cave roof --------------------------------
// Leaves over every column of a chunk sealed the ground below them, and from
// 80 blocks away there was a hole to the sky between the trunks.

{
  const world = new World({ sizeX: 48, sizeZ: 48, height: 32 });
  for (let x = 0; x < 48; x++) for (let z = 0; z < 48; z++) {
    for (let y = 0; y < 10; y++) world.setBlock(x, y, z, STONE);
    for (let y = 18; y < 21; y++) world.setBlock(x, y, z, 5);
  }
  const mesher = new ChunkMesher(scene);
  const chunk = world.getChunk(1, 1);
  mesher.rebuild(world, chunk);
  const s = deepAndSurface(chunk);
  let floor = false;
  for (const m of chunk.mesh.values()) {
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    if (!m.userData.deep) for (let i = 0; i < p.count; i++) if (p.getY(i) === 10 && n.getY(i) > 0) floor = true;
  }
  ok('the ground under a closed roof of leaves is drawn from any distance', floor);
  ok(`the faces inside the leaves are still only drawn up close (${s.deep} deep quads)`, s.deep > 0 && s.surface <= 16 * 16 * 2 + 1);
}

// --- a real world: most of the triangles are sealed, and it builds fast ------

{
  const { world } = generateEndlessWorld({ seed: 4242 });
  const mesher = new ChunkMesher(scene);
  const chunks = [];
  for (let cx = 10; cx < 16; cx++) for (let cz = -3; cz < 3; cz++) chunks.push(world.getChunk(cx, cz));
  for (let cx = 9; cx < 17; cx++) for (let cz = -4; cz < 4; cz++) world.getChunk(cx, cz);
  for (const c of chunks) mesher.rebuild(world, c); // warm up
  let deep = 0, surface = 0;
  const t0 = performance.now();
  for (const c of chunks) {
    mesher.rebuild(world, c);
    const s = deepAndSurface(c);
    deep += s.deep; surface += s.surface;
  }
  const ms = (performance.now() - t0) / chunks.length;
  ok(`most generated faces are sealed caves, culled at a distance (${Math.round(deep / (deep + surface) * 100)}%)`, deep / (deep + surface) > 0.5);
  // Generous: ~6ms here, ~23ms before. Loose enough for a slow CI box, tight
  // enough that the old per-cell Map lookups would fail it.
  ok(`a chunk builds in well under a frame's worth of time (${ms.toFixed(1)}ms)`, ms < 16);
}

process.exit(f ? 1 : 0);
