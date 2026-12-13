// MINI-13: the mine's 3D game rules. The deepest-wall finder, taps per ore and pickaxe, the 3 ore
// blocks planned at Start by the credit rule, the pay, wear and rest of a finished round, Leave cancels.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { mineGame, tapsFor, HARDNESS, ORE_BLOCKS } from '../src/games/mineGame.js';
import { findRockFace } from '../src/games/quarryGame.js';
import { restText } from '../src/ui/GameBar.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- taps ------------------------------------------------------------------------------
ok('Stone Pickaxe: coal, stone, copper 3; iron, gold 4; diamond, sunstone, nightstone 5', ['coal', 'stone', 'copper_ore'].every((i) => tapsFor('pickaxe', i) === 3) && ['iron_ore', 'gold_ore'].every((i) => tapsFor('pickaxe', i) === 4) && ['diamond', 'sunstone', 'nightstone'].every((i) => tapsFor('pickaxe', i) === 5));
ok('Iron Pickaxe and better take 1 less each: 2, 3, 4', ['pickaxe_iron', 'pickaxe_gold', 'pickaxe_sky', 'pickaxe_dark', 'pickaxe_diamond'].every((t) => tapsFor(t, 'coal') === 2 && tapsFor(t, 'gold_ore') === 3 && tapsFor(t, 'nightstone') === 4));
ok('all 8 mine items have a hardness', ['coal', 'stone', 'copper_ore', 'iron_ore', 'gold_ore', 'diamond', 'sunstone', 'nightstone'].every((i) => i in HARDNESS));

// --- the deepest wall --------------------------------------------------------------------
const grid = (fill) => ({ getBlock: (x, y, z) => fill(x, y, z) });
{
  const region = { minX: 0, maxX: 6, minY: 10, maxY: 20, minZ: 0, maxZ: 6 };
  const slab = grid((x, y, z) => (z <= 1 ? 3 : 0));
  const deep = findRockFace(slab, region, { x: 3, y: 18, z: 5 }, { deepest: true });
  const near = findRockFace(slab, region, { x: 3, y: 18, z: 5 });
  ok('deepest: the lowest 3 by 3 patch wins even when the player stands high', deep && deep.center.y === 11.5 && deep.cells.length === 9);
  ok('without deepest the patch nearest the player wins', near && near.center.y > deep.center.y);
}

