// MINI-11a: the building-game shell. Framing maths, refusal text, Leave cancels, clean-up.
import * as THREE from 'three';
import { frameSubject, fitsScreen, projectBox, FRAME_MARGIN, clearFrame, backdrop, BACKDROPS } from '../src/render/gameStage.js';
import { HitFx, POOL, FX } from '../src/render/HitFx.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { refusalText, restText } from '../src/ui/GameBar.js';
import { blockGame, TAPS } from '../src/games/blockGame.js';
import { HandWork } from '../src/duilt/HandWork.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- framing --------------------------------------------------------------------
const PHONE = { w: 390, h: 780, bar: 230 }, DESK = { w: 1280, h: 720, bar: 140 };
const subjects = {
  'block': new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5)),
  'tree 3x7x3': new THREE.Box3(new THREE.Vector3(-1.5, 0, -1.5), new THREE.Vector3(1.5, 7, 1.5)),
  'soil 5x1x2': new THREE.Box3(new THREE.Vector3(-2.5, 0, -1), new THREE.Vector3(2.5, 1, 1)),
  'rock face 3x3x1': new THREE.Box3(new THREE.Vector3(-1.5, 0, -0.5), new THREE.Vector3(1.5, 3, 0.5)),
  'pen 4x1.5x4': new THREE.Box3(new THREE.Vector3(-2, 0, -2), new THREE.Vector3(2, 1.5, 2)),
};
for (const [vname, v] of Object.entries({ 'iPhone 390x780': PHONE, 'desktop 1280x720': DESK })) {
  for (const [name, box] of Object.entries(subjects)) {
    const cam = new THREE.PerspectiveCamera(75, v.w / v.h, 0.1, 500);
    frameSubject(cam, box, { w: v.w, h: v.h }, v.bar);
    ok(`${vname}: ${name} fits ${FRAME_MARGIN} px from the edges and above the bar`, fitsScreen(cam, box, { w: v.w, h: v.h }, v.bar));
  }
}
{
  const cam = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const box = subjects.block;
  frameSubject(cam, box, { w: 390, h: 780 }, 230);
  const pts = projectBox(cam, box, { w: 390, h: 780 });
  const cy = (Math.min(...pts.map((p) => p.y)) + Math.max(...pts.map((p) => p.y))) / 2;
  ok(`the subject centres in the space above the bar (centre y ${Math.round(cy)} of 275 +- 20)`, Math.abs(cy - 275) < 20);
  ok('the camera looks down from the player side', cam.position.y > box.max.y / 2 && cam.position.z > 0);
  clearFrame(cam);
  ok('clearFrame removes the view offset', !cam.view?.enabled);
}

// --- fog ------------------------------------------------------------------------
{
  const scene = new THREE.Scene();
  const before = new THREE.Fog(0x112233, 50, 90);
  scene.fog = before;
  const restore = backdrop(scene, 'dust', 4);
  ok('backdrop fog starts 6 and ends 14 blocks past the subject', scene.fog.near === 10 && scene.fog.far === 18 && scene.fog.color.getHex() === BACKDROPS.dust);
  restore();
  ok('the earlier fog comes back', scene.fog === before);
}

// --- a shell on a quarry, no browser ---------------------------------------------
const mkShell = (over = {}) => {
  const state = { deliveries: [], open: true };
  const hw = new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 135, deliver: (m) => { state.deliveries.push(m); return true; }, ...over });
  const game = { handWork: hw, inventory: { findTool: () => true } };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const bar = { el: {}, height: 230, hidden: false, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() { this.hidden = true; }, flash() {} };
  const events = { left: 0, done: 0 };
  const shell = new BuildingGame({ scene, camera, game, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar,
    held: () => 'stone_pickaxe', onLeave: () => { events.left++; shell.end(); }, onDone: () => { events.done++; }, haptics: () => false, ...over.shell });
  const s = { id: 7, type: 'quarry', valid: true, ...over.structure };
  return { shell, hw, game, scene, camera, bar, s, state, events };
};
const geoms = (scene) => { let n = 0; scene.traverse((o) => { if (o.geometry) n++; }); return n; };
const nowhere = () => new THREE.Vector2(0, 0);

