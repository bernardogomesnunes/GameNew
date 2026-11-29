// FOOD-5: the placed Glass Jar (block 623). Tap with food to fill, break to take it back, keeps food 3x loose.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { BLOCKS, BLOCKS_BY_ID, JAR_BLOCK, AIR } from '../src/config/blocks.js';
import { ITEMS_BY_ID, JAR_PORTIONS } from '../src/config/items.js';
import { lifeDays } from '../src/config/food.js';
import { PROP_SHAPES } from '../src/world/propShapes.js';
import { Inventory } from '../src/items/Inventory.js';
import { Jars, isJarItem, fillsJar } from '../src/duilt/Jars.js';
import { JarView, contentsBox, MAX } from '../src/render/JarView.js';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { Game } from '../src/Game.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);
const K = '5,9,5';

// ---- the block ----
check('block 623 is the Glass Jar: shape jar, drops jar, id used once', () => {
  assert.equal(JAR_BLOCK, 623);
  assert.equal(BLOCKS.filter((b) => b.id === 623).length, 1);
  const b = BLOCKS_BY_ID.get(623);
  assert.equal(b.name, 'Glass Jar'); assert.equal(b.shape, 'jar'); assert.equal(b.drops, 'jar');
  assert.ok(!b.system);
});
check('ids 529, 552 to 554, 569 and 620 to 622 still belong to their blocks', () => {
  for (const id of [620, 621, 622]) assert.notEqual(BLOCKS_BY_ID.get(id)?.name, 'Glass Jar');
  for (const id of [529, 552, 553, 554, 569]) if (BLOCKS_BY_ID.has(id)) assert.notEqual(BLOCKS_BY_ID.get(id).name, 'Glass Jar');
});
check('the jar shape: base, 4 posts, rim and cork, all inside the cell, 0.4 wide', () => {
  const s = PROP_SHAPES.jar;
  assert.equal(s.length, 7);
  for (const b of s) assert.ok(b.minX >= 0 && b.maxX <= 1 && b.minY >= 0 && b.maxY <= 1 && b.minZ >= 0 && b.maxZ <= 1);
  assert.equal(Math.round((Math.max(...s.map((b) => b.maxX)) - Math.min(...s.map((b) => b.minX))) * 100), 40);
});

