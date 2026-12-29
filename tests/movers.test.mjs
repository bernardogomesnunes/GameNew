import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import {
  AIR, BED, BLOCKS, BLOCKS_BY_ID, BOOKCASE, CHEST, JAR_BLOCK, LEVER, LEVER_WALL, MOVER, PUSH_STEP, SECRET_LEVER, WATER,
  endAxisOf, isLever, isMover, leverOnFace, mirrored, moverFor, pushOf, quarterTurned,
} from '../src/config/blocks.js';
import { GROUP_MAX, LEVER_REACH, Movers, groupOf, kindOf, lengthAlong, leversNear, moversNear, secretDoor, slides, whyNot } from '../src/duilt/Movers.js';
import * as GameMover from '../src/game/GameMover.js';
import * as GameBuild from '../src/game/GameBuild.js';
import { MoverView, SLIDE_SECONDS, glide } from '../src/render/MoverView.js';
import { ChunkMesher } from '../src/world/ChunkMesher.js';
import { captureWorldSnapshot, restoreWorldSnapshot } from '../src/storage/WorldSnapshot.js';
import { ITEMS_BY_ID, ITEM_FOR_BLOCK } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { itemIcon } from '../src/config/cubes.js';
import { boxesFor } from '../src/world/propShapes.js';

/** UNDER-4: the Mover, the levers and the secret door. */
let passed = 0, failed = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (c) passed++; else failed++; };

const SIZE = 32, HIGH = 48, SAPLING = 20;
const flat = () => {
  const world = new World({ sizeX: SIZE, sizeZ: SIZE, height: HIGH });
  for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) world.setBlock(x, 9, z, 3);
  return world;
};
/** How many of each block the world holds: nothing may be lost or doubled. */
const census = (world) => {
  const n = {};
  for (const chunk of world.chunks.values()) for (const id of chunk.data) if (id) n[id] = (n[id] ?? 0) + 1;
  return JSON.stringify(n);
};
const picture = (world) => {
  let s = '';
  for (let y = 0; y < HIGH; y++) for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) { const id = world.getBlock(x, y, z); if (id) s += `${x},${y},${z}:${id};`; }
  return s;
};
/** A stand-in for Game: what GameMover reaches for. */
function rig(world = flat(), { sandbox = true, view = true } = {}) {
  const duilt = new DuiltGame({ world, scene: new THREE.Scene(), bus: null, sandbox });
  const toasts = [], heard = [];
  const game = {
    world, duilt, toasts, heard, remeshed: 0, editedAt: 0, selectedItemId: 'bare_hands',
    ui: { toast: (t) => toasts.push(t), openMover: (at) => { game.opened = at; } },
    sound: { stoneSlide: () => heard.push('slide'), stoneStuck: () => heard.push('stuck'), lever: () => heard.push('lever') },
    player: { position: { x: 2.5, y: 10, z: 30.5 } },
    remeshDirty() { this.remeshed++; for (const c of world.dirtyChunks()) c.dirty = false; },
    lookFacing: () => 0,
    moverView: view ? new MoverView(new THREE.Scene()) : null,
    blockOverlapsPlayerAABB(t) { return GameBuild.blockOverlapsPlayerAABB.call(this, t); },
  };
  for (const [name, fn] of Object.entries(GameMover)) if (typeof fn === 'function') game[name] = (...a) => fn.apply(game, a);
  game.rest = () => { for (let i = 0; i < 12; i++) game.tickMovers(0.1); };
  game.hit = (x, y, z, normal = { x: 0, y: 0, z: 1 }) => ({ x, y, z, normal, block: world.getBlock(x, y, z) });
  return game;
}
/** A wall of `n` bookcases along x at (10.., 10, 10), a Mover at its west end pushing east, a lever by it. */
function wall(world, { w = 2, h = 2, far = null, id = BOOKCASE } = {}) {
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) world.setBlock(10 + i, 10 + j, 10, id);
  world.setBlock(9, 10, 10, moverFor(1));
  world.setBlock(9, 10, 12, LEVER);
  return { mover: { x: 9, y: 10, z: 10 }, lever: { x: 9, y: 10, z: 12 }, far };
}

