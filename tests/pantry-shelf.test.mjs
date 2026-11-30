// FOOD-6: the Pantry Shelf (blocks 624 to 631): 2 blocks wide, 12 jars on 2 levels of 6, drawn in 3D.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BLOCKS, BLOCKS_BY_ID, AIR, turned, turns, pairPart, pairOther, isShelf, SHELF, SHELF_RIGHT, FACING_STEP } from '../src/config/blocks.js';
import { ITEMS_BY_ID, ITEM_FOR_BLOCK } from '../src/config/items.js';
import { RECIPES_BY_ID } from '../src/config/recipes.js';
import { lifeDays } from '../src/config/food.js';
import { PROP_SHAPES, turn } from '../src/world/propShapes.js';
import { Inventory } from '../src/items/Inventory.js';
import { Shelf, Shelves, SHELF_SLOTS } from '../src/duilt/Shelves.js';
import { JarView, shelfSpot, SHELF_GLASS, SHELF_FLOORS } from '../src/render/JarView.js';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { Game } from '../src/Game.js';
import * as GameBuild from '../src/game/GameBuild.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);
const K = '5,9,5';

// ---- blocks, item, recipe ----
check('blocks 624 to 631 are used once each: 4 left facings, 4 right facings', () => {
  for (let id = 624; id <= 631; id++) assert.equal(BLOCKS.filter((b) => b.id === id).length, 1, String(id));
  for (let f = 0; f < 4; f++) {
    const l = BLOCKS_BY_ID.get(624 + f), r = BLOCKS_BY_ID.get(628 + f);
    assert.equal(l.name, 'Pantry Shelf'); assert.equal(l.shape, 'shelf_left'); assert.equal(l.facing, f); assert.equal(l.quad, 624);
    assert.equal(r.shape, 'shelf_right'); assert.equal(r.facing, f); assert.equal(r.quad, 628); assert.equal(r.part, 'right'); assert.equal(r.stateOf, 624);
    assert.ok(!l.system && !r.system);
  }
  assert.equal(BLOCKS_BY_ID.get(624).facesYou, true);
  assert.equal(SHELF, 624); assert.equal(SHELF_RIGHT, 628);
});
check('the neighbours 620 to 623 and 632 keep their own blocks', () => {
  for (const id of [620, 621, 622, 623]) assert.ok(!isShelf(id));
  assert.ok(isShelf(624) && isShelf(631) && !isShelf(632));
  assert.equal(BLOCKS_BY_ID.get(623).name, 'Glass Jar');
});
check('the shelf item: Pantry Shelf, refined, stack 10, colour 0x9a7350, glyph rack, block 624', () => {
  const it = ITEMS_BY_ID.get('shelf');
  assert.equal(it.name, 'Pantry Shelf'); assert.equal(it.kind, 'refined'); assert.equal(it.stackTo, 10);
  assert.equal(it.color, 0x9a7350); assert.equal(it.glyph, 'rack'); assert.equal(it.block, 624);
});
check('breaking any facing of the left half gives the shelf; the right half gives nothing', () => {
  for (let f = 0; f < 4; f++) { assert.equal(ITEM_FOR_BLOCK.get(624 + f), 'shelf'); assert.equal(ITEM_FOR_BLOCK.get(628 + f), undefined); }
});
check('recipe: 8 planks at the workbench, Age 4', () => {
  const r = RECIPES_BY_ID.get('shelf');
  assert.equal(r.station, 'workbench'); assert.equal(r.age, 4); assert.deepEqual(r.inputs, { planks: 8 }); assert.deepEqual(r.output, { id: 'shelf', count: 1 });
});
check('turning: like the workbench the shelf faces you, 624 + facing, and the right half 628 + facing', () => {
  assert.ok(turns(624));
  for (let f = 0; f < 4; f++) { assert.equal(turned(624, f), 624 + f); assert.equal(turned(626, f), 624 + f); assert.equal(turned(628, f), 628 + f); }
});

