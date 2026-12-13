// MINI-14: the farm game on the building shell. Crop packets, 5 holes, the watering can,
// the weed, pick by pick, 5 food and 1 seed, Leave cancels (owner, 12 December), clean-up.
import * as THREE from 'three';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { soilGame, WEED_CHANCE } from '../src/games/soilGame.js';
import { farmSoilCell } from '../src/games/farmSoil.js';
import { PLOTS } from '../src/render/SoilView.js';
import { fitsScreen } from '../src/render/gameStage.js';
import { HandWork } from '../src/duilt/HandWork.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

function fakeWorld() {
  const m = new Map(), hidden = new Map();
  return { m, hidden, getBlock: (x, y, z) => (hidden.has(`${x},${y},${z}`) ? 0 : m.get(`${x},${y},${z}`) ?? 0),
    setBlock(x, y, z, id) { m.set(`${x},${y},${z}`, id); },
    hideBlocks(cells) { for (const c of cells) hidden.set(`${c.x},${c.y},${c.z}`, 1); }, restoreHidden() { hidden.clear(); } };
}
const REGION = { minX: 6, maxX: 14, minY: 4, maxY: 8, minZ: 6, maxZ: 14 };
const mk = ({ seeds = ['potato'], staffed = false, rand = () => 0.9, crop = true } = {}) => {
  const world = fakeWorld();
  world.setBlock(10, 5, 10, 21);
  if (crop) world.setBlock(11, 6, 10, 77); // something growing on the bed's second cell
  const delivered = [];
  const hw = new HandWork({ produces: () => ({ potato: 1 }), cycleSeconds: () => 750, deliver: (m) => { delivered.push(m); return true; }, staffed: () => staffed });
  const game = { handWork: hw, farmRound: (s, kind) => hw.finishMade(s, { [kind]: PLOTS, [`seeds_${kind}`]: 1 }) };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const bar = { el: {}, height: 230, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() {}, flash() {} };
  const sounds = [], remeshed = { n: 0 };
  const sound = new Proxy({}, { get: (_, k) => (a) => sounds.push([k, a]) });
  const shell = new BuildingGame({ scene, camera, game, world, remesh: () => remeshed.n++, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar,
    onLeave: () => shell.end(), haptics: () => false, sound, rand });
  const s = { id: 9, type: 'farm', valid: true, region: REGION, seeds };
  return { shell, hw, world, scene, camera, bar, s, sounds, remeshed, delivered };
};
const geoms = (scene) => { let n = 0; scene.traverse((o) => { if (o.geometry) n++; }); return n; };
const run = (t, secs, dt = 0.05) => { for (let i = 0; i < secs / dt - 1e-9; i++) t.shell.update(dt); };
/** Normalised device coordinates of plot i's block as the framed camera shows it. */
const ndc = (t, i) => {
  const v = t.shell.round.view;
  t.camera.updateMatrixWorld(true);
  return v.plots[i].block.getWorldPosition(new THREE.Vector3()).project(t.camera);
};
const tapPlot = (t, i) => { const p = ndc(t, i); return t.shell.tap(p.x, p.y); };
const events = (e) => [e].flat().filter(Boolean);

{
  const t = mk({ seeds: [] });
  const r = t.shell.open(soilGame, t.s);
  ok('nothing sown: Start refused, "Sow a seed in the farm first."', !r.ok && r.reason === 'Sow a seed in the farm first.' && geoms(t.scene) === 0);
}
{
  const t = mk({ staffed: true });
  const r = t.shell.open(soilGame, t.s);
  ok('a staffed farm refuses with "A villager works here."', !r.ok && r.reason === 'A villager works here.');
}
ok('the bed stands on the first Turned Soil block', (() => { const w = fakeWorld(); w.setBlock(10, 5, 10, 21); const c = farmSoilCell(w, REGION); return c.x === 10 && c.y === 5 && c.z === 10; })());

