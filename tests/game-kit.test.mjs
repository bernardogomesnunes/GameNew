// MINI-19: what the close-up games are built from. World tiles on the pieces, framing that fills a phone,
// nothing of the world in the way, and closed sets drawn on their own.
import * as THREE from 'three';
import { Kit, look, HeldTool, SWING } from '../src/render/gameKit.js';
import { layerFor, topLayerFor } from '../src/render/BlockTextures.js';
import { frameSubject, fitsScreen, projectBox, sightCells, lightRig, MOODS } from '../src/render/gameStage.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { HandWork } from '../src/duilt/HandWork.js';
import { CROPS } from '../src/config/crops.js';
import { plantGeometry } from '../src/render/plants.js';
import { crackCard, setCrack, CRACK_STEPS } from '../src/render/RockView.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

{
  const g = new Kit().box(look(4), [1, 1, 1], [0, 0, 0]).box(0xff0000, [1, 1, 1], [2, 0, 0]).geometry();
  const layer = g.attributes.layer.array;
  ok('a box in a block\'s look carries that block\'s tile, its cut ends on top', layer[0] === layerFor(4) && layer[8] === topLayerFor(4) && layerFor(4) !== topLayerFor(4));
  ok('a plain box carries no tile', layer[24] === -1);
  ok('any number of boxes is one mesh of 12 triangles each', g.index.count === 72);
  const n = new Kit().box(1, [4, 4, 1], [0, 0, 0], { cells: true, skip: [0, 1, 2, 3, 5] }).geometry();
  ok('a wall cut into cells has a corner every block for baked light to land on', n.index.count === 4 * 4 * 6);
}
{
  const cam = new THREE.PerspectiveCamera(75, 0.5, 0.1, 500), vp = { w: 390, h: 780 };
  const wall = new THREE.Box3(new THREE.Vector3(-1.5, 0, -0.5), new THREE.Vector3(1.5, 3, 0.5));
  frameSubject(cam, wall, vp, 230);
  const xs = projectBox(cam, wall, vp).map((p) => p.x);
  ok(`a 3 block wall fills the phone's width (${Math.round(Math.max(...xs) - Math.min(...xs))} of 390 px)`, Math.max(...xs) - Math.min(...xs) > 340 && fitsScreen(cam, wall, vp, 230));
}
{
  const cam = new THREE.PerspectiveCamera(75, 1, 0.1, 500), box = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1));
  cam.position.set(0.5, 1, 8);
  const solid = new Set(['0,0,4', '0,0,0', '5,0,4', '0,0,-3']);
  const cells = sightCells({ getBlock: (x, y, z) => (solid.has(`${x},${y},${z}`) ? 3 : 0) }, cam, box).map((c) => `${c.x},${c.y},${c.z}`);
  ok('only what stands between the camera and the subject is hidden, not the subject, its side or its back', cells.join() === '0,0,4');
}
{
  const at = (sun) => { const scene = new THREE.Scene(), group = new THREE.Group(); if (sun) scene.add(new THREE.DirectionalLight(0xffffff, sun)); return lightRig({ group, scene, camera: new THREE.PerspectiveCamera() })[0].intensity; };
  ok('the rig lights a night scene fully and a sunny one only a little', at(0) === MOODS.day.fill[2] && at(1.85) < at(0) / 3);
}
{
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(75, 0.5, 0.1, 500), world = new THREE.Mesh();
  scene.add(world);
  const mod = { kind: 'x', closed: true, mood: 'tavern', plan: () => ({}), build: (s) => { s.group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))); return new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)); }, targets: () => [], hint: () => '', progress: () => 0, made: () => ({}), done: () => false, update() {} };
  const sh = new BuildingGame({ scene, camera: cam, game: { handWork: new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 1, deliver: () => true }) }, viewport: () => ({ w: 390, h: 780 }),
    makeBar: () => ({ el: {}, height: 200, show() {}, render() {}, hide() {} }) });
  ok('with no game open the world\'s animals and grass are drawn', !sh.hidesMobs && !sh.hidesGrass);
  sh.open(mod, { id: 1, type: 'quarry', valid: true });
  sh.start();
  let seen = 0;
  sh.stage.group.traverse((o) => { if (o.layers.test(cam.layers)) seen++; });
  let all = 0;
  sh.stage.group.traverse(() => all++);
  ok('a closed set: the camera sees every piece and light of it and nothing of the world', seen === all && !world.layers.test(cam.layers));
  ok('no animal or grass blade is drawn in it', sh.hidesMobs && sh.hidesGrass);
  sh.end();
  ok('Leave gives the camera the world back', world.layers.test(cam.layers));
}
{
  const group = new THREE.Group(), cam = new THREE.PerspectiveCamera(75, 0.5, 0.1, 500), t = new HeldTool(group, cam);
  cam.position.set(0, 0, 6); cam.updateMatrixWorld(true);
  t.update(0.1, new THREE.Vector3());
  ok('no tool, nothing shown', !t.root.visible);
  t.set('pickaxe'); t.update(0.1, new THREE.Vector3());
  const rest = t.arm.rotation.z;
  t.swing(); t.update(SWING / 4, new THREE.Vector3());
  ok('the pickaxe is shown and a hit swings it', t.root.visible && t.arm.rotation.z > rest + 0.8);
  t.update(SWING, new THREE.Vector3());
  ok('and it comes back', Math.abs(t.arm.rotation.z - rest) < 1e-6);
  t.update(0.1, new THREE.Vector3(1.8, 0, 0)); for (let i = 0; i < 60; i++) t.update(0.05, new THREE.Vector3(1.8, 0, 0));
  ok('a target at the right edge is hit from the left, so the tool stays on the screen', t.root.position.x < 1.8);
}
{
  const shapes = new Set(CROPS.map((c) => plantGeometry(c.kind, 3)).map((g) => `${g.leaf.attributes.position.count}:${g.fruit?.attributes.position.count}`));
  ok(`every crop has ripe fruit and a shape of its own (${shapes.size} of ${CROPS.length})`, shapes.size === CROPS.length && CROPS.every((c) => plantGeometry(c.kind, 3).fruit && !plantGeometry(c.kind, 0).fruit));
}
{
  const card = crackCard(), at = (k) => { setCrack(card, k); return Math.round(card.material.map.offset.x * CRACK_STEPS); };
  ok('the crack runs further with every hit', [0, 0.25, 0.5, 0.7, 1].map(at).join() === '0,1,2,3,4');
}
console.log(f ? `\n${f} FAILED` : '\nall passed');
process.exit(f ? 1 : 0);
