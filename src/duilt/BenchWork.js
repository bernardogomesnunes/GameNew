/**
 * CRAFT3D-2, 4, 5, 6 and 7 (owner, 15 November: "proceed with the rest of
 * the crafting"): every placed bench machine works the way the crucible
 * pours. Pick what to make, hold the machine's action until the gauge sits
 * in the window, let go. In the window one batch is made, by the same rules
 * as the bench panel (station, tools, age, room). Let go short and nothing
 * is spent; hold past the window and the batch is spoilt, its materials lost.
 */
import { bestTool, HAMMER_SPEED } from '../config/toolNeeds.js';

export const WORK_MIN = 0.85, WORK_MAX = 1.05;

/** Each machine: its verb, how its tool moves, and how long a full stroke takes. */
export const BENCH_MACHINES = {
  wood_mill: { verb: 'Saw', tool: 'saw', seconds: 1.6 },
  planing_bench: { verb: 'Plane', tool: 'plane', seconds: 1.4 },
  joinery_bench: { verb: 'Join', tool: 'hammer', seconds: 1.4 },
  stone_mill: { verb: 'Grind', tool: 'wheel', seconds: 1.8 },
  bleach_bucket: { verb: 'Dip', tool: 'dip', seconds: 1.5 },
  forge: { verb: 'Hammer', tool: 'hammer', seconds: 1.6 },
  spinning_wheel: { verb: 'Spin', tool: 'wheel', seconds: 1.5 },
  tanning_vat: { verb: 'Soak', tool: 'dip', seconds: 1.6 },
  // CRAFT-9 part 4: tapped, not held (chiselTap).
  masons_bench: { verb: 'Chisel', tool: 'chisel', taps: 3 },
};

/**
 * TOOL-1: the hammer at the forge and the Joinery Bench. The best one in the
 * bag is used: an iron hammer makes a stroke 0.7 as long, a stone one 1. The
 * chisel at the Mason's Bench has one grade, so its taps stay 3.
 */
export const benchSeconds = (machine, inventory) => {
  if (machine.tool !== 'hammer' || !inventory) return machine.seconds;
  const id = bestTool(inventory, 'hammer');
  return Math.round(machine.seconds * (HAMMER_SPEED[id] ?? 1) * 1000) / 1000;
};

/** Chalk marks on the stone at the Mason's Bench: one tap each, the last makes the batch. */
export const CHISEL_TAPS = 3;

/**
 * One stroke at `level` (1 is a full gauge) on `recipeId`.
 * `crafting` is the world's Crafting; `ctx` is { near, atStations, age }.
 */
export function benchStroke(crafting, recipeId, level, { near = null, atStations = [], age = Infinity } = {}) {
  const status = crafting.availableRecipe(recipeId, age, { near, atStations });
  if (!status) return { result: 'none', reason: 'That is not made here.' };
  if (!status.ok) return { result: 'none', reason: status.reason };
  if (level < WORK_MIN) return { result: 'short' };
  if (level > WORK_MAX) {
    crafting.inventory.spend(status.inputs);
    return { result: 'spoilt' };
  }
  const r = crafting.craft(recipeId, 1, { near, atStations });
  if (!r.ok) return { result: 'none', reason: r.reason };
  const made = { result: 'made', made: { id: status.output.id, count: status.output.count } };
  // TOOL-1: a finished batch wears the best hammer by 1, like a tool use.
  const hammer = status.tools?.includes('hammer') ? bestTool(crafting.inventory, 'hammer') : null;
  if (hammer && crafting.inventory.useTool(hammer, 1) === 'worn') made.worn = hammer;
  return made;
}

/**
 * CRAFT-9 part 4: one chisel tap at the Mason's Bench. Three chalk marks
 * stand on the stone; `done` is how many were tapped before this one. The
 * third tap makes one batch by benchStroke's rules (station, tools, age,
 * room). A tap spends nothing until then, and nothing spoils.
 * Returns { result: 'tap', done } for a mark, or benchStroke's result.
 */
export function chiselTap(crafting, recipeId, done, { near = null, atStations = [], age = Infinity } = {}) {
  const status = crafting.availableRecipe(recipeId, age, { near, atStations });
  if (!status) return { result: 'none', reason: 'That is not made here.' };
  if (!status.ok) return { result: 'none', reason: status.reason };
  if (done + 1 < CHISEL_TAPS) return { result: 'tap', done: done + 1 };
  return benchStroke(crafting, recipeId, 1, { near, atStations, age });
}
