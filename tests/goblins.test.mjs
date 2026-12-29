import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { EventBus } from '../src/core/EventBus.js';
import {
  AIR, BED, BLOCKS, BLOCKS_BY_ID, BRASS_DOOR, CHAIN_LAMP, CHEST, COIN_SCALES, COUNTING_DESK, GEAR_CLOCK, IRON_BED, IRON_BED_HEAD, LEDGER_SHELF, STRONGBOX,
  bedPart, countsAs, doorPart, isChest, lightOf, mirrored, pairPart, shapeOf, turned,
} from '../src/config/blocks.js';
import * as GameBuild from '../src/game/GameBuild.js';
import * as GameStructures from '../src/game/GameStructures.js';
import { ITEMS_BY_ID, ITEM_FOR_BLOCK } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { itemIcon } from '../src/config/cubes.js';
import { boxesFor } from '../src/world/propShapes.js';
import { isLineRecipe } from '../src/structures/Factory.js';
import { WANDERERS } from '../src/config/wanderers.js';
import { outfitOf } from '../src/config/outfits.js';
import { personModel } from '../src/render/SettlerView.js';

/** UNDER-6: the goblins' models, their kinds, and the furniture you make once you have found one of their towns. */
let passed = 0, failed = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (c) passed++; else failed++; };

// --- the people ----------------------------------------------------------------------------------
const MODELS = ['goblin_miner', 'goblin_miner_1', 'goblin_miner_2', 'goblin_keeper', 'goblin_guard', 'goblin_chief'];
const KINDS = ['goblin_miner', 'goblin_keeper', 'goblin_guard', 'goblin_chief'];
const listed = JSON.parse(readFileSync(new URL('../public/models/index.json', import.meta.url), 'utf8'));
for (const name of MODELS) {
  const url = new URL(`../public/models/${name}.glb`, import.meta.url), buf = readFileSync(url);
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString());
  const bones = new Set(json.nodes.map((n) => n.name));
  const tris = json.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + json.accessors[p.indices].count / 3, 0);
  ok(`${name}: in the index, with a head, a body, two arms and two legs`, listed.includes(name) && ['head', 'body', 'arm_l', 'arm_r', 'leg_l', 'leg_r'].every((b) => bones.has(`${name}_${b}`)));
  ok(`${name}: ${tris} triangles, ${Math.round(statSync(url).size / 1024)} KB`, tris <= 1050 && statSync(url).size < 70 * 1024);
}
for (const kind of KINDS) {
  const w = WANDERERS[kind];
  ok(`${kind}: a wanderer entry, a model and an outfit, shorter than a person`, !!w && w.goblin && w.neutral && w.tall < 1.8 && w.hp > 0 && MODELS.includes(personModel({ kind, name: 'Grit' }, 'wanderers')) && !!outfitOf({ kind }));
}
ok('miners come in three looks', new Set([...'abcdefghijklmnop'].map((c) => personModel({ kind: 'goblin_miner', name: c }, 'wanderers'))).size === 3);

