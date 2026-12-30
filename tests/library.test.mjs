// UNDER-2 and UNDER-3: the library under the start, its secret door, its chests, and the tablets.
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { DEPTHS } from '../src/world/theDeep.js';
import { librarySite, libraryTablet, libraryChest, overLibrary, design, LIBRARY_BOX } from '../src/world/library.js';
import { tabletsIn, tabletAt } from '../src/world/tablets.js';
import { World } from '../src/world/World.js';

import { TABLETS } from '../src/config/tablets.js';
import { LOOT, lootFor } from '../src/duilt/Loot.js';
import { Movers, moversNear } from '../src/duilt/Movers.js';
import { BLOCKS_BY_ID, isChest, isTablet, isFluid, shapeOf, SECRET_LEVER, BOOKCASE } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';

let p = 0, f = 0;
const ok = (n, c, more = '') => { if (c) p++; else { f++; console.log('FAIL', n, more); } };

for (const seed of [71823, 5, 99]) {
  const gen = new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: DEPTHS });
  const at = librarySite(gen);
  ok(`${seed}: a library stands under the start`, at && at.x === gen.biomes.centreX && at.z === gen.biomes.centreZ);
  const world = new World({ height: WORLD_HEIGHT, gen });
  const get = (x, y, z) => world.getBlock(at.x + x, at.y + y, at.z + z);

  // Walking: feet and head clear, something to stand on, up one or down one, up only by a stair or a jump.
  const soft = (id) => id === 0 || ['rug', 'chain', 'vines'].includes(shapeOf(id));
  const stands = (x, y, z) => soft(get(x, y, z)) && soft(get(x, y + 1, z)) && (() => { const u = get(x, y - 1, z); return u !== 0 && !isFluid(u); })();
  const reach = (from, block = () => false) => {
    const seen = new Set([from.join()]), queue = [from];
    while (queue.length) {
      const [x, y, z] = queue.pop();
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
        const n = [x + dx, y + dy, z + dz], key = n.join();
        if (seen.has(key) || block(...n) || Math.abs(n[0]) > 40 || Math.abs(n[2]) > 40 || !stands(...n)) continue;
        if (dy === 1 && !soft(get(x, y + 2, z))) continue;
        seen.add(key); queue.push(n);
      }
    }
    return seen;
  };
  const inside = reach([0, 0, 27]);
  ok(`${seed}: from the paving you walk into the ballroom`, inside.has('0,2,11'));
  ok(`${seed}: through the hallway`, inside.has('0,2,-2'));
  ok(`${seed}: to the tablet`, inside.has('0,3,-15') || inside.has('0,2,-14'));
  ok(`${seed}: up to both balconies`, inside.has('12,8,11') && inside.has('-12,8,6'), [...inside].filter((k) => k.split(',')[1] === '8').length);
  ok(`${seed}: and to the library's upper floor`, inside.has('0,9,-22') && inside.has('9,9,-15'));
  ok(`${seed}: the room of chests is shut`, !inside.has('15,2,-15'));
  ok(`${seed}: its chests are there, each with its own kind`, ['library_seeds', 'library_garden', 'library_armour', 'library_road'].every((kind) => {
    for (let x = 12; x < 20; x++) for (let z = -20; z < -10; z++) if (isChest(get(x, 2, z)) && libraryChest(gen, at.x + x, at.y + 2, at.z + z) === kind) return true;
    return false;
  }));

  // The red book.
  let lever = null, books = 0;
  for (let x = -13; x <= 13; x++) for (let z = -26; z <= -6; z++) for (let y = 0; y <= 14; y++) {
    const id = get(x, y, z);
    if (id === SECRET_LEVER) lever = { x: at.x + x, y: at.y + y, z: at.z + z };
    if (id === BOOKCASE) books++;
  }
  ok(`${seed}: hundreds of books`, books > 250, books);
  ok(`${seed}: one of them is the lever, at eye height`, lever && lever.y === at.y + 3);
  const movers = new Movers(), found = moversNear(world, lever);
  ok(`${seed}: it works one Mover`, found.length === 1);
  const move = movers.plan(world, found[0]);
  ok(`${seed}: which can sink the shelves`, !move.why && move.changes?.length > 0, move.why);
  movers.commit(world, move);
  ok(`${seed}: and then you walk in to the chests`, reach([0, 0, 27]).has('15,2,-14'));

  // The stair.
  const high = at.roof - at.y;
  const stair = reach([0, 0, 27]);
  ok(`${seed}: the stair can be started`, [...stair].some((k) => { const [x, y, z] = k.split(',').map(Number); return Math.abs(x + 11) <= 1 && Math.abs(z - 29) <= 1 && y >= 6; }));
  ok(`${seed}: and is broken before the top`, ![...stair].some((k) => { const [, y, z] = k.split(',').map(Number); return z > 20 && y >= high; }));
  ok(`${seed}: the room it comes from is in the rock, 24 or more under the grass`, soft(get(-9, high + 3, 29)) && gen.heightAt(at.x - 11, at.z + 29) - (at.roof + 7) >= 20, gen.heightAt(at.x - 11, at.z + 29) - at.roof);

  // Nothing of it stands in the air: the ground under the walls goes down to the rock, or stands on the roof of the
  // drowned cellar's dry room (FISH-3), 11 by 11 under the middle.
  let hollow = 0;
  for (let x = -15; x <= 15; x++) for (const z of [3, 19]) {
    const y = Math.abs(x) <= 5 && z <= 5 ? 0 : -1;
    if (get(x, y, z) === 0 || isFluid(get(x, y, z))) hollow++;
  }
  ok(`${seed}: it stands on firm ground`, hollow === 0, hollow);

  // The tablets.
  const tablets = tabletsIn(gen);
  ok(`${seed}: twelve tablets, the traveller's first`, tablets.length === 12 && tablets[0].id === 'traveller' && new Set(tablets.map((t) => t.id)).size === 12);
  for (const t of tablets) {
    ok(`${seed}: ${t.id} stands where it is said to`, isTablet(world.getBlock(t.x, t.y, t.z)) && tabletAt(gen, t.x, t.y, t.z)?.id === t.id, world.getBlock(t.x, t.y, t.z));
    ok(`${seed}: ${t.id} has open air over it`, world.getBlock(t.x, t.y + 1, t.z) === 0 && (t.floor == null && t.id !== 'traveller' || world.getBlock(t.x, t.y + 4, t.z) === 0));
  }
  const lt = libraryTablet(gen);
  ok(`${seed}: the traveller's is the library's`, lt.x === tablets[0].x && lt.y === tablets[0].y && lt.z === tablets[0].z);

  // A mine that would run into it is turned away.
  const box = (x, z) => ({ minX: at.x + x, maxX: at.x + x + 6, minY: 12, maxY: 18, minZ: at.z + z, maxZ: at.z + z + 6 });
  ok(`${seed}: no mine goes through it`, overLibrary(gen, box(0, 0), 6) && overLibrary(gen, box(LIBRARY_BOX.maxX + 3, 0), 6));
  ok(`${seed}: one 40 blocks off is fine, and so is a house on the grass`, !overLibrary(gen, box(40, 0), 6) && !overLibrary(gen, { ...box(0, 0), minY: 100, maxY: 110 }));
}

