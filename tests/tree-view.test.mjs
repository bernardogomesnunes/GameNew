// MINI-4/6/8: the tree close-up draws the world's real tree (3 to 8 logs, its
// real leaf cells, true world positions), chop order top log down, crack,
// fall, axe swing, a camera that frames the whole tree and the lit log; the
// world scan that finds the tree; the machine that hides and restores its blocks.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TreeView, plainTree, SWING_SECONDS, FALL_SECONDS } from '../src/render/TreeView.js';
import { TreeMachine } from '../src/render/TreeMachine.js';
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

check('meshes: logs + canopy + crack + 2 axe, all removed on end', () => {
  const { view, scene } = setup();
  const before = meshes(scene);
  view.start(K, TREE);
  assert.equal(meshes(scene) - before, 8, `${meshes(scene) - before} meshes`);
  chop(view); view.hit(); view.update(0.1);
  assert.equal(meshes(scene) - before, 8, 'still 8 after a crack and a fall');
  view.end();
  assert.equal(meshes(scene), before);
  assert.equal(view.active, false);
});

check('the camera stands still, 2 up and 8 back of the tree (9.5 on portrait), and looks at it', () => {
  const { view, camera } = setup(16 / 9);
  view.start(K, TREE); view.update(0.016);
  const look = new THREE.Vector3(base.x + 0.5, base.y + 2.2, base.z + 0.5);
  assert.ok(Math.abs(camera.position.y - (look.y + 2)) < 1e-6 && Math.abs(camera.position.z - (look.z + 8)) < 1e-6);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  assert.ok(dir.dot(look.clone().sub(camera.position).normalize()) > 0.999);
  const tall = setup(0.5); tall.view.start(K, TREE); tall.view.update(0.016);
  assert.ok(Math.abs(tall.camera.position.z - look.z - 9.5) < 1e-6, 'further back on a portrait screen');
});

check('the whole tree and the lit log are on screen on 390x780 and 1280x720, above the bar, for 3 to 8 logs', () => {
  for (const n of [3, 4, 5, 6, 7, 8]) {
    for (const [w, h] of [[390, 780], [1280, 720]]) {
      const { view, camera } = setup(w / h);
      camera.fov = 75; camera.updateProjectionMatrix();
      const t = plainTree(10, 5, 20, n);
      view.start(K, t);
      const barTop = h - 230;   // the bar is about 230 px at most; corners of every leaf and log cell
      const corners = [];
      for (const c of [...t.leaves, ...t.logs]) for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) corners.push(new THREE.Vector3(c.x + i, c.y + j, c.z + k));
      for (let step = 0; step < n; step++) {
        view.update(0.016);
        camera.updateMatrixWorld(true);
        for (const p of [...corners, view.litCentre(new THREE.Vector3())]) {
          const q = p.clone().project(camera), px = (q.x + 1) / 2 * w, py = (1 - q.y) / 2 * h;
          assert.ok(px >= 0 && px <= w && py >= 0 && py <= barTop, `${n} logs ${w}x${h} point ${p.toArray()} at ${px | 0},${py | 0}`);
        }
        if (step < n - 1) chop(view);
      }
    }
  }
});

check('the camera does not move as the logs fall', () => {
  const { view, camera } = setup();
  view.start(K, TREE); view.update(0.016);
  const at = camera.position.clone();
  while (!view.done) chop(view);
  view.update(2);
  assert.ok(camera.position.distanceTo(at) < 1e-9);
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

check('the canopy fades while it hides the top log and drops with that log, not later', () => {
  const { view } = setup();
  view.start(K, TREE);
  view.update(1);
  assert.ok(view.canopy.material.opacity < 0.5, `faded over the lit top log: ${view.canopy.material.opacity}`);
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

check('log and leaf colours follow the tree wood', () => {
  for (const [wood, log, leaf] of [['oak', 0x93704c, 0x5dab45], ['white', 0xe4dfd4, 0xc6dc80], ['dark', 0x553826, 0x2f6a3a]]) {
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

check('a round hides the tree, every real save still stores it intact, Leave and end restore it, hiding is no player edit', () => {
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
    const ctx = { world: w, remesh: () => remeshed++, hiding: false, restore: TreeMachine.prototype.restore, view: { end() {} }, bar: { hide() {} } };
    TreeMachine.prototype.hide.call(ctx, t);
    assert.ok(ids(w, t).every((b) => b === 0), 'hidden in the world while open');
    assert.equal(chunk.touched, false, 'hiding is not a player edit');
    assert.ok(stored(w.serialize(), w, t).every((b, i) => b === before[i]), 'World.serialize stores the original blocks');
    const snap = captureWorldSnapshot(w);
    assert.deepEqual(snap.chunks.find((c) => c.cx === 0 && c.cz === 0).data.length, 16 * 32 * 16);
    const snapBlocks = snap.chunks.find((c) => c.cx === 0 && c.cz === 0).data;
    assert.ok([...t.logs, ...t.leaves].every((c, i) => snapBlocks[(c.y * 16 + c.z) * 16 + c.x] === before[i]), 'the local save snapshot stores the original blocks');
    assert.ok(ids(w, t).every((b) => b === 0), 'saving did not change the live world');
    // Leave mid-round and Leave on the result card both call end().
    if (how === 'leave') TreeMachine.prototype.end.call(ctx); else TreeMachine.prototype.restore.call(ctx);
    assert.deepEqual(ids(w, t), before, `${how}: every block back`);
    assert.equal(chunk.touched, false, 'restoring is no player edit');
    assert.equal(w.hidden.size, 0);
    TreeMachine.prototype.end.call(ctx);
    assert.equal(remeshed, 2, 'one remesh to hide, one to restore');
    assert.deepEqual(ids(w, t), before, 'a second restore changes nothing');
  }
});

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