// ---- two blocks wide ----
const RIGHT_OF = [[-1, 0], [0, -1], [1, 0], [0, 1]]; // to the right of someone facing the shelf front, per facing 0 to 3
check('the right half lies to the right as you look at the shelf, for all 4 facings, and back again', () => {
  for (let f = 0; f < 4; f++) {
    const left = pairPart(624 + f), right = pairPart(628 + f);
    assert.equal(left.pair.name, 'shelf'); assert.equal(left.second, false); assert.equal(right.second, true); assert.equal(left.facing, f);
    assert.deepEqual(pairOther(left, 10, 20), { x: 10 + RIGHT_OF[f][0], z: 20 + RIGHT_OF[f][1] });
    assert.deepEqual(pairOther(right, 10 + RIGHT_OF[f][0], 20 + RIGHT_OF[f][1]), { x: 10, z: 20 });
    // someone in front of the shelf looks against its facing: their right is this
    const [fx, fz] = FACING_STEP[f];
    assert.deepEqual([RIGHT_OF[f][0], RIGHT_OF[f][1]], [fz + 0, -fx + 0].map((v) => v || 0));
  }
});
check('the bed and the tent still pair the way they did', () => {
  const bed = pairPart(193); assert.deepEqual(pairOther(bed, 5, 5), { x: 5, z: 4 });
  const head = pairPart(197); assert.deepEqual(pairOther(head, 5, 4), { x: 5, z: 5 });
});
check('the shapes: both halves inside the cell, 0.45 deep against the back, posts on the outer edges', () => {
  for (const name of ['shelf_left', 'shelf_right']) {
    const s = PROP_SHAPES[name];
    assert.equal(s.length, 5);
    for (const b of s) assert.ok(b.minX >= 0 && b.maxX <= 1 && b.minY >= 0 && b.maxY <= 1 && b.minZ >= 0.55 - 1e-9 && b.maxZ <= 1);
    assert.equal(Math.min(...s.map((b) => b.minZ)), 0.55); // 0.45 deep, open front on -z
    assert.equal(Math.max(...s.map((b) => b.maxZ)), 1);
  }
  assert.ok(PROP_SHAPES.shelf_left.some((b) => b.maxX === 1 && b.minX === 0.94 && b.maxY === 1));
  assert.ok(PROP_SHAPES.shelf_right.some((b) => b.minX === 0 && b.maxX === 0.06 && b.maxY === 1));
  // boards at 3 heights run edge to edge so the halves join; the middle one at 0.5
  for (const name of ['shelf_left', 'shelf_right']) assert.equal(PROP_SHAPES[name].filter((b) => b.minX === 0 && b.maxX === 1 && b.maxY - b.minY < 0.1).length, 3);
  assert.ok(PROP_SHAPES.shelf_left.some((b) => b.minY === 0.5));
  assert.equal(turn(PROP_SHAPES.shelf_left, 2).length, 5);
});

