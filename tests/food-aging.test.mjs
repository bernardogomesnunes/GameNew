// FOOD-1: food goes bad (docs/design/food-keeping.md). Share of life spent per slot, a game-hour pass on world days,
// Rotten Food, transfers that carry the share, and saves.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ITEMS, ITEMS_BY_ID, isFood } from '../src/config/items.js';
import { KEEP_DAYS, lifeDays, cellarDays, JAR_FACTOR } from '../src/config/food.js';
import { SEASON_DAYS, GAME_YEAR_DAYS, GAME_DAY_SECONDS } from '../src/render/DayCycle.js';
import { Inventory, mergedUsed } from '../src/items/Inventory.js';
import { Granary } from '../src/items/Granary.js';
import { Trains } from '../src/world/Trains.js';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

// ---- the table ----
const FOODS = ITEMS.filter((i) => i.kind === 'food' && !i.jarOf); // filled jars (FOOD-3) read their food's row
check('every food item has a keep time of 3 to 7 days (26 foods)', () => {
  assert.equal(FOODS.length, 26);
  for (const f of FOODS) {
    assert.ok(f.id in KEEP_DAYS, `${f.id} has no row`);
    assert.ok(KEEP_DAYS[f.id] >= 3 && KEEP_DAYS[f.id] <= 7, f.id);
  }
  for (const id of Object.keys(KEEP_DAYS)) assert.ok(isFood(id), `${id} is not a food`);
});
check('calendar: season 25, year 100, day 900 s', () => {
  assert.equal(SEASON_DAYS, 25); assert.equal(GAME_YEAR_DAYS, 100); assert.equal(GAME_DAY_SECONDS, 900);
});
check('life: loose 3 to 7, jar x3, cellar 100 to 200', () => {
  assert.equal(lifeDays('raw_meat'), 3); assert.equal(lifeDays('potato'), 7);
  assert.equal(lifeDays('apple', 'jar'), 6 * JAR_FACTOR);
  assert.equal(lifeDays('raw_meat', 'cellar'), 100); assert.equal(lifeDays('potato', 'cellar'), 200);
  assert.equal(cellarDays(3), 100); assert.equal(cellarDays(7), 200);
});
check('Rotten Food is a raw item, not food, with the design colour', () => {
  const r = ITEMS_BY_ID.get('rotten_food');
  assert.equal(r.name, 'Rotten Food'); assert.equal(r.kind, 'raw'); assert.equal(isFood('rotten_food'), false);
  assert.equal(r.color, 0x6b5a3a); assert.equal(r.glyph, 'moss'); assert.equal(r.stackTo, 100);
});

// ---- slots ----
check('a new food slot is fresh and writes no `used`; tools and blocks never get one', () => {
  const inv = new Inventory();
  inv.add('apple', 5); inv.add('stone', 5, { used: 0.5 });
  assert.equal(inv.slots[0].used, undefined);
  assert.equal(inv.slots[1].used, undefined);
});
check('merging stacks takes the count-weighted mean: 10 at 0.2 plus 30 at 0.6 is 40 at 0.5', () => {
  near(mergedUsed(10, 0.2, 30, 0.6), 0.5);
  const inv = new Inventory();
  inv.add('apple', 10, { used: 0.2 }); inv.add('apple', 30, { used: 0.6 });
  assert.equal(inv.slots[0].count, 40); near(inv.slots[0].used, 0.5);
});
check('move merges by the weighted mean; sort joins stacks the same way', () => {
  const inv = new Inventory();
  inv.slots[0] = { id: 'apple', count: 10, wear: 0, used: 0.2 };
  inv.slots[3] = { id: 'apple', count: 30, wear: 0, used: 0.6 };
  inv.move(0, 3);
  assert.equal(inv.slots[3].count, 40); near(inv.slots[3].used, 0.5);
  const s = new Inventory();
  s.slots[0] = { id: 'egg', count: 10, wear: 0, used: 0.2 };
  s.slots[5] = { id: 'egg', count: 30, wear: 0, used: 0.6 };
  s.sortSlots();
  assert.equal(s.slots[0].count, 40); near(s.slots[0].used, 0.5); assert.equal(s.slots[1], null);
});
check('remove and take use the most spent food first', () => {
  const inv = new Inventory();
  inv.slots[0] = { id: 'apple', count: 5, wear: 0, used: 0.1 };
  inv.slots[1] = { id: 'apple', count: 5, wear: 0, used: 0.8 };
  inv.slots[2] = { id: 'apple', count: 5, wear: 0, used: 0.4 };
  const t = inv.take('apple', 7);
  assert.equal(t.count, 7); near(t.used, (5 * 0.8 + 2 * 0.4) / 7);
  assert.equal(inv.slots[1], null); assert.equal(inv.slots[2].count, 3); assert.equal(inv.slots[0].count, 5);
  assert.equal(inv.remove('apple', 3), 3); assert.equal(inv.slots[2], null);
});
check('non-food remove still takes the last slot first', () => {
  const inv = new Inventory();
  inv.slots[0] = { id: 'stone', count: 5, wear: 0 }; inv.slots[1] = { id: 'stone', count: 5, wear: 0 };
  inv.remove('stone', 3);
  assert.equal(inv.slots[0].count, 5); assert.equal(inv.slots[1].count, 2);
});
check('split keeps `used` on both halves', () => {
  const inv = new Inventory();
  inv.slots[0] = { id: 'apple', count: 10, wear: 0, used: 0.3 };
  inv.split(0);
  near(inv.slots[1].used, 0.3); near(inv.slots[0].used, 0.3);
});

