import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { BLOCKS, BLOCKS_BY_ID } from '../src/config/blocks.js';
import { ITEMS_BY_ID, ITEM_FOR_BLOCK } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { EXPLORER_PACK } from '../src/config/wanderers.js';
import { itemIcon } from '../src/config/cubes.js';
import { boxesFor } from '../src/world/propShapes.js';
import {
  FRUIT_PLANTS, FRUIT_SEEDS, POT_BLOCK, PLANT_IDS, PLANT_BLOCKS, LEGACY_PLANT_BLOCKS, plantBlock, plantOf, segmentName,
  stageAtAge, ageOfStage, cellsAt, PICK_BY_STAGE, REGROW_HOURS, REGROW_DAYS, STAGES, plantModel,
} from '../src/config/fruitPlants.js';
import * as GameBuild from '../src/game/GameBuild.js';

/** FRUIT-3, FRUIT-4, POT-10: the Plant Pot and the fruit plants that grow in it, 6 stages. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const flat = () => {
  const world = new World({ sizeX: 32, sizeZ: 32, height: 48 });
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) world.setBlock(x, 0, z, 1);
  return world;
};
/** A stand-in for Game: just what the plant code in GameBuild reaches for. */
function rig() {
  const world = flat();
  const duilt = new DuiltGame({ world, scene: new THREE.Scene(), bus: null, sandbox: false });
  const toasts = [];
  const game = { world, duilt, ui: { toast: (t) => toasts.push(t) }, remeshDirty() {}, toasts, selectedItemId: 'bare_hands' };
  for (const fn of ['withPlants', 'pickFruitPlant', 'fruitPlantHint', 'tapFruitPlant']) game[fn] = (...a) => GameBuild[fn].call(game, ...a);
  // The break path as breakBlock runs it: a tap goes to tapFruitPlant first, else the block is broken.
  game.tap = (x, y, z) => {
    const hit = { x, y, z, block: world.getBlock(x, y, z) };
    if (game.tapFruitPlant(hit)) return [];
    const out = game.withPlants([{ x, y, z, prev: hit.block, next: 0 }]);
    for (const c of out) world.setBlock(c.x, c.y, c.z, 0);
    duilt.onBlocksBroken(out);
    return out;
  };
  return game;
}
/** Pot at y=1, seed in the cell above, as placing it does. */
function sow(game, kind, at = 0, x = 5, z = 5) {
  game.world.setBlock(x, 1, z, POT_BLOCK);
  game.world.setBlock(x, 2, z, plantBlock(kind, 'sprout'));
  game.duilt.fruitPlants.plant(x, 2, z, kind, at);
  return { x, y: 2, z };
}
const column = (game, { x, y, z }) => [0, 1, 2, 3].map((d) => plantOf(game.world.getBlock(x, y + d, z))?.segment ?? null).filter(Boolean).join();
const dayOf = (kind, stage) => ageOfStage(kind, stage);

// --- items, blocks, recipes ---------------------------------------------------------------

const ids = BLOCKS.map((b) => b.id);
ok('no two blocks share an id', new Set(ids).size === ids.length);
ok('every plant look is a block, and the old 36 still are', PLANT_IDS.every((id) => BLOCKS_BY_ID.has(id)) && LEGACY_PLANT_BLOCKS.length === 36 && LEGACY_PLANT_BLOCKS.every((b) => BLOCKS_BY_ID.has(b.id)) && BLOCKS_BY_ID.has(POT_BLOCK));
ok('per kind: stage 1, stages 2-6 bare and with fruit, a second cell from stage 4 for vines and the tree', FRUIT_PLANTS.every((p) => PLANT_BLOCKS.filter((b) => b.kind === p.kind).length === (p.tall ? 17 : 11)));
ok('every plant look is drawn', PLANT_IDS.every((id) => boxesFor(BLOCKS_BY_ID.get(id).shape).length >= 1) && boxesFor('plant_pot').length >= 3);
ok('the pot is an item that places the pot block', ITEMS_BY_ID.get('plant_pot')?.block === POT_BLOCK && ITEM_FOR_BLOCK.get(POT_BLOCK) === 'plant_pot');
ok('four fruit seeds, each places its stage 1', FRUIT_SEEDS.length === 4 && FRUIT_PLANTS.every((p) => ITEMS_BY_ID.get(p.seed)?.block === plantBlock(p.kind, 'sprout') && plantOf(plantBlock(p.kind, 'sprout')).stage === 1));
ok('the pot and seeds have icons', ['plant_pot', ...FRUIT_SEEDS].every((id) => /<svg class="cube"/.test(itemIcon(ITEMS_BY_ID.get(id)) ?? '')));
{
  const pots = RECIPES.filter((r) => r.output.id === 'plant_pot');
  ok('made at the workbench from clay', pots.length === 1 && pots[0].station === 'workbench' && pots[0].inputs.clay === 3);
  ok('explorers can carry each fruit seed', FRUIT_SEEDS.every((s) => EXPLORER_PACK.some((p) => p.give[s] === 1)));
}
ok('plants are not walked into', (() => { const w = flat(); w.setBlock(3, 1, 3, plantBlock('apple', 's5u')); return w.collisionBoxAt(3, 1, 3) === null; })());

