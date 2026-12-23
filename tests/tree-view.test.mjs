// MINI-4/6/8/14: the tree picture draws the world's real tree (3 to 8 logs, its
// real leaf cells, true world positions), chop order top log down, crack,
// fall, axe swing, the aim notch, the last log tipping behind a stump, the
// canopy sway; the world scan that finds the tree; the shell's hide and
// restore of its blocks. The camera is the shell's (tests/building-game.test.mjs).
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BLOCKS_BY_ID } from '../src/config/blocks.js';
import { TreeView, plainTree, SWING_SECONDS, FALL_SECONDS, TIP_SECONDS, SWAY, SWAY_SECONDS, STUMP_HEIGHT } from '../src/render/TreeView.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { forestTree } from '../src/game/GameStructures.js';
import { World, rleDecode } from '../src/world/World.js';
import { captureWorldSnapshot } from '../src/storage/WorldSnapshot.js';

let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.stack.split('\n').slice(0, 3).join('\n  ')); } };
const meshes = (scene) => { let n = 0; scene.traverse((o) => { if (o.isMesh) n++; }); return n; };
function setup(aspect = 1, wood = 'oak') {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, aspect, 0.05, 500);
  return { scene, camera, view: new TreeView({ scene, camera, wood }) };
}
const TREE = plainTree(10, 5, 20, 4), K = '10,5,20';
const base = { x: 10, y: 5, z: 20 };
const TREE_CELLS = TREE.logs;
/** Hits the lit log until it falls, letting each swing finish. */
function chop(view, hitsEach = 2) {
  view.setHitsPerBlock(hitsEach);
  let r;
  for (let i = 0; i < hitsEach; i++) { r = view.hit(); assert.equal(r.ok, true); view.update(SWING_SECONDS + 0.01); }
  return r;
}

check('the logs stand at the real cells: 3 to 8 logs, one mesh each, at their world positions', () => {
  for (const n of [3, 4, 5, 6, 8]) {
    const { view } = setup();
    const t = plainTree(7, 12, -3, n);
    view.start(K, t);
    assert.equal(view.logs.length, n);
    const cells = view.logs.map((m) => [m.position.x - 0.5, m.position.y - 0.5, m.position.z - 0.5].join());
    assert.deepEqual(cells, t.logs.map((c) => [c.x, c.y, c.z].join()), `${n} logs, top first`);
    assert.equal(view.remaining, n);
  }
});

check('an odd real tree is drawn as it stands: a leaf at x 13 is in the canopy, one at x 8 is gone', () => {
  const t = plainTree(10, 5, 20, 5);
  t.leaves = t.leaves.filter((c) => !(c.x === 8 && c.y === 8)).concat([{ x: 13, y: 9, z: 20 }]);
  const { view } = setup();
  view.start(K, t);
  const pos = view.canopy.geometry.getAttribute('position');
  let maxX = -Infinity;
  for (let i = 0; i < pos.count; i++) maxX = Math.max(maxX, pos.getX(i));
  assert.equal(maxX, 14);
  assert.ok(pos.count > 0);
});

check('the leaf cells are the world tree shape: 5x5 without corners over 3 rows, 3x3 on top', () => {
  const rows = (y) => TREE.leaves.filter((c) => c.y === y).length;
  assert.deepEqual([7, 8, 9, 10].map(rows), [20, 20, 21, 9]);
  assert.ok(TREE.leaves.every((c) => !(c.x === 10 && c.z === 20 && c.y <= 8)), 'the trunk cells hold logs, not leaves');
});

check('chop order: the trunk from the top log down to the bottom log', () => {
  assert.deepEqual(TREE_CELLS.map((c) => c.y), [8, 7, 6, 5]);
  const { view } = setup();
  view.start(K, TREE);
  const order = [];
  while (!view.done) { order.push(view.litCell); chop(view); }
  assert.deepEqual(order, TREE_CELLS);
  assert.equal(view.litCell, null);
});

