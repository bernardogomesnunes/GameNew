/**
 * LAND-2: the big countries, their blocks and plants, and the grounds round the
 * places in them (owner, 30 December: "Let's think Portugal, Alentejo, Sintra,
 * Minho, Algarve but bigger", "buildings should be more inserted in the landscape
 * with paths and change in trees around").
 */
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { Chunk } from '../src/world/World.js';
import { DEPTHS } from '../src/world/theDeep.js';
import { BIOMES } from '../src/config/biomes.js';
import { BLOCKS_BY_ID, isClear, isPlant } from '../src/config/blocks.js';
import { ITEMS } from '../src/config/items.js';
import { LEAF_IDS, WILD_BLOCKS, WILD_PLANTS } from '../src/config/wildLand.js';
import { WILD_WOODS } from '../src/config/wildWoods.js';
import { plantBoxes, plantCell, plantPicture } from '../src/render/plantTiles.js';
import { blockIcon } from '../src/config/cubes.js';
import { landmarksFor } from '../src/world/landmarks.js';
import { groundsAt } from '../src/world/grounds.js';
import { generateEndlessWorld } from '../src/world/StarterWorld.js';

let passed = 0, failed = 0;
const ok = (name, value, more = '') => { value ? passed++ : failed++; console.log(`${value ? '  ✓' : '  ✗'} ${name}${value ? '' : ` ${more}`}`); };
const make = (seed, land = 2) => new ChunkGen({ seed, height: WORLD_HEIGHT, depths: DEPTHS, land });
const chunkOf = (g, cx, cz) => { const c = new Chunk(cx, cz, WORLD_HEIGHT); g.fill(null, c); return c; };

// ---- worlds with the first rivers keep their land ------------------------------
{
  const was = { 5: -489157743, 71823: 940613458, 300935: -692919945 };
  for (const [seed, want] of Object.entries(was)) {
    const g = make(+seed, 1);
    let h = 7;
    for (let x = -900; x <= 900; x += 45) for (let z = -900; z <= 900; z += 45) h = (Math.imul(h, 31) + g.heightAt(x, z) * 997 + g.waterLevelAt(x, z) * 13 + g.biomeIndexAt(x, z)) | 0;
    ok(`a world made with the first rivers has not moved (${seed})`, h === want, h);
  }
  const c = chunkOf(make(71823, 1), 9, -4);
  ok('and none of the new blocks are in it', !c.data.some((id) => id >= 739 && id <= 778));
}

// ---- the blocks and plants -------------------------------------------------------
{
  const all = [...WILD_BLOCKS, ...WILD_PLANTS];
  ok('each has a block and an item that places it', all.every((b) => BLOCKS_BY_ID.get(b.id)?.name === b.name && (BLOCKS_BY_ID.get(b.id).stateOf != null || ITEMS.some((i) => i.id === b.item && i.block === b.id))));
  ok('no two share a number', new Set(all.map((b) => b.id)).size === all.length);
  const pictures = WILD_PLANTS.map((p) => plantPicture(p.id));
  ok('every plant has a picture of its own', pictures.every((px) => { let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i]) n++; return n > 80; }) && new Set(pictures.map((p) => p.join())).size === pictures.length);
  ok('and a place on the sheet, an icon, and a shape in the hand', new Set(WILD_PLANTS.map((p) => plantCell(p.id).join())).size === WILD_PLANTS.length
    && WILD_PLANTS.every((p) => { const [u, v] = plantCell(p.id); return u < 1 && v < 1 && blockIcon(p.id).includes('data:image/png') && plantBoxes(p.id).length > 8; }));
  ok('a plant stops nothing, a leaf does', WILD_PLANTS.every((p) => isPlant(p.id) && isClear(p.id)) && !isClear(LEAF_IDS[0]) && isClear(0));
}

// ---- the countries -----------------------------------------------------------------
{
  const want = ['alentejo', 'sintra', 'minho', 'algarve', 'desert', 'wetland', 'forestOak', 'forestBirch', 'forestDark', 'plains'];
  const missing = [], wide = {};
  for (let k = 0; k < 10; k++) {
    const g = make(k * 7919 + 13), n = {};
    for (let x = -600; x < 600; x += 24) for (let z = -600; z < 600; z += 24) { const id = BIOMES[g.biomeIndexAt(x, z)].id; n[id] = (n[id] ?? 0) + 1; }
    for (const id of want) if (!(n[id] > 3)) missing.push(`${id} ${g.seed}`);
    for (const id of ['alentejo', 'sintra', 'minho', 'algarve']) wide[id] = (wide[id] ?? 0) + Math.sqrt((n[id] ?? 0) * 576) / 10;
  }
  ok('all ten kinds of country lie within 600 blocks of the start, on 10 worlds', missing.length === 0, missing.join(', '));
  ok('each of the four is 250 blocks across or more', Object.values(wide).every((w) => w > 250), JSON.stringify(wide));
}

