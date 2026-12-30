import { isClear, isFluid } from '../config/blocks.js';

/**
 * Tremors (UNDER-8): down in the great caves the ground shakes now and then,
 * and a wall near you splits open on a rich seam. It stays open for a few
 * minutes. What you have not dug by then is rock again.
 *
 * This part is only which wall and which blocks; game/GameTremor.js says when.
 */

const AIR = 0, STONE = 3, LICHEN = 668, IRON = 38, COPPER = 39, GOLD = 40, AMETHYST = 254, DIAMOND = 250, LAVA = 45;
/** Rock the land made by itself. A wall with anything else in it is somebody's. */
const ROCK = new Set([3, 17, 23, 38, 39, 40, 238, 250, 254, 379, LICHEN]);
/** How far off a wall may be, and how far into it the crack goes. */
const NEAR = 7, FAR = 38, DEEP = 5;
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** What a seam holds, the best of it deepest: about a dozen ores, and never more than one diamond. */
export function seamOf(rand) {
  const out = [];
  for (let i = 0; i < 4 + Math.floor(rand() * 2); i++) out.push(rand() < 0.6 ? IRON : COPPER);
  for (let i = 0; i < 3 + Math.floor(rand() * 2); i++) out.push(GOLD);
  for (let i = 0; i < 2 + Math.floor(rand() * 2); i++) out.push(AMETHYST);
  if (rand() < 0.6) out.push(DIAMOND);
  return out;
}

/**
 * A wall near `from` that can split, or null: { x, y, z, dir }, the first
 * block of rock at floor height and the way into it. `may(x, z)` says where
 * you are allowed to dig.
 */
export function findWall(world, from, rand, may = () => true) {
  const get = (x, y, z) => world.getBlock(x, y, z), solid = (id) => !isClear(id) && !isFluid(id);
  const y0 = Math.floor(from.y) + 1, start = Math.floor(rand() * 4);
  for (let go = 0; go < 90; go++) {
    const dir = (start + go) & 3, [fx, fz] = STEP[dir], [sx, sz] = STEP[(dir + 1) & 3], off = Math.round((rand() * 2 - 1) * 14);
    let x = Math.floor(from.x) + sx * off, z = Math.floor(from.z) + sz * off, far = 0;
    if (!isClear(get(x, y0, z))) continue;
    while (far < FAR && isClear(get(x + fx, y0, z + fz))) { x += fx; z += fz; far++; }
    if (far < NEAR || far >= FAR || !solid(get(x + fx, y0, z + fz))) continue;
    // Down to the ground in front of it.
    let y = y0;
    while (y > 5 && y0 - y < 12 && isClear(get(x, y - 1, z))) y--;
    if (get(x, y - 1, z) === AIR || get(x, y - 1, z) === LAVA) continue;
    x += fx; z += fz;
    if (!may(x, z) || !may(x + fx * DEEP, z + fz * DEEP)) continue;
    let whole = true;
    for (let a = 0; whole && a <= DEEP + 1; a++) for (let s = -3; whole && s <= 3; s++) for (let h = -1; h <= 7; h++) {
      const id = get(x + fx * a + sx * s, y + h, z + fz * a + sz * s);
      // Its face may be rough; behind it the rock has to be whole.
      if (!ROCK.has(id) && !(id === AIR && a < 3)) { whole = false; break; }
    }
    if (whole) return { x, y, z, dir };
  }
  return null;
}

/** The blocks of a crack: [{ x, y, z, was, id }], the opening first and then the seam round it. */
export function crackCells(world, wall, rand, seam = seamOf(rand)) {
  const [fx, fz] = STEP[wall.dir], [sx, sz] = STEP[(wall.dir + 1) & 3], gap = new Map(), key = (a, h, s) => `${a},${h},${s}`;
  // Wide enough to walk into at the bottom, and a thin leaning split above that.
  const bend = rand() < 0.5 ? 1 : -1;
  for (let a = 0; a < DEEP; a++) for (let h = 0; h < 6 - a; h++) {
    const more = a < 2 ? 1 : 0, lean = h < 3 ? 0 : bend * Math.round((h - 2) / 2 + rand() * 0.6);
    for (let s = 0; s <= (h < 3 ? 1 + more : h < 4 ? more : 0); s++) gap.set(key(a, h, s + lean), [a, h, s + lean]);
  }
  const at = (a, h, s) => ({ x: wall.x + fx * a + sx * s, y: wall.y + h, z: wall.z + fz * a + sz * s }), cells = [], sides = new Map();
  const put = (a, h, s, id) => { const c = at(a, h, s), was = world.getBlock(c.x, c.y, c.z); if (was !== AIR && !isFluid(was)) cells.push({ ...c, was, id }); };
  for (const [a, h, s] of gap.values()) {
    put(a, h, s, AIR);
    for (const [i, j, k] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) { const n = [a + i, h + j, s + k]; if (!gap.has(key(...n)) && n[0] > 0) sides.set(key(...n), n); }
  }
  // The seam: what is worth most furthest in, and a glow at the back to find it by.
  const rocky = ([a, h, s]) => { const c = at(a, h, s); return ROCK.has(world.getBlock(c.x, c.y, c.z)); };
  const spots = [...sides.values()].filter(rocky).map((n) => ({ n, w: n[0] + rand() * 1.6 })).sort((p, q) => p.w - q.w).map((q) => q.n);
  const glow = spots.findIndex(([a, h]) => a >= 2 && h >= 1 && h <= 3);
  if (glow >= 0) put(...spots.splice(glow, 1)[0], LICHEN);
  const step = spots.length / seam.length;
  seam.forEach((id, i) => { const n = spots[Math.floor(i * step)]; if (n) put(...n, id); });
  return cells;
}

/** The blocks that close it again, where nobody has dug or built since: [{ x, y, z, next }]. */
export function closeCells(world, cells) {
  return cells.filter((c) => world.getBlock(c.x, c.y, c.z) === c.id).map((c) => ({ x: c.x, y: c.y, z: c.z, next: ROCK.has(c.was) ? c.was : STONE }));
}
