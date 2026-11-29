// FOOD-7: cellar detection (docs/design/food-keeping.md, section 7).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { inCellar, isHard, isGround } from '../src/duilt/Cellar.js';
import { doorBlock, CHEST, STONE_BRICK, WATER, AIR } from '../src/config/blocks.js';
import { lifeDays, cellarDays, CELLAR_WATCH } from '../src/config/food.js';
import { freshnessText } from '../src/ui/freshness.js';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };

const STONE = 3, DIRT = 2, SAND = 6, GRAVEL = 23, GLASS = 10, PLANKS = 7, GRASS = 1, SLAB = 27, LEAVES = 5, COBBLE = 8;
const DOOR = doorBlock({});

/**
 * A sparse test world. The room's inside is (0..w-1, 0..h-1, 0..d-1); a shell of
 * `wall` closes it, and a layer of `ground` lies on the ceiling.
 */
function room({ w = 3, h = 2, d = 3, wall = STONE, ground = DIRT } = {}) {
  const blocks = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  for (let x = -1; x <= w; x++) for (let y = -1; y <= h; y++) for (let z = -1; z <= d; z++) {
    const inside = x >= 0 && x < w && y >= 0 && y < h && z >= 0 && z < d;
    if (!inside) blocks.set(key(x, y, z), wall);
  }
  if (ground != null) for (let x = -1; x <= w; x++) for (let z = -1; z <= d; z++) blocks.set(key(x, h + 1, z), ground);
  return { blocks, get: (x, y, z) => blocks.get(key(x, y, z)) ?? AIR, set: (x, y, z, id) => blocks.set(key(x, y, z), id) };
}
const cellar = (r, at = [0, 0, 0]) => inCellar(r.get, ...at);

// ---- what is a wall ----
check('rock, wood and glass are hard; dirt, sand, gravel, leaves and fluids are not', () => {
  for (const id of [STONE, COBBLE, STONE_BRICK, PLANKS, GLASS, 15, 16]) assert.equal(isHard(id), true, `block ${id}`);
  for (const id of [DIRT, GRASS, SAND, GRAVEL, LEAVES, WATER, AIR, SLAB]) assert.equal(isHard(id), false, `block ${id}`);
});
check('doors count, shut or open', () => {
  assert.equal(isHard(DOOR), true);
  assert.equal(isHard(doorBlock({ open: true })), true);
  assert.equal(isHard(doorBlock({ top: true })), true);
});
check('ground is dirt, grass, sand, clay and natural rock, not bricks or planks', () => {
  for (const id of [DIRT, GRASS, SAND, 24, STONE, COBBLE, GRAVEL]) assert.equal(isGround(id), true, `block ${id}`);
  for (const id of [PLANKS, STONE_BRICK, GLASS, AIR, LEAVES]) assert.equal(isGround(id), false, `block ${id}`);
});

// ---- rooms ----
check('a closed stone room under dirt is a cellar', () => {
  assert.equal(cellar(room()), true);
});
check('wood and glass rooms count', () => {
  assert.equal(cellar(room({ wall: PLANKS })), true);
  assert.equal(cellar(room({ wall: GLASS })), true);
});
check('dirt, sand and gravel walls do not count', () => {
  assert.equal(cellar(room({ wall: DIRT })), false);
  assert.equal(cellar(room({ wall: SAND })), false);
  assert.equal(cellar(room({ wall: GRAVEL })), false);
});
check('one soft block in a hard wall breaks the room', () => {
  const r = room(); r.set(-1, 0, 1, DIRT);
  assert.equal(cellar(r), false);
});
check('a hole in the wall or floor leaks', () => {
  const wall = room(); wall.set(3, 1, 1, AIR);
  assert.equal(cellar(wall), false);
  const floor = room(); floor.set(1, -1, 1, AIR);
  assert.equal(cellar(floor), false);
});
check('a door in the wall, shut or open, keeps it closed', () => {
  const r = room(); r.set(3, 0, 1, DOOR); r.set(3, 1, 1, doorBlock({ top: true }));
  assert.equal(cellar(r), true);
  r.set(3, 0, 1, doorBlock({ open: true })); r.set(3, 1, 1, doorBlock({ open: true, top: true }));
  assert.equal(cellar(r), true);
});
check('furniture and slabs inside do not break the room', () => {
  const r = room(); r.set(1, 0, 1, CHEST); r.set(2, 0, 2, SLAB);
  assert.equal(cellar(r, [1, 0, 1]), true);
});
check('a fluid touching the room fails it', () => {
  const r = room(); r.set(3, 0, 1, WATER);
  assert.equal(cellar(r), false);
  const inside = room(); inside.set(0, 0, 0, WATER);
  assert.equal(cellar(inside, [1, 0, 1]), false);
});
check('a chest block that is itself a wall is not inside anything', () => {
  assert.equal(cellar(room(), [-1, 0, 0]), false);
});