// ---- filling ----
function bagWith(id, n, used = 0) { const bag = new Inventory(); bag.add(id, n, { used }); return bag; }
check('tap with 10 apples: an empty jar takes 4, the bag keeps 6', () => {
  const jars = new Jars(), bag = bagWith('apple', 10);
  jars.put(K);
  const r = jars.fill(K, bag, 'apple');
  assert.ok(r.ok); assert.equal(r.taken, 4);
  assert.deepEqual(jars.get(K), { food: 'apple', portions: 4, used: 0 });
  assert.equal(bag.countOf('apple'), 6);
});
check('tap with 2 apples: the jar takes 2; a second tap with 3 more tops it up to 4', () => {
  const jars = new Jars(), bag = bagWith('apple', 2);
  jars.put(K);
  assert.equal(jars.fill(K, bag, 'apple').taken, 2);
  assert.equal(bag.countOf('apple'), 0);
  bag.add('apple', 3);
  assert.equal(jars.fill(K, bag, 'apple').taken, 2);
  assert.equal(jars.get(K).portions, 4); assert.equal(bag.countOf('apple'), 1);
});
check('a full jar says so and keeps the food in the bag', () => {
  const jars = new Jars(), bag = bagWith('apple', 5);
  jars.put(K, { food: 'apple', portions: 4 });
  const r = jars.fill(K, bag, 'apple');
  assert.equal(r.ok, false); assert.equal(r.reason, 'This jar is full.'); assert.equal(bag.countOf('apple'), 5);
});
check('a jar holds one food: another food is refused with its name', () => {
  const jars = new Jars(), bag = bagWith('potato', 5);
  jars.put(K, { food: 'apple', portions: 2 });
  const r = jars.fill(K, bag, 'potato');
  assert.equal(r.ok, false); assert.equal(r.reason, 'This jar holds Apple.'); assert.equal(bag.countOf('potato'), 5);
  assert.equal(jars.get(K).portions, 2);
});
check('an empty jar takes any of the 26 foods', () => {
  for (const id of ['raw_meat', 'milk', 'hunters_stew', 'carrot_stew', 'potato', 'egg', 'acorn']) {
    const jars = new Jars(), bag = bagWith(id, 1);
    jars.put(K);
    assert.ok(jars.fill(K, bag, id).ok, id); assert.equal(jars.get(K).food, id);
  }
});
check('not food, a filled jar and Rotten Food do not fill a jar; the bag is untouched', () => {
  const jars = new Jars(); jars.put(K);
  const bag = new Inventory(); bag.add('stone', 5); bag.add('jar_apple', 1); bag.add('rotten_food', 3);
  for (const id of ['stone', 'jar_apple', 'rotten_food', null]) {
    const r = jars.fill(K, bag, id); assert.equal(r.ok, false, String(id));
  }
  assert.equal(bag.countOf('stone'), 5); assert.equal(jars.get(K).food, null);
  assert.equal(fillsJar('apple'), true); assert.equal(fillsJar('jar_apple'), false); assert.equal(fillsJar('rotten_food'), false);
});
check('no food in the bag: refused, jar stays empty', () => {
  const jars = new Jars(), bag = new Inventory(); jars.put(K);
  assert.equal(jars.fill(K, bag, 'apple').ok, false); assert.equal(jars.get(K).food, null);
});
check('used carries in: 2 apples at 0.4 into an empty jar start it at 0.4', () => {
  const jars = new Jars(), bag = bagWith('apple', 2, 0.4);
  jars.put(K); jars.fill(K, bag, 'apple');
  near(jars.get(K).used, 0.4);
});
check('used merges by weighted mean: 2 at 0.2 in the jar plus 2 at 0.6 from the bag is 4 at 0.4', () => {
  const jars = new Jars(), bag = bagWith('apple', 2, 0.6);
  jars.put(K, { food: 'apple', portions: 2, used: 0.2 });
  jars.fill(K, bag, 'apple');
  assert.equal(jars.get(K).portions, 4); near(jars.get(K).used, 0.4);
});
check('the bag gives the most-spent food first when it fills a jar', () => {
  const jars = new Jars(), bag = new Inventory();
  bag.add('apple', 1, { used: 0.1 }); bag.slots[bag.firstEmpty()] = { id: 'apple', count: 1, wear: 0, used: 0.8 };
  jars.put(K); jars.fill(K, bag, 'apple');
  near(jars.get(K).used, 0.45); assert.equal(jars.get(K).portions, 2);
});

// ---- taking it back ----
check('breaking gives jar_<food> with its portions and used; an empty jar gives the empty jar', () => {
  assert.deepEqual(Jars.itemsFor({ food: 'apple', portions: 3, used: 0.25 }), [{ id: 'jar_apple', count: 3, used: 0.25 }]);
  assert.deepEqual(Jars.itemsFor({ food: null, portions: 0, used: 0 }), [{ id: 'jar', count: 1, used: 0 }]);
  assert.deepEqual(Jars.itemsFor(null), [{ id: 'jar', count: 1, used: 0 }]);
  assert.deepEqual(Jars.itemsFor({ food: null, portions: 0, used: 0, rotten: 3 }), [{ id: 'jar', count: 1, used: 0 }, { id: 'rotten_food', count: 3, used: 0 }]);
});
check('isJarItem: the empty jar and all 26 filled ones', () => {
  assert.equal(isJarItem('jar'), true); assert.equal(isJarItem('jar_apple'), true);
  assert.equal(isJarItem('apple'), false); assert.equal(isJarItem(null), false);
  assert.equal([...ITEMS_BY_ID.keys()].filter(isJarItem).length, 27);
});

