import { terrainGenerator } from './terrainPayload.js';
import { Chunk, CHUNK_SIZE } from './World.js';
import { DEPTHS } from './theDeep.js';
import { BRIDGE } from './ChunkGen.js';
import { LICHEN_STONE, WATER } from '../config/blocks.js';
import { BIOMES } from '../config/biomes.js';

/**
 * Opens the deep under a world made before it, or before a later part of it
 * (UNDER-1), and fills its rivers level. Saved chunks are kept whole, claimed land with them, so the new
 * caves would only ever have been past the border. This cuts them into the
 * saved rock, and only into rock nobody has touched.
 *
 * Each saved chunk is made twice, as the land was and as it is now, and where
 * the two differ the new block goes in, unless somebody dug or built within
 * KEEP blocks of it. A tunnel of yours that ends up in a gallery keeps a wall
 * of rock round it.
 */
const KEEP = 2;
const AIR = 0;
/** What the ground is made of by itself: rock, soil and ore. Anything else down there was put there. */
const GROUND = new Set([2, 3, 6, 17, 23, 38, 39, 40, 191, 192, 235, 236, 237, 238, 250, 251, 254, 379, LICHEN_STONE]);

/** What the top of the land is made of. */
const LAND = new Set([...GROUND, ...BIOMES.flatMap((b) => Object.values(b.surface).filter(Number.isInteger))]);
/** As high as a river stands. The deep itself ends well under it. */
const TOP = 150, DAYLIGHT = 100;

/** The cells of a saved chunk somebody has dug or built in, up to `top`. */
function handled(data, was, top) {
  const out = [];
  for (let i = 0; i < top * CHUNK_SIZE * CHUNK_SIZE; i++) {
    if (data[i] === was[i]) continue;
    // An ore the land would now put elsewhere is still nobody's work.
    if (GROUND.has(data[i]) && (GROUND.has(was[i]) || was[i] === AIR)) continue;
    // A tree cut down or a flower picked on a river's bank keeps no water out.
    if (data[i] === AIR && was[i] !== AIR && !LAND.has(was[i])) continue;
    out.push(i);
  }
  return out;
}

/**
 * `work(world)` in steps: a generator that yields after each chunk, with how
 * far along it is (0..1), so a loading screen can keep drawing. Afterwards the
 * world's own generator makes the deep too, and the chunks nobody has touched
 * are let go of, to be made again.
 */
export function* deepen(world, { terrain }) {
  const gen = world.gen;
  if (!world.endless || gen.depths >= DEPTHS) return 0;
  const before = terrainGenerator(terrain), after = terrainGenerator({ ...terrain, depths: DEPTHS });
  const saved = [...world.chunks.values()].filter((c) => c.touched);
  const top = Math.min(TOP, world.height), plane = CHUNK_SIZE * CHUNK_SIZE;
  const made = new Map(), hands = new Map(), key = (cx, cz) => `${cx},${cz}`;
  const total = saved.length * 2 || 1;
  let done = 0, cut = 0;
  for (const c of saved) {
    const was = new Chunk(c.cx, c.cz, world.height);
    before.fill(null, was);
    made.set(key(c.cx, c.cz), was.data.slice(0, top * plane));
    hands.set(key(c.cx, c.cz), handled(c.data, was.data, top));
    yield ++done / total;
  }
  const S = CHUNK_SIZE + 2 * KEEP, kept = new Uint8Array(S * S * (top + 2 * KEEP));
  for (const c of saved) {
    const now = new Chunk(c.cx, c.cz, world.height);
    after.fill(null, now);
    const was = made.get(key(c.cx, c.cz));
    // Round everything handled, here and just over the edges.
    kept.fill(0);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      for (const i of hands.get(key(c.cx + ox, c.cz + oz)) ?? []) {
        const x = (i % CHUNK_SIZE) + ox * CHUNK_SIZE + KEEP, z = (Math.floor(i / CHUNK_SIZE) % CHUNK_SIZE) + oz * CHUNK_SIZE + KEEP, y = Math.floor(i / plane) + KEEP;
        if (x < -KEEP || z < -KEEP || x >= S + KEEP || z >= S + KEEP) continue;
        for (let a = Math.max(0, x - KEEP); a <= Math.min(S - 1, x + KEEP); a++)
          for (let b = Math.max(0, z - KEEP); b <= Math.min(S - 1, z + KEEP); b++)
            for (let h = y - KEEP; h <= y + KEEP; h++) kept[(h * S + b) * S + a] = 1;
      }
    }
    let changed = false;
    for (let i = 0; i < top * plane; i++) {
      const next = now.data[i];
      if (next === was[i] || c.data[i] === next) continue;
      // Up in the daylight only the rivers have changed: their water, and the bridges on it.
      if (i >= DAYLIGHT * plane && next !== WATER && was[i] !== WATER && next !== BRIDGE && was[i] !== BRIDGE) continue;
      const lx = i % CHUNK_SIZE, lz = Math.floor(i / CHUNK_SIZE) % CHUNK_SIZE, y = Math.floor(i / plane);
      if (kept[((y + KEEP) * S + lz + KEEP) * S + lx + KEEP]) continue;
      if (!changed) { world.forgetLights(c); changed = true; }
      c.set(lx, y, lz, next);
      cut++;
    }
    if (changed) { c.dirty = true; world.scanLights(c, { placedOnly: true }); }
    yield ++done / total;
  }
  gen.depths = DEPTHS;
  gen._deep = null; // what stood where in the land as it was
  for (const [k, c] of world.chunks) if (!c.touched) { world.forgetLights(c); world.chunks.delete(k); }
  return cut;
}