// --- blocks, items, recipes ------------------------------------------------------------------
{
  const mine = BLOCKS.filter((b) => b.id >= 646 && b.id <= 667);
  ok('22 blocks, ids 646 to 667, none twice', mine.length === 22 && new Set(BLOCKS.map((b) => b.id)).size === BLOCKS.length);
  ok('six Movers, one for each way', [0, 1, 2, 3, 4, 5].every((p) => isMover(MOVER + p) && pushOf(MOVER + p) === PUSH_STEP[p]) && !isMover(652) && pushOf(3) === null);
  ok('its plate looks along the way it pushes', endAxisOf(MOVER) === 2 && endAxisOf(MOVER + 1) === 0 && endAxisOf(MOVER + 5) === 1);
  ok('turned a quarter and mirrored it still points right', quarterTurned(MOVER + 3) === MOVER && quarterTurned(MOVER + 4) === MOVER + 4
    && mirrored(MOVER + 1, { flipX: true }) === MOVER + 3 && mirrored(MOVER, { flipX: true }) === MOVER && mirrored(MOVER, { flipZ: true }) === MOVER + 2);
  ok('a lever goes on the floor and on four walls, not under a ceiling', leverOnFace({ x: 0, y: 1, z: 0 }) === LEVER && leverOnFace({ x: 0, y: 0, z: 1 }) === LEVER_WALL
    && leverOnFace({ x: -1, y: 0, z: 0 }) === LEVER_WALL + 1 && leverOnFace({ x: 0, y: -1, z: 0 }) === null && [652, 653, 656, 658].every(isLever) && !isLever(657));
  ok('the four items stand for their blocks, whichever way they are turned', ITEM_FOR_BLOCK.get(MOVER) === 'mover' && ITEMS_BY_ID.get('lever').block === LEVER && ITEMS_BY_ID.get('bookcase').block === BOOKCASE && ITEMS_BY_ID.get('secret_lever').block === SECRET_LEVER);
  ok('each is made at a workbench by Age 5', ['mover', 'lever', 'secret_lever', 'bookcase'].every((id) => RECIPES.some((r) => r.output.id === id && r.station === 'workbench' && r.age <= 5 && r.age >= 4)));
  ok('each has an icon', ['mover', 'lever', 'secret_lever', 'bookcase'].every((id) => /<svg/.test(itemIcon(ITEMS_BY_ID.get(id)) ?? '')));
  ok('a lever is drawn both ways', ['lever_floor', 'lever_wall', 'lever_floor_down', 'lever_wall_down'].every((s) => boxesFor(s).length === 8)
    && JSON.stringify(boxesFor('lever_wall')) !== JSON.stringify(boxesFor('lever_wall_down')));
}

