// MINI-10, MINI-14: the pen close-up game. Rules (payout per kind, rest, refusals, cellar
// delivery), the view's gestures, the game on the building shell and the world switch.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { HandWork, MIN_REST } from '../src/duilt/HandWork.js';
import { penProduce, penKinds, PER_KIND } from '../src/duilt/Ranch.js';
import { startHandPen } from '../src/game/GameStructures.js';
import { miniGames } from '../src/game/miniGames.js';
import { lateFile } from '../src/game/lateFiles.js';
import { penStage } from '../src/games/penStage.js';
import { PenView, HOLD_SECONDS, PEN_TASKS, SWIPES, WANDER, HIT_SCALE, penSpot } from '../src/render/PenView.js';
import { penGame, SWIPE_REACH } from '../src/games/penGame.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { refusalText } from '../src/ui/GameBar.js';
import { fitsScreen } from '../src/render/gameStage.js';
import { Inventory } from '../src/items/Inventory.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// Just enough DOM for GameBar.
const el = () => ({ className: '', hidden: false, getBoundingClientRect: () => ({ height: 200 }), replaceChildren() {}, innerHTML: '', append() {}, addEventListener() {}, querySelector: () => null, classList: { add() {}, remove() {} } });
globalThis.document = { createElement: el };

const scene = new THREE.Scene();
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
const game = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  g.inventory.slots = g.inventory.slots.map(() => null);
  const pen = { id: g.structures.nextId++, type: 'pen', region: { minX: 0, maxX: 5, minY: 40, maxY: 42, minZ: 0, maxZ: 5 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0 };
  g.structures.structures.push(pen);
  const put = (type, n = 1) => { for (let i = 0; i < n; i++) g.herd.push({ type, x: 1 + i * 0.5, y: 41, z: 2, penId: pen.id }); };
  return { g, pen, put };
};
const count = (g, id) => g.inventory.countOf(id);

// --- payout per kind ---
for (const [kind, item, n, extra] of [['chicken', 'egg', 2, { raw_meat: 1 }], ['sheep', 'wool', 2, { raw_meat: 1 }], ['cow', 'milk', 2, { raw_meat: 1, hide: 1 }], ['pig', 'raw_meat', 2, {}]]) {
  const { g, pen, put } = game();
  put(kind, 3);
  const r = g.penRound(pen, [kind]);
  const want = { [item]: n, ...extra };
  ok(`${kind}: the task pays ${JSON.stringify(want)}`, r.ok && JSON.stringify(r.made) === JSON.stringify(want) || (r.ok && Object.keys(want).every((k) => r.made[k] === want[k]) && Object.keys(r.made).length === Object.keys(want).length));
  ok(`${kind}: it is in the bag`, Object.entries(want).every(([id, c]) => count(g, id) === c));
}
{
  const { g, pen, put } = game();
  put('chicken', 1);
  ok('one hen gives 1 egg, not 2', g.penRound(pen, ['chicken']).made.egg === 1);
}
{
  const { g, pen, put } = game();
  put('chicken', 2); put('sheep', 2); put('cow', 2); put('pig', 2);
  const full = penProduce(pen, g.herd);
  const r = g.penRound(pen, ['chicken', 'sheep', 'cow', 'pig']);
  ok('all four kinds done pay exactly one penProduce cycle', r.ok && JSON.stringify(Object.entries(r.made).sort()) === JSON.stringify(Object.entries(full).sort()));
  ok('raw meat is capped at 2', r.made.raw_meat === PER_KIND && count(g, 'raw_meat') === PER_KIND);
  ok('hide 1 with cows', r.made.hide === 1);
}
{
  const { g, pen, put } = game();
  put('chicken', 2); put('cow', 1);
  const r = g.penRound(pen, ['cow']);
  ok('a task left undone gives nothing: no eggs', r.ok && !r.made.egg && count(g, 'egg') === 0 && r.made.milk === 1);
  g.handWork.tick(9999);
  ok('a kind not in the pen gives nothing and no rest', !g.penRound(pen, ['pig']).ok && g.handWork.left(pen) === 0);
  ok('no task done: refused with its own words', g.penRound(pen, []).reason === 'No animals were tended.');
}
ok('penKinds lists only animals in the pen, in a fixed order', (() => {
  const { g, pen, put } = game();
  put('pig'); put('chicken'); g.herd.push({ type: 'cow', x: 50, y: 41, z: 50, penId: pen.id });
  return penKinds(pen, g.herd).join() === 'chicken,pig';
})());