// ---- the shelf's slots ----
const bagWith = (id, n, used = 0) => { const b = new Inventory(); b.add(id, n, { used }); return b; };
check('a shelf has 12 slots and takes only jars: 26 filled ones and the empty jar', () => {
  const s = new Shelf();
  assert.equal(s.size, SHELF_SLOTS); assert.equal(SHELF_SLOTS, 12);
  for (const id of ['apple', 'stone', 'rotten_food', 'planks', 'shelf']) assert.equal(s.add(id, 3), 3, id);
  assert.equal(s.slots.filter(Boolean).length, 0);
  assert.equal(s.add('jar_apple', 3), 0); assert.equal(s.add('jar', 1), 0);
});
check('jars go to the first free spot, bottom level first: slots 0 to 5 then 6 to 11', () => {
  const s = new Shelf();
  for (let i = 0; i < 12; i++) assert.equal(s.add('jar', 1), 0);
  assert.equal(s.slots.every((x) => x?.id === 'jar' && x.count === 1), true);
  assert.equal(s.add('jar', 1), 1); assert.equal(s.add('jar_apple', 2), 2);
  const t = new Shelf(); t.add('jar_egg', 2); t.add('jar', 1); t.add('jar_egg', 2);
  assert.deepEqual(t.slots.slice(0, 3).map((x) => x.id), ['jar_egg', 'jar', 'jar_egg']); // one jar a slot, never merged
});
check('12 jars is the limit: 5 empty jars from a stack of 20 leave 8 free; a stack of 20 fills 12 and 8 stay', () => {
  const s = new Shelf(), bag = bagWith('jar', 20);
  assert.equal(bag.moveTo(s, 0), 12);
  assert.equal(bag.countOf('jar'), 8); assert.equal(s.slots.filter(Boolean).length, 12);
  assert.equal(bag.moveTo(s, 0), 0);
});
check('roomFor counts free spots', () => {
  const s = new Shelf(); s.add('jar', 10);
  assert.equal(s.roomFor('jar', 5), 2); assert.equal(s.roomFor('jar_apple', 4), 4); assert.equal(s.roomFor('apple', 1), 0);
  s.add('jar', 2); assert.equal(s.roomFor('jar_apple', 4), 0);
});
check('a filled jar moves whole and keeps how far gone it is, onto the shelf and off it', () => {
  const s = new Shelf(), bag = bagWith('jar_apple', 3, 0.4);
  assert.equal(bag.moveTo(s, 0), 3);
  assert.deepEqual(s.slots[0], { id: 'jar_apple', count: 3, wear: 0, used: 0.4 });
  assert.equal(bag.countOf('jar_apple'), 0);
  assert.equal(s.moveTo(bag, 0), 3);
  assert.equal(s.slots[0], null); near(bag.slots[0].used, 0.4); assert.equal(bag.slots[0].count, 3);
});
check('sort packs the jars from the bottom in order of name; split does nothing', () => {
  const s = new Shelf(); s.add('jar_potato', 1); s.slots[5] = { id: 'jar', count: 1, wear: 0 }; s.slots[9] = { id: 'jar_apple', count: 2, wear: 0 };
  assert.equal(s.split(0), false);
  assert.equal(s.sortSlots(), true);
  assert.deepEqual(s.slots.filter(Boolean).map((x) => x.id), ['jar', 'jar_apple', 'jar_potato']);
  assert.deepEqual(s.slots.slice(0, 3).map((x) => x?.id), ['jar', 'jar_apple', 'jar_potato']);
  assert.equal(s.sortSlots(), false);
});

// ---- keeping ----
check('jars on a shelf age at jar life loose: a jar of apples spends 0.5 in 9 days (life 18)', () => {
  const s = new Shelf(); s.add('jar_apple', 4);
  assert.deepEqual(s.age(9, 'loose'), []);
  near(s.slots[0].used, 0.5);
});
check('jars on a cellar shelf take the cellar life: apple 175 days, so 9 days spend 9/175', () => {
  const s = new Shelf(); s.add('jar_apple', 4);
  s.age(9, 'cellar'); near(s.slots[0].used, 9 / 175);
  assert.equal(lifeDays('jar_apple', 'cellar'), 175);
});
check('a jar that goes bad stays on the shelf as an empty jar with its rotten portions', () => {
  const s = new Shelf(); s.add('jar_raw_meat', 3, { used: 0.95 });
  assert.deepEqual(s.age(2), [{ id: 'jar_raw_meat', count: 3 }]);
  assert.deepEqual(s.slots[0], { id: 'jar', count: 1, wear: 0, rotten: 3 });
  assert.deepEqual(s.age(500), []); // no more ageing
  assert.deepEqual(s.items(), [{ id: 'jar', count: 1, used: 0 }, { id: 'rotten_food', count: 3, used: 0 }]);
});
check('taking a rotten jar off gives the glass and the Rotten Food together, or nothing when the bag cannot hold both', () => {
  const s = new Shelf(); s.add('jar_raw_meat', 3, { used: 0.95 }); s.age(2);
  const full = new Inventory({ slots: 1 }); full.add('stone', 1);
  assert.equal(s.moveTo(full, 0), 0); assert.equal(s.slots[0].rotten, 3);
  const bag = new Inventory();
  assert.equal(s.moveTo(bag, 0), 1);
  assert.equal(bag.countOf('jar'), 1); assert.equal(bag.countOf('rotten_food'), 3); assert.equal(s.slots[0], null);
});
check('save and load keep jars, portions, used and rotten; junk in a save is dropped', () => {
  const s = new Shelf(); s.add('jar_apple', 3, { used: 0.123456 }); s.add('jar', 1); s.add('jar_raw_meat', 2, { used: 0.99 }); s.age(1);
  const json = JSON.parse(JSON.stringify(s.toJSON()));
  const t = new Shelf(); t.loadJSON(json);
  assert.equal(t.slots[0].id, 'jar_apple'); assert.equal(t.slots[0].count, 3); near(t.slots[0].used, Math.round((0.123456 + 1 / 18) * 1e4) / 1e4, 1e-9); // 4 decimals, after the 1 day it aged
  assert.deepEqual(t.slots[1], { id: 'jar', count: 1, wear: 0 });
  assert.deepEqual(t.slots[2], { id: 'jar', count: 1, wear: 0, rotten: 2 });
  assert.equal(t.slots.length, 12);
  const u = new Shelf(); u.loadJSON({ slots: [{ id: 'stone', count: 5 }, { id: 'jar_apple', count: 2 }, null, { id: 'nonsense', count: 1 }] });
  assert.deepEqual(u.slots.map((x) => x?.id ?? null).slice(0, 4), [null, 'jar_apple', null, null]);
  u.loadJSON(undefined); assert.equal(u.slots[1].id, 'jar_apple');
});

