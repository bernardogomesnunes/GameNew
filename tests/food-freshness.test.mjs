// FOOD-2: freshness on screen (docs/design/food-keeping.md, section 8). Bar, tooltip line, first-time tip.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { freshTone, lifeLeft, daysLeft, freshnessText, freshnessBar } from '../src/ui/freshness.js';
import { FOOD_TIP, AMBER_LEFT, RED_LEFT } from '../src/config/food.js';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };

const apple = (used) => ({ id: 'apple', count: 3, wear: 0, ...(used ? { used } : {}) });

// ---- the bar ----
check('bar tone: green above half, amber at or below half, red at or below a fifth', () => {
  assert.equal(AMBER_LEFT, 0.5); assert.equal(RED_LEFT, 0.2);
  assert.equal(freshTone(apple()), 'ok');
  assert.equal(freshTone(apple(0.49)), 'ok');
  assert.equal(freshTone(apple(0.5)), 'low');
  assert.equal(freshTone(apple(0.79)), 'low');
  assert.equal(freshTone(apple(0.8)), 'out');
  assert.equal(freshTone(apple(0.99)), 'out');
});
check('bar width is the share of life left', () => {
  assert.equal(lifeLeft(apple()), 1);
  assert.match(freshnessBar(apple()), /class="wear food ok"><i style="width:100%"/);
  assert.match(freshnessBar(apple(0.25)), /width:75%/);
  assert.match(freshnessBar(apple(0.6)), /wear food low.*width:40%/);
  assert.match(freshnessBar(apple(0.9)), /wear food out.*width:10%/);
});
check('no bar on tools, blocks or Rotten Food', () => {
  assert.equal(freshnessBar({ id: 'stone', count: 5 }), '');
  assert.equal(freshnessBar({ id: 'rotten_food', count: 2 }), '');
  assert.equal(freshnessBar(null), '');
  assert.equal(freshnessText({ id: 'stone', count: 5 }), null);
  assert.equal(freshnessText({ id: 'rotten_food', count: 2 }), null);
});

// ---- the line ----
check('days: whole days when 1 or more are left, with a play-time hint', () => {
  assert.equal(freshnessText(apple()), 'Goes bad in 6 days (about 90 min)');
  assert.equal(freshnessText(apple(0.5)), 'Goes bad in 3 days (about 45 min)');
  assert.equal(freshnessText(apple(0.8)), 'Goes bad in 1 day (about 18 min)');
  assert.equal(freshnessText({ id: 'raw_meat', count: 1, used: 0.5 }), 'Goes bad in 1 day (about 23 min)');
});
check('hours: game hours under a day (37.5 s each)', () => {
  assert.equal(freshnessText(apple(0.9)), 'Goes bad in 15 hours (about 9 min)');
  assert.equal(freshnessText({ id: 'raw_meat', count: 1, used: 0.99 }), 'Goes bad in 1 hour (about 1 min)');
});
check('jar and cellar wording, from the same share', () => {
  const half = apple(0.5);
  assert.equal(daysLeft(half), 3); assert.equal(daysLeft(half, 'jar'), 9); assert.equal(daysLeft(half, 'cellar'), 87.5);
  assert.equal(freshnessText(half, 'jar'), 'In a jar: goes bad in 9 days (about 135 min)');
  assert.equal(freshnessText(half, 'cellar'), 'Keeps 87 more days in this cellar (about 1313 min)');
});

// ---- the slot and its tooltip, as the UI draws them ----
const { DuiltUI } = await import('../src/ui/DuiltUI.js');
const proto = DuiltUI.prototype;
const ui = (spoils) => ({ spoils, itemBits: proto.itemBits });
check('slotHtml draws the bar under a food slot and the line in the tooltip', () => {
  const html = proto.slotHtml.call(ui(true), apple(0.6), 0);
  assert.match(html, /<span class="wear food low"><i style="width:40%"/);
  assert.match(html, /Goes bad in 2 days/);
});
check('slotHtml keeps the tool wear bar and adds no freshness to tools', () => {
  const html = proto.slotHtml.call(ui(true), { id: 'stone_pickaxe', count: 1, wear: 5 }, 0);
  assert.doesNotMatch(html, /wear food/);
  assert.doesNotMatch(html, /Goes bad/);
});
check('a sandbox shows no bar and no line', () => {
  const html = proto.slotHtml.call(ui(false), apple(0.6), 0);
  assert.doesNotMatch(html, /wear food/);
  assert.doesNotMatch(html, /Goes bad/);
});

// ---- the first-time tip ----
const { world } = generateDuiltWorld({ sizeX: 128, sizeZ: 128, height: 64, seed: 4 });
const toasts = [];
const bus = { emit: (n, p) => { if (n === 'toast') toasts.push(p); }, on() {}, off() {} };
const newGame = () => new DuiltGame({ world, scene: new THREE.Scene(), bus });
const tips = () => toasts.filter((t) => t.title === 'Food goes bad');

check('the tip names jars (3 times) and cellars (a year)', () => {
  assert.match(FOOD_TIP, /Glass jars keep it 3 times longer/); assert.match(FOOD_TIP, /cellar keeps it for a year/);
});
check('no tip while food is fresher than half', () => {
  toasts.length = 0;
  const g = newGame(); g.inventory.add('potato', 2);
  g.days += 1; g.spoilFood();
  assert.equal(tips().length, 0);
});
check('the tip shows once, when food first passes half its life', () => {
  toasts.length = 0;
  const g = newGame(); g.inventory.add('apple', 2); // life 6 days
  g.days += 3.5; g.spoilFood();
  assert.equal(tips().length, 1); assert.equal(tips()[0].body, FOOD_TIP); assert.equal(g.foodTipTold, true);
  g.days += 1; g.spoilFood();
  assert.equal(tips().length, 1);
});
check('the tip counts food in a storehouse, not only the bag', () => {
  toasts.length = 0;
  const g = newGame();
  const store = { id: 9001, type: 'storehouse', valid: true, tier: 0, store: g.inventory.constructor ? new g.inventory.constructor({ slots: 4 }) : null };
  g.structures.structures.push(store);
  store.store.add('raw_meat', 2);
  g.days += 2; g.spoilFood();
  assert.equal(tips().length, 1);
});
check('the told flag survives a save, and an old save is untold', () => {
  const g = newGame(); g.inventory.add('apple', 2); g.days += 4; g.spoilFood();
  const saved = JSON.parse(JSON.stringify(g.toJSON()));
  assert.equal(saved.foodTipTold, true);
  const h = newGame(); h.loadJSON(saved); assert.equal(h.foodTipTold, true);
  delete saved.foodTipTold;
  const k = newGame(); k.loadJSON(saved); assert.equal(k.foodTipTold, false);
});
check('a sandbox never tips', () => {
  toasts.length = 0;
  const g = new DuiltGame({ world, scene: new THREE.Scene(), bus, sandbox: true });
  g.inventory.add('apple', 2); g.days += 5; g.spoilFood();
  assert.equal(tips().length, 0);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