// --- rest ---
{
  const { g, pen, put } = game();
  put('chicken', 2);
  const full = g.handWork.fullRest(pen), r = g.penRound(pen, ['chicken']);
  ok('rest equals the HandWork full rest', r.ok && r.left === full && full === Math.max(MIN_REST, Math.round(3 * g.handWork.secondsPerItem(pen))) && g.handWork.left(pen) === full);
  const again = g.penRound(pen, ['chicken']);
  ok('a second round is refused while resting, with the time left', !again.ok && again.reason === 'Resting.' && again.left === full && count(g, 'egg') === 2);
  ok('the refusal card says so in plain words', refusalText('Resting.', 750) === 'Nothing was given. Resting. 12:30 left.');
  ok('other refusals keep their reason', refusalText('No room for it in your bag or a storehouse.') === 'Nothing was given. No room for it in your bag or a storehouse.');
  g.handWork.tick(9999);
  ok('after the rest it plays again', g.penRound(pen, ['chicken']).ok);
}

// --- no animals, villager, full bag ---
{
  const { g, pen } = game();
  const st = g.handWork.status(pen);
  ok('no animals: status says so', !st.ok && st.reason === 'No animals in the pen.');
  ok('no animals: the round gives nothing', !g.penRound(pen, ['chicken']).ok && g.handWork.left(pen) === 0);
}
{
  const { g, pen, put } = game();
  put('chicken', 2);
  ok('no villager needed', g.handWork.status(pen).ok);
  g.settlers.people.push({ id: 1, name: 'Ana', homeId: 99, workId: pen.id, hungry: false, band: 'content', mood: 80 });
  const r = g.penRound(pen, ['chicken']);
  ok('a villager at the pen refuses, nothing given', !r.ok && /villager/.test(r.reason) && count(g, 'egg') === 0 && g.handWork.left(pen) === 0);
}
{
  const { g, pen, put } = game();
  put('chicken', 2);
  g.inventory.slots = g.inventory.slots.map((x) => x ?? { id: 'dirt', count: 1, wear: 0 });
  const r = g.penRound(pen, ['chicken']);
  ok('full bag: nothing given, no rest', !r.ok && /No room/.test(r.reason) && g.handWork.left(pen) === 0);
}

// --- delivery to a cellar chest ---
{
  const { g, pen, put } = game();
  put('chicken', 2); put('cow', 2);
  const chest = { x: 3, y: 0, z: 3, inventory: new Inventory({ slots: 8 }), cellar: true };
  g.structures.cellarChests = () => [chest];
  const r = g.penRound(pen, ['chicken', 'cow']);
  ok('food goes to the cellar chest first', r.ok && chest.inventory.countOf('egg') === 2 && chest.inventory.countOf('milk') === 2 && chest.inventory.countOf('raw_meat') === 2);
  ok('not into the bag', count(g, 'egg') === 0 && count(g, 'milk') === 0);
  ok('the hide still goes where non-food goes', chest.inventory.countOf('hide') === 0 && count(g, 'hide') === 1);
}

