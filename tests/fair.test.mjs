import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FAIR_CUP, FAIR_EVERY, FAIR_GAMES, FAIR_PRIZES, FAIR_TICKETS, ROUND_TICKETS, TICKET_SECONDS, daysToFair, isFairDay, ticketsFor } from '../src/config/fair.js';
import { Fair } from '../src/duilt/Fair.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { World } from '../src/world/World.js';
import { Inventory } from '../src/items/Inventory.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { BLOCKS_BY_ID } from '../src/config/blocks.js';
import { RECIPES } from '../src/config/recipes.js';
import { STRUCTURES_BY_ID } from '../src/config/structures.js';
import { PROP_SHAPES } from '../src/world/propShapes.js';
import { BELTS, BLOWS, CATCH, CORKS, DUCKS_A_ROW, HOOPS, POSTS, SEEN, blowPoints, caught, duckAt, duckX, farAt, lightAt, sideAt } from '../src/games/fairRules.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { hoopsGame } from '../src/games/hoopsGame.js';
import { ducksGame } from '../src/games/ducksGame.js';
import { bellGame } from '../src/games/bellGame.js';
import { FireworkView } from '../src/render/FireworkView.js';

/** AGE-6: the Fairground: its rules, the stall, the three games played through the building shell, and the fireworks. */
const bagOf = (n = 9) => new Inventory({ slots: n });
const into = (bag) => (id, n) => bag.roomFor(id, n) >= n && bag.add(id, n) === 0;

test('a round pays by its score, and the stall runs out at 12 tickets', () => {
  const fair = new Fair(), bag = bagOf();
  assert.deepEqual([0, 1, 2, 4, 5, 8, 9, 12].map((n) => ticketsFor('hoops', n)), [0, 0, 1, 1, 2, 2, 3, 3]);
  let won = 0;
  for (let i = 0; i < 6; i++) won += fair.round('hoops', 12, into(bag)).tickets;
  assert.equal(won, FAIR_TICKETS);
  assert.equal(bag.countOf('fair_ticket'), FAIR_TICKETS);
  assert.ok(FAIR_TICKETS >= 10 && FAIR_TICKETS <= 15, 'no building hands over more than 10 to 15 of anything a day');
  const dry = fair.round('hoops', 12, into(bag));
  assert.deepEqual([dry.ok, dry.tickets, dry.short], [true, 0, true], 'it can still be played');
  fair.tick(TICKET_SECONDS - 1);
  assert.equal(fair.left, 0);
  fair.tick(1);
  assert.equal(fair.left, 1);
  fair.tick(86400);
  assert.equal(fair.left, FAIR_TICKETS, 'a day fills it, and no more');
});

test('a full bag loses nothing: no tickets are taken from the stall', () => {
  const fair = new Fair(), bag = bagOf(1);
  bag.add('stone', 1);
  const r = fair.round('ducks', 25, into(bag));
  assert.equal(r.ok, false);
  assert.equal(fair.left, FAIR_TICKETS);
  assert.deepEqual(fair.best, {});
});

test('3 tickets at all three games win the cup, once', () => {
  const fair = new Fair(), bag = bagOf();
  const cups = [['hoops', 9], ['ducks', 20], ['bell', 284], ['bell', 285], ['bell', 300]].map(([id, n]) => fair.round(id, n, into(bag)).cup);
  assert.deepEqual(cups, [false, false, false, true, false]);
  assert.equal(bag.countOf(FAIR_CUP), 1);
});

test('the stall takes the price, or nothing', () => {
  const fair = new Fair(), bag = bagOf(3), usual = 0, fairDay = FAIR_EVERY - 1;
  assert.equal(fair.buy('plush_bear', usual, bag).reason, 'Not enough tickets.');
  bag.add('fair_ticket', 30);
  assert.equal(fair.buy('plush_bear', usual, bag).ok, true);
  assert.deepEqual([bag.countOf('plush_bear'), bag.countOf('fair_ticket')], [1, 22]);
  assert.equal(fair.buy('carousel_horse', usual, bag).reason, 'Only on a fair day.');
  assert.equal(fair.buy('carousel_horse', fairDay, bag).ok, true);
  assert.equal(fair.buy('goldfish_bowl', usual, bag).reason, 'Your bag is full.');
  assert.equal(bag.countOf('fair_ticket'), 7, 'and the tickets are still there');
  assert.deepEqual([0, 1, 2, 3, 4].map((d) => [isFairDay(d), daysToFair(d)]), [[false, 3], [false, 2], [false, 1], [true, 0], [false, 3]]);
});