// ---- the pass ----
check('age adds elapsed days over life: an apple (6 days) at 3 days is 0.5', () => {
  const inv = new Inventory(); inv.add('apple', 4);
  assert.deepEqual(inv.age(3), []);
  near(inv.slots[0].used, 0.5);
});
check('a slot at 1 becomes Rotten Food, same count, no `used`', () => {
  const inv = new Inventory(); inv.add('raw_meat', 7); inv.add('stone', 2);
  let bad = [];
  for (let i = 0; i < 72; i++) bad = bad.concat(inv.age(1 / 24)); // 3 days in 72 hours
  assert.deepEqual(bad, [{ id: 'raw_meat', count: 7 }]);
  assert.deepEqual(inv.slots[0], { id: 'rotten_food', count: 7, wear: 0 });
  assert.equal(inv.slots[1].id, 'stone');
});
check('1 hour short of life is not rotten yet', () => {
  const inv = new Inventory(); inv.add('potato', 1);
  for (let i = 0; i < 7 * 24 - 1; i++) inv.age(1 / 24);
  assert.equal(inv.slots[0].id, 'potato');
  inv.age(1 / 24);
  assert.equal(inv.slots[0].id, 'rotten_food');
});
check('cellar and jar places stretch the life', () => {
  const inv = new Inventory(); inv.add('apple', 1);
  inv.age(6, 'jar'); near(inv.slots[0].used, 1 / 3);
  inv.age(6, 'cellar'); near(inv.slots[0].used, 1 / 3 + 6 / 175);
});
check('an endless bag never spoils', () => {
  const inv = new Inventory({ endless: true }); inv.add('apple', 1);
  assert.deepEqual(inv.age(100), []); assert.equal(inv.slots[0].id, 'apple');
});

// ---- saves ----
check('toJSON writes `used` only above 0, to 4 decimals; loadJSON clamps', () => {
  const inv = new Inventory(); inv.add('apple', 2, { used: 0.123456 }); inv.add('egg', 1);
  const j = inv.toJSON();
  assert.equal(j.slots[0].used, 0.1235); assert.ok(!('used' in j.slots[1]));
  const back = new Inventory(); back.loadJSON({ slots: [{ id: 'apple', count: 1, used: 7 }, { id: 'egg', count: 1, used: -2 }, { id: 'stone', count: 1, used: 0.5 }] });
  assert.equal(back.slots[0].used, 1); assert.equal(back.slots[1].used, undefined); assert.equal(back.slots[2].used, undefined);
});
check('an old save without `used` loads its food fresh', () => {
  const inv = new Inventory(); inv.loadJSON({ slots: [{ id: 'apple', count: 3, wear: 0 }] });
  assert.equal(inv.slots[0].used, undefined); assert.equal(inv.toJSON().slots[0].used, undefined);
});