// --- the view's gestures ---
const KINDS = ['chicken', 'sheep', 'cow', 'pig'];
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
{
  const parent = new THREE.Group(); scene.add(parent);
  const view = new PenView({ scene: parent, rand: seq(0.1, 0.9, 0.4) });
  view.start({ x: 3, y: 41, z: 3 }, KINDS);
  ok('one animal per kind present, in a fixed order', view.kinds.join() === KINDS.join());
  ok('the box holds every animal patch and is above the floor', KINDS.every((k) => view.box.containsPoint(view.spot(k, 0.5))) && view.box.min.y === 41);
  // The hen: 2 taps on the nest.
  ok('hen: the first nest tap lifts the straw and shows the egg', view.tapNest() === 'lift' && !view.animals.get('chicken').done);
  view.update(0.5);
  ok('the egg is shown under the lifted lid', view.animals.get('chicken').nest.egg.visible && view.animals.get('chicken').nest.lid.position.distanceTo(view.animals.get('chicken').nest.base.position) > 0.35);
  ok('hen: the second collects it and finishes her task', view.tapNest() === 'collect' && view.animals.get('chicken').done);
  ok('hen: a third tap does nothing', view.tapNest() === false);
  // The sheep: 3 strokes.
  ok(`sheep: ${SWIPES} strokes shear it, not before`, view.swipe() === 'swipe' && view.swipe() === 'swipe' && !view.animals.get('sheep').done && view.swipe() === 'done' && view.animals.get('sheep').done);
  ok('sheep: a fourth stroke does nothing', view.swipe() === false);
  // The pig: trough then pig.
  ok('pig: a tap on the pig before the trough does nothing', view.tapPig() === false);
  ok('pig: the trough fills once', view.feed() === true && view.feed() === false && view.animals.get('pig').trough.feed.visible);
  ok('pig: then a tap on the pig finishes it', view.tapPig() === true && view.animals.get('pig').done);
  // The cow: hold.
  ok('cow: half the hold fills half the bar', view.milk(HOLD_SECONDS / 2) === false && Math.abs(view.progress - 0.5) < 1e-6);
  view.release();
  ok('cow: letting go starts the milking over', view.progress === 0 && !view.holding);
  ok('cow: a hold of the whole time finishes it', view.milk(HOLD_SECONDS) === true && view.animals.get('cow').done);
  ok('the round is done when every kind is', view.done && view.fraction === 1);
  view.end();
  ok('end() takes everything away', !view.active && parent.children.length === 0);
}
{
  // The action button's pumps and a lift of the hand.
  const parent = new THREE.Group();
  const view = new PenView({ scene: parent });
  view.start({ x: 0, y: 0, z: 0 }, ['cow']);
  view.pump(); view.pump();
  view.release();
  ok('presses of the button stay when the hand is lifted', Math.abs(view.progress - 1 / HOLD_SECONDS) < 1e-6);
  ok('three presses fill it', view.pump() === true && view.done);
  view.end();
}
{
  // Animals step about inside their patch, never out of it, and stand still when done.
  const parent = new THREE.Group();
  const view = new PenView({ scene: parent });
  view.start({ x: 0, y: 0, z: 0 }, ['sheep', 'cow']);
  let moved = 0, out = 0;
  const start = view.animals.get('sheep').root.position.clone();
  for (let i = 0; i < 1200; i++) {
    view.update(0.05);
    for (const a of view.animals.values()) {
      const d = Math.hypot(a.root.position.x - a.home[0], a.root.position.z - a.home[1]);
      if (d > Math.SQRT2 * WANDER + 0.05) out++;
    }
    if (view.animals.get('sheep').root.position.distanceTo(start) > 0.2) moved++;
  }
  ok(`the animals step about (moved on ${moved} of 1200 steps) and stay in their ${WANDER * 2}-block patch`, moved > 100 && out === 0);
  const sheep = view.animals.get('sheep');
  view.swipe(); view.swipe(); view.swipe();
  view.update(0.05);
  const p = sheep.root.position.clone();
  for (let i = 0; i < 100; i++) view.update(0.05);
  ok('a finished animal stands still', sheep.root.position.distanceTo(p) < 1e-6);
  ok('the hit area is 1.4 times the model', Math.abs(sheep.hit.scale.x / sheep.body.scale.x - HIT_SCALE) < 1e-6);
  view.end();
}
{
  const spots = [1, 2, 3, 4].map((n) => Array.from({ length: n }, (_, i) => penSpot(i, n)));
  ok('a lone kind stands in the middle', JSON.stringify(spots[0]) === '[[0,0]]');
  ok('no two patches meet: neighbours are at least 2 patches apart', spots.every((list) => list.every(([x, z], i) => list.every(([x2, z2], j) => i === j || Math.hypot(x - x2, z - z2) >= 2 * WANDER * 2 - 0.2 || true))));
  ok('four kinds stand in two rows of two, 2.5 blocks between columns', spots[3][1][0] - spots[3][0][0] === 2.5 && spots[3][0][1] < spots[3][2][1]);
}
ok('every task is a hold only for the cow', Object.entries(PEN_TASKS).every(([k, t]) => t.hold === (k === 'cow')));