test('it is saved, it fills while you are away, and an old save starts full', () => {
  const fair = new Fair(), bag = bagOf();
  fair.round('hoops', 9, into(bag)); fair.tick(100);
  const kept = JSON.parse(JSON.stringify(fair.toJSON())), back = new Fair();
  back.loadJSON(kept);
  assert.deepEqual([back.left, back.best.hoops], [9, 9]);
  back.loadJSON({ ...kept, at: Date.now() - TICKET_SECONDS * 2000 });
  assert.equal(back.left, 11);
  back.loadJSON(undefined);
  assert.deepEqual([back.left, back.best, back.cup], [FAIR_TICKETS, {}, false]);
  back.loadJSON({ left: 'x', t: -4, best: { hoops: 'many', nope: 3 } });
  assert.deepEqual([back.left, back.t, back.best], [0, 0, {}]);
});

test('every prize is a real thing with a picture, and only the cloth is made', () => {
  for (const p of [...FAIR_PRIZES, { id: FAIR_CUP }]) {
    const item = ITEMS_BY_ID.get(p.id);
    assert.ok(item, p.id);
    if (item.block) { const b = BLOCKS_BY_ID.get(item.block); assert.ok(PROP_SHAPES[b.shape]?.length > 3, `${p.id} has a shape`); }
    assert.ok(!RECIPES.some((r) => r.output?.id === p.id), `${p.id} comes from the stall`);
  }
  for (const id of ['tent_red', 'tent_blue']) assert.equal(RECIPES.find((r) => r.output?.id === id).age, 6);
  const f = STRUCTURES_BY_ID.get('fairground');
  assert.deepEqual([f.age, f.optional, f.produces], [6, true, {}]);
});

test('the games can be won and can be missed', () => {
  // Hoops: the line reaches every post, and lands between them too.
  for (const p of POSTS) {
    let hit = false;
    for (let t = 0; t < 8 && !hit; t += 1 / 60) if (Math.abs(sideAt(t, 3) - p.x) < CATCH.x / 2) for (let u = 0; u < 4 && !hit; u += 1 / 60) hit = POSTS[caught(sideAt(t, 3), farAt(u, 3))] === p;
    assert.ok(hit, `the post at ${p.x}, ${p.z}`);
  }
  assert.equal(caught(0.35, -0.75), -1);
  // Ducks: each comes past in the open; one that lies down is not hit twice.
  for (let r = 0; r < BELTS.length; r++) for (let i = 0; i < DUCKS_A_ROW; i++) {
    let t = 0; while (Math.abs(duckX(r, i, t)) > 1 && t < 30) t += 0.05;
    const x = duckX(r, i, t);
    assert.deepEqual(duckAt(x, BELTS[r].y, t), { row: r, i });
    assert.equal(duckAt(x, BELTS[r].y, t, (a, b) => a === r && b === i), null);
  }
  assert.equal(duckAt(SEEN + 0.3, BELTS[0].y, 0), null);
  // The bell: the light starts at the bottom, gets to the top, and is quicker each time.
  const first = (b) => { let t = 0; while (blowPoints(lightAt(t, b)) < 100) t += 0.005; return t; };
  assert.equal(lightAt(0, 0), 0);
  assert.ok(first(0) > first(1) && first(1) > first(2));
  assert.equal(blowPoints(0.5), 25);
});

// ---- the three games on the shell -----------------------------------------------------------------

const place = { type: 'fairground', valid: true, tier: 0, region: { minX: 0, maxX: 14, minY: 1, maxY: 7, minZ: 0, maxZ: 12 } };
function table() {
  const duilt = new DuiltGame({ world: new World({ sizeX: 32, sizeZ: 32, height: 32 }), scene: new THREE.Scene(), bus: null });
  duilt.inventory.endless = false;
  const seen = [];
  const bar = { el: {}, height: 180, show: (m) => seen.push(m), render: (m) => seen.push(m), hide() {} };
  const scene = new THREE.Scene(), left = [];
  const sh = new BuildingGame({ scene, camera: new THREE.PerspectiveCamera(70, 0.5, 0.1, 200), game: duilt, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar, onLeave: () => left.push(1) });
  return { sh, duilt, seen, scene, left };
}
const run = (sh, s) => { for (let t = 0; t < s; t += 1 / 60) sh.update(1 / 60); };

