/**
 * Armour and the ring (Phase 7b, docs/history/plan-phase7-lore.md).
 *
 * Five things you wear, apart from the bag: head, body, legs, feet (the
 * boots came with the playtest list, P6), and one ring.
 * Armour takes some of every blow — a bandit's, a stone off a catapult —
 * though not a fall or lava, which no helmet helps with. Each point of it
 * is ARMOUR_PER_POINT off the hit, and each blow it takes wears it a
 * little, the same way a tool wears with use.
 *
 * The sets, in tiers (backlog batch 2: "stone, iron, gold, sky and dark …
 * and armour" — leather is armour's first tier, as stone is the tools'):
 *   leather  what anyone can make from leather, tanned from hides, early on;
 *   iron     plate from the foundry, Age 4;
 *   gold     softer but better — Age 5, from the mine;
 *   sky      white steel and gold — and since you were born in the sky,
 *            it lets you walk among its people (the Stone path, later);
 *   dark     blackened iron, as the Stone Kingdom wears it. Its key is
 *            still `stone`, from when it was called that, so old saves keep it.
 * Sky and dark are the best there is, and stay at Age 4 where the story
 * first needs them (the Sky Kingdom disguise).
 *
 * The ring slot is for the ring you forge at the top of the Temple (7c).
 */

export const WEAR_SLOTS = ['head', 'body', 'legs', 'feet', 'back', 'ring', 'offhand'];
export const SLOT_NAMES = { head: 'Head', body: 'Body', legs: 'Legs', feet: 'Feet', back: 'Back', ring: 'Ring', offhand: 'Left hand' };

/**
 * Shields, held in the left hand (IMP-23; owner, 5 November: "I think we need
 * to add a slot for left hand and add a shield to the game too"; 9 November:
 * "Shield should be 3d beautiful like other items"). A shield adds its
 * `points` of armour like any piece, and turns a whole blow aside `block` of
 * the time (DuiltGame.absorb). Each blow it meets wears it, as armour wears.
 *
 *   main   the face; trim the rim and boss; mark the device painted on it
 */
export const SHIELDS = [
  { id: 'shield_wood', name: 'Wooden Shield', age: 1, points: 1, block: 0.15, durability: 120,
    inputs: { planks: 6, leather: 1 }, main: 0x9a6b3e, trim: 0x6b4a30, mark: 0xc8402e,
    madeBy: 'Planks under a leather face, bound with a leather rim' },
  { id: 'shield_iron', name: 'Iron Shield', age: 5, points: 2, block: 0.25, durability: 300,
    inputs: { iron_ingot: 5, planks: 2 }, main: 0x7d5538, trim: 0xc9ced6, mark: 0x3f6fb0,
    madeBy: 'Oak boards faced and rimmed with iron from your foundry' },
  { id: 'shield_diamond', name: 'Diamond Shield', age: 10, points: 3, block: 0.35, durability: 700,
    inputs: { diamond: 3, iron_ingot: 2, planks: 2 }, main: 0x9fe8f2, trim: 0x6a7480, mark: 0xf0cf62,
    madeBy: 'Diamond plates on an iron frame: the best shield there is' },
];
export const SHIELDS_BY_ID = new Map(SHIELDS.map((s) => [s.id, s]));

/**
 * Backpacks (backlog batch 3, #1: "Crafted, worn in the boots/ring row.
 * Adds bag slots: e.g. +10 leather, +20 reinforced"). Worn on your back,
 * between the boots and the ring; while it's on, the bag has `slots` more.
 * The reinforced one is the leather one with iron at the seams.
 */
export const BACKPACKS = [
  { id: 'backpack_leather', name: 'Leather Backpack', slots: 10, age: 1, inputs: { leather: 4, string: 2 },
    main: 0x9a6b45, trim: 0x6b4a30, madeBy: 'Leather and string, stitched at the bench' },
  { id: 'backpack_reinforced', name: 'Reinforced Backpack', slots: 20, age: 5, inputs: { backpack_leather: 1, iron_ingot: 2, leather: 2 },
    main: 0x7d5538, trim: 0xc9ced6, madeBy: 'A leather backpack with iron at the seams' },
];

/** How much each point of armour takes off a blow — a full sky or dark set (13 points) takes about half. */
export const ARMOUR_PER_POINT = 0.04;

/** What armour helps with: being hit, not falling or burning. */
export const HIT_CAUSES = new Set(['bandit', 'catapult', 'army', 'sky', 'dinosaur', 'beast']);
/** What a sidestep gets you out of (LAUNCH-35): a blow, an arrow or a bite. */
export const DODGE_CAUSES = new Set(['bandit', 'army', 'sky', 'dinosaur', 'dragon', 'beast']);
/** What the world's difficulty makes lighter or heavier. */
export const FOE_CAUSES = new Set([...HIT_CAUSES, 'dragon']);