// --- reproducing the owner's report (FRUIT-4 as it was) -----------------------------------------
// The FRUIT-4 plant needed 4 clear blocks over the pot, so in a 3-high room it
// stayed young and never bore; and a hit on its lowest cell, or on the pot,
// broke the whole plant. POT-10: it bears from stage 2 in one cell, and a tap never breaks it.
{
  const g = rig();
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) g.world.setBlock(x, 4, z, 3);
  const room = sow(g, 'grape', 0, 9, 9);
  g.world.setBlock(5, 3, 5, 3);
  const base = sow(g, 'grape', 0);
  g.duilt.days = 10;
  g.duilt.fruitPlants.grow(g.world, 10);
  ok(`in a room 3 high (FRUIT-4 needed 5) it reaches stage 6 and bears (${column(g, room)})`, column(g, room) === 's6_ripe,s6u_ripe');
  ok(`with a block right over the plant it stops at stage 3 and bears (${column(g, base)})`, column(g, base) === 's3_ripe');
  g.duilt.rand = () => 0;
  g.tap(base.x, base.y, base.z);
  ok('a tap on the cell above the pot picks 1 and breaks nothing', g.duilt.inventory.countOf('grape') === 1 && column(g, base) === 's3' && g.world.getBlock(base.x, 1, base.z) === POT_BLOCK);
  ok('the hint says it needs room', /room/.test(g.fruitPlantHint({ ...base, block: g.world.getBlock(base.x, base.y, base.z) })));
}

// --- growing: 6 stages ----------------------------------------------------------------------

for (const p of FRUIT_PLANTS) {
  const g = rig();
  const base = sow(g, p.kind, 0);
  const fp = g.duilt.fruitPlants;
  const seen = [];
  for (let s = 1; s <= STAGES; s++) {
    fp.grow(g.world, dayOf(p.kind, s) + 0.001);
    seen.push(column(g, base));
  }
  const want = [1, 2, 3, 4, 5, 6].map((s) => Array.from({ length: cellsAt(p.kind, s) }, (_, c) => segmentName(s, c, s >= 2)).join());
  ok(`${p.kind}: 6 stages in ${p.days} days, fruit from stage 2 (${seen.join(' | ')})`, seen.join('|') === want.join('|'));
  ok(`${p.kind}: stage 6 is ${p.tall ? '2 cells' : '1 cell'}`, cellsAt(p.kind, 6) === (p.tall ? 2 : 1));
  const heights = [1, 2, 3, 4, 5, 6].map((s) => Math.max(...plantModel(p.kind, s, false).map((b) => b.maxY)));
  ok(`${p.kind}: each stage taller than the last (${heights.map((h) => h.toFixed(2)).join(', ')})`, heights.every((h, i) => i === 0 || h > heights[i - 1]));
  ok(`${p.kind}: a stage with fruit draws more than without`, [2, 3, 4, 5, 6].every((s) => plantModel(p.kind, s, true).length > plantModel(p.kind, s, false).length));
}
{
  const model = plantModel('raspberry', 6, true);
  const bush = Math.max(...model.map((b) => b.maxY));
  const wide = Math.max(...model.map((b) => b.maxX)) - Math.min(...model.map((b) => b.minX));
  ok(`raspberry stays low: ${bush.toFixed(2)} high, ${wide.toFixed(2)} wide`, bush <= 1.2 && wide > bush * 0.85);
  ok('stage 1 bears nothing', stageAtAge('grape', 0) === 1 && !rig().duilt.fruitPlants.ripeOn({ kind: 'grape', at: 0 }, 0.1));
  const most = Math.max(...PLANT_BLOCKS.map((b) => boxesFor(b.shape).length));
  ok(`no look is more than 60 boxes (most: ${most})`, most <= 60);
}