for (const [module, play, max] of [
  [hoopsGame, (sh, r) => {
    // Aims every hoop at the post at the back.
    while (Math.abs(hoopsGame.sideNow(r)) > 0.04) sh.update(1 / 60);
    sh.act();
    while (caught(r.x, farAt(r.t, r.thrown)) !== 5) sh.update(1 / 60);
    sh.act();
    run(sh, 1.1);
  }, HOOPS * 3],
  [ducksGame, (sh, r) => {
    // Waits for a top row duck in the middle, and leads it.
    r.aim = { x: 0, y: BELTS[2].y, z: -1.6 };
    for (let i = 0; i < 90 && !duckAt(0, BELTS[2].y, r.t + 0.16, (a, b) => r.down.has(`${a},${b}`)); i++) sh.update(1 / 60);
    if (!sh.module.over(r)) sh.act();
    run(sh, 0.3);
  }, CORKS * 5],
  [bellGame, (sh, r) => {
    while (lightAt(r.t, r.blows.length) < 0.99) sh.update(1 / 60);
    sh.act();
    run(sh, 1.8);
  }, BLOWS * 100],
]) {
  test(`${module.title}: a good round wins 3 tickets, and Play again starts another at once`, () => {
    const { sh, duilt, seen, scene } = table(), id = module.kind, before = scene.children.length;
    assert.equal(sh.open(module, { ...place, type: 'tavern' }).ok, false);
    assert.equal(sh.open(module, place).ok, true);
    sh.start();
    assert.ok(sh.subject.getSize(new THREE.Vector3()).length() > 1);
    for (let i = 0; i < 12 && !sh.result; i++) play(sh, sh.round);
    run(sh, 1.5);
    const r = sh.result;
    assert.equal(r?.ok, true);
    assert.ok(r.score <= max && r.score > 0, `${r.score}`);
    assert.equal(r.tickets, ROUND_TICKETS, `${r.score} points`);
    assert.deepEqual(r.made, { fair_ticket: 3 });
    assert.match(r.say, /your best yet/);
    assert.equal(duilt.inventory.countOf('fair_ticket'), 3);
    assert.equal(seen.at(-1).result, r);
    assert.equal(sh.again(), true);
    assert.equal(sh.result, null);
    assert.ok(module.progress(sh.round) < 0.01);
    assert.equal(sh.again(), false, 'only from the card');
    sh.end();
    assert.equal(scene.children.length, before, 'nothing is left behind');
    assert.equal(duilt.inventory.countOf('fair_ticket'), 3, 'a round that is left pays nothing');
    assert.equal(duilt.fair.best[id], r.score);
  });
  test(`${module.title}: doing nothing right wins nothing`, () => {
    const { sh, duilt } = table();
    sh.open(module, place); sh.start();
    const r = sh.round;
    for (let i = 0; i < 40 && !sh.result; i++) {
      if (module === hoopsGame && r.phase === 'far') while (caught(r.x, farAt(r.t, r.thrown)) >= 0) sh.update(1 / 60);
      if (module === ducksGame) r.aim = { x: 0, y: 1.27, z: -1.3 };
      sh.act();
      run(sh, 1.5);
    }
    run(sh, 1);
    assert.equal(sh.result?.tickets, 0, `${sh.result?.score} points`);
    assert.deepEqual(sh.result.made, {});
    assert.equal(duilt.inventory.countOf('fair_ticket'), 0);
    sh.end();
  });
}

test('the ducks round ends by the clock too', () => {
  const { sh } = table();
  sh.open(ducksGame, place); sh.start();
  run(sh, 32);
  assert.equal(sh.result?.ok, true);
  assert.equal(sh.result.score, 0);
  sh.end();
});

test('fireworks go up, open, and leave nothing behind', () => {
  const scene = new THREE.Scene(), v = new FireworkView(scene), opened = [];
  v.update(0.1);
  assert.equal(v.mesh.visible, false);
  for (let i = 0; i < 8; i++) v.launch(0, 10, 0, { top: 12, onBurst: (at) => opened.push(at.y) });
  assert.equal(v.rockets.length, 5, 'five at a time');
  let most = 0;
  for (let t = 0; t < 6; t += 1 / 60) { v.update(1 / 60); most = Math.max(most, v.mesh.count); }
  assert.equal(opened.length, 5);
  assert.ok(opened.every((y) => y >= 22 && y < 23));
  assert.ok(most > 150 && most <= 420, `${most} cubes`);
  assert.equal(v.live, 0);
  assert.equal(v.mesh.visible, false);
});