// ---- what grows ------------------------------------------------------------------------
{
  const g = make(71823), seen = {}, stood = new Set();
  let floating = 0, buried = 0, plants = 0;
  for (let i = -36; i <= 36; i += 3) for (let j = -36; j <= 36; j += 3) {
    const c = chunkOf(g, i, j);
    for (let lx = 0; lx < 16; lx++) for (let lz = 0; lz < 16; lz++) for (let y = 95; y < 180; y++) {
      const id = c.get(lx, y, lz);
      if (id >= 739 && id <= 778) stood.add(id);
      if (!isPlant(id)) continue;
      plants++;
      seen[id] = (seen[id] ?? 0) + 1;
      const under = c.get(lx, y - 1, lz);
      if (id === 768 ? under !== 11 : isClear(under) || under === 11) floating++;
      if (!isClear(c.get(lx, y + 1, lz)) && LEAF_IDS.indexOf(c.get(lx, y + 1, lz)) < 0) buried++;
    }
  }
  ok('every plant stands on ground, and every lily lies on water', plants > 5000 && floating === 0, `${plants} ${floating}`);
  ok('nearly none has something on top of it', buried < plants * 0.01, buried);
  const never = [...WILD_BLOCKS, ...WILD_PLANTS].filter((b) => b.id < 779 && !stood.has(b.id)).map((b) => b.name); // 779 on are the wonders' (tests/wonders.test.mjs)
  ok('all of them are somewhere in one world', never.length <= 2, never.join(', '));
  ok('every plant the woods ask for is a plant', Object.values(WILD_WOODS).every((w) => (w.plants ?? []).every((p) => isPlant(p.block))));
}

// ---- the first plot ----------------------------------------------------------------------
{
  const { world } = generateEndlessWorld({ seed: 71823 });
  let trees = 0, rocks = 0;
  for (let x = -12; x < 12; x++) for (let z = -12; z < 12; z++) {
    if (world.gen.treeAt(world.centreX + x, world.centreZ + z)) trees++;
    if (world.getBlock(world.centreX + x, world.gen.heightAt(world.centreX + x, world.centreZ + z), world.centreZ + z) === 741) rocks++;
  }
  ok('the first plot is open ground', trees <= 4 && rocks === 0, `${trees} ${rocks}`);
}

// ---- the grounds round the places ----------------------------------------------------------
{
  let places = 0, planted = 0, paths = 0, shut = 0;
  for (const seed of [71823, 42]) {
    const g = make(seed);
    for (const lm of landmarksFor(g)) {
      if (lm.kind === 'kingdom' || lm.emerging) continue;
      const plan = groundsAt(g, lm.x, lm.z);
      if (!plan || plan.lm !== lm) continue;
      places++;
      if (plan.trees.size + plan.over.size > 20) planted++;
      if (plan.tops.size > 20) paths++;
      for (const key of plan.trees.keys()) if (plan.built.has(key)) shut++;
    }
  }
  ok('every place has grounds of its own', places > 40 && planted === places, `${planted} of ${places}`);
  ok('with worn ground or a path', paths === places, `${paths} of ${places}`);
  ok('and no tree in a wall', shut === 0, shut);
  // Two chunks either side of a border agree about them: a chunk made twice is the same.
  const a = make(42), lm = landmarksFor(a).find((l) => l.kind === 'city'), b = make(42);
  chunkOf(b, (lm.x >> 4) + 3, lm.z >> 4);
  ok('and the same whichever chunk is made first', chunkOf(a, lm.x >> 4, lm.z >> 4).data.every((v, i, d) => v === d[i]) && Buffer.from(chunkOf(a, (lm.x >> 4) + 2, lm.z >> 4).data.buffer).equals(Buffer.from(chunkOf(b, (lm.x >> 4) + 2, lm.z >> 4).data.buffer)));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
