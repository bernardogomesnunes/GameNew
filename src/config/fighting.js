/**
 * Every number of a fight, in one place (duilt/Fight.js does the sums, and
 * game/GameFight.js puts them in the world).
 *
 * The rule they were set by: somebody who only taps does the same damage a
 * second as when every blow was alike, one each 0.35 s. What is new is on top
 * of that, for those who use it.
 */

/** One blow each this long: what a tap was before there were chains, and what a chain's waits are measured against. */
export const STRIKE_MS = 350;

/**
 * The light chain: three blows for each kind of weapon, the third the hard
 * one. `waits` is the rest after each (ms), `damage` and `knock` are times the
 * weapon's own, `reach` how far off the aimed blow lands (blocks). `sweep` is
 * what the third blow does to the others in front of you: how far, how wide
 * (degrees, all told), at what share of its damage, and on how many at `most`.
 */
export const CHAINS = {
  sword: { waits: [350, 350, 455], damage: [1, 1, 1.3], knock: [1, 1, 1.5], reach: 7, sweep: { reach: 2.8, arc: 110, share: 0.3, most: 2 } },
  axe: { waits: [450, 450, 660], damage: [1.25, 1.25, 1.95], knock: [1, 1, 1.9], reach: 6.5, sweep: { reach: 2.6, arc: 70, share: 0.3, most: 2 } },
  hammer: { waits: [500, 500, 720], damage: [1.4, 1.4, 2.1], knock: [1.2, 1.2, 2.2], reach: 6.5, sweep: { reach: 2.4, arc: 60, share: 0.3, most: 2 } },
  tool: { waits: [400, 400, 570], damage: [1.1, 1.1, 1.7], knock: [1, 1, 1.6], reach: 6, sweep: null },
  hands: { waits: [320, 320, 515], damage: [1, 1, 1.3], knock: [1, 1, 2], reach: 6, sweep: null },
};
/** Press again within this long of being ready and the chain goes on; later, and it starts over. */
export const CHAIN_GRACE_MS = 600;

/**
 * The charged blow. Held `ms`, it is ready; let go, it lands on whoever you
 * point at, as far off as a light blow, or on the nearest in front of you
 * inside `reach` and `arc`; and by a `share` on up to `most` others in there. Held on with somebody in reach it goes by
 * itself after `tires`, so a button held down never stops fighting.
 */
export const CHARGE = {
  ms: 600, tires: 1100, damage: 2.2, stamina: 25, rest: 380, stagger: 0.9,
  sword: { reach: 3.8, arc: 150, share: 0.5, most: 3, knock: 2.2 },
  axe: { reach: 3.6, arc: 70, share: 0.6, most: 2, knock: 2.8 },
  hammer: { reach: 3.4, arc: 100, share: 0.5, most: 3, knock: 3 },
  tool: { reach: 3.6, arc: 50, share: 0.4, most: 1, knock: 2.4 },
  hands: { reach: 4.2, arc: 40, share: 0, most: 0, knock: 2.4 },
};
/** A foe this strong or stronger is only thrown off by a blow once in so many seconds. */
export const BOSS_HP = 50, BOSS_STAGGER_EVERY = 4;

/** Stamina: `most`, back at `back` a second once you have spent none for `rest` ms. */
export const STAMINA = { most: 100, back: 40, rest: 600, sidestep: 25 };

/**
 * Guard, with a shield on your arm. From the front (`arc` degrees, all told)
 * it stops this share of a blow, by the shield. A blow stopped costs
 * `cost + perHit` for each half heart in it, less with a better shield. A
 * blow that comes in the first `parry` ms is thrown back instead: no cost, and
 * whoever struck it is off balance for `stagger` seconds. `again` is the rest
 * before another raise can parry, so tapping the button is not a wall.
 */
export const GUARD = {
  stops: { shield_wood: 0.75, shield_iron: 0.85, shield_diamond: 0.95 }, stopsOther: 0.75,
  arc: 160, cost: 9, perHit: 5, parry: 200, again: 500, stagger: 1.1, open: 1000, walk: 0.55,
};

