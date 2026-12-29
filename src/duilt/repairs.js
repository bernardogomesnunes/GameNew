import { AIR, BLOCKS_BY_ID, isFluid, quarterTurned } from '../config/blocks.js';
import { cropOf } from '../config/crops.js';
import { itemName } from '../config/items.js';

/**
 * PLAY-30: what a siege knocked out of your buildings, and putting it back.
 *
 * A building keeps the blocks war took from it in `lost`: [x, y, z, block id]
 * each. A cell with anything in it again is mended, whoever filled it.
 */

/** The most one building remembers: a whole village is under 900 blocks. */
export const MOST_LOST = 1200;

/** Writes down what a blow took out of `structure`. */
export function noteLost(structure, cells) {
  const lost = structure.lost ??= [];
  const seen = new Set(lost.map(([x, y, z]) => `${x},${y},${z}`));
  for (const { x, y, z, id } of cells) {
    if (lost.length >= MOST_LOST) break;
    if (!id || isFluid(id) || cropOf(id) || !BLOCKS_BY_ID.has(id) || seen.has(`${x},${y},${z}`)) continue;
    lost.push([x, y, z, id]);
  }
  if (!lost.length) delete structure.lost;
}

/** The blocks still missing, as changes that put them back, lowest first. Forgets the ones mended by hand. */
export function lostChanges(structure, world) {
  if (!structure?.lost?.length) return [];
  structure.lost = structure.lost.filter(([x, y, z, id]) => BLOCKS_BY_ID.has(id) && world.getBlock(x, y, z) === AIR);
  if (!structure.lost.length) { delete structure.lost; return []; }
  return structure.lost.map(([x, y, z, next]) => ({ x, y, z, prev: AIR, next })).sort((a, b) => a.y - b.y);
}

/**
 * What repairing it takes: { changes, bill, have, short }. The blocks come
 * out of the bag first, then the storehouses.
 */
export function repairPlan(duilt, structure) {
  const changes = lostChanges(structure, duilt.world);
  const bill = duilt.sandbox ? {} : duilt.costOf(changes);
  const have = {}, short = {};
  for (const [id, n] of Object.entries(bill)) {
    have[id] = duilt.sellStock(id);
    if (have[id] < n) short[id] = n - have[id];
  }
  return { changes, bill, have, short, ok: changes.length > 0 && !Object.keys(short).length };
}

/** Takes the bill out of the bag, then the storehouses. */
export function payRepair(duilt, bill) {
  for (const [id, n] of Object.entries(bill)) {
    const bag = Math.min(duilt.inventory.countOf(id), n);
    if (bag) duilt.inventory.remove(id, bag);
    if (n > bag) duilt.takeFromStoresExact(id, n - bag);
  }
}

/** "2 more stone and 1 more oak table". */
export const shortWords = (short) => Object.entries(short).map(([id, n]) => `${n} more ${itemName(id).toLowerCase()}`).join(' and ');

/** A moved building's holes go with it: `turns` quarter-turns, as GameStructures.turnMove turns its blocks. */
export function moveLost(structure, from, to, turns = 0) {
  if (!structure.lost?.length) return;
  structure.lost = structure.lost.map(([x, y, z, id]) => {
    let dx = x - from.minX, dz = z - from.minZ, ez = from.maxZ - from.minZ, ex = from.maxX - from.minX, b = id;
    for (let i = 0; i < turns % 4; i++) { [dx, dz] = [ez - dz, dx]; [ex, ez] = [ez, ex]; b = quarterTurned(b); }
    return [to.minX + dx, to.minY + y - from.minY, to.minZ + dz, b];
  });
}
