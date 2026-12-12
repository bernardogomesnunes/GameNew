/** MINI-8: the world scan that finds the tree the forest game cuts (moved here from game/GameStructures.js in MINI-14). */

/** Log ids by wood, and the leaf ids a tree of each wears (blocks.js: oak 4 and 5, white 41 and 42, dark 43 and 44). */
const TREE_LOG = { oak: 4, white: 41, dark: 43 };
const TREE_LEAF = { oak: 5, white: 42, dark: 44 };
const LOG_WOOD = new Map(Object.entries(TREE_LOG).map(([w, id]) => [id, w]));
const LEAF_IDS = new Set(Object.values(TREE_LEAF));

/**
 * MINI-8: a real tree standing in the forest's region, or null. A tree is a
 * column of 3 to 8 log blocks of one wood with no log under it, with leaves
 * over its top (the cells plantTree lays: 5 by 5 without corners over the top
 * log and the 2 below, 3 by 3 above). Trees of the forest's wood come first,
 * then any other wood; among those, the one nearest `near` (the player), else
 * the region's centre. Returns { x, y, z (the bottom log), wood, logs (top
 * first), leaves } in world cells.
 */
export function forestTree(world, region, wood = 'oak', near = null) {
  const cx = near?.x ?? (region.minX + region.maxX + 1) / 2, cy = near?.y ?? (region.minY + region.maxY + 1) / 2, cz = near?.z ?? (region.minZ + region.maxZ + 1) / 2;
  let best = null, bestScore = Infinity;
  for (let x = region.minX; x <= region.maxX; x++) {
    for (let z = region.minZ; z <= region.maxZ; z++) {
      for (let y = region.minY; y <= region.maxY; y++) {
        const id = world.getBlock(x, y, z), w = LOG_WOOD.get(id);
        if (!w || LOG_WOOD.has(world.getBlock(x, y - 1, z))) continue;
        let n = 1;
        while (world.getBlock(x, y + n, z) === id) n++;
        if (n < 3 || n > 8) continue;
        const top = y + n, leaves = [];
        let crown = false;
        for (let dy = -2; dy <= 1; dy++) {
          for (let dz = -2; dz <= 2; dz++) {
            for (let dx = -2; dx <= 2; dx++) {
              if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
              if (dy === 1 && (Math.abs(dx) > 1 || Math.abs(dz) > 1)) continue;
              if (dx === 0 && dz === 0 && dy < 0) continue;
              if (!LEAF_IDS.has(world.getBlock(x + dx, top + dy, z + dz))) continue;
              leaves.push({ x: x + dx, y: top + dy, z: z + dz });
              if (dy >= 0) crown = true;
            }
          }
        }
        if (!crown) continue;
        const score = (w === wood ? 0 : 1e6) + (x + 0.5 - cx) ** 2 + (y + n / 2 - cy) ** 2 + (z + 0.5 - cz) ** 2;
        if (score >= bestScore) continue;
        bestScore = score;
        best = { x, y, z, wood: w, logs: Array.from({ length: n }, (_, i) => ({ x, y: y + n - 1 - i, z })), leaves };
      }
    }
  }
  return best;
}
