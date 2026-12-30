import { SEASON_DAYS } from '../render/DayCycle.js';
import { jarOf, ITEMS_BY_ID, FRUITS } from './items.js';
import { FARM_ITEMS } from './crops.js';

/**
 * How long each food keeps, in game days (FOOD-1; docs/design/food-keeping.md).
 * Loose on a shelf or in a bag: 3 to 7 days. Meat, milk and soft leaves and
 * berries go first; roots, hard fruit, eggs and nuts last; cooked meals sit in
 * the middle. Every `kind: 'food'` item has a row (tests/food-aging.test.mjs).
 */
export const KEEP_DAYS = {
  raw_fish: 3, cooked_fish: 4, fishermans_stew: 4,
  raw_meat: 3, milk: 3, lettuce: 3, raspberry: 3, mushroom_soup: 3,
  cooked_meat: 4, grape: 4, passion_fruit: 4, zing: 6, zucchini: 4, broccoli: 4,
  hunters_stew: 4, forest_broth: 4,
  carrot_stew: 4, potato_stew: 4, cabbage_stew: 4, pepper_stew: 4, zucchini_stew: 4, broccoli_stew: 4,
  pepper: 5, mushroom_dumplings: 5,
  apple: 6, candy_apple: 7, vegetables: 6, cabbage: 6, egg: 6,
  potato: 7, acorn: 7,
};

/** A food with no row keeps this many days. */
export const DEFAULT_KEEP_DAYS = 5;
/** A jar keeps food this many times longer (FOOD-3). */
export const JAR_FACTOR = 3;

/** Days a food keeps loose. */
export function keepDays(id) {
  return KEEP_DAYS[id] ?? DEFAULT_KEEP_DAYS;
}

/** A cellar keeps food 100 to 200 game days: 3 loose days give 100, 7 give 200. */
export function cellarDays(fresh) {
  return SEASON_DAYS * (fresh + 1);
}

/** A cereal item carries `cereal: true`; a future crop joins by setting it (FOOD-9). */
export function isCereal(id) {
  return ITEMS_BY_ID.get(id)?.cereal === true;
}

/** What a granary keeps as long as a cellar does: fruit and cereal (FOOD-9). */
export function granaryKeeps(id) {
  return FRUITS.includes(id) || id === 'zing' || isCereal(id);
}

/** What a granary takes in: everything a farm grows, plus fruit and cereal (FOOD-9). */
export function granaryTakes(id) {
  return FARM_ITEMS.has(id) || granaryKeeps(id);
}

/**
 * Game days a food lasts in a place: 'loose' (default), 'jar', 'cellar' or
 * 'granary'. A granary gives fruit and cereal the cellar life and everything
 * else the loose life (FOOD-9).
 * A filled jar (`jar_<food>`) is read as its food: loose, it is in a jar (3 times
 * the loose life). In a cellar it gets the cellar life and no 3x on top (owner,
 * 29 November). FOOD-7 passes 'cellar' for a holder inside a cellar; nothing
 * else here changes when it does.
 */
export function lifeDays(id, place = 'loose') {
  if (place === 'granary') place = granaryKeeps(id) ? 'cellar' : 'loose';
  const food = jarOf(id);
  if (food) return place === 'cellar' ? cellarDays(keepDays(food)) : keepDays(food) * JAR_FACTOR;
  const fresh = keepDays(id);
  if (place === 'jar') return fresh * JAR_FACTOR;
  if (place === 'cellar') return cellarDays(fresh);
  return fresh;
}

/** How often the spoil pass runs, in game days: once per game hour. */
export const SPOIL_STEP_DAYS = 1 / 24;

/** Amber below half of the life left, red below a fifth (FOOD-2). */
export const AMBER_LEFT = 0.5;
export const RED_LEFT = 0.2;
/** The once-only tip, shown the first time any food is below half its life (FOOD-2). */
export const FOOD_TIP = 'Food goes bad. Glass jars keep it 3 times longer; a cellar keeps it for a year.';

// ---- cellars (FOOD-7) ----

/**
 * Natural rock the land is made of, besides material `dirt`: Stone, Cobblestone,
 * Sandstone and Gravel (a surface top in the hills). It counts as ground on top
 * of a cellar. Placed bricks and planks do not.
 */
export const GROUND_ROCK = [3, 8, 333, 23];
/** Gravel has stone material but is never a cellar wall (owner, 29 November). */
export const SOFT_WALLS = [23];
/** Glass, Red Glass, Blue Glass: walls, though not stone or wood. */
export const GLASS_WALLS = [10, 15, 16];
/** A cellar has 2 to 512 inside cells, at most 16 across in x and z and 8 high. */
export const CELLAR_MIN_CELLS = 2;
export const CELLAR_MAX_CELLS = 512;
export const CELLAR_MAX_SPAN = 16;
export const CELLAR_MAX_HEIGHT = 8;
/** FOOD-8: the Cellar's floor lies this far below the aimed cell (the cell above the ground). */
export const CELLAR_DEPTH = 6;
/** A holder's cached answer drops when a block changes this near it. */
export const CELLAR_WATCH = 16;