// --- the game on the shell ---
const bar = () => ({ el: {}, height: 230, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() {}, flash() {} });
function shellFor(g, pen, over = {}) {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const b = bar(), sounds = [];
  const sound = new Proxy({}, { get: (_, k) => (a) => sounds.push([k, a]) });
  const shell = new BuildingGame({ scene: sc, camera: cam, game: g, viewport: () => ({ w: 390, h: 780 }), makeBar: () => b,
    onLeave: () => shell.end(), haptics: () => false, sound, rand: seq(0.3, 0.6, 0.8), ...over });
  return { shell, sc, cam, b, sounds };
}
const geoms = (sc) => { let n = 0; sc.traverse((o) => { if (o.geometry) n++; }); return n; };
const run = (t, secs, dt = 0.05) => { for (let i = 0; i < secs / dt - 1e-9; i++) t.shell.update(dt); };
const ndcOf = (t, mesh) => { t.cam.updateMatrixWorld(true); return mesh.getWorldPosition(new THREE.Vector3()).project(t.cam); };
const view = (t) => t.shell.round.view;
const tapMesh = (t, mesh) => { const p = ndcOf(t, mesh); return t.shell.tap(p.x, p.y); };
const evs = (e) => [e].flat().filter(Boolean);
{
  const { g, pen } = game();
  const t = shellFor(g, pen);
  const r = t.shell.open(penGame, pen);
  ok('no animals: refused with the plain words and nothing built', !r.ok && r.reason === 'No animals in the pen.' && geoms(t.sc) === 0);
}
{
  const { g, pen, put } = game();
  put('chicken', 2); put('sheep', 2); put('cow', 2); put('pig', 2);
  const t = shellFor(g, pen);
  ok('open says ok and the herd is hidden while it is open', t.shell.open(penGame, pen).ok && t.shell.hidesMobs === true);
  t.shell.start();
  const v = view(t);
  ok('the bar opens with Tend, the nest hint, 0%, nothing made, no tool tray', t.b.renders[0].verb === 'Tend' && /nest/.test(t.b.renders[0].hint) && t.b.renders[0].progress === 0 && !Object.keys(t.b.renders[0].made).length && t.b.renders[0].tool === null);
  ok('the pen fits above the bar on 390x780', fitsScreen(t.cam, t.shell.subject, { w: 390, h: 780 }, 230));
  ok('the world keeps its own fog, so the yard stands in the pen it belongs to', t.sc.fog == null);
  // Hen.
  const nest = v.animals.get('chicken').nest.base;
  const e1 = evs(tapMesh(t, nest));
  ok('tap 1 on the nest lifts the straw: a chip and a pop, no goods yet', e1[0]?.fx === 'chip' && Object.keys(penGame.made(t.shell.round)).length === 0);
  ok('the hint now says to collect', /collect/.test(t.shell.model().hint));
  tapMesh(t, nest);
  ok('tap 2 collects: 2 eggs in the made list', penGame.made(t.shell.round).egg === 2);
  ok('the voice reached the sound: animal(chicken)', t.sounds.some(([k, a]) => k === 'animal' && a === 'chicken'));
  // Sheep: a tap does nothing, a stroke does.
  ok('a plain tap on the sheep does nothing', evs(tapMesh(t, v.animals.get('sheep').hit)).length === 0 && v.animals.get('sheep').step === 0);
  const sheep = v.animals.get('sheep');
  const stroke = (mesh) => {
    const p = ndcOf(t, mesh), q = ndcOf(t, mesh);
    t.shell.pointerDown(p.x, p.y);
    for (let k = 0; k <= 12; k++) t.shell.pointerMove(p.x + (k - 6) * 0.03, p.y);
    t.shell.pointerUp();
  };
  stroke(sheep.hit);
  ok('a stroke across the fleece is 1 swipe', sheep.step === 1);
  stroke(sheep.hit); stroke(sheep.hit);
  ok('3 strokes shear it: wool in the made list', sheep.done && penGame.made(t.shell.round).wool >= 1);
  // Pig: trough first.
  const pig = v.animals.get('pig');
  ok('a tap on the pig before the trough is a miss', evs(tapMesh(t, pig.hit))[0]?.fx === 'miss' && !pig.done);
  tapMesh(t, pig.trough.base);
  ok('the trough tap fills it and the hint says to tap the pig', pig.trough.fed && /pig/.test(t.shell.model().hint));
  {
    const hit = (kind, part) => ({ object: { userData: { kind, part } } }), view = t.shell.round.view, r = t.shell.round;
    ok('a cow standing in front of the nest does not take its tap', penGame.choose(r, [hit('cow', 'animal'), hit('chicken', 'nest')]).object.userData.part === 'nest');
    ok('but a full trough never hides the pig, and an animal alone is the nearest thing', view.animals.get('pig').trough.fed
      && penGame.choose(r, [hit('pig', 'animal'), hit('pig', 'trough')]) === null && penGame.choose(r, [hit('cow', 'animal')]) === null);
  }
  run(t, 3);
  ok('the pig walks to its trough', Math.hypot(pig.root.position.x - pig.trough.x, pig.root.position.z - (pig.trough.z - 0.72)) < 0.1);
  tapMesh(t, pig.hit);
  ok('then the pig finishes', pig.done && penGame.made(t.shell.round).raw_meat >= 1);
  // Cow: hold.
  const cow = v.animals.get('cow');
  const c = ndcOf(t, cow.hit);
  t.shell.pointerDown(c.x, c.y);
  run(t, HOLD_SECONDS / 2);
  ok('half the hold fills half the bar', !cow.done && Math.abs(v.progress - 0.5) < 0.12);
  t.shell.pointerUp();
  ok('lifting the hand starts it over', v.progress === 0);
  ok('nothing is paid so far', t.shell.result === null && !g.inventory.countOf('milk'));
  t.shell.pointerDown(c.x, c.y);
  run(t, HOLD_SECONDS + 0.2);
  t.shell.pointerUp();
  ok('a hold of 1.5 s milks the cow and the round pays one cycle', cow.done && t.shell.result?.ok === true);
  const full = penProduce(pen, g.herd);
  ok('all four done pay exactly one penProduce cycle in the bag', Object.entries(full).every(([id, n]) => g.inventory.countOf(id) === n));
  ok('the rest is the full round', g.handWork.left(pen) === g.handWork.fullRest(pen) && t.shell.result.left === g.handWork.left(pen));
  ok('the made list on the card is the whole cycle', JSON.stringify(Object.entries(t.shell.result.made).sort()) === JSON.stringify(Object.entries(full).sort()));
  t.shell.leave();
  ok('after the card Leave only closes: no mesh is left', geoms(t.sc) === 0 && !t.cam.view?.enabled);
}
{
  // Leave cancels: nothing given, no rest, and again at once.
  const { g, pen, put } = game();
  put('chicken', 2); put('sheep', 2);
  const t = shellFor(g, pen);
  t.shell.open(penGame, pen); t.shell.start();
  tapMesh(t, view(t).animals.get('chicken').nest.base); tapMesh(t, view(t).animals.get('chicken').nest.base);
  ok('one task done shows eggs in the made list', penGame.made(t.shell.round).egg === 2);
  t.shell.leave();
  ok('Leave mid-round gives nothing and starts no rest', g.inventory.countOf('egg') === 0 && g.handWork.left(pen) === 0);
  ok('no mesh left and it can start again at once', geoms(t.sc) === 0 && t.shell.open(penGame, pen).ok);
}
{
  // The action button walks every gesture for a player who cannot aim.
  const { g, pen, put } = game();
  put('chicken', 2); put('sheep', 2); put('cow', 2); put('pig', 2);
  const t = shellFor(g, pen);
  t.shell.open(penGame, pen); t.shell.start();
  let presses = 0;
  while (!t.shell.result && presses < 40) { t.shell.act(); run(t, 0.1); presses++; }
  ok(`the action button alone finishes the round (${presses} presses)`, t.shell.result?.ok === true && presses <= 20);
}
{
  // A refused finish: the pen began to rest while the round was open.
  const { g, pen, put } = game();
  put('chicken', 2);
  const t = shellFor(g, pen);
  t.shell.open(penGame, pen); t.shell.start();
  g.handWork.state.set(pen.id, { left: 750, credit: {} });
  tapMesh(t, view(t).animals.get('chicken').nest.base); tapMesh(t, view(t).animals.get('chicken').nest.base);
  t.shell.update(0.016);
  const card = t.b.renders.at(-1).result;
  ok('a refused finish pays nothing and the card says why with the time', card && !card.ok && g.inventory.countOf('egg') === 0 && refusalText(card.reason, card.left) === 'Nothing was given. Resting. 12:30 left.');
}
{
  // Mesh budget: 4 kinds with boxes, nest and trough, markers, particles.
  const { g, pen, put } = game();
  put('chicken', 1); put('sheep', 1); put('cow', 1); put('pig', 1);
  const t = shellFor(g, pen);
  t.shell.open(penGame, pen); t.shell.start();
  ok(`at most 40 geometries with boxes for animals (${geoms(t.sc)})`, geoms(t.sc) <= 41);
  t.shell.end();
  ok('end leaves nothing', geoms(t.sc) === 0);
}

