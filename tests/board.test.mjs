import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAST_XP, BRINGS, BRING_SAYS, COIN_SECONDS, HORN_SECONDS, JOBS_UP, PRIZES, PURSE, STALE_DAYS, TRAIL, WANTED, headOf } from '../src/config/board.js';
import { Board, trailOf } from '../src/duilt/Board.js';
import { Inventory } from '../src/items/Inventory.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { BLOCKS_BY_ID } from '../src/config/blocks.js';
import { MOBS_BY_ID } from '../src/config/mobs.js';
import { ITEM_MODELS } from '../src/config/itemModels.js';
import { PROP_SHAPES } from '../src/world/propShapes.js';
import { sellPrice } from '../src/config/traders.js';
import { unlockAge } from '../src/duilt/Asks.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { Mobs } from '../src/world/Mobs.js';
import { mobModel } from '../src/render/MobView.js';
import { tickTrail, bringBeast, leaveBoard, blowHerdHorn } from '../src/game/GameBoard.js';

/** AGE-8: the tavern's board: what goes up, what is paid, the trail and the beast at its end. */
let seed = 5;
const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const sees = (o = {}) => ({ age: 8, days: 10, tavern: { x: 0, z: 0 }, rand, wild: () => ({ x: 90.5, z: 40.5, from: { x: 20, z: 9 } }), places: [{ kind: 'hermit', x: 80, z: -60 }], fishes: true, ...o });
const bagOf = (n = 12) => new Inventory({ slots: n });

test('nothing before Age 8 or without a tavern; then a wanted beast and two different errands', () => {
  const b = new Board();
  assert.equal(b.post(sees({ age: 7 })), 0);
  assert.equal(b.post(sees({ tavern: null })), 0);
  assert.equal(b.post({}), 0);
  assert.equal(b.post(sees()), JOBS_UP);
  assert.equal(b.jobs[0].kind, 'beast');
  assert.notEqual(b.jobs[1].kind, b.jobs[2].kind);
  assert.equal(new Set(b.jobs.map((j) => j.key)).size, 3);
  assert.equal(b.post(sees()), 0, 'full');
});

test('no room for a beast, no places and no rod still leaves three jobs you can do', () => {
  for (let i = 0; i < 40; i++) {
    const b = new Board();
    assert.equal(b.post(sees({ wild: () => null, places: [], fishes: false })), 3);
    assert.ok(b.jobs.every((j) => j.kind === 'bring' || j.kind === 'play'));
    const items = b.jobs.filter((j) => j.kind === 'bring').map((j) => j.item);
    assert.equal(new Set(items).size, items.length, 'never the same thing twice');
  }
});

test('a paid nail stays empty until the next day, and an old untouched job comes down', () => {
  const b = new Board(), bag = bagOf();
  b.post(sees());
  b.nails[1].job = { kind: 'bring', item: 'egg', n: 8, key: 'bring90', day: 10, ready: false };
  assert.equal(b.pay('bring90', 10.6, bag).ok, false, 'not without the eggs');
  bag.add('egg', 9);
  const r = b.pay('bring90', 10.6, bag);
  assert.deepEqual([r.ok, r.coins, bag.countOf('egg'), bag.countOf('coin')], [true, 7, 1, 7]);
  assert.equal(b.post(sees({ days: 10.9 })), 0);
  assert.equal(b.post(sees({ days: 11 })), 1);
  assert.notEqual(b.nails[1].job.item, 'egg', 'not the same again');
  const key = b.jobs[0].key;
  b.post(sees({ days: 10 + STALE_DAYS }));
  assert.notEqual(b.jobs[0].key, key);
  b.take(b.jobs[0].key);
  const kept = b.jobs[0].key;
  b.post(sees({ days: 40 }));
  assert.equal(b.jobs[0].key, kept, 'one you took stays yours');
  assert.ok(b.drop(kept, 40.2));
  assert.equal(b.nails[0].job, null);
});

test('a beast is taken, brought down and paid: coins, and its head once', () => {
  const b = new Board(), bag = bagOf();
  b.post(sees());
  const j = b.jobs[0];
  assert.equal(b.felled(j.id), null, 'not one you did not take');
  assert.equal(b.hunt, null);
  b.take(j.key);
  assert.equal(b.hunt, j);
  assert.equal(b.felled('nobody'), null);
  assert.equal(b.felled(j.id), j);
  const r = b.pay(j.key, 10, bag);
  assert.deepEqual([r.xp, r.prizes], [BEAST_XP, [[headOf(j.id), 1]]]);
  assert.equal(bag.countOf(headOf(j.id)), 1);
  // All six come before any comes twice, and never the same one twice running.
  const met = [j.id];
  for (let d = 11; met.length < 12; d++) { b.post(sees({ days: d })); const n = b.jobs[0]; b.take(n.key); b.felled(n.id); b.pay(n.key, d, bag); met.push(n.id); }
  assert.equal(new Set(met.slice(0, 6)).size, 6);
  assert.ok(met.every((id, i) => id !== met[i - 1]));
  assert.ok(b.all);
  assert.equal(bag.countOf(headOf(j.id)), 1, 'one head of each');
});