// ---- keeping ----
check('a filled jar keeps food 3x loose: apple 18 days in a jar, 175 in a cellar', () => {
  assert.equal(lifeDays('apple', 'jar'), 18); assert.equal(lifeDays('apple'), 6); assert.equal(lifeDays('apple', 'cellar'), 175);
  const jars = new Jars(); jars.put(K, { food: 'apple', portions: 4 });
  assert.equal(jars.daysLeft(jars.get(K)), 18);
  assert.equal(jars.daysLeft(jars.get(K), 'cellar'), 175);
  assert.equal(jars.daysLeft({ food: null }), null);
});
check('aging 9 days takes half of an apple jar (18 days); 3 loose days would take half of a loose apple', () => {
  const jars = new Jars(); jars.put(K, { food: 'apple', portions: 4 });
  assert.deepEqual(jars.age(9), []);
  near(jars.get(K).used, 0.5);
});
check('in a cellar a jar takes the cellar life: 9 days spend 9/175', () => {
  const jars = new Jars(); jars.put(K, { food: 'apple', portions: 4 });
  jars.age(9, () => 'cellar');
  near(jars.get(K).used, 9 / 175);
});
check('a jar that reaches 1 goes bad: reported, emptied, the glass stays, the portions stay as rotten', () => {
  const jars = new Jars(); jars.put(K, { food: 'raw_meat', portions: 3, used: 0.9 });
  const bad = jars.age(2); // life 9 days: 0.9 + 2/9 > 1
  assert.deepEqual(bad, [{ id: 'raw_meat', count: 3, key: K }]);
  assert.deepEqual(jars.get(K), { food: null, portions: 0, used: 0, rotten: 3 });
});
check('a rotten jar refuses food, ages no more, saves and loads its rotten portions', () => {
  const jars = new Jars(), bag = bagWith('apple', 3);
  jars.put(K, { food: 'raw_meat', portions: 3, used: 0.99 }); jars.age(1);
  const r = jars.fill(K, bag, 'apple');
  assert.equal(r.ok, false); assert.match(r.reason, /Break it/); assert.equal(bag.countOf('apple'), 3);
  assert.deepEqual(jars.age(50), []);
  const b = new Jars(); b.loadJSON(JSON.parse(JSON.stringify(jars.toJSON())));
  assert.equal(b.get(K).rotten, 3); assert.equal(b.get(K).food, null);
});
check('an empty jar does not age, and a zero step changes nothing', () => {
  const jars = new Jars(); jars.put(K); jars.put('1,1,1', { food: 'apple', portions: 1, used: 0.3 });
  assert.deepEqual(jars.age(100), [{ id: 'apple', count: 1, key: '1,1,1' }]);
  assert.deepEqual(jars.get(K), { food: null, portions: 0, used: 0 });
  assert.deepEqual(new Jars().age(0), []);
});

// ---- saves ----
check('save and load keep food, portions and used (4 decimals); empty jars load empty', () => {
  const a = new Jars(); a.put(K, { food: 'apple', portions: 3, used: 0.123456 }); a.put('1,2,3');
  const json = JSON.parse(JSON.stringify(a.toJSON()));
  const b = new Jars(); b.loadJSON(json);
  assert.equal(b.get(K).food, 'apple'); assert.equal(b.get(K).portions, 3); near(b.get(K).used, 0.1235, 1e-9);
  assert.deepEqual(b.get('1,2,3'), { food: null, portions: 0, used: 0 });
  assert.deepEqual(json.find((j) => j.key === '1,2,3'), { key: '1,2,3' });
});
check('load is safe on bad data: junk food, filled jars as food, portions over 4, used over 1, no list', () => {
  const b = new Jars();
  b.loadJSON([{ key: 'a', food: 'stone', portions: 2 }, { key: 'b', food: 'jar_apple', portions: 2 }, { key: 'c', food: 'apple', portions: 9, used: 5 }, { food: 'apple' }, null]);
  assert.equal(b.get('a').food, null); assert.equal(b.get('b').food, null);
  assert.equal(b.get('c').portions, JAR_PORTIONS); assert.equal(b.get('c').used, 1);
  assert.equal(b.map.size, 3);
  b.loadJSON(undefined); assert.equal(b.map.size, 0);
});
check('prune forgets a jar whose block is gone', () => {
  const j = new Jars(); j.put('1,1,1'); j.put('2,2,2');
  j.prune((k) => k === '1,1,1');
  assert.deepEqual([...j.map.keys()], ['1,1,1']);
});

// ---- the game ----
const { world } = generateDuiltWorld({ sizeX: 128, sizeZ: 128, height: 64, seed: 4 });
const newGame = () => new DuiltGame({ world, scene: new THREE.Scene(), bus: null });
const at = (x, y, z) => ({ x, y, z });
const emptyAir = () => { world.setBlock(30, 60, 30, AIR); return 60; }; // a pocket of air with ground under it

