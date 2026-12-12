/** MINI-3: the soil cell a farm game stands on (moved here from game/GameStructures.js in MINI-14). */

/** The soil cell for a farm game: the first Turned Soil block in the farm, else its centre on the lowest layer. */
export function farmSoilCell(world, region) {
  for (let y = region.minY; y <= region.maxY; y++) {
    for (let x = region.minX; x <= region.maxX; x++) {
      for (let z = region.minZ; z <= region.maxZ; z++) if (world.getBlock(x, y, z) === 21) return { x, y, z };
    }
  }
  return { x: Math.floor((region.minX + region.maxX) / 2), y: region.minY, z: Math.floor((region.minZ + region.maxZ) / 2) };
}