// ---- transfers carry `used` ----
check('moveTo carries `used` between inventories, and a max limits the count', () => {
  const a = new Inventory(), b = new Inventory();
  a.add('apple', 10, { used: 0.5 });
  assert.equal(a.moveTo(b, 0, 4), 4);
  near(b.slots[0].used, 0.5); assert.equal(a.slots[0].count, 6); near(a.slots[0].used, 0.5);
  a.moveTo(b, 0);
  assert.equal(b.slots[0].count, 10); near(b.slots[0].used, 0.5);
});
check('a granary keeps one slot a kind with the weighted mean, and takes `used` in and out', () => {
  const g = new Granary({}), bag = new Inventory();
  g.add('apple', 10, { used: 0.2 }); g.add('apple', 30, { used: 0.6 });
  assert.equal(g.slots.length, 1); near(g.slots[0].used, 0.5);
  g.moveTo(bag, 0); near(bag.slots[0].used, 0.5); assert.equal(g.slots.length, 0);
  bag.moveTo(g, 0); near(g.slots[0].used, 0.5);
  const bad = g.age(6);
  assert.deepEqual(bad, [{ id: 'apple', count: 40 }]); assert.equal(g.slots[0].id, 'rotten_food');
  const two = new Granary({ accepts: () => true });
  two.slots.push({ id: 'apple', count: 1, wear: 0, used: 0.99 }, { id: 'rotten_food', count: 2, wear: 0 });
  two.age(1); assert.equal(two.slots.length, 1); assert.equal(two.slots[0].count, 3);
});
check('train car loads save and load `used`', () => {
  const mk = () => new Inventory({ slots: 8 });
  const t = new Trains({ world: null, makeLoad: mk });
  t.list = [{ id: 1, trail: [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], head: 1, speed: 0, throttle: 0, cars: 1, fuel: 0, coal: 0, loads: [mk()] }];
  t.list[0].loads[0].add('apple', 3, { used: 0.25 }); t.list[0].loads[0].add('egg', 1);
  const saved = JSON.parse(JSON.stringify(t.toJSON()));
  const u = new Trains({ world: null, makeLoad: mk });
  u.loadJSON(saved);
  const load = u.list[0].loads[0];
  near(load.slots[0].used, 0.25); assert.equal(load.slots[1].used, undefined);
});

// ---- the game ----
const { world } = generateDuiltWorld({ sizeX: 128, sizeZ: 128, height: 64, seed: 4 });
const newGame = (opts = {}) => new DuiltGame({ world, scene: new THREE.Scene(), bus: null, ...opts });
const withBus = () => { const toasts = []; return { toasts, bus: { emit: (n, p) => { if (n === 'toast') toasts.push(p); }, on() {}, off() {} } }; };
function storehouse(g, slots = 10) {
  const s = { id: 9001, type: 'storehouse', valid: true, tier: 0, store: new Inventory({ slots }) };
  g.structures.structures.push(s);
  return s;
}

check('the pass runs once per game hour and ages only as world days pass', () => {
  const g = newGame(); g.inventory.add('apple', 4);
  g.tick(1); assert.equal(g.inventory.slots[0].used, undefined);
  g.days = 0.03; g.tick(1); assert.equal(g.inventory.slots[0].used, undefined); assert.equal(g.foodDay, 0); // under 1/24
  g.days = 0.5; g.tick(1); near(g.inventory.slots[0].used, 0.5 / 6); assert.equal(g.foodDay, 0.5);
  g.tick(1); near(g.inventory.slots[0].used, 0.5 / 6); // days did not move: the world is closed or paused
});
check('food in every holder goes bad: bag, storehouse, chest, train car, hall supplies, carried goods', () => {
  const g = newGame();
  const s = storehouse(g);
  g.chests.set('1,1,1', { inventory: new Inventory({ slots: 8 }) });
  const load = new Inventory({ slots: 8 });
  g.trains.list.push({ id: 7, trail: [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], head: 1, speed: 0, throttle: 0, cars: 1, fuel: 0, coal: 0, loads: [load] });
  const supplies = g.jobs.supplyForHall(55);
  const spots = [g.inventory, s.store, g.chests.get('1,1,1').inventory, load, supplies];
  for (const inv of spots) inv.add('raw_meat', 2);
  g.jobs.assignments.set(1, { personId: 1, role: 'hauler', hallId: 55, carrying: { item: 'raw_meat', count: 3 } });
  g.days = 3; g.spoilFood(); // not tick: with no villager, tick would send the cargo home
  for (const inv of spots) assert.equal(inv.slots[0].id, 'rotten_food', 'a holder kept its meat');
  assert.equal(g.jobs.assignments.get(1).carrying.item, 'rotten_food');
});
check('non-food and Rotten Food are left alone', () => {
  const g = newGame(); g.inventory.add('stone', 5); g.inventory.add('rotten_food', 5);
  g.days = 50; g.tick(1);
  assert.equal(g.inventory.countOf('stone'), 5); assert.equal(g.inventory.countOf('rotten_food'), 5);
});
check('a sandbox never spoils', () => {
  const g = newGame({ sandbox: true }); g.inventory.add('apple', 1);
  g.days = 50; g.tick(1); assert.equal(g.inventory.slots[0].id, 'apple');
});
check('one toast per pass names up to 3 kinds, then "and N more"', () => {
  const { toasts, bus } = withBus();
  const g = newGame({ bus });
  for (const id of ['raw_meat', 'milk', 'lettuce', 'raspberry', 'mushroom_soup']) g.inventory.add(id, 2);
  const s = storehouse(g); s.store.add('raw_meat', 1);
  g.days = 3; g.tick(1);
  const went = toasts.filter((t) => t.title === 'Went bad');
  assert.equal(went.length, 1);
  assert.match(went[0].body, /^3 Raw Meat, 2 Milk, 2 Lettuce and 2 more \(bag, .*\)$/);
});
check('foodDay is saved; an old save without it loads fresh and the first pass adds nothing', () => {
  const g = newGame(); g.days = 9; g.foodDay = 8.5;
  const saved = JSON.parse(JSON.stringify(g.toJSON()));
  assert.equal(saved.foodDay, 8.5);
  const h = newGame(); h.loadJSON(saved); assert.equal(h.foodDay, 8.5);
  delete saved.foodDay;
  const old = newGame(); old.loadJSON(saved);
  assert.equal(old.foodDay, old.days);
  old.inventory.add('apple', 1); old.tick(1);
  assert.equal(old.inventory.slots[0].used, undefined);
});
check('a food share survives a full save and load', () => {
  const g = newGame(); g.inventory.add('apple', 4); g.days = 3; g.tick(1);
  const saved = JSON.parse(JSON.stringify(g.toJSON()));
  const h = newGame(); h.loadJSON(saved);
  near(h.inventory.slots[0].used, 0.5);
});

