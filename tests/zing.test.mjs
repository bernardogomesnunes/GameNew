import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { BLOCKS_BY_ID } from '../src/config/blocks.js';
import { ITEMS_BY_ID, FRUITS } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { KEEP_DAYS, granaryKeeps } from '../src/config/food.js';
import { EXPLORER_PACK } from '../src/config/wanderers.js';
import { FOODS } from '../src/config/soldiers.js';
import { SHOP } from '../src/config/magic.js';
import { itemIcon } from '../src/config/cubes.js';
import { FRUIT_SEEDS, POT_BLOCK, STAGES, ZING_BASE, ageOfStage, plantBlock, plantBoxes, plantModel, plantOf } from '../src/config/fruitPlants.js';
import * as GameBuild from '../src/game/GameBuild.js';

/** UNDER-4: Old Seeds and the Zing, and the Stone Hoe. */
let passed = 0, failed = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (c) passed++; else failed++; };

function rig({ sandbox = false } = {}) {
  const world = new World({ sizeX: 32, sizeZ: 32, height: 48 });
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) world.setBlock(x, 0, z, 1);
  const duilt = new DuiltGame({ world, scene: new THREE.Scene(), bus: null, sandbox });
  const toasts = [], game = { world, duilt, toasts, ui: { toast: (t) => toasts.push(t) }, remeshDirty() {}, selectedItemId: 'bare_hands' };
  for (const fn of ['pickFruitPlant', 'fruitPlantHint', 'tapFruitPlant', 'tillSoil']) game[fn] = (...a) => GameBuild[fn].call(game, ...a);
  return game;
}
const sow = (g, x = 5, z = 5) => {
  g.world.setBlock(x, 1, z, POT_BLOCK);
  g.world.setBlock(x, 2, z, plantBlock('zing', 'sprout'));
  g.duilt.fruitPlants.plant(x, 2, z, 'zing', 0);
};

// --- the plant ---------------------------------------------------------------------------------
{
  const ids = Array.from({ length: 9 }, (_, i) => ZING_BASE + i);
  ok('9 plant blocks, 659 to 667, all a Zing Bush', ZING_BASE === 659 && ids.every((id) => plantOf(id)?.kind === 'zing' && /Zing Bush/.test(BLOCKS_BY_ID.get(id).name)));
  ok('the other plants keep their ids', plantBlock('apple', 'sprout') === 900 && plantBlock('passion', 's6u_ripe') === 961);
  const g = rig(), seen = [];
  sow(g);
  for (let s = 1; s <= STAGES; s++) { g.duilt.fruitPlants.grow(g.world, ageOfStage('zing', s) + 0.001); seen.push(g.world.getBlock(5, 2, 5)); }
  ok(`it grows through its looks and stays at the last (${seen.join(' ')})`, seen.join() === '659,661,663,665,667,667' && g.duilt.fruitPlants.stageOn(g.duilt.fruitPlants.get(5, 2, 5), 9) === 6);
  const grown = plantBoxes('zing', 's5_ripe');
  ok(`low, one block wide, ${grown.length} boxes`, grown.length <= 60 && grown.every((b) => b.minX >= 0 && b.maxX <= 1 && b.minZ >= 0 && b.maxZ <= 1 && b.maxY < 1));
  ok('its fruit is indigo purple with two green leaves each, and only when ripe', plantModel('zing', 5, true).filter((b) => b.color === 0x5a35b0).length === 4
    && plantModel('zing', 5, true).filter((b) => b.color === 0x4f9a52 || b.color === 0x63b05c).length === 8 && !plantModel('zing', 5, false).some((b) => b.color === 0x5a35b0));
}

