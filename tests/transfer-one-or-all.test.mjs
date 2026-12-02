// BAG-1: in the bag-and-holder panels a tap moves 1 item, a double tap moves the rest of the stack.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Inventory } from '../src/items/Inventory.js';
import { Granary } from '../src/items/Granary.js';
import { Shelf } from '../src/duilt/Shelves.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { DuiltUI } from '../src/ui/DuiltUI.js';
import { FARM_ITEMS } from '../src/config/crops.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const bagAt = (inv, id) => inv.slots.findIndex((s) => s?.id === id);

// The tap logic, driven through the real DuiltUI.oneOrAll with a fake button.
function button() {
  const h = {};
  return { addEventListener: (t, f) => { h[t] = f; }, click: (at, shiftKey = false) => h.click({ timeStamp: at, shiftKey }) };
}
const tapper = () => {
  const ui = { lastTap: null };
  return (key, move) => { const b = button(); DuiltUI.prototype.oneOrAll.call(ui, b, key, move); return b; };
};

check('a single tap moves 1', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  bag.add('stone', 20);
  const i = bagAt(bag, 'stone');
  tapper()('k', (max) => bag.moveTo(chest, i, max)).click(1000);
  assert.equal(chest.countOf('stone'), 1); assert.equal(bag.countOf('stone'), 19);
});
check('two taps within 300 ms move the whole stack, the first item once', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  bag.add('stone', 20);
  const i = bagAt(bag, 'stone');
  const b = tapper()('k', (max) => bag.moveTo(chest, i, max));
  b.click(1000); b.click(1200);
  assert.equal(chest.countOf('stone'), 20); assert.equal(bag.countOf('stone'), 0);
});
check('two taps 301 ms apart move 2 items', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  bag.add('stone', 20);
  const i = bagAt(bag, 'stone');
  const b = tapper()('k', (max) => bag.moveTo(chest, i, max));
  b.click(1000); b.click(1301);
  assert.equal(chest.countOf('stone'), 2);
});
check('taps on two different slots do not pair up', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  bag.add('stone', 5); bag.add('dirt', 5);
  const mk = tapper();
  const a = mk('bag:0:stone', (m) => bag.moveTo(chest, bagAt(bag, 'stone'), m));
  const c = mk('bag:1:dirt', (m) => bag.moveTo(chest, bagAt(bag, 'dirt'), m));
  a.click(1000); c.click(1100);
  assert.equal(chest.countOf('stone'), 1); assert.equal(chest.countOf('dirt'), 1);
});
check('a third tap after a double tap starts over with 1', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  bag.add('stone', 20);
  const b = tapper()('k', (max) => bag.moveTo(chest, bagAt(bag, 'stone'), max));
  b.click(1000); b.click(1100); b.click(1200);
  assert.equal(bag.countOf('stone'), 0);
  assert.equal(chest.countOf('stone'), 20);
});
check('shift-click moves the whole stack at once', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  bag.add('stone', 20);
  tapper()('k', (max) => bag.moveTo(chest, bagAt(bag, 'stone'), max)).click(1000, true);
  assert.equal(chest.countOf('stone'), 20);
});
check('holder to bag works the same way', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  chest.add('stone', 9);
  const b = tapper()('s', (max) => chest.moveTo(bag, 0, max));
  b.click(1000); assert.equal(bag.countOf('stone'), 1);
  b.click(1100); assert.equal(bag.countOf('stone'), 9); assert.equal(chest.countOf('stone'), 0);
});

