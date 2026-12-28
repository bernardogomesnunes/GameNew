import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { Mobs } from '../src/world/Mobs.js';
import { MOBS_BY_ID } from '../src/config/mobs.js';
import { BLOCKS_BY_ID, AMBER_LOG, isGate, isOpenGate } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { STRUCTURES_BY_ID, CAMP_STRUCTURES, structuresForAge } from '../src/config/structures.js';
import { STARTER_DESIGNS } from '../src/config/starterDesigns.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { DINOSAURS } from '../src/duilt/Ranch.js';
import { campSpot, campFault, campLand, oldSpot, eraRefuses, amberLeft, noteAmber, AMBER_A_DAY, Tug, FIGHTS, CAMP_HALF } from '../src/duilt/Camp.js';
import * as Camp from '../src/game/GameCamp.js';
import { toggleGate } from '../src/game/GameStructures.js';
import { inPast } from '../src/world/past.js';

/**
 * PAST-1, the camp in the Past. Asked for directly on 28 December: "In the
 * past and future we are missing stuff to do ... catching dinosaurs and
 * building something there like a small settlement", then "how do u get
 * amber".
 */

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const genOf = (seed) => new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0 });

// --- the spot -------------------------------------------------------------------------------------

{
  let worst = 0, few = Infinity;
  for (const seed of [1, 2, 77, 4242, 90211, 5150, 41, 71823]) {
    const gen = genOf(seed), at = campSpot(gen);
    worst = Math.max(worst, campFault(gen, at.x, at.z));
    let n = 0;
    for (let x = at.x - 72; x < at.x + 72; x++) for (let z = at.z - 72; z < at.z + 72; z++) if (gen.amberAt(x, z)) n++;
    few = Math.min(few, n);
  }
  ok(`you arrive on dry, nearly flat ground (worst fault ${worst} of 8 worlds)`, worst < 15);
  ok(`with amber in the trunks round it (${few} or more)`, few >= 8);
}

// --- amber ----------------------------------------------------------------------------------------

const gen = genOf(77), world = new World({ gen, height: WORLD_HEIGHT }), at = campSpot(gen);
{
  const all = [];
  for (let x = at.x - 60; x < at.x + 60; x++) for (let z = at.z - 60; z < at.z + 60; z++) { const a = gen.amberAt(x, z); if (a) all.push(a); }
  ok('every lump the map marks stands in the world', all.length && all.every((a) => world.getBlock(a.x, a.y, a.z) === AMBER_LOG));
  ok('at a height you reach from the ground', all.every((a) => a.y - gen.heightAt(a.x, a.z) <= 4));
  let home = 0;
  for (let x = -200; x < 200; x++) for (let z = -200; z < 200; z++) if (gen.amberAt(x, z)) home++;
  ok('and none grows at home', home === 0);
  ok('it breaks into amber, and glows in the dark', BLOCKS_BY_ID.get(AMBER_LOG).drops === 'amber' && BLOCKS_BY_ID.get(AMBER_LOG).glows);
}

const DAY = 86400_000;
{
  const pen = {};
  noteAmber(pen, 9, DAY * 5);
  ok('a pen that dug up 9 has 3 left today', amberLeft(pen, 5, DAY * 5 + 1000) === AMBER_A_DAY - 9);
  noteAmber(pen, 3, DAY * 5 + 2000);
  ok('and then none', amberLeft(pen, 5, DAY * 5 + 3000) === 0);
  ok('until tomorrow', amberLeft(pen, 5, DAY * 6 + 1) === 5);
}

// --- the rope -------------------------------------------------------------------------------------

const play = (type, seed, pulls) => {
  const t = new Tug(type, rng(seed));
  let s = 0;
  while (!t.over && s < 120) { t.step(1 / 30, pulls(t)); s += 1 / 30; }
  return { over: t.over, s };
};
for (const type of DINOSAURS) {
  const runs = Array.from({ length: 40 }, (_, k) => play(type, k * 97 + 5, (t) => !t.bucking));
  const longest = Math.max(...runs.map((r) => r.s));
  ok(`pull while it is calm and ease off while it bucks: a ${type} is yours every time (${longest.toFixed(0)}s at most)`, runs.every((r) => r.over === 'caught') && longest < 40);
  ok('  hold on through everything and the rope mostly snaps', Array.from({ length: 40 }, (_, k) => play(type, k * 97 + 5, () => true)).filter((r) => r.over === 'snapped').length >= 24);
  ok('  never pull and it slips away', play(type, 9, () => false).over === 'slipped');
}
ok('a raptor tires first and a long-neck last', FIGHTS.raptor.tire < FIGHTS.trike.tire && FIGHTS.trike.tire < FIGHTS.longneck.tire);
{
  const rope = RECIPES.find((r) => r.id === 'rope');
  ok('rope is made at a workbench from string and hide', rope?.station === 'workbench' && rope.inputs.string && rope.inputs.hide && ITEMS_BY_ID.has('rope'));
}