check('meshes: logs + canopy + notch + target frame + stump + shadow + crack, all removed on end', () => {
  const { view, scene } = setup();
  const before = meshes(scene);
  view.start(K, TREE);
  assert.equal(meshes(scene) - before, 10, `${meshes(scene) - before} meshes`);
  chop(view); view.hit(); view.update(0.1);
  assert.equal(meshes(scene) - before, 10, 'still 10 after a crack and a fall');
  view.end();
  assert.equal(meshes(scene), before);
  assert.equal(view.active, false);
});

check('the view leaves the camera to the shell: it never moves it', () => {
  const { view, camera } = setup(16 / 9);
  camera.position.set(1, 2, 3);
  view.start(K, TREE);
  while (!view.done) chop(view);
  view.update(2);
  assert.deepEqual(camera.position.toArray(), [1, 2, 3]);
});

check('a Stone Axe takes 2 hits a block, the first cracks, the last drops it', () => {
  const { view } = setup();
  view.start(K, TREE);
  let r = view.hit();
  assert.deepEqual([r.ok, r.hits, r.need, r.felled], [true, 1, 2, false]);
  assert.equal(view.crackView.mesh.visible, true, 'cracked');
  assert.equal(view.logs[0].visible, true);
  view.update(SWING_SECONDS + 0.01);
  r = view.hit();
  assert.deepEqual([r.ok, r.felled], [true, true]);
  assert.equal(view.crackView.mesh.visible, false, 'crack leaves with the block');
  assert.equal(view.remaining, 3);
  view.update(FALL_SECONDS / 2);
  assert.ok(view.logs[0].visible && view.logs[0].material.opacity < 1 && view.logs[0].position.y < base.y + 3.5, 'falling and fading');
  view.update(FALL_SECONDS);
  assert.equal(view.logs[0].visible, false, 'gone after the fall');
});

check('a Dragon Axe takes 1 hit a log, a Stone Axe 2, whatever the log count', () => {
  for (const n of [3, 4, 5, 6, 7, 8]) {
    const a = setup().view; a.start(K, plainTree(10, 5, 20, n));
    let hits = 0;
    while (!a.done) { chop(a, 1); hits++; }
    assert.equal(hits, n);
    const b = setup().view; b.start(K, plainTree(10, 5, 20, n));
    hits = 0;
    while (!b.done) { b.hit(); b.update(SWING_SECONDS + 0.01); hits++; }
    assert.equal(hits, 2 * n);
  }
});

check('taps during a swing are ignored, and none count after the last log', () => {
  const { view } = setup();
  view.start(K, TREE);
  assert.equal(view.hit().ok, true);
  assert.equal(view.swinging, true);
  assert.equal(view.hit().ok, false, 'mid swing');
  assert.equal(view.hits[0], 1);
  view.update(SWING_SECONDS + 0.01);
  assert.equal(view.swinging, false);
  while (!view.done) { view.hit(); view.update(SWING_SECONDS + 0.01); }
  assert.equal(view.hit().ok, false);
});

check('hits already made stay when the hits per block change', () => {
  const { view } = setup();
  view.start(K, TREE);
  view.hit(); view.update(0.3);
  view.setHitsPerBlock(1);
  assert.equal(view.hit().felled, true, 'one more hit fells a half-cut log');
});

check('no leaf hangs between the camera and the trunk, the canopy is solid, and it drops with the top log, not later', () => {
  const { view } = setup();
  view.start(K, TREE);
  view.update(1);
  assert.equal(view.canopy.material.opacity, 1, 'solid, not a ghost');
  const pos = view.canopy.geometry.getAttribute('position'), top = TREE.logs[0];
  for (let i = 0; i < pos.count; i += 6) {
    // The middle of each face: none lies in front of the trunk at or below the top log's leaves.
    const mid = [0, 1, 2].map((a) => (pos.getComponent(i, a) + pos.getComponent(i + 2, a)) / 2);
    assert.ok(!(mid[2] > top.z + 1.01 && mid[0] > top.x - 0.99 && mid[0] < top.x + 1.99 && mid[1] < top.y + 1.99), `a leaf in the way at ${mid}`);
  }
  view.hit(); view.update(SWING_SECONDS + 0.01);
  assert.equal(view.canopy.visible, true, 'a cracked log keeps the canopy');
  view.hit();
  view.update(FALL_SECONDS / 2);
  assert.ok(view.canopy.material.opacity < 1 && view.canopy.position.y < 0, 'falling with the top log');
  view.update(FALL_SECONDS);
  assert.equal(view.canopy.visible, false);
  assert.equal(view.logs[1].visible, true, 'the next log stands in the open');
});

