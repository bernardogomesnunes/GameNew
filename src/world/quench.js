import { LAVA, isClear, isLavaFlow } from '../config/blocks.js';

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
// Beside it, or a step up or down: a pool dug into once is no longer flat.
const NEAR = [0, 1, -1].flatMap((dy) => [[1, dy, 0], [-1, dy, 0], [0, dy, 1], [0, dy, -1]]);

/** Still lava with nothing on it but lava running over it: the top of a pool. */
const top = (world, x, y, z) => {
  const over = world.getBlock(x, y + 1, z);
  return world.getBlock(x, y, z) === LAVA && (isClear(over) || isLavaFlow(over));
};

/** The lava one bucket reaches: the block aimed at, and the pool's top nearest to it. */
export function quenched(world, hit, most = QUENCH) {
  // What you aim at, or any lava the water would land on or beside.
  const { placeX: px, placeY: py, placeZ: pz } = hit;
  const start = [[hit.x, hit.y, hit.z], [px, py - 1, pz], ...NEAR.filter((n) => n[1] < 1).map(([dx, dy, dz]) => [px + dx, py + dy, pz + dz])]
    .find((p) => world.getBlock(...p) === LAVA);
  if (!start) return [];
  const out = [], seen = new Set([start.join()]), queue = [start];
  while (queue.length && out.length < most) {
    const [x, y, z] = queue.shift();
    out.push({ x, y, z, prev: LAVA, next: OBSIDIAN });
    for (const [dx, dy, dz] of NEAR) {
      const at = [x + dx, y + dy, z + dz], key = at.join();
      if (seen.has(key) || !top(world, ...at)) continue;
      seen.add(key);
      queue.push(at);
    }
  }
  return out;
}
