/**
 * The goal line on the play screen (LAUNCH-1, LAUNCH-15): the one next thing
 * to do, in a few words. Age 1 is taught a step at a time, down to which
 * button; from Age 2 it is the first goal of your age still open. At night it
 * says how to sleep, until you have done it once, and with villagers but no
 * Work Hall it asks for that first.
 *
 * Pure: it reads the settlement and returns { id, text, have, need, age }, or
 * null when there is nothing to say. DuiltUI.renderGoalLine draws it.
 */
import { RECIPES_BY_ID } from '../config/recipes.js';
import { isBedtime } from './sleepSpots.js';
import { GAME_DAY_SECONDS } from '../render/DayCycle.js';

/** Any of these in your bag once, and the first bandits are no longer news. */
const SWORDS = ['sword_stone', 'sword_wood', 'sword_iron', 'sword_gold', 'sword_diamond'];

const EGGS = ['egg_trike', 'egg_raptor', 'egg_longneck', 'egg_dragon'];

/** Blocks walked before the first prompt goes. */
export const WALKED = 4;

/** A goal's label without its explanation: "Raise a storehouse — your bag is not big enough". */
const short = (label) => label.split(' — ')[0];

/** Any tree counts as a first tree. Only oak logs make the first tools. */
export const felled = (d) => ['wood', 'white_wood', 'dark_wood'].some((id) => d.noted(id));

function lesson(d, touch, selected) {
  const has = (id) => d.inventory.countOf(id);
  if (!d.firsts.has('walked') && !felled(d)) {
    return { id: 'walk', text: touch ? 'Drag the round stick to walk' : 'Walk with W, A, S and D' };
  }
  if (!felled(d)) {
    return { id: 'wood', text: touch ? 'Aim the cross at a tree trunk and hold' : 'Aim at a tree trunk and hold the mouse button' };
  }
  if (!d.noted('pickaxe')) {
    const { wood, stone } = RECIPES_BY_ID.get('pickaxe').inputs;
    if (has('wood') < wood) return { id: 'logs', text: 'Cut oak logs, the brown trunks', have: has('wood'), need: wood };
    if (has('stone') < stone) return { id: 'stone', text: 'Dig under the dirt for stone', have: has('stone'), need: stone };
    return { id: 'pickaxe', text: touch ? 'Tap More, then Bench, and make a Stone Pickaxe' : 'Press E and make a Stone Pickaxe' };
  }
  if (!d.noted('water')) {
    return { id: 'water', text: selected !== 'bucket' ? 'Pick the bucket in your bar, then find water'
      : touch ? 'Aim at water and tap to fill the bucket' : 'Aim at water and click to fill the bucket' };
  }
  return null;
}

export function guideStep(d, { touch = false, selected = null } = {}) {
  if (!d || d.sandbox) return null;
  if (d.age === 1) {
    const step = lesson(d, touch, selected);
    if (step) return { age: 1, ...step };
  }
  if (d.age <= 4 && !d.firsts.has('slept') && isBedtime(d.dayTime) && d.structures.countOf('house') > 0) {
    return { id: 'sleep', age: d.age, text: touch ? 'It is night: tap a bed to sleep' : 'It is night: right click a bed to sleep' };
  }
  // PLAY-35: bandits first come the night after Age 3 begins, two or three at a time, and
  // empty hands lose to them (found playing: beaten three times in two minutes).
  if (d.age === 3 && !d.firsts.has('slept') && !SWORDS.some((id) => d.noted(id)) && (d.dayTime > 0.55 || isBedtime(d.dayTime))) {
    return { id: 'sword', age: 3, text: 'Bandits come at night: make a Stone Sword' };
  }
  // No Age asks for a Work Hall, and without one nobody works: farms store nothing, and
  // hungry villagers leave (found playing the whole game by its goals alone).
  if (d.settlers?.people.length && !d.structures.countOf('work_hall') && !d.jobs?.builds.some((b) => b.type === 'work_hall')) {
    return { id: 'work_hall', age: d.age, text: 'Build a Work Hall, so your villagers can work' };
  }
  const goals = d.ageGoals();
  const next = goals.find((g) => !g.done);
  if (!next) return null;
  // PLAY-39: the last goal of the game is a wait of half an hour, and nothing said how long was left.
  if (next.id === 'hatch') {
    const left = d.hatchIn?.();
    if (left != null) return { id: 'hatching', age: d.age, text: `Your egg hatches in about ${Math.max(1, Math.ceil(left * GAME_DAY_SECONDS / 60))} min` };
    if (EGGS.some((id) => d.inventory?.countOf(id))) return { id: 'lay', age: d.age, text: 'Set the egg down at home' };
  }
  const [have, need] = (next.progress ?? '').split('/').map(Number);
  return { id: `goal:${d.age}:${next.id}`, age: d.age, text: short(next.label), ...(need > 0 ? { have, need } : {}) };
}