ok('an older world has none', !librarySite(new ChunkGen({ seed: 5, homeX: 0, homeZ: 0, depths: 1 })) && !tabletsIn(new ChunkGen({ seed: 5, homeX: 0, homeZ: 0 })).length);
{
  let bad = [];
  for (const high of [36, 45, 55]) for (const id of design(high, 3).values()) if (id && !BLOCKS_BY_ID.has(id)) bad.push(id);
  ok('every block in it is a real one', !bad.length, bad.slice(0, 3));
}
for (const kind of ['library_seeds', 'library_garden', 'library_armour', 'library_road']) {
  const a = lootFor(kind, 1, 2, 3, 4), b = lootFor(kind, 9, 8, 7, 6);
  ok(`${kind} is not a matter of luck, and all of it is real`, JSON.stringify(Object.values(a)) === JSON.stringify(Object.values(b)) && Object.keys(a).every((id) => ITEMS_BY_ID.has(id)) && LOOT[kind].name);
}
ok('Old Seeds, a hoe and a full set of basic armour are in them', 'old_seeds' in lootFor('library_seeds', 0, 0, 0) && 'hoe' in lootFor('library_garden', 0, 0, 0) && Object.keys(lootFor('library_armour', 0, 0, 0)).length === 4);
ok('the traveller speaks of the past, the future and the way there', /ferns/.test(TABLETS[0].text) && /city/.test(TABLETS[0].text) && /Past/.test(TABLETS[0].note) && /Future/.test(TABLETS[0].note));
ok('tablets have no dashes and one voice', TABLETS.every((t) => !/[—–]/.test(t.text + t.note + t.title) && t.text.length < 480));

console.log(`${p} passed, ${f} failed`);
process.exit(f ? 1 : 0);
