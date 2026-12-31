/**
 * The config lists in the player's language (LAUNCH-45).
 *
 * These files put names together: "Jar of " + the food, "Swift " + the boots.
 * So they are made in English, and each finished text is looked up here once
 * they are all there. main.js asks for this file before the game, so all that
 * comes after reads the names in the player's language.
 *
 * `en` keeps the English name of a block or an item, for the code that picks
 * a picture or a sound by name.
 */
import * as blocks from './blocks.js';
import * as crops from './crops.js';
import * as fruitPlants from './fruitPlants.js';
import * as items from './items.js';
import * as armour from './armour.js';
import * as tiers from './tiers.js';
import * as upgrades from './upgrades.js';
import * as potions from './potions.js';
import * as recipes from './recipes.js';
import * as structures from './structures.js';
import * as skills from './skills.js';
import * as research from './research.js';
import * as soldiers from './soldiers.js';
import * as drinks from './drinks.js';
import * as tavern from './tavern.js';
import * as fair from './fair.js';
import * as fish from './fish.js';
import * as board from './board.js';
import * as practice from './practice.js';
import * as siege from './siege.js';
import * as deepFloors from './deepFloors.js';
import { knownText, language, t, wake } from '../lang.js';

// One lower-case word is an id ("hand", "back") except here.
const WORDS = new Set(['plural', 'says']);
/** Changes every text the word list knows, all the way down. */
export function sayAll(thing, seen = new Set()) {
  if (!thing || typeof thing !== 'object' || seen.has(thing)) return;
  seen.add(thing);
  if (thing instanceof Map) { for (const v of thing.values()) sayAll(v, seen); return; }
  if (Object.isFrozen(thing)) { for (const v of Object.values(thing)) sayAll(v, seen); return; }
  if (typeof thing.name === 'string' && !Array.isArray(thing)) thing.en = thing.name;
  for (const [k, v] of Object.entries(thing)) {
    if (typeof v !== 'string') sayAll(v, seen);
    else if (k !== 'en' && k !== 'id' && (WORDS.has(k) || /[A-Z ]/.test(v)) && knownText(v)) thing[k] = t(v);
  }
}

wake();
if (language !== 'en') {
  const seen = new Set();
  for (const list of [blocks, crops, fruitPlants, items, armour, tiers, upgrades, potions, recipes, structures, skills, research, soldiers, drinks, tavern, fish, fair, board, practice, siege, deepFloors]) {
    for (const thing of Object.values(list)) sayAll(thing, seen);
  }
}