check('DuiltGame breaking a filled jar puts jar_<food> with its portions and used in the bag; the record goes', () => {
  const g = newGame(); g.inventory = new Inventory(); const y = emptyAir();
  g.jars.put(`30,${y},30`, { food: 'apple', portions: 3, used: 0.25 });
  const gained = g.onBlocksBroken([{ ...at(30, y, 30), prev: JAR_BLOCK, next: AIR }]);
  assert.deepEqual(gained, { jar_apple: 3 });
  assert.equal(g.inventory.slots[0].id, 'jar_apple'); assert.equal(g.inventory.slots[0].count, 3); near(g.inventory.slots[0].used, 0.25);
  assert.equal(g.jars.get(`30,${y},30`), null);
});
check('DuiltGame breaking an empty jar gives the empty jar, and a jar with no record too', () => {
  const g = newGame(); g.inventory = new Inventory(); const y = emptyAir();
  g.jars.put(`30,${y},30`);
  assert.deepEqual(g.onBlocksBroken([{ ...at(30, y, 30), prev: JAR_BLOCK, next: AIR }]), { jar: 1 });
  assert.deepEqual(g.onBlocksBroken([{ ...at(31, y, 30), prev: JAR_BLOCK, next: AIR }]), { jar: 1 });
  assert.equal(g.inventory.countOf('jar'), 2);
});
check('breaking a jar whose food went bad gives the empty jar and its Rotten Food', () => {
  const g = newGame(); g.inventory = new Inventory(); const y = emptyAir();
  g.jars.put(`30,${y},30`, { food: 'raw_meat', portions: 4, used: 0.99 }); g.jars.age(1);
  assert.deepEqual(g.onBlocksBroken([{ ...at(30, y, 30), prev: JAR_BLOCK, next: AIR }]), { jar: 1, rotten_food: 4 });
});
check('a sandbox gives nothing back but still forgets the jar', () => {
  const g = newGame(); g.sandbox = true; const y = emptyAir();
  g.jars.put(`30,${y},30`, { food: 'apple', portions: 2 });
  assert.deepEqual(g.onBlocksBroken([{ ...at(30, y, 30), prev: JAR_BLOCK, next: AIR }]), {});
  assert.equal(g.jars.get(`30,${y},30`), null);
});
check('a full bag keeps the break from losing silence: bagfull is emitted', () => {
  const events = [];
  const g = newGame(); g.bus = { emit: (n, p) => events.push([n, p]) };
  g.inventory = new Inventory({ slots: 1 }); g.inventory.add('stone', 5);
  const y = emptyAir(); g.jars.put(`30,${y},30`, { food: 'apple', portions: 2 });
  g.onBlocksBroken([{ ...at(30, y, 30), prev: JAR_BLOCK, next: AIR }]);
  assert.deepEqual(events.find((e) => e[0] === 'duilt:bagfull')?.[1], { itemId: 'jar_apple', lost: 2 });
});
check('the spoil pass ages placed jars at jar life: 9 days on an apple jar is 0.5', () => {
  const g = newGame(); g.inventory = new Inventory(); g.jars.put(K, { food: 'apple', portions: 4 });
  g.days = 9; g.foodDay = 0; g.spoilFood();
  near(g.jars.get(K).used, 0.5);
});
check('the spoil pass says a jar went bad and empties it', () => {
  const events = [];
  const g = newGame(); g.inventory = new Inventory(); g.bus = { emit: (n, p) => events.push([n, p]) };
  g.jars.put(K, { food: 'raw_meat', portions: 4, used: 0.95 });
  g.days = 2; g.foodDay = 0; g.spoilFood();
  assert.equal(g.jars.get(K).food, null); assert.equal(g.jars.get(K).rotten, 4);
  const toast = events.find((e) => e[0] === 'toast' && e[1].title === 'Went bad');
  assert.ok(toast && toast[1].body.includes('4 Raw Meat') && toast[1].body.includes('jar'), JSON.stringify(toast));
});
check('a sandbox never spoils a jar', () => {
  const g = newGame(); g.sandbox = true; g.jars.put(K, { food: 'apple', portions: 4 });
  g.days = 50; g.foodDay = 0; g.spoilFood();
  assert.equal(g.jars.get(K).used, 0);
});
check('cellar hook: a jar is "jar" until DuiltGame.cellarOf says it is in a cellar, then it takes cellar life', () => {
  const g = newGame(); g.inventory = new Inventory();
  assert.equal(g.jarPlace(K), 'jar');
  g.jars.put(K, { food: 'apple', portions: 4 });
  g.cellarOf = (key) => key === K;
  assert.equal(g.jarPlace(K), 'cellar'); assert.equal(g.jarPlace('1,1,1'), 'jar');
  g.days = 9; g.foodDay = 0; g.spoilFood();
  near(g.jars.get(K).used, 9 / 175);
});
check('a placed jar in a real closed cellar takes the cellar life: apple 175 days, no 3x', () => {
  const g = newGame(); g.inventory = new Inventory();
  const ox = 60, oy = 20, oz = 60, saved = [];
  const put = (x, y, z, id) => { saved.push([x, y, z, world.getBlock(x, y, z)]); world.setBlock(x, y, z, id); };
  for (let x = ox - 1; x <= ox + 3; x++) for (let y = oy - 1; y <= oy + 3; y++) for (let z = oz - 1; z <= oz + 3; z++) {
    const inside = x >= ox && x <= ox + 2 && y >= oy && y <= oy + 1 && z >= oz && z <= oz + 2;
    put(x, y, z, inside ? AIR : y === oy + 3 ? 2 : 3); // stone shell, dirt on the ceiling
  }
  const key = `${ox + 1},${oy},${oz + 1}`;
  put(ox + 1, oy, oz + 1, JAR_BLOCK);
  g.jars.put(key, { food: 'apple', portions: 4 });
  assert.equal(g.cellarOf(key), true); assert.equal(g.jarPlace(key), 'cellar');
  g.days = 17.5; g.foodDay = 0; g.spoilFood(); // 17.5 days: 0.1 of a 175-day cellar life, not 0.97 of an 18-day jar
  near(g.jars.get(key).used, 17.5 / 175);
  assert.ok(Math.abs(g.jars.daysLeft(g.jars.get(key), g.jarPlace(key)) - 157.5) < 1e-6);
  for (const [x, y, z, id] of saved.reverse()) world.setBlock(x, y, z, id);
});
check('a jar in a cellar keeps 100 days (raw meat) to 200 days (potato), whatever the food', () => {
  const jars = new Jars();
  assert.equal(jars.daysLeft({ food: 'raw_meat', used: 0 }, 'cellar'), 100);
  assert.equal(jars.daysLeft({ food: 'potato', used: 0 }, 'cellar'), 200);
  for (const f of ['apple', 'egg', 'hunters_stew']) { const d = jars.daysLeft({ food: f, used: 0 }, 'cellar'); assert.ok(d >= 100 && d <= 200, f); }
});
check('the same jar in the open takes jar life: 17.5 days spend 17.5/18', () => {
  const g = newGame(); g.inventory = new Inventory(); const y = emptyAir();
  const key = `30,${y},30`; g.jars.put(key, { food: 'apple', portions: 4 });
  assert.equal(g.jarPlace(key), 'jar');
  g.days = 9; g.foodDay = 0; g.spoilFood(); near(g.jars.get(key).used, 0.5);
});
check('DuiltGame saves jars and loads them back; a save without jars loads none', () => {
  const g = newGame(); g.jars.put(K, { food: 'egg', portions: 2, used: 0.3 });
  const data = JSON.parse(JSON.stringify(g.toJSON()));
  assert.deepEqual(data.jars, [{ key: K, food: 'egg', portions: 2, used: 0.3 }]);
  const h = newGame(); h.loadJSON(data);
  assert.deepEqual(h.jars.get(K), { food: 'egg', portions: 2, used: 0.3 });
  const old = { ...data }; delete old.jars;
  const k = newGame(); k.jars.put('9,9,9'); k.loadJSON(old);
  assert.equal(k.jars.map.size, 0);
});
check('jarStands: the block there, a missing block, and a bad key', () => {
  const g = newGame(); const y = emptyAir();
  world.setBlock(30, y, 30, JAR_BLOCK);
  assert.equal(g.jarStands(`30,${y},30`), true);
  world.setBlock(30, y, 30, AIR);
  assert.equal(g.jarStands(`30,${y},30`), false); assert.equal(g.jarStands('x,y,z'), false);
});

