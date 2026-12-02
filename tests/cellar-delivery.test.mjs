/**
 * FOOD-10: food from a building goes to chests in a cellar first, so it keeps
 * 100 to 200 days instead of 3 to 7.
 */
import { Inventory } from '../src/items/Inventory.js';
import { StructureRegistry } from '../src/structures/StructureRegistry.js';
import { lifeDays } from '../src/config/food.js';
import { World } from '../src/world/World.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const box = (x) => ({ minX: x, maxX: x + 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 });
function settlement() {
  const world = new World({ sizeX: 16, sizeZ: 8, height: 8 });
  const inventory = new Inventory();
  const reg = new StructureRegistry({ world, bus: null, inventory });
  const put = (type, region) => {
    const s = { id: reg.nextId++, type, region, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null };
    reg.structures.push(s);
    return s;
  };
  const chests = [];
  reg.cellarChests = () => chests.filter((c) => c.cellar).map(({ x, y, z, inventory }) => ({ x, y, z, inventory }));
  const chest = (x, slots = 4, cellar = true) => { const c = { x, y: 0, z: 0, inventory: new Inventory({ slots }), cellar }; chests.push(c); return c; };
  return { reg, inventory, put, chest };
}

{
  const { reg, inventory, chest } = settlement();
  const c = chest(5);
  ok('meat lands in a cellar chest', reg.deliver({ raw_meat: 4 }) && c.inventory.countOf('raw_meat') === 4 && inventory.countOf('raw_meat') === 0);
  const slot = c.inventory.slots.find(Boolean);
  ok('delivered meat is fresh', !slot.used);
  ok('its keep days in the chest are the cellar life', lifeDays('raw_meat', 'cellar') === 100 && lifeDays('raw_meat', 'cellar') > lifeDays('raw_meat'));
  c.inventory.age(10, 'cellar');
  ok('10 days in the cellar chest use 10% of its life', Math.abs(c.inventory.slots.find(Boolean).used - 0.1) < 1e-9);
}

{
  const { reg, chest } = settlement();
  const cold = chest(5, 4, false);
  const warm = chest(9, 4, true);
  reg.deliver({ egg: 2 });
  ok('a chest outside a cellar is not preferred', cold.inventory.countOf('egg') === 0 && warm.inventory.countOf('egg') === 2);
}

{
  const { reg, chest } = settlement();
  const far = chest(14), near = chest(2);
  reg.deliver({ milk: 1 }, { at: { x: 3, y: 1, z: 1 } });
  ok('the nearest cellar chest is filled first', near.inventory.countOf('milk') === 1 && far.inventory.countOf('milk') === 0);
}

{
  const { reg, put, chest } = settlement();
  const shed = put('storehouse', box(0));
  const c = chest(5, 1);
  c.inventory.add('stone', 1);
  ok('full cellar chest falls back to the storehouse', reg.deliver({ raw_meat: 3 }) && reg.storeFor(shed).countOf('raw_meat') === 3 && c.inventory.countOf('raw_meat') === 0);
}

{
  const { reg, put, chest } = settlement();
  put('storehouse', box(0));
  const gran = put('granary', box(4));
  const c = chest(9);
  reg.deliver({ apple: 5, raw_meat: 2 });
  ok('fruit goes to the granary first', reg.storeFor(gran).countOf('apple') === 5 && c.inventory.countOf('apple') === 0);
  ok('meat still goes to the cellar chest', c.inventory.countOf('raw_meat') === 2 && reg.storeFor(gran).countOf('raw_meat') === 0);
}

{
  const { reg, inventory, chest } = settlement();
  const c = chest(5);
  reg.deliver({ stone: 6 });
  ok('stone ignores cellar chests', c.inventory.countOf('stone') === 0 && inventory.countOf('stone') === 6);
}

{
  const { reg, inventory, chest } = settlement();
  const c = chest(5, 2);
  c.inventory.add('raw_meat', 3, { used: 0.4 });
  const snap = JSON.stringify(c.inventory.slots);
  const bagSnap = JSON.stringify(inventory.slots);
  // More than the chest and bag can hold, so the delivery fails.
  const result = reg.deliver({ raw_meat: 1, egg: 1e6 });
  ok('an impossible delivery fails', result === false);
  ok('the cellar chest is restored exactly, used included', JSON.stringify(c.inventory.slots) === snap);
  ok('the bag is restored too', JSON.stringify(inventory.slots) === bagSnap);
}

{
  const { reg, chest } = settlement();
  const c = chest(5, 2);
  c.inventory.add('raw_meat', 10, { used: 0.5 });
  reg.deliver({ raw_meat: 10 });
  const s = c.inventory.slots.find((x) => x?.id === 'raw_meat');
  ok('fresh meat merging into an aged stack averages the age', s && Math.abs(s.used - 0.25) < 1e-9 && s.count === 20);
}

console.log(f ? `${f} failed` : 'all passed');
if (f) process.exit(1);