// --- picking: amounts by stage, nothing breaks, regrow --------------------------------------

{
  ok('amounts: stage 2: 1, 3: 1-2, 4: 2, 5: 3, 6: 4', JSON.stringify(PICK_BY_STAGE) === JSON.stringify({ 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [3, 3], 6: [4, 4] }));
  ok(`regrow ${REGROW_HOURS} game hours`, REGROW_HOURS === 6 && REGROW_DAYS === 0.25);
  for (const kind of ['grape', 'raspberry', 'passion', 'apple']) {
    const got = [];
    for (let s = 2; s <= STAGES; s++) {
      const g = rig();
      const base = sow(g, kind, 0);
      g.duilt.rand = () => 0.99;
      g.duilt.days = dayOf(kind, s) + 0.01;
      g.duilt.fruitPlants.grow(g.world, g.duilt.days);
      const top = { x: base.x, y: base.y + cellsAt(kind, s) - 1, z: base.z };
      g.tap(top.x, top.y, top.z);
      got.push(g.duilt.inventory.countOf(FRUIT_PLANTS.find((p) => p.kind === kind).fruit));
    }
    ok(`${kind}: a tap at stages 2-6 gives ${got.join(', ')}`, got.join() === '1,2,2,3,4');
  }
}
{
  const g = rig();
  const base = sow(g, 'apple', 0);
  const fp = g.duilt.fruitPlants;
  g.duilt.days = dayOf('apple', 5) + 0.01;
  fp.grow(g.world, g.duilt.days);
  g.duilt.rand = () => 0;
  const before = column(g, base);
  for (const at of [{ ...base, y: 1 }, base, { ...base, y: base.y + 1 }]) g.tap(at.x, at.y, at.z);
  ok('taps on the pot, the base and the top: one pick of 3, then nothing more', g.duilt.inventory.countOf('apple') === 3);
  ok(`the plant and the pot stand, at the same stage (${before} -> ${column(g, base)})`, column(g, base) === 's5,s5u' && g.world.getBlock(base.x, 1, base.z) === POT_BLOCK && !!fp.get(base.x, base.y, base.z));
  ok('the seed did not come back', g.duilt.inventory.countOf('seeds_apple') === 0);
  const hint = g.fruitPlantHint({ ...base, block: g.world.getBlock(base.x, base.y, base.z) });
  ok(`the look-at line says when: "${hint}"`, /stage 5 of 6/.test(hint) && /fruit in 6 h/.test(hint));
  ok('a tap with no fruit says so, and how to dig it up', /No fruit/.test(g.toasts.at(-1).title) && /axe/.test(g.toasts.at(-1).body));
  g.duilt.days += REGROW_DAYS - 0.01;
  fp.grow(g.world, g.duilt.days);
  ok('no fruit just before 6 h', column(g, base) === 's5,s5u');
  g.duilt.days += 0.02;
  fp.grow(g.world, g.duilt.days);
  ok('fruit again after 6 h', column(g, base) === 's5_ripe,s5u_ripe' && /ready: tap to pick/.test(g.fruitPlantHint({ ...base, block: g.world.getBlock(base.x, base.y, base.z) })));
  g.duilt.days = dayOf('apple', 6) + 0.3;
  fp.grow(g.world, g.duilt.days);
  g.tap(base.x, base.y + 1, base.z);
  ok('picked again at stage 6: 4 more', g.duilt.inventory.countOf('apple') === 7);
}
{
  // Place (secondaryAction) on the plant picks too: it goes through pickFruitPlant.
  const g = rig();
  const base = sow(g, 'passion', 0);
  g.duilt.days = dayOf('passion', 4) + 0.01;
  g.duilt.fruitPlants.grow(g.world, g.duilt.days);
  ok('fruitPlantCell finds the plant from the pot', JSON.stringify(GameBuild.fruitPlantCell(g.world, { x: base.x, y: 1, z: base.z, block: POT_BLOCK })) === JSON.stringify(base));
  ok('and Place on it picks 2', g.pickFruitPlant(base.x, base.y + 1, base.z) && g.duilt.inventory.countOf('passion_fruit') === 2);
}

// --- breaking: only an axe digs it up ---------------------------------------------------------

