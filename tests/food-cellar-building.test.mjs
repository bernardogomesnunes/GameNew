// FOOD-8: the Cellar building (docs/design/food-keeping.md, "The Cellar building").
import assert from 'node:assert/strict';
import { World } from '../src/world/World.js';
import { DESIGN_FOR_STRUCTURE } from '../src/config/starterDesigns.js';
import { STRUCTURES_BY_ID } from '../src/config/structures.js';
import { validateStructure } from '../src/structures/validate.js';
import { inCellar } from '../src/duilt/Cellar.js';
import { digCellar } from '../src/game/GameStructures.js';
import { CELLAR_DEPTH } from '../src/config/food.js';
import { AIR, STONE_BRICK, doorBlock, doorPart, shapeOf } from '../src/config/blocks.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };

const DIRT = 2, STONE = 3, GRASS = 1, SURFACE = 40;
const design = DESIGN_FOR_STRUCTURE.get('cellar');

/** Stone to y 30, dirt to 39, grass at 40: the aimed cell is y 41. */
function land() {
  const world = new World({ sizeX: 64, sizeZ: 64, height: 64 });
  for (let x = 0; x < 64; x++) for (let z = 0; z < 64; z++) {
    for (let y = 0; y < 31; y++) world.setBlock(x, y, z, STONE);
    for (let y = 31; y < SURFACE; y++) world.setBlock(x, y, z, DIRT);
    world.setBlock(x, SURFACE, z, GRASS);
  }
  return world;
}

/** What stampStarter does for a cellar: the paid blocks, then the free digs and the cover. */
function stamp(world, { x = 20, z = 20, aimedY = SURFACE + 1 } = {}) {
  const at = { x, y: aimedY - CELLAR_DEPTH, z };
  const digs = [];
  for (const b of design.blocks) {
    const c = { x: at.x + b.dx, y: at.y + b.dy, z: at.z + b.dz, prev: 0, next: b.type };
    if (b.type === AIR) digs.push(c); else world.setBlock(c.x, c.y, c.z, b.type);
  }
  const applied = [];
  const game = { world, applyChanges(changes) { for (const c of changes) world.setBlock(c.x, c.y, c.z, c.next); applied.push(...changes); return true; } };
  digCellar.call(game, at, digs);
  return { at, region: { minX: at.x, maxX: at.x + design.extent.x, minY: at.y, maxY: at.y + design.extent.y, minZ: at.z, maxZ: at.z + design.extent.z }, applied };
}
const inside = (at, dx = 3, dy = 1, dz = 3) => [at.x + dx, at.y + dy, at.z + dz];

check('the cellar is a structure with a design', () => {
  assert.ok(STRUCTURES_BY_ID.has('cellar'));
  assert.equal(STRUCTURES_BY_ID.get('cellar').age, 3);
  assert.equal(design.structure, 'cellar');
  assert.equal(design.id, 'starter_cellar');
});

check('the design is 9 by 7 and 7 high, its room 5 by 5 by 3', () => {
  assert.deepEqual(design.extent, { x: 8, y: 6, z: 6 });
  const air = design.blocks.filter((b) => b.type === AIR && b.dx >= 1 && b.dx <= 5 && b.dz >= 1 && b.dz <= 5 && b.dy >= 1 && b.dy <= 3);
  assert.equal(new Set(air.map((b) => `${b.dx},${b.dy},${b.dz}`)).size, 75);
});

check('the bill counts stone brick, stairs, a door and 2 lanterns, never air', () => {
  assert.ok(design.cost.stone_brick > 100, JSON.stringify(design.cost));
  assert.equal(design.cost.door, 1);
  assert.equal(design.cost.lantern, 2);
  assert.ok(!('air' in design.cost) && !('undefined' in design.cost));
  console.log('  cost ' + JSON.stringify(design.cost));
});

check('a cell inside the stamped room passes inCellar, on solid ground', () => {
  const world = land();
  const { at } = stamp(world);
  assert.equal(inCellar((x, y, z) => world.getBlock(x, y, z), ...inside(at)), true);
  for (const [dx, dz] of [[1, 1], [5, 5], [1, 5], [5, 1]]) {
    assert.equal(inCellar((x, y, z) => world.getBlock(x, y, z), ...inside(at, dx, 1, dz)), true, `corner ${dx},${dz}`);
  }
});