// ---- no transfer refreshes food ----
check('bag and storehouse transfers carry `used` 0.5', () => {
  const g = newGame(); const s = storehouse(g);
  g.inventory.add('apple', 10, { used: 0.5 });
  assert.ok(g.putInStores(0) > 0);
  near(s.store.slots[0].used, 0.5);
  assert.ok(g.takeFromStores('apple') > 0); near(g.inventory.slots[0].used, 0.5);
  g.storeAllAway(); near(s.store.slots[0].used, 0.5);
});
check('granary sweep carries `used` 0.5', () => {
  const g = newGame(); const s = storehouse(g);
  const gr = new Granary({ accepts: (id) => id === 'apple' });
  g.structures.structures.push({ id: 9002, type: 'granary', valid: true, tier: 0, store: gr });
  s.store.add('apple', 10, { used: 0.5 });
  assert.ok(g.structures.gatherIntoGranaries() > 0); near(gr.slots[0].used, 0.5);
});
check('work hall supplies and villager cargo carry `used` 0.5', () => {
  const g = newGame();
  g.inventory.add('potato', 4, { used: 0.5 });
  g.jobs.hall = () => ({ region: { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 } });
  assert.ok(g.jobs.deposit(77, 'potato').ok);
  near(g.jobs.supplyForHall(77).slots[0].used, 0.5);
  assert.ok(g.jobs.recoverSupplies(77).ok);
  near(g.inventory.slots.find((x) => x?.id === 'potato').used, 0.5);
  g.jobs.assignments.set(5, { personId: 5, role: 'hauler', hallId: 1, carrying: { item: 'egg', count: 5, used: 0.5 } });
  assert.ok(g.jobs.returnCargo(g.jobs.assignments.get(5)));
  near(g.jobs.supplyForHall(1).slots.find((x) => x?.id === 'egg').used, 0.5); // back to its hall's supplies
});
check('a delivery that fails midway takes back the fresh food, not the old', () => {
  const g = newGame(); const s = storehouse(g, 1);
  s.store.add('apple', 40, { used: 0.9 });
  for (let i = 0; i < g.inventory.size; i++) g.inventory.slots[i] = { id: 'stone', count: 100, wear: 0 };
  assert.equal(g.structures.deliver({ apple: 20, raw_meat: 20 }), false);
  assert.equal(s.store.slots[0].count, 40); near(s.store.slots[0].used, 0.9);
});

// ---- compost ----
check('compost: 1 Compost if you have one, else 2 Rotten Food, else a refusal', () => {
  const g = newGame();
  g.inventory.add('compost', 1); g.inventory.add('rotten_food', 5);
  assert.equal(g.payCompost(), true); assert.equal(g.inventory.countOf('compost'), 0); assert.equal(g.inventory.countOf('rotten_food'), 5);
  assert.equal(g.payCompost(), true); assert.equal(g.inventory.countOf('rotten_food'), 3);
  assert.equal(g.payCompost(), true); assert.equal(g.payCompost(), false); assert.equal(g.inventory.countOf('rotten_food'), 1);
});
check('compostCrop spends 2 Rotten Food', () => {
  const g = newGame();
  g.crops.planted.set('1,1,1', { at: Date.now(), farm: 1, kind: 'carrot' });
  g.inventory.add('rotten_food', 2);
  assert.equal(g.compostCrop(1, 1, 1).ok, true); assert.equal(g.inventory.countOf('rotten_food'), 0);
  assert.equal(g.compostCrop(1, 1, 1).reason, 'You have no compost or Rotten Food.');
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