{
  const g = rig();
  const base = sow(g, 'grape', 0);
  g.duilt.days = 5;
  g.duilt.fruitPlants.grow(g.world, 5);
  g.selectedItemId = 'pickaxe';
  g.tap(base.x, base.y + 1, base.z);
  ok('a pickaxe tap picks, it does not break', column(g, base) === 's6,s6u' && g.duilt.inventory.countOf('grape') === 4);
  g.selectedItemId = 'axe';
  ok('an axe on the pot does not dig (the pot is stone; it picks instead)', g.tapFruitPlant({ x: base.x, y: 1, z: base.z, block: POT_BLOCK }) === true && column(g, base) === 's6,s6u');
  const out = g.tap(base.x, base.y + 1, base.z);
  ok('an axe on the plant takes both cells and leaves the pot', out.length === 2 && column(g, base) === '' && g.world.getBlock(base.x, 1, base.z) === POT_BLOCK);
  ok('and gives the seed back, once', g.duilt.inventory.countOf('seeds_grape') === 1 && !g.duilt.fruitPlants.get(base.x, base.y, base.z));
  g.selectedItemId = 'bare_hands';
  g.tap(base.x, 1, base.z);
  ok('then the empty pot breaks by hand', g.world.getBlock(base.x, 1, base.z) === 0);
}
{
  const g = rig();
  const base = sow(g, 'grape', 0);
  g.duilt.fruitPlants.grow(g.world, 5);
  const out = g.withPlants([{ x: base.x, y: 1, z: base.z, prev: POT_BLOCK, next: 0 }]);
  ok('a tool that clears the pot takes the plant with it', out.length === 3 && out.every((c) => c.next === 0));
}

// --- saving -----------------------------------------------------------------------------------

{
  const g = rig();
  const base = sow(g, 'apple', 2);
  g.duilt.fruitPlants.get(base.x, base.y, base.z).pickedAt = 4;
  g.duilt.fruitPlants.get(base.x, base.y, base.z).regrow = REGROW_DAYS;
  const save = JSON.parse(JSON.stringify(g.duilt.toJSON()));
  ok('saved', save.fruitPlants.length === 1 && save.fruitPlants[0].kind === 'apple' && save.fruitPlants[0].pickedAt === 4);
  const h = rig();
  h.duilt.loadJSON(save);
  const rec = h.duilt.fruitPlants.get(base.x, base.y, base.z);
  ok('loaded with its days', rec && rec.at === 2 && rec.pickedAt === 4 && rec.regrow === REGROW_DAYS);
  delete save.fruitPlants;
  const old = rig();
  old.duilt.loadJSON(save);
  ok('an old save with no plants loads', old.duilt.fruitPlants.planted.size === 0);
}
{
  // A FRUIT-4 save: a grown, ripe grape 4 blocks high with the old ids, picked with a 2-day regrow.
  const g = rig();
  const legacy = (seg) => LEGACY_PLANT_BLOCKS.find((b) => b.kind === 'grape' && b.legacy === seg).id;
  g.world.setBlock(5, 1, 5, POT_BLOCK);
  ['base', 'low_ripe', 'mid_ripe', 'top_ripe'].forEach((seg, i) => g.world.setBlock(5, 2 + i, 5, legacy(seg)));
  g.duilt.fruitPlants.loadJSON([{ x: 5, y: 2, z: 5, kind: 'grape', at: 0, pickedAt: 4, regrow: 2 }]);
  const rec = g.duilt.fruitPlants.get(5, 2, 5);
  ok('an old 2-day regrow is cut to 6 h', rec.regrow === REGROW_DAYS);
  ok('old blocks are plants of their kind, drawn as the stage they map to', plantOf(legacy('base')).kind === 'grape' && boxesFor(BLOCKS_BY_ID.get(legacy('top_ripe')).shape).length > 0);
  g.duilt.days = 4.1;
  const changes = g.duilt.fruitPlants.grow(g.world, 4.1);
  ok(`the 4-high column becomes stage 6 in 2 cells, the rest cleared (${column(g, { x: 5, y: 2, z: 5 })})`, column(g, { x: 5, y: 2, z: 5 }) === 's6,s6u' && g.world.getBlock(5, 4, 5) === 0 && g.world.getBlock(5, 5, 5) === 0 && changes.length === 4);
  g.duilt.days = 4.3;
  g.duilt.fruitPlants.grow(g.world, 4.3);
  g.tap(5, 3, 5);
  ok('and it picks 4', g.duilt.inventory.countOf('grape') === 4);
  const young = rig();
  young.world.setBlock(5, 1, 5, POT_BLOCK);
  young.world.setBlock(5, 2, 5, LEGACY_PLANT_BLOCKS.find((b) => b.kind === 'raspberry' && b.legacy === 'young').id);
  young.duilt.fruitPlants.loadJSON([{ x: 5, y: 2, z: 5, kind: 'raspberry', at: 0 }]);
  young.duilt.fruitPlants.grow(young.world, 1.4);
  ok(`an old young raspberry maps onto its stage by age (${column(young, { x: 5, y: 2, z: 5 })} at 1.4 of 3 days)`, column(young, { x: 5, y: 2, z: 5 }) === 's3_ripe');
}

