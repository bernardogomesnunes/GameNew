// FOOD-3: filled jars (docs/design/food-keeping.md section 3). One item per food, one jar a slot,
// count = portions (1 to 4), 3 times the life, an emptied jar comes back.
import assert from 'node:assert/strict';
import { ITEMS, ITEMS_BY_ID, isFood, jarOf, isJar } from '../src/config/items.js';
import { KEEP_DAYS, lifeDays, JAR_FACTOR } from '../src/config/food.js';
import { Inventory } from '../src/items/Inventory.js';
import { FOODS as SOLDIER_FOODS } from '../src/config/soldiers.js';
import { Hunger } from '../src/survival/Hunger.js';

let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);
const foods = Object.keys(KEEP_DAYS);

check('26 foods, 26 jar items with the design fields', () => {
  assert.equal(foods.length, 26);
  const jars = ITEMS.filter((i) => i.jarOf);
  assert.equal(jars.length, 26);
  for (const id of foods) {
    const f = ITEMS_BY_ID.get(id), j = ITEMS_BY_ID.get(`jar_${id}`);
    assert.ok(j, id);
    assert.equal(j.name, `Jar of ${f.name}`); assert.equal(j.kind, 'food'); assert.equal(j.stackTo, 4);
    assert.equal(j.feeds, f.feeds); assert.equal(j.jarOf, id); assert.equal(j.color, f.color); assert.equal(j.glyph, 'vase');
    assert.equal(jarOf(j.id), id); assert.ok(isJar(j.id)); assert.ok(isFood(j.id));
  }
  assert.equal(ITEMS_BY_ID.get('jar_hunters_stew').name, "Jar of Hunter's Stew");
  assert.equal(isJar('jar'), false); assert.equal(isJar('apple'), false);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
});
check('jar life is 3x the loose life: 9 to 21 days', () => {
  assert.equal(JAR_FACTOR, 3);
  for (const id of foods) assert.equal(lifeDays(`jar_${id}`), KEEP_DAYS[id] * 3);
  assert.equal(lifeDays('jar_raw_meat'), 9); assert.equal(lifeDays('jar_potato'), 21);
  assert.equal(lifeDays('jar_apple', 'jar'), 18);
});
check('a jar in a cellar gets the cellar life, no 3x on top', () => {
  assert.equal(lifeDays('jar_raw_meat', 'cellar'), lifeDays('raw_meat', 'cellar'));
  assert.equal(lifeDays('jar_potato', 'cellar'), 200); assert.equal(lifeDays('jar_raw_meat', 'cellar'), 100);
});
check('add: 8 portions make 2 jars of 4, 3 make 1 jar of 3, jars never merge', () => {
  const inv = new Inventory();
  assert.equal(inv.add('jar_apple', 8), 0);
  assert.deepEqual(inv.slots.filter(Boolean).map((s) => s.count), [4, 4]);
  const b = new Inventory();
  b.add('jar_apple', 3); b.add('jar_apple', 1);
  assert.deepEqual(b.slots.filter(Boolean).map((s) => s.count), [3, 1]);
});
check('roomFor counts free slots of 4 and ignores part jars', () => {
  const inv = new Inventory({ slots: 2 });
  inv.add('jar_apple', 2);
  assert.equal(inv.roomFor('jar_apple', 10), 4);
  inv.add('jar_apple', 4);
  assert.equal(inv.roomFor('jar_apple', 1), 0);
});
check('move swaps two jars, sort keeps them apart, split refuses', () => {
  const inv = new Inventory();
  inv.slots[0] = { id: 'jar_egg', count: 2, wear: 0 };
  inv.slots[1] = { id: 'jar_egg', count: 1, wear: 0 };
  inv.move(0, 1);
  assert.equal(inv.slots[0].count, 1); assert.equal(inv.slots[1].count, 2);
  inv.sortSlots();
  assert.deepEqual(inv.slots.filter(Boolean).map((s) => s.count).sort(), [1, 2]);
  assert.equal(inv.split(1), false);
  assert.equal(inv.countOf('jar_egg'), 3);
});
check('eating a portion takes 1; the last portion leaves an empty jar in the same slot', () => {
  const inv = new Inventory();
  inv.slots[3] = { id: 'jar_apple', count: 2, wear: 0 };
  const h = new Hunger(); h.value = 10;
  assert.equal(h.eat(inv, 'jar_apple').ok, true);
  assert.equal(inv.slots[3].count, 1);
  assert.equal(h.eat(inv, 'jar_apple').ok, true);
  assert.deepEqual({ id: inv.slots[3].id, count: inv.slots[3].count }, { id: 'jar', count: 1 });
  assert.equal(inv.countOf('jar'), 1); assert.equal(inv.countOf('jar_apple'), 0);
});
check('take across jars: most spent first, used carried, empties become jars', () => {
  const inv = new Inventory();
  inv.slots[0] = { id: 'jar_egg', count: 2, wear: 0, used: 0.1 };
  inv.slots[1] = { id: 'jar_egg', count: 2, wear: 0, used: 0.6 };
  const t = inv.take('jar_egg', 3);
  assert.equal(t.count, 3); near(t.used, (2 * 0.6 + 0.1) / 3);
  assert.equal(inv.slots[1].id, 'jar'); assert.equal(inv.slots[0].count, 1);
});
check('moveTo moves a whole jar and keeps its used share', () => {
  const a = new Inventory(), b = new Inventory();
  a.slots[0] = { id: 'jar_egg', count: 3, wear: 0, used: 0.4 };
  assert.equal(a.moveTo(b, 0, 1), 3);
  assert.equal(a.slots[0], null); assert.equal(b.slots[0].count, 3); near(b.slots[0].used, 0.4);
});
check('age: a jar ticks a third as fast as loose food', () => {
  const loose = new Inventory(), jar = new Inventory();
  loose.add('apple', 4); jar.add('jar_apple', 4);
  loose.age(1); jar.age(1);
  near(loose.slots[0].used, 1 / 6); near(jar.slots[0].used, 1 / 18);
  jar.age(1, 'cellar'); near(jar.slots[0].used, 1 / 18 + 1 / 175);
});
check('age: a jar filled at used 0.4 starts at 0.4', () => {
  const inv = new Inventory();
  inv.add('jar_potato', 4, { used: 0.4 });
  inv.age(2.1); near(inv.slots[0].used, 0.4 + 0.1);
});
check('rotten jar: empty jar stays, portions become Rotten Food in the holder', () => {
  const inv = new Inventory();
  inv.add('jar_raw_meat', 3, { used: 0.99 });
  const bad = inv.age(1);
  assert.deepEqual(bad, [{ id: 'jar_raw_meat', count: 3 }]);
  assert.equal(inv.slots[0].id, 'jar'); assert.equal(inv.slots[0].count, 1);
  assert.equal(inv.countOf('rotten_food'), 3);
});
check('rotten jar in a full holder: Rotten Food lost, jar stays', () => {
  const inv = new Inventory({ slots: 1 });
  inv.add('jar_raw_meat', 3, { used: 0.99 });
  inv.age(1);
  assert.equal(inv.slots[0].id, 'jar'); assert.equal(inv.countOf('rotten_food'), 0);
});
check('save round trip keeps portions and used', () => {
  const inv = new Inventory();
  inv.add('jar_egg', 3, { used: 0.25 });
  const back = new Inventory(); back.loadJSON(JSON.parse(JSON.stringify(inv.toJSON())));
  assert.equal(back.slots[0].id, 'jar_egg'); assert.equal(back.slots[0].count, 3); near(back.slots[0].used, 0.25);
});
check('soldiers and settlers see jars as food', () => {
  assert.ok(SOLDIER_FOODS.some((f) => f.id === 'jar_apple'));
});

if (failures) { console.log(`${failures} failed`); process.exit(1); }
console.log('food-jars: all passed');