test('fish, a tavern game and a letter are counted as you do them', () => {
  const b = new Board();
  b.nails.forEach((n, i) => { n.job = [{ kind: 'fish', n: 3, have: 0, key: 'fish1' }, { kind: 'play', gold: 2, key: 'play2' }, { kind: 'letter', to: { kind: 'hermit', x: 80, z: -60 }, key: 'letter3' }][i]; Object.assign(n.job, { day: 1, ready: false }); });
  assert.equal(b.landed(), null); assert.equal(b.landed(), null); assert.equal(b.landed().kind, 'fish'); assert.equal(b.landed(), null);
  assert.equal(b.played(1), null); assert.equal(b.played(3).kind, 'play');
  assert.equal(b.arrived(80, -60), null, 'the letter is still on the board');
  b.take('letter3');
  assert.equal(b.arrived(80, -90), null); assert.equal(b.arrived(84, -55).kind, 'letter');
});

test('the purse gives 60 coins a real day and fills again; jobs still count with it empty', () => {
  const b = new Board(), bag = bagOf(30);
  let coins = 0;
  for (let i = 0; i < 20; i++) { b.nails[0].job = { kind: 'play', gold: 2, ready: true, key: `play${i}`, day: 1 }; coins += b.pay(`play${i}`, 1, bag).coins; }
  assert.equal(coins, PURSE);
  assert.equal(b.done, 20);
  b.tick(COIN_SECONDS * 5 + 1);
  assert.equal(b.purse, 5);
  for (const p of PRIZES) assert.equal(bag.countOf(p.id), p.n, `${p.id} at ${p.at} jobs`);
  assert.equal(b.nextPrize, null);
});

test('a full bag loses nothing', () => {
  const b = new Board(), bag = bagOf(1);
  bag.add('dirt', 1);
  b.nails[0].job = { kind: 'play', gold: 2, ready: true, key: 'play1', day: 1 };
  const r = b.pay('play1', 1, bag);
  assert.equal(r.ok, false);
  assert.deepEqual([b.purse, b.done, bag.countOf('dirt'), b.jobs.length], [PURSE, 0, 1, 1]);
});

test('it is saved and read back, and what makes no sense is left out', () => {
  const b = new Board();
  b.post(sees()); b.take(b.jobs[0].key); b.done = 7; b.beaten.old_tusk = 2; b.purse = 31; b.blowHorn();
  const c = new Board();
  c.loadJSON(JSON.parse(JSON.stringify(b.toJSON())));
  assert.deepEqual([c.jobs, c.done, c.beaten, c.purse, Math.round(c.horn)], [b.jobs, 7, { old_tusk: 2 }, 31, HORN_SECONDS]);
  for (const bad of [null, {}, { nails: 'x', done: -4, purse: 9e9, beaten: { nobody: 3 } }, { nails: [{ job: { kind: 'beast', id: 'nobody', key: 'a1' } }, { job: { kind: 'bring', item: 'diamond', key: 'bring2' } }, { job: { kind: 'letter', key: 'letter3', to: {} } }] }]) {
    c.loadJSON(bad);
    assert.deepEqual([c.jobs, c.done, c.purse, c.beaten], [[], 0, PURSE, {}]);
  }
});

test('every job pays more than a trader would, and can be had by Age 8', () => {
  for (const [id, n, coins] of BRINGS) {
    assert.ok(ITEMS_BY_ID.has(id) && BRING_SAYS[id], id);
    const p = sellPrice(id);
    assert.ok(!p || coins > (p.coins / p.lot) * n, `${id}: ${coins} coins against ${p && (p.coins / p.lot) * n}`);
    assert.ok(unlockAge(id) <= 8 || unlockAge(id) === Infinity, id);
  }
});

test('each wanted beast is a bigger one of its kind, and its head hangs on a wall', () => {
  for (const w of WANTED) {
    const m = MOBS_BY_ID.get(w.id), like = MOBS_BY_ID.get(w.like);
    assert.ok(Math.abs(m.body.l - like.body.l * w.size) < 0.01 && m.hp > like.hp * 3 && !m.biomes.length);
    assert.equal(mobModel({ type: w.id }), w.like);
    const item = ITEMS_BY_ID.get(headOf(w.id));
    assert.ok(ITEM_MODELS[headOf(w.id)] && PROP_SHAPES[headOf(w.id)].every((b) => b.minZ >= 0 && b.minX < b.maxX && b.minY < b.maxY && b.minZ < b.maxZ));
    for (let f = 0; f < 4; f++) assert.equal(BLOCKS_BY_ID.get(item.block + f)?.shape, headOf(w.id));
  }
  assert.ok(!BLOCKS_BY_ID.has(255));
});

