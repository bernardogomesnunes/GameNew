import { Breath, BREATH } from '../src/duilt/Breath.js';
import { SeaFinds, findsIn, CLAM_DAYS, CLAM_DEEP } from '../src/duilt/SeaFinds.js';
import { lootFor, LOOT } from '../src/duilt/Loot.js';
import { drownedSite, drownedDesign, drownedChest, drownedFinds, DROWNED_DEPTHS } from '../src/world/drowned.js';
import { ChunkGen } from '../src/world/ChunkGen.js';
import { Chunk } from '../src/world/World.js';
import { DEPTHS } from '../src/world/theDeep.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';

/**
 * FISH-3. Owner: "can I use fish glue and other fish relating things to create
 * some orb that allows me to dive without respiration issues".
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- breath ---------------------------------------------------------------------------------------
{
  const b = new Breath();
  let lost = 0, first = null, dead = null;
  ok('nothing shows until you are under', b.bubbles(false) === null && b.bubbles(true) === 10);
  for (let t = 0; t < 90 && dead == null; t += 1 / 60) { const n = b.tick(1 / 60, true); if (n && first == null) first = t; lost += n; if (lost >= 20) dead = t; }
  ok(`breath lasts ${BREATH} seconds, then hearts go slowly (first at ${first.toFixed(1)} s, all ten by ${dead.toFixed(0)} s)`, BREATH === 30 && first > 30 && first < 32 && dead > 55 && dead < 65);
  ok('it comes back in about 4 seconds of air', (() => { let t = 0; while (b.left < BREATH) { b.tick(1 / 60, false); t += 1 / 60; } return t > 3 && t < 5; })());
  let hurt = 0;
  for (let t = 0; t < 300; t += 0.1) hurt += b.tick(0.1, true, true);
  ok('with the orb five minutes cost nothing', hurt === 0 && b.left === BREATH);
}

// --- the orb --------------------------------------------------------------------------------------
{
  const r = RECIPES.find((x) => x.id === 'deepwater_orb');
  ok('the orb is made of fish glue, scales, pearls, glass and amethyst, in the Cauldron', r?.station === 'cauldron' && ['fish_glue', 'fish_scale', 'pearl', 'glass', 'amethyst'].every((i) => r.inputs[i] > 0));
  ok('Tide Boots are found, never made', ITEMS_BY_ID.get('armour_tide_feet')?.wears === 'feet' && !RECIPES.some((x) => x.id === 'armour_tide_feet') && LOOT.drowned_tide.items.some(([i]) => i === 'armour_tide_feet'));
  ok('no sunken chest gives more than 15 of one thing but coins', ['sunken', 'drowned_tide', 'drowned_gold'].every((k) => LOOT[k].items.every(([i, , , hi]) => i === 'coin' || hi <= 15)));
}

// --- the cellar -----------------------------------------------------------------------------------
const generator = (seed, depths = DEPTHS) => new ChunkGen({ seed, height: 200, depths, land: 4, homeX: 0, homeZ: 0 });
const reader = (gen) => {
  const chunks = new Map();
  const chunk = (cx, cz) => { const k = `${cx},${cz}`; if (!chunks.has(k)) { const c = new Chunk(cx, cz, 200); gen.fill(null, c); chunks.set(k, c); } return chunks.get(k); };
  return { chunk, get: (x, y, z) => chunk(x >> 4, z >> 4).get(x & 15, y, z & 15) };
};
{
  const sites = Array.from({ length: 24 }, (_, i) => drownedSite(generator(i * 977 + 3)));
  ok('every world has the cellar', DEPTHS >= DROWNED_DEPTHS && sites.every((s) => s && s.door >= 28 && s.door < 46));
  ok('a world from before it does not, unless it is opened', drownedSite(generator(3, DROWNED_DEPTHS - 1)) === null);
  ok('the way in never comes up through the library\'s paving', sites.every((s) => s.side !== 1 || s.door > 33));
  const swims = [];
  for (const seed of [71823, 5]) {
    const gen = generator(seed), s = drownedSite(gen), { get } = reader(gen), [a, b] = [[1, 0], [0, 1], [-1, 0], [0, -1]][s.side];
    // From the lake's surface over the door, through water alone, to the brim of the hole.
    let edge = [[s.x + a * (s.door + 1), s.y - 1, s.z + b * (s.door + 1)]], n = 0, hit = 0;
    const seen = new Set([edge[0].join()]);
    while (edge.length && !hit) {
      const next = [];
      for (const [x, y, z] of edge) {
        if (x === s.x && z === s.z && y === s.y - 5) { hit = n; break; }
        for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const c = [x + i, y + j, z + k];
          // Not through the lake to some other hole: only the last step may rise over the passages.
          if (seen.has(c.join()) || get(...c) !== 11) continue;
          seen.add(c.join()); next.push(c);
        }
      }
      edge = next; n++;
    }
    swims.push(hit);
    ok(`  the dry room is dry, with two chests (${seed})`, get(s.x + 4, s.y - 3, s.z + 3) === 0 && ['drowned_tide', 'drowned_gold'].every((kind) => {
      for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) if (drownedChest(gen, s.x + x, s.y - 4, s.z + z) === kind) { const id = get(s.x + x, s.y - 4, s.z + z); return id >= 148 && id < 152; }
      return false;
    }));
    ok('  and its three side rooms have something at the back', drownedFinds(gen).length === 3 && drownedFinds(gen).every((d) => get(d.x, d.y, d.z) === 11 && get(d.x, d.y - 1, d.z) > 0));
  }
  ok(`the swim in is about as long as your breath (${swims.join(', ')} blocks at 3 a second)`, swims.every((n) => n > 75 && n < 110));
  const cells = drownedDesign({ side: 0, door: 30 }, 1);
  ok('only whole blocks and water in the flooded part', [...cells].every(([k, id]) => { const y = +k.split(',')[1]; return y > -6 || y < -9 || ![190, 181, 167, 148, 149, 150, 151, 35].includes(id); }));
}

// --- clams and chests -----------------------------------------------------------------------------
{
  const gen = generator(1782), { chunk } = reader(gen);
  const world = { height: 200, gen, getChunk: (cx, cz) => chunk(cx, cz) };
  const all = [];
  for (let x = -5; x < 5; x++) for (let z = -5; z < 5; z++) all.push(...findsIn(world, x, z));
  const share = all.filter((x) => x.kind === 'pearl').length / all.filter((x) => x.kind !== 'chest').length;
  ok(`clams lie on the bed of water ${CLAM_DEEP} deep or more (${all.length} in 160 blocks, ${Math.round(share * 100)}% with a pearl)`, all.length > 15 && share > 0.2 && share < 0.55
    && all.every((x) => { const c = chunk(Math.floor(x.x) >> 4, Math.floor(x.z) >> 4), i = Math.floor(x.x) & 15, k = Math.floor(x.z) & 15; return c.get(i, x.y, k) === 11 && c.get(i, x.y + 2, k) === 11 && c.get(i, x.y - 1, k) > 0; }));
  ok('the same place has the same thing', JSON.stringify(findsIn(world, 0, 0)) === JSON.stringify(findsIn(world, 0, 0)));
  const sea = new SeaFinds(), clam = all.find((x) => x.kind === 'pearl'), chest = { ...clam, key: 'c', kind: 'chest' };
  sea.take(clam, 5); sea.take(chest, 5);
  ok(`a clam is back after ${CLAM_DAYS} days, a chest never`, !sea.shut(clam, 6) && sea.shut(clam, 5 + CLAM_DAYS) && !sea.shut(chest, 500));
  const back = new SeaFinds(); back.loadJSON(JSON.parse(JSON.stringify(sea.toJSON())), 6);
  ok('and that is saved', !back.shut(clam, 6) && !back.shut(chest, 6));
  back.loadJSON(undefined); ok('a world from before opens with everything shut', back.open.size === 0);
  const eye = { x: clam.x, y: clam.y + 2, z: clam.z + 1.5 }, dir = { x: 0, y: -0.75, z: -0.66 };
  ok('you open the one you point at, from near', SeaFinds.aimed([clam], eye, dir) === clam && SeaFinds.aimed([clam], eye, { x: 0, y: 0, z: 1 }) === null && SeaFinds.aimed([clam], { ...eye, y: eye.y + 9 }, { x: 0, y: -1, z: 0 }) === null);
  ok('a sunken chest always has coins in it', Array.from({ length: 40 }, (_, i) => lootFor('sunken', i * 7, 90, i * 3, 1)).every((l) => l.coin >= 15));
}

process.exit(f ? 1 : 0);
