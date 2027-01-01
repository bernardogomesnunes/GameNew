import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { World } from '../src/world/World.js';

/**
 * Asked for directly: "would be nice to have an accelerator on the
 * building. That would allow me to craft whatever items needed if I have
 * materials in my inventory. Like a craft button. If something is missing we
 * just don't craft it because it can't be done."
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const ui = readFileSync(new URL('../src/ui/DuiltUI.js', import.meta.url), 'utf8');

const make = ({ age = 4, owns = [] } = {}) => {
  const g = new DuiltGame({ world: new World({ sizeX: 16, sizeZ: 16, height: 16 }), scene: new THREE.Scene(), bus: null });
  g.territory.setAge(age);
  g.inventory.slots.fill(null);
  owns.forEach((type, i) => g.structures.structures.push({ id: 100 + i, type, valid: true, tier: 0, region: { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 } }));
  return g;
};

// A Tended level's bill, and a lantern for it: planks, cobblestone, a lantern.
const bill = { planks: 12, cobblestone: 8, lantern: 1 };

{
  // PLAY-11: the workshop's glass lantern is gone; the hand lantern takes 2 stone on top of the 4 for cobble.
  const g = make({ owns: ['workshop'] });
  g.inventory.add('wood', 10); g.inventory.add('stone', 6); g.inventory.add('glass', 1);
  g.world.setBlock(2, 2, 2, 380);
  const { made, still } = g.craftMissing(bill, { position: { x: 2, y: 2, z: 2 } });
  ok(`all of it, from wood and stone in the bag, the glass left alone (${JSON.stringify(made)})`, !Object.keys(still).length && g.inventory.countOf('glass') === 1
    && g.inventory.countOf('planks') >= 12 && g.inventory.countOf('cobblestone') >= 8 && g.inventory.countOf('lantern') === 1);
  ok('the lantern\'s planks came on top of the twelve, not out of them', g.inventory.countOf('planks') >= 12);
  ok('the workshop makes no planks now (CRAFT-9): they come by hand, two a log', g.inventory.countOf('wood') <= 10 - 6);
}

{
  // No workshop: the lantern is the stone-shaded one, by hand (owner, 12
  // November: a lantern from the start), and the glass is left alone.
  const g = make();
  g.inventory.add('wood', 10); g.inventory.add('stone', 4); g.inventory.add('glass', 1);
  const { made, still } = g.craftMissing(bill);
  ok('hand work makes planks; cobble waits for a stone mill', made.planks > 0 && !made.cobblestone && still.cobblestone === 8);
  ok('and the lantern is made by hand from planks and stone, the glass untouched', made.lantern === 1 && !still.lantern && g.inventory.countOf('glass') === 1);
}

{
  // Not enough: nothing is half-made.
  const g = make({ owns: ['workshop'] });
  g.inventory.add('wood', 1);
  const before = JSON.stringify(g.inventory.toJSON());
  const { made, still } = g.craftMissing({ lantern: 1 });
  ok('a lantern with no glass in the bag: not made', still.lantern === 1 && !Object.keys(made).length);
  ok('and the wood isn\'t turned into planks for it on the way', JSON.stringify(g.inventory.toJSON()) === before);
  const none = g.craftMissing({ chest: 1 });
  ok('a chest needs six planks: one log makes four — so not that either', none.still.chest === 1 && JSON.stringify(g.inventory.toJSON()) === before);
}

{
  // Nothing from a later age, and never a ring.
  const g = make({ age: 1 });
  g.inventory.add('stone', 10);
  const { still } = g.craftMissing({ cobblestone: 4 });
  ok('nothing from an age you haven\'t reached (cobblestone is Age 3)', still.cobblestone === 4 && g.inventory.countOf('stone') === 10);
}

{
  // What you already have counts.
  const g = make({ owns: ['workshop'] });
  g.inventory.add('planks', 20);
  const { made, still } = g.craftMissing({ planks: 12 });
  ok('already enough: nothing made', !Object.keys(made).length && !Object.keys(still).length && g.inventory.countOf('planks') === 20);
}

ok('the button sits by Evolve, when the next level is short of something with a recipe',
  /data-craft-missing>Craft what\\'s missing<\/button>/.test(ui) && /const craftable = !ready && this\.craftable\(short\);/.test(ui));
ok('on a building\'s pop-up, a storehouse\'s — and a ready-made building\'s card (asked for directly: "the option to craft from the building is not showing")',
  (ui.match(/this\.wireCraftMissing\(/g) ?? []).length === 3 && /data-craft-for="\$\{spec\.id\}">Craft what's missing<\/button>/.test(ui));
ok('  the whole bill goes in, so what it takes as it is is held back', /\?\.evolvePlan\(structure, \{ dry: true \}\)\?\.bill\)/.test(ui) && /selectedDesign\(btn\.dataset\.craftFor\)\?\.cost/.test(ui));
ok('and it says what it made, and what it couldn\'t', /Couldn't make \$\{list\(bag\)\}/.test(ui) && /Nothing could be made/.test(ui));

{
  // More than a batch: a house's twenty-five planks used to stop at the
  // first eight presses' sixteen, and say it was done.
  const g = make({ age: 2 });
  g.inventory.add('wood', 40);
  const { made, still } = g.craftMissing({ planks: 25 });
  ok(`more than a batch is made in as many as it takes (${made.planks} planks)`, g.inventory.countOf('planks') >= 25 && !still.planks);
}
{
  // A bill that takes wood as it is: the wood stays wood.
  const g = make({ age: 2 });
  g.inventory.add('wood', 80);
  const { made, still } = g.craftMissing({ planks: 25, wood: 75 });
  ok(`what the bill takes as it is is never made into something else on it (${g.inventory.countOf('wood')} wood left)`, g.inventory.countOf('wood') >= 75 || (still.planks > 0 && g.inventory.countOf('wood') === 80));
  ok('  and what can\'t be made without it is said', still.planks > 0 || made.planks >= 25);
}

{
  // PLAY-FULL-3: with planks in the bag, "not enough in your bag for 1 bed" sent the player for more wood.
  const { splitByStation } = await import('../src/ui/DuiltUI.js');
  const a = splitByStation({ bed: 1, painting: 1, planks: 4 }, []);
  ok("a bed and a painting are put down to the Carpenter's Table, planks to the bag", a.bench.counter?.bed === 1 && a.bench.counter?.painting === 1 && a.bag.planks === 4 && !a.bag.bed);
  const b = splitByStation({ glass_bulb: 1, no_such_item: 2 }, []);
  ok('a thing with no recipe is only short', b.bag.no_such_item === 2);
  const { RECIPES } = await import('../src/config/recipes.js');
  const r = RECIPES.find((x) => x.station === 'joinery_bench' && RECIPES.every((y) => y.output.id !== x.output.id || y.station === 'joinery_bench'));
  if (r) ok(`${r.output.id} names its bench until you have it`, splitByStation({ [r.output.id]: 1 }, []).bench.joinery_bench && splitByStation({ [r.output.id]: 1 }, ['joinery_bench']).bag[r.output.id]);
}

{
  // PLAY-FULL-3: 40 kinds of things in the bag and wood for the door; the card said "not enough in your bag".
  const { ITEMS } = await import('../src/config/items.js');
  const g = make({ age: 2 }), n = g.inventory.slots.length;
  g.inventory.add('wood', 40);
  const fill = ITEMS.filter((i) => !['wood', 'planks', 'door'].includes(i.id) && (i.stackTo ?? 1) > 1).slice(0, n - 1);
  for (const i of fill) g.inventory.add(i.id, 1);
  const { still, full } = g.craftMissing({ door: 1 });
  ok('with every slot taken a door is refused for room, and said so', still.door === 1 && full.door === 1);
  g.inventory.slots[n - 1] = null; g.inventory.slots[n - 2] = null;
  const b = g.craftMissing({ door: 1 });
  ok('  and made once two slots are free', b.made.door === 1 && !Object.keys(b.full).length);
  ok('short of wood is not called a full bag', !make({ age: 2 }).craftMissing({ door: 1 }).full.door);
}

process.exit(f ? 1 : 0);
