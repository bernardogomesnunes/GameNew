/**
 * The first water of a new world can be walked down to, and climbed out of.
 * Playing the game through on 27 December, the river beside every new
 * settlement was a trench a block wide with banks of two to five blocks: the
 * first bucket meant leaning over the edge, and whoever fell in was stuck.
 * StarterWorld.digPool widens it once, inside the starting plot.
 */
import { generateEndlessWorld, STARTER_SIZE } from '../src/world/StarterWorld.js';
import { WATER } from '../src/config/blocks.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

for (const seed of [71823, 13, 95041, 126717, 87122, 23770]) {
  const { world, origin } = generateEndlessWorld({ seed });
  const x0 = origin.minX, z0 = origin.minZ;
  const inside = (x, z) => x >= x0 && z >= z0 && x < x0 + STARTER_SIZE && z < z0 + STARTER_SIZE;
  /** Where your feet go on a column: on the ground, or at the water's top. */
  const feet = (x, z) => {
    let y = world.surfaceHeight(x, z);
    while (world.getBlock(x, y, z) === WATER) y++;
    return y;
  };
  const start = [Math.floor(origin.spawn.x), Math.floor(origin.spawn.z)];
  const seen = new Set([start.join()]), queue = [start];
  let shore = 0, wide = 0;
  while (queue.length) {
    const [x, z] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Z = z + dz, key = [X, Z].join();
      if (!inside(X, Z) || seen.has(key)) continue;
      // Both ways: never a step of more than one block.
      if (Math.abs(feet(X, Z) - feet(x, z)) > 1) continue;
      seen.add(key);
      if (world.getBlock(X, feet(X, Z) - 1, Z) === WATER) shore++;
      queue.push([X, Z]);
    }
  }
  for (const key of seen) {
    const [x, z] = key.split(',').map(Number);
    if ([-1, 0, 1].every((dx) => [-1, 0, 1].every((dz) => world.getBlock(x + dx, feet(x, z) - 1, z + dz) === WATER))) wide++;
  }
  ok(`seed ${seed}: from where you arrive you walk down to the water, a block at a time (${shore} cells of it)`, shore >= 9);
  ok(`seed ${seed}: and it is a pool, not a ditch`, wide >= 4);
}

process.exit(f ? 1 : 0);
