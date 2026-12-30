/**
 * The kinds of country a world is made of.
 *
 * Every world was one green landscape at one height with trees sprinkled at a
 * flat 1.2% — which meant every direction looked the same, and walking
 * anywhere told you nothing. Biomes are the fix: the land is still one
 * continuous surface, but what it is made of and how hard it rolls comes from
 * where you are standing.
 *
 * Which biome a spot gets is decided by two slow noise fields — how warm it is
 * and how wet — so the same kinds of country turn up together the way they do
 * on a map, rather than being scattered at random. Each biome claims a patch of
 * that climate square, and the nearest claim wins.
 *
 * Requested directly, and rebuilt from scratch to it: bigger biomes (region
 * *size* comes from biomeMap.js's shared climate frequency — turned down
 * there for everyone except the two mountain biomes, which keep the separate,
 * already-tuned-rare `range` gate they had), a named, exact list of country
 * — Plains, Desert, Ocean, three kinds of Forest, and two tiers of mountain —
 * and real depth: the world is three times as tall as it was so there is
 * room for a genuinely deep ocean, a 100-block layer of diggable rock for
 * caves, and a second mountain tier that actually towers.
 *
 * How to read one:
 *
 *   niche     where it sits in climate: temp and wet, each 0..1
 *   base      the height it sits at before the hills are added
 *   amplitude how hard the land rolls; 0 is a plain
 *   rough     detail on top of the roll, for scree and dunes
 *   flat      how much more (or less) than usual this biome favours a local
 *             flat patch — see ChunkGen.flatFactor. 1 is ordinary.
 *   surface   the block on top, then what is under it
 *   trees     how often a column gets one, and what it looks like — `giants`
 *             is the share of them that are giants (1 in 50 if not given)
 *   rare      a gate that only lets this biome in where a patchy noise of its
 *             own is high — see biomeMap.js's rareFactor
 *   treeMaxHeight  if set, a tree only takes root below this ground height —
 *             the "only near the foot of the mountain" rule for both tiers.
 *   scatter   the odd boulder or patch, as { block, chance }
 *   patches   PLAY-26: clusters of one kind of plant, as { blocks: [ids], chance,
 *             radius: [lo, hi], density, on }. `chance` is per column for a
 *             patch centre; every column within `radius` of it, whose top is
 *             `on`, gets one of `blocks` with probability `density`.
 *   plants    LAND-2: wild plants (config/wildLand.js), as { block, on: [tops],
 *             base, patch, dense }: `base` of the columns anywhere, rising to `dense`
 *             where that plant's own slow noise is over `patch`.
 *   fallenLogs  PLAY-26: logs lying on the ground, as { chance, length: [lo, hi],
 *             wood, mushrooms: [ids], mushroomChance }. `chance` is per column
 *             for one end of a log; `wood` is the upright wood id.
 *
 * Adding one is an entry here. Nothing else needs to know it exists.
 */

import { alikeBiomes } from './alike.js';
import {
  GOLDEN_TURF, RED_EARTH, GRANITE, MOSSY_GRANITE, OCHRE, CORK_TRUNK, CORK_LEAVES, OLIVE_LEAVES, PINE_LOG, PINE_NEEDLES,
  FERN, TALL_GRASS, GOLDEN_GRASS, POPPIES, LAVENDER, DAISIES, BROOM, HYDRANGEA, AGAVE, ROCKROSE,
} from './wildLand.js';