// ---- the registry ----
check('Shelves: ensure makes one per key, take removes it, prune forgets what is gone, save and load keep facing', () => {
  const sh = new Shelves();
  const a = sh.ensure(K, 2); a.add('jar_egg', 2);
  assert.equal(sh.ensure(K, 3), a); assert.equal(a.facing, 3);
  sh.ensure('1,1,1', 1);
  const json = JSON.parse(JSON.stringify(sh.toJSON()));
  const t = new Shelves(); t.loadJSON(json);
  assert.equal(t.get(K).facing, 3); assert.equal(t.get(K).slots[0].id, 'jar_egg'); assert.equal(t.get('1,1,1').facing, 1);
  t.prune((k) => k === K); assert.deepEqual([...t.map.keys()], [K]);
  assert.equal(t.take(K).slots[0].id, 'jar_egg'); assert.equal(t.take(K), null);
  t.loadJSON('junk'); assert.equal(t.map.size, 0);
  assert.deepEqual(sh.age(0), []);
});

// ---- the game ----
const { world } = generateDuiltWorld({ sizeX: 128, sizeZ: 128, height: 64, seed: 4 });
const newGame = () => new DuiltGame({ world, scene: new THREE.Scene(), bus: null });
const at = (x, y, z) => ({ x, y, z });

