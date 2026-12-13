// MINI-16a: the tavern's levels. Taproom, Inn, Great Hall make 1, 2 and 3 gold a cycle and open darts, skittles and
// dice. Built from tables, barrels (chests), a fireplace and lights; old saves' taverns read as the level their
// build meets (a plain one is a Taproom).
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { STRUCTURES_BY_ID, producesAt, intervalAt, hasLevels } from '../src/config/structures.js';
import { tierStatus } from '../src/structures/validate.js';
import { DESIGN_FOR_STRUCTURE } from '../src/config/starterDesigns.js';
import { TAVERN_LEVELS, TAVERN_GAMES, tavernUnlocked, unlockedGames, lockedText } from '../src/config/tavern.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const spec = STRUCTURES_BY_ID.get('tavern');
ok('a tavern has 3 levels: a Taproom, an Inn, a Great Hall', hasLevels(spec) && spec.tiers.map((t) => t.name).join('|') === 'A Taproom|An Inn|A Great Hall');
ok('they make 1, 2 and 3 gold a cycle', [0, 1, 2].map((t) => producesAt(spec, t).gold).join() === '1,2,3');
ok('the cycle stays 8640 s at every level', [0, 1, 2].every((t) => intervalAt(spec, t) === 8640));
ok('no level has a bill: they are built', spec.tiers.every((t) => !t.cost));
ok('the level names are in config/tavern.js', TAVERN_LEVELS.map((l) => l.name).join() === 'Taproom,Inn,Great Hall');
ok('darts open at tier 0 and the lock line names the level', TAVERN_GAMES.find((g) => g.id === 'darts').tier === 0 && lockedText('nope') === 'That game is not played here.');
ok('unlockedGames keeps the lower ones', unlockedGames(2).length >= unlockedGames(0).length && unlockedGames(0)[0].id === 'darts');
ok('an unknown game is never unlocked', !tavernUnlocked(2, 'nope'));

// --- what a build meets -----------------------------------------------------------------
const { world, origin } = generateDuiltWorld({ sizeX: 256, sizeZ: 256, seed: 7 });
const g = new DuiltGame({ world, scene: new THREE.Scene(), bus: { emit() {} } });
const design = DESIGN_FOR_STRUCTURE.get('tavern');
const gy = 40;
let slot = 0;
/** Stamps a starter tavern on cleared ground, plus `extra` blocks [dx, dy, dz, id], and returns its region. */
function stamp(extra = []) {
  const ox = origin.minX + 4 + (slot++ % 4) * 24, oz = origin.minZ + 4;
  for (let x = ox - 2; x < ox + 18; x++) for (let z = oz - 2; z < oz + 18; z++) for (let y = gy - 1; y < gy + 16; y++) world.setBlock(x, y, z, y === gy - 1 ? 2 : 0);
  for (const b of design.blocks) world.setBlock(ox + b.dx, gy + b.dy, oz + b.dz, b.type);
  for (const [dx, dy, dz, id] of extra) world.setBlock(ox + dx, gy + dy, oz + dz, id);
  return { minX: ox, maxX: ox + design.extent.x, minY: gy, maxY: gy + design.extent.y, minZ: oz, maxZ: oz + design.extent.z };
}
/** Free floor cells inside `region`, for furniture. */
const floor = (region, n) => g.fitSpots(region, 'chest').slice(0, n).map((c) => [c.x - region.minX, c.y - gy, c.z - region.minZ]);
const furnish = (region, { tables = 0, chests = 0, lights = 0, fire = 0 }) => {
  const spots = floor(region, tables + chests + fire + 4), lamps = g.fitSpots(region, 'light').slice(0, lights);
  const out = [];
  for (let i = 0; i < tables; i++) out.push([...spots.shift(), 31]);
  for (let i = 0; i < chests; i++) out.push([...spots.shift(), 148]);
  for (let i = 0; i < fire; i++) out.push([...spots.shift(), 228]);
  for (const c of lamps) out.push([c.x - region.minX, c.y - gy, c.z - region.minZ, 26]);
  return out;
};
const level = (region, current = null) => tierStatus(world, region, 'tavern', current);

