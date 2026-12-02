/**
 * VIL-2: what villagers ask for. Numbers only; the rules are in duilt/Asks.js.
 *
 * A villager asks for one thing now and then. Giving it raises mood by
 * `gift[kind]`. Ignoring it costs nothing: the ask lapses after `expireDays`
 * game days (900 s each, config/mood.js MOOD_DAY), and the next one comes
 * `gapDays` after the last one ended, given or lapsed.
 */
export const ASKS = {
  /** Game days an ask stays up: a random value in [lo, hi]. */
  expireDays: [2, 3],
  /** Game days from the end of one ask (or arrival) to the next: [lo, hi]. */
  gapDays: [1, 2],
  /** Mood points a gift is worth, by kind. */
  gift: { food: 8, drink: 10, mushroom: 12, tool: 12, weapon: 15 },
  /** What each kind draws from (item ids in config/items.js). */
  pool: {
    food: ['apple', 'grape', 'raspberry', 'passion_fruit', 'cooked_meat', 'egg', 'milk', 'hunters_stew', 'mushroom_soup', 'mushroom_dumplings'],
    drink: ['beer', 'kombucha', 'coffee'],
    mushroom: ['mushroom_red', 'mushroom_lilac', 'mushroom_pale'],
    tool: ['axe', 'pickaxe', 'shovel', 'bucket'],
    weapon: ['sword_wood', 'sword_stone', 'sword_iron', 'bow'],
  },
};

/**
 * VIL-7: the Age at which a gathered pool item (no recipe makes it) can first
 * be had. Items with a recipe use the lowest recipe age (duilt/Asks.js).
 */
export const gatherAge = {
  // Wild in forests from the first Age (PLAY-14, PLAY-26: patches and fallen logs).
  mushroom_red: 1, mushroom_lilac: 1, mushroom_pale: 1,
  // Grown in a Plant Pot, a workbench recipe from Age 3 (FRUIT-3, config/recipes.js plant_pot).
  // Oak leaves drop acorns, not fruit (FRUIT-2); wanderer fruit is chance only.
  apple: 3, grape: 3, raspberry: 3, passion_fruit: 3,
  // Hens and cows live in a Pen, a structure from Age 3 (config/structures.js pen).
  egg: 3, milk: 3,
};
