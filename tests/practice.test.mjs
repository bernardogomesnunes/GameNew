import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_MARKS, BACK_UP, COMPANY, COMPANY_SIZE, PRACTICE_AGE, PRACTICE_IN, PRACTICE_LASTS, LEFT_STANDING, MARKS } from '../src/config/practice.js';
import { AGES } from '../src/config/ages.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { WANDERERS } from '../src/config/wanderers.js';
import { Practice, practiceAdvice } from '../src/duilt/Practice.js';
import { practiceBlow, practiceReaches, mendPractice, tickPractice, callPractice } from '../src/game/GamePractice.js';
import { siegeBreak, soldierHit, personKilled } from '../src/game/GameWar.js';

/** AGE-9: the practice: when it may be sounded, what the Company marks, and that nothing they do lasts. */
const run = (practice, { left = 0, ...did } = {}) => { practice.call(); practice.tick(PRACTICE_IN); practice.sent(); Object.assign(practice, did); return practice.finish(left); };

test('the company is seven, drops nothing, and every prize is a real item in a small number', () => {
  assert.equal(COMPANY_SIZE, 7);
  for (const [kind] of COMPANY) { assert.ok(WANDERERS[kind].hp); assert.equal(WANDERERS[kind].drops, undefined); }
  for (const m of MARKS) for (const [id, n] of Object.entries(m.prize)) { assert.ok(ITEMS_BY_ID.has(id), id); assert.ok(n <= 15); }
  assert.ok(ITEMS_BY_ID.get(ALL_MARKS).block);
});

test('it is a goal of Age 9, done by coming through one, and never asked for in Battle', () => {
  const goal = AGES.find((a) => a.age === PRACTICE_AGE).goals.find((g) => g.id === 'practice');
  assert.equal(goal.test({ practice: { runs: 0 } }), false);
  assert.equal(goal.test({ practice: { runs: 1 } }), true);
  assert.equal(goal.test({ practice: { runs: 0 }, battle: {} }), true);
});

test('it waits for Age 9, for the one before to end, and for the real war', () => {
  const d = new Practice(), at = { age: 9, war: { stage: 'peace' } };
  assert.ok(d.refusal({ ...at, age: 8 }));
  assert.ok(d.refusal({ ...at, sandbox: true }));
  assert.ok(d.refusal({ ...at, battle: true }));
  assert.ok(d.refusal({ age: 10, war: { stage: 'fighting' } }));
  assert.equal(d.refusal({ age: 10, war: { stage: 'waiting' } }), null);
  assert.equal(d.refusal(at), null);
  assert.ok(d.call()); assert.ok(d.refusal(at)); assert.equal(d.call(), false);
});

test('a count down, then they set out, then supper', () => {
  const d = new Practice(); d.call();
  assert.equal(d.tick(PRACTICE_IN - 1), null); assert.equal(d.tick(1), 'send');
  d.sent(); assert.equal(d.tick(PRACTICE_LASTS - 1), null); assert.equal(d.tick(1), 'late');
});

test('each mark is paid once, and all three may come from different raids', () => {
  const d = new Practice();
  d.call(); d.sent(); d.breaks([{ x: 1, y: 2, z: 3, prev: 5 }], 'Gatehouse');
  let r = d.finish(0);
  assert.deepEqual(r.marks, { walls: false, stores: true, stood: true }); assert.deepEqual(r.fresh, ['stores', 'stood']); assert.equal(r.all, false);
  assert.match(practiceAdvice(r)[0], /Gatehouse/);
  r = run(d, { robbed: ['Storehouse'], left: 2 });
  assert.deepEqual(r.fresh, ['walls']); assert.equal(r.all, true); assert.equal(practiceAdvice(r).length, 2);
  r = run(d); assert.deepEqual(r.fresh, []); assert.equal(r.all, false); assert.deepEqual(practiceAdvice(r), []);
  assert.equal(d.runs, 3);
});