check('only logs are targets: a ray at a leaf or the sky picks nothing', () => {
  const { view, camera } = setup();
  view.start(K, TREE); view.update(2);
  camera.updateMatrixWorld(true);
  const ray = (target) => new THREE.Raycaster(camera.position.clone(), target.clone().sub(camera.position).normalize());
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 0.5, base.y + 0.5, base.z + 0.5))), true, 'trunk');
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 0.5, base.y + 5.5, base.z + 0.5))), false, 'canopy only');
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 6.5, base.y + 8, base.z + 0.5))), false, 'sky');
});

check('the notch sits on the lit log\'s camera side, moves down the trunk, and goes with the last log', () => {
  const { view } = setup();
  view.start(K, TREE); view.update(0.016);
  const at = (c) => [view.notch.position.x - 0.5, view.notch.position.y - 0.5, view.notch.position.z - 1.03].map((v) => Math.round(v * 100) / 100);
  assert.deepEqual(at(), [10, 8, 20], 'on the top log, +z face');
  assert.equal(view.notch.visible, true);
  chop(view); view.update(0.016);
  assert.deepEqual(at(), [10, 7, 20], 'on the next log');
  while (!view.done) chop(view);
  view.update(0.016);
  assert.equal(view.notch.visible, false);
});

check('a notch hit counts double: 1 fells a log with a Stone Axe, and a Dragon Axe log still takes 1', () => {
  const { view } = setup();
  view.start(K, TREE);
  let r = view.hit(2);
  assert.deepEqual([r.ok, r.hits, r.need, r.felled, r.notch], [true, 2, 2, true, true]);
  view.update(SWING_SECONDS + 0.01);
  r = view.hit(1);
  assert.deepEqual([r.hits, r.felled, r.notch], [1, false, false]);
  view.update(SWING_SECONDS + 0.01);
  r = view.hit(2);
  assert.equal(r.felled, true, 'a plain hit and a notch hit fell it');
  view.setHitsPerBlock(1);
  view.update(SWING_SECONDS + 0.01);
  assert.equal(view.hit(2).felled, true);
});

check('progress counts each log by its hits over the hits it takes, and is 1 at the end', () => {
  const { view } = setup();
  view.start(K, TREE);
  assert.equal(view.progress, 0);
  view.hit(1); view.update(0.3);
  assert.equal(view.progress, 0.125, '1 of 8 hits');
  view.hit(1); view.update(0.3);
  assert.equal(view.progress, 0.25);
  while (!view.done) chop(view);
  assert.equal(view.progress, 1);
});

check('the last log tips away behind a 0.3 block stump and lies there; the others drop', () => {
  const { view } = setup();
  view.start(K, TREE);
  assert.equal(view.stump.visible, false, 'no stump while the tree stands');
  for (let i = 0; i < 3; i++) chop(view);
  assert.equal(view.stump.visible, false, 'not before the last log');
  chop(view);
  assert.equal(view.stump.visible, true);
  assert.ok((view.stump.geometry.computeBoundingBox(), Math.abs(view.stump.geometry.boundingBox.max.y - STUMP_HEIGHT / 2) < 1e-6) && view.stump.position.y === base.y + STUMP_HEIGHT / 2);
  const m = view.logs[3];
  view.update(TIP_SECONDS / 2);
  assert.ok(m.rotation.x < -0.1 && m.rotation.x > -Math.PI / 2 + 0.01, `tipping: ${m.rotation.x}`);
  assert.equal(view.settled, false, 'not settled mid-tip');
  view.update(TIP_SECONDS);
  assert.ok(Math.abs(m.rotation.x + Math.PI / 2) < 1e-9, 'flat');
  assert.ok(Math.abs(m.position.y - (base.y + 0.5)) < 1e-9 && Math.abs(m.position.z - (base.z - 0.5)) < 1e-9, 'lies behind the stump, on the ground');
  assert.equal(m.visible, true, 'the trunk stays until Leave');
  assert.equal(view.settled, true);
  assert.ok(TIP_SECONDS > FALL_SECONDS && TIP_SECONDS === 0.6);
});

