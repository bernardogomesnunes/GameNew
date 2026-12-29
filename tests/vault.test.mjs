// UNDER-7: the goblins' vaults: where, what, the door, and the bargain for the key.
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { DEPTHS } from '../src/world/theDeep.js';
import { vaultOf, vaultNear, vaultChest, vaultTablet, vaultDais, insideVault, doorCells, fromVault, ROLL } from '../src/world/vault.js';
import { townOf } from '../src/world/goblinTown.js';
import { overTown } from '../src/world/townSite.js';
import { World } from '../src/world/World.js';
import { isChest, isTablet, isVaultDoor, isFluid, shapeOf, VAULT_DOOR, VAULT_DOOR_OPEN, VAULT_RIM, VAULT_PLATE, BLOCKS_BY_ID } from '../src/config/blocks.js';
import { LOOT, lootFor } from '../src/duilt/Loot.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { Inventory } from '../src/items/Inventory.js';
import { askForKey, openVault, vaultShut, vaultWay, FIRST_KEY, NEXT_KEY } from '../src/game/GameVault.js';
import { Drills } from '../src/duilt/Drills.js';
import { oldPlaceIn, oldPlaceName } from '../src/world/oldPlaces.js';
import { RINGS } from '../src/config/ages.js';
import { canOpenDeep, updateDeep } from '../src/game/GameDeep.js';
import { deepen } from '../src/world/deepen.js';
import { vaultDoorBoxes } from '../src/world/propShapes.js';

let p = 0, f = 0;
const ok = (n, c, more = '') => { if (c) p++; else { f++; console.log('FAIL', n, more); } };
const CLOSED = Math.max(...RINGS.filter((r) => !r.open).map((r) => r.size)) / 2;
const genOf = (seed, depths = DEPTHS) => new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths });

// --- where ---
for (let seed = 1; seed <= 30; seed++) {
  const gen = genOf(seed), v = vaultOf(gen, 0, 0);
  ok(`${seed}: the first town has a vault`, !!v);
  if (!v) continue;
  // "I think vaults are post borders open": no part of the steel is within reach from Age 9's land, the last with a closed border.
  const reach = [];
  for (let a = -1; a <= 23; a++) for (let s = -13; s <= 13; s++) { const [x, z] = fromVault(v, a, s); reach.push(Math.max(Math.abs(x), Math.abs(z))); }
  ok(`${seed}: past the last closed border`, Math.min(...reach) >= CLOSED + 7, Math.min(...reach));
  ok(`${seed}: and not far past it`, Math.max(...reach) <= 232, Math.max(...reach));
  const [x0, z0] = fromVault(v, -13, -13), [x1, z1] = fromVault(v, 23, 13);
  ok(`${seed}: clear of the town`, !overTown(townOf(gen, 0, 0), x0, z0, x1, z1));
}
ok('the last closed border is Age 9\'s', CLOSED === 160 && RINGS.find((r) => r.open).age === 10);
{ const before = vaultOf(genOf(5, 6), 0, 0), now = vaultOf(genOf(5), 0, 0);
  ok('a world from before has its vault where it was', Math.max(Math.abs(before.x), Math.abs(before.z)) < 160 && (before.x !== now.x || before.z !== now.z));
  const world = new World({ height: WORLD_HEIGHT, gen: genOf(5, 6) }), can = (vaultKeys) => canOpenDeep.call({ duilt: { vaultKeys }, world });
  Object.defineProperty(world, 'endless', { value: true });
  { const runs = (depths) => { let n = 0; updateDeep.call({ world: { gen: { depths } }, canOpenDeep: () => depths < DEPTHS, openDeep: () => n++ }); return n; };
    ok('a world from before the caves is left alone, one with them is brought up to date', runs(0) === 0 && runs(5) === 1 && runs(DEPTHS) === 0); }
  ok('it moves with the land until a key is cut, and then it stays', can(0) === true && can(1) === false);
  vaultOf(world.gen, 0, 0);
  const t = { seed: 5, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: 6 };
  for (const step of deepen(world, { terrain: t })) void step;
  const moved = vaultOf(world.gen, 0, 0);
  ok('and the game looks for it where it went', moved.x === now.x && moved.z === now.z && vaultShut(world, moved)); }
ok('a world from before has none', vaultOf(genOf(5, 4), 0, 0) === null && vaultNear(genOf(5, 4), 60, 60) === null);

