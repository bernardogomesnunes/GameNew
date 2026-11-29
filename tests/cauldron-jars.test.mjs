// FOOD-4: Cauldron times (2 and 5 min), food kept in the pot until collected, no aging there, jar filling.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIPES } from '../src/config/recipes.js';
import { Crucibles, meltSeconds, JAR_FILL } from '../src/duilt/Crucible.js';
import { Inventory } from '../src/items/Inventory.js';

let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const K = '5,2,5';
const BASIC = ['carrot_stew', 'potato_stew', 'cabbage_stew', 'pepper_stew', 'zucchini_stew', 'broccoli_stew'];
const MEALS = ['hunters_stew', 'forest_broth', 'mushroom_soup', 'mushroom_dumplings'];
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
function setup(jars = 1, slots) {
  const bag = new Inventory(slots ? { slots } : {});
  for (const id of ['raw_meat', 'vegetables', 'potato', 'dried_pale', 'dried_lilac', 'broccoli', 'zucchini', 'milk', 'cabbage', 'egg', 'pepper', 'mushroom_flour']) bag.add(id, 40);
  if (jars) bag.add('jar', jars);
  const c = new Crucibles({ station: 'cauldron', bag: () => bag, deliver: () => false, heated: () => true });
  return { bag, c };
}
/** A pot with finished batches and no bag stock, for the bag-room cases. */
function readyPot(bag, molten) {
  const c = new Crucibles({ station: 'cauldron', bag: () => bag, deliver: () => false, heated: () => true });
  c.pots.set(K, { recipeId: 'hunters_stew', waiting: 0, progress: 0, molten, loose: 0, mould: 'bowl', out: 0 });
  return c;
}