// --- what goes along ---------------------------------------------------------------------------
{
  const w = flat();
  wall(w, { w: 3, h: 3 });
  const g = groupOf(w, { x: 9, y: 10, z: 10 }, 1);
  ok('a wall of 9 bookcases goes as one, and the floor stays', g.cells.length === 9 && g.cells.every((c) => c.id === BOOKCASE));
  w.setBlock(11, 11, 10, SECRET_LEVER);
  ok('a Secret Lever in it goes along', groupOf(w, { x: 9, y: 10, z: 10 }, 1).cells.length === 9 && kindOf(SECRET_LEVER) === BOOKCASE);
  ok('it pushes as far as the wall is long', lengthAlong(g.cells, 1) === 3 && lengthAlong(g.cells, 5) === 3 && lengthAlong(g.cells, 0) === 1);
  for (let i = 0; i < 4; i++) w.setBlock(13 + i, 10, 10, BOOKCASE);
  ok(`more than ${GROUP_MAX} is refused`, groupOf(w, { x: 9, y: 10, z: 10 }, 1).why === 'many');
  w.setBlock(13, 10, 10, 7);
  ok('a block of another kind ends the group', groupOf(w, { x: 9, y: 10, z: 10 }, 1).cells.length === 9);
  ok('nothing in front is said', groupOf(flat(), { x: 9, y: 12, z: 10 }, 1).why === 'nothing');
  const fixed = [CHEST, JAR_BLOCK, BED, MOVER, LEVER, 19, 69, 72, SAPLING, WATER, 239, 526, 529, 531, 540, 623, 624, 634, 193, 197, 556, 572, 667, 900, 252];
  ok('chests, jars, beds, doors, stations, plants, pads and unbreakable blocks do not slide', fixed.every((id) => !slides(id)));
  ok('stone, planks, slabs, stairs, walls and glass do', [1, 3, 7, 10, 27, 29, 161, 165, 366, BOOKCASE].every((id) => slides(id) && BLOCKS_BY_ID.has(id)));
}

// --- out and back ------------------------------------------------------------------------------
for (let push = 0; push < 6; push++) {
  const w = new World({ sizeX: SIZE, sizeZ: SIZE, height: HIGH });
  const [dx, dy, dz] = PUSH_STEP[push], at = { x: 15, y: 20, z: 15 };
  w.setBlock(at.x, at.y, at.z, moverFor(push));
  w.setBlock(at.x + dx, at.y + dy, at.z + dz, 7);
  w.setBlock(at.x + dx * 2, at.y + dy * 2, at.z + dz * 2, 7);
  const before = picture(w), g = rig(w);
  g.duilt.movers.setFar(w, at.x, at.y, at.z, 3);
  g.switchMover(at);
  const out = w.getBlock(at.x + dx * 4, at.y + dy * 4, at.z + dz * 4) === 7 && w.getBlock(at.x + dx * 5, at.y + dy * 5, at.z + dz * 5) === 7 && w.getBlock(at.x + dx, at.y + dy, at.z + dz) === AIR;
  g.rest();
  g.switchMover(at);
  ok(`push ${push}: 3 out, and back as it was`, out && picture(w) === before);
}
{
  const g = rig(), { mover, lever } = wall(g.world), w = g.world;
  const n = census(w), start = picture(w);
  g.pullLever(g.hit(lever.x, lever.y, lever.z));
  ok('a lever slides the wall its own length, with the sounds', w.getBlock(12, 10, 10) === BOOKCASE && w.getBlock(13, 11, 10) === BOOKCASE && w.getBlock(10, 10, 10) === AIR && g.heard.join() === 'lever,slide' && g.toasts.length === 0);
  ok('the lever is drawn thrown', g.duilt.movers.leverDown(9, 10, 12) && !g.duilt.movers.leverDown(9 + LEVER_REACH + 1, 10, 10));
  const mid = picture(w);
  g.tickMovers(0.3);
  g.pullLever(g.hit(lever.x, lever.y, lever.z));
  ok('switched again while it slides, nothing happens', picture(w) === mid && g.toasts.length === 0);
  g.rest();
  g.pullLever(g.hit(lever.x, lever.y, lever.z));
  ok('and again after: it is as it was', picture(w) === start && census(w) === n && !g.duilt.movers.leverDown(9, 10, 12));
  g.rest();
  for (let i = 0; i < 40; i++) { g.pullLever(g.hit(lever.x, lever.y, lever.z)); g.tickMovers(i % 3 ? 0.05 : 0.5); }
  ok('40 quick pulls lose and double nothing', census(w) === n);
  ok('nothing is saved for a Mover that is in and was never set', (() => { g.rest(); if (g.duilt.movers.isOut(w, 9, 10, 10)) g.switchMover(mover); return g.duilt.movers.toJSON() === undefined; })());
  w.setBlock(9, 10, 12, AIR);
  w.setBlock(20, 10, 20, LEVER);
  g.toasts.length = 0;
  g.pullLever(g.hit(20, 10, 20));
  ok('a lever with no Mover near says so', /No Mover/.test(g.toasts[0].title) && moversNear(w, { x: 9, y: 10, z: 16 }).length === 1 && moversNear(w, { x: 9, y: 10, z: 17 }).length === 0 && leversNear(w, mover).length === 0);
}
{ // two Movers out of step
  const g = rig(), { lever } = wall(g.world), w = g.world;
  w.setBlock(9, 10, 14, moverFor(1)); w.setBlock(10, 10, 14, 7);
  g.switchMover({ x: 9, y: 10, z: 10 }); g.rest();
  g.pullLever(g.hit(lever.x, lever.y, lever.z)); g.rest();
  ok('one out and one in: a pull brings both in', w.getBlock(10, 10, 10) === BOOKCASE && w.getBlock(10, 10, 14) === 7);
  g.pullLever(g.hit(lever.x, lever.y, lever.z));
  ok('the next sends both out', w.getBlock(12, 10, 10) === BOOKCASE && w.getBlock(11, 10, 14) === 7);
}

