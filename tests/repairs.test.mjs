// PLAY-30: what a siege knocks out of a building, and Repair putting it back.
import { readFileSync } from 'node:fs';
import { siegeBreak, sayDamage } from '../src/game/GameWar.js';
import { repairBuilding } from '../src/game/GameStructures.js';
import { lostChanges, moveLost, noteLost, repairPlan } from '../src/duilt/repairs.js';
import { StructureRegistry } from '../src/structures/StructureRegistry.js';
import { starterDesign } from '../src/prefabs/HouseDesigns.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { Inventory } from '../src/items/Inventory.js';

let f = 0;
const ok = (name, pass, extra = '') => { console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${extra ? `  ${extra}` : ''}`); if (!pass) f++; };

/** A world of blocks in a map, a foundry standing in it, and just enough of a game around them. */
function setup() {
  const cells = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  const world = {
    height: 64,
    getBlock: (x, y, z) => cells.get(key(x, y, z)) ?? (y < 9 ? 2 : y === 9 ? 1 : 0),
    setBlock: (x, y, z, id) => cells.set(key(x, y, z), id),
    inBounds: () => true, isIndestructible: () => false, hasChunk: () => true,
    surfaceHeight: () => 9,
  };
  const d = starterDesign('foundry');
  for (const b of d.blocks) world.setBlock(b.dx, 10 + b.dy, b.dz, b.type);
  for (let y = 10; y < 14; y++) world.setBlock(d.extent.x + 4, y, 1, 7); // a neighbour: a foundry wants a town
  const inventory = new Inventory();
  const structures = new StructureRegistry({ world, inventory });
  const region = { minX: 0, maxX: d.extent.x, minY: 10, maxY: 10 + d.extent.y, minZ: 0, maxZ: d.extent.z };
  const claimed = structures.claim(region, 'foundry', { free: true });
  const toasts = [];
  const duilt = Object.assign(Object.create(DuiltGame.prototype), {
    world, structures, inventory, sandbox: false,
    settlers: { revalidate() {} }, territory: { onBlocksChanged() {} },
  });
  const game = {
    world, duilt, ui: { toast: (t) => toasts.push(t), isPanelOpen: () => false },
    remeshDirty() {}, growEditing() {}, climbEditing() {}, blockOverlapsPlayerAABB: () => false,
    applyChanges(changes) {
      if (structures.blocking(changes)) return false;
      for (const c of changes) world.setBlock(c.x, c.y, c.z, c.next);
      structures.revalidateAround(changes);
      return true;
    },
  };
  return { world, structures, inventory, toasts, duilt, game, claimed, foundry: claimed.structure, d };
}

const t = setup();
ok('the foundry stands and works', t.claimed.ok && t.foundry.valid, t.claimed.reason ?? '');

// A siege stone takes the six wall blocks the test player's war took.
const wall = [[1, 1, 2], [1, 2, 2], [2, 2, 1], [1, 3, 2], [2, 3, 1], [2, 4, 1]];
const cells = wall.map(([x, y, z]) => ({ x, y: 10 + y, z }));
const were = cells.map((c) => t.world.getBlock(c.x, c.y, c.z));
siegeBreak.call(t.game, cells);
ok('a siege stone stops it', !t.foundry.valid);
ok('  and says so at once, by name', t.toasts.length === 1 && /Foundry has stopped/.test(t.toasts[0].title) && /Repair/.test(t.toasts[0].body), t.toasts[0]?.title);
ok('it remembers the 6 blocks', t.foundry.lost?.length === 6, String(t.foundry.lost?.length));

const again = new StructureRegistry({ world: t.world, inventory: t.inventory });
again.loadJSON(JSON.parse(JSON.stringify(t.structures.toJSON())));
ok('  and still does after a save', again.list()[0].lost?.length === 6);

t.toasts.length = 0;
sayDamage.call(t.game);
ok('after the round, the damaged buildings are named', /1 building needs repair/.test(t.toasts[0]?.title) && /Foundry/.test(t.toasts[0]?.body));

const plan = repairPlan(t.duilt, t.foundry);
ok('Repair costs the blocks that went', JSON.stringify(plan.bill) === JSON.stringify({ stone: 6 }), JSON.stringify(plan.bill));
t.toasts.length = 0;
t.inventory.add('stone', 4);
ok('short of blocks, nothing is placed or paid', !repairBuilding.call(t.game, t.foundry) && t.inventory.countOf('stone') === 4 && /2 more stone/.test(t.toasts[0]?.body), t.toasts[0]?.body);
t.inventory.add('stone', 10);
t.game.blockOverlapsPlayerAABB = () => true;
ok('it never closes a block over you', !repairBuilding.call(t.game, t.foundry) && t.inventory.countOf('stone') === 14);
t.game.blockOverlapsPlayerAABB = () => false;
ok('with them, it is repaired and works', repairBuilding.call(t.game, t.foundry) && t.foundry.valid);
ok('  every block back as it was', cells.every((c, i) => t.world.getBlock(c.x, c.y, c.z) === were[i]));
ok('  six stone paid', t.inventory.countOf('stone') === 8, String(t.inventory.countOf('stone')));
ok('  locked again, nothing left to repair', t.foundry.locked !== false && !t.foundry.lost && !lostChanges(t.foundry, t.world).length);

// Mended by hand: a filled cell is no longer asked for.
siegeBreak.call(t.game, cells.slice(0, 2));
t.world.setBlock(cells[0].x, cells[0].y, cells[0].z, were[0]);
ok('a hole filled by hand is not asked for again', lostChanges(t.foundry, t.world).length === 1);

const s = {};
noteLost(s, [{ x: 0, y: 0, z: 0, id: 0 }]);
ok('nothing lost, nothing kept', !('lost' in s));

// A moved building takes its holes with it, turned the way turnMove turns the blocks.
const m = { lost: [[1, 5, 0, 3]] };
moveLost(m, { minX: 0, maxX: 4, minY: 5, minZ: 0, maxZ: 2 }, { minX: 20, minY: 8, minZ: 30 }, 1);
ok('a moved building takes its holes along', JSON.stringify(m.lost) === JSON.stringify([[22, 8, 31, 3]]), JSON.stringify(m.lost));

const ui = readFileSync(new URL('../src/ui/DuiltUI.js', import.meta.url), 'utf8');
ok('the pop-up lists what it takes and has the button', /data-repair>Repair</.test(ui) && /\[data-repair\]'\)\?\.addEventListener/.test(ui));

process.exit(f ? 1 : 0);
