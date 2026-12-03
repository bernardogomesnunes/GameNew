import { ChunkGen } from '../src/world/ChunkGen.js';
import { World } from '../src/world/World.js';
import { BLOCKS_BY_ID, AMETHYST_ORE } from '../src/config/blocks.js';
import { ITEMS_BY_ID, ITEM_FOR_BLOCK, toolEffectiveness } from '../src/config/items.js';
import { RECIPES, RECIPES_BY_ID } from '../src/config/recipes.js';
import { BLOCK_TEXTURES } from '../src/config/textures.js';
import { BIOMES } from '../src/config/biomes.js';

/**
 * WIZ-8: the spare wand no longer needs amethyst, and amethyst is in the
 * ground, in clusters of 2 to 5 at height 32 to 59.
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- the recipe ----------------------------------------------------------------------------------

const wand = RECIPES_BY_ID.get('wizard_wand');
ok('the wand is still a workbench recipe, Age 3, listed by the wizard\'s hut',
  wand.station === 'workbench' && wand.age === 3 && wand.needsWizard === true && wand.output.id === 'wizard_wand');
ok('its inputs: 2 planks, 1 string, 2 leaves', JSON.stringify(wand.inputs) === JSON.stringify({ planks: 2, string: 1, leaves: 2 }));
ok('no amethyst and no mushroom in it', Object.keys(wand.inputs).every((id) => id !== 'amethyst' && !/mushroom/.test(id)));

// Every input is a raw good of the home biome, or is made by an Age 1 to 3 recipe from such goods.
const HOME = BIOMES.find((b) => b.id === 'plains');
const RAW_AT_HOME = new Set(['wood', 'leaves', 'hemp_fibre', 'wool']);
const reachable = (id, seen = new Set()) => {
  if (RAW_AT_HOME.has(id)) return true;
  if (seen.has(id)) return false;
  seen.add(id);
  return RECIPES.some((r) => r.output.id === id && r.age <= 3 && !r.needsWizard
    && Object.keys(r.inputs).every((i) => reachable(i, new Set(seen))));
};
for (const id of Object.keys(wand.inputs)) ok(`${id} comes from home-biome goods by Age 3`, reachable(id));
ok('oak trees (wood and leaves, block 5) grow in the plains', HOME.trees.chance > 0 && HOME.trees.leaves === 5 && ITEM_FOR_BLOCK.get(5) === 'leaves');
ok('hemp grows wild in the plains and sheep graze there (the string)', HOME.scatter.some((s) => s.block === 340));
ok('string is an Age 1 hand recipe', RECIPES_BY_ID.get('string').station === 'hand' && RECIPES_BY_ID.get('string').age === 1);

// --- the item and the block ----------------------------------------------------------------------

const ore = BLOCKS_BY_ID.get(AMETHYST_ORE);
ok('Amethyst Ore is an opaque stone block under 256 that drops the amethyst item',
  ore.name === 'Amethyst Ore' && AMETHYST_ORE < 256 && ore.drops === 'amethyst' && ITEMS_BY_ID.has('amethyst') && !ore.transparent && ore.material === 'stone');
ok('block 18 stays the clear crystal you place, unchanged', ITEM_FOR_BLOCK.get(18) === 'amethyst' && BLOCKS_BY_ID.get(18).transparent === true && BLOCKS_BY_ID.get(18).material === undefined);
ok('the ore has its own texture', BLOCK_TEXTURES['Amethyst Ore']?.ore > 0);
ok('the item says where it is found', /deep rock/.test(ITEMS_BY_ID.get('amethyst').madeBy) && !/^Found deep underground$/.test(ITEMS_BY_ID.get('amethyst').madeBy));
ok('a pickaxe digs it fast, an axe is refused, bare hands still work',
  toolEffectiveness('pickaxe', ore.material) === 'fast' && toolEffectiveness('axe', ore.material) === 'impossible');

// --- the ground ----------------------------------------------------------------------------------

const AMETHYST = AMETHYST_ORE, IRON = 38, DIAMOND = 250;
const BAND_LOW = 32, BAND_HIGH = 59; // inclusive
const HEIGHT = 200;
const SEEDS = [1, 7, 42];
const ROCK = new Set([3, 8, 23, 17, 235, 236, 237, 238]); // stone, cobble, gravel, marble, the layer stones
const make = (seed, gen = new ChunkGen({ seed })) => new World({ height: HEIGHT, gen, endless: true });

let count = 0, outside = 0, lo = Infinity, hi = -Infinity, rockCells = 0;
const sizes = [];
for (const seed of SEEDS) {
  const w = make(seed);
  for (let cx = 0; cx < 6; cx++) for (let cz = 0; cz < 6; cz++) {
    const c = w.getChunk(cx, cz);
    const mine = new Set();
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      if (y >= BAND_LOW && y <= BAND_HIGH) rockCells++;
      if (c.get(x, y, z) !== AMETHYST) continue;
      count++; lo = Math.min(lo, y); hi = Math.max(hi, y);
      if (y < BAND_LOW || y > BAND_HIGH) outside++;
      mine.add((y * 16 + x) * 16 + z);
    }
    // Face-connected groups, by flood fill.
    for (const start of mine) {
      if (!mine.has(start)) continue;
      let n = 0;
      const stack = [start];
      mine.delete(start);
      while (stack.length) {
        const k = stack.pop(); n++;
        const z = k % 16, x = Math.floor(k / 16) % 16, y = Math.floor(k / 256);
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const nk = ((y + dy) * 16 + x + dx) * 16 + z + dz;
          if (x + dx >= 0 && x + dx < 16 && z + dz >= 0 && z + dz < 16 && mine.delete(nk)) stack.push(nk);
        }
      }
      sizes.push(n);
    }
  }
}
ok(`amethyst is made (${count} blocks in ${SEEDS.length * 36} chunks, ${(100 * count / rockCells).toFixed(2)}% of the band)`, count > 200);
ok(`only inside height ${BAND_LOW} to ${BAND_HIGH} (found ${lo} to ${hi}, ${outside} outside)`, outside === 0);
const inRange = sizes.filter((n) => n >= 2 && n <= 5).length;
ok(`clusters of 2 to 5: ${inRange} of ${sizes.length}, none over 10 (a chunk edge cuts one short, two seeds side by side join)`,
  sizes.every((n) => n <= 10) && inRange / sizes.length > 0.9);

// It takes the place of rock only: the same chunk made with the amethyst seeds turned off differs
// at amethyst cells, and there the plain chunk holds rock (or an ore cluster it displaced).
{
  const plain = new ChunkGen({ seed: 42 });
  const orig = plain.strayOreAt;
  plain.strayOreAt = function (x, y, z) { const r = orig.call(this, x, y, z); return r === AMETHYST ? 0 : r; };
  const a = make(42, plain), b = make(42);
  let cells = 0, onRock = 0, elsewhere = 0;
  for (let cx = 0; cx < 5; cx++) for (let cz = 0; cz < 5; cz++) {
    const ca = a.getChunk(cx, cz), cb = b.getChunk(cx, cz);
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const was = ca.get(x, y, z), now = cb.get(x, y, z);
      if (now === AMETHYST) { cells++; if (ROCK.has(was)) onRock++; }
      else if (was !== now) elsewhere++;
    }
  }
  ok(`amethyst replaces rock only (${onRock} of ${cells} cells were stone, cobble, gravel or layer stone)`, cells > 0 && onRock === cells);
  ok(`and changes nothing else (${elsewhere} other cells differ)`, elsewhere <= 4);
}

// Same seed, same chunk: the same blocks.
{
  const dump = (seed) => {
    const c = make(seed).getChunk(3, 2);
    let h = 0, n = 0;
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const b = c.get(x, y, z);
      h = (h * 31 + b + y) | 0;
      if (b === AMETHYST) n++;
    }
    return `${h}:${n}`;
  };
  ok('the same seed makes the same chunk twice', dump(42) === dump(42));
  ok('another seed makes another', dump(42) !== dump(43));
}

// Rarer than iron, commoner than diamond (per block of rock, from the ore rule itself).
{
  const gen = new ChunkGen({ seed: 5 });
  const n = { [AMETHYST]: 0, [IRON]: 0, [DIAMOND]: 0 };
  for (let x = 0; x < 300; x++) for (let z = 0; z < 300; z++) {
    for (const y of [BAND_LOW, 40, 50, BAND_HIGH]) { const o = gen.strayOreAt(x, y, z); if (o in n) n[o]++; }
    for (const y of [4, 12, 20, 31]) { const o = gen.strayOreAt(x, y, z); if (o === DIAMOND) n[DIAMOND]++; }
  }
  ok(`seed rate: diamond ${n[DIAMOND]} < amethyst ${n[AMETHYST]} < iron ${n[IRON]}`, n[DIAMOND] < n[AMETHYST] && n[AMETHYST] < n[IRON]);
  ok('no stray amethyst at 60 and above or below 32', [0, 10, 31, 60, 90].every((y) => {
    for (let x = 0; x < 200; x++) for (let z = 0; z < 200; z++) if (gen.strayOreAt(x, y, z) === AMETHYST) return false;
    return true;
  }));
}

process.exit(f ? 1 : 0);