// --- what is in the way ------------------------------------------------------------------------
{
  const tryIt = (put, arrange = () => {}) => {
    const g = rig(), { mover } = wall(g.world), w = g.world;
    put(w, g); arrange(g);
    const before = picture(w);
    const r = g.switchMover(mover);
    return { r, same: picture(w) === before, g };
  };
  const stays = (name, t, re) => ok(`${name}: "${t.r.line}"`, !t.r.ok && t.same && re.test(t.r.line ?? ''));
  stays('a block', tryIt((w) => w.setBlock(12, 11, 10, 3)), /Stone is in the way/);
  stays('a block half way', tryIt((w, g) => { w.setBlock(13, 10, 10, 9); g.duilt.movers.setFar(w, 9, 10, 10, 4); }), /Brick is in the way/);
  stays('water', tryIt((w) => w.setBlock(12, 10, 10, WATER)), /Water is in the way/);
  stays('a chest', tryIt((w) => w.setBlock(12, 10, 10, CHEST)), /Chest is in the way/);
  stays('a chest in front of it', tryIt((w) => w.setBlock(10, 10, 10, CHEST)), /Chest does not slide/);
  stays('ground nobody can break', tryIt((w) => w.setBlock(10, 10, 10, 19)), /does not slide/);
  stays('you', tryIt(() => {}, (g) => { g.player.position = { x: 12.5, y: 10, z: 10.5 }; }), /You are in the way/);
  stays('an animal', tryIt(() => {}, (g) => { g.mobs = { list: [{ x: 13.4, y: 10, z: 10.6 }] }; }), /Somebody is in the way/);
  stays('a villager', tryIt(() => {}, (g) => { g.duilt.settlers.people.push({ x: 12.4, y: 10, z: 10.6 }); }), /Somebody/);
  stays('a claimed building', tryIt(() => {}, (g) => { g.duilt.structures.blocking = (ch) => (ch.some((c) => c.x === 13) ? { type: 'house' } : null); }), /building stands there/);
  stays('the border', tryIt(() => {}, (g) => { g.duilt.territory.contains = (x) => x < 12; }), /cross your border/);
  ok('all of it outside your land is fine: a library under it', tryIt(() => {}, (g) => { g.duilt.territory.contains = () => false; }).r.ok);
  ok('somebody beside it is fine', tryIt(() => {}, (g) => { g.mobs = { list: [{ x: 12.5, y: 10, z: 12 }, { dead: true, x: 12.5, y: 10, z: 10.5 }] }; }).r.ok);
  const w = flat(); for (let i = 0; i < 3; i++) w.setBlock(29 + i, 10, 10, 7); w.setBlock(28, 10, 10, moverFor(1));
  ok('the end of the world', new Movers().plan(w, { x: 28, y: 10, z: 10 }).why === 'edge');
  const f = flat(); f.setBlock(10, 10, 10, 2); f.setBlock(10, 11, 10, SAPLING); f.setBlock(9, 10, 10, moverFor(1));
  ok(`a sapling on it: "${whyNot(new Movers().plan(f, { x: 9, y: 10, z: 10 }))}"`, new Movers().plan(f, { x: 9, y: 10, z: 10 }).why === 'grows');
  const g = rig(), { lever } = wall(g.world); g.world.setBlock(12, 10, 10, 3);
  g.pullLever(g.hit(lever.x, lever.y, lever.z));
  ok('a stuck Mover knocks and says why in one line', g.heard.join() === 'lever,stuck' && g.toasts.length === 1 && g.toasts[0].body === 'Stone is in the way.');
  g.peerSession = { role: 'guest' }; g.toasts.length = 0; g.heard.length = 0;
  g.pullLever(g.hit(lever.x, lever.y, lever.z));
  ok('a guest is told the host switches it', /host/.test(g.toasts[0].title) && g.heard.length === 0);
}
{ // drawing back into something
  const g = rig(), { mover } = wall(g.world), w = g.world;
  g.switchMover(mover); g.rest();
  g.player.position = { x: 10.5, y: 10, z: 10.5 };
  const before = picture(w), r = g.switchMover(mover);
  ok('it does not close on you', r.line === 'You are in the way.' && picture(w) === before);
  g.player.position = { x: 2, y: 10, z: 2 };
  w.setBlock(10, 11, 10, 3);
  const n = census(w);
  ok('nor on a block put in the gap', /Stone/.test(g.switchMover(mover).line) && census(w) === n);
  w.setBlock(10, 11, 10, AIR);
  ok('and it closes once the gap is clear', g.switchMover(mover).ok && w.getBlock(10, 11, 10) === BOOKCASE);
}

