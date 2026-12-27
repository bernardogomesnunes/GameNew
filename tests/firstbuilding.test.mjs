import { STARTER_DESIGNS } from '../src/config/starterDesigns.js';
import { STRUCTURES } from '../src/config/structures.js';
import { RECIPES } from '../src/config/recipes.js';

/**
 * Found in the playthrough of 27 December: the starter kiln asked for two
 * bricks, and a Kiln Oven fires brick only inside a finished kiln. So no
 * building's own plan may ask for a thing that can only be made in it.
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// Stations that work only with their building round them (DuiltGame.inBuilding).
const INSIDE = { kiln_oven: 'kiln', crucible: 'foundry' };
const DUG = ['stone', 'cobblestone', 'sandstone', 'dark_stone', 'marble', 'wood', 'dirt', 'sand'];
const homeOf = (station) => INSIDE[station] ?? STRUCTURES.find((s) => s.station === station)?.id ?? null;

/** Every item that can be made while no `type` stands. Things with no recipe come from the ground. */
function withoutBuilding(type) {
  const made = new Set(RECIPES.map((r) => r.output.id));
  // Stone and its kin are dug as well as made.
  const have = new Set([...DUG, ...RECIPES.flatMap((r) => Object.keys(r.inputs)).filter((id) => !made.has(id))]);
  for (let more = true; more;) {
    more = false;
    for (const r of RECIPES) {
      if (have.has(r.output.id) || homeOf(r.station) === type) continue;
      if (Object.keys(r.inputs).every((id) => have.has(id))) { have.add(r.output.id); more = true; }
    }
  }
  return { made, have };
}

for (const type of new Set(STARTER_DESIGNS.map((d) => d.structure))) {
  const { made, have } = withoutBuilding(type);
  for (const d of STARTER_DESIGNS.filter((x) => x.structure === type)) {
    const stuck = Object.keys(d.cost).filter((id) => made.has(id) && !have.has(id));
    ok(`${d.name} can be raised before there is one${stuck.length ? ` (stuck on ${stuck.join(', ')})` : ''}`, stuck.length === 0);
  }
}

process.exit(f ? 1 : 0);
