import { AIR, WATER, isFlowing, isLavaFlow, isPlant } from '../config/blocks.js';
import { PLANT_AT } from '../config/wildLand.js';

/** Whether a ray passes through the middle of a plant: within 0.28 blocks of its stem, under its top. */
function meets(plant, x, y, z, o, d) {
  const flat = d.x * d.x + d.z * d.z, dx = x + 0.5 - o.x, dz = z + 0.5 - o.z;
  const t = flat > 1e-6 ? Math.max(0, (dx * d.x + dz * d.z) / flat) : (y - o.y) / (d.y || 1);
  const at = o.y + d.y * t;
  return Math.hypot(o.x + d.x * t - x - 0.5, o.z + d.z * t - z - 0.5) < 0.28 && at > y - 0.1 && at < y + plant.h * 0.85;
}

/**
 * 3D DDA voxel traversal (Amanatides & Woo). Returns the first solid block
 * hit along the ray, the face normal, and the empty cell just before it
 * (where a new block would be placed), or null if nothing is within range.
 *
 * A wild plant (LAND-2) is met only where it is drawn, so a field of them does
 * not hide the ground, and what is placed on it goes into its own cell. With
 * `plants` false it is looked through: sight and arrows. With `wet` still water
 * is looked through from above too: Break reaches the bed of a stream.
 */
export function castVoxelRay(world, origin, direction, maxDistance = 7, { plants = true, wet = false } = {}) {
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const stepX = Math.sign(direction.x) || 0;
  const stepY = Math.sign(direction.y) || 0;
  const stepZ = Math.sign(direction.z) || 0;

  const tDeltaX = direction.x !== 0 ? Math.abs(1 / direction.x) : Infinity;
  const tDeltaY = direction.y !== 0 ? Math.abs(1 / direction.y) : Infinity;
  const tDeltaZ = direction.z !== 0 ? Math.abs(1 / direction.z) : Infinity;

  function initialTMax(originComp, step, cell, delta) {
    if (step === 0) return Infinity;
    const boundary = step > 0 ? cell + 1 : cell;
    return (boundary - originComp) * delta * step;
  }

  let tMaxX = initialTMax(origin.x, stepX, x, tDeltaX);
  let tMaxY = initialTMax(origin.y, stepY, y, tDeltaY);
  let tMaxZ = initialTMax(origin.z, stepZ, z, tDeltaZ);

  let normal = { x: 0, y: 0, z: 0 };
  let traveled = 0;
  let iterations = 0;
  // Eyes under still water look through it, to the bed or the bank: the water
  // round your head used to be all a swimmer could aim at, so nothing broke
  // and nobody could dig out of a deep stream.
  let diving = world.getBlock(x, y, z) === WATER;
  let water = null;

  while (traveled <= maxDistance && iterations < 256) {
    iterations++;
    const block = world.getBlock(x, y, z);
    // Flowing water is looked straight through, to whatever it's running
    // over — you break the ground under a spill, not the spill.
    if (diving && block !== WATER) diving = false;
    if (isPlant(block)) {
      if (plants && meets(PLANT_AT.get(block), x, y, z, origin, direction)) return { x, y, z, block, normal: { x: 0, y: 1, z: 0 }, placeX: x, placeY: y, placeZ: z, point: { x: x + 0.5, y, z: z + 0.5 } };
    } else if (block !== AIR && !isFlowing(block) && !isLavaFlow(block)) {
      const hit = {
        x, y, z,
        block,
        normal,
        placeX: x + normal.x,
        placeY: y + normal.y,
        placeZ: z + normal.z,
        // Where on the face the ray met it — a slab goes in the top or the
        // bottom half by this (blocks.js slabOnFace).
        point: { x: origin.x + direction.x * traveled, y: origin.y + direction.y * traveled, z: origin.z + direction.z * traveled },
      };
      if (!diving && !(wet && block === WATER)) return hit;
      water ??= hit;
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      traveled = tMaxX;
      tMaxX += tDeltaX;
      normal = { x: -stepX, y: 0, z: 0 };
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      traveled = tMaxY;
      tMaxY += tDeltaY;
      normal = { x: 0, y: -stepY, z: 0 };
    } else {
      z += stepZ;
      traveled = tMaxZ;
      tMaxZ += tDeltaZ;
      normal = { x: 0, y: 0, z: -stepZ };
    }
  }
  return water;
}