// --- breaking things while it is out -------------------------------------------------------------
{
  const g = rig(), { mover } = wall(g.world), w = g.world;
  g.switchMover(mover); g.rest();
  w.setBlock(12, 11, 10, AIR); // one of the four is dug up
  const n = census(w);
  g.switchMover(mover); g.rest();
  ok('a pushed block that was dug up stays dug up; the other 3 come back', census(w) === n && w.getBlock(10, 11, 10) === AIR && w.getBlock(10, 10, 10) === BOOKCASE && w.getBlock(11, 11, 10) === BOOKCASE);
  g.switchMover(mover); g.rest();
  for (const c of g.duilt.movers.get(w, 9, 10, 10).out.cells.slice()) w.setBlock(c.x, c.y, c.z, AIR);
  ok('all of them dug up: the Mover is in again, and says nothing is there', !g.duilt.movers.isOut(w, 9, 10, 10) && /Nothing stands/.test(g.switchMover(mover).line));
}
{
  const g = rig(), { mover } = wall(g.world), w = g.world;
  g.switchMover(mover); g.rest();
  const n = JSON.parse(census(w));
  w.setBlock(9, 10, 10, AIR);
  g.moversChanged([{ ...mover, prev: moverFor(1), next: AIR }]);
  ok('the Mover broken while out: the wall stays where it is, nothing is remembered', w.getBlock(12, 10, 10) === BOOKCASE && g.duilt.movers.toJSON() === undefined && JSON.parse(census(w))[BOOKCASE] === n[BOOKCASE]);
  w.setBlock(9, 10, 10, moverFor(1));
  g.moversChanged([{ ...mover, prev: AIR, next: moverFor(1) }]);
  ok('a new Mover there starts as in', !g.duilt.movers.isOut(w, 9, 10, 10));
  // Without the hook (a clearing tool, a peer's edit) the block itself decides.
  g.duilt.movers.setFar(w, 9, 10, 10, 2);
  w.setBlock(9, 10, 10, moverFor(3));
  ok('a record that does not fit the block that stands there is dropped', g.duilt.movers.get(w, 9, 10, 10) === null);
}
{ // two Movers and one wall
  const g = rig(), { mover } = wall(g.world), w = g.world;
  w.setBlock(12, 10, 9, moverFor(2));
  const n = census(w);
  g.switchMover(mover); g.rest();
  g.switchMover({ x: 12, y: 10, z: 9 }); g.rest();
  g.switchMover(mover); g.rest();
  g.switchMover({ x: 12, y: 10, z: 9 }); g.rest();
  g.switchMover(mover); g.rest();
  ok('two Movers on one wall lose and double nothing', census(w) === n);
}
{ // a thousand random things
  let s = 7; const rnd = (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s % n; };
  const g = rig(), w = g.world, spots = [];
  for (let i = 0; i < 10; i++) { const at = { x: 8 + rnd(12), y: 12 + rnd(8), z: 8 + rnd(12) }; w.setBlock(at.x, at.y, at.z, moverFor(rnd(6))); spots.push(at); }
  for (let i = 0; i < 120; i++) { const [x, y, z] = [6 + rnd(18), 11 + rnd(12), 6 + rnd(18)]; if (!w.getBlock(x, y, z)) w.setBlock(x, y, z, [3, 7, BOOKCASE][rnd(3)]); }
  let moved = 0, bad = 0;
  for (let i = 0; i < 4000; i++) {
    const at = spots[rnd(spots.length)], n = census(w);
    if (rnd(90) === 0) { const c = [6 + rnd(18), 11 + rnd(12), 6 + rnd(18)]; if (!isMover(w.getBlock(...c))) w.setBlock(...c, AIR); continue; }
    if (rnd(9) === 0) { g.setMover(at, { far: 1 + rnd(4) }); g.setMover(at, { turn: rnd(2) === 0 }); if (JSON.stringify(Object.values(JSON.parse(census(w))).reduce((a, b) => a + b)) !== JSON.stringify(Object.values(JSON.parse(n)).reduce((a, b) => a + b))) bad++; continue; }
    if (rnd(20) === 0) { const j = JSON.parse(JSON.stringify(g.duilt.movers.toJSON() ?? null)); g.duilt.movers.loadJSON(j); }
    if (g.switchMover(at).ok) moved++;
    if (rnd(3)) g.rest(); else g.tickMovers(0.2);
    if (census(w) !== n) bad++;
  }
  ok(`4000 random switches, digs, turns and reloads, ${moved} moves: no block lost or doubled (${bad})`, moved > 200 && bad === 0);
}