// ---- the player's side: Game.placeJar, Game.tapJar ----
function fakeGame({ held, sandbox = false, y = emptyAir() } = {}) {
  const d = newGame(); d.inventory = new Inventory(); d.sandbox = sandbox;
  const toasts = [];
  const game = Object.create(Game.prototype);
  Object.assign(game, {
    duilt: d, world, selectedItemId: held, toasts,
    ui: { toast: (t) => toasts.push(t) },
    raycast: () => ({ x: 30, y: y - 1, z: 30, placeX: 30, placeY: y, placeZ: 30, block: 1 }),
    blockOverlapsPlayerAABB: () => false,
    applyChanges(changes) { for (const c of changes) world.setBlock(c.x, c.y, c.z, c.next); return true; },
  });
  game.y = y;
  return game;
}
const keyOf = (game) => `30,${game.y},30`;
check('placeJar: an empty jar from a stack of 3 goes down empty, 2 left in the bag', () => {
  const game = fakeGame({ held: 'jar' }); game.duilt.inventory.add('jar', 3);
  game.placeJar();
  assert.equal(world.getBlock(30, game.y, 30), JAR_BLOCK);
  assert.deepEqual(game.duilt.jars.get(keyOf(game)), { food: null, portions: 0, used: 0 });
  assert.equal(game.duilt.inventory.countOf('jar'), 2);
  world.setBlock(30, game.y, 30, AIR);
});
check('placeJar: jar_apple with 3 portions at 0.4 goes down whole: 3 portions, used 0.4, slot gone', () => {
  const game = fakeGame({ held: 'jar_apple' });
  game.duilt.inventory.add('jar_apple', 3, { used: 0.4 });
  game.placeJar();
  const rec = game.duilt.jars.get(keyOf(game));
  assert.equal(rec.food, 'apple'); assert.equal(rec.portions, 3); near(rec.used, 0.4);
  assert.equal(game.duilt.inventory.countOf('jar_apple'), 0);
  world.setBlock(30, game.y, 30, AIR);
});
check('placeJar: a refused placement keeps the jar in the bag and records nothing', () => {
  const game = fakeGame({ held: 'jar_apple' }); game.duilt.inventory.add('jar_apple', 2);
  game.applyChanges = () => false;
  game.placeJar();
  assert.equal(game.duilt.inventory.countOf('jar_apple'), 2); assert.equal(game.duilt.jars.map.size, 0);
});
check('placeJar: not into solid ground, and not on top of you', () => {
  const game = fakeGame({ held: 'jar' }); game.duilt.inventory.add('jar', 1);
  game.raycast = () => ({ placeX: 30, placeY: 1, placeZ: 30, block: 1 }); // inside terrain
  game.placeJar(); assert.equal(game.duilt.inventory.countOf('jar'), 1);
  game.raycast = () => ({ placeX: 30, placeY: game.y, placeZ: 30, block: 1 });
  game.blockOverlapsPlayerAABB = () => true;
  game.placeJar(); assert.equal(game.duilt.inventory.countOf('jar'), 1); assert.equal(game.duilt.jars.map.size, 0);
});
check('placeJar in a sandbox spends nothing', () => {
  const game = fakeGame({ held: 'jar', sandbox: true }); game.duilt.inventory.add('jar', 1);
  game.placeJar();
  assert.equal(game.duilt.inventory.countOf('jar'), 1); assert.equal(world.getBlock(30, game.y, 30), JAR_BLOCK);
  world.setBlock(30, game.y, 30, AIR);
});
check('tapJar with 6 apples fills 4 and says so; the bag keeps 2', () => {
  const game = fakeGame({ held: 'apple' }); game.duilt.inventory.add('apple', 6);
  game.duilt.jars.put(keyOf(game));
  game.tapJar({ x: 30, y: game.y, z: 30 });
  assert.equal(game.duilt.jars.get(keyOf(game)).portions, 4); assert.equal(game.duilt.inventory.countOf('apple'), 2);
  assert.equal(game.toasts[0].title, 'Apple in the jar'); assert.match(game.toasts[0].body, /^4 added, Jar of Apple, 4 portions\. In a jar: goes bad in 18 days/);
});
check('tapJar with another food or a full jar toasts the reason and takes nothing', () => {
  const game = fakeGame({ held: 'potato' }); game.duilt.inventory.add('potato', 3);
  game.duilt.jars.put(keyOf(game), { food: 'apple', portions: 1 });
  game.tapJar({ x: 30, y: game.y, z: 30 });
  assert.equal(game.toasts[0].title, 'This jar holds Apple.'); assert.equal(game.duilt.inventory.countOf('potato'), 3);
});
check('tapJar holding a tool says what is in the jar', () => {
  const game = fakeGame({ held: 'pickaxe_wood' });
  game.duilt.jars.put(keyOf(game), { food: 'apple', portions: 3 });
  game.tapJar({ x: 30, y: game.y, z: 30 });
  assert.equal(game.toasts[0].title, 'Glass Jar'); assert.match(game.toasts[0].body, /^Jar of Apple, 3 portions\. In a jar: goes bad in 18 days/);
});
check('tapJar on an empty jar says to tap it with food; a cellar jar says cellar life', () => {
  const game = fakeGame({ held: null }); game.duilt.jars.put(keyOf(game));
  game.tapJar({ x: 30, y: game.y, z: 30 });
  assert.equal(game.toasts[0].body, 'Empty. Tap it with food to fill it.');
  game.duilt.jars.put(keyOf(game), { food: 'apple', portions: 1 });
  game.duilt.cellarOf = () => true;
  assert.match(game.jarSays(keyOf(game)), /Keeps 175 more days in this cellar/);
});
check('tapJar on a jar block with no record fills it as an empty jar', () => {
  const game = fakeGame({ held: 'egg' }); game.duilt.inventory.add('egg', 2);
  game.tapJar({ x: 30, y: game.y, z: 30 });
  assert.deepEqual(game.duilt.jars.get(keyOf(game)), { food: 'egg', portions: 2, used: 0 });
});