// --- what is there ---
const soft = (id) => id === 0 || ['rug', 'lantern', 'chain', 'chandelier'].includes(shapeOf(id));
for (const seed of [71823, 5, 4242]) {
  const gen = genOf(seed), v = vaultOf(gen, 0, 0), world = new World({ height: WORLD_HEIGHT, gen });
  const at = (a, h, s) => { const [x, z] = fromVault(v, a, s); return world.getBlock(x, v.y + h, z); };
  const stands = (a, h, s) => soft(at(a, h, s)) && soft(at(a, h + 1, s)) && at(a, h - 1, s) !== 0 && !isFluid(at(a, h - 1, s));
  const walk = (from) => {
    const seen = new Set([from.join()]), queue = [from];
    while (queue.length) {
      const [a, h, s] = queue.pop();
      for (const [da, ds] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dh of [0, 1, -1]) {
        const n = [a + da, h + dh, s + ds];
        if (seen.has(n.join()) || n[0] < -v.long || n[0] > 24 || Math.abs(n[2]) > 14 || !stands(...n) || (dh > 0 && !soft(at(a, h + 2, s)))) continue;
        seen.add(n.join()); queue.push(n);
      }
    }
    return seen;
  };
  ok(`${seed}: the door stands shut`, vaultShut(world, v) && at(-1, 2, 0) >= VAULT_DOOR && at(-1, 2, 0) < VAULT_DOOR + 4);
  const out = walk([-6, 0, 0]);
  ok(`${seed}: you can walk from the cave to the door`, out.has(`${-v.long},0,0`) || [...out].some((k) => +k.split(',')[0] < 3 - v.long), out.size);
  ok(`${seed}: and no further while it is shut`, ![...out].some((k) => +k.split(',')[0] >= 0));
  // Every way out of the room is steel or iron: air spread from its middle never leaves it.
  const air = new Set(['12,4,0']), list = [[12, 4, 0]];
  let leak = false;
  while (list.length && !leak) {
    const [a, h, s] = list.pop();
    for (const [da, dh, ds] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const n = [a + da, h + dh, s + ds], id = at(...n);
      if (air.has(n.join()) || (id !== 0 && (BLOCKS_BY_ID.get(id)?.system || !soft(id) && !isChest(id)))) continue;
      if (n[0] < 0 || n[0] > 23 || Math.abs(n[2]) > 12 || n[1] > 11 || n[1] < -1) { leak = n; break; }
      air.add(n.join()); list.push(n);
    }
  }
  ok(`${seed}: the room is shut on every side`, !leak && air.size > 1200, `${leak} ${air.size}`);
  let weak = 0;
  for (let h = -1; h <= 9; h++) for (let s = -12; s <= 12; s++) if (at(1, h, s) !== VAULT_PLATE && at(1, h, s) !== 0) weak++;
  ok(`${seed}: steel nobody can break, right across`, weak === 0 && BLOCKS_BY_ID.get(VAULT_PLATE).system, weak);

  // The door, opened by hand here as the game does it.
  const key = { inventory: new Inventory({ slots: 12 }), vaultKeys: 1, vaultsOpened: 0, drills: new Drills(), sandbox: false, pins: [], addPin: () => ({ ok: true }) }, said = [], moved = [];
  const game = { duilt: key, world, ui: { toast: (t) => said.push(t.title), confirm: async () => true }, moverView: { start: (m) => moved.push(m), veil: () => [] }, afterMove: () => {}, tellMoment: (m) => said.push(m), vaultWay };
  const [dx, dz] = fromVault(v, -1, 2), hit = { x: dx, y: v.y + 1, z: dz };
  ok(`${seed}: its rim is the door too`, isVaultDoor(world.getBlock(hit.x, hit.y, hit.z)));
  openVault.call(game, hit);
  ok(`${seed}: without a key it does not move`, vaultShut(world, v) && said[0] === 'It does not move' && !moved.length);
  key.inventory.add('goblin_key', 1);
  openVault.call(game, hit);
  ok(`${seed}: with one it rolls`, !vaultShut(world, v) && moved.length === 1 && moved[0].roll && moved[0].far === ROLL && key.inventory.countOf('goblin_key') === 0 && key.vaultsOpened === 1);
  ok(`${seed}: and comes to rest beside the way in`, at(-1, 2, ROLL) >= VAULT_DOOR_OPEN && at(-1, 2, ROLL) < VAULT_RIM && at(-1, 2, 0) === 0);
  openVault.call(game, hit);
  ok(`${seed}: once is enough`, key.vaultsOpened === 1);
  ok(`${seed}: one drill stands on the dais`, key.drills.list.length === 1 && key.drills.list[0].y === vaultDais(v).y);
  { const box = (a, h, s) => { const [x, z] = fromVault(v, a, s); return { minX: x, maxX: x, minY: v.y + h, maxY: v.y + h, minZ: z, maxZ: z }; };
    ok(`${seed}: a digging machine keeps out of it`, [[0, 0, 5], [23, 4, 0], [12, 10, 0], [-10, 2, 0], [10, -2, 9]].every((c) => oldPlaceIn(gen, box(...c)) === 'vault') && oldPlaceIn(gen, box(12, -9, 0)) !== 'vault' && oldPlaceName('vault') === 'A goblin vault'); }
  const inside = walk([-6, 0, 0]);
  const chests = [];
  for (let a = 2; a <= 21; a++) for (let s = -10; s <= 10; s++) if (isChest(at(a, 0, s))) { const [x, z] = fromVault(v, a, s); chests.push(vaultChest(gen, x, v.y, z)); ok(`${seed}: you can stand at the chest at ${a}, ${s}`, [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => inside.has(`${a + i},0,${s + j}`))); }
  ok(`${seed}: three chests, each its own`, chests.sort().join() === 'vault_armour,vault_tools,vault_weapons', chests);
  const dais = vaultDais(v), t = vaultTablet(v);
  ok(`${seed}: a clear dais in the middle`, world.getBlock(dais.x, dais.y, dais.z) === 0 && world.getBlock(dais.x, dais.y - 1, dais.z) !== 0 && inside.has('12,1,0'));
  ok(`${seed}: a tablet beside it`, isTablet(world.getBlock(t.x, t.y, t.z)) && insideVault(v, t.x, t.y, t.z, { room: true }));
}

