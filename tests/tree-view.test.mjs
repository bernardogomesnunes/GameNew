// MINI-4: the tree close-up: 10 logs in the stated cells, chop order, canopy,
// crack, fall, axe swing, and a camera that follows the lit block.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TreeView, TREE_CELLS, SWING_SECONDS, FALL_SECONDS } from '../src/render/TreeView.js';

let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.stack.split('\n').slice(0, 3).join('\n  ')); } };
const meshes = (scene) => { let n = 0; scene.traverse((o) => { if (o.isMesh) n++; }); return n; };
function setup(aspect = 1, wood = 'oak') {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, aspect, 0.05, 500);
  return { scene, camera, view: new TreeView({ scene, camera, wood }) };
}
const AT = { x: 10, y: 4, z: 20 }, K = '10,4,20';
const base = { x: 10, y: 5, z: 20 };
/** Hits the lit log until it falls, letting each swing finish. */
function chop(view, hitsEach = 2) {
  view.setHitsPerBlock(hitsEach);
  let r;
  for (let i = 0; i < hitsEach; i++) { r = view.hit(); assert.equal(r.ok, true); view.update(SWING_SECONDS + 0.01); }
  return r;
}

check('10 logs stand in the stated cells', () => {
  const { view } = setup();
  view.start(K, AT);
  const cells = view.logs.map((m) => [m.position.x - base.x - 0.5, m.position.y - base.y - 0.5, m.position.z - base.z - 0.5].join());
  const want = new Set(['0,0,0', '0,1,0', '0,2,0', '0,3,0', '0,4,0', '0,5,0', '-1,4,0', '-2,4,0', '1,5,0', '2,5,0']);
  assert.equal(view.logs.length, 10);
  assert.deepEqual(new Set(cells), want);
});

check('chop order: east branch tip first, west branch tip, then the trunk top down', () => {
  assert.deepEqual(TREE_CELLS.map((c) => `${c.x},${c.y}`), ['2,5', '1,5', '-2,4', '-1,4', '0,5', '0,4', '0,3', '0,2', '0,1', '0,0']);
  const { view } = setup();
  view.start(K, AT);
  const order = [];
  while (!view.done) { order.push(view.litCell); chop(view); }
  assert.deepEqual(order, TREE_CELLS);
  assert.equal(view.litCell, null);
});

check('at most 14 meshes, all removed on end', () => {
  const { view, scene } = setup();
  const before = meshes(scene);
  view.start(K, AT);
  assert.ok(meshes(scene) - before <= 14, `${meshes(scene) - before} meshes`);
  chop(view); view.hit(); view.update(0.1);
  assert.ok(meshes(scene) - before <= 14, 'still at most 14 after a crack and a fall');
  view.end();
  assert.equal(meshes(scene), before);
  assert.equal(view.active, false);
});

check('the camera is 3 up and 6 back of the lit block and looks at it; portrait stands further back', () => {
  const { view, camera } = setup();
  view.start(K, AT); view.update(0.016);
  const lit = new THREE.Vector3(base.x + 2.5, base.y + 5.5, base.z + 0.5);
  assert.ok(Math.abs(camera.position.y - (lit.y + 3)) < 1e-6 && Math.abs(camera.position.z - (lit.z + 6)) < 1e-6);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  assert.ok(dir.dot(lit.clone().sub(camera.position).normalize()) > 0.999);
  const tall = setup(0.5); tall.view.start(K, AT); tall.view.update(0.016);
  assert.ok(tall.camera.position.z - lit.z > 6, 'further back on a portrait screen');
});

check('the camera follows the lit block down the tree', () => {
  const { view, camera } = setup();
  view.start(K, AT);
  const y0 = camera.position.y;
  while (!view.done) chop(view);
  view.update(2);
  assert.ok(camera.position.y < y0 - 4, `camera lowered from ${y0} to ${camera.position.y}`);
  const foot = new THREE.Vector3(base.x + 0.5, base.y + 0.5, base.z + 0.5), dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  assert.ok(dir.dot(foot.sub(camera.position).normalize()) > 0.999, 'ends looking at the stump');
});

check('a Stone Axe takes 2 hits a block, the first cracks, the last drops it', () => {
  const { view } = setup();
  view.start(K, AT);
  let r = view.hit();
  assert.deepEqual([r.ok, r.hits, r.need, r.felled], [true, 1, 2, false]);
  assert.equal(view.crackView.mesh.visible, true, 'cracked');
  assert.equal(view.logs[0].visible, true);
  view.update(SWING_SECONDS + 0.01);
  r = view.hit();
  assert.deepEqual([r.ok, r.felled], [true, true]);
  assert.equal(view.crackView.mesh.visible, false, 'crack leaves with the block');
  assert.equal(view.remaining, 9);
  view.update(FALL_SECONDS / 2);
  assert.ok(view.logs[0].visible && view.logs[0].material.opacity < 1 && view.logs[0].position.y < base.y + 5.5, 'falling and fading');
  view.update(FALL_SECONDS);
  assert.equal(view.logs[0].visible, false, 'gone after the fall');
});

check('a Dragon Axe takes 1 hit a block, 10 in all; a Stone Axe takes 20', () => {
  const a = setup().view; a.start(K, AT);
  let n = 0;
  while (!a.done) { chop(a, 1); n++; }
  assert.equal(n, 10);
  const b = setup().view; b.start(K, AT);
  n = 0;
  while (!b.done) { b.hit(); b.update(SWING_SECONDS + 0.01); n++; }
  assert.equal(n, 20);
});

check('taps during a swing are ignored, and none count after the last log', () => {
  const { view } = setup();
  view.start(K, AT);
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
  view.start(K, AT);
  view.hit(); view.update(0.3);
  view.setHitsPerBlock(1);
  assert.equal(view.hit().felled, true, 'one more hit fells a half-cut log');
});

check('the canopy drops with the top trunk block, not before', () => {
  const { view } = setup();
  view.start(K, AT);
  for (let i = 0; i < 4; i++) chop(view);
  view.update(1);
  assert.equal(view.canopy.visible, true, 'branches down, canopy stays');
  chop(view);
  view.update(FALL_SECONDS / 2);
  assert.ok(view.canopy.material.opacity < 1 && view.canopy.position.y < 0);
  view.update(FALL_SECONDS);
  assert.equal(view.canopy.visible, false);
});

check('only logs are targets: a ray at a leaf or the sky picks nothing', () => {
  const { view, camera } = setup();
  view.start(K, AT); view.update(2);
  camera.updateMatrixWorld(true);
  const ray = (target) => new THREE.Raycaster(camera.position.clone(), target.clone().sub(camera.position).normalize());
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 0.5, base.y + 2.5, base.z + 0.5))), true, 'trunk');
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 0.5, base.y + 7.5, base.z + 0.5))), false, 'canopy only');
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 6.5, base.y + 9, base.z + 0.5))), false, 'sky');
});

check('log and leaf colours follow the forest wood', () => {
  for (const [wood, log, leaf] of [['oak', 0x93704c, 0x5dab45], ['white', 0xe4dfd4, 0xc6dc80], ['dark', 0x553826, 0x2f6a3a]]) {
    const { view } = setup(1, wood); view.start(K, AT);
    assert.equal(view.logs[0].material.color.getHex(), log);
    assert.equal(view.canopy.material.color.getHex(), leaf);
  }
});

check('start again replaces the tree; no meshes pile up', () => {
  const { view, scene } = setup();
  view.start(K, AT); const n = meshes(scene);
  view.start(K, AT);
  assert.equal(meshes(scene), n);
});

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