/**
 * The special move: `blows` landed fill it, and it empties when you change
 * weapon or land none for `keep` ms. `kind` says what it is.
 */
export const SPECIAL = { blows: 8, bowBlows: 5, charged: 2, keep: 20000 };
export const SPECIALS = {
  sword: { kind: 'whirl', name: 'Whirl', glyph: 'whirl', damage: 1.5, beats: [120, 420], reach: 4, knock: 2, ms: 620 },
  axe: { kind: 'slam', name: 'Slam', glyph: 'slam', damage: 2.2, beats: [260], reach: 5, knock: 1.6, down: 1.7, ms: 520 },
  hammer: { kind: 'slam', name: 'Slam', glyph: 'slam', damage: 2.4, beats: [260], reach: 5.5, knock: 1.6, down: 2, ms: 520 },
  tool: { kind: 'dash', name: 'Dash', glyph: 'dash', damage: 2.4, beats: [], reach: 1.5, knock: 1.8, ms: 340, speed: 24 },
  hands: { kind: 'dash', name: 'Dash', glyph: 'dash', damage: 2.8, beats: [], reach: 1.5, knock: 1.8, ms: 340, speed: 24 },
  bow: { kind: 'fan', name: 'Three arrows', glyph: 'fan', shots: 3, spread: 7, ms: 300 },
  wand: { kind: 'fan', name: 'Three bolts', glyph: 'fan', shots: 3, spread: 7, ms: 300 },
};

/**
 * Those who fight you hand to hand. A swing shows for `light` seconds before
 * it lands, a heavy one for `heavy` (or the kind's own `windup`), and lands if
 * you are still within the kind's reach and `slack`. After a heavy one they
 * are `open` for a moment, and a blow on somebody open or off balance does
 * `openDamage` times as much.
 */
export const FOES = {
  light: [0.45, 0.6], heavy: 0.85, slack: 0.4, heavySlack: 0.6, open: 0.8, openDamage: 1.4,
  swingers: 3,          // so many wind up at you at once...
  pressed: 0.18, pressedMost: 1.9, // each one more than that round you makes every blow this much heavier, up to so many times
  ring: 2.9,            // ...and the rest wait this far off
  apart: 34,            // degrees between two of them round you
  braced: 0.15,         // how much of a light blow's push reaches one in mid swing
  from: 0.8,            // this far outside their reach they start a swing, and step into it
  step: 0.8,            // how fast they come on while they swing, times their run
};
/** Who carries a shield up between swings: `blocks` light blows on it and it drops for `down` seconds. */
export const SHIELD_FOES = new Set(['guard', 'city_guard', 'rival_guard', 'fort_captain', 'hollow_shield', 'hollow_captain']);
export const FOE_SHIELD = { arc: 150, blocks: 2, down: 2.4 };
/** An archer with you this near runs back, for so long at a time, then stands to get its breath. */
export const ARCHER_BACK = { near: 4.5, run: 1.1, rest: 1.8 };
/** A hunting beast rears back this long before it bites. */
export const BITE_WINDUP = 0.4;

/** The pause on a hard hit (seconds), and the push of the camera (blocks). */
export const FEEL = { stop: { light: 0, third: 0.035, heavy: 0.06, special: 0.07, parry: 0.06 }, push: { third: 0.03, heavy: 0.07, special: 0.1, parry: 0.04, broken: 0.09 } };

/** Which kind of weapon an item is: a key of CHAINS, or 'bow' or 'wand'. `null` in hand is your fists. */
export function weaponKind(item) {
  if (!item || item.kind !== 'tool') return 'hands';
  if (item.id === 'bow') return 'bow';
  if (item.id === 'wizard_wand' || item.id === 'god_wand') return 'wand';
  if (item.glyph === 'sword') return 'sword';
  if (item.glyph === 'axe') return 'axe';
  if (item.glyph === 'hammer') return 'hammer';
  return item.damage ? 'tool' : 'hands';
}

/** Damage a second from tapping alone, times the weapon's own damage. */
export function chainRate(kind) {
  const c = CHAINS[kind];
  const sum = (a) => a.reduce((n, v) => n + v, 0);
  return (sum(c.damage) / sum(c.waits)) * 1000;
}