// ---- ground on top ----
check('ground on top: grass, sand, dirt and rock pass', () => {
  for (const g of [GRASS, DIRT, SAND, STONE]) assert.equal(cellar(room({ ground: g })), true, `ground ${g}`);
});
check('open sky over the ceiling is not a cellar', () => {
  assert.equal(cellar(room({ ground: null })), false);
});
check('a wooden box on the surface or under an upper floor is not a cellar', () => {
  assert.equal(cellar(room({ wall: PLANKS, ground: PLANKS })), false);
  assert.equal(cellar(room({ ground: STONE_BRICK })), false);
});
check('one uncovered ceiling column fails the room', () => {
  const r = room(); r.set(1, 3, 1, AIR);
  assert.equal(cellar(r), false);
});
check('a stair shaft with a ceiling over only part of the room: every ceiling block needs ground', () => {
  const r = room({ w: 4 });
  r.set(3, 3, 1, LEAVES);
  assert.equal(cellar(r), false);
});
check('a room under a house floor with a roof is not a cellar, a room under a hill is', () => {
  const hill = room(); hill.set(1, 4, 1, AIR); // ground is only the first layer over the ceiling
  assert.equal(cellar(hill), true);
  const house = room({ ground: PLANKS });
  assert.equal(cellar(house), false);
});

// ---- size ----
check('1 cell is too small, 2 cells is enough', () => {
  assert.equal(cellar(room({ w: 1, h: 1, d: 1 })), false);
  assert.equal(cellar(room({ w: 2, h: 1, d: 1 })), true);
});
check('16 across and 8 high pass; 17 across and 9 high fail', () => {
  assert.equal(cellar(room({ w: 16, h: 2, d: 2 })), true);
  assert.equal(cellar(room({ w: 17, h: 1, d: 1 })), false);
  assert.equal(cellar(room({ w: 1, h: 1, d: 17 })), false);
  assert.equal(cellar(room({ w: 2, h: 8, d: 2 })), true);
  assert.equal(cellar(room({ w: 2, h: 9, d: 2 })), false);
});
check('512 cells pass, 513 fail', () => {
  assert.equal(cellar(room({ w: 16, h: 8, d: 4 })), true); // 512
  const r = room({ w: 16, h: 8, d: 4 });
  // Open one wall block so the fill grows into a 513th cell: a nook past the wall.
  r.set(16, 0, 0, AIR); r.set(17, 0, 0, STONE); r.set(16, -1, 0, STONE); r.set(16, 1, 0, STONE); r.set(16, 0, -1, STONE); r.set(16, 0, 1, STONE);
  assert.equal(cellar(r), false);
});
check('the fill reads at most 513 cells and under 3,500 blocks', () => {
  let reads = 0;
  const r = room({ w: 16, h: 8, d: 5 });
  inCellar((x, y, z) => { reads++; return r.get(x, y, z); }, 0, 0, 0);
  assert.ok(reads < 3500, `reads ${reads}`);
});
check('an unloaded column gives null, not false', () => {
  const r = room();
  assert.equal(inCellar(r.get, 0, 0, 0, (x) => x < 2), null);
});

// ---- the game: life, cache, tooltip ----
const { world } = generateDuiltWorld({ sizeX: 128, sizeZ: 128, height: 64, seed: 4 });
const bus = { emit() {}, on() {}, off() {} };
const newGame = () => new DuiltGame({ world, scene: new THREE.Scene(), bus });
const BASE = [40, 20, 40];
/** Clears a block of the world and stamps a room into it; returns the chest's key. */
function stamp(ox, oy, oz, opts = {}) {
  const r = room(opts);
  for (let x = -2; x < 22; x++) for (let y = -2; y < 12; y++) for (let z = -2; z < 22; z++) world.setBlock(ox + x, oy + y, oz + z, AIR);
  for (const [k, id] of r.blocks) { const [x, y, z] = k.split(',').map(Number); world.setBlock(ox + x, oy + y, oz + z, id); }
  world.setBlock(ox, oy, oz, CHEST);
  return `${ox},${oy},${oz}`;
}
const wake = (g) => { g.days += 1 / 24; g.spoilFood(); };