check('6 basic stews take 120 s, 4 full meals 300 s', () => {
  for (const id of BASIC) assert.equal(meltSeconds(RECIPES.find((r) => r.id === id)), 120, id);
  for (const id of MEALS) assert.equal(meltSeconds(RECIPES.find((r) => r.id === id)), 300, id);
});
check('a full meal is not done at 299 s and is done at 300 s', () => {
  const { c } = setup();
  c.load(K, 'hunters_stew', 1);
  c.tick(299); assert.equal(c.state(K).molten, 0); assert.equal(c.minutesLeft(K), 1);
  c.tick(1); assert.equal(c.state(K).molten, 1); assert.equal(c.minutesLeft(K), 0);
});
check('minutesLeft rounds up: 5 min at the start, 4 min after 61 s', () => {
  const { c } = setup();
  c.load(K, 'hunters_stew', 1);
  assert.equal(c.minutesLeft(K), 5);
  c.tick(61); assert.equal(c.minutesLeft(K), 4);
});
check('cooked food stays in the pot for 10 hours until collected', () => {
  const { bag, c } = setup();
  c.load(K, 'hunters_stew', 2); c.tick(10 * 3600);
  assert.equal(c.state(K).molten, 2); assert.equal(bag.countOf('hunters_stew'), 0);
});
check('an empty jar takes 4 portions at used 0 and leaves the bag', () => {
  const { bag, c } = setup();
  c.load(K, 'hunters_stew', 3); c.tick(900); // 6 portions
  assert.equal(c.portions(K), 6);
  const r = c.fillJar(K);
  assert.deepEqual([r.ok, r.jarId, r.portions], [true, 'jar_hunters_stew', 4]);
  assert.equal(bag.countOf('jar'), 0);
  const slot = bag.slots.find((s) => s?.id === 'jar_hunters_stew');
  assert.equal(slot.count, 4); assert.ok(!slot.used);
  assert.equal(c.portions(K), 2);
});
check('a batch of 2 split by a 4 jar after a single batch leaves 1 in loose', () => {
  const { bag, c } = setup(1);
  c.load(K, 'hunters_stew', 3); c.tick(900); // 3 batches of 2
  c.pots.get(K).molten = 2; c.pots.get(K).loose = 1; // 5 portions
  assert.equal(c.fillJar(K).portions, 4);
  assert.equal(c.state(K).loose, 1); assert.equal(c.state(K).molten, 0);
  assert.equal(bag.countOf('jar_hunters_stew'), 4);
});
check('3 portions of a 1-portion stew fill a jar with 3', () => {
  const { bag, c } = setup(1);
  c.load(K, 'carrot_stew', 3); c.tick(360);
  const r = c.fillJar(K);
  assert.equal(r.portions, 3); assert.equal(bag.countOf('jar_carrot_stew'), 3);
  assert.equal(c.pots.size, 0);
});
check('an odd batch count: a jar takes the whole batch and half of the next', () => {
  const { c } = setup(1);
  c.load(K, 'forest_broth', 3); c.tick(900); // 3 batches of 2
  c.pots.get(K).molten = 3; c.pots.get(K).loose = 1; // 7 portions
  c.fillJar(K); // 4 of 7 portions
  assert.equal(c.portions(K), 3);
  assert.equal(c.state(K).loose + c.state(K).molten * 2, 3);
});
check('loose portions are served first by Serve, as one serving', () => {
  const { bag, c } = setup(0);
  c.load(K, 'mushroom_soup', 2); c.tick(600);
  Object.assign(c.pots.get(K), { loose: 1, molten: 1 });
  const r = c.pour(K, 1.0);
  assert.equal(r.result, 'made'); assert.equal(r.made.count, 1);
  assert.equal(bag.countOf('mushroom_soup'), 1);
  assert.equal(c.state(K).loose, 0); assert.equal(c.state(K).molten, 1);
});
check('Serve works with only loose portions left, then the pot is forgotten', () => {
  const { bag, c } = setup(0);
  c.load(K, 'mushroom_soup', 1); c.tick(300);
  Object.assign(c.pots.get(K), { loose: 1, molten: 0 });
  assert.equal(c.pour(K, 1.0).made.count, 1);
  assert.equal(bag.countOf('mushroom_soup'), 1);
  assert.equal(c.pots.size, 0);
});
check('nothing cooked: the reason says the minutes left, and the jar stays', () => {
  const { bag, c } = setup();
  c.load(K, 'hunters_stew', 1); c.tick(60);
  const r = c.fillJar(K);
  assert.equal(r.ok, false); assert.equal(r.reason, 'Nothing cooked yet. 4 minutes left.');
  assert.equal(bag.countOf('jar'), 1);
  c.tick(180); assert.equal(c.fillJar(K).reason, 'Nothing cooked yet. 1 minute left.');
  assert.equal(c.fillJar('0,0,0').reason, 'Nothing cooked yet.');
});
check('no empty jar in the bag: refused, pot unchanged', () => {
  const { c } = setup(0);
  c.load(K, 'hunters_stew', 1); c.tick(300);
  assert.equal(c.fillJar(K).ok, false); assert.equal(c.state(K).molten, 1);
});
check('the last jar slot frees up for the filled jar in a full bag', () => {
  const bag = new Inventory({ slots: 2 });
  bag.add('jar', 1); bag.add('raw_meat', 1);
  const c = readyPot(bag, 1);
  assert.equal(c.fillJar(K).ok, true);
  assert.equal(bag.countOf('jar'), 0); assert.equal(bag.countOf('jar_hunters_stew'), 2);
});
check('a full bag with 2 jars in one stack refuses and changes nothing', () => {
  const bag = new Inventory({ slots: 2 });
  bag.add('jar', 1); bag.add('jar_apple', 1); // 2 full slots: jars never stack
  bag.slots[1] = { id: 'raw_meat', count: 1, wear: 0 };
  bag.slots[0] = { id: 'jar', count: 2, wear: 0 };
  const c = readyPot(bag, 1);
  const r = c.fillJar(K);
  assert.equal(r.ok, false); assert.equal(r.reason, 'No room in your bag for the jar.');
  assert.equal(bag.countOf('jar'), 2); assert.equal(c.state(K).molten, 1);
});
check('a jar never takes more than JAR_FILL (4) portions', () => {
  assert.equal(JAR_FILL, 4);
  const { c } = setup();
  c.load(K, 'hunters_stew', 16); c.tick(16 * 300);
  assert.equal(c.fillJar(K).portions, 4); assert.equal(c.portions(K), 28);
});
check('loose saves and loads; an old save without it loads 0', () => {
  const { c } = setup();
  c.load(K, 'hunters_stew', 2); c.tick(600);
  c.pots.get(K).loose = 1;
  const data = JSON.parse(JSON.stringify(c.toJSON()));
  const { c: back } = setup(); back.loadJSON(data);
  assert.equal(back.state(K).loose, 1);
  delete data[0].loose;
  const { c: old } = setup(); old.loadJSON(data);
  assert.equal(old.state(K).loose, 0);
});
check('a broken cauldron hands back loose portions with the cooked batches', () => {
  const { bag, c } = setup(0);
  c.load(K, 'hunters_stew', 1); c.tick(300);
  c.pots.get(K).loose = 3;
  c.prune(() => false);
  assert.equal(bag.countOf('hunters_stew'), 5);
});
check('cauldron pots are not a food place, so nothing there ages', () => {
  const game = src('../src/duilt/DuiltGame.js');
  const at = game.indexOf('foodPlaces() {');
  assert.ok(at > 0);
  assert.ok(!/cauldrons/.test(game.slice(at, game.indexOf('\n  }\n', at))));
});
check('Place on a Cauldron holding a jar fills it instead of opening the close-up', () => {
  assert.match(src('../src/game/GameInput.js'), /selectedItemId === 'jar' \? this\.fillJarAtCauldron\(aimed\) : this\.startCauldron\(aimed\)/);
  assert.match(src('../src/Game.js'), /fillJarAtCauldron\(at\)[\s\S]*cauldrons\.fillJar/);
});
check('the bar says "N min left" for the Cauldron and minutes in its recipe tiles', () => {
  const bar = src('../src/ui/CrucibleBar.js');
  assert.match(bar, /min left/); assert.match(bar, /timeText\(meltSeconds\(r\)\)/);
});

process.exit(failures ? 1 : 0);