test('marks, the last report and what is broken come back with the save; a practice in the middle does not', () => {
  const d = new Practice(); run(d, { down: true }); d.call(); d.sent(); d.breaks([{ x: 1, y: 2, z: 3, prev: 5 }]);
  const e = new Practice(); e.loadJSON(JSON.parse(JSON.stringify(d.toJSON())));
  assert.equal(e.on, false); assert.deepEqual([...e.marks], [...d.marks]); assert.deepEqual(e.last, d.last); assert.deepEqual(e.broke, [[1, 2, 3, 5]]);
  const bad = new Practice(); bad.loadJSON({ runs: 'x', marks: ['no'], last: 3, broke: [[1], 'a', [1, 2, 3, 4]] });
  assert.deepEqual([bad.runs, bad.marks.size, bad.last, bad.broke.length], [0, 0, null, 1]);
  new Practice().loadJSON(undefined);
});

const cells = new Map(), key = (x, y, z) => `${x},${y},${z}`;
const stand = () => {
  const practice = new Practice(), said = [], health = { value: 20, heal(n) { this.value = Math.min(20, this.value + n); } };
  const g = {
    said, ui: { toast: (t) => said.push(t.title) }, player: { position: { x: 90.5, y: 10, z: 90.5 }, yaw: 0 }, remeshDirty() {}, growEditing() {}, climbEditing() {},
    world: { getBlock: (x, y, z) => cells.get(key(x, y, z)) ?? 0, setBlock: (x, y, z, id) => cells.set(key(x, y, z), id), isIndestructible: () => false },
    duilt: { practice, health, hardness: { blows: 1 }, hurt(n) { health.value -= n; return n; }, structures: { at: () => null, list: () => [], revalidateAround() {} }, settlers: { people: [], revalidate() {} }, territory: { onBlocksChanged() {} }, defenders: { hurt: () => assert.fail('a soldier was hurt') } },
  };
  return g;
};

test('what the ram breaks is put back, but never on top of you', () => {
  const g = stand(); cells.clear(); cells.set(key(1, 10, 1), 8); cells.set(key(90, 10, 90), 8);
  assert.equal(siegeBreak.call(g, [{ x: 1, y: 10, z: 1 }, { x: 90, y: 10, z: 90 }], { practice: true }), 2);
  assert.equal(cells.get(key(1, 10, 1)), 0); assert.equal(g.duilt.practice.broke.length, 2);
  assert.equal(mendPractice.call(g), 1); assert.equal(cells.get(key(1, 10, 1)), 8); assert.equal(cells.get(key(90, 10, 90)), 0);
  g.player.position.x = 50; g.mendPractice = mendPractice; g.wanderers = {};
  tickPractice.call(g, 0.1, true); assert.equal(cells.get(key(90, 10, 90)), 8); assert.equal(g.duilt.practice.broke.length, 0);
});

test('a real ram is not noted for mending', () => {
  const g = stand(); g.water = null; cells.clear(); cells.set(key(1, 10, 1), 8);
  siegeBreak.call(g, [{ x: 1, y: 10, z: 1 }]); assert.equal(g.duilt.practice.broke.length, 0);
});

test('wooden swords sting and never kill, nor hurt soldiers, nor rob', () => {
  const g = stand();
  for (let i = 0; i < 60; i++) { practiceBlow.call(g, 3); assert.ok(g.duilt.health.value >= LEFT_STANDING); }
  assert.ok(g.duilt.practice.down); assert.equal(g.said.filter((t) => t === 'You are down').length, 1); assert.ok(BACK_UP > 0);
  soldierHit.call(g, { practice: true, x: 0, z: 0 }, { kind: 'swordsman', x: 1, z: 1, y: 0 }, 5);
  assert.deepEqual(practiceReaches.call(g, { name: 'Wat' }, { type: 'storehouse' }), {}); assert.equal(g.duilt.practice.robbed.length, 1);
  personKilled.call({ gamification: { onKill: () => assert.fail('experience for a practice') } }, { practice: true, kind: 'straw_fighter' });
});

test('a refusal says why and starts nothing', () => {
  const g = stand(); Object.assign(g, { wanderers: { landmarks: [] }, duilt: { ...g.duilt, age: 8, war: { live: { stage: 'peace' } } } });
  assert.equal(callPractice.call(g), false); assert.equal(g.duilt.practice.on, false); assert.equal(g.said.length, 1);
});