check('breaking the left half gives the shelf and every jar: 12 jars, bag first', () => {
  const g = newGame(); g.inventory = new Inventory();
  const shelf = g.shelves.ensure('30,60,30', 0);
  for (let i = 0; i < 11; i++) shelf.add(`jar_${['apple', 'egg', 'potato'][i % 3]}`, 2, { used: 0.1 });
  shelf.add('jar', 1);
  const gained = g.onBlocksBroken([{ ...at(30, 60, 30), prev: 624, next: AIR }, { ...at(29, 60, 30), prev: 628, next: AIR }]);
  assert.equal(gained.shelf, 1);
  assert.equal(g.inventory.slots.filter((s) => s && s.id.startsWith('jar_')).length, 11);
  assert.equal(gained.jar_apple, 8); assert.equal(gained.jar_egg, 8); assert.equal(gained.jar_potato, 6); assert.equal(gained.jar, 1);
  assert.equal(g.inventory.countOf('shelf'), 1);
  assert.equal(g.shelves.get('30,60,30'), null);
});
check('breaking the right half first or alone still drops nothing twice', () => {
  const g = newGame(); g.inventory = new Inventory(); g.shelves.ensure('30,60,30', 0).add('jar', 3);
  const gained = g.onBlocksBroken([{ ...at(29, 60, 30), prev: 628, next: AIR }, { ...at(30, 60, 30), prev: 624, next: AIR }]);
  assert.deepEqual(gained, { shelf: 1, jar: 3 });
});
check('a broken shelf with rotten jars gives the jar and the Rotten Food', () => {
  const g = newGame(); g.inventory = new Inventory(); const sh = g.shelves.ensure('30,60,30', 1);
  sh.add('jar_raw_meat', 4, { used: 0.99 }); sh.age(1);
  assert.deepEqual(g.onBlocksBroken([{ ...at(30, 60, 30), prev: 625, next: AIR }]), { shelf: 1, jar: 1, rotten_food: 4 });
});
check('a full bag sends the jars to a storehouse; with none, bagfull is emitted for what did not fit', () => {
  const events = [];
  const g = newGame(); g.bus = { emit: (n, p) => events.push([n, p]) };
  g.inventory = new Inventory({ slots: 1 }); g.inventory.add('stone', 5);
  const store = new Inventory({ slots: 3 });
  g.structures.stores = () => [{ structure: {}, store }];
  g.shelves.ensure('30,60,30', 0).add('jar_apple', 2, { used: 0.3 });
  g.onBlocksBroken([{ ...at(30, 60, 30), prev: 624, next: AIR }]);
  assert.equal(store.countOf('jar_apple'), 2); near(store.slots[0].used, 0.3);
  assert.equal(events.find((e) => e[0] === 'duilt:bagfull' && e[1].itemId === 'jar_apple'), undefined);
  assert.deepEqual(events.find((e) => e[0] === 'duilt:bagfull')?.[1], { itemId: 'shelf', lost: 1 });
  g.structures.stores = () => [];
  g.shelves.ensure('31,60,30', 0).add('jar_egg', 2);
  g.onBlocksBroken([{ ...at(31, 60, 30), prev: 624, next: AIR }]);
  assert.deepEqual(events.filter((e) => e[1].itemId === 'jar_egg').map((e) => e[1]), [{ itemId: 'jar_egg', lost: 2 }]);
});
check('a sandbox gives nothing back but still forgets the shelf', () => {
  const g = newGame(); g.sandbox = true; g.shelves.ensure('30,60,30', 0).add('jar', 2);
  assert.deepEqual(g.onBlocksBroken([{ ...at(30, 60, 30), prev: 624, next: AIR }]), {});
  assert.equal(g.shelves.get('30,60,30'), null);
});
check('the spoil pass ages jars on a shelf at jar life: 9 days is 0.5', () => {
  const g = newGame(); g.inventory = new Inventory(); g.shelves.ensure(K, 0).add('jar_apple', 4);
  g.days = 9; g.foodDay = 0; g.spoilFood();
  near(g.shelves.get(K).slots[0].used, 0.5);
});
check('the spoil pass says a shelf jar went bad, and leaves the glass with its rotten portions', () => {
  const events = [];
  const g = newGame(); g.inventory = new Inventory(); g.bus = { emit: (n, p) => events.push([n, p]) };
  g.shelves.ensure(K, 0).add('jar_raw_meat', 4, { used: 0.95 });
  g.days = 2; g.foodDay = 0; g.spoilFood();
  assert.equal(g.shelves.get(K).slots[0].rotten, 4);
  const toast = events.find((e) => e[0] === 'toast' && e[1].title === 'Went bad');
  assert.ok(toast && toast[1].body.includes('shelf'), JSON.stringify(toast));
});
check('a sandbox never spoils a shelf', () => {
  const g = newGame(); g.sandbox = true; g.shelves.ensure(K, 0).add('jar_apple', 4);
  g.days = 50; g.foodDay = 0; g.spoilFood();
  assert.equal(g.shelves.get(K).slots[0].used, undefined);
});
check('a shelf in a real closed cellar gives its jars the cellar life: 100 to 200 days', () => {
  const g = newGame(); g.inventory = new Inventory();
  const ox = 60, oy = 20, oz = 60, saved = [];
  const put = (x, y, z, id) => { saved.push([x, y, z, world.getBlock(x, y, z)]); world.setBlock(x, y, z, id); };
  for (let x = ox - 1; x <= ox + 4; x++) for (let y = oy - 1; y <= oy + 3; y++) for (let z = oz - 1; z <= oz + 3; z++) {
    const inside = x >= ox && x <= ox + 3 && y >= oy && y <= oy + 1 && z >= oz && z <= oz + 2;
    put(x, y, z, inside ? AIR : y === oy + 3 ? 2 : 3);
  }
  const key = `${ox + 1},${oy},${oz + 1}`;
  put(ox + 1, oy, oz + 1, 624); put(ox, oy, oz + 1, 628); // the left half, and the right half to its right (facing 0)
  g.shelves.ensure(key, 0).add('jar_apple', 4);
  assert.equal(g.cellarOf(key), true);
  g.days = 17.5; g.foodDay = 0; g.spoilFood();
  near(g.shelves.get(key).slots[0].used, 17.5 / 175);
  assert.equal(g.storePlace({ shelf: at(ox + 1, oy, oz + 1) }), 'cellar');
  assert.equal(g.storePlace({ shelf: at(1, 1, 1) }), 'loose');
  for (const [x, y, z, id] of saved.reverse()) world.setBlock(x, y, z, id);
});
check('the store screen sees a shelf: summary, container, place', () => {
  const g = newGame(); g.shelves.ensure(K, 0).add('jar_apple', 4);
  const target = { shelf: at(5, 9, 5) };
  const sum = g.storeSummary(target);
  assert.equal(sum.shelf, true); assert.equal(sum.size, 12); assert.equal(sum.used, 1); assert.equal(sum.free, 11); assert.equal(sum.tier.name, 'Pantry Shelf');
  assert.equal(g.containerFor(target), g.shelves.get(K));
  assert.equal(g.storeSummary({ shelf: at(9, 9, 9) }), null); assert.equal(g.containerFor({ shelf: at(9, 9, 9) }), null);
  assert.equal(g.storePlace(target), 'loose');
});
check('DuiltGame saves shelves and loads them back; a save without shelves loads none', () => {
  const g = newGame(); g.shelves.ensure(K, 3).add('jar_egg', 2, { used: 0.3 });
  const data = JSON.parse(JSON.stringify(g.toJSON()));
  assert.equal(data.shelves.length, 1); assert.equal(data.shelves[0].key, K); assert.equal(data.shelves[0].facing, 3);
  const h = newGame(); h.loadJSON(data);
  assert.equal(h.shelves.get(K).facing, 3); assert.equal(h.shelves.get(K).slots[0].id, 'jar_egg'); near(h.shelves.get(K).slots[0].used, 0.3);
  const old = { ...data }; delete old.shelves;
  const k = newGame(); k.shelves.ensure('9,9,9', 0); k.loadJSON(old);
  assert.equal(k.shelves.map.size, 0);
});
check('shelfStands: the left half there (and its facing follows), anything else not, a bad key not', () => {
  const g = newGame(); world.setBlock(30, 60, 30, 626);
  g.shelves.ensure('30,60,30', 0);
  assert.equal(g.shelfStands('30,60,30'), true); assert.equal(g.shelves.get('30,60,30').facing, 2);
  world.setBlock(30, 60, 30, 628); assert.equal(g.shelfStands('30,60,30'), false);
  world.setBlock(30, 60, 30, AIR); assert.equal(g.shelfStands('30,60,30'), false); assert.equal(g.shelfStands('x,y,z'), false);
});

