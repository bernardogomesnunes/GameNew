// MINI-2: the soil close-up. Camera, stage by time, mesh count, cleanup.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SoilView, DROP_SECONDS, GROW_SECONDS, PULL_SECONDS } from '../src/render/SoilView.js';
import { CROPS } from '../src/config/crops.js';

let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const meshes = (scene) => { let n = 0; scene.traverse((o) => { if (o.isMesh) n++; }); return n; };
const AT = { x: 4, y: 2, z: 4 };
function setup(aspect = 1.6) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, aspect, 0.05, 500);
  return { scene, camera, view: new SoilView({ scene, camera }) };
}
const run = (view, secs, dt = 0.25) => { for (let t = 0; t < secs - 1e-9; t += dt) view.update(dt); };
// Plants the seed and lets it land: growth time is 0 from here.
function planted(view) { assert.ok(view.plant()); run(view, DROP_SECONDS + 0.05, 0.05); }

for (const [label, aspect] of [['wide', 1.6], ['tall', 0.5]]) {
  check(`the ${label} camera looks at the soil`, () => {
    const { view, camera } = setup(aspect);
    view.start(AT, 'carrot'); view.update(0.016);
    const soil = new THREE.Vector3(4.5, 3, 4.5), dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const to = soil.clone().sub(camera.position).normalize();
    assert.ok(dir.dot(to) > (aspect < 1 ? 0.9 : 0.999), `dot ${dir.dot(to)}`);
    assert.ok(camera.position.z > soil.z && camera.position.y > soil.y);
  });
}
check('the tall camera stands further back than the wide one', () => {
  const a = setup(1.6), b = setup(0.5);
  a.view.start(AT, 'carrot'); a.view.update(0.016);
  b.view.start(AT, 'carrot'); b.view.update(0.016);
  assert.ok(b.camera.position.z > a.camera.position.z);
});
check('stage is -1 before planting, then 0, 1, 2, 3 at 0, 1, 2, 3 s', () => {
  const { view } = setup();
  view.start(AT, 'carrot');
  assert.equal(view.stage, -1);
  planted(view);
  const seen = [view.stage];
  for (let i = 0; i < 3; i++) { run(view, 1); seen.push(view.stage); }
  assert.deepEqual(seen, [0, 1, 2, 3]);
  assert.ok(view.ripe);
});
check(`growing takes ${GROW_SECONDS} s and stays ripe after`, () => {
  const { view } = setup();
  view.start(AT, 'potato'); planted(view);
  run(view, 2.75); assert.equal(view.stage, 2);
  assert.equal(view.ripe, false);
  run(view, 5); assert.equal(view.stage, 3);
});
check('picking is refused until ripe, planting only once', () => {
  const { view } = setup();
  view.start(AT, 'carrot');
  assert.equal(view.pick(), false);
  assert.equal(view.plant(), true);
  assert.equal(view.plant(), false);
});
check('a tap while it grows does nothing', () => {
  const { view } = setup();
  view.start(AT, 'carrot'); planted(view); run(view, 1.5);
  assert.equal(view.pick(), false);
  assert.equal(view.stage, 1);
  assert.equal(view.done, false);
});
check(`a pick pulls the plant up in ${PULL_SECONDS} s and ends the round`, () => {
  const { view } = setup();
  view.start(AT, 'carrot'); planted(view); run(view, 3);
  assert.equal(view.pick(), true);
  run(view, PULL_SECONDS / 2); assert.equal(view.done, false);
  run(view, PULL_SECONDS); assert.equal(view.done, true);
  assert.equal(view.pick(), false);
});
check('the plant wears the crop colours and the ripe fruit glows', () => {
  for (const c of CROPS) {
    const { view } = setup();
    view.start(AT, c.kind); planted(view); run(view, 3);
    assert.equal(view.leaf.material.color.getHex(), c.leaf, c.kind);
    assert.equal(view.fruit.material.color.getHex(), c.crop, c.kind);
    assert.ok(view.fruit.visible && view.fruit.material.emissiveIntensity > 0, c.kind + ' glows when ripe');
  }
});
check('at most 5 meshes through a whole round, all gone on end', () => {
  const { view, scene } = setup();
  const before = meshes(scene);
  view.start(AT, 'carrot');
  assert.ok(meshes(scene) - before <= 5, `${meshes(scene) - before} meshes`);
  planted(view); run(view, 3); view.pick(); run(view, 1);
  assert.ok(meshes(scene) - before <= 5);
  view.end();
  assert.equal(meshes(scene), before);
  assert.equal(view.active, false);
});
check('leaving mid-growth removes everything and a restart is clean', () => {
  const { view, scene } = setup();
  const before = meshes(scene);
  view.start(AT, 'carrot'); planted(view); run(view, 1);
  view.end();
  assert.equal(meshes(scene), before);
  view.start(AT, 'carrot');
  assert.equal(view.stage, -1);
  view.end();
});
check('an unknown crop is refused', () => {
  const { view } = setup();
  assert.throws(() => view.start(AT, 'nope'));
});
if (failures) { console.log(failures + ' failed'); process.exit(1); }