// --- what is in the chests ---
const holds = ['vault_armour', 'vault_weapons', 'vault_tools'].map((k) => lootFor(k, 1, 2, 3, 4));
ok('everything in them is real', ['vault_armour', 'vault_weapons', 'vault_tools'].every((k) => LOOT[k].items.every(([id]) => ITEMS_BY_ID.has(id))));
ok('a whole set of diamond armour', ['head', 'body', 'legs', 'feet'].every((s) => holds[0][`armour_diamond_${s}`] === 1));
ok('a diamond sword and a bow with arrows', holds[1].sword_diamond === 1 && holds[1].bow === 1 && holds[1].arrow === 64);
ok('every diamond tool', ['pickaxe', 'axe', 'shovel'].every((k) => holds[2][`${k}_diamond`] === 1));

// --- the door's looks ---
for (const open of [false, true]) {
  const boxes = vaultDoorBoxes(open);
  ok(`the ${open ? 'open' : 'shut'} door is seven blocks across`, Math.min(...boxes.map((b) => b.minX)) === -3 && Math.max(...boxes.map((b) => b.maxX)) === 4 && Math.max(...boxes.map((b) => b.maxY)) === 4);
  ok('  in under 400 boxes', boxes.length < 400, boxes.length);
}
ok('the rim is drawn by the middle, and stops you all the same', shapeOf(VAULT_RIM) === 'vault_rim' && BLOCKS_BY_ID.get(VAULT_RIM).system);

// --- the bargain ---
{
  const said = [], asked = [], make = () => ({ inventory: new Inventory({ slots: 12 }), vaultKeys: 0, vaultsOpened: 0, sandbox: false, pins: [], addPin(x, z, name) { this.pins.push({ x, z, name }); return { ok: true }; } });
  const gen = genOf(5), world = new World({ height: WORLD_HEIGHT, gen });
  let answer = true;
  const game = { duilt: make(), world, player: { position: { x: 0, y: 0, z: 0 } }, ui: { toast: (t) => said.push(t), confirm: async (q) => { asked.push(q); return answer; } }, tellMoment: (m) => said.push({ title: m }), vaultWay };
  const chief = { x: 1, z: 1, name: 'Old Wick' }, d = game.duilt, inv = d.inventory;
  ok('with nothing to bring he only chats', await askForKey.call(game, chief) === false && !said.length);
  inv.add('goblin_ledger', 1); inv.add('zing', 3);
  ok('with the ledger and three Zing he asks for five', await askForKey.call(game, chief) === true && /five Zing/.test(said.at(-1).body) && /You have 3/.test(said.at(-1).body) && d.vaultKeys === 0);
  inv.add('zing', 4);
  answer = false;
  await askForKey.call(game, chief);
  ok('you may say no and keep both', asked.length === 1 && inv.countOf('goblin_ledger') === 1 && inv.countOf('zing') === 7);
  answer = true;
  await askForKey.call(game, chief);
  ok('yes gives the key for the book and five', inv.countOf('goblin_key') === 1 && inv.countOf('goblin_ledger') === 0 && inv.countOf('zing') === 7 - FIRST_KEY.zing && d.vaultKeys === 1);
  ok('and marks the vault on your map', d.pins.length === 1 && d.pins[0].name === 'Goblin vault' && said.some((t) => /blocks (north|south|east|west)/.test(t.body ?? '')));
  inv.add('zing', 30); inv.add('diamond_block', 2);
  await askForKey.call(game, chief);
  ok('a second costs 20 Zing and two diamond blocks', inv.countOf('goblin_key') === 2 && inv.countOf('diamond_block') === 0 && inv.countOf('zing') === 32 - NEXT_KEY.zing && d.vaultKeys === 2);
  ok('nobody bargains while they are after you', await askForKey.call(game, { ...chief, angry: true }) === false);
}

console.log(`${p} passed, ${f} failed`);
if (f) process.exit(1);