// ---- the player's side ----
function fakeGame({ held, sandbox = false } = {}) {
  const d = newGame(); d.inventory = new Inventory(); d.sandbox = sandbox;
  const toasts = [], opened = [];
  const game = Object.create(Game.prototype);
  Object.assign(game, { duilt: d, world, selectedItemId: held, toasts, opened, ui: { toast: (t) => toasts.push(t), openStore: (t) => opened.push(t) } });
  return game;
}
check('tap a shelf with an empty jar: it goes on the first spot, one jar leaves the bag', () => {
  const game = fakeGame({ held: 'jar' }); game.duilt.inventory.add('jar', 3);
  game.tapShelf({ x: 30, y: 60, z: 30, block: 624 });
  assert.equal(game.duilt.shelves.get('30,60,30').slots[0].id, 'jar');
  assert.equal(game.duilt.inventory.countOf('jar'), 2); assert.equal(game.opened.length, 0);
  assert.match(game.toasts[0].title, /on the shelf/); assert.equal(game.toasts[0].body, '1 of 12 spots used');
});
check('tap with a filled jar: the whole slot goes, portions and used kept; the next jar takes the next spot', () => {
  const game = fakeGame({ held: 'jar_apple' }); game.duilt.inventory.add('jar_apple', 3, { used: 0.4 }); game.duilt.inventory.add('jar_apple', 2);
  game.tapShelf({ x: 30, y: 60, z: 30, block: 625 });
  game.tapShelf({ x: 30, y: 60, z: 30, block: 625 });
  const s = game.duilt.shelves.get('30,60,30');
  assert.deepEqual([s.slots[0].count, s.slots[1].count], [3, 2]); near(s.slots[0].used, 0.4);
  assert.equal(s.facing, 1); assert.equal(game.duilt.inventory.countOf('jar_apple'), 0);
});
check('tap the right half: it is the same shelf, kept under the left half', () => {
  const game = fakeGame({ held: 'jar' }); game.duilt.inventory.add('jar', 2);
  game.tapShelf({ x: 29, y: 60, z: 30, block: 628 }); // facing 0: the left half is one cell to +x
  assert.ok(game.duilt.shelves.get('30,60,30')); assert.equal(game.duilt.shelves.get('29,60,30'), null);
  assert.deepEqual(game.shelfCell({ x: 10, y: 60, z: 9, block: 629 }), { x: 10, y: 60, z: 10 }); // facing 1: right of left is -z
});
check('tap with anything else opens the shelf on the store screen', () => {
  for (const held of ['apple', 'stone', null, 'shelf']) {
    const game = fakeGame({ held });
    game.tapShelf({ x: 30, y: 60, z: 30, block: 624 });
    assert.deepEqual(game.opened, [{ shelf: { x: 30, y: 60, z: 30 } }], String(held));
  }
});
check('a full shelf says so and keeps the jar in the bag', () => {
  const game = fakeGame({ held: 'jar' }); game.duilt.inventory.add('jar', 1);
  game.duilt.shelves.ensure('30,60,30', 0).add('jar', 12);
  game.tapShelf({ x: 30, y: 60, z: 30, block: 624 });
  assert.equal(game.toasts[0].title, 'The shelf is full'); assert.equal(game.duilt.inventory.countOf('jar'), 1);
});
check('in a sandbox a tap shelves a jar without using one up', () => {
  const game = fakeGame({ held: 'jar', sandbox: true }); game.duilt.inventory.add('jar', 1);
  game.tapShelf({ x: 30, y: 60, z: 30, block: 624 });
  assert.equal(game.duilt.shelves.get('30,60,30').slots[0].id, 'jar'); assert.equal(game.duilt.inventory.countOf('jar'), 1);
});
check('breaking either half takes the other: withBedHalves pairs the shelf', () => {
  world.setBlock(30, 60, 30, 624); world.setBlock(29, 60, 30, 628);
  const ctx = { world };
  const a = GameBuild.withBedHalves.call(ctx, [{ x: 29, y: 60, z: 30, prev: 628, next: AIR }]);
  assert.deepEqual(a.map((c) => [c.x, c.prev]).sort(), [[29, 628], [30, 624]]);
  const b = GameBuild.withBedHalves.call(ctx, [{ x: 30, y: 60, z: 30, prev: 624, next: AIR }]);
  assert.deepEqual(b.map((c) => [c.x, c.prev]).sort(), [[29, 628], [30, 624]]);
  world.setBlock(30, 60, 30, AIR); world.setBlock(29, 60, 30, AIR);
});
check('putting a shelf down: the pair rule puts the right half to the right, the shelf record is made', () => {
  const part = pairPart(turned(624, 2));
  const second = pairOther(part, 30, 30);
  assert.deepEqual(second, { x: 31, z: 30 }); // facing 2 (you look north): right of the shelf is +x
  assert.equal(part.pair.second + part.facing, 630);
});