// --- the eight pieces ----------------------------------------------------------------------------
const PIECES = {
  counting_desk: [COUNTING_DESK, 4], coin_scales: [COIN_SCALES, 1], chain_lamp: [CHAIN_LAMP, 1], gear_clock: [GEAR_CLOCK, 4],
  iron_bed: [IRON_BED, 8], ledger_shelf: [LEDGER_SHELF, 4], strongbox: [STRONGBOX, 4], brass_door: [BRASS_DOOR, 16],
};
{
  const mine = BLOCKS.filter((b) => (b.id >= 673 && b.id <= 699) || (b.id >= 701 && b.id <= 716)).map((b) => b.id);
  ok('42 blocks, 673 to 698 and 701 to 716, none twice', mine.length === 42 && !mine.includes(699) && new Set(BLOCKS.map((b) => b.id)).size === BLOCKS.length);
  for (const [id, [block, n]] of Object.entries(PIECES)) {
    const item = ITEMS_BY_ID.get(id), states = BLOCKS.filter((b) => b.id === block || b.stateOf === block);
    const r = RECIPES.filter((x) => x.output.id === id);
    ok(`${id}: an item, ${n} block${n > 1 ? 's' : ''} that are all it, a drawing and an icon`, item?.block === block && item.name === BLOCKS_BY_ID.get(block).name && states.length === n
      && states.every((b) => (b.id === block || ITEM_FOR_BLOCK.get(b.stateOf) === id) && shapeOf(b.id) !== 'cube' && boxesFor(shapeOf(b.id)).length > 8) && /<svg/.test(itemIcon(item) ?? ''));
    ok(`${id}: one recipe, at the workbench, of things there are, marked as the goblins'`, r.length === 1 && r[0].station === 'workbench' && r[0].goblin === true && Object.keys(r[0].inputs).every((i) => ITEMS_BY_ID.has(i)));
  }
  const boxes = Object.values(PIECES).flatMap(([b, n]) => Array.from({ length: n }, (_, i) => shapeOf(b + i))).filter((s) => !s.includes('_open')).flatMap((s) => boxesFor(s).map((q) => [s, q]));
  ok('no box is inside out, and none leaves its cell by more than a hair', boxes.every(([, q]) => q.minX < q.maxX && q.minY < q.maxY && q.minZ < q.maxZ && Math.min(q.minX, q.minY, q.minZ) >= -0.001 && Math.max(q.maxX, q.maxZ) <= 1.001 && q.maxY < 2));
  ok('70 boxes at most in each', Object.values(PIECES).every(([b]) => boxesFor(shapeOf(b)).length <= 70));
  ok('they turn and mirror', [COUNTING_DESK, GEAR_CLOCK, IRON_BED, LEDGER_SHELF, STRONGBOX].every((b) => [0, 1, 2, 3].every((f) => turned(b, f) === b + f)) && mirrored(STRONGBOX + 1, { flipX: true }) === STRONGBOX + 3 && turned(CHEST, 2) === CHEST + 2);
  ok('the lamp gives light', lightOf(CHAIN_LAMP)?.distance >= 14);
  ok('the bed is a bed, the strongbox a chest, the door a door, for a building too', bedPart(IRON_BED + 2).facing === 2 && bedPart(IRON_BED_HEAD + 1).head && !bedPart(LEDGER_SHELF) && !bedPart(COUNTING_DESK) && isChest(STRONGBOX + 3) && !isChest(BRASS_DOOR)
    && doorPart(BRASS_DOOR + 13).open && countsAs(IRON_BED + 1) === BED && countsAs(STRONGBOX) === CHEST && countsAs(BRASS_DOOR + 5) === 74);
}

