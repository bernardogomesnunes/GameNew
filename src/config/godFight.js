/**
 * END-1: the fight with the god in his cube, in numbers. Seconds, blocks and
 * half hearts. The fight itself is in world/GodFight.js.
 *
 * Three stages, a third of his health each. The first two moves of a stage
 * list are his own (the stone god charges, the sky god throws a ball of
 * light), the rest both have.
 */
export const STAGES = 3;
export const GOD = {
  size: 1.65,           // times his own model, which is 3.2 blocks tall: over five
  body: 1.05,           // half his width, against pillars and edges
  walk: 3.1, run: 4.6,
  stand: 3.2,           // how far off he stands to strike
  wake: 2.4,            // his roar as you come in, and again before each stage
  rest: [1.5, 1.15, 0.85], // between two moves, by stage
  stuck: 1.6,           // this long without a way to you and he leaps
};

export const MOVES = {
  swing: { reach: 5.2, arc: 150, wind: 0.75, hurts: 5, every: 2.2, times: [1, 2, 2] },
  slam: { wind: 0.95, every: 7, within: 13, rings: [1, 1, 2], apart: 0.85 },
  leap: { wind: 0.55, air: 0.95, high: 7, r: 3.4, hurts: 6, every: 7, from: 13, most: 34 },
  back: 12, // with you too near for his own move, he leaps this far off first
  charge: { wind: 0.95, speed: 13, most: 3.2, wide: 1.9, hurts: 7, every: 9, from: 6, to: 30, stun: 4, wall: 2.2, edge: 1.5 },
  orb: { wind: 0.8, speed: 5.2, back: 17, r: 1.1, hurts: 5, life: 9, every: 9, from: 6, to: 40, stun: 4, harm: 12, reach: 3.8 },
  stones: { wind: 0.7, every: 10, count: [0, 4, 6], beat: 0.5, fall: 1.25, r: 2.1, hurts: 5 },
  lines: { wind: 1.25, every: 11, count: 5, long: 22, wide: 2.2, hurts: 6, rest: 2.2 },
};
/** Which moves he has in each stage. `charge` is the stone god's, `orb` the sky god's. */
export const HAS = [
  ['swing', 'slam', 'leap', 'charge', 'orb'],
  ['swing', 'slam', 'leap', 'charge', 'orb', 'stones'],
  ['swing', 'slam', 'leap', 'charge', 'orb', 'stones', 'lines'],
];
/** The wave of a slam: a ring that runs out over the floor. Jump over it. */
export const RING = { from: 2, to: 24, speed: 9, thick: 0.6, over: 0.55, hurts: 4 };

/** Between two stages nothing hurts him: he stands in the middle while the floor goes. */
export const CHANGE = { lasts: 8, falls: 5.2, crack: 1.6 };
/** A slab hit by a stone or a line in the last stage falls, and comes back after so long. */
export const SLAB = { crack: 0.9, back: 11 };
/** Falling through: what it costs, and how far down you are caught. */
export const FALL = { hurts: 4, at: 2.5 };
/** His helpers: how often he calls, how many come, and how many there may be, by stage. */
export const HELPERS = { every: 24, first: 12, come: [2, 2, 3], most: [2, 3, 4] };