check('the canopy sways 0.05 blocks for 0.2 s on every hit and settles at 0', () => {
  const { view } = setup();
  view.start(K, TREE);
  assert.equal(view.canopy.position.x, 0);
  view.hit(); view.update(SWAY_SECONDS * 0.2);
  const x1 = Math.abs(view.canopy.position.x);
  assert.ok(x1 > 0 && x1 <= SWAY, `swaying: ${x1}`);
  let peak = 0;
  for (let t = 0; t < SWAY_SECONDS; t += 0.01) { view.update(0.01); peak = Math.max(peak, Math.abs(view.canopy.position.x)); }
  assert.ok(peak <= SWAY + 1e-9);
  view.update(0.05);
  assert.equal(view.canopy.position.x, 0, 'still again');
  assert.equal(SWAY, 0.05);
});

check('the lit log squashes under a hit and is back to full size after', () => {
  const { view } = setup();
  view.start(K, TREE);
  view.hit(); view.update(0.03);
  assert.ok(view.logs[0].scale.y < 1 && view.logs[0].scale.x > 1);
  view.update(0.3);
  assert.deepEqual(view.logs[0].scale.toArray(), [1, 1, 1]);
});

check('end disposes every geometry and material the view made', () => {
  const { view, scene } = setup();
  let geos = 0, mats = 0;
  view.start(K, TREE);
  const orig = [];
  view.group.traverse((o) => { if (o.isMesh) { orig.push(o); o.geometry.addEventListener('dispose', () => geos++); for (const m of [o.material].flat()) m.addEventListener('dispose', () => mats++); } });
  view.end();
  assert.ok(geos >= 6 && mats >= 8, `${geos} geometries and ${mats} materials disposed`);
  assert.equal(meshes(scene), 0);
});

check('log and leaf colours follow the tree wood', () => {
  for (const [wood, log, leaf] of [['oak', 4, 5], ['white', 41, 42], ['dark', 43, 44]].map(([w, l, f]) => [w, BLOCKS_BY_ID.get(l).color, BLOCKS_BY_ID.get(f).color])) {
    const { view } = setup(1, 'oak'); view.start(K, plainTree(10, 5, 20, 4, wood));
    assert.equal(view.logs[0].material.color.getHex(), log);
    assert.equal(view.canopy.material.color.getHex(), leaf);
  }
});

check('start again replaces the tree; no meshes pile up', () => {
  const { view, scene } = setup();
  view.start(K, TREE); const n = meshes(scene);
  view.start(K, TREE);
  assert.equal(meshes(scene), n);
});

// ---- the world scan and the machine's hide and restore, on a plain block map.
function fakeWorld() {
  const m = new Map();
  const w = { m, sets: [], getBlock: (x, y, z) => m.get(`${x},${y},${z}`) ?? 0,
    setBlock(x, y, z, id, opts = {}) { const prev = w.getBlock(x, y, z); if (id) m.set(`${x},${y},${z}`, id); else m.delete(`${x},${y},${z}`); w.sets.push([x, y, z, id, opts.byHand]); return prev; } };
  return w;
}
function plant(w, x, y, z, n, log = 4, leaf = 5) {
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) w.setBlock(x + dx, y - 1, z + dz, 2);
  const t = plainTree(x, y, z, n);
  for (const c of t.logs) w.setBlock(c.x, c.y, c.z, log);
  for (const c of t.leaves) w.setBlock(c.x, c.y, c.z, leaf);
  w.sets.length = 0;
  return t;
}
const REGION = { minX: 0, maxX: 30, minY: 0, maxY: 30, minZ: 0, maxZ: 30 };

check('forestTree finds the real tree: its logs top first and its leaves, 3 to 8 logs', () => {
  for (const n of [3, 4, 5, 6, 7, 8]) {
    const w = fakeWorld(), t = plant(w, 10, 5, 10, n);
    const f = forestTree(w, REGION, 'oak', null);
    assert.deepEqual([f.x, f.y, f.z, f.wood], [10, 5, 10, 'oak']);
    assert.deepEqual(f.logs, t.logs);
    assert.equal(f.leaves.length, t.leaves.length);
  }
});