// --- saving --------------------------------------------------------------------------------------
{
  const g = rig(), { mover, lever } = wall(g.world), w = g.world;
  g.duilt.movers.setFar(w, 9, 10, 10, 3);
  g.pullLever(g.hit(lever.x, lever.y, lever.z));
  g.tickMovers(0.3); // half way
  const snap = restoreWorldSnapshot(structuredClone(captureWorldSnapshot(w))), slow = World.deserialize(JSON.parse(JSON.stringify(w.serialize())));
  const saved = JSON.parse(JSON.stringify(g.duilt.toJSON()));
  ok('saved half way through the slide: the wall is out, whole, both ways of saving', picture(snap) === picture(w) && picture(slow) === picture(w) && snap.getBlock(13, 10, 10) === BOOKCASE);
  const h = rig(snap);
  h.duilt.loadJSON(saved);
  ok('loaded: it knows it is out, how far, and the lever is thrown', h.duilt.movers.isOut(snap, 9, 10, 10) && h.duilt.movers.farOf(snap, 9, 10, 10) === 3 && h.duilt.movers.leverDown(9, 10, 12));
  h.pullLever(h.hit(lever.x, lever.y, lever.z));
  ok('and a pull draws it back', snap.getBlock(10, 10, 10) === BOOKCASE && snap.getBlock(13, 10, 10) === AIR && census(snap) === census(w));
  const old = { ...saved }; delete old.movers;
  const o = rig(flat()); o.duilt.loadJSON(old);
  ok('an old save without Movers loads', o.duilt.movers.list.size === 0 && o.duilt.toJSON().movers === undefined);
  const m = new Movers();
  m.loadJSON([null, 5, [1, 2, 3], [1, 2, 3, 9, 0, 0], [1, 2, 3, 1, 0, 0], [1, 2, 3, 1, 2, 2, 5, 5], [4, 5, 6, 1, 2, 0], [7, 5, 6, 1, 0, 2, 9, 5, 6, CHEST], [8, 5, 6, 1, 0, 2, 9, 5, 6, 7]]);
  ok('a broken record is left out', m.list.size === 2 && m.list.get('4,5,6').far === 2 && m.list.get('8,5,6').out.far === 2);
  ok('the record is lost but the blocks are not: the wall is simply where it is', (() => { const p = rig(restoreWorldSnapshot(structuredClone(captureWorldSnapshot(w)))); return !p.duilt.movers.isOut(p.world, 9, 10, 10) && census(p.world) === census(w); })());
  ok('it is a chunk somebody changed, so it is saved', w.getChunk(0, 0).touched);
  void mover;
}

