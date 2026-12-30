import { hash01 } from './ChunkGen.js';
import { deepChunk } from './theDeep.js';
import { librarySite } from './library.js';
import { LICHEN_STONE } from '../config/blocks.js';

/**
 * The drowned cellar (FISH-3), under the old library. Its door is an arch on
 * the bed of the black lake, two lamps on pillars over it. From there a ring
 * of flooded passages runs round under the island, blocked by a fall on one
 * side, with three rooms off it. From the far side one more passage goes to
 * the middle, and up through a hole in a floor: a dry room, straight under
 * the traveller's tablet, with two chests.
 *
 * The way there is about 90 blocks, 30 seconds of swimming, which is all the
 * breath you have (duilt/Breath.js). The dry room has air, for the way back.
 *
 * Laid out in (u, v): u from the middle towards the door, v to its side.
 */

/** The version of the deep that has it (see DEPTHS). */
export const DROWNED_DEPTHS = 8;
/** From the island's first air: the passages' floor, the first and last water in them, and their ceiling, which is the dry room's floor. */
const FLOOR = -10, LOW = -9, TOP = -6, CEILING = -5;
/** The ring: its middle, from the centre. The rooms off it: their middle and half width. */
const RING = 14, ROOM = 21, HALF = 4;
/** The dry room's half width inside, and its ceiling, which is the library's foundation. */
const DRY = 5, DRY_TOP = 0;
/** The furthest from the middle the door may be. */
const REACH = 46;
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const AIR = 0, WATER = 11, STONE_BRICK = 329, DARK_BRICK = 157, DARK_STONE = 156, DARK_PILLAR = 167, COBBLE = 8, MOSS = 22, GRAVEL = 23, CALCADA = 210,
  FIREFLY = 190, URN = 181, CHEST = 148, GOLD_TRIM = 159, RED_RUG = 35;

/** Where the cellar is: { x, y, z, side, door }, y the island's first air, `door` how far out the arch stands. Null in a world without it. */
export function drownedSite(gen) {
  if (!((gen?.depths ?? 0) >= DROWNED_DEPTHS)) return null;
  const at = librarySite(gen);
  if (!at || at.y + FLOOR < 2) return null;
  const kept = gen._drowned;
  if (kept && kept.x === at.x && kept.z === at.z && kept.y === at.y) return kept.site;
  let best = null;
  const first = Math.floor(hash01(3, 5, gen.seed ^ 0xd20) * 4);
  for (let i = 0; i < 4; i++) {
    const side = (first + i) % 4, door = doorOn(gen, at, side);
    if (door && (!best || door < best.door)) best = { x: at.x, y: at.y, z: at.z, side, door };
  }
  // No side with deep water by the island (1 world in 20): a pool is cut down to the door.
  best ??= { x: at.x, y: at.y, z: at.z, side: first === 1 ? 2 : first, door: 30, pool: true };
  gen._drowned = { x: at.x, y: at.y, z: at.z, site: best, chunks: null };
  return best;
}

/** How far out on one side the lake is as deep as the passages, three wide, for two blocks. 0 when it is not. */
function doorOn(gen, at, side) {
  const wet = (u, v) => {
    const [x, z] = place(at, side, u, v), d = deepChunk(gen, x >> 4, z >> 4);
    for (let y = at.y + LOW + 1; y <= at.y + TOP; y++) if (d?.block(x & 15, y, z & 15) !== WATER) return false;
    return !!d;
  };
  // South of the library its paving goes 33 out.
  for (let u = side === 1 ? 35 : 28; u < REACH; u++) if ([-1, 0, 1].every((v) => wet(u, v) && wet(u + 1, v))) return u;
  return 0;
}

const place = (at, side, u, v) => { const [a, b] = SIDES[side]; return [at.x + u * a - v * b, at.z + u * b + v * a]; };
/** The way a chest faces (0 -z, 1 +x, 2 +z, 3 -x) that looks along (du, dv). */
const facing = (side, du, dv) => { const [a, b] = SIDES[side], x = du * a - dv * b, z = du * b + dv * a; return z < 0 ? 0 : x > 0 ? 1 : z > 0 ? 2 : 3; };

