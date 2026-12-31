/**
 * END-3: the floors under the library. After the god is beaten a stone lid in
 * its ballroom slides open. Under it is a floor of rooms, made new each time you
 * go down, with a guardian at its end who holds a rune. The next floor is harder.
 * Every number is here; world/deepFloor.js makes a floor, world/FloorRun.js plays it.
 */

/** Whoever comes for you. `from` is the first floor they are on, `cost` what they take of a room's count. */
export const FOES = {
  hollow: { cost: 1, from: 1, share: 5 },
  hollow_archer: { cost: 1, from: 1, share: 2 },
  hollow_shield: { cost: 1.5, from: 2, share: 3 },
  hollow_brute: { cost: 3, from: 4, share: 2 },
};
/** How many a room holds on floor `n`, counted in `cost`, and how many of them at once. */
export const crowd = (n) => Math.min(12, 3 + n * 0.6);
export const AT_ONCE = 5;
/** Out of the floor in so many seconds, and what the guardian calls: at these shares of its health, so many. */
export const RISE = 0.9, CALLS = { at: [0.66, 0.33], come: [2, 2, 3, 3] };
/** Health and blows of whoever is down there, times those of the first floor. */
export const tough = (n) => Math.min(4, 1 + (n - 1) * 0.11);
export const fierce = (n) => Math.min(2.6, 1 + (n - 1) * 0.06);

/** The guardians, in the order the floors have them. */
export const GUARDIANS = ['hollow_captain', 'sunback', 'keeper', 'hollow_captain', 'nightback', 'keeper'];
export const guardianOf = (n) => GUARDIANS[(n - 1) % GUARDIANS.length];
/** The Keeper gets a move more on these floors (world/GodFight.js has them). */
export const keeperStage = (n) => (n >= 15 ? 2 : n >= 6 ? 1 : 0);
export const GUARDIAN_HP = { hollow_captain: 150, sunback: 150, nightback: 160, keeper: 300 };

/** What is different about a floor. The first has nothing, the rest one each. */
export const TWISTS = [
  { id: 'gloom', name: 'The lamps are nearly out', text: 'You see half as far.' },
  { id: 'swarm', name: 'A crowd of them', text: 'Twice as many, and half as strong.' },
  { id: 'archers', name: 'Bows in the dark', text: 'Half of them shoot.' },
  { id: 'glass', name: 'Thin armour', text: 'Your blows and theirs land half as hard again.' },
  { id: 'quick', name: 'Light feet', text: 'They run faster, and so do you.' },
];
export const TWISTS_BY_ID = new Map(TWISTS.map((t) => [t.id, t]));

/** How a floor looks. Which one it is goes round with its number. */
export const LOOKS = [
  { id: 'stacks', name: 'The lower stacks' },
  { id: 'drowned', name: 'The flooded rooms' },
  { id: 'crystal', name: 'The crystal rooms' },
  { id: 'cellars', name: 'The brick cellars' },
  { id: 'ember', name: 'The hot floor' },
];
export const lookOf = (n) => LOOKS[(n - 1) % LOOKS.length];

/**
 * The runes: what a guardian leaves. You choose one of three. `most` is how
 * often you can take the same one, `each` what one of them does. `sign` is what
 * is cut into the stone, seven by seven.
 */
export const RUNES = [
  { id: 'heart', name: 'Rune of the Heart', most: 5, each: 2, text: 'One heart more', sign: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'] },
  { id: 'might', name: 'Rune of Might', most: 5, each: 0.07, text: 'Your blows land 7% harder', sign: ['...#...', '..###..', '..###..', '..###..', '#######', '...#...', '..###..'] },
  { id: 'ward', name: 'Rune of the Wall', most: 5, each: 0.05, text: 'Blows on you hurt 5% less', sign: ['#######', '#.....#', '#.###.#', '#.###.#', '.#.#.#.', '..#.#..', '...#...'] },
  { id: 'aim', name: 'Rune of the Bow', most: 4, each: 0.1, text: 'Your arrows hit 10% harder', sign: ['###....', '#..#...', '#...#..', '#######', '#...#..', '#..#...', '###....'] },
  { id: 'dig', name: 'Rune of the Pick', most: 4, each: 0.08, text: 'You dig 8% faster', sign: ['.#####.', '##.#.##', '#..#..#', '...#...', '...#...', '...#...', '...#...'] },
  { id: 'step', name: 'Rune of the Road', most: 3, each: 0.04, text: 'You walk 4% faster', sign: ['#...#..', '.#...#.', '..#...#', '...#...', '..#...#', '.#...#.', '#...#..'] },
  { id: 'feather', name: 'Rune of the Feather', most: 3, each: 2, text: 'You fall 2 blocks further unhurt', sign: ['.....##', '...####', '..###.#', '.###.#.', '.##.#..', '.###...', '#......'] },
  { id: 'bread', name: 'Rune of Bread', most: 3, each: 0.1, text: 'You get hungry 10% slower', sign: ['..###..', '.#####.', '##.#.##', '#######', '##.#.##', '.#####.', '.......'] },
  { id: 'mend', name: 'Rune of Mending', most: 3, each: 1, text: 'Foes you fell give back half a heart now and then', sign: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'] },
];
export const RUNES_BY_ID = new Map(RUNES.map((r) => [r.id, r]));
/** Foes to the half heart that one Rune of Mending gives. More of them take fewer. */
export const MEND_EVERY = 5;

/** What lies in the guardian's hall besides the rune. */
export const prize = (n) => ({ coin: Math.min(200, 40 + n * 10), gold: Math.min(8, 2 + Math.floor(n / 3)) });
/** What is in the chest of a side room. */
export const SIDE_CHEST = [{ arrow: 12 }, { iron_ingot: 4 }, { coin: 30 }, { amethyst: 1, coin: 10 }, { bread: 4 }];
/** Floors that leave a thing for your house the first time. */
export const KEEPSAKES = { 3: 'rune_lamp', 6: 'hollow_stand', 10: 'keeper_statue' };

/** The traps: seconds, blocks and half hearts. */
export const SPIKES = { every: 2.7, least: 2, warn: 0.6, up: 0.75, hurts: 3, again: 1.1 };
export const TILES = { holds: 0.75, back: 5, fall: 3, hurts: 3 };
export const PLATES = { show: 0.75, rest: 0.25, stand: 0.3, again: 9, first: 4, most: 6, hurts: 2 };
/** The chain of a twist: how much more there are, how much each has and hits, and how fast they go. */
export const TWIST = { swarm: { more: 1.8, hp: 0.5, once: 7 }, glass: { hp: 0.66, hits: 1.5 }, quick: { pace: 1.25, you: 1.15 }, gloom: { sight: 0.45 } };
