import { SEASON_DAYS } from '../render/DayCycle.js';
import { jarOf } from './items.js';

/**
 * How long each food keeps, in game days (FOOD-1; docs/design/food-keeping.md).
 * Loose on a shelf or in a bag: 3 to 7 days. Meat, milk and soft leaves and
 * berries go first; roots, hard fruit, eggs and nuts last; cooked meals sit in
 * the middle. Every `kind: 'food'` item has a row (tests/food-aging.test.mjs).
 */
export const KEEP_DAYS = {
  raw_meat: 3, milk: 3, lettuce: 3, raspberry: 3, mushroom_soup: 3,
  cooked_meat: 4, grape: 4, passion_fruit: 4, zucchini: 4, broccoli: 4,
  hunters_stew: 4, forest_broth: 4,
  carrot_stew: 4, potato_stew: 4, cabbage_stew: 4, pepper_stew: 4, zucchini_stew: 4, broccoli_stew: 4,
  pepper: 5, mushroom_dumplings: 5,
  apple: 6, vegetables: 6, cabbage: 6, egg: 6,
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

/**
 * Game days a food lasts in a place: 'loose' (default), 'jar' or 'cellar'.
 * A filled jar (`jar_<food>`) is read as its food: loose, it is in a jar (3 times
 * the loose life). In a cellar it gets the cellar life and no 3x on top (owner,
 * 29 November). FOOD-7 passes 'cellar' for a holder inside a cellar; nothing
 * else here changes when it does.
 */
export function lifeDays(id, place = 'loose') {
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