const CHESTS = [
  { u: -4, v: 3, y: CEILING + 1, look: [1, 0], kind: 'drowned_tide' },
  { u: -4, v: -3, y: CEILING + 1, look: [1, 0], kind: 'drowned_gold' },
];
/** The kind of loot in the cellar's chest at (x, y, z), or null. */
export function drownedChest(gen, x, y, z) {
  const at = drownedSite(gen);
  return at ? CHESTS.find((c) => { const [cx, cz] = place(at, at.side, c.u, c.v); return cx === x && at.y + c.y === y && cz === z; })?.kind ?? null : null;
}

/** The back of its three side rooms, where a sunken chest or a clam lies (duilt/SeaFinds.js): { x, y, z, kind }. */
export function drownedFinds(gen) {
  const at = drownedSite(gen);
  if (!at) return [];
  return [[0, ROOM + 3, 'chest'], [0, -ROOM - 3, 'pearl'], [-ROOM - 3, 0, 'pearl']].map(([u, v, kind]) => {
    const [x, z] = place(at, at.side, u, v);
    return { x, y: at.y + LOW, z, kind };
  });
}

/** Writes the part of the cellar that falls in this chunk. */
export function stampDrowned(gen, chunk) {
  const at = drownedSite(gen);
  if (!at) return;
  const kept = gen._drowned;
  if (!kept.chunks) {
    kept.chunks = new Map();
    for (const [key, id] of drownedDesign(at, gen.seed)) {
      const [u, y, v] = key.split(',').map(Number), [x, z] = place(at, at.side, u, v), c = `${x >> 4},${z >> 4}`;
      if (!kept.chunks.has(c)) kept.chunks.set(c, []);
      kept.chunks.get(c).push(x, at.y + y, z, id);
    }
  }
  const list = kept.chunks.get(`${chunk.cx},${chunk.cz}`);
  if (list) for (let i = 0; i < list.length; i += 4) chunk.set(list[i] & 15, list[i + 1], list[i + 2] & 15, list[i + 3]);
}