// --- the camp's land and its buildings ------------------------------------------------------------

ok('three buildings, for the camp alone', CAMP_STRUCTURES.map((s) => s.id).join() === 'camp_hut,dino_pen,camp_lookout' && !structuresForAge(12).some((s) => s.era));
ok('none of them stands at home', /camp in the Past/.test(eraRefuses(STRUCTURES_BY_ID.get('dino_pen'), 40, 0)));
ok('and nothing else stands there', /hut, a dinosaur pen and a lookout/.test(eraRefuses(STRUCTURES_BY_ID.get('house'), at.x, 0)));

const d = new DuiltGame({ world, scene: new THREE.Scene() });
d.territory.setAge(12);
d.inventory.grow(400);
ok('before you go there is no camp', !d.territory.camp);
const camp = d.campSpot();
d.time.pastVisited = true;
d.holdLand();
ok(`from then on ${CAMP_HALF * 2} blocks each way are yours`, d.territory.holds(camp.x, camp.z) && d.territory.holds(camp.x + CAMP_HALF - 1, camp.z) && !d.territory.holds(camp.x + CAMP_HALF + 2, camp.z));
ok('the list there offers the three', d.buildingsAt(camp.x).length === 3 && d.buildingsAt(0).every((s) => !s.era));

const put = (id, ax, az) => {
  const s = STARTER_DESIGNS.find((q) => q.structure === id), e = s.extent, y = gen.heightAt(camp.x, camp.z);
  for (let x = ax - 3; x <= ax + e.x + 3; x++) for (let z = az - 8; z <= az + e.z + 3; z++) {
    for (let k = y; k < y + 30; k++) if (world.getBlock(x, k, z)) world.setBlock(x, k, z, 0);
    for (let k = y - 1; k > y - 12; k--) if (!world.isSolid(x, k, z)) world.setBlock(x, k, z, 2);
  }
  for (const [item, n] of Object.entries(s.cost)) d.inventory.add(item, n);
  const plan = d.starterPlacement(id, { x: ax, y, z: az });
  if (!plan.ok) return { ok: false, reason: plan.reason };
  const region = { minX: ax, maxX: ax + e.x, minY: y, maxY: y + e.y, minZ: az, maxZ: az + e.z };
  const no = d.planRefuses(id, plan, region);
  if (no) return { ok: false, reason: no };
  for (const q of plan.changes) world.setBlock(q.x, q.y, q.z, q.next);
  return d.claim(region, id, { planned: true });
};
const built = [put('camp_hut', camp.x - 18, camp.z - 14), put('camp_lookout', camp.x + 8, camp.z - 14), put('dino_pen', camp.x - 6, camp.z + 6)];
ok(`all three plans are taken (${built.map((r) => r.reason).join(' ')})`, built.every((r) => r.ok));
ok('and count as standing', ['camp_hut', 'dino_pen', 'camp_lookout'].every((t) => d.campBuilding(t)));

// --- catching one and leading it in --------------------------------------------------------------

const mobs = new Mobs({ world, rand: rng(3), cap: 0 });
const pen = d.campBuilding('dino_pen').region;
const toasts = [];
const game = {
  world, duilt: d, mobs, scene: new THREE.Scene(), selectedItemId: 'rope',
  player: { position: new THREE.Vector3(camp.x + 0.5, pen.minY, camp.z - 2.5), velocity: new THREE.Vector3(), yaw: 0, lookDirection() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); } },
  ui: { toast: (t) => toasts.push(t.title) },
  tugBar: { show() {}, update() {}, hide() {} },
  sound: null, water: null, lava: null, remeshDirty() {}, blockOverlapsPlayerAABB: () => false,
};
for (const [k, fn] of Object.entries(Camp)) game[k] = fn;
const step = (dt) => { game.tickCamp(dt); mobs.tick(dt, game.player.position); };
const walk = (x, z, speed = 3.5) => {
  const p = game.player.position;
  for (let n = 0; n < 600; n++) {
    const dx = x - p.x, dz = z - p.z, far = Math.hypot(dx, dz);
    if (far < 0.05 || (n > 5 && !game.led)) break;
    const k = Math.min(1, (speed / 20) / far);
    p.x += dx * k; p.z += dz * k; game.player.yaw = Math.atan2(-dx, -dz);
    step(1 / 20);
  }
};