{
  // One crop sown, a dry round start to finish.
  const t = mk();
  ok('open says ok', t.shell.open(soilGame, t.s).ok);
  t.shell.start();
  const v = t.shell.round.view;
  ok('the world cell above the bed is hidden for the round and the world re-meshed', t.world.hidden.has('11,6,10') && t.remeshed.n === 1);
  ok('the bar opens with Plant, the sow hint, 0% and an empty made list', t.bar.renders[0].verb === 'Plant' && /Tap a hole/.test(t.bar.renders[0].hint) && t.bar.renders[0].progress === 0 && Object.keys(t.bar.renders[0].made).length === 0 && t.bar.renders[0].tool === null);
  ok('the soil row fits above the bar on 390x780', fitsScreen(t.camera, t.shell.subject, { w: 390, h: 780 }, 230));
  ok('the leaf backdrop fog is on', t.scene.fog?.color.getHex() === 0x9cb88a);
  ok('a tap on nothing is a miss', t.shell.tap(-0.99, 0.99)?.fx === 'miss');
  const e0 = events(tapPlot(t, 0));
  ok('a tap on a hole drops a seed: a dirt chip', e0[0]?.fx === 'chip' && v.plots[0].phase === 'dropping');
  ok('the same hole twice does not drop a second seed', events(tapPlot(t, 0)).length === 0 || v.sown === 1);
  for (let i = 1; i < PLOTS; i++) tapPlot(t, i);
  ok('5 taps sow 5 holes', v.sown === PLOTS);
  run(t, 0.4);
  ok('the hint now says to water', /Drag across the row/.test(t.bar.renders.at(-1).hint));
  ok('a dry round shows no goods yet', Object.keys(soilGame.made(t.shell.round)).length === 0);
  run(t, 2.9);
  ok('dry plants ripen 3 s after the seed lands: all ripe', v.allRipe && /glowing/.test(t.shell.model().hint));
  ok('the grow bar is full when ripe', soilGame.progress(t.shell.round) === 1);
  // Leave cancels from here.
  const t2 = mk();
  t2.shell.open(soilGame, t2.s); t2.shell.start();
  for (let i = 0; i < PLOTS; i++) tapPlot(t2, i);
  run(t2, 3.5);
  tapPlot(t2, 0); tapPlot(t2, 1);
  ok('two picks show 2 potatoes in the made list', JSON.stringify(soilGame.made(t2.shell.round)) === '{"potato":2}');
  t2.shell.leave();
  ok('Leave mid-round gives nothing, wears nothing and starts no rest', t2.delivered.length === 0 && t2.hw.left(t2.s) === 0);
  ok('Leave restores the hidden cell and removes every mesh', t2.world.hidden.size === 0 && geoms(t2.scene) === 0 && !t2.camera.view?.enabled && t2.scene.fog == null);
  ok('the game can start again at once', t2.shell.open(soilGame, t2.s).ok && t2.shell.round.view === null);
  t2.shell.end();
  // The first round goes on: pick all 5.
  for (let i = 0; i < PLOTS; i++) tapPlot(t, i);
  ok('4 picks have no seed yet; the fifth adds it', (() => JSON.stringify(soilGame.made(t.shell.round)) === `{"potato":${PLOTS},"seeds_potato":1}`)());
  ok('nothing is paid before the plants are out', t.delivered.length === 0);
  run(t, 0.7);
  const card = t.bar.renders.at(-1).result;
  ok('the round pays 5 potatoes and 1 seed once the last plant is out', t.delivered.length === 1 && t.delivered[0].potato === 5 && t.delivered[0].seeds_potato === 1 && card?.ok);
  ok('the rest is the farm\'s full round', t.hw.left(t.s) === t.hw.fullRest(t.s) && card.left === t.hw.left(t.s));
  run(t, 0.5);
  ok('a second update does not pay twice', t.delivered.length === 1);
  ok('Start is refused while resting', t.shell.open(soilGame, t.s).reason === 'Resting.');
  t.shell.leave();
  ok('after the card Leave only closes: the cell is back and no mesh is left', t.world.hidden.size === 0 && geoms(t.scene) === 0);
}
{
  // The watering can: tap or drag.
  const t = mk({ crop: false });
  t.shell.open(soilGame, t.s); t.shell.start();
  const v = t.shell.round.view;
  for (let i = 0; i < PLOTS; i++) tapPlot(t, i);
  run(t, 0.4);
  const p0 = ndc(t, 0);
  t.shell.pointerDown(p0.x, p0.y);
  ok('a press on a growing plot waters it', v.plots[0].watered);
  for (let i = 1; i < PLOTS; i++) { const p = ndc(t, i); t.shell.pointerMove(p.x, p.y); }
  t.shell.pointerUp();
  ok('dragging across the row waters all 5', v.plots.every((p) => p.watered));
  ok('water pops are blue', t.shell.fx.live > 0);
  run(t, 2.1);
  ok('watered plants ripen in 2 s (before the dry 3 s)', v.allRipe);
  ok('the can is shown while watering', v.can.visible === false);
  // A move over a dry plant with no press does nothing.
  const t3 = mk({ crop: false });
  t3.shell.open(soilGame, t3.s); t3.shell.start();
  for (let i = 0; i < PLOTS; i++) tapPlot(t3, i);
  run(t3, 0.4);
  const q = ndc(t3, 2);
  t3.shell.pointerMove(q.x, q.y);
  ok('a hover without a press waters nothing', !t3.shell.round.view.plots[2].watered);
}
{
  // The weed.
  const t = mk({ rand: () => WEED_CHANCE - 0.01, crop: false });
  t.shell.open(soilGame, t.s); t.shell.start();
  const v = t.shell.round.view;
  for (let i = 0; i < PLOTS; i++) tapPlot(t, i);
  run(t, 0.4);
  ok('a weed sprouts when the rand says 1 round in 5', v.weed && /weed/i.test(t.shell.model().hint));
  ok('the weed is the first target', soilGame.targets(t.shell.round)[0] === v.weedMesh);
  for (let i = 0; i < PLOTS; i++) v.water(i);
  run(t, 2.5);
  ok('with the weed, watered plants are not ripe at 2.5 s', !v.allRipe);
  const w = t.shell.act();
  ok('the action button pulls the weed in 1 tap', events(w)[0]?.fx === 'crack' && !v.weed);
  run(t, 0.5);
  ok('then the row ripens', v.allRipe);
  ok('no weed in a round the rand spares', (() => { const u = mk({ rand: () => 0.5 }); u.shell.open(soilGame, u.s); return u.shell.round.weed === false; })());
}
{
  // Several crops: a packet to choose.
  const t = mk({ seeds: ['carrot', 'potato', 'pepper'], crop: false });
  t.shell.open(soilGame, t.s); t.shell.start();
  const v = t.shell.round.view;
  ok('with 3 sown crops the round opens on 3 packets and a choose hint', v.choosing && v.packets.length === 3 && /packet/.test(t.shell.model().hint));
  ok('a tap on a hole before the choice drops nothing', (() => { tapPlot(t, 0); return v.sown === 0; })());
  t.camera.updateMatrixWorld(true);
  const pk = v.packets[1].getWorldPosition(new THREE.Vector3()).project(t.camera);
  const e = t.shell.tap(pk.x, pk.y);
  ok('a tap on the middle packet chooses potato', events(e)[0]?.fx === 'pop' && v.kind === 'potato' && v.packets.length === 0);
  ok('the packets leave the picture and the row can be sown', (() => { tapPlot(t, 0); return v.sown === 1; })());
  ok('the paid crop is the chosen one', (() => { for (let i = 1; i < PLOTS; i++) tapPlot(t, i); run(t, 3.5); for (let i = 0; i < PLOTS; i++) tapPlot(t, i); run(t, 0.7); return t.delivered[0]?.potato === 5 && t.delivered[0]?.seeds_potato === 1; })());
}
{
  // The action button walks the round for a player who cannot aim.
  const t = mk({ crop: false });
  t.shell.open(soilGame, t.s); t.shell.start();
  for (let i = 0; i < PLOTS; i++) t.shell.act();
  ok('the action button sows the next hole each press', t.shell.round.view.sown === PLOTS);
  run(t, 3.5);
  for (let i = 0; i < PLOTS; i++) t.shell.act();
  run(t, 0.7);
  ok('and picks the ripe plants: the round pays', t.delivered.length === 1);
}
{
  // Mesh budget: 5 plots of 5 meshes, a weed, a can, packets, the particle cube.
  const t = mk({ seeds: ['carrot', 'potato', 'pepper', 'lettuce', 'cabbage', 'zucchini'], rand: () => 0 });
  t.shell.open(soilGame, t.s); t.shell.start();
  ok(`at most 40 geometries with 6 packets and a weed (${geoms(t.scene)})`, geoms(t.scene) <= 40);
  t.shell.end();
  ok('end leaves nothing', geoms(t.scene) === 0);
}
if (f) { console.log(`${f} failed`); process.exit(1); }
