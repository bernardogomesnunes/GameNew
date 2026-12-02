// PEN-1: a staffed pen's meat reaches a chest in the starter cellar.
import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { DESIGN_FOR_STRUCTURE } from '../src/config/starterDesigns.js';
import { digCellar } from '../src/game/GameStructures.js';
import { CELLAR_DEPTH } from '../src/config/food.js';
import { AIR } from '../src/config/blocks.js';
import { Inventory } from '../src/items/Inventory.js';
import { penProduce, penAnimals } from '../src/duilt/Ranch.js';
import { ITEMS_BY_ID, isFood } from '../src/config/items.js';
import { JOB_FOR_BUILDING, JOB_OUTFITS } from '../src/config/outfits.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const DIRT = 2, STONE = 3, GRASS = 1, SURFACE = 40;
function land() {
  const world = new World({ sizeX: 96, sizeZ: 96, height: 64 });
  for (let x = 0; x < 96; x++) for (let z = 0; z < 96; z++) {
    for (let y = 0; y < 31; y++) world.setBlock(x, y, z, STONE);
    for (let y = 31; y < SURFACE; y++) world.setBlock(x, y, z, DIRT);
    world.setBlock(x, SURFACE, z, GRASS);
  }
  return world;
}
function stampCellar(world, x = 20, z = 20) {
  const design = DESIGN_FOR_STRUCTURE.get('cellar');
  const at = { x, y: SURFACE + 1 - CELLAR_DEPTH, z };
  const digs = [];
  for (const b of design.blocks) {
    const c = { x: at.x + b.dx, y: at.y + b.dy, z: at.z + b.dz, prev: 0, next: b.type };
    if (b.type === AIR) digs.push(c); else world.setBlock(c.x, c.y, c.z, b.type);
  }
  const game = { world, applyChanges(changes) { for (const c of changes) world.setBlock(c.x, c.y, c.z, c.next); return true; } };
  digCellar.call(game, at, digs);
  return at;
}

const world = land();
const at = stampCellar(world);
const g = new DuiltGame({ world, scene: new THREE.Scene(), bus: null, age: 3 });
const now = Date.now();
const mk = (type, region) => {
  const s = { id: g.structures.nextId++, type, region, valid: true, locked: true, claimedAt: now, lastPaidAt: now, brokenReason: null, excludes: [], tier: 0 };
  g.structures.structures.push(s);
  return s;
};
const box = (x, z) => ({ minX: x, maxX: x + 5, minY: SURFACE + 1, maxY: SURFACE + 3, minZ: z, maxZ: z + 5 });
const pen = mk('pen', box(40, 40));
const home = mk('house', box(50, 40));
const hall = mk('work_hall', box(60, 40));
for (const type of ['cow', 'cow', 'chicken', 'chicken']) g.herd.push({ type, x: 42.5, y: SURFACE + 1, z: 42.5, penId: pen.id });
const key = `${at.x + 3},${at.y + 1},${at.z + 3}`;
const chest = { inventory: new Inventory({ slots: 8 }) };
g.chests.set(key, chest);

ok('raw_meat is food', isFood('raw_meat') && ITEMS_BY_ID.get('raw_meat').kind === 'food');
ok('pen counts its 4 animals', penAnimals(pen, g.herd).length === 4);
ok('pen makes raw_meat', (penProduce(pen, g.herd).raw_meat ?? 0) >= 1);
ok('the starter cellar room is a cellar', g.cellarOf(key) === true);
ok('the chest in it is a cellar chest', g.cellarChests().length === 1);

const collect = () => g.structures.collect({
  now: now + 3 * 86400_000, worked: g.workedIds(),
  producesFor: (s) => g.producesFor(s), bonusFor: (id) => g.settlers.bonusFor(id),
});

g.workGraceUntil = null;
let r = collect();
ok('no worker: nothing made', !r.raw_meat && chest.inventory.countOf('raw_meat') === 0);

const person = { id: 1, name: 'Ann', homeId: home.id, trade: 'farmer', x: 51, y: SURFACE + 1, z: 41, workId: null, band: 'content', mood: 80 };
g.settlers.people.push(person);
ok('Work Hall lists the pen as a workplace', g.jobs.workOptions().some((k) => k.type === 'pen' && k.free === 1));
const a = g.jobs.assign(1, 'work:pen', hall.id);
ok('Work Hall sends the villager to the pen', a.ok && person.workId === pen.id);
ok('the pen job has a herder outfit', JOB_FOR_BUILDING.pen === 'herder' && !!JOB_OUTFITS.herder?.tool);
ok('the pen is staffed', g.workedIds().has(pen.id));

pen.lastPaidAt = now;
g.structures.lastCollectAt = now;
r = collect();
ok('staffed: raw_meat made', r.raw_meat >= 1);
ok('the meat is in the cellar chest, not the bag', chest.inventory.countOf('raw_meat') === r.raw_meat && g.inventory.countOf('raw_meat') === 0);

console.log(f ? `${f} FAILED` : 'all passed');
process.exit(f ? 1 : 0);
