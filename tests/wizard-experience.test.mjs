import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { Magic } from '../src/duilt/Magic.js';
import { Inventory } from '../src/items/Inventory.js';
import { DESIGN_FOR_STRUCTURE } from '../src/config/starterDesigns.js';

/** WIZ-7: the first-talk wand, the workbench wand, old saves. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const at = { x: 8, y: 4, z: 8 };
function make() {
  const world = new World({ sizeX: 32, sizeZ: 32, height: 32 });
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) for (let y = 0; y < at.y; y++) world.setBlock(x, y, z, 3);
  return { g: new DuiltGame({ world, scene: new THREE.Scene(), bus: null, age: 3, sandbox: true }), world };
}
function stamp(world) {
  const d = DESIGN_FOR_STRUCTURE.get('wizard_hut');
  for (const b of d.blocks) world.setBlock(at.x + b.dx, at.y + b.dy, at.z + b.dz, b.type);
  return { minX: at.x, maxX: at.x + d.extent.x, minY: at.y, maxY: at.y + d.extent.y, minZ: at.z, maxZ: at.z + d.extent.z };
}
const listed = (g) => g.crafting.available(3, { station: null }).some((r) => (r.recipe?.id ?? r.id) === 'wizard_wand');

{
  const { g, world } = make();
  ok('no hut: the wand recipe is not in the workbench list', !listed(g));
  const r = g.claim(stamp(world), 'wizard_hut');
  ok('hut claimed', r.ok);
  ok('hut valid, wizard not yet arrived: the recipe is listed', !g.magic.active && listed(g));
  g.checkWizard();
  ok('wizard arrived: still listed', g.magic.active && listed(g));
  const inv = g.inventory;
  ok('the bag has no wand before the talk', inv.countOf('wizard_wand') === 0);
  ok('first talk gives the wand to the bag', g.magic.giveWand(inv) === 'bag' && inv.countOf('wizard_wand') === 1);
  ok('second talk gives nothing', g.magic.giveWand(inv) === null && inv.countOf('wizard_wand') === 1);
  const j = JSON.parse(JSON.stringify(g.toJSON()));
  const { g: g2 } = make();
  g2.loadJSON(j);
  ok('the flag survives a save', g2.magic.wandGiven === true && g2.magic.giveWand(g2.inventory) === null);
}

{
  const m = new Magic();
  m.arrive(null);
  const inv = new Inventory({ slots: 2 });
  inv.add('stone', 9999);
  inv.add('dirt', 9999);
  ok('bag full, nowhere to spill: owed', m.giveWand(inv, () => false) === 'owed' && !m.wandGiven);
  ok('owed twice still owed', m.giveWand(inv, () => false) === 'owed');
  ok('room in a storehouse: goes there', m.giveWand(inv, () => true) === 'store' && m.wandGiven && inv.countOf('wizard_wand') === 0);
  const m2 = new Magic();
  m2.arrive(null);
  const inv2 = new Inventory({ slots: 2 });
  inv2.add('stone', 9999);
  inv2.add('dirt', 9999);
  m2.giveWand(inv2, () => false);
  inv2.slots[1] = null;
  ok('after making room the next talk delivers it', m2.giveWand(inv2) === 'bag' && inv2.countOf('wizard_wand') === 1);
}

{
  const base = { points: 0, home: { x: 1, y: 1, z: 1 }, visits: 3, chain: { step: 0, count: {} }, given: [], taught: [], targets: [] };
  const a = new Magic();
  a.loadJSON(base);
  const inv = new Inventory({ slots: 20 });
  ok('old save, talked before, no wand ever: gets it next talk', a.wandGiven === false && a.giveWand(inv) === 'bag' && inv.countOf('wizard_wand') === 1);
  const b = new Magic();
  b.loadJSON({ ...base, chain: { step: 2, count: {} }, given: ['wizard_wand'] });
  ok('old save past quest 1: not given a second wand', b.wandGiven === true && b.giveWand(new Inventory({ slots: 20 })) === null);
}
process.exit(f ? 1 : 0);
