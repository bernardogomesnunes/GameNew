import { WANDERERS } from './wanderers.js';

/**
 * LAUNCH-36: how hard a world is on you. Picked when the world is made, and
 * changed any time in Menu, World. Saved with the world. Normal is the game
 * as it was before there was a choice, and what every older world has.
 *
 *   hunger    times the usual speed you get hungry
 *   blows     times what a person, a beast or an engine takes off you
 *   raids     the chance of bandits on a night
 *   raiders   how many more (or fewer) come on a raid
 *   swingers  how many hand to hand swing at you at once
 *   army      times how many people a round, or a rival, sends
 */
export const DIFFICULTIES = [
  { id: 'calm', name: 'Calm', about: 'You get hungry half as fast. Raids are rare and small, and blows hurt less.', hunger: 0.5, blows: 0.6, raids: 0.35, raiders: -1, swingers: 2, army: 0.7 },
  { id: 'normal', name: 'Normal', about: 'Bandits raid most nights in twos and threes.', hunger: 1, blows: 1, raids: 0.7, raiders: 0, swingers: 3, army: 1 },
  { id: 'hard', name: 'Hard', about: 'You get hungry faster. Bandits come every night, more of them, and blows hurt more.', hunger: 1.4, blows: 1.4, raids: 1, raiders: 1, swingers: 4, army: 1.25 },
];
export const DEFAULT_DIFFICULTY = 'normal';
const BY_ID = new Map(DIFFICULTIES.map((d) => [d.id, d]));

/** The difficulty called `id`; Normal for anything else. */
export const difficulty = (id) => BY_ID.get(id) ?? BY_ID.get(DEFAULT_DIFFICULTY);

/**
 * An army ([[kind, count], ...]) at `times` its size: the people on foot, at
 * least one of each. Engines, the Warlord and his beast come as they are.
 */
export function crowd(who, times = 1) {
  if (times === 1) return who;
  return who.map(([kind, count]) => {
    const s = WANDERERS[kind];
    return s?.siege || s?.beast || kind === 'warlord' ? [kind, count] : [kind, Math.max(1, Math.round(count * times))];
  });
}