/** Every block, from the middle of the island at its first air: Map of `u,y,v` to id. */
export function drownedDesign({ side = 0, door = 30, pool = false }, seed = 0) {
  const cells = new Map();
  const roll = (a, b, salt) => hash01(a, b, seed ^ salt);
  const put = (u, y, v, id) => cells.set(`${u},${y},${v}`, id);
  const fill = (u0, u1, y0, y1, v0, v1, id) => {
    for (let u = u0; u <= u1; u++) for (let y = y0; y <= y1; y++) for (let v = v0; v <= v1; v++) put(u, y, v, typeof id === 'function' ? id(u, y, v) : id);
  };
  // What is water inside, worked out first; the walls are then every cell next to it.
  const wet = new Set();
  const flood = (u0, u1, v0, v1) => { for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) wet.add(`${u},${v}`); };
  const R = RING + 1, r = RING - 1;
  flood(r, door, -1, 1);
  flood(-R, R, r, R); flood(-R, R, -R, -r); flood(r, R, -R, R); flood(-R, -r, -R, R);
  flood(-R, 1, -1, 1);
  for (const [u, v] of [[0, ROOM], [0, -ROOM], [-ROOM, 0]]) {
    flood(u - HALF, u + HALF, v - HALF, v + HALF);
    // Its door, one wide where the ring's wall was.
    if (v) flood(-1, 1, Math.min(v, Math.sign(v) * RING), Math.max(v, Math.sign(v) * RING)); else flood(u, -RING, -1, 1);
  }
  const wall = (u, y, v) => {
    const worn = roll(u * 31 + y, v * 17 + y * 5, 0xa1);
    // A patch of glowing lichen every few blocks, at the height of your eyes: enough to swim by.
    if (y === LOW + 2 && roll(u, v, 0xa2) < 0.11) return LICHEN_STONE;
    return worn < 0.12 ? MOSS : worn < 0.24 ? COBBLE : y === LOW || y === TOP ? DARK_BRICK : STONE_BRICK;
  };
  for (const key of wet) {
    const [u, v] = key.split(',').map(Number);
    const paved = roll(u, v, 0xa3);
    put(u, FLOOR, v, paved < 0.12 ? GRAVEL : paved < 0.3 ? MOSS : CALCADA);
    fill(u, u, LOW, TOP, v, v, WATER);
    put(u, CEILING, v, wall(u, CEILING, v));
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (wet.has(`${u + a},${v + b}`) || u + a > door) continue;
      for (let y = FLOOR; y <= CEILING; y++) put(u + a, y, v + b, wall(u + a, y, v + b));
    }
  }

  // ---- the door: open to the lake, two pillars with a lamp over the water ----
  fill(door + 1, door + 1, LOW, TOP, -1, 1, WATER);
  if (pool) { fill(door + 1, door + 4, LOW, -1, -1, 1, WATER); fill(door + 1, door + 4, 0, 6, -1, 1, AIR); }
  for (const v of [-2, 2]) {
    fill(door + 1, door + 1, FLOOR, -1, v, v, DARK_STONE);
    fill(door + 1, door + 1, 0, 1, v, v, DARK_PILLAR);
    put(door + 1, 2, v, FIREFLY);
  }
  fill(door, door, CEILING, CEILING, -2, 2, GOLD_TRIM);

  // ---- the fall: one way round the ring is shut ----
  const shut = roll(1, 2, 0xa4) < 0.5 ? 1 : -1;
  for (let u = 6; u <= 9; u++) for (let v = r; v <= R; v++) for (let y = LOW; y <= TOP; y++) put(u, y, shut * v, roll(u * 5 + y, v, 0xa5) < 0.4 ? GRAVEL : COBBLE);

  // ---- the rooms: four pillars and what fell in the corners. Whole blocks only: anything else stands in a cube of air ----
  for (const [u, v] of [[0, ROOM], [0, -ROOM], [-ROOM, 0]]) {
    for (const a of [-2, 2]) for (const b of [-2, 2]) fill(u + a, u + a, LOW, TOP, v + b, v + b, DARK_STONE);
    for (const a of [-HALF, HALF]) for (const b of [-HALF, HALF]) {
      if (roll(u + a, v + b, 0xa6) < 0.7) put(u + a, LOW, v + b, COBBLE);
      put(u + a, TOP, v + b, LICHEN_STONE);
    }
  }

  // ---- the dry room ----
  const D = DRY + 1;
  fill(-D, D, CEILING, DRY_TOP, -D, D, (u, y, v) => (y === DRY_TOP || Math.max(Math.abs(u), Math.abs(v)) === D ? (y === CEILING + 2 ? STONE_BRICK : DARK_BRICK)
    : y === CEILING ? ((u + v) & 1 ? CALCADA : DARK_BRICK) : AIR));
  // The hole in its floor, water to the brim, a gold rim round it.
  for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) put(u, CEILING, v, Math.max(Math.abs(u), Math.abs(v)) === 2 ? GOLD_TRIM : WATER);
  for (const u of [-DRY, DRY]) for (const v of [-DRY, DRY]) { fill(u, u, CEILING + 1, DRY_TOP - 2, v, v, DARK_PILLAR); put(u, DRY_TOP - 1, v, FIREFLY); }
  for (let v = -4; v <= 4; v++) put(-4, CEILING + 1, v, RED_RUG);
  for (const v of [-4, 0, 4]) put(4, CEILING + 1, v, URN);
  for (const c of CHESTS) put(c.u, c.y, c.v, CHEST + facing(side, ...c.look));
  return cells;
}