// --- put down, turned, broken ----------------------------------------------------------------------
function rig({ sandbox = false } = {}) {
  const world = new World({ sizeX: 48, sizeZ: 48, height: 32 });
  for (let x = 0; x < 48; x++) for (let z = 0; z < 48; z++) world.setBlock(x, 9, z, 3);
  const duilt = new DuiltGame({ world, scene: new THREE.Scene(), bus: new EventBus(), age: 6, sandbox });
  duilt.territory.contains = () => true;
  const game = {
    world, duilt, bus: duilt.bus, toasts: [], symmetryTool: { mode: 'off' }, player: { position: { x: 40, y: 10, z: 40 }, yaw: 0 }, farTerrain: null,
    ui: { toast: (t) => game.toasts.push(t) }, gamification: { onBlockPlaced() {}, onBlockBroken() {} }, blockAvailability: () => ({ ok: true }),
    computeTargets: (x, y, z) => [{ x, y, z, flipX: false, flipZ: false }], remeshDirty() {}, growEditing() {}, climbEditing() {}, unpackFound() {}, turfSkip: () => null,
  };
  for (const src of [GameBuild, GameStructures]) for (const [name, fn] of Object.entries(src)) if (typeof fn === 'function') game[name] ??= (...a) => fn.apply(game, a);
  game.applyChanges = (...a) => GameBuild.applyChanges.apply(game, a);
  game.raycast = () => game.aim;
  return game;
}
const AT = { x: 20, y: 10, z: 20 };
for (const [id, [block]] of Object.entries(PIECES)) {
  const g = rig();
  g.duilt.inventory.add(id, 1);
  g.selectedItemId = id; g.selectedBlockId = block;
  const turns = block === COIN_SCALES || block === CHAIN_LAMP ? [0] : [0, 1, 2, 3], seen = new Set();
  let placed = true, back = true;
  for (const f of turns) {
    g.player.yaw = -f * Math.PI / 2;
    g.aim = { x: AT.x, y: 9, z: AT.z, block: 3, placeX: AT.x, placeY: 10, placeZ: AT.z, normal: { x: 0, y: 1, z: 0 }, point: { x: 20.5, y: 10, z: 20.5 } };
    g.placeBlock();
    const now = g.world.getBlock(AT.x, AT.y, AT.z);
    seen.add(now);
    placed &&= ITEM_FOR_BLOCK.get(BLOCKS_BY_ID.get(now)?.stateOf ?? now) === id && g.duilt.inventory.countOf(id) === 0;
    // Broken by its other half, where it has one.
    let cut = { ...AT };
    if (id === 'brass_door') cut.y++;
    if (id === 'iron_bed') { const step = [[0, -1], [1, 0], [0, 1], [-1, 0]][pairPart(now).facing]; cut = { x: AT.x + step[0], y: 10, z: AT.z + step[1] }; }
    const prev = g.world.getBlock(cut.x, cut.y, cut.z);
    g.applyChanges([{ ...cut, prev, next: AIR }]);
    back &&= prev !== AIR && g.world.getBlock(AT.x, AT.y, AT.z) === AIR && g.world.getBlock(cut.x, cut.y, cut.z) === AIR && g.duilt.inventory.countOf(id) === 1;
  }
  ok(`${id}: goes down ${turns.length > 1 ? 'four ways' : 'one way'} and comes back as itself, once`, placed && back && seen.size === turns.length);
}
{
  const g = rig(), w = g.world;
  w.setBlock(20, 10, 20, BRASS_DOOR); w.setBlock(20, 11, 20, BRASS_DOOR + 4);
  ok('the door is shut: a wall, both halves', w.isCollidable(20, 10, 20) && w.isCollidable(20, 11, 20));
  g.toggleGate({ ...AT, block: BRASS_DOOR });
  ok('swung open it is a way through, still a Brass Door', w.getBlock(20, 10, 20) === BRASS_DOOR + 8 && w.getBlock(20, 11, 20) === BRASS_DOOR + 12 && !w.isCollidable(20, 10, 20) && !w.isCollidable(20, 11, 20));
  w.setBlock(24, 10, 20, STRONGBOX); w.setBlock(24, 13, 20, CHAIN_LAMP); w.setBlock(26, 10, 20, LEDGER_SHELF);
  ok('you walk under the lamp, and nothing climbs the shelf', w.collisionBoxAt(24, 13, 20) === null && w.collisionBoxAt(26, 10, 20).maxY > 11.5);
  g.duilt.chestAt(24, 10, 20).inventory.add('brick', 3);
  ok('the strongbox keeps things, says its own name and cannot be broken full', g.duilt.storeSummary?.({ chest: { x: 24, y: 10, z: 20 } })?.box === 'Strongbox' && !g.applyChanges([{ x: 24, y: 10, z: 20, prev: STRONGBOX, next: AIR }]) && w.getBlock(24, 10, 20) === STRONGBOX);
}

// --- the lock ----------------------------------------------------------------------------------
{
  const said = [], d = rig().duilt;
  d.bus.on('duilt:town', (e) => said.push(e));
  const mine = RECIPES.filter((r) => r.goblin);
  const why = (game) => mine.map((r) => game.crafting.locked(r));
  ok('eight recipes wait for a town', mine.length === 8 && why(d).every((w) => w === 'Find a goblin town in the great caves'));
  ok('no factory line makes them, so none goes round the lock', mine.every((r) => !isLineRecipe('workbench', r.id)));
  ok('Creative has them all', why(rig({ sandbox: true }).duilt).every((w) => w === null));
  const old = d.toJSON();
  ok('the first town is new, and said', d.foundTown('0,1') === true && said.length === 1 && said[0].id === '0,1' && said[0].first === true && why(d).every((w) => w === null));
  ok('the same town again is not', d.foundTown('0,1') === false && said.length === 1 && d.townsFound.length === 1);
  ok('a second town is new, but not the first', d.foundTown('4,-2') === true && said[1].first === false && d.foundTown('') === false);
  const save = JSON.parse(JSON.stringify(d.toJSON()));
  const again = rig().duilt; again.loadJSON(save);
  ok('saved and loaded', JSON.stringify(again.townsFound) === '["0,1","4,-2"]' && why(again).every((w) => w === null));
  delete old.townsFound;
  const before = rig().duilt; before.loadJSON(JSON.parse(JSON.stringify(old)));
  ok('a save from before has found none, and is still locked', Array.isArray(before.townsFound) && !before.townsFound.length && why(before).every(Boolean));
  const odd = rig().duilt; odd.loadJSON({ ...save, townsFound: ['a', 'a', 7, null] });
  ok('an odd list is cleaned', JSON.stringify(odd.townsFound) === '["a"]');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
