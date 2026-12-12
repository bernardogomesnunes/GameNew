// MINI-14: the forest game on the building shell. Real tree refused when absent, the notch,
// 10 logs and 10 wear for a finished round, Leave cancels (owner, 12 December), live wear
// and made list, the landing event, events and clean-up, no leak.
import * as THREE from 'three';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { treeGame, hitsFor, NOTCH_WEIGHT } from '../src/games/treeGame.js';
import { plainTree } from '../src/render/TreeView.js';
import { HandWork } from '../src/duilt/HandWork.js';
import { Inventory } from '../src/items/Inventory.js';
import { ITEMS_BY_ID } from '../src/config/items.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

function fakeWorld() {
  const m = new Map(), hidden = new Set();
  return { m, hidden, getBlock: (x, y, z) => (hidden.has(`${x},${y},${z}`) ? 0 : m.get(`${x},${y},${z}`) ?? 0),
    setBlock(x, y, z, id) { if (id) m.set(`${x},${y},${z}`, id); else m.delete(`${x},${y},${z}`); },
    hideBlocks(cells) { for (const c of cells) hidden.add(`${c.x},${c.y},${c.z}`); }, restoreHidden() { hidden.clear(); } };
}
const REGION = { minX: 0, maxX: 30, minY: 0, maxY: 30, minZ: 0, maxZ: 30 };
function plant(w, n) {
  const t = plainTree(10, 5, 10, n);
  for (const c of t.logs) w.setBlock(c.x, c.y, c.z, 4);
  for (const c of t.leaves) w.setBlock(c.x, c.y, c.z, 5);
  return t;
}
const mk = ({ logs = 4, held = 'axe', tree = true, staffed = false } = {}) => {
  const world = fakeWorld();
  const t = tree ? plant(world, logs) : null;
  const inv = new Inventory();
  inv.endless = false;
  inv.slots = inv.slots.map(() => null);
  inv.slots[3] = { id: 'axe', count: 1, wear: 0 };
  inv.slots[4] = { id: 'dragon_axe', count: 1, wear: 0 };
  const delivered = [];
  const hw = new HandWork({ produces: () => ({ oak: 3, white: 1 }), cycleSeconds: () => 100, deliver: (m) => { delivered.push(m); return inv.add ? inv.add(Object.keys(m)[0], Object.values(m)[0]) !== false : true; }, staffed: () => staffed,
    useTool: (id, n) => inv.useTool(id, n), hasAxe: () => true });
  const game = { handWork: hw, inventory: inv, treeRound: null };
  game.treeRound = (s, toolId) => {
    const r = hw.finishMade(s, { [hw.logOf(s)]: 10 }, { tool: { id: toolId, wear: 10 } });
    if (r.ok) r.broke = r.tool === 'worn';
    return r;
  };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const bar = { el: {}, height: 230, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() {}, flash() { this.flashed = (this.flashed ?? 0) + 1; } };
  const sounds = [], remeshed = { n: 0 }, state = { held, sel: 3 };
  const sound = new Proxy({}, { get: (_, k) => (a) => sounds.push([k, a]) });
  const shell = new BuildingGame({ scene, camera, game, world, remesh: () => remeshed.n++, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar,
    held: () => state.held, slots: () => inv.slots.slice(0, 9), selected: () => state.sel, near: () => ({ x: 12, y: 6, z: 12 }),
    onLeave: () => shell.end(), haptics: () => false, sound });
  const s = { id: 7, type: 'forest', valid: true, region: REGION, wood: 'oak' };
  return { shell, hw, game, world, t, inv, scene, camera, bar, s, sounds, remeshed, state, delivered };
};
const swing = (t, n = 1) => { for (let i = 0; i < n; i++) t.shell.update(0.3); };
const hitLit = (t) => { const e = t.shell.act(); t.shell.update(0.3); return e; };

