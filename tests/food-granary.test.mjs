// FOOD-9: granaries take fruit and keep fruit and cereal as long as a cellar.
import assert from 'node:assert/strict';
import { Granary } from '../src/items/Granary.js';
import { StructureRegistry } from '../src/structures/StructureRegistry.js';
import { Inventory } from '../src/items/Inventory.js';
import { FRUITS, ITEMS, ITEMS_BY_ID } from '../src/config/items.js';
import { lifeDays, keepDays, cellarDays, granaryTakes, granaryKeeps, isCereal } from '../src/config/food.js';
import { freshnessText } from '../src/ui/freshness.js';
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const { world } = generateDuiltWorld({ sizeX: 128, sizeZ: 128, height: 64, seed: 4 });
const bus = { emit() {}, on() {}, off() {} };
const newGame = () => new DuiltGame({ world, scene: new THREE.Scene(), bus });
const mk = () => new Granary({ accepts: granaryTakes });

check('FRUITS lists the 4 fruits', () => assert.deepEqual(FRUITS, ['apple', 'grape', 'raspberry', 'passion_fruit']));
check('a granary takes each fruit and crop produce, refuses stone and a stew', () => {
  const g = mk();
  for (const f of FRUITS) assert.equal(g.add(f, 3), 0, f);
  assert.equal(g.add('potato', 2), 0);
  assert.equal(g.add('stone', 2), 2);
  assert.equal(g.add('potato_stew', 1), 1);
});
check('fruit in a granary lives the cellar life, 100 to 175 days', () => {
  for (const f of FRUITS) {
    assert.equal(lifeDays(f, 'granary'), cellarDays(keepDays(f)), f);
    assert.equal(lifeDays(f, 'granary'), lifeDays(f, 'cellar'));
  }
  assert.deepEqual(FRUITS.map((f) => lifeDays(f, 'granary')), [175, 125, 100, 125]);
});
check('a farm vegetable in a granary spoils at the loose rate, 3 to 7 days', () => {
  for (const id of ['carrot', 'potato', 'cabbage', 'lettuce', 'pepper', 'zucchini', 'broccoli']) {
    if (!ITEMS_BY_ID.has(id)) continue;
    assert.equal(lifeDays(id, 'granary'), lifeDays(id, 'loose'), id);
    assert.ok(lifeDays(id, 'granary') >= 3 && lifeDays(id, 'granary') <= 7, id);
  }
});
check('no cereal item exists yet', () => assert.equal(ITEMS.filter((i) => i.cereal).length, 0));
check('an item with cereal: true keeps cellar life and is accepted', () => {
  const item = { id: 'test_wheat', name: 'Wheat', kind: 'food', cereal: true };
  ITEMS_BY_ID.set(item.id, item);
  try {
    assert.equal(isCereal('test_wheat'), true);
    assert.equal(isCereal('potato'), false);
    assert.equal(granaryKeeps('test_wheat'), true);
    assert.equal(granaryTakes('test_wheat'), true);
    assert.equal(lifeDays('test_wheat', 'granary'), cellarDays(keepDays('test_wheat')));
    assert.equal(lifeDays('test_wheat', 'loose'), keepDays('test_wheat'));
  } finally { ITEMS_BY_ID.delete(item.id); }
});
check('Granary.age: an apple spends 1/175 a day, a potato 1/7', () => {
  const g = mk();
  g.add('apple', 4); g.add('potato', 4);
  g.age(1, 'granary');
  const used = (id) => g.slots.find((s) => s.id === id).used;
  assert.ok(Math.abs(used('apple') - 1 / 175) < 1e-9);
  assert.ok(Math.abs(used('potato') - 1 / 7) < 1e-9);
});
check('after 8 days potatoes are rotten, apples are 8/175 spent', () => {
  const g = mk();
  g.add('apple', 4); g.add('potato', 4);
  g.age(8, 'granary');
  assert.equal(g.countOf('potato'), 0);
  assert.equal(g.countOf('rotten_food'), 4);
  assert.ok(Math.abs(g.slots.find((s) => s.id === 'apple').used - 8 / 175) < 1e-9);
});
check('the registry builds a granary that accepts fruit', () => {
  const reg = new StructureRegistry({ bus: null });
  const store = reg.storeFor({ type: 'granary' });
  assert.ok(store instanceof Granary);
  assert.equal(store.add('grape', 5), 0);
  assert.equal(store.add('stone', 1), 1);
});
check('foodPlaces tags a granary "granary" and a storehouse "loose"', () => {
  const g = newGame();
  g.structures.structures.push({ type: 'granary', valid: true, store: mk() }, { type: 'storehouse', valid: true, store: new Inventory({ slots: 4 }) });
  const places = g.foodPlaces().filter((p) => p.label !== 'bag').map((p) => p.place);
  assert.ok(places.includes('granary') && places.includes('loose'));
  assert.equal(g.storePlace({ granary: true }), 'granary');
});
check('spoilFood ages fruit slowly and a vegetable fast in a granary', () => {
  const g = newGame();
  const store = mk();
  store.add('apple', 2); store.add('potato', 2);
  g.structures.structures.push({ type: 'granary', valid: true, store });
  g.foodDay = g.days;
  g.days += 3;
  g.spoilFood();
  const apple = store.slots.find((s) => s.id === 'apple');
  const potato = store.slots.find((s) => s.id === 'potato');
  assert.ok(Math.abs(apple.used - 3 / 175) < 1e-6, String(apple.used));
  assert.ok(Math.abs(potato.used - 3 / 7) < 1e-6, String(potato.used));
});
check('tooltip: apple in a granary says granary, potato says goes bad', () => {
  assert.match(freshnessText({ id: 'apple', count: 1 }, 'granary'), /Keeps 175 more days in this granary/);
  assert.match(freshnessText({ id: 'potato', count: 1 }, 'granary'), /Goes bad in 7 days/);
});
check('a storehouse sweep moves fruit into the granary and keeps its used', () => {
  const reg = new StructureRegistry({ bus: null });
  const shed = { type: 'storehouse', valid: true }, gran = { type: 'granary', valid: true };
  reg.structures.push(shed, gran);
  const sh = reg.storeFor(shed);
  reg.storeFor(gran);
  sh.add('apple', 5, { used: 0.5 });
  assert.equal(reg.gatherIntoGranaries(), 5);
  assert.equal(gran.store.slots[0].used, 0.5);
});
if (failures) { console.log(failures + ' failed'); process.exit(1); }