// --- the secret door, as the land's generator puts it -------------------------------------------
for (const facing of [0, 1, 2, 3]) {
  const w = new World({ sizeX: SIZE, sizeZ: SIZE, height: HIGH });
  for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) for (let y = 0; y < 30; y++) w.setBlock(x, y, z, 3, { byHand: false });
  const door = secretDoor({ x: 15, y: 10, z: 15, facing });
  const [fx, fz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][facing];
  // A room before it and one behind, 3 high.
  for (let k = 1; k <= 4; k++) for (let a = -4; a <= 5; a++) for (let up = 0; up < 3; up++) for (const s of [1, -1]) {
    const x = 15 + fx * k * s + (fz ? a : 0), z = 15 + fz * k * s + (fx ? a : 0);
    w.setBlock(x, 10 + up, z, AIR, { byHand: false });
  }
  for (const c of door.cells) w.setBlock(c.x, c.y, c.z, c.id, { byHand: false });
  const n = census(w), shut = picture(w), g = rig(w);
  g.player.position = { x: 15.5 + fx * 3, y: 10, z: 15.5 + fz * 3 };
  ok(`facing ${facing}: no cell twice, 6 bookcases in the door, both levers near the Mover`, new Set(door.cells.map((c) => `${c.x},${c.y},${c.z}`)).size === door.cells.length && door.door.length === 6
    && groupOf(w, door.mover, 5).cells.length === 6 && leversNear(w, door.mover).length === 2);
  g.pullLever(g.hit(door.lever.x, door.lever.y, door.lever.z, { x: fx, y: 0, z: fz }));
  ok(`facing ${facing}: with no record, the first pull of the red book opens it`, door.door.every((c) => w.getBlock(c.x, c.y, c.z) === AIR) && census(w) === n && g.toasts.length === 0 && w.getBlock(door.door[0].x, 9, door.door[0].z) === BOOKCASE);
  g.rest();
  g.pullLever(g.hit(door.inner.x, door.inner.y, door.inner.z));
  ok(`facing ${facing}: the lever behind it shuts it again`, picture(w) === shut);
}
{
  let threw = 0;
  for (const o of [{ width: 4, height: 4 }, { height: 5 }, { frame: BOOKCASE }]) try { secretDoor({ x: 0, y: 9, z: 0, ...o }); } catch { threw++; }
  ok('a door that would not work is refused', threw === 3 && secretDoor({ x: 0, y: 9, z: 0, width: 3, height: 4 }).door.length === 12);
}