{
  const r = stamp();
  ok('a plain starter tavern is a Taproom', level(r).tier === 0 && level(r).name === 'A Taproom');
  const missing = level(r, 0).next.missing.join(' | ');
  ok('its next level says what it lacks: tables, barrels, lights', /table/.test(missing) && /barrel/.test(missing) && /light/.test(missing));
}
{
  const r0 = stamp();
  const extra = furnish(r0, { tables: 2, chests: 2, lights: 2 });
  const r = stamp(extra);
  ok('2 tables, 2 barrels and 2 lights make it an Inn', level(r).tier === 1 && level(r).name === 'An Inn');
  ok('2 tables and 2 barrels are not enough without lights', (() => { const x = stamp(furnish(r0, { tables: 2, chests: 2 })); return level(x).tier === 0; })());
  ok('1 table is not enough', (() => { const x = stamp(furnish(r0, { tables: 1, chests: 2, lights: 2 })); return level(x).tier === 0; })());
}
{
  const r0 = stamp();
  const r = stamp(furnish(r0, { tables: 4, chests: 4, lights: 4, fire: 1 }));
  ok('4 tables, 4 barrels, a fireplace and 4 lights make it a Great Hall', level(r).tier === 2 && level(r).name === 'A Great Hall');
  const noFire = (x) => { for (let X = x.minX; X <= x.maxX; X++) for (let Y = x.minY; Y <= x.maxY; Y++) for (let Z = x.minZ; Z <= x.maxZ; Z++) if ([330, 331, 228].includes(world.getBlock(X, Y, Z))) world.setBlock(X, Y, Z, 0); };
  ok('the starter tavern already has its brick chimney as the fireplace', (() => { const x = stamp(furnish(r0, { tables: 4, chests: 4, lights: 4 })); return level(x).tier === 2; })());
  ok('without any fireplace it stays an Inn', (() => { const x = stamp(furnish(r0, { tables: 4, chests: 4, lights: 4 })); noFire(x); return level(x).tier === 1; })());
  ok('a campfire on the floor is a fireplace', (() => { const x = stamp(furnish(r0, { tables: 4, chests: 4, lights: 4 })); noFire(x); const [c] = g.fitSpots(x, 'chest'); world.setBlock(c.x, c.y, c.z, 228); return level(x).tier === 2; })());
}

// --- old saves ----------------------------------------------------------------------------
const save = (region, tier, extra = {}) => ({ nextId: 50, structures: [{ id: 9, type: 'tavern', region, valid: true, locked: true, claimedAt: 0, lastPaidAt: 0, store: null, tier, excludes: [], ...extra }] });
{
  // Before this, a tavern climbed the standard ladder to tier 3 (Renowned). A plain build now reads as a Taproom.
  const r = stamp();
  for (const old of [0, 1, 2, 3]) {
    const h = new DuiltGame({ world, scene: new THREE.Scene(), bus: { emit() {} } });
    h.structures.loadJSON(save(r, old, old ? { credit: { lantern: old }, paidTo: old } : {}));
    const s = h.structures.structures[0];
    ok(`an old tavern saved at tier ${old}, plainly built, loads as a Taproom`, s.tier === 0 && producesAt(spec, s.tier).gold === 1);
  }
}
{
  const r0 = stamp();
  const inn = stamp(furnish(r0, { tables: 2, chests: 2, lights: 2 }));
  const hall = stamp(furnish(r0, { tables: 4, chests: 4, lights: 4, fire: 1 }));
  const h = new DuiltGame({ world, scene: new THREE.Scene(), bus: { emit() {} } });
  h.structures.loadJSON(save(inn, 3));
  ok('an old tavern at tier 3 whose build meets an Inn loads as an Inn', h.structures.structures[0].tier === 1);
  h.structures.loadJSON(save(hall, 3));
  ok('one whose build meets a Great Hall loads as a Great Hall (top level)', h.structures.structures[0].tier === 2);
  h.structures.loadJSON(save(hall, 0));
  ok('a saved Taproom stays a Taproom until Evolve (levels are never handed over by a load)', h.structures.structures[0].tier === 0);
  const back = JSON.parse(JSON.stringify(h.structures.toJSON())).structures[0];
  ok('and it saves and loads again as it was', back.tier === 0 && back.type === 'tavern');
}

// --- Evolve from the bag, Taproom to Great Hall -----------------------------------------------
{
  const r = stamp();
  const h = new DuiltGame({ world, scene: new THREE.Scene(), bus: { emit() {} } });
  const s = { id: 70, type: 'tavern', region: r, valid: true, locked: true, claimedAt: 0, lastPaidAt: 0, excludes: [], tier: 0 };
  h.structures.structures.push(s);
  let plan = h.evolvePlan(s);
  ok('with an empty bag it says what to bring', !plan.ok && /table/.test(plan.reason));
  h.inventory.add('table_oak', 10); h.inventory.add('chest', 10); h.inventory.add('lantern', 10); h.inventory.add('campfire', 2);
  const press = () => {
    const p = h.evolvePlan(s);
    if (!p.ok) return p;
    for (const c of p.changes) world.setBlock(c.x, c.y, c.z, c.next);
    if (Object.keys(p.pay).length) h.inventory.spend(p.pay);
    h.structures.addCredit(s.id, p.credit);
    return h.structures.evolve(s.id);
  };
  const a = press();
  ok('Evolve from the bag makes it an Inn', a.ok && s.tier === 1 && a.name === 'An Inn');
  const b = press();
  ok('and again a Great Hall, the top level', b.ok && s.tier === 2 && b.name === 'A Great Hall');
  ok('there is nothing above it', !press().ok);
}

console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
