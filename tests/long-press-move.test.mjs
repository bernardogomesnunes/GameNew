// BAG-2: press and hold a slot to pick it up, tap another to move, merge or swap.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Inventory } from '../src/items/Inventory.js';
import { Shelf } from '../src/duilt/Shelves.js';
import { DuiltUI } from '../src/ui/DuiltUI.js';
import { stackLimit } from '../src/config/items.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };

// Inventory.exchange: the cross-container move behind a holder drop.
check('exchange: an empty slot takes the stack, wear and freshness kept', () => {
  const bag = new Inventory({ slots: 6 }), chest = new Inventory({ slots: 6 });
  bag.add('apple', 4, { used: 0.3 });
  const i = bag.slots.findIndex((s) => s?.id === 'apple');
  assert.ok(bag.exchange(chest, i, 5));
  assert.equal(bag.slots[i], null);
  assert.equal(chest.slots[5].count, 4);
  assert.equal(chest.slots[5].used, 0.3);
});
check('exchange: the same item merges up to the stack limit, the rest stays', () => {
  const bag = new Inventory({ slots: 6 }), chest = new Inventory({ slots: 6 });
  const limit = stackLimit('stone');
  bag.add('stone', 10); chest.add('stone', limit - 4);
  assert.ok(bag.exchange(chest, bag.slots.findIndex((s) => s?.id === 'stone'), 0));
  assert.equal(chest.slots[0].count, limit);
  assert.equal(bag.countOf('stone'), 6);
});
check('exchange: a full stack swaps instead of merging', () => {
  const bag = new Inventory({ slots: 6 }), chest = new Inventory({ slots: 6 });
  const limit = stackLimit('stone');
  bag.add('stone', 3); chest.add('stone', limit);
  assert.ok(bag.exchange(chest, bag.slots.findIndex((s) => s?.id === 'stone'), 0));
  assert.equal(chest.slots[0].count, 3);
  assert.equal(bag.countOf('stone'), limit);
});
check('exchange: different items swap and nothing is lost', () => {
  const bag = new Inventory({ slots: 6 }), chest = new Inventory({ slots: 6 });
  bag.add('stone', 5); chest.add('dirt', 7);
  assert.ok(bag.exchange(chest, bag.slots.findIndex((s) => s?.id === 'stone'), 0));
  assert.equal(chest.countOf('stone'), 5); assert.equal(chest.countOf('dirt'), 0);
  assert.equal(bag.countOf('dirt'), 7); assert.equal(bag.countOf('stone'), 0);
});
check('exchange: a hand-over from an empty slot or to a bad slot does nothing', () => {
  const bag = new Inventory({ slots: 6 }), chest = new Inventory({ slots: 6 });
  assert.equal(bag.exchange(chest, 0, 0), false);
  bag.add('stone', 1);
  assert.equal(bag.exchange(chest, bag.slots.findIndex((s) => s?.id === 'stone'), 99), false);
});

// DuiltUI.dropCarry, driven with a fake UI around real inventories.
function rig({ store = null, storeRef = {} } = {}) {
  const inv = new Inventory({ slots: 12 });
  const toasts = [];
  const ui = {
    carry: null, store: store ? { id: 1, ...storeRef } : null, toasts,
    duilt: { inventory: inv, containerFor: () => store, chestAt: () => null },
    bus: { emit: (_t, p) => toasts.push(p.title) },
    panels: { isOpen: () => false },
    carryHint: { hidden: true }, el: { querySelectorAll: () => [] },
    putInStore(i) { return DuiltUI.prototype.putInStore.call(this, i); },
    takeFromStore(i) { return DuiltUI.prototype.takeFromStore.call(this, i); },
    afterTake: () => false, renderStore() {}, renderBag() {}, renderStores() {},
  };
  for (const m of ['carrySlot', 'cancelCarry', 'markCarry', 'dropCarry']) ui[m] = DuiltUI.prototype[m];
  return { ui, inv, toasts };
}