// --- while away -------------------------------------------------------------------------------

{
  const g = rig();
  const base = sow(g, 'raspberry', 0);
  g.duilt.fruitPlants.grow(g.world, 40);
  ok('a long absence finds it at stage 6 with fruit in one step', column(g, base) === 's6_ripe');
}

// --- POT-9: the stem starts in the soil, 2 blocks of height, one message ----------------------

{
  const vase = boxesFor('plant_pot');
  ok('the vase keeps its size: 0.64 high, soil at 0.6 to 0.64', Math.max(...vase.map((b) => b.maxY)) === 0.64);
  ok('every lower-cell look is drawn from inside the soil (minY 0.62 of the pot cell)', PLANT_BLOCKS.filter((b) => b.cell === 0).every((b) => {
    const lowest = Math.min(...boxesFor(b.shape).map((x) => x.minY));
    return lowest < 0 && lowest + 1 >= 0.6 && lowest + 1 <= 0.64;
  }));
  ok('a 2-cell plant is unbroken: the lower cell reaches its top, the upper starts at its bottom', PLANT_BLOCKS.filter((b) => cellsAt(b.kind, b.stage) === 2).every((b) =>
    b.cell === 0 ? boxesFor(b.shape).some((x) => x.maxY === 1) : boxesFor(b.shape).some((x) => x.minY === 0)));
  ok('no look reaches past its cell top', PLANT_BLOCKS.every((b) => Math.max(...boxesFor(b.shape).map((x) => x.maxY)) <= 1));
  const w = flat();
  w.setBlock(4, 1, 4, 3);
  ok('a pot under a block is refused', GameBuild.potRefusal(w, { x: 4, y: 0, z: 4 }, POT_BLOCK) !== null);
  ok('a pot with air above is allowed', GameBuild.potRefusal(w, { x: 7, y: 1, z: 7 }, POT_BLOCK) === null);
  ok('a pot at the top of the world is refused', GameBuild.potRefusal(w, { x: 7, y: 47, z: 7 }, POT_BLOCK) !== null);
  w.setBlock(7, 1, 7, POT_BLOCK);
  ok('a block above a pot is refused', GameBuild.potRefusal(w, { x: 7, y: 2, z: 7 }, 3) !== null);
  ok('a fruit seed above a pot is allowed', GameBuild.potRefusal(w, { x: 7, y: 2, z: 7 }, plantBlock('apple', 'sprout')) === null);
  ok('a block beside a pot is allowed', GameBuild.potRefusal(w, { x: 8, y: 1, z: 7 }, 3) === null);

  const g = rig();
  const base = sow(g, 'grape', 0);
  g.duilt.fruitPlants.grow(g.world, 0);
  g.duilt.days = 0;
  const pot = g.fruitPlantHint({ x: base.x, y: base.y - 1, z: base.z, block: POT_BLOCK });
  const plant = g.fruitPlantHint({ ...base, block: g.world.getBlock(base.x, base.y, base.z) });
  ok(`pot and plant say the same: "${plant}"`, pot === plant && /Grape Vine/.test(plant) && /stage 1 of 6/.test(plant) && /fruit in 20 h/.test(plant));
  g.duilt.days = 9;
  g.duilt.fruitPlants.grow(g.world, 9);
  const up = { x: base.x, y: base.y + 1, z: base.z };
  const same = [g.fruitPlantHint({ x: base.x, y: base.y - 1, z: base.z, block: POT_BLOCK }), g.fruitPlantHint({ ...up, block: g.world.getBlock(up.x, up.y, up.z) })];
  ok(`ripe: pot and upper cell say the same: "${same[0]}"`, same[0] === same[1] && /4 grapes ready: tap to pick/.test(same[0]));
  ok('an empty pot says what to do', /seed/.test(rig().fruitPlantHint({ x: 1, y: 1, z: 1, block: POT_BLOCK })));
}

process.exit(f ? 1 : 0);
