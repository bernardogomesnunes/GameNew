import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { STARTER_DESIGNS } from '../src/config/starterDesigns.js';
import { STRUCTURES_BY_ID } from '../src/config/structures.js';

/**
 * Found in the playthrough of 27 December: an engineering centre and a granary
 * were paid for, went up for 19 minutes and were then refused, for a study and
 * a field nobody had mentioned. A plan is now judged before it is paid for.
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const GRASS = 1, DIRT = 2, STONE = 3, PLANKS = 7, WATER = 11, FARMLAND = 21;
const world = new World({ sizeX: 128, sizeZ: 128, height: 128 });
for (let x = 0; x < 128; x++) for (let z = 0; z < 128; z++) for (let y = 0; y < 100; y++) world.setBlock(x, y, z, y === 99 ? GRASS : y > 96 ? DIRT : STONE);
// One corner of a town: a field, a pond and a wall of planks.
for (let x = 40; x < 44; x++) for (let z = 40; z < 44; z++) { world.setBlock(x, 99, z, FARMLAND); world.setBlock(x + 10, 99, z, WATER); world.setBlock(x + 5, 100, z, PLANKS); }
const d = new DuiltGame({ world, scene: new THREE.Scene() });
d.territory.contains = () => true;
d.inventory.grow(400);

const ask = (s, x, z) => {
  for (const [id, n] of Object.entries(s.cost)) d.inventory.add(id, Math.max(0, n - d.inventory.countOf(id)));
  const b = { x, y: s.structure === 'mine' ? 12 : 100, z }, e = s.extent;
  const plan = d.starterPlacement(s.structure, b, s.id);
  if (!plan.ok) return `not placed: ${plan.reason}`;
  return d.planRefuses(s.structure, plan, { minX: b.x, maxX: b.x + e.x, minY: b.y, maxY: b.y + e.y, minZ: b.z, maxZ: b.z + e.z });
};

d.research.engineering = 1;
const of = (type) => STARTER_DESIGNS.find((s) => s.structure === type);
const said = [];
for (const s of STARTER_DESIGNS) {
  d.ring = s.structure === 'sanctuary_black' ? 'black' : 'white';
  d.finished = true; d.war.stage = 'won';
  if (STRUCTURES_BY_ID.get(s.structure).era) continue; // the camp's stand in the Past only: tests/camp.test.mjs
  const why = ask(s, 56, 40);
  if (why) said.push(`${s.id}: ${why}`);
}
ok(`beside a field, a pond and a town, every plan is let through (${said.join('; ') || 'all'})`, said.length === 0);

ok('a granary far from any field is refused before it is paid for', /near the fields/.test(ask(of('granary'), 100, 100)));
ok('a market out in a field too', /among your town/.test(ask(of('market'), 100, 100)));
d.research = {};
ok('an engineering centre waits for its study', /Study engineering/.test(ask(of('engineering'), 56, 40)));
d.ring = null;
ok('and a Sanctuary for its ring', /Only the bearer/.test(ask(of('sanctuary_white'), 56, 40)));
d.sandbox = true;
ok('Creative puts down anything anywhere', ask(of('granary'), 100, 100) === null);

process.exit(f ? 1 : 0);