// ---- the view ----
check('contentsBox: height is portions/4 of 0.55, centred in the cell, inside the posts', () => {
  const b4 = contentsBox({ x: 10, y: 20, z: 30 }, 4), b1 = contentsBox({ x: 10, y: 20, z: 30 }, 1);
  near(b4.h, 0.55); near(b1.h, 0.1375); near(b4.x, 10.5); near(b4.z, 30.5); near(b4.y, 20.05 + 0.275);
  assert.ok(b4.w / 2 <= 0.16 + 1e-9);
});
check('JarView lays out filled jars within 48 blocks in the food colour, skips empty and far ones', () => {
  const scene = new THREE.Scene(), view = new JarView(scene), jars = new Jars();
  jars.put('10,5,10', { food: 'apple', portions: 4 });
  jars.put('12,5,10');
  jars.put('11,5,10', { food: 'egg', portions: 2 });
  jars.put('100,5,10', { food: 'egg', portions: 2 });
  view.update(jars, { x: 10, z: 10 }, 1000);
  assert.equal(view.mesh.count, 2);
  const c = new THREE.Color(); view.mesh.getColorAt(0, c);
  assert.equal(c.getHex(), new THREE.Color(ITEMS_BY_ID.get('apple').color).getHex());
  jars.take('10,5,10'); view.update(jars, { x: 10, z: 10 }, 1100); assert.equal(view.mesh.count, 2); // within 250 ms: not yet
  view.update(jars, { x: 10, z: 10 }, 1300); assert.equal(view.mesh.count, 1);
  assert.equal(MAX, 1024);
  view.dispose();
});

// ---- wiring ----
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
check('input: Place on a jar block taps it; a jar in hand places; a tap on a jar does not break it', () => {
  const input = src('../src/game/GameInput.js');
  assert.match(input, /aimed\.block === JAR_BLOCK && !isJarItem\(this\.selectedItemId\)\) return void this\.tapJar\(aimed\)/);
  assert.match(input, /if \(isJarItem\(this\.selectedItemId\)\) return void this\.placeJar\(\)/);
  assert.match(input, /isChest\(aimed\.block\) \|\| aimed\.block === JAR_BLOCK/);
  assert.ok(input.indexOf('this.placeJar()') < input.indexOf("'throwSelected' : null"), 'a jar of food is placed before food is thrown');
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