check('forestTree takes the tree nearest the player and prefers the forest wood', () => {
  const w = fakeWorld();
  plant(w, 4, 5, 4, 4); plant(w, 24, 5, 24, 5);
  assert.equal(forestTree(w, REGION, 'oak', { x: 23, y: 6, z: 23 }).x, 24, 'near the second');
  assert.equal(forestTree(w, REGION, 'oak', { x: 3, y: 6, z: 3 }).x, 4, 'near the first');
  plant(w, 14, 5, 14, 4, 43, 44);   // a dark tree
  const f = forestTree(w, REGION, 'dark', { x: 3, y: 6, z: 3 });
  assert.deepEqual([f.x, f.wood], [14, 'dark'], 'the forest wood wins over a nearer oak');
});

check('forestTree ignores log pillars with no leaves, 2 logs and 9 logs, and finds nothing in an empty region', () => {
  const w = fakeWorld();
  for (let i = 0; i < 5; i++) w.setBlock(5, 5 + i, 5, 4);   // a pillar, no crown
  plant(w, 12, 5, 12, 2); plant(w, 20, 5, 20, 9);
  assert.equal(forestTree(w, REGION, 'oak', null), null);
  assert.equal(forestTree(fakeWorld(), REGION, 'oak', null), null);
});

check('a round hides the tree, every real save still stores it intact, Leave and the end restore it, hiding is no player edit', () => {
  const ids = (w, t) => [...t.logs, ...t.leaves].map((c) => w.getBlock(c.x, c.y, c.z));
  const stored = (data, w, t) => {
    const chunk = data.chunks.find((c) => c.cx === 0 && c.cz === 0);
    const blocks = rleDecode(chunk.rle, 16 * w.height * 16);
    return [...t.logs, ...t.leaves].map((c) => blocks[(c.y * 16 + c.z) * 16 + c.x]);
  };
  for (const how of ['leave', 'restore']) {
    const w = new World({ sizeX: 32, sizeZ: 32, height: 32 });
    const t = plainTree(10, 5, 10, 5);
    for (const c of t.logs) w.setBlock(c.x, c.y, c.z, 4);
    for (const c of t.leaves) w.setBlock(c.x, c.y, c.z, 5);
    const before = ids(w, t);
    const chunk = w.getChunk(0, 0);
    chunk.touched = false;
    let remeshed = 0;
    const shell = new BuildingGame({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), game: { handWork: {} }, world: w, remesh: () => remeshed++, makeBar: () => ({ el: {}, hide() {} }) });
    shell.hide([...t.logs, ...t.leaves]);
    assert.ok(ids(w, t).every((b) => b === 0), 'hidden in the world while open');
    assert.equal(chunk.touched, false, 'hiding is not a player edit');
    assert.ok(stored(w.serialize(), w, t).every((b, i) => b === before[i]), 'World.serialize stores the original blocks');
    const snap = captureWorldSnapshot(w);
    assert.deepEqual(snap.chunks.find((c) => c.cx === 0 && c.cz === 0).data.length, 16 * 32 * 16);
    const snapBlocks = snap.chunks.find((c) => c.cx === 0 && c.cz === 0).data;
    assert.ok([...t.logs, ...t.leaves].every((c, i) => snapBlocks[(c.y * 16 + c.z) * 16 + c.x] === before[i]), 'the local save snapshot stores the original blocks');
    assert.ok(ids(w, t).every((b) => b === 0), 'saving did not change the live world');
    // Leave mid-round and Leave on the result card both call end().
    if (how === 'leave') shell.end(); else shell.release();
    assert.deepEqual(ids(w, t), before, `${how}: every block back`);
    assert.equal(chunk.touched, false, 'restoring is no player edit');
    assert.equal(w.hidden.size, 0);
    shell.end();
    assert.equal(remeshed, 2, 'one remesh to hide, one to restore');
    assert.deepEqual(ids(w, t), before, 'a second restore changes nothing');
  }
});

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
