import assert from 'node:assert/strict';
import { Crafting } from '../src/duilt/Crafting.js';
import { Inventory } from '../src/items/Inventory.js';
import { StationWork } from '../src/duilt/StationWork.js';
import { benchStroke, benchSeconds, BENCH_MACHINES, WORK_MAX } from '../src/duilt/BenchWork.js';
import { RECIPES, RECIPES_BY_ID } from '../src/config/recipes.js';
import { ITEMS_BY_ID } from '../src/config/items.js';

const mk = () => { const inv = new Inventory(); return { inv, c: new Crafting({ inventory: inv, world: { getBlock: () => 0 } }) }; };

// Items and recipes follow the axes.
for (const [id, dur, axe] of [['hammer_stone', 120, 'axe'], ['hammer_iron', 300, 'axe_iron']]) {
  const it = ITEMS_BY_ID.get(id);
  assert.equal(it.kind, 'tool');
  assert.equal(it.durability, dur);
  assert.equal(it.durability, ITEMS_BY_ID.get(axe).durability);
  const r = RECIPES_BY_ID.get(id), a = RECIPES_BY_ID.get(axe);
  assert.equal(r.station, a.station);
  assert.equal(r.age, a.age);
}
assert.ok(!ITEMS_BY_ID.has('chisel_stone') && !ITEMS_BY_ID.has('chisel_iron'), 'the chisel is the existing carpentry chisel');
const chisel = RECIPES_BY_ID.get('carpentry_chisel');
assert.equal(chisel.station, 'hand');
assert.equal(chisel.age, 1);
console.log('PASS hammers match the axes (durability, station, Age); chisel is the carpentry chisel');

// Every forge, joinery and mason recipe asks for its tool, and the tool is made by then.
const need = { forge: 'hammer', joinery_bench: 'hammer', masons_bench: 'carpentry_chisel' };
const firstAge = { hammer: RECIPES_BY_ID.get('hammer_stone').age, carpentry_chisel: chisel.age };
for (const [st, tool] of Object.entries(need)) {
  const rs = RECIPES.filter((r) => r.station === st);
  assert.ok(rs.length > 0);
  for (const r of rs) assert.ok(r.tools.includes(tool), `${r.id} needs ${tool}`);
  assert.ok(firstAge[tool] <= Math.min(...rs.map((r) => r.age)), `${tool} unlocks by the first ${st} recipe`);
}
console.log('PASS forge, joinery and mason recipes require a tool that unlocks at or before their first Age');

// Refusals in plain words.
{
  const { inv, c } = mk();
  inv.add('wood', 9);
  const at = (st, id) => c.availableRecipe(id, 99, { atStations: [st] });
  assert.equal(at('joinery_bench', 'joinery_door').ok, false);
  assert.match(at('joinery_bench', 'joinery_door').reason, /^Needs a hammer in your bag\. Make a Stone Hammer by hand\.$/);
  assert.match(at('masons_bench', 'mason_slab_stone').reason, /Chisel in your bag\. Make a Chisel by hand/);
  const r = c.craft('joinery_door', 1, { atStations: ['joinery_bench'] });
  assert.match(r.reason, /Needs a hammer/);
  assert.equal(RECIPES_BY_ID.get('hammer_stone').station, 'hand');
}
console.log('PASS refusals name the hammer and chisel and how to make one');

// Either hammer works; the best is used and wears 1 per batch; iron is faster.
{
  const { inv, c } = mk();
  inv.add('planks', 40);
  inv.add('hammer_stone', 1);
  inv.add('hammer_iron', 1);
  const ctx = { atStations: ['joinery_bench'], age: 99 };
  assert.equal(benchSeconds(BENCH_MACHINES.joinery_bench, inv), Math.round(1.4 * 0.7 * 1000) / 1000);
  assert.equal(benchStroke(c, 'joinery_door', 0.95, ctx).result, 'made');
  assert.equal(inv.findTool('hammer_iron').slot.wear, 1);
  assert.equal(inv.findTool('hammer_stone').slot.wear, 0);
  assert.equal(benchStroke(c, 'joinery_door', 0.5, ctx).result, 'short');
  assert.equal(inv.findTool('hammer_iron').slot.wear, 1, 'short: no wear');
  assert.equal(benchStroke(c, 'joinery_door', WORK_MAX + 0.1, ctx).result, 'spoilt');
  assert.equal(inv.findTool('hammer_iron').slot.wear, 1, 'spoilt: no wear');
  inv.slots[inv.findTool('hammer_iron').index] = null;
  assert.equal(benchSeconds(BENCH_MACHINES.joinery_bench, inv), 1.4, 'stone hammer: full stroke');
  assert.equal(benchStroke(c, 'joinery_door', 0.95, ctx).result, 'made');
  assert.equal(inv.findTool('hammer_stone').slot.wear, 1);
  inv.findTool('hammer_stone').slot.wear = 119;
  const last = benchStroke(c, 'joinery_door', 0.95, ctx);
  assert.equal(last.worn, 'hammer_stone');
  assert.equal(inv.countOf('hammer_stone'), 0);
  assert.equal(benchStroke(c, 'joinery_door', 0.95, ctx).result, 'none');
}
console.log('PASS best hammer used, 1 wear per batch, iron stroke 0.7, breaks at durability');

// The mason works with the carpentry chisel, which has no durability.
{
  const { inv, c } = mk();
  inv.add('stone', 20);
  inv.add('carpentry_chisel', 1);
  const r = benchStroke(c, 'mason_slab_stone', 0.95, { atStations: ['masons_bench'], age: 99 });
  assert.equal(r.result, 'made');
  assert.equal(inv.countOf('carpentry_chisel'), 1);
}
console.log('PASS the mason works with the carpentry chisel');

// Station spots refuse without the hammer at put-in, and accept with it.
{
  const { inv } = mk();
  const w = new StationWork({ inventory: inv });
  const rec = RECIPES.find((r) => r.station === 'joinery_bench' && Object.keys(r.inputs).length === 1);
  inv.add(Object.keys(rec.inputs)[0], 50);
  assert.match(w.put('a', rec.id, 1).reason, /Needs a hammer/);
  inv.add('hammer_stone', 1);
  assert.equal(w.put('a', rec.id, 1).ok, true);
}
console.log('PASS station spots need the hammer at put-in');