check('the door counts shut or open', () => {
  const world = land();
  const { at } = stamp(world);
  const door = world.getBlock(at.x + 6, at.y + 1, at.z + 1);
  assert.ok(doorPart(door), 'door at the foot of the stair');
  assert.equal(doorPart(world.getBlock(at.x + 6, at.y + 2, at.z + 1)).top, true);
  world.setBlock(at.x + 6, at.y + 1, at.z + 1, doorBlock({ facing: 1, open: true }));
  world.setBlock(at.x + 6, at.y + 2, at.z + 1, doorBlock({ facing: 1, open: true, top: true }));
  assert.equal(inCellar((x, y, z) => world.getBlock(x, y, z), ...inside(at)), true);
});

check('there is 1 block of earth over the ceiling, and the stair opens at ground level', () => {
  const world = land();
  const { at } = stamp(world);
  assert.equal(world.getBlock(at.x + 3, at.y + 4, at.z + 3), STONE_BRICK);
  assert.equal(world.getBlock(at.x + 3, at.y + 5, at.z + 3), GRASS);
  // Top step at the ground block's height, and air above it.
  assert.equal(shapeOf(world.getBlock(at.x + 7, at.y + 5, at.z + 6)), 'stair');
  assert.equal(world.getBlock(at.x + 7, at.y + 6, at.z + 6), AIR);
  assert.equal(world.getBlock(at.x + 7, at.y + 5, at.z + 7) !== AIR, true, 'the ground you step off onto');
});

check('every step has 3 air cells above it, down to a landing at the door', () => {
  // Owner, 2 December: "the stairs have blocks blocking the entrance, and the
  // door is blocked by the stair". Two cells of air let your head hit the
  // ground walking down, and the first step stood in the doorway.
  const world = land();
  const { at } = stamp(world);
  for (const up of [1, 2, 3]) assert.equal(world.getBlock(at.x + 7, at.y + up, at.z + 1), AIR, `landing up ${up}`);
  assert.equal(world.getBlock(at.x + 7, at.y, at.z + 1), STONE_BRICK, 'the landing has a floor');
  for (let j = 1; j <= 5; j++) {
    assert.equal(shapeOf(world.getBlock(at.x + 7, at.y + j, at.z + j + 1)), 'stair', `step ${j}`);
    for (const up of [1, 2, 3]) assert.equal(world.getBlock(at.x + 7, at.y + j + up, at.z + j + 1), AIR, `step ${j} up ${up}`);
  }
});

check('where the cover is air or not ground, the stamp fills it with dirt', () => {
  const world = land();
  // A hollow: the cover row and the grass over the room are gone.
  for (let x = 20; x < 27; x++) for (let z = 20; z < 27; z++) { world.setBlock(x, SURFACE, z, AIR); world.setBlock(x, SURFACE - 1, z, AIR); }
  const { at, applied } = stamp(world);
  assert.equal(world.getBlock(at.x + 3, at.y + 5, at.z + 3), DIRT);
  assert.ok(applied.some((c) => c.y === at.y + 5 && c.next === DIRT));
  assert.equal(inCellar((x, y, z) => world.getBlock(x, y, z), ...inside(at)), true);
});

check('natural ground is left as it was', () => {
  const world = land();
  const { applied } = stamp(world);
  assert.equal(applied.filter((c) => c.next === DIRT).length, 0);
});

check('it passes its own claim rules, and a bare room of dirt does not', () => {
  const world = land();
  const { region } = stamp(world);
  assert.equal(validateStructure(world, region, 'cellar').ok, true, validateStructure(world, region, 'cellar').reason);
  const bare = land();
  const r = { minX: 20, maxX: 28, minY: 34, maxY: 40, minZ: 20, maxZ: 26 };
  assert.equal(validateStructure(bare, r, 'cellar').ok, false);
});

check('it works in rock: the land is stone under the dirt', () => {
  const world = land();
  const { at } = stamp(world, { aimedY: 31 + 5 + 1 }); // the room reaches into the stone
  assert.equal(inCellar((x, y, z) => world.getBlock(x, y, z), ...inside(at)), true);
});

if (failures) { console.log(failures + ' failed'); process.exit(1); }
