// BENCH-1: a Carpenter's Table reopened on a piece picked but never sawn shows the
// list of pieces again (Bed and Painting included), not that piece. A sawn piece resumes.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CounterView } from '../src/render/CounterView.js';
import { Counters } from '../src/duilt/Counter.js';
import { Inventory } from '../src/items/Inventory.js';
import { EventBus } from '../src/core/EventBus.js';

let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.stack.split('\n').slice(0, 3).join('\n  ')); } };
const at = { x: 10, y: 5, z: 20 }, key = '10,5,20';
function setup() {
  const bag = new Inventory(); bag.add('planks', 8); bag.add('carpentry_saw', 1);
  const counters = new Counters({ bag: () => bag });
  const view = new CounterView({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, 0.05, 500), counters, bus: new EventBus() });
  return { counters, view };
}

check('reopening on an unsawn pick drops it, so the list shows', () => {
  const { counters, view } = setup();
  counters.choose(key, 'table_oak');
  view.start(key, at);
  assert.ok(!counters.work(key), 'no piece on the table');
  assert.equal(view.group, null, 'nothing drawn');
});

check('reopening on a sawn piece keeps it', () => {
  const { counters, view } = setup();
  view.start(key, at);
  view.pick('table_oak');
  assert.equal(view.saw().ok, true);
  view.update(1.2);
  view.end();
  view.start(key, at);
  assert.equal(counters.work(key)?.item, 'table_oak');
  assert.ok(counters.work(key).cut > 0);
});

if (failures) { console.log(`${failures} failed`); process.exit(1); }
