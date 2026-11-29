import { AIR, BLOCKS_BY_ID, isFluid, isTrapdoor, doorPart, shapeOf, materialOf } from '../config/blocks.js';
import {
  GROUND_ROCK, SOFT_WALLS, GLASS_WALLS,
  CELLAR_MIN_CELLS, CELLAR_MAX_CELLS, CELLAR_MAX_SPAN, CELLAR_MAX_HEIGHT,
} from '../config/food.js';

// FOOD-7: what counts as a cellar (docs/design/food-keeping.md, section 7).

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

const isDoorLike = (id) => !!doorPart(id) || isTrapdoor(id);
const isFullCube = (id) => shapeOf(id) === 'cube';

/** A wall, floor or ceiling block: rock, wood or glass cube, or a door or trapdoor, open or shut. */
export function isHard(id) {
  if (id === AIR || isFluid(id)) return false;
  if (isDoorLike(id)) return true;
  if (GLASS_WALLS.includes(id)) return true;
  if (!isFullCube(id) || SOFT_WALLS.includes(id)) return false;
  const m = materialOf(id);
  return m === 'stone' || m === 'wood';
}

/** Ground over a cellar: dirt, grass, sand, clay, or the land's own rock. */
export function isGround(id) {
  if (id === AIR || !BLOCKS_BY_ID.has(id)) return false;
  return materialOf(id) === 'dirt' || GROUND_ROCK.includes(id);
}

/** A cell the room may contain: air, or something that is not a cube, door or fluid. */
function isInside(id) {
  if (id === AIR) return true;
  return !isFullCube(id) && !isDoorLike(id) && !isFluid(id);
}

/**
 * Flood fills from (x, y, z) and tells whether it sits in a cellar: a closed
 * room of hard blocks with ground on top. Reads at most 513 cells and their
 * neighbours, about 3,100 blocks. `known(x, z)` says whether a column is
 * loaded; when the fill reaches one that is not, the answer is null and the
 * caller keeps what it had.
 *
 * Returns true, false or null.
 */
export function inCellar(getBlock, x, y, z, known = () => true) {
  if (!known(x, z)) return null;
  if (!isInside(getBlock(x, y, z))) return false;
  const seen = new Set([`${x},${y},${z}`]);
  const queue = [[x, y, z]];
  let minX = x, maxX = x, minY = y, maxY = y, minZ = z, maxZ = z;
  for (let head = 0; head < queue.length; head++) {
    const [cx, cy, cz] = queue[head];
    for (const [dx, dy, dz] of DIRS) {
      const nx = cx + dx, ny = cy + dy, nz = cz + dz;
      if (seen.has(`${nx},${ny},${nz}`)) continue;
      if (!known(nx, nz)) return null;
      const id = getBlock(nx, ny, nz);
      if (isFluid(id)) return false;
      if (isInside(id)) {
        seen.add(`${nx},${ny},${nz}`);
        if (seen.size > CELLAR_MAX_CELLS) return false;
        queue.push([nx, ny, nz]);
        if (nx < minX) minX = nx; else if (nx > maxX) maxX = nx;
        if (ny < minY) minY = ny; else if (ny > maxY) maxY = ny;
        if (nz < minZ) minZ = nz; else if (nz > maxZ) maxZ = nz;
      } else if (!isHard(id)) return false;
    }
  }
  if (queue.length < CELLAR_MIN_CELLS) return false;
  if (maxX - minX + 1 > CELLAR_MAX_SPAN || maxZ - minZ + 1 > CELLAR_MAX_SPAN || maxY - minY + 1 > CELLAR_MAX_HEIGHT) return false;
  // Ground on top: the block above every ceiling block.
  for (const [cx, cy, cz] of queue) {
    if (seen.has(`${cx},${cy + 1},${cz}`)) continue;
    if (!isGround(getBlock(cx, cy + 2, cz))) return false;
  }
  return true;
}
