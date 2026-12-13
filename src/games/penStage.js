import { penKinds, penAnimals } from '../duilt/Ranch.js';

/**
 * MINI-10: where the pen close-up stands and who is in it: the middle of the
 * pen's floor (feet at the animals' average height, else the region's floor)
 * and the kinds standing in the pen now (moved here from game/GameStructures.js in MINI-14).
 */
export function penStage(structure, herd) {
  const r = structure.region, here = penAnimals(structure, herd);
  const y = here.length ? here.reduce((t, m) => t + m.y, 0) / here.length : r.minY;
  return { x: (r.minX + r.maxX + 1) / 2, y, z: (r.minZ + r.maxZ + 1) / 2, kinds: penKinds(structure, herd) };
}
