// MINI-10: the pen close-up game. Rules (payout per kind, rest, refusals, cellar
// delivery), the view's tasks, the machine's glue and the world switch.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { HandWork, MIN_REST } from '../src/duilt/HandWork.js';
import { penProduce, penKinds, PER_KIND } from '../src/duilt/Ranch.js';
import { startHandPen, penStage } from '../src/game/GameStructures.js';
import { PenView, HOLD_SECONDS, PEN_TASKS } from '../src/render/PenView.js';
import { penRefusal, madeText } from '../src/ui/PenBar.js';
import { Inventory } from '../src/items/Inventory.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// Just enough DOM for PenBar.
const el = () => ({ className: '', hidden: false, innerHTML: '', append() {}, addEventListener() {}, querySelector: () => null, classList: { add() {}, remove() {} } });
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
  ok('the refusal card says so in plain words', penRefusal({ ok: false, reason: 'Resting.', left: 750 }) === 'Nothing was given. The pen is still resting, 12:30 left.');
  ok('other refusals keep their reason', penRefusal({ ok: false, reason: 'No room for it in your bag or a storehouse.' }) === 'Nothing was given. No room for it in your bag or a storehouse.');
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

// --- the view's tasks ---
const camera = new THREE.PerspectiveCamera(70, 390 / 780, 0.05, 500);
{
  const view = new PenView({ scene, camera });
  const before = scene.children.length;
  view.start({ x: 3, y: 41, z: 3 }, ['chicken', 'sheep', 'cow', 'pig']);
  ok('one animal per kind present', view.kinds.join() === 'chicken,sheep,cow,pig');
  ok('a tap finishes the hen, sheep and pig tasks', ['chicken', 'sheep', 'pig'].every((k) => view.tap(k)) && view.doneKinds.join() === 'chicken,sheep,pig');
  ok('a second tap does nothing', !view.tap('chicken'));
  ok('a tap on the cow does nothing', !view.tap('cow') && !view.animals.get('cow').done);
  view.hold('cow');
  view.update(HOLD_SECONDS / 2);
  ok('holding fills the bar by the clock', Math.abs(view.progress - 0.5) < 1e-6 && !view.animals.get('cow').done);
  view.release();
  ok('letting go starts the milking over', view.progress === 0 && !view.holding);
  view.hold('cow');
  view.update(HOLD_SECONDS / 2); view.update(HOLD_SECONDS / 2 + 0.01);
  ok('held for the whole time finishes the cow', view.animals.get('cow').done && view.doneKinds.length === 4);
  view.update(0.1);
  ok('the camera stands in front, above', camera.position.z > 3 && camera.position.y > 41);
  // A ray through each animal picks that animal.
  const ray = new THREE.Raycaster();
  camera.updateMatrixWorld(true);
  const hits = view.kinds.map((k) => {
    const a = view.animals.get(k), p = new THREE.Vector3();
    a.hit.getWorldPosition(p);
    p.project(camera);
    ray.setFromCamera({ x: p.x, y: p.y }, camera);
    return view.pick(ray) === k;
  });
  ok('a tap on each animal picks it', hits.every(Boolean));
  ray.setFromCamera({ x: 0.95, y: 0.95 }, camera);
  ok('a tap on empty ground picks nothing', view.pick(ray) === null);
  view.end();
  ok('end() takes everything away', !view.active && scene.children.length === before);
}
ok('a lone kind stands in the middle', JSON.stringify((() => { const v = new PenView({ scene, camera }); v.start({ x: 0, y: 0, z: 0 }, ['pig']); const p = v.animals.get('pig').root.position; const r = [p.x, p.z]; v.end(); return r; })()) === '[0,0]');
ok('every task is a tap except the cow', Object.entries(PEN_TASKS).every(([k, t]) => t.hold === (k === 'cow')));
ok('made list text', madeText({ egg: 2, raw_meat: 1, milk: 1 }) === '2 eggs, 1 raw meat and 1 milk');

// --- the machine and the world switch ---
const worldDuilt = () => {
  const { g, pen, put } = game();
  put('chicken', 2); put('cow', 1);
  return { g, pen, put };
};
const gameWith = (duilt) => ({ duilt, scene, camera, uiRoot: el(), world: { getBlock: () => 0 },
  ui: { toast(t) { this.last = t; } }, endMachine() {}, openMachine(m, at) { m.start('k', at); } });
{
  const a = worldDuilt(), b = worldDuilt();
  b.pen.id = a.pen.id; // the same structure id in a second world
  const fake = gameWith(a.g);
  ok('Start opens the close-up', startHandPen.call(fake, a.pen) && fake.penMachine.view.kinds.join() === 'chicken,cow');
  const m = fake.penMachine;
  ok('Take is refused before any task', !m.take());
  m.press('chicken'); m.press('cow');
  ok('the hold task is not finished by a press', m.view.doneKinds.join() === 'chicken' && m.made.egg === 2);
  m.update(HOLD_SECONDS + 0.1);
  ok('the made list is live: eggs, milk and meat', m.made.egg === 2 && m.made.milk === 1 && m.view.doneKinds.length === 2);
  ok('Take pays in world A', m.take() && m.result.ok && a.g.inventory.countOf('egg') === 2 && a.g.handWork.left(a.pen) > 0);
  ok('the result card names the rest', /<p[^>]*>2 eggs, [^<]*The pen rests \d+:\d\d\.<\/p>/.test(m.bar.el.innerHTML));
  fake.penMachine.end();
  // A second world in the same page: the same machine must play against it.
  fake.duilt = b.g;
  ok('world B: Start works, the pen is ready', startHandPen.call(fake, b.pen) && fake.penMachine.game === b.g);
  m.press('chicken');
  ok('world B pays into world B and owns the rest', m.take() && m.result.ok && b.g.inventory.countOf('egg') === 2 && b.g.handWork.left(b.pen) > 0 && a.g.inventory.countOf('egg') === 2);
  m.end();
  // A refused Take says why.
  startHandPen.call(fake, b.pen) ;
}
{
  const { g, pen, put } = game();
  put('chicken', 2);
  const fake = gameWith(g);
  startHandPen.call(fake, pen);
  const m = fake.penMachine;
  m.press('chicken');
  g.handWork.state.set(pen.id, { left: 750, credit: {} }); // it began to rest while the round was open
  ok('a refused Take pays nothing', m.take() && !m.result.ok && count(g, 'egg') === 0);
  ok('the card says nothing was given, why and the time', /Nothing was given\. The pen is still resting, 12:30 left\./.test(m.bar.el.innerHTML));
}
{
  const { g, pen } = game();
  const fake = gameWith(g);
  ok('no animals: Start is refused with the plain words', !startHandPen.call(fake, pen) && fake.ui.last.title === 'No animals in the pen.');
  ok('penStage: kinds only from the pen', penStage(pen, g.herd).kinds.length === 0);
}

console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