test('the trail winds from the tavern to the beast, the same every time', () => {
  const job = { key: 'beast4', x: 120, z: -40, from: { x: 20, z: 5 } }, t = trailOf(job, TRAIL.step);
  assert.deepEqual(t, trailOf(job, TRAIL.step));
  assert.ok(Math.hypot(t[0].x - 20, t[0].z - 5) < 0.5 && Math.hypot(t.at(-1).x - 120, t.at(-1).z + 40) < 3);
  for (let i = 1; i < t.length; i++) {
    const dx = t[i].x - t[i - 1].x, dz = t[i].z - t[i - 1].z, d = Math.hypot(dx, dz);
    assert.ok(d < 4 && (dx * Math.sin(t[i].turn) + dz * Math.cos(t[i].turn)) / d > 0.8, 'the toes point the way it went');
  }
});

/** A flat green world with a player in it. */
function field() {
  const world = { height: 64, sizeX: 1000, sizeZ: 1000, centreX: 0, biomeIndex: () => 0, surfaceHeight: () => 9, hasChunk: () => true, getBlock: (x, y) => (y < 10 ? 1 : 0), collisionBoxAt: (x, y) => (y < 10 ? { minY: y, maxY: y + 1 } : null), isCollidable: (x, y) => y < 10, inBounds: () => true };
  const says = [], board = new Board();
  const game = { world, player: { position: { x: 0, y: 10, z: 0 } }, mobs: new Mobs({ world, rand, cap: 0 }), duilt: { board, sandbox: false }, scene: { add() {} }, ui: { toast: (o) => says.push(o.title) }, says,
    bringBeast, leaveBoard, tickTrail };
  game.mobs.surfaceAt = () => 10; game.mobs.groundAt = () => 10;
  return game;
}

test('come near its ground and the beast is there; its fall finishes the job', () => {
  const g = field(), b = g.duilt.board;
  b.post(sees()); const j = b.jobs[0]; b.take(j.key);
  g.tickTrail(0.5, b.hunt, g.player.position);
  assert.equal(g.mobs.list.length, 0, 'too far off');
  assert.ok(g.tracksView.mesh.count > 5, 'but its prints are here');
  Object.assign(g.player.position, { x: j.x - 20, z: j.z });
  g.tickTrail(0.5, b.hunt, g.player.position);
  assert.deepEqual(g.mobs.list.map((m) => m.type), [j.id]);
  g.tickTrail(0.5, b.hunt, g.player.position);
  assert.equal(g.mobs.list.length, 1, 'one only');
  assert.equal(g.mobs.wild(), 0, 'not counted with the herds');
  g.mobs.hit(g.mobs.list[0], 999, 0, 0);
  g.tickTrail(0.5, b.hunt, g.player.position);
  assert.ok(j.ready);
  g.tickTrail(0.5, b.hunt, g.player.position);
  assert.equal(g.tracksView.mesh.count, 0);
  assert.equal(new Set(g.says).size, g.says.length, 'nothing said twice');
});

test('give up and the beast and its prints are gone', () => {
  const g = field(), b = g.duilt.board;
  b.post(sees()); const j = b.jobs[0]; b.take(j.key);
  Object.assign(g.player.position, { x: j.x - 20, z: j.z });
  g.tickTrail(0.5, b.hunt, g.player.position);
  b.drop(j.key, 10);
  g.tickTrail(0.5, b.hunt, g.player.position);
  assert.ok(g.mobs.list[0].dead && g.tracksView.mesh.count === 0);
});

test('the Herd Horn brings a herd, then rests a day', () => {
  const g = field();
  g.mobs.trySpawn = function () { this.list.push(this.make(MOBS_BY_ID.get('deer'), 20, 10, 5)); return 1; };
  blowHerdHorn.call(g);
  assert.equal(g.mobs.list.length, 1);
  assert.ok(g.mobs.list[0].target);
  assert.equal(g.mobs.cap, 0, 'the usual number of herds after');
  blowHerdHorn.call(g);
  assert.equal(g.mobs.list.length, 1);
});

test('a world keeps its board, and a tavern round counts for it', () => {
  const src = String(DuiltGame.prototype.tavernRound);
  assert.match(src, /this\.board\.played\(n\)/);
  assert.match(String(DuiltGame.prototype.toJSON), /board: this\.board\.toJSON\(\)/);
});
