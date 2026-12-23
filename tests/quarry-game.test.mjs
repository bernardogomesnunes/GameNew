// MINI-12: the quarry's 3D game rules. The rock-face finder on 3 fixtures, taps per pickaxe,
// the made list per crack, the pay, wear and rest of a finished round, and Leave cancels.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { QUARRY_ROUND, QUARRY_CRACKS } from '../src/duilt/HandWork.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { quarryGame, findRockFace, tapsFor } from '../src/games/quarryGame.js';
import { restText } from '../src/ui/GameBar.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- the face finder, on a plain grid world --------------------------------------
const grid = (fill) => { const m = new Map(); return { set: (x, y, z, id) => m.set(`${x},${y},${z}`, id), getBlock: (x, y, z) => fill(x, y, z, m) ?? m.get(`${x},${y},${z}`) ?? 0 }; };
const region = { minX: 0, maxX: 9, minY: 0, maxY: 5, minZ: 0, maxZ: 9 };
{
  // Fixture 1: a solid slab of stone at z = 0..2 (everything x 0..9), open to +z: the face looks along +z.
  const w = grid((x, y, z) => (z <= 2 && y <= 5 ? 3 : 0));
  const face = findRockFace(w, region, { x: 5, y: 1, z: 8 });
  ok('slab: finds a 3 by 3 face looking +z at the open side (z = 2)', face && face.normal.z === 1 && face.cells.length === 9 && face.cells.every((c) => c.z === 2));
  const near = findRockFace(w, region, { x: 1, y: 1, z: 8 });
  ok('slab: the patch nearest the player is chosen', near.center.x < face.center.x + 0.01 && near.center.x <= 2.5 + 1e-9);
}
{
  // Fixture 2: only 5 of 9 cells are rock with air in front: no face. 6 is enough.
  const mk = (n) => { const w = grid(() => undefined); let k = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (k++ < n) w.set(3 + i, 1 + j, 4, 8); return w; };
  ok('5 of 9 rock cells: no face', findRockFace(mk(5), region, null) === null);
  const six = findRockFace(mk(6), region, null);
  ok('6 of 9 rock cells: a face with 6 cells', six && six.cells.length === 6);
  const covered = grid(() => undefined);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { covered.set(3 + i, 1 + j, 4, 3); covered.set(3 + i, 1 + j, 5, 3); covered.set(3 + i, 1 + j, 3, 3); covered.set(2, 1 + j, 4 + i - 1, 3); covered.set(6, 1 + j, 4 + i - 1, 3); }
  ok('rock with rock on every side has no face: nothing is open to the player', findRockFace(covered, { ...region, minX: 3, maxX: 5, minZ: 4, maxZ: 4 }, null) === null);
}
{
  // Fixture 3: the four coloured stones and cobblestone count as rock; marble and dirt do not; an x-facing wall works.
  const ids = [3, 8, 235, 236, 237, 238, 3, 8, 235];
  const w = grid((x, y, z) => (x === 0 && z >= 3 && z <= 5 && y >= 1 && y <= 3 ? ids[(y - 1) * 3 + (z - 3)] : 0));
  const face = findRockFace(w, region, { x: 8, y: 2, z: 4 });
  ok('a wall facing +x made of stone, cobble and the coloured stones is a face', face && face.normal.x === 1 && face.cells.length === 9);
  const wrong = grid((x, y, z) => (x === 0 && z >= 3 && z <= 5 && y >= 1 && y <= 3 ? (y === 1 ? 17 : y === 2 ? 2 : 3) : 0));
  ok('marble and dirt are not rock: only the top row counts, 3 cells', findRockFace(wrong, region, null) === null);
}

// --- taps per pickaxe ---------------------------------------------------------------
ok('Stone Pickaxe 3 taps, Iron 2, Gold, Sky, Dark and Diamond 1', tapsFor('pickaxe') === 3 && tapsFor('pickaxe_iron') === 2 && ['pickaxe_gold', 'pickaxe_sky', 'pickaxe_dark', 'pickaxe_diamond'].every((id) => tapsFor(id) === 1));