// --- a round on the real game and the shell ----------------------------------------------
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
const base = { x: 20, y: 40, z: 20 };
const saved = [];
for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) for (let z = 0; z < 4; z++) {
  saved.push([base.x + x, base.y + y, base.z + z, world.getBlock(base.x + x, base.y + y, base.z + z)]);
  world.setBlock(base.x + x, base.y + y, base.z + z, z <= 2 ? 3 : 0);
}
const mkRound = (over = {}, plan = null) => {
  const g = new DuiltGame({ world, scene: new THREE.Scene(), bus: null });
  const s = { id: g.structures.nextId++, type: 'mine', region: { minX: base.x, maxX: base.x + 4, minY: base.y, maxY: base.y + 4, minZ: base.z, maxZ: base.z + 3 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0, ...over };
  g.structures.structures.push(s);
  g.inventory.add('pickaxe', 1);
  if (plan) g.handWork.planItems = (st, n) => ({ items: plan.slice(0, n), credit: { planned: 1 } });
  let held = 'pickaxe';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const bar = { el: {}, height: 230, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() {}, flash() { this.flashed = (this.flashed ?? 0) + 1; } };
  const events = { left: 0, done: 0 };
  const shell = new BuildingGame({ scene, camera, game: g, world, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar, held: () => held, near: () => ({ x: base.x + 2, y: base.y + 1, z: base.z + 8 }),
    onLeave: () => { events.left++; shell.end(); }, onDone: () => { events.done++; }, haptics: () => false, rand: () => 0 });
  return { g, s, shell, bar, events, hold: (id) => { held = id; }, scene };
};
const bag = (g) => g.inventory.slots.reduce((n, x) => n + (x?.count ?? 0), 0);
const targetOf = (shell, item) => shell.round.picks.find((p) => p.item === item && !p.done).base;
/** Hits `item`'s block `n` times as taps on that block. */
const hit = (t, item, n) => { let ev; for (let i = 0; i < n; i++) ev = t.shell.strike(targetOf(t.shell, item), targetOf(t.shell, item).position.clone()); return ev; };
{
  const t = mkRound();
  ok('a mine with a wall and a pickaxe opens', t.shell.open(mineGame, t.s).ok);
  const r = t.shell.round;
  ok('3 items planned at Start by the credit rule, each one of what the mine makes', r.items.length === ORE_BLOCKS && r.items.every((i) => i in t.g.handProduces(t.s)));
  ok('the plan saved nothing yet', !t.g.handWork.state.has(t.s.id));
  t.shell.start();
  ok('the wall cells are hidden for the round', world.hidden?.size === 9 && world.getBlock(base.x + 2, base.y + 2, base.z + 2) === 0);
  ok('9 blocks, 3 are ore targets', r.blocks.length === 9 && mineGame.targets(r).length === 3 && r.picks.every((p) => p.vein && p.base));
  ok('a point light (the lantern) flickers', r.pointLight.flicker > 0 && t.shell.lights.length === 3 && t.shell.lights[2].isPointLight);
  const i0 = t.shell.lights[2].intensity;
  t.shell.update(0.05); t.shell.update(0.05);
  ok('the lantern intensity moves', t.shell.lights[2].intensity !== i0);
  ok('the bar opens at 0%, verb Pick', t.bar.renders[0].verb === 'Pick' && t.bar.renders[0].progress === 0);
  const first = r.picks[0];
  ok('2 taps on a Stone Pickaxe copper or coal block only chip', (() => { const e = hit(t, first.item, tapsFor('pickaxe', first.item) - 1); return e.fx === 'chip' && !first.done; })());
  ok('the last tap pulls it out: crack event, 1 item in the made list', (() => { const e = hit(t, first.item, 1); return e.fx === 'crack' && first.done && mineGame.made(r)[first.item] === 1; })());
  ok('a tap on a block with no ore is a miss', t.shell.strike(r.blocks.find((b, k) => !r.picks.some((p) => p.k === k)), null)?.fx === 'miss');
  ok('nothing is paid before the third block', bag(t.g) === 1 && t.g.handWork.left(t.s) === 0);
  for (const p of r.picks.filter((x) => !x.done)) hit(t, p.item, tapsFor('pickaxe', p.item));
  t.shell.update(0.016);
  ok('the third block finishes the round and the card shows', t.shell.result?.ok === true && t.events.done === 1);
  const made = t.shell.result.made;
  ok('pays 1 item a block, 3 in the bag', Object.values(made).reduce((n, v) => n + v, 0) === 3 && bag(t.g) === 1 + 3);
  ok('wear is 3 and the card says 117 left', t.g.inventory.findTool('pickaxe').slot.wear === 3 && t.shell.result.wearLeft === 117);
  ok('rest is 3 x 100 s = 5:00', t.shell.result.left === 300 && restText(300) === '5:00' && t.g.handWork.left(t.s) === 300);
  ok('the credit is saved now that it paid', JSON.stringify(t.g.handWork.state.get(t.s.id).credit) === JSON.stringify(r.credit));
  ok('Start is refused while resting', t.shell.open(mineGame, t.s).reason === 'Resting.');
  t.shell.leave();
  ok('after the card Leave puts the rock back and clears the scene', world.getBlock(base.x + 2, base.y + 2, base.z + 2) === 3 && !world.hidden?.size && t.shell.scene.children.length === 0);
}
{
  const t = mkRound();
  t.shell.open(mineGame, t.s);
  t.shell.start();
  hit(t, t.shell.round.picks[0].item, 2);
  t.shell.leave();
  ok('Leave mid-round pays nothing, wears nothing, rests nothing, saves no credit', bag(t.g) === 1 && t.g.inventory.findTool('pickaxe').slot.wear === 0 && t.g.handWork.left(t.s) === 0 && !t.g.handWork.state.has(t.s.id) && t.events.done === 0);
  ok('and the game starts again at once', t.shell.open(mineGame, t.s).ok);
  t.shell.end();
}
{
  // Hard ore at the deepest level: iron and gold 4, diamond 5; an Iron Pickaxe 3 and 4.
  const t = mkRound({ tier: 4 }, ['iron_ore', 'gold_ore', 'diamond']);
  t.shell.open(mineGame, t.s);
  t.shell.start();
  ok('iron takes 4 taps with a Stone Pickaxe', hit(t, 'iron_ore', 3).fx === 'chip' && hit(t, 'iron_ore', 1).fx === 'crack');
  t.g.inventory.add('pickaxe_iron', 1);
  t.hold('pickaxe_iron');
  ok('gold takes 3 taps with an Iron Pickaxe', hit(t, 'gold_ore', 2).fx === 'chip' && hit(t, 'gold_ore', 1).fx === 'crack');
  ok('diamond takes 4 taps with an Iron Pickaxe', hit(t, 'diamond', 3).fx === 'chip' && hit(t, 'diamond', 1).fx === 'crack');
  t.shell.update(0.016);
  ok('the gems pay: iron ore, gold ore and a diamond; wear 3 on the Iron Pickaxe', t.shell.result?.made.diamond === 1 && t.shell.result.made.iron_ore === 1 && t.shell.result.made.gold_ore === 1 && t.g.inventory.findTool('pickaxe_iron').slot.wear === 3);
  ok('tier 4 rests less: 3 x its worker pace', t.shell.result.left === Math.round(3 * t.g.handWork.secondsPerItem(t.s)) && t.shell.result.left < 300);
  t.shell.end();
}
{
  const t = mkRound();
  t.shell.open(mineGame, t.s);
  t.shell.start();
  t.hold('apple');
  ok('with something else in hand a tap does nothing and the hint says Select your pickaxe.', t.shell.act() === null && t.shell.model().hint === 'Select your pickaxe.' && t.bar.flashed >= 1);
  t.shell.end();
}
{
  const t = mkRound();
  t.g.inventory.slots = t.g.inventory.slots.map(() => null);
  const r = t.shell.open(mineGame, t.s);
  ok('no pickaxe in the bag: Start is refused with how to make one', !r.ok && r.reason === 'You need a pickaxe. Make a Stone Pickaxe from wood and stone.' && !world.hidden?.size);
  const far = mkRound({ region: { minX: 60, maxX: 66, minY: 20, maxY: 24, minZ: 60, maxZ: 66 } });
  const r2 = far.shell.open(mineGame, far.s);
  ok('a region with no wall says "No rock wall here to work."', !r2.ok && r2.reason === 'No rock wall here to work.');
  const staffed = mkRound();
  staffed.g.settlers.people.push({ id: 1, name: 'Ana', homeId: 99, workId: staffed.s.id, hungry: false, band: 'content', mood: 80 });
  ok('a staffed mine refuses', staffed.shell.open(mineGame, staffed.s).reason === 'A villager works here.');
}
{
  const t = mkRound();
  t.g.inventory.findTool('pickaxe').slot.wear = 118;
  t.shell.open(mineGame, t.s);
  t.shell.start();
  for (const p of t.shell.round.picks) hit(t, p.item, tapsFor('pickaxe', p.item));
  t.shell.update(0.016);
  ok('a pickaxe with 2 wear left breaks on the round: it still pays, the card says broke', t.shell.result.ok && t.shell.result.tool === 'worn' && !t.g.inventory.findTool('pickaxe'));
  t.shell.end();
}
for (const [x, y, z, id] of saved) world.setBlock(x, y, z, id);
console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