// --- the panel, the hint, placing ------------------------------------------------------------------
{
  const g = rig(), { mover } = wall(g.world), w = g.world;
  let s = g.moverState(mover);
  ok('the panel says how far, which way and what moves', s.far === 2 && s.way === 'Pushes east.' && s.max === 4 && !s.out && /4 x Bookcase/.test(s.line));
  ok('it is set to 4', g.setMover(mover, { far: 4 }) && g.moverState(mover).far === 4 && !g.setMover(mover, { far: 5 }));
  g.setMover(mover, { push: true }); g.rest();
  s = g.moverState(mover);
  ok('Push from the panel moves it 4, and out it is not changed', w.getBlock(14, 10, 10) === BOOKCASE && s.out && /4 blocks out/.test(s.line) && !g.setMover(mover, { far: 1 }) && !g.setMover(mover, { turn: true }) && w.getBlock(9, 10, 10) === moverFor(1));
  g.setMover(mover, { push: true }); g.rest();
  g.setMover(mover, { turn: true });
  ok('Turn it keeps how far', w.getBlock(9, 10, 10) === moverFor(2) && g.moverState(mover).far === 4 && g.moverState(mover).way === 'Pushes south.');
  g.duilt.sandbox = false; g.duilt.territory.contains = () => false;
  ok('outside your land it is switched, not set', !g.moverState(mover).mine && !g.setMover(mover, { far: 1 }));
  ok('hints name the thing and what a tap does', /^Mover · /.test(g.moverHint(g.hit(9, 10, 10))) && /^Lever · /.test(g.moverHint(g.hit(9, 10, 12))));
  ok('put against a face it pushes into that block', [[0, 0, 1, 0], [-1, 0, 0, 1], [0, 0, -1, 2], [1, 0, 0, 3], [0, -1, 0, 4], [0, 1, 0, 5]].every(([x, y, z, p]) => g.moverAgainst({ x, y, z }) === moverFor(p)));
}

// --- how it is drawn ---------------------------------------------------------------------------------
{
  const g = rig(), { mover } = wall(g.world, { w: 3, h: 3 }), w = g.world, view = g.moverView;
  g.switchMover(mover);
  const s = view.slides[0], x0 = s.group.position.x;
  ok('the slide starts where the wall was and is drawn as blocks', s.group.children.length >= 1 && view.busy(13, 10, 10) && w.veil.length === 9);
  const mesher = new ChunkMesher(new THREE.Scene()), chunk = w.getChunk(0, 0);
  const at = (cx, cy, cz) => mesher.padded[(cy + 1) * 18 * 18 + (cz + 1) * 18 + cx + 1];
  mesher.rebuild(w, chunk);
  ok('the ground is drawn without the blocks that are on their way', at(13, 10, 10) === AIR && at(9, 10, 10) === moverFor(1) && w.getBlock(13, 10, 10) === BOOKCASE);
  g.tickMovers(SLIDE_SECONDS / 2);
  const half = s.group.position.x;
  g.tickMovers(SLIDE_SECONDS);
  ok('half way at half time, and at the end the ground draws them', Math.abs(half - x0 - 1.5) < 0.01 && !view.slides.length && w.veil === null);
  mesher.rebuild(w, chunk);
  ok('and then they are in it', at(13, 10, 10) === BOOKCASE);
  ok('it starts and stops gently', glide(0) === 0 && glide(1) === 1 && glide(0.5) === 0.5 && glide(0.1) < 0.1 && glide(0.9) > 0.9);
  g.switchMover(mover);
  view.pullBook(5, 5, 5, { x: 0, y: 0, z: 1 });
  view.clear();
  ok('cleared with the world', !view.slides.length && !view.books.length && view.scene.children.length === 0);
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