{
  const t = mkShell();
  ok('open with a free building says ok', t.shell.open(blockGame, t.s).ok === true);
  t.shell.start();
  ok('start adds a stage group with the block and the 48-cube particle mesh', geoms(t.scene) === 2 && POOL === 48);
  ok('the bar got the first model: Tap, 0%, nothing made', t.bar.renders[0].verb === 'Tap' && t.bar.renders[0].progress === 0 && Object.keys(t.bar.renders[0].made).length === 0);
  ok('the camera has a view offset while open', t.camera.view?.enabled === true);
  // A tap straight at the block centre hits it; a tap at the corner misses.
  const hit = t.shell.tap(nowhere().x, 0.0);
  ok('a tap on the block is a hit event', hit?.fx === 'chip');
  ok('a tap on empty sky is a miss', t.shell.tap(-0.99, 0.99) === null || t.shell.tap(-0.99, 0.99)?.fx === 'miss');
  ok('the made list shows 1 stone after one tap', JSON.stringify(blockGame.made(t.shell.round)) === '{"stone":1}');
  // Leave with a made list: cancels.
  t.shell.leave();
  ok('Leave calls onLeave once', t.events.left === 1);
  ok('Leave mid-round gives nothing', t.state.deliveries.length === 0);
  ok('Leave mid-round starts no rest', t.hw.left(t.s) === 0 && t.hw.status(t.s).ok);
  ok('the game can start again at once', t.shell.open(blockGame, t.s).ok);
  ok('end removed every mesh', geoms(t.scene) === 0);
  ok('end cleared the view offset and the fog', !t.camera.view?.enabled && t.scene.fog == null);
}
{
  const t = mkShell();
  t.shell.open(blockGame, t.s);
  t.shell.start();
  t.shell.leave();
  ok('Leave with an empty list gives nothing and rests nothing', t.state.deliveries.length === 0 && t.hw.left(t.s) === 0);
}
{
  const t = mkShell();
  t.shell.open(blockGame, t.s);
  t.shell.start();
  for (let i = 0; i < TAPS; i++) t.shell.act();
  t.shell.update(0.016);
  ok('3 taps finish the round and pay 3 stone', t.state.deliveries.length === 1 && t.state.deliveries[0].stone === 3 && t.events.done === 1);
  ok('a finished round rests n x secondsPerItem: 3 items = 4:30', t.hw.left(t.s) === 270 && restText(270) === '4:30');
  const card = t.bar.renders.at(-1).result;
  ok('the result card model carries ok, made and the rest', card.ok && card.made.stone === 3 && card.left === 270);
  t.shell.update(0.016);
  ok('a second update does not pay twice', t.state.deliveries.length === 1);
  ok('Start is refused while resting', t.shell.open(blockGame, t.s).reason === 'Resting.' && t.shell.open(blockGame, t.s).left === 270);
  t.shell.leave();
  ok('after the card, Leave only closes', t.state.deliveries.length === 1 && geoms(t.scene) === 0);
}
{
  const t = mkShell({ staffed: () => true });
  const r = t.shell.open(blockGame, t.s);
  ok('a staffed building refuses with its reason', !r.ok && r.reason === 'A villager works here.');
  ok('the refusal line reads "Nothing was given. {reason}"', refusalText(r.reason) === 'Nothing was given. A villager works here.');
  ok('the resting refusal adds "{m:ss} left."', refusalText('Resting.', 270) === 'Nothing was given. Resting. 4:30 left.');
  ok('a refused open builds nothing', geoms(t.scene) === 0 && t.state.deliveries.length === 0);
}
{
  const t = mkShell();
  const r = t.shell.open(blockGame, { ...t.s, noBlock: true });
  ok('a plan can refuse with its own text', !r.ok && r.reason === 'No block here to tap.');
}
{
  // A tool game: the wrong item in hand does nothing.
  const tool = { ...blockGame, tool: 'pickaxe' };
  const t = mkShell({ shell: { held: () => 'apple' } });
  t.shell.open(tool, t.s);
  t.shell.start();
  ok('without a pickaxe in hand a tap does nothing', t.shell.act() === null && t.shell.round.taps === 0);
  ok('and the hint says Select your pickaxe.', t.shell.model().hint === 'Select your pickaxe.');
  t.shell.end();
}
{
  // HitFx: one draw call, no growth, shake off under reduced motion.
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 0, 5);
  const g = new THREE.Group();
  const vibes = [], plays = [];
  const fx = new HitFx({ group: g, camera: cam, sound: { dig: (m) => plays.push(['dig', m]), chime: () => plays.push(['chime']) }, vibrate: (ms) => vibes.push(ms) });
  fx.play({ fx: 'chip', at: new THREE.Vector3(), color: 0xff0000, sound: 'stone' });
  ok('chip spawns 6 cubes, plays dig(material), vibrates 12', fx.live === 6 && plays[0][0] === 'dig' && plays[0][1] === 'stone' && vibes[0] === 12);
  fx.play({ fx: 'glow', at: new THREE.Vector3() });
  ok('glow adds 20 gold cubes and the [20,40,20] haptic', fx.live === 26 && JSON.stringify(vibes[1]) === '[20,40,20]' && FX.glow.cubes === 20);
  for (let i = 0; i < 10; i++) fx.update(0.1);
  ok('particles fade out after 0.75 s and the camera is back where it was', fx.live === 0 && cam.position.x === 0 && cam.position.y === 0);
  const still = new HitFx({ group: new THREE.Group(), camera: cam, reduceMotion: () => true, haptics: () => false, vibrate: (ms) => vibes.push(ms) });
  const n = vibes.length;
  still.play({ fx: 'crack', at: new THREE.Vector3() });
  still.update(0.05);
  ok('reduced motion: no shake; haptics off: no vibrate', cam.position.x === 0 && vibes.length === n);
  ok('the pool is one InstancedMesh', fx.mesh.isInstancedMesh && fx.mesh.count === POOL);
  fx.dispose(); still.dispose();
}

console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