const GRASS = 1, DIRT = 2, STONE = 3, WOOD = 4, LEAVES = 5, SAND = 6, COBBLE = 8, SANDSTONE = 333;
/** Ripe hemp — config/crops.js, block base + RIPE. */
const WILD_HEMP = 340;
// No saplings in the wild: a sapling is only ever one somebody planted
// (playtest, P8 — see duilt/Saplings.js).
const MOSS = 22, GRAVEL = 23, CLAY = 24, SILT = 25;
// PLAY-14..21: wild mushrooms (docs/design/play-14-21.md).
const MUSH_RED = 565, MUSH_LILAC = 566, MUSH_PALE = 567;
const WHITE_WOOD = 41, WHITE_LEAVES = 42, DARK_WOOD = 43, DARK_LEAVES = 44, DARK_MOSS = 46;
const FOREST_FLOOR = 147;
const IRON_ORE = 38, COPPER_ORE = 39, GOLD_ORE = 40, COAL_ORE = 379, RUBY_ORE = 251;

const wild = { rock: STONE, deepSoil: true };

export const BIOMES = alikeBiomes([
  {
    id: 'plains',
    name: 'Plains',
    niche: { temp: 0.55, wet: 0.42 },
    // Almost no roll of its own — what makes Plains read as open country is
    // the huge flat patches (see `flat`, and ChunkGen.flatFactor for how it
    // spends this), not a low amplitude alone.
    base: 104, amplitude: 1.8, rough: 0.5,
    flat: 1.9,
    surface: { top: GRASS, under: DIRT, depth: 3, rock: STONE },
    // Open ground you can actually build on: the starting plot lands here.
    // Fewer trees than before — requested directly, "green with fewer trees
    // just some."
    trees: { chance: 0.003, trunk: [4, 6], canopy: 2, wood: WOOD, leaves: LEAVES },
    // Wild hemp, ripe, here and there on the open grass (`on`: only on turf).
    scatter: [{ block: WILD_HEMP, chance: 0.004, on: GRASS }],
  },
  {
    // The everyday wood: same wood/leaves it always had, the middle of the
    // three forests' climate range.
    id: 'forestOak',
    name: 'Oak Forest',
    niche: { temp: 0.5, wet: 0.72 },
    base: 105, amplitude: 5, rough: 3,
    flat: 1.1,
    // Moss rather than grass: a forest you can tell you are in while looking
    // at your feet, not only by counting the trunks.
    surface: { top: MOSS, under: DIRT, depth: 3, rock: STONE },
    trees: { chance: 0.11, trunk: [5, 8], canopy: 2, wood: WOOD, leaves: LEAVES },
    // PLAY-14: red and pale mushrooms on the moss.
    scatter: [{ block: MUSH_RED, chance: 0.002, on: MOSS }, { block: MUSH_PALE, chance: 0.002, on: MOSS }],
    // PLAY-26: mushroom patches and fallen oak logs.
    patches: [{ blocks: [MUSH_RED, MUSH_PALE], chance: 0.0015, radius: [2, 3], density: 0.45, on: MOSS }],
    fallenLogs: { chance: 0.012, length: [3, 6], wood: WOOD, mushrooms: [MUSH_RED, MUSH_PALE], mushroomChance: 0.4 },
  },
  {
    // Cooler and drier than the oak wood, with a pale trunk and canopy —
    // requested directly as one of "two more trees."
    id: 'forestBirch',
    name: 'Birch Forest',
    niche: { temp: 0.38, wet: 0.6 },
    base: 103, amplitude: 4, rough: 2.5,
    flat: 1.2,
    // Grass, like the plains: it was bare dirt, and birch woods are a
    // quarter of the land — reported directly: "Most of the world should be
    // turf with dirt below."
    surface: { top: GRASS, under: DIRT, depth: 3, rock: STONE },
    // On the map, its pale leaves set it apart from the plains' same grass.
    mapTint: WHITE_LEAVES,
    trees: { chance: 0.1, trunk: [4, 7], canopy: 2, wood: WHITE_WOOD, leaves: WHITE_LEAVES },
    scatter: [{ block: WILD_HEMP, chance: 0.002, on: GRASS }, { block: MUSH_PALE, chance: 0.002, on: GRASS }], // PLAY-14: pale mushrooms after the hemp
    // PLAY-26: pale mushroom patches and fallen birch logs.
    patches: [{ blocks: [MUSH_PALE], chance: 0.0015, radius: [2, 3], density: 0.45, on: GRASS }],
    fallenLogs: { chance: 0.012, length: [3, 6], wood: WHITE_WOOD, mushrooms: [MUSH_PALE], mushroomChance: 0.4 },
  },
  {
    // Warmer, wetter, denser: the darkest and thickest of the three.
    id: 'forestDark',
    name: 'Dark Forest',
    niche: { temp: 0.58, wet: 0.85 },
    base: 107, amplitude: 6, rough: 3.5,
    flat: 1.0,
    // Its own deeper, shadier moss — see config/blocks.js's Dark Moss.
    surface: { top: DARK_MOSS, under: DIRT, depth: 3, rock: STONE },
    trees: { chance: 0.13, trunk: [6, 9], canopy: 2, wood: DARK_WOOD, leaves: DARK_LEAVES },
    // PLAY-14: lilac and red mushrooms on the dark moss.
    scatter: [{ block: MUSH_LILAC, chance: 0.003, on: DARK_MOSS }, { block: MUSH_RED, chance: 0.0015, on: DARK_MOSS }],
    // PLAY-26: lilac and red mushroom patches and fallen dark logs.
    patches: [{ blocks: [MUSH_LILAC, MUSH_RED], chance: 0.0015, radius: [2, 3], density: 0.45, on: DARK_MOSS }],
    fallenLogs: { chance: 0.012, length: [3, 6], wood: DARK_WOOD, mushrooms: [MUSH_LILAC, MUSH_RED], mushroomChance: 0.4 },
  },
  {
    // Requested directly: "we can have a biome full of gigantic trees that
    // is rare." It doesn't have a climate of its own to win: where a rare,
    // patchy noise is high (`rare`, see biomeMap.js) it takes over whatever
    // wooded, grassy or wet country is there — never the sea, the desert or
    // the mountains. Most of its trees are giants; the rest are tall.
    // Gently rolling, open under the canopy, on a floor of fallen leaves.
    id: 'giantGrove',
    name: 'Giant Grove',
    // Unused for placement (see above); kept so the biome has a climate
    // like every other, for anything that reads one.
    niche: { temp: 0.52, wet: 0.76 },
    rare: {
      freq: 0.0013, base: 0.82, power: 1.3, boost: 3, salt: 40411,
      in: ['plains', 'forestOak', 'forestBirch', 'forestDark', 'wetland'],
    },
    base: 106, amplitude: 4, rough: 2,
    flat: 1.1,
    surface: { top: FOREST_FLOOR, under: DIRT, depth: 3, rock: STONE },
    trees: { chance: 0.018, trunk: [7, 10], canopy: 3, wood: WOOD, leaves: LEAVES, giants: 0.7 },
  },
  {
    // WORLD-3: broad pans with low, gentle dunes between them.
    id: 'desert',
    name: 'Desert',
    niche: { temp: 0.9, wet: 0.12 },
    base: 104, amplitude: 2, rough: 0.4,
    flat: 2.2,
    // Sandstone under the sand (#33), three down, and breaking through it
    // in outcrops where the ground's bones show.
    surface: { top: SAND, under: SAND, depth: 6, rock: STONE, bed: SANDSTONE, cover: 3, outcrop: SANDSTONE },
    trees: { chance: 0 },
    scatter: [],
  },
  {
    // The smaller bodies of water — praised directly as already looking
    // good, and kept exactly that way rather than folded into the ocean:
    // low and almost flat, so a pond sits in a real dip instead of being a
    // sheet of water floating over dry ground.
    id: 'wetland',
    name: 'Wetland',
    niche: { temp: 0.65, wet: 0.92 },
    base: 98, amplitude: 2, rough: 1,
    flat: 1.3,
    surface: { top: CLAY, under: DIRT, depth: 4, rock: STONE },
    trees: { chance: 0.012, trunk: [3, 4], canopy: 2, wood: WOOD, leaves: LEAVES },
  },
  {
    // Mountains 1: the short range — requested at "20 blocks tall," a range
    // that turns up often enough to sometimes carry a tree, and with a
    // stream running off it (see ChunkGen.streamCut) rather than being bare
    // rock. Its niche sits close to the ocean's own (both high `wet`) so the
    // nearest-claim placement in biomeMap.js tends to put a range near a
    // coastline rather than nowhere near one — see biomeMap's own note on
    // why niche distance, not a rule, is what "near the ocean" means here.
    id: 'mountains1',
    name: 'Mountains',
    niche: { temp: 0.45, wet: 0.82 },
    range: true,
    base: 112, amplitude: 12, rough: 4,
    flat: 0.7,
    // Bare rock above the tree line is what makes a hill read as a hill, so
    // the top block is chosen by height rather than fixed. See `surfaceFor`.
    surface: { top: GRAVEL, under: STONE, depth: 2, rock: COBBLE, bareAbove: 116 },
    trees: { chance: 0.02, trunk: [4, 6], canopy: 1, wood: WOOD, leaves: LEAVES },
    treeMaxHeight: 118,
    scatter: [{ block: STONE, chance: 0.01 }],
    streams: true,
  },
  {
    // Mountains 2: rare, "50 to 70 blocks high," ore-rich, and bare above the
    // foothills — trees only take root in the lower blend zone (see
    // `treeMaxHeight`), not partway up the real mass of it. Nested inside
    // the same `range` gate Mountains 1 shares (`summitOnly` in
    // biomeMap.js), so it stands inside the same ranges. WORLD-1 now widens
    // those ranges too; rare massifs have a broad shoulder and a high core.
    id: 'mountains2',
    name: 'High Peaks',
    niche: { temp: 0.28, wet: 0.28 },
    range: true,
    summitOnly: true,
    base: 138, amplitude: 36, rough: 5,
    flat: 0.5,
    surface: { top: COBBLE, under: STONE, depth: 3, rock: STONE, bareAbove: 148 },
    trees: { chance: 0.008, trunk: [3, 5], canopy: 1, wood: WOOD, leaves: LEAVES },
    treeMaxHeight: 138,
    scatter: [],
    // Each entry rolls independently against the rock layer only (not the
    // soil above it) — see ChunkGen.oreAt. Requested directly as "lots of
    // ores here": roughly double the previous, rare-summit rate.
    ores: [
      { block: IRON_ORE, chance: 0.018, salt: 0x4f11 },
      { block: COPPER_ORE, chance: 0.014, salt: 0x4f22 },
      { block: GOLD_ORE, chance: 0.008, salt: 0x4f33 },
      // What a train burns (Age 5) — commoner than iron, as coal is.
      { block: COAL_ORE, chance: 0.024, salt: 0x4f44 },
      // Rubies (backlog batch 4): rarer than gold.
      { block: RUBY_ORE, chance: 0.004, salt: 0x4f55 },
    ],
  },
  {
    // "Really big, and deep... maybe the deepest point 30 blocks. And it
    // should be surrounded by sand like a beach." The depth is base/
    // amplitude sitting well under the new, much higher SEA_LEVEL — see
    // ChunkGen's own constants. The beach isn't this biome's own doing: any
    // dry column near sea level turns to sand regardless of whose niche it
    // is (ChunkGen.fill's beach band), which is what makes the transition
    // read as a coastline rather than a hard biome edge.
    id: 'ocean',
    name: 'Ocean',
    niche: { temp: 0.5, wet: 1 },
    base: 72, amplitude: 6, rough: 2,
    flat: 0.6,
    surface: { top: SILT, under: SILT, depth: 4, rock: STONE },
    trees: { chance: 0 },
    scatter: [],
  },
  // --- the Past (world/past.js) -------------------------------------------
  //
  // `era: 'past'` biomes grow only in the Past, and nothing else does there
  // (biomeMap.js's weigh). Added at the end, so no biome already saved in a
  // chunk changes its number.
  {
    // Dense and dark, the giants of the old world, on deep moss — where the
    // raptors hunt.
    id: 'pastJungle',
    name: 'Prehistoric Jungle',
    era: 'past',
    niche: { temp: 0.8, wet: 0.85 },
    base: 106, amplitude: 9, rough: 3,
    flat: 0.9,
    surface: { top: 445, under: DIRT, depth: 4, rock: STONE },
    trees: { chance: 0.06, trunk: [8, 12], canopy: 3, wood: DARK_WOOD, leaves: DARK_LEAVES, giants: 0.35, amber: 9 },
    scatter: [{ block: 443, chance: 0.0009 }, { block: 442, chance: 0.0006 }],
  },
  {
    // Open fern country with the odd great tree — where the herds graze.
    id: 'pastFerns',
    name: 'Fern Plains',
    era: 'past',
    niche: { temp: 0.75, wet: 0.45 },
    base: 103, amplitude: 5, rough: 2,
    flat: 1.3,
    surface: { top: 446, under: DIRT, depth: 4, rock: STONE },
    trees: { chance: 0.006, trunk: [7, 10], canopy: 3, wood: WOOD, leaves: LEAVES, giants: 0.5 },
    scatter: [{ block: 444, chance: 0.0008 }, { block: 443, chance: 0.0005 }],
  },
  // --- the Future (world/future.js) ---------------------------------------
  //
  // One city, all of it: flat ground under paving, no trees, nothing wild.
  // What stands on it is laid by world/future.js, not grown.
  {
    id: 'futureCity',
    name: 'Future City',
    era: 'future',
    niche: { temp: 0.5, wet: 0.5 },
    base: 108, amplitude: 0, rough: 0,
    flat: 1,
    surface: { top: 447, under: STONE, depth: 3, rock: STONE },
    trees: { chance: 0 },
    scatter: [],
  },
  // --- the Sky Plains (world/skyPlains.js) ----------------------------------
  //
  // Rocks hanging in the air with the plains on top. No ground is ever this
  // biome (`era: 'sky'`), and a chunk under a rock keeps its own: this is what
  // grows on the rocks, and what the Sky Cow lives in (config/mobs.js).
  {
    id: 'skyPlains',
    name: 'Sky Plains',
    era: 'sky',
    niche: { temp: 0.55, wet: 0.41 },
    base: 160, amplitude: 0, rough: 0,
    flat: 1,
    surface: { top: GRASS, under: DIRT, depth: 3, rock: STONE },
    trees: { chance: 0.003, trunk: [4, 6], canopy: 2, wood: WOOD, leaves: LEAVES },
    scatter: [{ block: WILD_HEMP, chance: 0.012, on: GRASS }],
  },
  // --- the big countries (LAND-2, world/countries.js) -------------------------
  //
  // Owner, 30 December: "Let's think Portugal, Alentejo. Sintra, Minho, Algarve
  // but bigger." `country`: only in land made with the big countries, where
  // world/wildLand.js says what is on top, and its trees are of several
  // `kinds`, each with its `share`. Their height is the landform's.
  {
    // Golden plains with cork oaks and olive trees far apart, red earth under them.
    id: 'alentejo', name: 'Golden Plains', country: true,
    niche: { temp: 0.8, wet: 0.3 }, base: 107, amplitude: 4, rough: 0.5, flat: 1.6,
    surface: { ...wild, top: GOLDEN_TURF, under: RED_EARTH, depth: 5, outcrop: GRANITE },
    trees: { chance: 0.0055, trunk: [4, 5], canopy: 4, wood: CORK_TRUNK, leaves: CORK_LEAVES, giants: 0, kinds: [
      { share: 0.62, form: 'cork', trunk: [4, 6], canopy: 4, wood: CORK_TRUNK, leaves: CORK_LEAVES },
      { share: 0.3, form: 'olive', trunk: [4, 5], canopy: 2, wood: WOOD, leaves: OLIVE_LEAVES },
      { share: 0.08, form: 'pine', trunk: [8, 11], canopy: 4, wood: PINE_LOG, leaves: PINE_NEEDLES },
    ] },
    scatter: [{ block: WILD_HEMP, chance: 0.002, on: GOLDEN_TURF }],
    plants: [
      { block: GOLDEN_GRASS, on: [GOLDEN_TURF], base: 0.05, patch: 0.1, dense: 0.5 },
      { block: POPPIES, on: [GOLDEN_TURF, GRASS], base: 0.004, patch: 0.5, dense: 0.4 },
      { block: LAVENDER, on: [GOLDEN_TURF], base: 0.002, patch: 0.58, dense: 0.55 },
      { block: ROCKROSE, on: [GOLDEN_TURF, RED_EARTH], base: 0.006, patch: 0.45, dense: 0.12 },
      { block: BROOM, on: [GOLDEN_TURF], base: 0.002, patch: 0.5, dense: 0.06 },
    ],
  },
  {
    // Dark wet woods on hills, with granite boulders, ferns and hydrangeas.
    id: 'sintra', name: 'Misty Hills', country: true,
    niche: { temp: 0.45, wet: 0.9 }, base: 116, amplitude: 14, rough: 4, flat: 0.8,
    surface: { ...wild, top: DARK_MOSS, under: DIRT, depth: 3, outcrop: MOSSY_GRANITE },
    mapTint: PINE_NEEDLES,
    trees: { chance: 0.08, trunk: [6, 9], canopy: 2, wood: DARK_WOOD, leaves: DARK_LEAVES, giants: 0.05, kinds: [
      { share: 0.5, trunk: [6, 9], canopy: 2, wood: DARK_WOOD, leaves: DARK_LEAVES },
      { share: 0.34, trunk: [6, 9], canopy: 3, wood: WOOD, leaves: LEAVES },
      { share: 0.16, form: 'pine', trunk: [10, 14], canopy: 4, wood: PINE_LOG, leaves: PINE_NEEDLES },
    ] },
    scatter: [{ block: MUSH_LILAC, chance: 0.003, on: DARK_MOSS }, { block: MUSH_RED, chance: 0.002, on: DARK_MOSS }],
    patches: [{ blocks: [MUSH_LILAC, MUSH_RED], chance: 0.0012, radius: [2, 3], density: 0.45, on: DARK_MOSS }],
    fallenLogs: { chance: 0.01, length: [3, 6], wood: DARK_WOOD, mushrooms: [MUSH_LILAC, MUSH_RED], mushroomChance: 0.4 },
    plants: [
      { block: FERN, on: [DARK_MOSS, MOSS], base: 0.07, patch: 0.05, dense: 0.36 },
      { block: HYDRANGEA, on: [DARK_MOSS, MOSS], base: 0.004, patch: 0.45, dense: 0.24 },
      { block: TALL_GRASS, on: [MOSS], base: 0.05, patch: 0.3, dense: 0.2 },
    ],
  },
  {
    // The greenest: fields cut into steps with granite walls, small woods between them.
    id: 'minho', name: 'Green Terraces', country: true,
    niche: { temp: 0.42, wet: 0.72 }, base: 115, amplitude: 10, rough: 2, flat: 1.1,
    surface: { ...wild, top: GRASS, under: DIRT, depth: 3, outcrop: GRANITE },
    mapTint: LEAVES,
    trees: { chance: 0.017, trunk: [5, 8], canopy: 2, wood: WOOD, leaves: LEAVES, kinds: [
      { share: 0.74, trunk: [5, 8], canopy: 3, wood: WOOD, leaves: LEAVES },
      { share: 0.1, trunk: [4, 7], canopy: 2, wood: WHITE_WOOD, leaves: WHITE_LEAVES },
      { share: 0.16, form: 'pine', trunk: [9, 12], canopy: 4, wood: PINE_LOG, leaves: PINE_NEEDLES },
    ] },
    scatter: [{ block: WILD_HEMP, chance: 0.003, on: GRASS }, { block: MUSH_PALE, chance: 0.0015, on: GRASS }],
    plants: [
      { block: TALL_GRASS, on: [GRASS], base: 0.05, patch: 0.1, dense: 0.34 },
      { block: DAISIES, on: [GRASS], base: 0.008, patch: 0.35, dense: 0.3 },
      { block: BROOM, on: [GRASS], base: 0.003, patch: 0.5, dense: 0.12 },
      { block: FERN, on: [GRASS], base: 0.01, patch: 0.45, dense: 0.18 },
      { block: HYDRANGEA, on: [GRASS], base: 0.001, patch: 0.62, dense: 0.14 },
    ],
  },
  {
    // Ochre cliffs over a clear sea: almond trees in blossom, umbrella pines, agaves.
    id: 'algarve', name: 'Ochre Coast', country: true,
    niche: { temp: 0.85, wet: 0.4 }, base: 109, amplitude: 5, rough: 1, flat: 1.2,
    surface: { ...wild, top: GOLDEN_TURF, under: RED_EARTH, depth: 3, outcrop: OCHRE },
    mapTint: OCHRE,
    trees: { chance: 0.009, trunk: [4, 6], canopy: 2, wood: WHITE_WOOD, leaves: WHITE_LEAVES, giants: 0, kinds: [
      { share: 0.42, trunk: [4, 6], canopy: 2, wood: WHITE_WOOD, leaves: WHITE_LEAVES },
      { share: 0.34, form: 'pine', trunk: [7, 11], canopy: 4, wood: PINE_LOG, leaves: PINE_NEEDLES },
      { share: 0.24, form: 'olive', trunk: [4, 5], canopy: 2, wood: WOOD, leaves: OLIVE_LEAVES },
    ] },
    scatter: [{ block: WILD_HEMP, chance: 0.002, on: GRASS }],
    plants: [
      { block: GOLDEN_GRASS, on: [GOLDEN_TURF], base: 0.04, patch: 0.3, dense: 0.3 },
      { block: AGAVE, on: [GOLDEN_TURF, RED_EARTH], base: 0.008, patch: 0.4, dense: 0.07 },
      { block: ROCKROSE, on: [GOLDEN_TURF, RED_EARTH, GRASS], base: 0.012, patch: 0.3, dense: 0.18 },
      { block: LAVENDER, on: [GOLDEN_TURF, RED_EARTH], base: 0.004, patch: 0.55, dense: 0.4 },
      { block: DAISIES, on: [GRASS], base: 0.03, patch: 0.3, dense: 0.25 },
    ],
  },
]);

export const BIOMES_BY_ID = new Map(BIOMES.map((b) => [b.id, b]));

/** Index in BIOMES, which is what the per-column map stores. */
export const BIOME_INDEX = new Map(BIOMES.map((b, i) => [b.id, i]));

export function biomeAt(index) {
  return BIOMES[index] ?? BIOMES[0];
}

/** Where a new world's settlement goes: the one biome meant to be built on. */
export const HOME_BIOME = 'plains';

/**
 * The surface block for a column of this biome at this height.
 *
 * Mountains go bare above the tree line — grass all the way to the top of a
 * seventy-block peak looks like carpet, and the rock is the whole point of it.
 */
export function surfaceFor(biome, height) {
  const s = biome.surface;
  if (s.bareAbove != null && height > s.bareAbove) return s.rock;
  return s.top;
}