check('a freshness split keeps the used share on the 1 and on the rest', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  bag.add('apple', 6, { used: 0.4 });
  const i = bagAt(bag, 'apple');
  assert.equal(bag.moveTo(chest, i, 1), 1);
  assert.equal(chest.slots.find(Boolean).used, 0.4);
  assert.equal(bag.slots[i].used, 0.4); assert.equal(bag.slots[i].count, 5);
});
check('wear stays with a tool that moves', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 8 });
  bag.add('axe', 1, { wear: 7 });
  const i = bagAt(bag, 'axe');
  assert.equal(bag.moveTo(chest, i, 1), 1);
  assert.equal(chest.slots.find(Boolean).wear, 7); assert.equal(bag.slots[i], null);
});
check('a jar moves whole with its contents on a single tap', () => {
  const bag = new Inventory({ slots: 8 }), shelf = new Shelf();
  bag.add('jar_apple', 3, { used: 0.2 });
  const i = bagAt(bag, 'jar_apple');
  assert.equal(bag.moveTo(shelf, i, 1), 3);
  assert.equal(shelf.slots.find(Boolean).count, 3); assert.equal(shelf.slots.find(Boolean).used, 0.2);
});
check('a shelf refuses anything but jars', () => {
  const bag = new Inventory({ slots: 8 }), shelf = new Shelf();
  bag.add('stone', 5);
  assert.equal(bag.moveTo(shelf, bagAt(bag, 'stone'), 1), 0);
  assert.equal(bag.countOf('stone'), 5); assert.equal(shelf.slots.filter(Boolean).length, 0);
});
check('a granary refuses a stone and takes 1 of its crop', () => {
  const bag = new Inventory({ slots: 8 }), granary = new Granary({ accepts: (id) => FARM_ITEMS.has(id) });
  const crop = [...FARM_ITEMS][0];
  bag.add('stone', 5); bag.add(crop, 5);
  assert.equal(bag.moveTo(granary, bagAt(bag, 'stone'), 1), 0);
  assert.equal(bag.moveTo(granary, bagAt(bag, crop), 1), 1);
  assert.equal(granary.countOf(crop), 1); assert.equal(bag.countOf(crop), 4);
});
check('a full destination refuses and loses nothing', () => {
  const bag = new Inventory({ slots: 8 }), chest = new Inventory({ slots: 1 });
  chest.add('dirt', 1);
  bag.add('stone', 5);
  assert.equal(bag.moveTo(chest, bagAt(bag, 'stone'), 1), 0);
  assert.equal(bag.countOf('stone'), 5); assert.equal(chest.countOf('stone'), 0);
});

check('the storage controller puts away 1, then the rest, onto the shelf that keeps it', () => {
  const bag = new Inventory({ slots: 10 }), empty = new Inventory({ slots: 4 }), keeps = new Inventory({ slots: 4 });
  keeps.add('stone', 5); bag.add('stone', 20);
  const g = { inventory: bag, structures: { stores: () => [{ store: empty }, { store: keeps }] } };
  const put = (i, max) => DuiltGame.prototype.putInStores.call(g, i, max);
  const i = bagAt(bag, 'stone');
  assert.equal(put(i, 1), 1); assert.equal(keeps.countOf('stone'), 6);
  assert.equal(put(i, Infinity), 19);
  assert.equal(keeps.countOf('stone') + empty.countOf('stone'), 25); assert.equal(bag.countOf('stone'), 0);
});
check('the controller takes 1 out, then up to a stack', () => {
  const bag = new Inventory({ slots: 10 }), store = new Inventory({ slots: 4 });
  store.add('stone', 30);
  const g = { inventory: bag, structures: { structures: [{ store }] } };
  const take = (max) => DuiltGame.prototype.takeFromStores.call(g, 'stone', max);
  assert.equal(take(1), 1); assert.equal(bag.countOf('stone'), 1);
  assert.ok(take() >= 29); assert.equal(store.countOf('stone'), 0);
});

check('the panel text and the handlers are wired', () => {
  const src = readFileSync(new URL('../src/ui/DuiltUI.js', import.meta.url), 'utf8');
  assert.ok(src.includes('Tap to move one. Double tap to move them all.'));
  assert.ok(!src.includes('Tap anything to move it between'));
  assert.ok(src.includes('putInStore(i, max = Infinity)') && src.includes('takeFromStore(i, max = Infinity)'));
  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.bag-slot \{\s*touch-action: manipulation/);
});

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