for (const type of DINOSAURS) {
  const spec = MOBS_BY_ID.get(type), p = game.player.position;
  p.set(camp.x + 0.5, pen.minY, camp.z - 1.5); game.player.yaw = 0;
  const m = mobs.make(spec, p.x, p.y, p.z - 6);
  mobs.list.push(m);
  d.inventory.add('rope', 1);
  const had = d.inventory.countOf('rope');
  ok(`a ${type} ahead of you is in reach of the rope`, game.ropeTarget() === m && game.throwRope() && !!game.tug);
  for (let n = 0; n < 1200 && game.tug; n++) { game.tug.pulling = !game.tug.sim.bucking; step(1 / 20); }
  ok('  worn out, it follows you, and the rope is still yours', game.led === m && d.inventory.countOf('rope') === had);
  const gates = [];
  for (let x = pen.minX; x <= pen.maxX; x++) if (isGate(world.getBlock(x, pen.minY, pen.minZ))) gates.push(x);
  const swing = () => toggleGate.call(game, { x: gates[0], y: pen.minY, z: pen.minZ, block: world.getBlock(gates[0], pen.minY, pen.minZ) });
  swing();
  ok('  one touch opens all three gates', gates.length === 3 && gates.every((x) => isOpenGate(world.getBlock(x, pen.minY, pen.minZ))));
  walk(gates[1] + 0.5, pen.minZ - 2);
  walk(gates[1] + 0.5, pen.maxZ - 1.5);
  for (let n = 0; n < 200 && game.led; n++) step(1 / 20);
  ok(`  you walk in, it comes after you, and it is penned (${m.x.toFixed(1)}, ${m.z.toFixed(1)})`, !game.led && !!m.penId && d.herd.includes(m));
  swing();
  p.set(camp.x + 0.5, pen.minY, camp.z - 1.5);
  for (let n = 0; n < 400; n++) step(1 / 20);
  ok('  shut in, it stays', m.x > pen.minX && m.x < pen.maxX + 1 && m.z > pen.minZ && m.z < pen.maxZ + 1);
}
ok('three penned', d.time.penned === 3 && d.herd.length === 3);

// --- letting go, snapping ------------------------------------------------------------------------

{
  const p = game.player.position;
  game.player.yaw = 0;
  const m = mobs.make(MOBS_BY_ID.get('raptor'), p.x, p.y, p.z - 6);
  mobs.list.push(m);
  d.inventory.add('rope', 1);
  const had = d.inventory.countOf('rope');
  game.throwRope(); game.endTug('let go');
  ok('let go and it is wild again, the rope yours', !m.tugged && !game.led && d.inventory.countOf('rope') === had);
  game.throwRope(); game.endTug('snapped');
  ok('a snapped rope is gone', d.inventory.countOf('rope') === had - 1);
  mobs.list.splice(mobs.list.indexOf(m), 1);
}

// --- what the pen gives --------------------------------------------------------------------------

{
  const s = d.campBuilding('dino_pen'), spec = STRUCTURES_BY_ID.get('dino_pen');
  const cellar = () => d.structures.lastMade?.[s.id] ?? 0;
  ok('the first two dig up an amber each every time, with no villager', d.producesFor(s).amber === 2);
  let got = 0;
  const t0 = Math.floor(Date.now() / DAY) * DAY + DAY * 2;
  const real = Date.now;
  try {
    for (let k = 1; k <= 40; k++) {
      Date.now = () => t0 + k * 60_000 * 21;
      const n = d.producesFor(s).amber ?? 0;
      noteAmber(s, n); got += n;
    }
  } finally { Date.now = real; }
  ok(`and ${AMBER_A_DAY} at most in a real day (${got} in 14 hours)`, got === AMBER_A_DAY && spec.selfKept && cellar() >= 0);
}

// --- the lookout, and a save ---------------------------------------------------------------------

game.tickCamp(2);
ok('with a lookout up, raptors keep out of the camp', mobs.warded(camp.x, camp.z) && !mobs.warded(camp.x + 80, camp.z));
ok('and the map shows the amber', game.amberNear().length > 0 && game.amberNear().every((a) => a.kind === 'amber'));
{
  const data = JSON.parse(JSON.stringify(d.toJSON()));
  const again = new DuiltGame({ world, scene: new THREE.Scene() });
  again.loadJSON(data);
  ok('a save keeps the camp, its buildings and its animals', again.time.camp.x === camp.x && again.time.penned === 3 && again.herd.length === 3 && !!again.campBuilding('dino_pen') && again.territory.holds(camp.x, camp.z));
  ok('and today\'s amber', again.campBuilding('dino_pen').dug?.n === d.campBuilding('dino_pen').dug?.n);
}
{
  const old = new DuiltGame({ world, scene: new THREE.Scene() });
  old.time.pastVisited = true;
  const was = oldSpot(gen);
  ok('a world that had been to the Past keeps its machine where it stood', old.campSpot().x === was.x && old.campSpot().z === was.z && inPast(was.x, 0));
}
ok('the land is a square', campLand({ x: 0, z: 0 }).maxX - campLand({ x: 0, z: 0 }).minX === CAMP_HALF * 2 - 1);

process.exit(f ? 1 : 0);
