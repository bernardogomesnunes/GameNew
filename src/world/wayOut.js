import { isFluid } from '../config/blocks.js';

/**
 * PLAY-38: whether someone on foot can walk, jump, drop or swim out of where
 * they stand. Nobody can dig or place outside their own border, so a crack
 * three blocks deep in a lake's bank held a player there for good (the
 * playthrough of 1 January: 420 blocks from home, 13 minutes).
 *
 * A cell is where your feet are: free, with free space over it, and firm
 * ground or water under it. From one you go up a block, down any number, or,
 * out of water, up the rock beside it (player/PlayerController.js climb()).
 */

/** This far off, under the open sky, is out. */
const AWAY = 32;
/** Cells looked at before giving up. Past this it is a cave system, and nobody knows the way. */
const LIMIT = 9000;
/** How far off a place to be set down is looked for. */
const NEAR = 48;

const key = (x, y, z) => `${x},${y},${z}`;
const solid = (world, x, y, z) => world.collisionBoxAt(x, y, z) != null;
const fits = (world, x, y, z) => !solid(world, x, y, z) && !solid(world, x, y + 1, z);
const wet = (world, x, y, z) => isFluid(world.getBlock(x, y, z));
const stands = (world, x, y, z) => fits(world, x, y, z) && (wet(world, x, y, z) || solid(world, x, y - 1, z));
const loaded = (world, x, z) => world.hasChunk(x >> 4, z >> 4);

function underSky(world, x, y, z) {
  for (let h = y; h < world.height; h++) if (solid(world, x, h, z)) return false;
  return true;
}

/** Every cell you can go to next from (x, y, z). */
function* steps(world, x, y, z) {
  const swims = wet(world, x, y, z);
  if (swims) {
    if (fits(world, x, y + 1, z) && wet(world, x, y + 1, z)) yield [x, y + 1, z];
    if (fits(world, x, y - 1, z)) yield [x, y - 1, z];
  }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, nz = z + dz;
    if (!loaded(world, nx, nz)) continue;
    if (fits(world, nx, y, nz)) {
      // Level, or off the edge and down to whatever is there.
      let d = y;
      while (d > 1 && !wet(world, nx, d, nz) && !solid(world, nx, d - 1, nz)) d--;
      yield [nx, d, nz];
      continue;
    }
    // Up: a jump is one block, a swimmer's hands go as high as the rock does.
    for (let up = y + 1; up < world.height - 2; up++) {
      if (!fits(world, x, up, z)) break;
      if (fits(world, nx, up, nz)) { if (stands(world, nx, up, nz)) yield [nx, up, nz]; break; }
      if (!swims) break;
    }
  }
}

/**
 * Looks for the way out from `pos`. Returns { out: [x, y, z], first: [x, y, z] }
 * (where it comes out, and a spot a few steps along it), or { out: null, seen }.
 */
export function wayOut(world, pos, { limit = LIMIT, away = AWAY } = {}) {
  const s = [Math.floor(pos.x), Math.floor(pos.y + 0.01), Math.floor(pos.z)];
  const from = new Map([[key(...s), null]]), queue = [s];
  for (let i = 0; i < queue.length && from.size < limit; i++) {
    const c = queue[i];
    if (Math.hypot(c[0] - s[0], c[2] - s[2]) >= away && underSky(world, ...c)) {
      const path = [];
      for (let p = c; p; p = from.get(key(...p))) path.push(p);
      return { out: c, first: path[Math.max(0, path.length - 9)] };
    }
    for (const n of steps(world, ...c)) {
      const k = key(...n);
      if (!from.has(k)) { from.set(k, c); queue.push(n); }
    }
  }
  return { out: null, seen: from };
}

/**
 * For whoever has no way out: the nearest dry ground under the open sky that
 * does have one, or null. The cells they could already reach do not count.
 */
export function setDown(world, pos, seen) {
  const cx = Math.floor(pos.x), cz = Math.floor(pos.z);
  let tries = 0;
  for (let r = 1; r <= NEAR; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = cx + dx, z = cz + dz;
    if (!loaded(world, x, z)) continue;
    const land = world.surfaceHeight(x, z) | 0;
    const y = [land + 1, land, land + 2].find((h) => stands(world, x, h, z));
    if (y == null || wet(world, x, y, z) || wet(world, x, y - 1, z) || !underSky(world, x, y, z) || seen?.has(key(x, y, z))) continue;
    if (wayOut(world, { x: x + 0.5, y, z: z + 0.5 }).out) return { x: x + 0.5, y, z: z + 0.5 };
    if (++tries >= 12) return null;
  }
  return null;
}