check('bag to bag: move to an empty slot, merge, swap', () => {
  const { ui, inv } = rig();
  inv.add('stone', 5); inv.add('dirt', 4);
  const s = inv.slots.findIndex((x) => x?.id === 'stone'), d = inv.slots.findIndex((x) => x?.id === 'dirt');
  ui.carry = { kind: 'bag', i: s }; ui.dropCarry({ kind: 'bag', i: 9 });
  assert.equal(inv.slots[9].id, 'stone'); assert.equal(inv.slots[s], null); assert.equal(ui.carry, null);
  ui.carry = { kind: 'bag', i: 9 }; ui.dropCarry({ kind: 'bag', i: d });
  assert.equal(inv.slots[9].id, 'dirt'); assert.equal(inv.slots[d].id, 'stone');
  inv.slots[8] = { id: 'dirt', count: 2, wear: 0 };
  ui.carry = { kind: 'bag', i: 9 }; ui.dropCarry({ kind: 'bag', i: 8 });
  assert.equal(inv.slots[8].count, 6); assert.equal(inv.slots[9], null);
});
check('same slot or an emptied slot cancels, nothing moves', () => {
  const { ui, inv } = rig();
  inv.add('stone', 5);
  const s = inv.slots.findIndex((x) => x?.id === 'stone');
  ui.carry = { kind: 'bag', i: s }; ui.dropCarry({ kind: 'bag', i: s });
  assert.equal(ui.carry, null); assert.equal(inv.slots[s].count, 5);
  ui.carry = { kind: 'bag', i: 7 }; ui.markCarry();
  assert.equal(ui.carry, null);
});
check('bag to chest slot and back: empty, merge, swap', () => {
  const chest = new Inventory({ slots: 8 });
  const { ui, inv } = rig({ store: chest });
  inv.add('stone', 5); chest.add('dirt', 3);
  const s = inv.slots.findIndex((x) => x?.id === 'stone');
  ui.carry = { kind: 'bag', i: s }; ui.dropCarry({ kind: 'store', i: 6 });
  assert.equal(chest.slots[6].count, 5); assert.equal(inv.countOf('stone'), 0);
  ui.carry = { kind: 'store', i: 6 }; ui.dropCarry({ kind: 'bag', i: 10 });
  assert.equal(inv.slots[10].id, 'stone'); assert.equal(chest.slots[6], null);
  ui.carry = { kind: 'bag', i: 10 }; ui.dropCarry({ kind: 'store', i: 0 }); // swap with dirt
  assert.equal(chest.slots[0].id, 'stone'); assert.equal(inv.slots[10].id, 'dirt');
});
check('a shelf takes only jars and keeps the stack lifted when it refuses', () => {
  const shelf = new Shelf({});
  const { ui, inv, toasts } = rig({ store: shelf });
  inv.add('stone', 5);
  const s = inv.slots.findIndex((x) => x?.id === 'stone');
  ui.carry = { kind: 'bag', i: s }; ui.dropCarry({ kind: 'store', i: 0 });
  assert.equal(shelf.countOf('stone'), 0); assert.equal(inv.countOf('stone'), 5);
  assert.deepEqual(ui.carry, { kind: 'bag', i: s });
  assert.ok(toasts.some((t) => /jars/i.test(t)));
  inv.add('jar', 1);
  const j = inv.slots.findIndex((x) => x?.id === 'jar');
  ui.carry = { kind: 'bag', i: j }; ui.dropCarry({ kind: 'store', i: 3 });
  assert.equal(shelf.countOf('jar'), 1); assert.equal(inv.countOf('jar'), 0);
});

// Wiring that cannot run without a browser is read off the source.
const src = readFileSync(new URL('../src/ui/DuiltUI.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');
check('hold time, hint, vibration and click swallow are wired', () => {
  assert.match(src, /const LIFT_MS = 450/);
  assert.match(src, /Tap a slot to move it here\./);
  assert.match(src, /navigator\.vibrate\?\.\(25\)/);
  assert.match(src, /this\.pressPicked[\s\S]{0,120}stopImmediatePropagation/);
});
check('slots stop iOS callout and text selection', () => {
  const rule = css.match(/^\.bag-slot \{[^}]*\}/m)[0];
  assert.match(rule, /-webkit-touch-callout: none/);
  assert.match(rule, /user-select: none/);
  assert.match(rule, /touch-action: manipulation/);
});

if (failures) { console.log(failures + ' failed'); process.exit(1); }