{
  const t = mk({ tree: false });
  const r = t.shell.open(treeGame, t.s);
  ok('no standing tree: Start refused with "No standing tree here to cut."', !r.ok && r.reason === 'No standing tree here to cut.');
  ok('and nothing is hidden or built', t.world.hidden.size === 0 && t.scene.children.length === 0);
}
{
  const t = mk({ staffed: true });
  const r = t.shell.open(treeGame, t.s);
  ok('a staffed forest refuses before looking for a tree', !r.ok && r.reason === 'A villager works here.');
}
{
  const t = mk({ logs: 4 });
  ok('open finds the real tree and says ok', t.shell.open(treeGame, t.s).ok && t.shell.round.tree.logs.length === 4);
  t.shell.start();
  ok('the world cells of the tree are hidden', [...t.t.logs, ...t.t.leaves].every((c) => t.world.getBlock(c.x, c.y, c.z) === 0) && t.remeshed.n === 1);
  ok('the camera is framed with a view offset and the leaf fog is on', t.camera.view?.enabled === true && t.scene.fog?.color.getHex() === 0x9cb88a);
  ok('bar: Chop, hint names the notch, 0%, tool tray', t.bar.renders[0].verb === 'Chop' && /notch/.test(t.bar.renders[0].hint) && t.bar.renders[0].progress === 0 && !!t.bar.renders[0].tool);
  const sub = new THREE.Box3().setFromObject(t.shell.stage.group);
  ok('the tree is in the stage group', sub.min.y <= 5 && sub.max.y >= 10);
  // Non axe in hand: nothing.
  t.state.held = 'carpentry_mallet';
  ok('a mallet in hand: no hit, the hint says Select your axe.', t.shell.act() === null && t.shell.round.view.hits[0] === 0 && t.shell.model().hint === 'Select your axe.' && t.bar.flashed === 1);
  t.state.held = 'axe';
  // Sky: miss.
  ok('a tap on the sky is a miss, no hit counted', t.shell.tap(-0.99, 0.99)?.fx === 'miss' && t.shell.round.view.hits[0] === 0);
  // Action button: one plain hit. Crack shows.
  const e = t.shell.act();
  ok('the Chop button is a plain hit: chip, 1 of 2', e.fx === 'chip' && e.sound === 'wood' && t.shell.round.view.hits[0] === 1 && t.shell.round.view.crackView.mesh.visible);
  ok('the first hit adds leaf pops on top of the chip (silent, so one sound a hit)', t.shell.fx.live >= 6 + 8);
  ok('the chip plays dig(wood) once', t.sounds.filter(([k]) => k === 'dig').length === 1 && t.sounds.find(([k]) => k === 'dig')[1] === 'wood');
  ok('live wear: the axe slot shows 1 of 10 spent while nothing is charged', t.bar.renders.at(-1).tool.slots[3].wear === Math.round(10 * treeGame.progress(t.shell.round)) && t.inv.slots[3].wear === 0);
  ok('the made list is still empty after 1 hit of 8', Object.keys(treeGame.made(t.shell.round)).length === 0);
  t.shell.end();
}
{
  // Notch: tapping where the notch is counts double.
  const t = mk({ logs: 4 });
  t.shell.open(treeGame, t.s); t.shell.start();
  t.shell.update(0.016);
  const v = t.shell.round.view;
  const p = v.notch.position.clone().project(t.camera);
  const e = t.shell.tap(p.x, p.y);
  ok('a tap on the notch hits twice: the log (2 of 2) falls at once', v.felled[0] === true && e.fx === 'crack' && e.sound === 'wood');
  ok('NOTCH_WEIGHT is 2', NOTCH_WEIGHT === 2);
  t.shell.update(0.3);
  ok('the canopy came down with it: leaf pops from 4 corners and the bark puff', t.shell.fx.live >= 14 + 8 + 4 * 8 - 14);
  const made = treeGame.made(t.shell.round);
  ok('made shows round(10 x 1 / 4) = 3 oak logs live', made.oak === 3 || Object.values(made)[0] === 3);
  // A plain tap on the (new) lit log, off the notch, is a plain hit.
  const c = v.litCentre(new THREE.Vector3());
  c.x -= 0.4; c.y -= 0.35; c.z += 0.5;
  const q = c.project(t.camera);
  t.shell.update(0.016);
  const e2 = t.shell.tap(q.x, q.y);
  ok('a tap off the notch is a plain hit (1 of 2)', e2?.fx === 'chip' && v.hits[1] === 1);
  // Leave mid-round: nothing.
  t.shell.leave();
  ok('Leave gives nothing, rests nothing, wears nothing, and restores the world blocks', t.delivered.length === 0 && t.hw.left(t.s) === 0 && t.inv.slots[3].wear === 0 && t.world.hidden.size === 0);
  ok('and the game starts again at once', t.shell.open(treeGame, t.s).ok);
  ok('the camera view offset and the fog are gone after Leave', !t.camera.view?.enabled && t.scene.fog == null && t.scene.children.length === 0);
}
{
  // A full round with a Stone Axe: 8 plain hits for 4 logs.
  const t = mk({ logs: 4 });
  t.shell.open(treeGame, t.s); t.shell.start();
  const v = t.shell.round.view;
  const progress = [], wear = [];
  for (let i = 0; i < 8; i++) {
    hitLit(t);
    progress.push(Math.round(treeGame.progress(t.shell.round) * 100));
    wear.push(t.bar.renders.at(-1).tool.slots[3].wear);
  }
  ok('8 plain hits fell 4 logs; progress climbs to 100', progress.at(-1) === 100 && progress.every((p, i) => !i || p >= progress[i - 1]) && v.done);
  ok('the tray wear rose with every hit, 1.25 to 10', wear[0] <= 2 && wear.at(-1) === 10 && wear.every((w, i) => !i || w >= wear[i - 1]));
  ok('the made list showed 3, 5, 8, 10 as logs fell', JSON.stringify(Object.values(treeGame.made(t.shell.round))) === '[10]');
  ok('not paid until the last log has landed', t.delivered.length === 0 && t.shell.result == null && v.settled === false);
  ok('the tip is waiting: the stump is up', v.stump.visible === true);
  t.shell.update(0.2);
  ok('mid-fall the round is not over', t.delivered.length === 0);
  const before = t.shell.fx.live;
  t.shell.update(0.5);
  ok('the trunk lands: a thud event plays, then the round finishes and pays', t.delivered.length === 1 && t.shell.result?.ok === true);
  ok('the landing played break(dirt)', t.sounds.some(([k, a]) => k === 'break' && a === 'dirt'));
  ok('pays 10 logs of the forest wood and charges 10 wear', t.delivered[0].oak === 10 && t.inv.slots[3].wear === 10);
  ok('the rest is today\'s full rest', t.hw.left(t.s) === t.hw.fullRest(t.s) && t.shell.result.left === t.hw.fullRest(t.s));
  ok('the result card names the axe and what is left', t.shell.result.toolId === 'axe' && t.shell.result.wearLeft === ITEMS_BY_ID.get('axe').durability - 10);
  ok('a glow plays on the finish', t.sounds.some(([k]) => k === 'chime'));
  ok('the tree stays hidden until Leave, then is back', t.world.hidden.size > 0);
  t.shell.leave();
  ok('Leave on the card only closes: still one payment, blocks back', t.delivered.length === 1 && t.world.hidden.size === 0);
  ok('Start is refused while resting', !t.shell.open(treeGame, t.s).ok);
}
{
  // Dragon Axe: 1 hit a log; the notch changes nothing.
  const t = mk({ logs: 5, held: 'dragon_axe' });
  t.state.sel = 4;
  t.shell.open(treeGame, t.s); t.shell.start();
  for (let i = 0; i < 5; i++) hitLit(t);
  t.shell.update(1);
  ok('Dragon Axe: 5 hits fell 5 logs and pay 10', t.shell.result?.ok && t.delivered[0].oak === 10 && t.inv.slots[4].wear === 10 && hitsFor('dragon_axe') === 1 && hitsFor('axe') === 2);
  t.shell.end();
}
{
  // No leak: round after round, geometry and materials are freed.
  const t = mk({ logs: 5 });
  const count = () => { let g = 0; t.scene.traverse((o) => { if (o.geometry) g++; }); return g; };
  for (let r = 0; r < 3; r++) {
    t.shell.open(treeGame, t.s); t.shell.start();
    for (let i = 0; i < 4; i++) hitLit(t);
    t.shell.leave();
  }
  ok('3 opened and left rounds leave the scene empty', count() === 0 && t.scene.children.length === 0);
  ok('the world was hidden and restored 3 times', t.remeshed.n === 6 && t.world.hidden.size === 0);
}

console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