// --- picking and seeds ---------------------------------------------------------------------------
{
  const pick = (roll) => {
    const g = rig(); sow(g);
    g.duilt.days = 5.01; g.duilt.fruitPlants.grow(g.world, 5.01); g.duilt.rand = () => roll;
    g.pickFruitPlant(5, 2, 5);
    return [g.duilt.inventory.countOf('zing'), g.duilt.inventory.countOf('old_seeds'), g.world.getBlock(5, 2, 5)];
  };
  ok('a grown bush gives 4, and now and then Old Seeds with them', pick(0.1).join() === '4,1,666' && pick(0.5).join() === '4,0,666');
  const g = rig(); sow(g);
  g.world.setBlock(5, 2, 5, 0);
  g.duilt.onBlocksBroken([{ x: 5, y: 2, z: 5, prev: 659, next: 0 }]);
  ok('dug up, the bush gives its Old Seeds back', g.duilt.inventory.countOf('old_seeds') === 1);
  const seed = ITEMS_BY_ID.get('old_seeds');
  ok('Old Seeds go in a pot', seed.block === 659 && GameBuild.potRefusal(g.world, { x: 5, y: 2, z: 5 }, seed.block) === null);
  ok('nobody sells or carries them', !FRUIT_SEEDS.includes('old_seeds') && !EXPLORER_PACK.some((p) => p.give.old_seeds || p.give.zing) && !JSON.stringify(SHOP).includes('old_seeds')
    && !RECIPES.some((r) => r.output.id === 'old_seeds') && !FRUITS.includes('zing'));
  ok('not in the collection book until there is a way to find them', seed.noBook && ITEMS_BY_ID.get('zing').noBook);
}

// --- eating ----------------------------------------------------------------------------------------
{
  const d = rig().duilt;
  d.inventory.add('zing', 5); d.hunger.value = 8;
  let r = d.eat('zing');
  ok('a Zing feeds 6 and lets you see in the dark for 2 minutes', r.ok && r.restored === 6 && r.sees === 120 && d.boosted('p_night') && d.boosts.p_night === 120 && d.inventory.countOf('zing') === 4);
  d.hunger.value = 20; d.boosts.p_night = 30;
  r = d.eat('zing');
  ok('on a full stomach too, and it tops the time up', r.ok && d.boosts.p_night === 120 && d.inventory.countOf('zing') === 3);
  d.boosts.p_night = 300;
  d.eat('zing');
  ok('it never cuts a longer potion short', d.boosts.p_night === 300);
  ok('the Eat button never picks it', d.eat().ok === false && d.inventory.countOf('zing') === 2);
  d.inventory.add('jar_zing', 1); d.boosts.p_night = 0; d.hunger.value = 5;
  ok('from a jar it does the same', d.eat('jar_zing').ok && d.boosted('p_night'));
  ok('it keeps 6 days, and in a granary like other fruit', KEEP_DAYS.zing === 6 && granaryKeeps('zing'));
  ok('villagers and soldiers leave it to you', !FOODS.some((f) => /zing/.test(f.id)));
  ok('icons for the fruit, its seeds and the hoe', ['zing', 'old_seeds', 'hoe'].every((id) => /<svg class="cube"/.test(itemIcon(ITEMS_BY_ID.get(id)) ?? '')));
}

// --- the hoe ---------------------------------------------------------------------------------------
{
  const g = rig(), w = g.world, edits = [];
  g.applyChanges = (changes, opts) => { edits.push(opts); for (const c of changes) w.setBlock(c.x, c.y, c.z, c.next); return true; };
  g.duilt.inventory.add('hoe', 1);
  const point = (x, y, z) => { g.raycast = () => ({ x, y, z, block: w.getBlock(x, y, z) }); };
  point(3, 0, 3); g.tillSoil();
  ok('turf becomes Turned Soil, for nothing but wear', w.getBlock(3, 0, 3) === 21 && edits[0].chargeResources === false && edits[0].gather === false && g.toasts.length === 0);
  w.setBlock(4, 1, 4, 3); point(4, 0, 4); g.tillSoil();
  ok('ground with something on it does not', w.getBlock(4, 0, 4) === 1 && g.toasts.length === 1 && !GameBuild.tills(w, { x: 3, y: 0, z: 3, block: 21 }) && !GameBuild.tills(w, null));
  for (let i = 0; i < 200 && g.duilt.inventory.countOf('hoe'); i++) { w.setBlock(3, 0, 3, 2); point(3, 0, 3); g.tillSoil(); }
  ok('it wears out', g.duilt.inventory.countOf('hoe') === 0 && /broke/.test(g.toasts.at(-1).title));
  ok('made by hand from Age 1', RECIPES.some((r) => r.output.id === 'hoe' && r.station === 'hand' && r.age === 1));
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