export const ARMOUR_SETS = [
  {
    key: 'leather', name: 'Leather', age: 1, durability: 80,
    main: 0x9a6b45, trim: 0x6b4a30,
    pieces: {
      head: { name: 'Leather Cap', points: 1, inputs: { leather: 3 } },
      body: { name: 'Leather Tunic', points: 2, inputs: { leather: 5 } },
      legs: { name: 'Leather Leggings', points: 1, inputs: { leather: 4 } },
      feet: { name: 'Leather Boots', points: 1, inputs: { leather: 2 } },
    },
    madeBy: 'Stitched from leather',
  },
  {
    key: 'iron', name: 'Iron', age: 5, durability: 200,
    main: 0xc9ced6, trim: 0x8a8f96,
    pieces: {
      head: { name: 'Iron Helm', points: 2, inputs: { iron_ingot: 3 } },
      body: { name: 'Iron Cuirass', points: 3, inputs: { iron_ingot: 5 } },
      legs: { name: 'Iron Greaves', points: 2, inputs: { iron_ingot: 4 } },
      feet: { name: 'Iron Boots', points: 1, inputs: { iron_ingot: 2 } },
    },
    madeBy: 'Plate from your foundry',
  },
  {
    key: 'gold', name: 'Gold', age: 8, durability: 160,
    main: 0xf0cf62, trim: 0xb8862e,
    pieces: {
      head: { name: 'Gold Helm', points: 2, inputs: { gold: 3 } },
      body: { name: 'Gold Cuirass', points: 4, inputs: { gold: 5 } },
      legs: { name: 'Gold Greaves', points: 2, inputs: { gold: 4 } },
      feet: { name: 'Gold Boots', points: 1, inputs: { gold: 2 } },
    },
    madeBy: 'Beaten gold — it turns a blow better than iron, and wears faster',
  },
  // Gem armour (backlog batch 4, D1: "different new armour that leads you to
  // a stronger stats"): diamond, bound in iron. The best there is, from the
  // war's age on — and only from what's dug out of the deepest rock or taken.
  {
    key: 'diamond', name: 'Diamond', age: 10, durability: 600,
    main: 0x9fe8f2, trim: 0x6a7480,
    pieces: {
      head: { name: 'Diamond Helm', points: 4, inputs: { diamond: 3, iron_ingot: 1 } },
      body: { name: 'Diamond Cuirass', points: 6, inputs: { diamond: 5, iron_ingot: 2 } },
      legs: { name: 'Diamond Greaves', points: 4, inputs: { diamond: 4, iron_ingot: 1 } },
      feet: { name: 'Diamond Boots', points: 3, inputs: { diamond: 2, iron_ingot: 1 } },
    },
    madeBy: 'Diamond, bound in iron — the best armour there is',
  },
  {
    key: 'sky', name: 'Sky', age: 5, durability: 300,
    main: 0xe6ebf2, trim: 0xe2c26a,
    pieces: {
      head: { name: 'Sky Helm', points: 3, inputs: { iron_ingot: 2, gold: 1 } },
      body: { name: 'Sky Cuirass', points: 5, inputs: { iron_ingot: 4, gold: 2 } },
      legs: { name: 'Sky Greaves', points: 3, inputs: { iron_ingot: 3, gold: 1 } },
      feet: { name: 'Sky Boots', points: 2, inputs: { iron_ingot: 2, gold: 1 } },
    },
    madeBy: 'White steel and gold, as the Sky Kingdom wears it',
    disguise: 'sky',
  },
  {
    key: 'stone', name: 'Dark', age: 5, durability: 300,
    main: 0x3f3c45, trim: 0x9a2c2c,
    pieces: {
      head: { name: 'Dark Helm', points: 3, inputs: { iron_ingot: 2, dark_stone: 1 } },
      body: { name: 'Dark Cuirass', points: 5, inputs: { iron_ingot: 4, dark_stone: 2 } },
      legs: { name: 'Dark Greaves', points: 3, inputs: { iron_ingot: 3, dark_stone: 1 } },
      feet: { name: 'Dark Boots', points: 2, inputs: { iron_ingot: 2, dark_stone: 1 } },
    },
    madeBy: 'Blackened iron, as the Stone Kingdom wears it',
  },
];

/** Every piece, flat: { id, set, slot, name, points, inputs, durability, ... }. */
export const ARMOUR_PIECES = ARMOUR_SETS.flatMap((set) =>
  ['head', 'body', 'legs', 'feet'].map((slot) => ({
    id: `armour_${set.key}_${slot}`, set: set.key, slot, age: set.age, durability: set.durability,
    main: set.main, trim: set.trim, madeBy: set.madeBy, disguise: set.disguise, ...set.pieces[slot],
  })));

/**
 * Cloud Boots (owner, 29 December: Sky Cows "should give special items"): one
 * pair and no set, sewn from a Sky Cow's hide. Little use in a fight. With
 * them on you jump CLOUD_JUMP as hard, about two blocks up, and a fall
 * counts for CLOUD_FALL of its height.
 */
export const CLOUD_JUMP = 1.3, CLOUD_FALL = 0.5;
ARMOUR_PIECES.push({
  id: 'armour_cloud_feet', set: 'cloud', slot: 'feet', name: 'Cloud Boots', age: 2, points: 1, durability: 160,
  inputs: { cloud_hide: 3, string: 2 }, main: 0xf4f6fb, trim: 0x5fd3c8,
  madeBy: 'Sewn from the hide of Sky Cows. You jump higher, and a fall counts for half',
});

/**
 * Tide Boots (FISH-3): nobody makes them. One pair lies in the dry room of the
 * drowned cellar (world/drowned.js). You swim 1.6 times as fast in them.
 */
ARMOUR_PIECES.push({
  id: 'armour_tide_feet', set: 'tide', slot: 'feet', name: 'Tide Boots', age: 6, points: 3, durability: 420,
  inputs: null, main: 0x2f7f8c, trim: 0xf0d890,
  madeBy: 'Found in the drowned cellar under the old library. You swim much faster in them',
});

/** What a blow of `amount` half-hearts comes to through `points` of armour: never less than half a heart. */
export function throughArmour(amount, points) {
  if (amount <= 0 || points <= 0) return amount;
  return Math.max(1, Math.round(amount * (1 - ARMOUR_PER_POINT * points)));
}
