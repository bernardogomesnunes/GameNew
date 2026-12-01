// MINI-4/MINI-6: the tree close-up: a plain 4 log trunk in the stated cells,
// the world's canopy, chop order, crack, fall, axe swing, and a camera that
// frames the whole tree and the lit log.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TreeView, TREE_CELLS, CANOPY_CELLS, SWING_SECONDS, FALL_SECONDS } from '../src/render/TreeView.js';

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

check('4 logs stand in a straight trunk, no branches', () => {
  const { view } = setup();
  view.start(K, AT);
  const cells = view.logs.map((m) => [m.position.x - base.x - 0.5, m.position.y - base.y - 0.5, m.position.z - base.z - 0.5].join());
  assert.equal(view.logs.length, 4);
  assert.deepEqual(new Set(cells), new Set(['0,0,0', '0,1,0', '0,2,0', '0,3,0']));
});

check('the canopy has the shape of the world trees: 5x5 without corners at y 2 to 4, 3x3 at y 5', () => {
  const rows = (y) => CANOPY_CELLS.filter((c) => c.y === y).length;
  assert.deepEqual([2, 3, 4, 5].map(rows), [20, 20, 21, 9]);
  assert.ok(CANOPY_CELLS.every((c) => !(c.x === 0 && c.z === 0 && c.y <= 3)), 'the trunk cells hold logs, not leaves');
  assert.ok(CANOPY_CELLS.every((c) => !(Math.abs(c.x) === 2 && Math.abs(c.z) === 2)), 'no corners');
  assert.ok(CANOPY_CELLS.every((c) => c.y !== 5 || (Math.abs(c.x) <= 1 && Math.abs(c.z) <= 1)));
});

check('chop order: the trunk from the top log down to the bottom log', () => {
  assert.deepEqual(TREE_CELLS.map((c) => `${c.x},${c.y}`), ['0,3', '0,2', '0,1', '0,0']);
  const { view } = setup();
  view.start(K, AT);
  const order = [];
  while (!view.done) { order.push(view.litCell); chop(view); }
  assert.deepEqual(order, TREE_CELLS);
  assert.equal(view.litCell, null);
});

check('at most 8 meshes, all removed on end', () => {
  const { view, scene } = setup();
  const before = meshes(scene);
  view.start(K, AT);
  assert.ok(meshes(scene) - before <= 8, `${meshes(scene) - before} meshes`);
  chop(view); view.hit(); view.update(0.1);
  assert.ok(meshes(scene) - before <= 8, 'still at most 8 after a crack and a fall');
  view.end();
  assert.equal(meshes(scene), before);
  assert.equal(view.active, false);
});

check('the camera stands still, 2 up and 8 back of the tree (9.5 on portrait), and looks at it', () => {
  const { view, camera } = setup(16 / 9);
  view.start(K, AT); view.update(0.016);
  const look = new THREE.Vector3(base.x + 0.5, base.y + 2.2, base.z + 0.5);
  assert.ok(Math.abs(camera.position.y - (look.y + 2)) < 1e-6 && Math.abs(camera.position.z - (look.z + 8)) < 1e-6);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  assert.ok(dir.dot(look.clone().sub(camera.position).normalize()) > 0.999);
  const tall = setup(0.5); tall.view.start(K, AT); tall.view.update(0.016);
  assert.ok(Math.abs(tall.camera.position.z - look.z - 9.5) < 1e-6, 'further back on a portrait screen');
});

check('the whole tree and the lit log are on screen on 390x780 and 1280x720, above the bar', () => {
  for (const [w, h] of [[390, 780], [1280, 720]]) {
    const { view, camera } = setup(w / h);
    camera.fov = 75; camera.updateProjectionMatrix();
    view.start(K, AT);
    const barTop = h - 230;   // the bar is about 230 px at most; corners of every leaf and log cell
    const corners = [];
    for (const c of [...CANOPY_CELLS, ...TREE_CELLS]) for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) corners.push(new THREE.Vector3(base.x + c.x + i, base.y + c.y + j, base.z + c.z + k));
    for (let step = 0; step < 4; step++) {
      view.update(0.016);
      camera.updateMatrixWorld(true);
      for (const p of [...corners, view.litCentre(new THREE.Vector3())]) {
        const q = p.clone().project(camera), px = (q.x + 1) / 2 * w, py = (1 - q.y) / 2 * h;
        assert.ok(px >= 0 && px <= w && py >= 0 && py <= barTop, `${w}x${h} point ${p.toArray()} at ${px | 0},${py | 0}`);
      }
      if (step < 3) chop(view);
    }
  }
});

check('the camera does not move as the logs fall', () => {
  const { view, camera } = setup();
  view.start(K, AT); view.update(0.016);
  const at = camera.position.clone();
  while (!view.done) chop(view);
  view.update(2);
  assert.ok(camera.position.distanceTo(at) < 1e-9);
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
  assert.equal(view.remaining, 3);
  view.update(FALL_SECONDS / 2);
  assert.ok(view.logs[0].visible && view.logs[0].material.opacity < 1 && view.logs[0].position.y < base.y + 3.5, 'falling and fading');
  view.update(FALL_SECONDS);
  assert.equal(view.logs[0].visible, false, 'gone after the fall');
});

check('a Dragon Axe takes 1 hit a block, 4 in all; a Stone Axe takes 8', () => {
  const a = setup().view; a.start(K, AT);
  let n = 0;
  while (!a.done) { chop(a, 1); n++; }
  assert.equal(n, 4);
  const b = setup().view; b.start(K, AT);
  n = 0;
  while (!b.done) { b.hit(); b.update(SWING_SECONDS + 0.01); n++; }
  assert.equal(n, 8);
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

check('the canopy fades while it hides the top log and drops with that log, not later', () => {
  const { view } = setup();
  view.start(K, AT);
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
  view.start(K, AT); view.update(2);
  camera.updateMatrixWorld(true);
  const ray = (target) => new THREE.Raycaster(camera.position.clone(), target.clone().sub(camera.position).normalize());
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 0.5, base.y + 0.5, base.z + 0.5))), true, 'trunk');
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 0.5, base.y + 5.5, base.z + 0.5))), false, 'canopy only');
  assert.equal(view.pickLog(ray(new THREE.Vector3(base.x + 6.5, base.y + 8, base.z + 0.5))), false, 'sky');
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
