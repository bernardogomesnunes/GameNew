import { ITEMS, ITEMS_BY_ID, isFood } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { CROPS } from '../src/config/crops.js';
import { FOODS } from '../src/config/soldiers.js';
import { UPGRADES } from '../src/config/upgrades.js';

/** PLAY-20 and PLAY-21: food values and names (docs/design/play-14-21.md). */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const TABLE = {
  apple: 8, vegetables: 10, potato: 6, cabbage: 7, lettuce: 5, pepper: 6, zucchini: 6, broccoli: 7,
  raw_meat: 4, egg: 4, milk: 8, cooked_meat: 28,
  mushroom_soup: 85, forest_broth: 90, mushroom_dumplings: 90, hunters_stew: 95,
  carrot_stew: 40, potato_stew: 40, cabbage_stew: 40, pepper_stew: 40, zucchini_stew: 40, broccoli_stew: 40,
};
for (const [id, feeds] of Object.entries(TABLE)) ok(`${id} feeds ${feeds}`, ITEMS_BY_ID.get(id)?.feeds === feeds);

const RAW = ['apple', 'vegetables', 'potato', 'cabbage', 'lettuce', 'pepper', 'zucchini', 'broccoli', 'raw_meat', 'egg', 'milk'];
ok('every raw food feeds 10 or less', RAW.every((id) => ITEMS_BY_ID.get(id).feeds <= 10));
const MEALS = ['mushroom_soup', 'forest_broth', 'mushroom_dumplings', 'fishermans_stew', 'hunters_stew'];
ok('cooked meat is 28, below every Cauldron meal', ITEMS_BY_ID.get('cooked_meat').feeds === 28 && MEALS.every((id) => ITEMS_BY_ID.get(id).feeds > 28));
ok('full meals fill almost the whole bar: 85 to 95 of 100', MEALS.every((id) => { const v = ITEMS_BY_ID.get(id).feeds; return v >= 85 && v <= 95; }));
ok('nothing raw feeds more than anything cooked', Math.max(...RAW.map((id) => ITEMS_BY_ID.get(id).feeds)) < 28);
ok('drinks still have no feeds', ['beer', 'kombucha', 'coffee'].every((id) => ITEMS_BY_ID.get(id).feeds == null));
ok('the old cook_meat bench recipe is gone', !RECIPES.some((r) => r.id === 'cook_meat'));

// --- PLAY-21 -------------------------------------------------------------------
{
  const beans = ITEMS_BY_ID.get('coffee_beans');
  ok('coffee_beans is not food', !isFood('coffee_beans') && beans.kind === 'raw' && beans.feeds == null);
  ok('coffee_beans still brews coffee', RECIPES.some((r) => r.inputs?.coffee_beans && r.output.id === 'coffee'));
  ok('and is still an upgrade devotion input', Object.values(UPGRADES).some((u) => u.inputs?.coffee_beans));
  const veg = ITEMS_BY_ID.get('vegetables');
  ok('vegetables is named Carrots and is food', veg.name === 'Carrots' && isFood('vegetables'));
  ok('the carrot crop produces it', CROPS.some((c) => c.produce === 'vegetables'));
  const names = FOODS.filter((x) => !x.jarOf).map((x) => x.id); // filled jars (FOOD-3) rank beside their food
  ok('soldiers eat fruit before carrots', names.indexOf('apple') < names.indexOf('vegetables'));
  ok('and no coffee beans', !names.includes('coffee_beans'));
  ok('cheapest first (not counting the acorn): a 4 leads, the meals trail in order, the acorn comes last', ITEMS_BY_ID.get(names[0]).feeds === 4 && names.at(-1) === 'acorn' && names.slice(-1 - MEALS.length, -1).join() === MEALS.join());
}

process.exit(f ? 1 : 0);
