// MINI-2, MINI-14: the farm close-up picture. Five plots, growth clocks, water, weed, mesh count, clean-up.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SoilView, PLOTS, DROP_SECONDS, GROW_SECONDS, WATERED_SECONDS, WEED_SECONDS, PULL_SECONDS, plotX } from '../src/render/SoilView.js';
import { CROPS } from '../src/config/crops.js';

let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };
const meshes = (scene) => { let n = 0; scene.traverse((o) => { if (o.isMesh) n++; }); return n; };
const AT = { x: 4, y: 2, z: 4 };
const setup = (kinds = ['carrot'], weed = false) => {
  const scene = new THREE.Scene(), view = new SoilView({ scene });
  view.start({ at: AT, kinds, weed });
  return { scene, view };
};
const run = (view, secs, dt = 0.05) => { for (let t = 0; t < secs - 1e-9; t += dt) view.update(dt); };
const sowAll = (view) => { for (let i = 0; i < PLOTS; i++) assert.ok(view.sow(i)); run(view, DROP_SECONDS + 0.05); };

check('5 plots stand 3 behind and 2 before, none over another, on the soil cell', () => {
  const { view } = setup();
  assert.equal(view.plots.length, PLOTS);
  assert.deepEqual(view.plots.map((p) => p.x), [-1, -0.5, 0, 0.5, 1]);
  assert.deepEqual(view.plots.map((p) => p.z), [-0.5, 0.5, -0.5, 0.5, -0.5]);
  assert.equal(plotX(2), 0);
  assert.deepEqual(view.group.position.toArray(), [4.5, 3, 4.5]);
  assert.ok(view.box.containsPoint(new THREE.Vector3(4.5, 3.5, 4.5)));
});
check('one sown crop is chosen at once, several wait for a packet', () => {
  const one = setup(['potato']).view;
  assert.equal(one.kind, 'potato');
  assert.equal(one.packets.length, 0);
  const many = setup(['carrot', 'potato', 'pepper']).view;
  assert.equal(many.choosing, true);
  assert.equal(many.packets.length, 3);
  assert.equal(many.sow(0), false, 'no seed before a crop is chosen');
  assert.ok(many.choose('pepper'));
  assert.equal(many.packets.length, 0);
  assert.equal(many.choose('carrot'), false, 'the choice is made once');
  assert.ok(many.sow(0));
});
check('a seed lands after 0.3 s and starts at stage 0; a second seed in the same hole is refused', () => {
  const { view } = setup();
  assert.equal(view.stageOf(0), -1);
  assert.ok(view.sow(0));
  assert.equal(view.sow(0), false);
  run(view, DROP_SECONDS + 0.05);
  assert.equal(view.stageOf(0), 0);
  assert.equal(view.sown, 1);
});
check(`a dry plant ripens in ${GROW_SECONDS} s through stages 0, 1, 2, 3`, () => {
  const { view } = setup();
  sowAll(view);
  const seen = [view.stageOf(0)];
  for (let i = 0; i < 3; i++) { run(view, 1); seen.push(view.stageOf(0)); }
  assert.deepEqual(seen, [0, 1, 2, 3]);
  assert.ok(view.allRipe);
});
check(`a watered plant ripens in ${WATERED_SECONDS} s, a dry one beside it is not ripe yet`, () => {
  const { view } = setup();
  sowAll(view);
  assert.ok(view.water(1));
  assert.equal(view.water(1), false, 'once is enough');
  run(view, WATERED_SECONDS + 0.1);
  assert.equal(view.plots[1].phase, 'ripe');
  assert.equal(view.plots[0].phase, 'growing');
  run(view, 1);
  assert.equal(view.plots[0].phase, 'ripe');
});
check('watering mid-growth speeds the rest of it up', () => {
  const { view } = setup();
  sowAll(view);
  run(view, 1.5); // half grown
  view.water(0);
  run(view, 0.9); // half of 2 s left is 1 s
  assert.equal(view.plots[0].phase, 'growing');
  run(view, 0.2);
  assert.equal(view.plots[0].phase, 'ripe');
});
check(`the grow bar follows the slowest plant: empty plots hold it at 0, a watered plant does not lift it`, () => {
  const { view } = setup();
  assert.equal(view.progress, 0);
  for (let i = 0; i < 4; i++) view.sow(i);
  run(view, 2);
  assert.equal(view.progress, 0, 'one plot is still empty');
  view.sow(4); run(view, DROP_SECONDS + 0.05);
  view.water(0);
  run(view, 1);
  assert.ok(view.progress < 0.4, `slowest is the plot just sown: ${view.progress}`);
  run(view, 4);
  assert.equal(view.progress, 1);
});
check('a weed sprouts once the row is sown, and slows every plant by 1 s until it is pulled', () => {
  const { view } = setup(['carrot'], true);
  for (let i = 0; i < 4; i++) view.sow(i);
  run(view, 1);
  assert.equal(view.weed, false, 'not before the fifth seed');
  view.sow(4); run(view, 0.05);
  assert.equal(view.weed, true);
  assert.equal(view.weedMesh.visible, true);
  const t = view.plots[4].p;
  run(view, GROW_SECONDS);
  assert.equal(view.plots[4].phase, 'growing', 'a dry plant needs 4 s with the weed');
  assert.ok(view.pullWeed());
  assert.equal(view.pullWeed(), false);
  assert.equal(view.weed, false);
  run(view, 1.1);
  assert.equal(view.plots[4].phase, 'ripe', `done ${t}`);
});
check(`the weed adds ${WEED_SECONDS} s to a watered plant too`, () => {
  const { view } = setup(['carrot'], true);
  sowAll(view);
  view.water(2);
  run(view, WATERED_SECONDS + 0.1);
  assert.equal(view.plots[2].phase, 'growing');
  run(view, WEED_SECONDS);
  assert.equal(view.plots[2].phase, 'ripe');
});
check('no weed in a round that has none', () => {
  const { view } = setup(['carrot'], false);
  sowAll(view); run(view, 2);
  assert.equal(view.weed, false);
  assert.equal(view.pullWeed(), false);
});
check('picking is refused until ripe; each pick takes 0.5 s; 5 picks end the round', () => {
  const { view } = setup();
  sowAll(view);
  assert.equal(view.pick(0), false);
  run(view, 3);
  for (let i = 0; i < PLOTS; i++) assert.ok(view.pick(i));
  assert.equal(view.pick(0), false, 'already pulled');
  assert.equal(view.done, false);
  assert.equal(view.picked, PLOTS);
  run(view, PULL_SECONDS + 0.1);
  assert.equal(view.done, true);
});
check('the plants wear the crop colours and the ripe fruit glows', () => {
  for (const c of CROPS) {
    const { view } = setup([c.kind]);
    sowAll(view); run(view, 3);
    const p = view.plots[3];
    assert.equal(p.leaf.material.color.getHex(), c.leaf, c.kind);
    assert.equal(p.fruit.material.color.getHex(), c.crop, c.kind);
    assert.ok(p.fruit.visible && p.fruit.material.emissiveIntensity > 0, c.kind + ' glows when ripe');
  }
});
check('at most 37 meshes with 6 packets, all gone on end, and a restart is clean', () => {
  const { view, scene } = setup(['carrot', 'potato', 'pepper', 'lettuce', 'cabbage', 'zucchini'], true);
  assert.ok(meshes(scene) <= 37, `${meshes(scene)} meshes`);
  view.choose('carrot'); sowAll(view); run(view, 4); view.pullWeed(); view.pick(0); run(view, 1);
  assert.ok(meshes(scene) <= 37);
  view.end();
  assert.equal(meshes(scene), 0);
  assert.equal(view.active, false);
  view.start({ at: AT, kinds: ['carrot'] });
  assert.equal(view.sown, 0);
  assert.equal(view.weed, false);
  view.end();
});
if (failures) { console.log(failures + ' failed'); process.exit(1); }
