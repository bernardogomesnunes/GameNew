import { galleryAt, insideBy, tunnelPoints, CELL } from './theDeep.js';
import { townSite } from './townSite.js';
import { mineOf } from './deepMines.js';
import { hash01 } from './ChunkGen.js';
import { isFluid } from '../config/blocks.js';

/**
 * Where the beasts of the great caves sleep (AGE-7). No blocks: a lair is
 * found in a cave that is there already, so every world with the caves has
 * them, an old one too. Which gallery has one, and of which stone, comes from
 * the seed; the spot is the first flat, dry ground by its wall.
 *
 * All eight galleries round your own have one, and past them about half. The
 * stones take turns, so Sunstone and Nightstone are never far from each other.
 */
const SHARE = 0.55;
/** So many places are tried along the wall, this far in from it, and clear of a tunnel or a mine by this much. */
const TRIES = 16, IN_FROM_WALL = [9, 14, 20], OFF_TUNNEL = 11, OFF_MINE = 26;
/** Room over a beast, and round it. */
const HIGH = 6, ROUND = 3;

/** The lair of one square of the grid of galleries, or null: { key, gx, gz, x, z, floor, roof, kind }. */
export function lairOf(gen, gx, gz) {
  if (!(gen?.depths > 0) || (gx === 0 && gz === 0)) return null;
  const g = galleryAt(gen, gx, gz);
  if (!g) return null;
  if (g.lair !== undefined) return g.lair;
  const ring = Math.max(Math.abs(gx), Math.abs(gz)) === 1;
  if (townSite(gen, gx, gz) || (!ring && hash01(gx, gz, gen.seed ^ 0x1a12) > SHARE)) return g.lair = null;
  return g.lair = { key: `${gx},${gz}`, gx, gz, x: g.x, z: g.z, floor: g.floor, roof: g.roof, kind: (gx + gz) % 2 ? 'night' : 'sun' };
}

/** The lairs whose galleries are within `range` blocks, nearest first. */
export function lairsNear(gen, x, z, range = 110) {
  if (!(gen?.depths > 0)) return [];
  const { centreX, centreZ } = gen.biomes, gx = Math.round((x - centreX) / CELL), gz = Math.round((z - centreZ) / CELL), out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const l = lairOf(gen, gx + i, gz + j), d = l ? Math.hypot(l.x - x, l.z - z) : Infinity;
    if (d < range) out.push([d, l]);
  }
  return out.sort((a, b) => a[0] - b[0]).map(([, l]) => l);
}

/** The columns by a gallery's wall where its beast could lie, best first. */
export function lairPlaces(gen, lair) {
  const g = galleryAt(gen, lair.gx, lair.gz), points = tunnelPoints(gen, g.gx, g.gz), mine = mineOf(gen, g.gx, g.gz), out = [];
  const first = hash01(g.gx, g.gz, gen.seed ^ 0x1a13) * Math.PI * 2;
  for (const deep of IN_FROM_WALL) for (let i = 0; i < TRIES; i++) {
    const a = first + i * 2.4 + deep, ux = Math.cos(a), uz = Math.sin(a);
    let r = 8;
    while (r < g.a * 1.3 && insideBy(gen, g, g.x + ux * (r + 1), g.z + uz * (r + 1)) > deep) r++;
    const x = Math.round(g.x + ux * r), z = Math.round(g.z + uz * r);
    if (mine && Math.hypot(mine.x - x, mine.z - z) < OFF_MINE) continue;
    if (points.some((p) => Math.hypot(p.x - x, p.z - z) < OFF_TUNNEL)) continue;
    out.push({ x, z });
  }
  return out;
}

/** How high the floor is at a point near a nest at `y`, a few blocks up or down. */
export function groundBy(world, x, y, z) {
  const bx = Math.floor(x), bz = Math.floor(z);
  for (let k = Math.floor(y) + 2; k >= y - 4; k--) { const box = world.collisionBoxAt(bx, k, bz); if (box) return box.maxY; }
  return y;
}

/** The top of a gallery's dry floor in a column, with room over it, or null. */
function floorAt(world, x, z, from, to) {
  for (let y = from; y >= to; y--) {
    const id = world.getBlock(x, y, z);
    if (isFluid(id)) return null;
    if (!world.collisionBoxAt(x, y, z)) continue;
    for (let h = 1; h <= HIGH; h++) if (world.getBlock(x, y + h, z)) return null;
    return y + 1;
  }
  return null;
}

/**
 * The spot itself, in the world as it stands: { x, y, z }, null while the
 * land there is not made yet, or false when there is no room in the gallery.
 */
export function lairSpot(world, lair) {
  const places = lairPlaces(world.gen, lair);
  let waiting = false;
  // Room enough all round it first, then the best a broken floor has.
  for (const round of [ROUND, ROUND - 1]) {
    for (const { x, z } of places) {
      if (![[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => world.hasChunk((x + a * ROUND) >> 4, (z + b * ROUND) >> 4))) { waiting = true; continue; }
      const y = floorAt(world, x, z, lair.floor + 14, lair.floor - 4);
      if (y != null && flat(world, x, y, z, round)) return { x: x + 0.5, y, z: z + 0.5 };
    }
    if (waiting) return null;
  }
  return false;
}

/** Whether the ground round a spot is within a block of it, dry, with room over it. */
function flat(world, x, y, z, round) {
  for (let i = -round; i <= round; i++) for (let j = -round; j <= round; j++) {
    if (Math.hypot(i, j) > round + 0.3) continue;
    const h = floorAt(world, x + i, z + j, y + 2, y - 3);
    if (h == null || Math.abs(h - y) > 1) return false;
  }
  return true;
}