// --- a round on the real game and the shell ------------------------------------------
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
// Build a rock face in the world: a 5 wide, 5 tall, 3 deep block of stone with its +z side open.
const base = { x: 20, y: 40, z: 20 };
const saved = [];
for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) for (let z = 0; z < 4; z++) {
  const id = world.getBlock(base.x + x, base.y + y, base.z + z);
  saved.push([base.x + x, base.y + y, base.z + z, id]);
  world.setBlock(base.x + x, base.y + y, base.z + z, z <= 2 ? 3 : 0);
}
const mkRound = (over = {}) => {
  const g = new DuiltGame({ world, scene: new THREE.Scene(), bus: null });
  const s = { id: g.structures.nextId++, type: 'quarry', region: { minX: base.x, maxX: base.x + 4, minY: base.y, maxY: base.y + 4, minZ: base.z, maxZ: base.z + 3 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0, ...over };
  g.structures.structures.push(s);
  g.inventory.add('pickaxe', 1);
  let held = 'pickaxe';
  const scene = g.scene ?? new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const bar = { el: {}, height: 230, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() {}, flash() { this.flashed = (this.flashed ?? 0) + 1; } };
  const events = { left: 0, done: 0 };
  const shell = new BuildingGame({ scene, camera, game: g, world, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar, held: () => held, near: () => ({ x: base.x + 2, y: base.y + 1, z: base.z + 8 }),
    onLeave: () => { events.left++; shell.end(); }, onDone: () => { events.done++; }, haptics: () => false, rand: () => 0 });
  return { g, s, shell, bar, events, hold: (id) => { held = id; }, scene };
};
const bag = (g) => g.inventory.slots.reduce((n, x) => n + (x?.count ?? 0), 0);
const strike = (shell, n) => { let ev; for (let i = 0; i < n; i++) ev = shell.act(); return ev; };
{
  const t = mkRound();
  const o = t.shell.open(quarryGame, t.s);
  ok('a quarry with a face and a pickaxe opens', o.ok);
  t.shell.start();
  ok('the world cells of the face are hidden for the round', world.getBlock(base.x + 2, base.y + 2, base.z + 2) === 0 && [...world.hidden.values()].filter((c) => c.z === base.z + 2).length === 9);
  ok('and beyond them only what stood between the face and the camera', [...world.hidden.values()].every((c) => c.z >= base.z + 2));
  ok('the camera looks at the face from +z and above', t.shell.round.dir.z > 0.8 && t.shell.round.dir.y > 0.3);
  ok('9 blocks of real stone, one lit target', t.shell.round.blocks.length === 9 && quarryGame.targets(t.shell.round).length === 1);
  ok('the bar opens at 0%, nothing made, verb Chip', t.bar.renders[0].verb === 'Chip' && t.bar.renders[0].progress === 0 && Object.keys(t.bar.renders[0].made).length === 0);
  const lit0 = quarryGame.targets(t.shell.round)[0];
  ok('2 taps with a Stone Pickaxe only chip', strike(t.shell, 2).fx === 'chip' && quarryGame.made(t.shell.round).stone == null);
  const e3 = strike(t.shell, 1);
  ok('the 3rd tap splits the block: crack event, made list 3 stone', e3.fx === 'crack' && JSON.stringify(quarryGame.made(t.shell.round)) === '{"stone":3}');
  ok('the split block goes dark and the next block is lit', lit0.userData.split && quarryGame.targets(t.shell.round)[0] !== lit0 && lit0.scale.x < 1);
  strike(t.shell, 3);
  ok('after crack 2 the list shows 5 stone and 1 each of 4 coloured stones', JSON.stringify(quarryGame.made(t.shell.round)) === JSON.stringify({ stone: 5, stone_white: 1, stone_grey: 1, stone_orange: 1, stone_turquoise: 1 }));
  ok('the round is not paid before the last crack', bag(t.g) === 1 && t.g.handWork.left(t.s) === 0);
  strike(t.shell, 3);
  t.shell.update(0.016);
  ok('the 3rd crack finishes the round and the card shows', t.shell.result?.ok === true && t.events.done === 1);
  const r = t.shell.result;
  ok('pays 8 stone and 1 white, grey, orange, turquoise into the bag', r.made.stone === 8 && r.made.stone_white === 1 && r.made.stone_grey === 1 && r.made.stone_orange === 1 && r.made.stone_turquoise === 1 && bag(t.g) === 1 + 12);
  ok('wear is 12, 1 an item made; 108 left on the card', t.g.inventory.findTool('pickaxe').slot.wear === 12 && r.wearLeft === 108 && r.toolId === 'pickaxe');
  ok('rest is 3 cracks x 90 s = 4:30', r.left === 270 && restText(r.left) === '4:30' && t.g.handWork.left(t.s) === 270);
  ok('Start is refused while resting, with the time', t.shell.open(quarryGame, t.s).reason === 'Resting.');
  t.shell.update(0.016);
  ok('a second update does not pay twice', bag(t.g) === 13);
  t.shell.leave();
  ok('Leave after the card only closes: world blocks restored, nothing left in the scene', world.getBlock(base.x + 2, base.y + 2, base.z + 2) === 3 && !world.hidden?.size && t.scene.children.length === 0);
}
{
  const t = mkRound();
  t.shell.open(quarryGame, t.s);
  t.shell.start();
  strike(t.shell, 5);
  t.shell.leave();
  ok('Leave mid-round pays nothing, wears nothing, rests nothing', bag(t.g) === 1 && t.g.inventory.findTool('pickaxe').slot.wear === 0 && t.g.handWork.left(t.s) === 0 && t.events.done === 0);
  ok('Leave puts the rock back and the view offset away', world.getBlock(base.x + 2, base.y + 2, base.z + 2) === 3 && !t.shell.camera.view?.enabled);
  ok('the game starts again at once', t.shell.open(quarryGame, t.s).ok && t.g.handWork.status(t.s).ok);
  t.shell.end();
}
{
  const t = mkRound();
  t.shell.open(quarryGame, t.s);
  t.shell.start();
  t.hold('apple');
  ok('with something else in hand a tap does nothing and the hint says Select your pickaxe.', t.shell.act() === null && t.shell.model().hint === 'Select your pickaxe.' && t.shell.round.hits === 0 && t.bar.flashed >= 1);
  t.hold('pickaxe_iron');
  t.g.inventory.add('pickaxe_iron', 1);
  ok('an Iron Pickaxe splits a block in 2 taps', strike(t.shell, 1).fx === 'chip' && strike(t.shell, 1).fx === 'crack');
  t.hold('pickaxe_diamond');
  t.g.inventory.add('pickaxe_diamond', 1);
  ok('a Diamond Pickaxe splits a block in 1 tap', strike(t.shell, 1).fx === 'crack' && t.shell.round.cracks === 2);
  ok('a tap on a dark block or sky is a miss', t.shell.tap(-0.99, 0.99) === null || t.shell.tap(-0.99, 0.99)?.fx === 'miss');
  t.shell.end();
}
{
  const t = mkRound();
  t.g.inventory.slots = t.g.inventory.slots.map(() => null);
  const r = t.shell.open(quarryGame, t.s);
  ok('no pickaxe in the bag: Start is refused with how to make one', !r.ok && r.reason === 'You need a pickaxe. Make a Stone Pickaxe from wood and stone.' && !world.hidden?.size);
  const far = mkRound({ region: { minX: 60, maxX: 66, minY: 20, maxY: 24, minZ: 60, maxZ: 66 } });
  const r2 = far.shell.open(quarryGame, far.s);
  ok('a region with no rock face: "No open rock face here. Dig into the rock first."', !r2.ok && r2.reason === 'No open rock face here. Dig into the rock first.');
  const staffed = mkRound();
  staffed.g.settlers.people.push({ id: 1, name: 'Ana', homeId: 99, workId: staffed.s.id, hungry: false, band: 'content', mood: 80 });
  ok('a staffed quarry refuses', staffed.shell.open(quarryGame, staffed.s).reason === 'A villager works here.');
}
{
  const t = mkRound();
  t.g.inventory.findTool('pickaxe').slot.wear = 115;
  t.shell.open(quarryGame, t.s);
  t.shell.start();
  strike(t.shell, 9);
  t.shell.update(0.016);
  ok('a pickaxe with 5 wear left breaks on the round: it still pays, the card says broke', t.shell.result.ok && t.shell.result.tool === 'worn' && !t.g.inventory.findTool('pickaxe') && t.bar.renders.at(-1).result.made.stone === 8);
  t.shell.end();
}
for (const [x, y, z, id] of saved) world.setBlock(x, y, z, id);
ok('3 cracks a round', QUARRY_CRACKS === 3 && Object.values(QUARRY_ROUND).reduce((n, v) => n + v, 0) === 12);
console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
