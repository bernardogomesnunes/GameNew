/**
 * AGE-7: the beasts that sleep on Sunstone and Nightstone in the great caves.
 * Every number of a lair, of the beast's ear and of its fight, in one place.
 */

/** A lair has this many crystals, and this many days (15 minutes each) after the first is taken, or the beast is beaten, it is whole again. */
export const CRYSTALS = 3, WHOLE_AFTER = 12;

/**
 * How the beast hears you while it sleeps. `loud` is what a second of each
 * adds, times how near you are; 1 wakes it. Every so often it stirs, one eye
 * open for `stir` seconds, and then any step at all counts as `stirred`.
 */
export const EAR = {
  near: 14, close: 5,
  loud: { still: -0.05, sneak: -0.03, walk: 0.2, run: 0.6 }, land: 0.22,
  taken: 0.4, dug: 0.28, stirred: 1.1, stirs: [8, 14], stir: 1.7, notice: 0.45,
};

/**
 * The fight. `apart` is how near you its middle may stand: closer, it steps back.
 * Half hearts for `hurts`, seconds for times, blocks for the rest.
 * Its hide lets only `hide` of a blow through, until it has run into the rock
 * or missed you and stands `stun` seconds: then it is `open` times as much.
 */
export const BEAST = {
  hide: 0.35, open: 1.4, ambush: 3, rouse: 1.3, leash: 34, lost: 5, heals: 45,
  apart: 2.9,
  swipe: { reach: 3.6, wind: 0.65, hurts: 4, arc: 110, every: 1.5, slack: 0.5 },
  charge: { from: 5.5, to: 17, wind: 0.95, speed: 12.5, most: 1.7, hurts: 7, wide: 2.3, every: 6 },
  stomp: { reach: 5.4, wind: 0.8, hurts: 4, below: 0.6, every: 8 },
  stun: 2.8, tired: 1,
};

/** Climbing Claws: how fast up a wall and down it, and how long you push against it first. */
export const CLAWS = { up: 3.1, down: 2.8, after: 0.18 };
/**
 * PLAY-37: out of the water with bare hands. Slower, and only from the water: outside your land
 * nothing can be dug or placed, and a cliff coast can run for 700 blocks without a beach.
 */
export const SCRAMBLE = { up: 1.6, after: 0.35 };