check('a chest in a cellar is placed "cellar", a chest in the open is "loose"', () => {
  const g = newGame();
  const inKey = stamp(...BASE);
  const outKey = stamp(40, 20, 80, { ground: null });
  g.chestAt(...inKey.split(',').map(Number)); g.chestAt(...outKey.split(',').map(Number));
  const places = Object.fromEntries(g.foodPlaces().filter((p) => p.label === 'chest').map((p, i) => [i, p.place]));
  assert.deepEqual(Object.values(places).sort(), ['cellar', 'loose']);
  assert.equal(g.cellarOf(inKey), true); assert.equal(g.cellarOf(outKey), false);
});
check('life in a cellar is 100 to 200 days: Raw Meat 100, Apple 175, Potato 200', () => {
  assert.equal(lifeDays('raw_meat', 'cellar'), 100);
  assert.equal(lifeDays('apple', 'cellar'), 175);
  assert.equal(lifeDays('potato', 'cellar'), 200);
  assert.equal(cellarDays(3), 100); assert.equal(cellarDays(7), 200);
});
check('apples in a cellar chest survive 100 days; loose in a chest outside they rot in 6', () => {
  const g = newGame();
  const inKey = stamp(...BASE), outKey = stamp(40, 20, 80, { ground: null });
  const inChest = g.chestAt(...inKey.split(',').map(Number)).inventory;
  const outChest = g.chestAt(...outKey.split(',').map(Number)).inventory;
  inChest.add('apple', 5); outChest.add('apple', 5);
  g.foodDay = g.days;
  g.days += 6.5; g.spoilFood();
  assert.equal(outChest.slots[0].id, 'rotten_food');
  assert.equal(inChest.slots[0].id, 'apple');
  assert.ok(Math.abs(inChest.slots[0].used - 6.5 / 175) < 1e-6, `used ${inChest.slots[0].used}`);
  g.days += 93.5; g.spoilFood(); // day 100
  assert.equal(inChest.slots[0].id, 'apple');
  g.days += 75.5; g.spoilFood(); // day 175.5
  assert.equal(inChest.slots[0].id, 'rotten_food');
});
check('raw meat in a cellar rots at day 100, potatoes at day 200', () => {
  const g = newGame();
  const chest = g.chestAt(...stamp(...BASE).split(',').map(Number)).inventory;
  chest.add('raw_meat', 2); chest.add('potato', 2);
  g.foodDay = g.days;
  g.days += 99; g.spoilFood();
  assert.equal(chest.slots[0].id, 'raw_meat'); assert.equal(chest.slots[1].id, 'potato');
  g.days += 2; g.spoilFood();
  assert.equal(chest.slots[0].id, 'rotten_food'); assert.equal(chest.slots[1].id, 'potato');
  g.days += 98; g.spoilFood(); // day 199
  assert.equal(chest.slots[1].id, 'potato');
  g.days += 2; g.spoilFood();
  assert.equal(chest.slots[1].id, 'rotten_food');
});
check('lifeDays: a jar in a cellar gets the cellar life, no 3x on top', () => {
  assert.equal(lifeDays('jar_apple', 'cellar'), 175);
  assert.equal(lifeDays('jar_raw_meat', 'cellar'), 100);
  assert.equal(lifeDays('jar_potato', 'cellar'), 200);
  assert.equal(lifeDays('jar_apple'), 18); // loose, the jar's 3x
});
check('a jar in a cellar chest lasts 175 days (Apple); in a chest outside, 18', () => {
  const g = newGame();
  const inKey = stamp(...BASE), outKey = stamp(40, 20, 80, { ground: null });
  const inChest = g.chestAt(...inKey.split(',').map(Number)).inventory;
  const outChest = g.chestAt(...outKey.split(',').map(Number)).inventory;
  inChest.add('jar_apple', 4); outChest.add('jar_apple', 4);
  g.foodDay = g.days;
  g.days += 19; g.spoilFood();
  assert.equal(outChest.slots[0].id, 'jar');
  assert.equal(inChest.slots[0].id, 'jar_apple');
  g.days += 150; g.spoilFood(); // day 169
  assert.equal(inChest.slots[0].id, 'jar_apple');
  g.days += 7; g.spoilFood(); // day 176
  assert.equal(inChest.slots[0].id, 'jar');
});
check('a storehouse never counts as a cellar, even inside one', () => {
  const g = newGame();
  stamp(...BASE);
  const store = { id: 9001, type: 'storehouse', valid: true, tier: 0, store: new g.inventory.constructor({ slots: 4 }) };
  g.structures.structures.push(store);
  const place = g.foodPlaces().find((p) => p.inventory === store.store).place;
  assert.equal(place, 'loose');
});
check('cache: a second ask does not flood fill again', () => {
  const g = newGame();
  const key = stamp(...BASE);
  g.cellarOf(key);
  const real = world.getBlock; let reads = 0;
  world.getBlock = (...a) => { reads++; return real.apply(world, a); };
  try { assert.equal(g.cellarOf(key), true); } finally { world.getBlock = real; }
  assert.equal(reads, 0);
});
check('cache: a block change within 16 blocks drops the answer, one far away keeps it', () => {
  const g = newGame();
  const key = stamp(...BASE);
  assert.equal(g.cellarOf(key), true);
  g.noteBlocksChanged([{ x: 40 + CELLAR_WATCH + 3, y: 20, z: 40, prev: AIR, next: STONE }]);
  assert.equal(g.cellarCache.has(key), true);
  world.setBlock(41, 20, 40 - 1, AIR); // break a wall block
  g.noteBlocksChanged([{ x: 41, y: 20, z: 39, prev: STONE, next: AIR }]);
  assert.equal(g.cellarCache.has(key), false);
  assert.equal(g.cellarOf(key), false);
});
check('cache: rechecked once per game day, even with no change notice', () => {
  const g = newGame();
  const key = stamp(...BASE);
  assert.equal(g.cellarOf(key), true);
  world.setBlock(41, 20, 39, AIR);
  assert.equal(g.cellarOf(key), true);
  g.days += 1.01;
  assert.equal(g.cellarOf(key), false);
});
check('a holder in an unloaded chunk keeps its answer', () => {
  const g = newGame();
  const key = stamp(...BASE);
  assert.equal(g.cellarOf(key), true);
  const real = world.getChunk;
  world.getChunk = () => undefined;
  g.cellarCache.clear(); g.cellarCache.set(key, { in: true, day: -1 });
  try { assert.equal(g.cellarOf(key), true); } finally { world.getChunk = real; }
});
check('breaking the roof ground turns food back to loose life', () => {
  const g = newGame();
  const key = stamp(...BASE);
  const chest = g.chestAt(...key.split(',').map(Number)).inventory;
  chest.add('apple', 1);
  g.foodDay = g.days;
  world.setBlock(40, 23, 40, AIR); // the ground block over the chest column
  g.noteBlocksChanged([{ x: 40, y: 23, z: 40, prev: DIRT, next: AIR }]);
  g.days += 7; g.spoilFood();
  assert.equal(chest.slots[0].id, 'rotten_food');
});
check('the chest key is dropped from the cache when the chest goes', () => {
  const g = newGame();
  const key = stamp(...BASE);
  g.chestAt(...key.split(',').map(Number));
  g.cellarOf(key);
  g.removeChest(...key.split(',').map(Number));
  assert.equal(g.cellarCache.has(key), false);
});
check('applyChanges tells the game about changes', () => {
  assert.match(readFileSync(new URL('../src/game/GameBuild.js', import.meta.url), 'utf8'), /this\.duilt\?\.noteBlocksChanged\?\.\(changes\)/);
});
check('a sandbox never spoils, cellar or not', () => {
  const g = new DuiltGame({ world, scene: new THREE.Scene(), bus, sandbox: true });
  const chest = g.chestAt(...stamp(...BASE).split(',').map(Number)).inventory;
  chest.add('apple', 1); g.days += 400; g.spoilFood();
  assert.equal(chest.slots[0].id, 'apple');
});

// ---- the screen ----
const { DuiltUI } = await import('../src/ui/DuiltUI.js');
const proto = DuiltUI.prototype;
const ui = { spoils: true, itemBits: proto.itemBits };
check('the tooltip says how long it keeps in this cellar; loose it says goes bad', () => {
  const apple = { id: 'apple', count: 3, wear: 0 };
  assert.match(proto.slotHtml.call(ui, apple, 0, { place: 'cellar' }), /Keeps 175 more days in this cellar/);
  assert.match(proto.slotHtml.call(ui, apple, 0), /Goes bad in 6 days/);
  assert.equal(freshnessText({ id: 'apple', count: 1, used: 0.2 }, 'cellar').startsWith('Keeps 140 more days in this cellar'), true);
});
check('storePlace is cellar for a chest in one, loose for everything else', () => {
  const g = newGame();
  const key = stamp(...BASE);
  const [x, y, z] = key.split(',').map(Number);
  assert.equal(g.storePlace({ chest: { x, y, z } }), 'cellar');
  assert.equal(g.storePlace({ id: 5 }), 'loose');
  assert.equal(g.storePlace(null), 'loose');
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