// ---- the 3D picture ----
check('shelfSpot: 6 jars a level, left to right, a third of a block apart, inside the two cells', () => {
  for (let f = 0; f < 4; f++) {
    const [fx, fz] = FACING_STEP[f], rx = fz, rz = -fx;
    const spots = Array.from({ length: 12 }, (_, i) => shelfSpot('10,5,10', f, i));
    for (let level = 0; level < 2; level++) {
      const row = spots.slice(level * 6, level * 6 + 6);
      row.forEach((p, j) => {
        near(p.y, 5 + SHELF_FLOORS[level]);
        const along = (p.x - 10.5) * rx + (p.z - 10.5) * rz; // measured to the right
        near(along, -0.5 + (j + 0.5) / 3);
        const depth = (p.x - 10.5) * fx + (p.z - 10.5) * fz; // along the front: negative is the back
        near(depth, -0.275);
      });
      for (let j = 1; j < 6; j++) near(((row[j].x - row[j - 1].x) * rx + (row[j].z - row[j - 1].z) * rz), 1 / 3);
    }
    // all 6 on the left half's cell and the one to its right: lateral from -0.5 to 1.5
    for (const p of spots) { const a = (p.x - 10.5) * rx + (p.z - 10.5) * rz; assert.ok(a > -0.5 && a < 1.5); }
  }
  assert.ok(SHELF_GLASS.w < 1 / 3);
  assert.ok(SHELF_FLOORS[0] + SHELF_GLASS.h < 0.5 && SHELF_FLOORS[1] + SHELF_GLASS.h < 0.94);
});
check('JarView draws a glass box for every jar on a shelf and the food in the filled ones, rotten in its own colour', () => {
  const view = new JarView(new THREE.Scene());
  const sh = new Shelves();
  const s = sh.ensure('10,5,10', 0);
  s.add('jar', 1); s.add('jar_apple', 4); s.add('jar_egg', 2); s.add('jar_raw_meat', 3, { used: 0.99 }); s.age(1);
  view.update(null, { x: 10, z: 10 }, 1000, sh);
  assert.equal(view.glass.count, 4);
  assert.equal(view.mesh.count, 3); // apple, egg and the rotten meat; the empty jar has glass only
  const c = new THREE.Color();
  view.mesh.getColorAt(0, c); assert.equal(c.getHex(), ITEMS_BY_ID.get('apple').color);
  view.mesh.getColorAt(2, c); assert.equal(c.getHex(), ITEMS_BY_ID.get('rotten_food').color);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  view.mesh.getMatrixAt(0, m); m.decompose(p, q, sc);
  near(sc.y, 0.28); // 4 portions fill the jar
  view.mesh.getMatrixAt(1, m); m.decompose(p, q, sc);
  near(sc.y, 0.14); // 2 portions: half
});
check('a full shelf is 12 glass boxes; shelves far from the player and an empty registry draw nothing', () => {
  const view = new JarView(new THREE.Scene());
  const sh = new Shelves(); sh.ensure('10,5,10', 3).add('jar', 12);
  view.update(null, { x: 10, z: 10 }, 1000, sh); assert.equal(view.glass.count, 12); assert.equal(view.mesh.count, 0);
  view.update(null, { x: 500, z: 500 }, 2000, sh); assert.equal(view.glass.count, 0);
  view.update(null, { x: 10, z: 10 }, 3000, new Shelves()); assert.equal(view.glass.count, 0);
  view.update(null, { x: 10, z: 10 }, 4000); assert.equal(view.glass.count, 0);
  view.dispose();
});

if (failures) { console.log(`\n${failures} failed`); process.exit(1); }
console.log('\nall passed');