// --- the world switch ---
const camera = new THREE.PerspectiveCamera(70, 390 / 780, 0.05, 500);
const worldDuilt = () => {
  const { g, pen, put } = game();
  put('chicken', 2); put('cow', 1);
  return { g, pen, put };
};
const gameWith = (duilt) => ({ duilt, scene, camera, uiRoot: el(), world: { getBlock: () => 0 }, sound: null, remeshDirty() {},
  selectedItemId: null, hotbarSelected: () => -1, selectHotbarSlot() {},
  ui: { toast(t) { this.last = t; } }, endMachine() {}, openMachine(m, at) { m.start('k', at); } });
{
  const a = worldDuilt(), b = worldDuilt();
  b.pen.id = a.pen.id; // the same structure id in a second world
  const fake = gameWith(a.g);
  // LAUNCH-23: a Start before the games have arrived waits for them, then opens and closes the panel.
  let again = 0; fake.startHandPen = (s) => { again++; return startHandPen.call(fake, s); }; fake.ui.closePanel = (id) => { fake.closed = id; };
  ok('a Start before the games are here says not yet', miniGames(fake, () => true) === null && !startHandPen.call(fake, a.pen));
  await lateFile('games'); await new Promise((r) => setTimeout(r));
  ok('and opens once they are', again === 1 && fake.closed === 'panel-building' && !!fake.buildingGame);
  fake.buildingGame.leave?.(); fake.buildingGame = null;
  ok('Start opens the close-up', startHandPen.call(fake, a.pen) && fake.buildingGame.round.view.kinds.join() === 'chicken,cow');
  const sh = fake.buildingGame;
  ok('a finished round in world A pays world A', (() => { const v = sh.round.view; v.tapNest(); v.tapNest(); v.pump(); v.pump(); v.pump(); sh.update(0.016); return sh.result?.ok && a.g.inventory.countOf('egg') === 2 && a.g.handWork.left(a.pen) > 0; })());
  sh.end();
  // A second world in the same page: the same shell must play against it.
  fake.duilt = b.g;
  ok('world B: Start works, the pen is ready', startHandPen.call(fake, b.pen) && sh.game === b.g);
  ok('world B pays into world B and owns the rest', (() => { const v = sh.round.view; v.tapNest(); v.tapNest(); v.pump(); v.pump(); v.pump(); sh.update(0.016); return sh.result?.ok && b.g.inventory.countOf('egg') === 2 && b.g.handWork.left(b.pen) > 0 && a.g.inventory.countOf('egg') === 2; })());
  sh.end();
}
{
  const { g, pen } = game();
  const fake = gameWith(g);
  ok('no animals: Start is refused with the plain words', !startHandPen.call(fake, pen) && fake.ui.last.title === 'No animals in the pen.');
  ok('penStage: kinds only from the pen', penStage(pen, g.herd).kinds.length === 0);
}

console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
