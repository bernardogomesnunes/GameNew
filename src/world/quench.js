import { LAVA, isClear } from '../config/blocks.js';

const OBSIDIAN = 14;

/**
 * PLAY-41: water poured on a lava pool cools its top into Obsidian.
 *
 * The Stone Ring needs four Obsidian and its sanctuary about forty. Nothing in
 * the ground gave any: the only Obsidian the land makes is in the dragon nests,
 * outside every border. Lava pools lie in the caves under your own land.
 */

/** How many blocks of a pool one bucket cools. */
export const QUENCH = 9;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Still lava with nothing on it: the top of a pool. */
const top = (world, x, y, z) => world.getBlock(x, y, z) === LAVA && isClear(world.getBlock(x, y + 1, z));

/** The lava one bucket reaches: the block aimed at, and the pool's top nearest to it. */
export function quenched(world, hit, most = QUENCH) {
  const start = [[hit.x, hit.y, hit.z], [hit.placeX, hit.placeY - 1, hit.placeZ]].find((p) => world.getBlock(...p) === LAVA);
  if (!start) return [];
  const out = [], seen = new Set([start.join()]), queue = [start];
  while (queue.length && out.length < most) {
    const [x, y, z] = queue.shift();
    out.push({ x, y, z, prev: LAVA, next: OBSIDIAN });
    for (const [dx, dz] of SIDES) {
      const key = [x + dx, y, z + dz].join();
      if (seen.has(key) || !top(world, x + dx, y, z + dz)) continue;
      seen.add(key);
      queue.push([x + dx, y, z + dz]);
    }
  }
  return out;
}
