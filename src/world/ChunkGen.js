import { createNoise2D, createNoise3D } from 'simplex-noise';
import { BIOMES, BIOME_INDEX, surfaceFor } from '../config/biomes.js';
import { LOG_SIDE_BASE, AMETHYST_ORE, AMBER_LOG, isPlant } from '../config/blocks.js';
import { BiomeMap } from './biomeMap.js';
import { CHUNK_SIZE } from './World.js';
import { stampLandmarks, landmarksFor } from './landmarks.js';
import { landmarksNear } from './wildPlaces.js';
import { roadAt, roadBlock, roadTreeAt } from './roads.js';
import { stampKingdom } from './kingdom.js';
import { stampSky } from './skyKingdom.js';
import { stampSkyPlains, skyKeepsClear } from './skyPlains.js';
import { inFuture, stampFuture, FUTURE_GROUND } from './future.js';
import { stampRivals, rivalSites } from './rivals.js';
import { deepChunk } from './theDeep.js';
import { stampLibrary } from './library.js';
import { stampDrowned } from './drowned.js';
import { stampMines } from './deepMines.js';
import { stampTown } from './goblinTown.js';
import { stampVault } from './vault.js';
import { stampTablets } from './tablets.js';
import { Landform } from './landform.js';
import { LEAF_IDS, SINTER, TRUNK_IDS, WILD_PLANTS } from '../config/wildLand.js';
import { groundsAt, layGrounds, roadStones } from './grounds.js';
import { capNear, mushroomAt, mushroomWoodAt, springBare, springTop } from './wonders.js';
import { WILD_INDEX, grove, boulderTop, dryBiome, formShape, formTree, seaHollow, stampBoulders, stampBushes, treeKind, treeLine, wildLily, wildPlant, wildRock, wildShell, wildSurface, wildTop, woodsOf } from './wildGen.js';
import { inPast } from './past.js';
import { deepCaveColumn, stampDeepCaves, stampCaveRuins } from './deepCaves.js';

/** Which BIOMES entry is the short range — used for its streams. */
const MOUNTAINS1_INDEX = BIOME_INDEX.get('mountains1');

// --- under the ground (asked for directly, after a big play) ------------------
//
// "We need deeper dirt terrain ... the average should be 6, ranging from 3 to
// 12, and add more cobblestone to the terrain, this should be naturally
// appearing", and "different rock types, like grey, white, dark grey,
// marbled, turquoise, and orangey, ordered by rarity ... below dirt we should
// have different layers of different rocks ... and sprinkle some ores here
// and there but pretty rare".
const DIRT_ID = 2, STONE_ID = 3, COBBLE_ID = 8, MARBLE_ID = 17, GRAVEL_ID = 23;
const WHITE_STONE_ID = 235, TURQUOISE_STONE_ID = 236, ORANGE_STONE_ID = 237, GREY_STONE_ID = 238;
/** Soil over the rock, where a biome's soil is dirt: 3 to 12 blocks, about 6 deep on average. */
export const SOIL_MIN = 3, SOIL_MAX = 12;
const SOIL_SKEW = 1.6;
/** The rocks below it, most common first, and how often each band is that rock. */
export const ROCK_LAYERS = [
  [STONE_ID, 46], [WHITE_STONE_ID, 18], [GREY_STONE_ID, 14], [MARBLE_ID, 10], [TURQUOISE_STONE_ID, 7], [ORANGE_STONE_ID, 5],
];
const ROCK_WEIGHT = ROCK_LAYERS.reduce((n, [, w]) => n + w, 0);
/** A band of rock is about this thick, and its kind holds across this much of the map. */
const LAYER_THICK = 5, LAYER_REGION = 40;
/** Cobble lies in pockets in the top of the rock, and now and then breaks the surface. */
const COBBLE_POCKET_DEPTH = 10, COBBLE_POCKET = 0.5, COBBLE_OUTCROP = 0.82;
/**
 * Gravel lies in pockets all through the rock, at any depth (asked for
 * directly: "Gravel should appear underground more often to be fair") — it
 * was only on the bare tops of the green mountains. Read off the same pocket
 * field as the cobble, somewhere else in it, smaller and a little rarer.
 */
const GRAVEL_POCKET = 0.72, GRAVEL_SHIFT = 517.3;
/** Ore anywhere in rock, not only where a biome is rich in it: rare. */
const STRAY_ORES = [[38, 0.0016], [39, 0.0016], [40, 0.0005]];
/**
 * Ore clusters (PLAY-5): each iron or copper ore that fill() places is the
 * seed of a small face-connected cluster, copper 3 to 4 blocks, iron 2 to 3.
 * Gold stays single. The cluster size is a hash of the seed block, so the
 * same seed always makes the same cluster. Clusters only replace rock, stay
 * inside the chunk being filled, and so can be shorter than asked at a chunk
 * edge or beside a cave. Only chunks generated after this change have them:
 * a saved chunk keeps the single ores it was stored with.
 */
const IRON_ORE_ID = 38, COPPER_ORE_ID = 39;
const CLUSTER_SIZES = { [IRON_ORE_ID]: [2, 3], [COPPER_ORE_ID]: [3, 4], [AMETHYST_ORE]: [2, 5] };
const CLUSTER_DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
/**
 * Diamonds (backlog batch 4): only in the deepest rock, below DIAMOND_TOP,
 * and rarer there than gold is anywhere.
 */
const DIAMOND_ORE = 250, DIAMOND_TOP = 32, DIAMOND_CHANCE = 0.0006;
/**
 * Amethyst (WIZ-8): clusters of 2 to 5 in the rock from just above the
 * diamonds (DIAMOND_TOP) up to the loot line (LOOT_TOP), y 32 to 59. Each
 * seed block is 0.0008 of the rock there: rarer than iron (0.0016 stray,
 * plus its biome ores), commoner than a diamond (0.0006). Amethyst Ore (block 254,
 * opaque, drops the amethyst item), not the clear block 18. Only chunks generated after this change have it.
 */
const AMETHYST_TOP = 60, AMETHYST_CHANCE = 0.0008;
/** More than all of these chances together, so most rock is settled by one look. */
const STRAY_MOST = 0.01;
/** Which BIOMES entry is the tall, ore-rich range — used for its caverns. */
const MOUNTAINS2_INDEX = BIOME_INDEX.get('mountains2');
const PLAINS_INDEX = BIOME_INDEX.get('plains'), DESERT_INDEX = BIOME_INDEX.get('desert');
const OCEAN_INDEX = BIOME_INDEX.get('ocean'), WETLAND_INDEX = BIOME_INDEX.get('wetland'), DARK_FOREST_INDEX = BIOME_INDEX.get('forestDark');
/** The highest a marsh lies, in a world whose water makes the land (world/landform.js). */
const MARSH_TOP = 104;

/**
 * One chunk of land, made from nothing but its coordinates and the seed.
 *
 * This is what an endless world needs and the old generator could not give.
 * That one filled a fixed array in scan order and drew its tree placements
 * from a running random number generator — so where a tree landed depended on
 * how many columns had been visited before it. Generate the same chunk on its
 * own and you got different trees; generate chunks in a different order and
 * you got a different world. Fine when the whole map is made in one pass, and
 * useless the moment chunks arrive as you walk towards them.
 *
 * So nothing here is sequential. Every decision — the height of a column, the
 * biome, whether a tree stands there and how tall it is — is a pure hash of
 * the position and the seed. Ask twice, in any order, from any chunk, and you
 * get the same answer.
 *
 * The one thing that is not column-local is a tree's canopy, which reaches
 * into its neighbours. A chunk therefore runs the planting pass over a margin
 * of columns around itself and keeps only what falls inside its own walls.
 */

/**
 * How far a tree's leaves can reach. The margin a chunk has to look past —
 * as wide as a giant's crown and the branches under it.
 */
export const FEATURE_MARGIN = 12;
/** PLAY-26: widest mushroom patch, and the most any biome's patch or log centre rolls under. */
const PATCH_MAX_RADIUS = Math.max(0, ...BIOMES.flatMap((b) => (b.patches ?? []).map((p) => p.radius[1])));
const MAX_PATCH_CHANCE = Math.max(1e-9, ...BIOMES.flatMap((b) => (b.patches ?? []).map((p) => p.chance)));
const MAX_LOG_CHANCE = Math.max(1e-9, ...BIOMES.map((b) => b.fallenLogs?.chance ?? 0));
const LOG_MAX_LENGTH = Math.max(1, ...BIOMES.map((b) => b.fallenLogs?.length[1] ?? 1));
/** The woods that have a lying log, in the order of blocks.js's LOGS. */
const LOG_WOODS = [4, 41, 43];
const WILD_HEMP_ID = 340;

/**
 * Trees come in sizes. Requested directly: trees "definitely need more range
 * of sizes in height, cause look they are smaller than a house." So a biome's
 * trunk range is only the middle of it: some come up short, a good share
 * tall, a few towering — and "1 in 50 trees to be a gigantic tree, 4 blocks
 * for the trunk": a 2×2 trunk standing well over everything round it.
 */
export const TREE_SIZES = [
  { upTo: 0.18, size: 'small' },
  { upTo: 0.68, size: 'normal' },
  { upTo: 0.92, size: 'tall' },
  { upTo: 1, size: 'towering' },
];

/** Distinct giant silhouettes, chosen once from the tree's world coordinates. */
export function giantProfile(x,z,seed) {
  const roll=hash01(x,z,seed^0x5c71);
  const size=hash01(x,z,seed^0x2d4f),width=hash01(x,z,seed^0x77c1);
  if(roll<1/3)return {form:'spreading',trunk:22+Math.floor(size*8),crown:9+width};
  if(roll<2/3)return {form:'spire',trunk:30+Math.floor(size*11),crown:7+width*1.5};
  return {form:'tiered',trunk:26+Math.floor(size*9),crown:8+width};
}
/**
 * Room to move in a wood (asked for directly: "It's impossible to run inside
 * forests, i want them with leaves taller and space between logs"). No two
 * trunks closer than TREE_SPACING + 1 blocks, so there are always at least
 * two clear columns between them; and no leaves lower than LEAF_CLEARANCE
 * blocks over the ground, so you can run and jump under a crown.
 */
export const TREE_SPACING = 2;
export const LEAF_CLEARANCE = 4;
/** How far round a landmark's footprint no tree grows. */
const LANDMARK_CLEARING = 5;
/** One tree in this many is a giant (unless its biome says otherwise). */
export const GIANT_ONE_IN = 50;
/** No giants this close to the settlement: the starting plot is for building. */
const GIANT_CLEAR_OF_HOME = 56;
/** The most any biome plants — a quick no before asking which biome it is. */
const MAX_TREE_CHANCE = 0.2;

/**
 * A number in 0..1 from a position and a salt, with no state.
 *
 * Integer hashing rather than a seeded PRNG: the point is that the answer
 * depends only on where you ask, never on what was asked before.
 */
export function hash01(x, z, salt) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class ChunkGen {
  /**
   * @param seed     the world's seed; everything derives from it
   * @param height   how tall a column may be
   * @param homePull how hard the middle of the world is dragged towards the
   *   home biome, so the starting plot is buildable ground
   */
  constructor({ seed = 1, height = WORLD_HEIGHT, homePull = 1, homeX = 0, homeZ = 0, depths = 0, land = 0 } = {}) {
    this.seed = seed | 0;
    /** The deep this land was made with (world/theDeep.js DEPTHS), or 0: none, a world from before it. */
    this.depths = depths;
    this.height = height;
    this.shape = createNoise2D(seeded(seed));
    this.detail = createNoise2D(seeded(seed + 1337));
    this.river = createNoise2D(seeded(seed + 4201));
    this.flat = createNoise2D(seeded(seed + 7331));
    // A separate, higher-frequency channel from the river's own — see
    // streamCut — so Mountains 1 gets its own short creeks rather than
    // sharing the single world-spanning river line.
    this.stream = createNoise2D(seeded(seed + 9001));
    // 3D: caves have to be able to open and close as you go down, not just
    // wander in x/z. See caveAt.
    this.cave = createNoise3D(seeded(seed + 2551));
    // The soil's depth, the rock bands' tilt, cobble pockets and outcrops.
    this.soil = createNoise2D(seeded(seed + 5113));
    this.strata = createNoise2D(seeded(seed + 6211));
    this.pocket = createNoise3D(seeded(seed + 7307));
    this.outcrop = createNoise2D(seeded(seed + 8419));
    // The biome map is already stateless — it answers per column from noise —
    // so it needs nothing but a centre to bias towards.
    this.biomes = new BiomeMap({ sizeX: 1, sizeZ: 1, seed, homePull });
    this.biomes.centreX = homeX;
    this.biomes.centreZ = homeZ;
    this.biomes.homeRadius = HOME_RADIUS;
    /** The land this world was made with (world/landform.js LAND), or 0: the land from before its rivers. */
    this.land = land;
    this.biomes.shaped = this.shaped = land ? new Landform(seed, this.biomes, land) : null;
  }

  /** The ground height at a column, before anything is planted on it. */
  heightAt(x, z) {
    // Its sea, its river and its stream each ask for a column's height over again.
    if (this.lastX !== x || this.lastZ !== z) {
      this.lastHeight = this.heightOfColumn(x, z);
      this.lastX = x;
      this.lastZ = z;
    }
    return this.lastHeight;
  }

  /** Whether this world has the big countries (LAND-2, world/countries.js). */
  get wild() { return this.shaped?.countries != null; }

  /** Whether this is one of the big countries' columns (LAND-2). */
  wildAt(x) {
    return this.shaped?.countries != null && this.shapes(x);
  }

  /** What a column of this biome is made of. */
  surfaceOf(x, index) {
    return this.wildAt(x) ? wildSurface(index) : BIOMES[index].surface;
  }

  /** The block on top of dry ground at x, z, of this biome and height, before beaches, cliffs and outcrops. */
  topAt(x, z, index, h) {
    return this.wildAt(x) ? wildTop(this, x, z, index, h) : surfaceFor(BIOMES[index], h);
  }

  /** Whether somebody's place or a road is within `by` blocks: nothing big grows or lies there. */
  keptClear(x, z, by) {
    return !!roadAt(this, x, z) || !!roadAt(this, x + by, z) || !!roadAt(this, x - by, z) || !!roadAt(this, x, z + by) || !!roadAt(this, x, z - by)
      || landmarksNear(this, x, z, by + 2).length > 0 || skyKeepsClear(this, x, z) || (this.wild && !!groundsAt(this, x, z)?.clears(x, z));
  }

  /** Whether the landform makes the ground here: not in the Past or the Future. */
  shapes(x) {
    return this.shaped !== null && !inFuture(x, this.biomes.centreX) && !inPast(x, this.biomes.centreX);
  }

  heightOfColumn(x, z) {
    if (this.shapes(x)) return this.shaped.heightAt(x, z);
    // The Future's city stands on level ground (world/future.js).
    if (inFuture(x, this.biomes.centreX)) return FUTURE_GROUND;
    const { weights: biomeWeights, terrainWeights, massif } = this.biomes.weigh(x, z);
    const weights = terrainWeights ?? biomeWeights;
    const base = this.biomes.blend(weights, 'base');
    const amplitude = this.biomes.blend(weights, 'amplitude');
    const rough = this.biomes.blend(weights, 'rough');
    // Longer swells under mountains and open country (WORLD-1, WORLD-3).
    // Blend fixed-wavelength fields, not coordinates multiplied by a changing
    // biome weight: the latter creates sharp seams far from the origin.
    const mountains = (weights[MOUNTAINS1_INDEX] ?? 0) + (weights[MOUNTAINS2_INDEX] ?? 0);
    const open = (weights[PLAINS_INDEX] ?? 0) + (weights[DESERT_INDEX] ?? 0);
    const ordinary = Math.max(0, 1 - mountains - open);
    const n = this.shape(x * FREQ, z * FREQ) * ordinary
      + this.shape(x * FREQ * 0.35, z * FREQ * 0.35) * mountains
      + this.shape(x * FREQ * 0.6, z * FREQ * 0.6) * open;
    const d = this.detail(x * FREQ_DETAIL, z * FREQ_DETAIL) * ordinary
      + this.detail(x * FREQ_DETAIL * 0.35, z * FREQ_DETAIL * 0.35) * mountains
      + this.detail(x * FREQ_DETAIL * 0.6, z * FREQ_DETAIL * 0.6) * open;
    let h = base + n * amplitude + d * rough;
    // Requested directly: "every biome has some more flat areas, even
    // mountains on top could have a flat area" — and, this round, that
    // Plains and Desert specifically get much bigger ones. A patch of ground
    // somewhere in every biome, sized and weighted per-biome by `flat` (see
    // flatFactor) and blending toward `base` — this column's own blended
    // biome floor, whatever biome that is — rather than toward a fixed
    // height, which is what keeps a flattened patch of mountain sitting up
    // at the mountain's own elevation instead of every flat patch in the
    // world settling to the same height regardless of what it's in.
    const flat = this.flatFactor(x, z, weights);
    if (flat > 0) h += (base - h) * flat;
    if (massif) {
      // A local lowland foundation, then broad foothills and narrow connected
      // ridges. Biome colouring follows the landform; it never adds a second
      // mountain-height blob underneath the ridge.
      const foothillFloor = 104 + this.shape(x * 0.003, z * 0.003) * 5;
      h += (foothillFloor - h) * massif.influence + massif.uplift;
    }
    h = Math.round(h);
    // A river or a mountain stream cuts the ground down towards its bed
    // rather than being painted on afterwards, so the banks slope into it
    // like the rest of the terrain.
    const cut = this.riverCut(x, z) + this.streamCut(x, z, weights);
    if (cut > 0) h -= Math.round(cut);
    return Math.max(MIN_HEIGHT, Math.min(this.height - 10, h));
  }

  /** Which biome a column belongs to. */
  biomeIndexAt(x, z) {
    if (this.shapes(x)) {
      if (this.shaped.isSea(x, z)) return OCEAN_INDEX;
      if (this.shaped.natural && mushroomWoodAt(this.shaped, x, z)) return DARK_FOREST_INDEX;
      const { index } = this.biomes.weigh(x, z);
      if (this.shaped.countries) return dryBiome(index, this.heightAt(x, z));
      // A marsh lies low, by the water. Up on a hill the same wet country is dark forest.
      return index === WETLAND_INDEX && this.heightAt(x, z) > MARSH_TOP ? DARK_FOREST_INDEX : index;
    }
    return this.biomes.weigh(x, z).index;
  }

  /**
   * 0..1: how much this column is pulled toward a local flat patch —
   * ordinary noise, cut off and sharpened the same shape rangeFactor uses,
   * but tuned far less rare: this is meant to turn up reasonably often in
   * every biome, not to gate a whole feature the way a mountain range does.
   * `weights`, when given, blends in each biome's own `flat` multiplier —
   * Desert and Plains favour a flat patch more than most, mountains and
   * ocean less — the same way base/amplitude/rough are already blended in
   * heightAt, just capped back to 1 since a multiplier can push the raw
   * curve past it. See heightAt for what the result actually does to the
   * ground.
   */
  flatFactor(x, z, weights) {
    const n = (this.flat(x * FREQ_FLAT, z * FREQ_FLAT) + 1) / 2;
    const factor = Math.pow(Math.max(0, n - FLAT_BASE) / (1 - FLAT_BASE), FLAT_POWER);
    const mult = weights ? this.biomes.blend(weights, 'flat') : 1;
    return Math.min(1, factor * mult);
  }

  /**
   * The ore embedded at one block of rock, or 0 for none.
   *
   * Only ever asked for a column already in the rock layer (see fill's own
   * call site) and only ever finds anything on a biome that declared `ores`
   * — Mountains 2, currently. `y` rides along in the salt so the same column
   * doesn't return one verdict for its entire depth; a pure hash rather than
   * a seeded generator for the same reason every other placement here is —
   * ask twice, from any chunk, get the same answer.
   */
  /** How deep the soil is over the rock at a column where it's dirt: SOIL_MIN to SOIL_MAX. */
  soilDepthAt(x, z) {
    const n = Math.max(0, Math.min(1, (this.soil(x / 30, z / 30) + 1) / 2));
    return SOIL_MIN + Math.round((SOIL_MAX - SOIL_MIN) * n ** SOIL_SKEW);
  }

  /**
   * Plain rock at one block: bands of the six kinds, a few blocks thick and
   * tilting gently with the land, each band's kind holding across a stretch
   * of the map — or a pocket of cobble near the top.
   */
  rockAt(x, y, z, rockFloor) {
    if (y >= rockFloor - COBBLE_POCKET_DEPTH && this.pocket(x / 7, y / 5, z / 7) > COBBLE_POCKET) return COBBLE_ID;
    if (this.pocket(x / 5 + GRAVEL_SHIFT, y / 4, z / 5 - GRAVEL_SHIFT) > GRAVEL_POCKET) return GRAVEL_ID;
    // Asked for every block of a column in turn, and a column has one tilt and few bands, so the last of each is kept.
    if (this._tiltX !== x || this._tiltZ !== z) {
      this._tiltX = x; this._tiltZ = z; this._tilt = this.strata(x / 48, z / 48) * 6; this._band = null;
    }
    const band = Math.floor((y + this._tilt) / LAYER_THICK);
    if (this._band !== band) { this._band = band; this._bandRock = this.bandRock(band, x, z); }
    return this._bandRock;
  }

  /** The kind of rock one band is, in the stretch of the map x, z lies in. */
  bandRock(band, x, z) {
    const region = Math.floor(x / LAYER_REGION) * 7919 + Math.floor(z / LAYER_REGION);
    let pick = hash01(band, region, this.seed ^ 0x51a7) * ROCK_WEIGHT;
    for (const [id, w] of ROCK_LAYERS) {
      if ((pick -= w) < 0) return id;
    }
    return STONE_ID;
  }

  /** Rock on the face of a cliff: the same bands, the bright ones left inside the hill. */
  cliffAt(x, y, z, rockFloor) {
    const rock = this.rockAt(x, y, z, rockFloor);
    return rock === TURQUOISE_STONE_ID || rock === ORANGE_STONE_ID || rock === MARBLE_ID ? STONE_ID : rock;
  }

  /** A rare ore in rock anywhere, or 0 — and, down near the bottom, a diamond. */
  strayOreAt(x, y, z) {
    const r = hash01(x, z, this.seed ^ (0x0e5d + y * 0x4c1b));
    if (r >= STRAY_MOST) return 0;
    let acc = 0;
    for (const [id, chance] of STRAY_ORES) if (r < (acc += chance)) return id;
    if (y < DIAMOND_TOP) return r < acc + DIAMOND_CHANCE ? DIAMOND_ORE : 0;
    if (y < AMETHYST_TOP && r < acc + AMETHYST_CHANCE) return AMETHYST_ORE;
    return 0;
  }

  /** Whether cobble breaks the surface at a column (a rare outcrop in grass). */
  outcropAt(x, z) {
    return this.outcrop(x / 9, z / 9) > COBBLE_OUTCROP;
  }

  oreAt(x, y, z, biomeIndex) {
    const biome = BIOMES[biomeIndex];
    for (const o of biome.ores ?? []) {
      if (hash01(x, z, this.seed ^ (o.salt + y * 0x9e37)) < o.chance) return o.block;
    }
    return 0;
  }

  /**
   * A ring ore at one block of deep rock, or 0 (Phase 7c). Very rare: only
   * near the bottom of the world, and only on a cave wall — a block with
   * open cave beside it — so the glow can be seen and the ore found,
   * rather than lost inside solid rock nobody will ever dig. The cheap hash
   * goes first; the cave check only runs for the few that pass it.
   */
  ringOreAt(x, y, z, biomeIndex, rockFloor, deepAt = null) {
    if (y < CAVE_FLOOR || hash01(x, z, this.seed ^ (0x5a17 + y * 0x3c1)) >= RING_ORE_CHANCE) return 0;
    // `deepAt`: what the great caves have put there (-1 for nothing), which comes before any small cave.
    const open = (nx, ny, nz) => {
      const delved = deepAt ? deepAt(nx, ny, nz) : -1;
      return delved >= 0 ? delved === AIR : ny < rockFloor - CAVE_SURFACE_BUFFER && this.caveAt(nx, ny, nz, biomeIndex) === AIR;
    };
    if (!(open(x + 1, y, z) || open(x - 1, y, z) || open(x, y + 1, z) || open(x, y - 1, z) || open(x, y, z + 1) || open(x, y, z - 1))) return 0;
    return hash01(x, z, this.seed ^ (0x6b33 + y)) < 0.5 ? SUNSTONE_ORE : NIGHTSTONE_ORE;
  }

  /**
   * Whether one block of the rock layer is hollowed out, and with what —
   * open air, or, under Mountains 2 and only down in the deep band, flooded
   * with water or lava.
   *
   * A single 3D noise field, carved wherever it sits close enough to zero:
   * the classic cheap cave shape, tunnels rather than blobs because a thin
   * band around zero of a continuous field reads as connected sheets, not
   * isolated pockets. Requested directly as two different things at once —
   * "small caves everywhere" (the ordinary, narrow band) and, "on the bigger
   * mountain... enormous [caves], full of ores and water and lava" (the same
   * field, just a much wider band, gated to Mountains 2's own rock and to a
   * deep band under it rather than right under its peak) — both come from
   * this one function so a cavern's edge is still the same kind of shape a
   * small cave's is, just bigger.
   *
   * Ore already comes along for free: fill's own per-column loop only ever
   * calls this in place of solid rock, so whatever stays solid around a
   * cavern still rolls oreAt exactly as it always did — a cavern's walls are
   * exactly as likely to hold a vein as any other rock in the same biome.
   */
  caveAt(x, y, z, biomeIndex) {
    if (y < CAVE_FLOOR) return NOT_CARVED;
    // The deep galleries (world/deepCaves.js), asked once a column: this is
    // called for every block in it, bottom to top, and the answer is the
    // column's.
    // (A settlement moved while the world is made moves the caves too.)
    const home = this.biomes;
    if (this._caveX !== x || this._caveZ !== z || this._caveHomeX !== home.centreX || this._caveHomeZ !== home.centreZ) {
      this._caveX = x; this._caveZ = z; this._caveHomeX = home.centreX; this._caveHomeZ = home.centreZ;
      this._caveSpans = deepCaveColumn(this, x, z);
    }
    if (this._caveSpans.length && this._caveSpans.some((s) => y >= s.floor && y <= s.ceiling)) return AIR;
    // Keep tall peaks solid above ordinary caves: perforated flanks expose
    // large amounts of underground geometry. Deep gallery spans take priority.
    if (y > CAVE_TOP) return NOT_CARVED;
    const cavern = biomeIndex === MOUNTAINS2_INDEX && y < CAVERN_Y_MAX;
    const width = cavern ? CAVERN_WIDTH : CAVE_WIDTH;
    const n = this.cave(x * CAVE_FREQ, y * CAVE_FREQ_Y, z * CAVE_FREQ);
    if (Math.abs(n) >= width) return NOT_CARVED;
    if (!cavern) return AIR;
    // Which flavour of hollow this particular cavern cell gets — its own
    // roll, not the carve roll above, so the fill pattern inside a cavern
    // doesn't trace the same shape as the cavern's own walls.
    const roll = hash01(x, z, this.seed ^ (0x7ca0 + y * 131));
    if (y < CAVERN_LAVA_TOP && roll < CAVERN_LAVA_CHANCE) return LAVA;
    if (roll < CAVERN_LAVA_CHANCE + CAVERN_WATER_CHANCE) return WATER;
    return AIR;
  }

  /**
   * How deep the water has worn the ground here, in blocks. Zero away from a
   * river.
   *
   * A ridge of noise rather than a drawn path: a path has two ends, and a
   * world with no edges cannot have a river that stops.
   */
  riverCut(x, z) {
    const v = Math.abs(this.river(x * FREQ_RIVER, z * FREQ_RIVER));
    if (v > RIVER_WIDTH) return 0;
    // Deepest along the centre line, feathering out to nothing at the banks.
    const t = 1 - v / RIVER_WIDTH;
    return t * t * RIVER_DEPTH;
  }

  /** A river's own water level over this column, or 0 away from one. */
  riverLevelAt(x, z) {
    if (this.shapes(x)) return this.shaped.waterAt(x, z);
    if (inFuture(x, this.biomes.centreX)) return 0;
    const cut = this.riverCut(x, z);
    return cut > RIVER_DEPTH * 0.35 ? this.levelInChannel(x, z, 2, cut > RIVER_DEPTH * 0.5) : 0;
  }

  /**
   * How deep a mountain stream has worn the ground here — the same shape
   * riverCut is, a narrower and shallower ridge of its own noise, but only
   * real where `weights` says this column is actually Mountains 1: the cut
   * is scaled straight by that blend weight, so a stream fades out at a
   * range's edge the same smooth way every other blended quantity here does,
   * rather than switching on or off at a hard biome line. See biomes.js's
   * `streams` note on Mountains 1 for why this exists as its own field
   * rather than just letting the ordinary river noise occasionally cross a
   * mountain by chance.
   */
  streamCut(x, z, weights) {
    const w = weights[MOUNTAINS1_INDEX] ?? 0;
    if (w <= 0) return 0;
    const v = Math.abs(this.stream(x * FREQ_STREAM, z * FREQ_STREAM));
    if (v > STREAM_WIDTH) return 0;
    const t = 1 - v / STREAM_WIDTH;
    return t * t * STREAM_DEPTH * w;
  }

  /** A mountain stream's own water level over this column, or 0 away from one. */
  streamLevelAt(x, z) {
    if (this.shapes(x) || inFuture(x, this.biomes.centreX)) return 0;
    const { weights } = this.biomes.weigh(x, z);
    const cut = this.streamCut(x, z, weights);
    return cut > STREAM_DEPTH * 0.4 ? this.levelInChannel(x, z, 1, cut > STREAM_DEPTH * 0.45) : 0;
  }

  /**
   * How high the water stands in the channel a river or a stream cut: `under`
   * blocks below the land it was cut into, looked at in the nine places of
   * BESIDE_CHANNEL, so it is level from bank to bank and steps down only
   * along its course.
   *
   * It was one block of water on the bed, and the bed is a steep V: seven
   * tenths of a river lay in steps up its own banks (owner, 29 December:
   * "Water does not look good overall"). Which columns are wet has not
   * changed, so nothing that keeps off water stands anywhere else. A world
   * from before gets it through deepen.js.
   */
  levelInChannel(x, z, under, deepest) {
    const bed = this.heightAt(x, z);
    if (!(this.depths >= RIVERS_DEPTHS)) return bed + 1;
    const key = `${x},${z}`, kept = this.channelLevels ??= new Map();
    let land = kept.get(key);
    if (land === undefined) {
      // The third lowest of the nine: one hollow beside it does not drain a river.
      land = BESIDE_CHANNEL.map(([dx, dz]) => this.uncutAt(x + dx, z + dz)).sort((a, b) => a - b)[2];
      if (kept.size > 20000) kept.clear();
      kept.set(key, land);
    }
    // Where the bed comes up to the water there is only its sand, a shore; the middle is always wet.
    return Math.max(bed + (deepest ? 1 : 0), land - under);
  }

  /** The land as it was before the water cut it. Kept: a channel's columns look at the same land. */
  uncutAt(x, z) {
    const key = `${x},${z}`, all = this.uncut ??= new Map();
    let land = all.get(key);
    if (land === undefined) {
      if (all.size > 20000) all.clear();
      const { weights } = this.biomes.weigh(x, z);
      all.set(key, land = this.heightOfColumn(x, z) + Math.round(this.riverCut(x, z) + this.streamCut(x, z, weights)));
    }
    return land;
  }

  /**
   * The sea's water level over this column, or 0 on dry land.
   *
   * Not a drawn coastline — anywhere the blended terrain dips below sea
   * level floods, the same way a river cuts its own bed rather than being
   * painted on afterwards. The ocean biome (config/biomes.js) exists to
   * pull the blend low enough, over a real stretch of country, that this
   * actually happens there rather than nowhere — but any other biome's own
   * noise dipping this low floods too, the same way a real coastline
   * doesn't ask what county it's in.
   */
  seaLevelAt(x, z) {
    return this.heightAt(x, z) < SEA_LEVEL ? SEA_LEVEL : 0;
  }

  /** Whichever of a river, a mountain stream or the sea is deeper here, or 0 on dry land. */
  waterLevelAt(x, z) {
    return Math.max(this.riverLevelAt(x, z), this.streamLevelAt(x, z), this.seaLevelAt(x, z));
  }

  /**
   * The tree standing on a column, or null. Pure in (x, z).
   *
   * Returns the style and a trunk height so a neighbouring chunk can work out
   * exactly the same tree without asking this one.
   */
  treeAt(x, z) {
    if (this.wild && this.shapes(x)) {
      // What was planted at a place or along a road, and the clearing round it (world/grounds.js).
      const grounds = groundsAt(this, x, z), planted = grounds?.trees.get(x * 65536 + z) ?? roadTreeAt(this, x, z);
      if (planted) return planted;
      if (grounds?.clears(x, z)) return null;
    }
    // The great mushrooms of a Mushroom Wood, and none on a Rainbow Spring (world/wonders.js).
    const wonders = this.shaped?.wondrous && this.shapes(x), wood = wonders ? mushroomWoodAt(this.shaped, x, z) : null;
    if (wood) {
      const great = mushroomAt(this.shaped, wood, x, z);
      // One that comes of itself keeps off a road, the Stone Kingdom and the foot of a sky rock's lift (LAND-7).
      if (great && !(wood.natural && this.keptClear(x, z, 3))) return great;
      if (capNear(this.shaped, wood, x, z)) return null;
    } else if (wonders && springBare(this.shaped, x, z)) return null;
    const roll = hash01(x, z, this.seed ^ 0x5f3a);
    if (roll >= MAX_TREE_CHANCE) return null;
    const index = this.biomeIndexAt(x, z), biome = BIOMES[index], wild = this.wildAt(x);
    const foliage = treeKind(wild ? woodsOf(index) : biome.trees, x, z, this.seed);
    const t = foliage?.leaves === 42 && hash01(x, z, this.seed ^ 0x4b10) < 0.4
      ? { ...foliage, leaves: 517 } : foliage;
    if (!t?.chance) return null;
    if (roll >= (wood ? t.chance : wild ? t.chance * grove(this, x, z, biome) : t.chance)) return null;
    // Spaced out: a tree only where no stronger one (a lower roll) is
    // within TREE_SPACING. Two trees that close can't both be the
    // strongest, so they never both stand; the rolls alone decide, so any
    // chunk asking gets the same answer.
    for (let dx = -TREE_SPACING; dx <= TREE_SPACING; dx++) {
      for (let dz = -TREE_SPACING; dz <= TREE_SPACING; dz++) {
        if ((dx || dz) && hash01(x + dx, z + dz, this.seed ^ 0x5f3a) < roll) return null;
      }
    }
    const ground = this.heightAt(x, z);
    if (deepCaveColumn(this,x,z).some(s=>s.floor <= ground && s.ceiling >= ground)) return null;
    // Both mountain tiers only take root near their own foot — see
    // biomes.js's own note on why, requested directly for both.
    const line = wild ? treeLine(index) : biome.treeMaxHeight;
    if (line != null && ground > line) return null;
    // Not in the water, and not on ground that is about to be water.
    if (this.waterLevelAt(x, z)) return null;
    // Nor on a cliff.
    if (this.bareAt(x, z)) return null;
    // Nor in the middle of an old road.
    if (roadAt(this, x, z)) return null;
    // Nor out of a boulder or a sea cave's roof, nor on snow (LAND-2).
    if (wild && (boulderTop(this, x, z) || seaHollow(this, x, z, ground) || !ROOTS_IN(index, this.topAt(x, z, index, ground)))) return null;
    // Nor over somebody's ruin or camp: a clearing round every landmark,
    // wide enough that no canopy reaches in over it.
    if (landmarksFor(this).some((l) => (!wild || l.kind === 'kingdom') && Math.max(Math.abs(l.x - x), Math.abs(l.z - z)) <= l.half + LANDMARK_CLEARING)) return null;
    // Nor over a Battle world's rival cities — wide enough that a giant's crown doesn't reach in.
    if (this.battle && rivalSites(this).some((l) => Math.max(Math.abs(l.x - x), Math.abs(l.z - z)) <= l.half + LANDMARK_CLEARING + 8)) return null;
    // Nor at the foot of the lift up to a sky rock (world/skyPlains.js).
    if (skyKeepsClear(this, x, z)) return null;
    const [lo, hi] = t.trunk ?? [4, 6];
    const base = lo + Math.floor(hash01(x, z, this.seed ^ 0x1b9d) * (hi - lo + 1));
    const canopy = t.canopy ?? 2;
    if (t.form) return formTree(t, ground, base, hash01(x, z, this.seed ^ 0x4e2b));

    // A giant: one in GIANT_ONE_IN, or most of them in a giant grove.
    const giantOdds = wood ? 0 : t.giants ?? 1 / GIANT_ONE_IN;
    if (giantOdds > 0 && hash01(x, z, this.seed ^ 0x61a7) < giantOdds && this.giantFits(x, z, ground)) {
      const profile = giantProfile(x, z, this.seed);
      const trunk = Math.min(profile.trunk, this.height - ground - 14);
      return { style: t, ground, giant: true, ...profile, trunk };
    }

    const roll2 = hash01(x, z, this.seed ^ 0x4e2b);
    return sizedTree(t, ground, base, TREE_SIZES.find((c) => roll2 < c.upTo).size);
  }

  /**
   * PAST-1: where the lump of amber sits in the tree at x, z, or null: in one
   * jungle trunk of the Past in nine (biomes.js `amber`), at eye height, clear
   * of a giant's roots.
   */
  amberAt(x, z, tree = this.treeAt(x, z)) {
    if (!tree || !tree.style.amber || hash01(x, z, this.seed ^ 0x2a7b) * tree.style.amber >= 1) return null;
    return { x, y: tree.ground + 2 + Math.floor(hash01(x, z, this.seed ^ 0x5d13) * 2), z };
  }

  /**
   * Whether a giant can stand here: its 2×2 trunk needs four dry columns at
   * about the same height, and it stays clear of the starting plot.
   */
  giantFits(x, z, ground) {
    const home = this.biomes;
    if (Math.hypot(x - home.centreX, z - home.centreZ) < GIANT_CLEAR_OF_HOME) return false;
    // Room for the tallest form and its crown under the world's ceiling.
    if (this.height - ground < 36) return false;
    // Nor under a sky rock: its crown would grow into the stone.
    if (skyKeepsClear(this, x, z, true)) return false;
    for (const [dx, dz] of [[1, 0], [0, 1], [1, 1]]) {
      if (this.waterLevelAt(x + dx, z + dz)) return false;
      if (Math.abs(this.heightAt(x + dx, z + dz) - ground) > 2) return false;
    }
    return true;
  }

  /**
   * PLAY-26: the mushroom patches that reach a chunk, as { x, z, r, patch }.
   * A centre is a column whose own rolls say so; asking from any chunk gives
   * the same centres, so a patch over a border is drawn the same by both.
   */
  patchCentres(ox, oz) {
    const out = [];
    const R = PATCH_MAX_RADIUS;
    for (let x = ox - R; x < ox + CHUNK_SIZE + R; x++) {
      for (let z = oz - R; z < oz + CHUNK_SIZE + R; z++) {
        const roll = hash01(x, z, this.seed ^ 0x7a31);
        if (roll >= MAX_PATCH_CHANCE) continue;
        const patches = BIOMES[this.biomeIndexAt(x, z)].patches;
        if (!patches) continue;
        patches.forEach((patch, i) => {
          if (roll >= patch.chance) return;
          const [lo, hi] = patch.radius;
          out.push({ x, z, patch, r: lo + Math.floor(hash01(x, z, this.seed ^ (0x7b10 + i)) * (hi - lo + 1)) });
        });
      }
    }
    return out;
  }

  /** The patch mushroom on a column with this top ground, from these centres, or 0. */
  patchAt(x, z, top, centres) {
    for (const c of centres) {
      if (c.patch.on != null && c.patch.on !== top) continue;
      const dx = x - c.x, dz = z - c.z;
      if (dx * dx + dz * dz > c.r * c.r + 0.5) continue;
      if (hash01(x, z, this.seed ^ 0x7c21) >= c.patch.density) continue;
      const blocks = c.patch.blocks;
      return blocks[Math.floor(hash01(x, z, this.seed ^ 0x7c22) * blocks.length)];
    }
    return 0;
  }

  /**
   * Whether column x, z is plain dry forest floor of biome index `index` at
   * height h: no water, road, beach or outcrop, and the biome's own top.
   */
  plainFloorAt(x, z, index, h) {
    if (this.biomeIndexAt(x, z) !== index || this.heightAt(x, z) !== h) return false;
    const biome = BIOMES[index];
    if (this.topAt(x, z, index, h) !== biome.surface.top) return false;
    if (this.waterLevelAt(x, z) || roadAt(this, x, z) || this.beachAt(x, z, h)) return false;
    return !this.outcropAt(x, z);
  }

  /** Whether a trunk stands on or beside x, z, or a giant's roots (2 out) reach it. */
  treeNear(x, z) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const tree = this.treeAt(x + dx, z + dz);
        if (tree && (tree.giant || (Math.abs(dx) <= 1 && Math.abs(dz) <= 1))) return true;
      }
    }
    return false;
  }

  /**
   * PLAY-26: the fallen logs that reach a chunk, as { cells: [[x, y, z, block]] }
   * with the mushrooms on and beside them. Pure in the seed, so both chunks
   * a log spans work out the same one.
   */
  fallenLogsFor(ox, oz) {
    const out = [];
    const M = LOG_MAX_LENGTH - 1;
    for (let x = ox - M; x < ox + CHUNK_SIZE + M; x++) {
      for (let z = oz - M; z < oz + CHUNK_SIZE + M; z++) {
        if (hash01(x, z, this.seed ^ 0x8d11) >= MAX_LOG_CHANCE) continue;
        const index = this.biomeIndexAt(x, z);
        const def = BIOMES[index].fallenLogs;
        if (!def || hash01(x, z, this.seed ^ 0x8d11) >= def.chance) continue;
        const alongZ = hash01(x, z, this.seed ^ 0x8d12) < 0.5;
        const [lo, hi] = def.length;
        const len = lo + Math.floor(hash01(x, z, this.seed ^ 0x8d13) * (hi - lo + 1));
        const h = this.heightAt(x, z);
        if (h < 1 || h + 2 >= this.height) continue;
        const woodIndex = LOG_WOODS.indexOf(def.wood);
        if (woodIndex < 0) continue;
        const block = LOG_SIDE_BASE + 2 * woodIndex + (alongZ ? 1 : 0);
        const dx = alongZ ? 0 : 1, dz = alongZ ? 1 : 0;
        const columns = [];
        for (let i = 0; i < len; i++) columns.push([x + dx * i, z + dz * i]);
        if (!columns.every(([cx, cz]) => this.plainFloorAt(cx, cz, index, h) && !this.treeNear(cx, cz))) continue;
        const cells = [];
        columns.forEach(([cx, cz], i) => {
          cells.push([cx, h, cz, block, true]);
          if (hash01(cx, cz, this.seed ^ 0x8d14) < def.mushroomChance) {
            cells.push([cx, h + 1, cz, def.mushrooms[Math.floor(hash01(cx, cz, this.seed ^ 0x8d15) * def.mushrooms.length)], false]);
          }
          // A few on the ground either side of it.
          for (const side of [-1, 1]) {
            const sx = cx + dz * side, sz = cz + dx * side;
            if (hash01(sx, sz, this.seed ^ 0x8d16) >= def.mushroomChance * 0.3) continue;
            if (!this.plainFloorAt(sx, sz, index, h) || this.treeNear(sx, sz)) continue;
            cells.push([sx, h, sz, def.mushrooms[Math.floor(hash01(sx, sz, this.seed ^ 0x8d17) * def.mushrooms.length)], false]);
          }
        });
        out.push({ x, z, len, alongZ, cells });
      }
    }
    return out;
  }

  /** What is scattered on a column — a boulder, a sapling — or 0. */
  scatterAt(x, z, top = null) {
    const biome = BIOMES[this.biomeIndexAt(x, z)];
    let n = 0;
    for (const sc of biome.scatter ?? []) {
      // Some things only grow on one ground (wild hemp, on turf).
      if (hash01(x, z, this.seed ^ (0x2c01 + n++)) < sc.chance && (sc.on == null || sc.on === top)) return sc.block;
    }
    return 0;
  }

  /**
   * Fills a chunk with land: ground, water, scatter, the caves hollowed out
   * of its rock, and the trees whose canopies reach into it from outside.
   *
   * Generation writes with `byHand: false`, so a chunk nobody has touched
   * stays untouched and need never be saved.
   */
  /**
   * Whether dry ground at x, z (height h) is beach: low enough to be shore,
   * with the sea itself within BEACH_REACH. `heightOf` lets fill answer from
   * the heights it already has; `probes` lets far terrain look less closely.
   */
  beachAt(x, z, h = this.heightAt(x, z), heightOf = (a, b) => this.heightAt(a, b), probes = BEACH_PROBES) {
    if (h < SEA_LEVEL || h > SEA_LEVEL + BEACH_BAND) return false;
    if (this.shapes(x)) return this.shaped.isShore(x, z);
    for (const [dx, dz] of probes) if (heightOf(x + dx, z + dz) < SEA_LEVEL) return true;
    return false;
  }

  /** Whether a slope is too steep for soil to stay on it, where the water makes the land: a cliff shows its rock. */
  bareAt(x, z, heightOf = (a, b) => this.heightAt(a, b)) {
    return this.shapes(x) && Math.max(Math.abs(heightOf(x + 1, z) - heightOf(x - 1, z)), Math.abs(heightOf(x, z + 1) - heightOf(x, z - 1))) >= 4;
  }

  fill(world, chunk) {
    const ox = chunk.cx * CHUNK_SIZE, oz = chunk.cz * CHUNK_SIZE;
    // Every column's height, and BEACH_REACH more round the edge, worked out
    // once: the beach test looks at its neighbours, and asking heightAt for
    // each of them again would be most of the cost of making a chunk.
    const M = BEACH_REACH, W = CHUNK_SIZE + 2 * M;
    const heights = this.heightGrid ??= new Int32Array(W * W);
    for (let gz = 0; gz < W; gz++) for (let gx = 0; gx < W; gx++) heights[gz * W + gx] = this.heightAt(ox - M + gx, oz - M + gz);
    const heightOf = (a, b) => heights[(b - oz + M) * W + (a - ox + M)];

    const patches = this.patchCentres(ox, oz);
    const oreSeeds = [];
    const deep = deepChunk(this, chunk.cx, chunk.cz);
    const wild = this.wildAt(ox + 8);
    const deepAt = wild && deep ? (x, y, z) => (y <= deep.top ? deep.block(x - ox, y, z - oz) : -1) : null;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const x = ox + lx, z = oz + lz;
        const h = heightOf(x, z);
        const index = this.biomeIndexAt(x, z);
        const biome = BIOMES[index];
        chunk.surface[lz * CHUNK_SIZE + lx] = h;
        chunk.biomes[lz * CHUNK_SIZE + lx] = index;

        const s = wild ? wildSurface(index) : biome.surface;
        const riverLevel = this.riverLevelAt(x, z);
        const streamLevel = this.streamLevelAt(x, z);
        const seaLevel = this.seaLevelAt(x, z);
        const water = Math.max(riverLevel, streamLevel, seaLevel);
        // Two different beds for two different kinds of wet: a river or
        // stream cuts a channel (RIVERBED, sand — a bank), the sea just
        // floods low ground (SILT — see config/blocks.js's own note on why
        // it isn't Sand too). Whichever of the three actually won this
        // column decides which bed it gets, not just river-vs-sea as
        // before — a stream that's the deepest source here is still a
        // stream, not a sliver of seabed.
        const bed = seaLevel > 0 && seaLevel >= water ? SILT : RIVERBED;
        // "Surrounded by sand like a beach to transit to the next biome" —
        // requested for the ocean specifically, done generically: any dry
        // column low enough to be near sea level turns to sand regardless of
        // whose biome niche actually won it, which is what makes it read as
        // a coastline rather than a hard edge where one biome's own colour
        // just happens to stop. Only above water — a flooded column already
        // gets its own bed below.
        const beach = !water && this.beachAt(x, z, h, heightOf);
        const top = beach ? SAND : this.topAt(x, z, index, h);
        // A Rainbow Spring's own stone, down to where the rock begins, under its water too.
        const crust = wild && this.shaped.wondrous ? springTop(this.shaped, x, z) : 0;
        const under = beach ? SAND : crust ? SINTER : s.under;
        const hasOres = biome.ores?.length > 0;
        // Deeper soil where it's dirt (SOIL_MIN..SOIL_MAX); other ground keeps its own.
        const bare = !water && !beach && this.bareAt(x, z, heightOf);
        const { depth } = s;
        const soil = bare ? 0 : (s.under === DIRT_ID || s.deepSoil) && !beach ? this.soilDepthAt(x, z) : depth;
        const rockFloor = h - 1 - soil;
        const layered = s.rock === STONE_ID;
        // What breaks the surface in an outcrop: cobble through soil, or a
        // biome's own (sandstone through desert sand, #33).
        const outcropBlock = s.outcrop ?? (s.under === DIRT_ID ? COBBLE_ID : 0);
        const outcrop = !water && !beach && !crust && outcropBlock && this.outcropAt(x, z);
        // A bed of rock under the cover of loose ground (the desert's sandstone).
        const bedFrom = s.bed && !beach ? h - 1 - s.cover : -1;
        // The Ochre Coast's caves under a cliff, and the walls that hold Minho's fields.
        const hollow = wild && !water ? seaHollow(this, x, z, h) : 0;
        const wallFrom = wild && index === WILD_INDEX.MI && !water && !beach && !bare
          ? Math.min(heightOf(x + 1, z), heightOf(x - 1, z), heightOf(x, z + 1), heightOf(x, z - 1)) : h;
        let below = 0;
        for (let y = 0; y < h; y++) {
          let block;
          if (hollow && y < hollow && y >= SEA_LEVEL - 4) {
            chunk.set(lx, y, lz, below = y < SEA_LEVEL ? WATER : AIR);
            continue;
          }
          const delved = deep && y <= deep.top && y < rockFloor ? deep.block(lx, y, lz) : -1;
          if (delved >= 0) block = delved;
          else if (y < rockFloor) {
            // Caves only cut into deep rock — never within reach of the
            // soil sitting on top of it, so there is always a solid roof
            // between a cave and the surface.
            const cave = y < rockFloor - CAVE_SURFACE_BUFFER ? this.caveAt(x, y, z, index) : NOT_CARVED;
            if (cave !== NOT_CARVED) {
              block = cave;
              // Now and then a chest left on a deep cave floor (Phase 7c) —
              // see duilt/Loot.js for what's in it.
              if (cave === AIR && y < LOOT_TOP && below && below !== WATER && below !== LAVA && below !== CHEST
                && hash01(x, z, this.seed ^ (0x1c5e + y * 0x2f1)) < LOOT_CHANCE) {
                block = CHEST + Math.floor(hash01(z, x, this.seed ^ 0x4d2) * 4);
              }
            } else {
              block = (y < RING_ORE_TOP && this.ringOreAt(x, y, z, index, rockFloor, deepAt))
                || (hasOres && this.oreAt(x, y, z, index))
                || this.strayOreAt(x, y, z)
                || (wild && wildShell(index, h, y) ? wildRock(this, x, y, z, index) : layered ? (bare ? this.cliffAt(x, y, z, rockFloor) : this.rockAt(x, y, z, rockFloor)) : s.rock);
              if (block === IRON_ORE_ID || block === COPPER_ORE_ID || block === AMETHYST_ORE) oreSeeds.push(lx, y, lz, block);
            }
          } else if (y < h - 1) block = h - wallFrom >= 2 && y >= wallFrom ? wildRock(this, x, y, z, index) : outcrop && y >= h - 3 ? outcropBlock : y < bedFrom ? s.bed : under;
          else block = crust || water ? crust || bed : bare ? (wild ? wildRock(this, x, y, z, index) : layered ? this.cliffAt(x, y, z, h) : s.rock) : outcrop ? outcropBlock : top;
          chunk.set(lx, y, lz, block);
          below = block;
        }
        // An old road (playtest, P9): laid into the top of the ground, worn
        // in places, and planked over where it crosses water.
        const road = roadAt(this, x, z);
        if (road && !water && h > 0) {
          const laid = roadBlock(road, x, z, this.seed, wild ? roadStones(this, x, z) : ROAD_STONES);
          if (laid) chunk.set(lx, h - 1, lz, laid);
        }
        // A river or stream fills the trough it cut. The level is the bed
        // plus one, so the water sits in the channel rather than flooding
        // the banks.
        if (water) {
          for (let y = h; y < Math.min(water, this.height); y++) chunk.set(lx, y, lz, WATER);
          if (road && water <= this.height) chunk.set(lx, water - 1, lz, BRIDGE);
          else if (wild) { const lily = wildLily(this, x, z, index, h, water); if (lily) chunk.set(lx, water, lz, lily); }
        } else if (!road && !bare && !crust) {
          const sc = this.patchAt(x, z, below, patches) || this.scatterAt(x, z, below) || (wild ? wildPlant(this, x, z, index, h, below) : 0);
          if (sc && h < this.height) chunk.set(lx, h, lz, sc);
        }
      }
    }

    for (let i = 0; i < oreSeeds.length; i += 4) this.growCluster(chunk, oreSeeds[i], oreSeeds[i + 1], oreSeeds[i + 2], oreSeeds[i + 3]);

    if (wild) { stampBoulders(this, chunk, CHUNK_SIZE); stampBushes(this, chunk, CHUNK_SIZE); }
    stampDeepCaves(this, chunk, CHUNK_SIZE);
    // A cave that opens to the sky takes the plants over its mouth with the ground.
    if (wild) for (let lx = 0; lx < CHUNK_SIZE; lx++) for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const h = heightOf(ox + lx, oz + lz);
      if (h < this.height && !chunk.get(lx, h - 1, lz) && isPlant(chunk.get(lx, h, lz))) chunk.set(lx, h, lz, AIR);
    }
    stampCaveRuins(this, chunk, CHUNK_SIZE);
    // Abandoned mines in the walls (UNDER-5), the old library under the start, and the tablets (UNDER-2, UNDER-3).
    stampMines(this, chunk);
    stampTown(this, chunk);
    stampVault(this, chunk);
    stampLibrary(this, chunk);
    stampDrowned(this, chunk); // FISH-3
    stampTablets(this, chunk);

    // Trees. Every column within a canopy's reach of this chunk is asked
    // whether it holds one, and only the blocks that land inside these walls
    // are written — the same tree gets written again, identically, by each
    // chunk it overhangs.
    for (let x = ox - FEATURE_MARGIN; x < ox + CHUNK_SIZE + FEATURE_MARGIN; x++) {
      for (let z = oz - FEATURE_MARGIN; z < oz + CHUNK_SIZE + FEATURE_MARGIN; z++) {
        const tree = this.treeAt(x, z);
        if (tree) this.plant(chunk, x, z, tree);
      }
    }
    // PLAY-26: fallen logs, after the trees so a log never takes a trunk's
    // place. A log replaces the ground's own mushrooms; mushrooms on and
    // beside it only go into air.
    for (const log of this.fallenLogsFor(ox, oz)) {
      for (const [bx, by, bz, block, isLog] of log.cells) {
        const lx = bx - ox, lz = bz - oz;
        if (lx < 0 || lz < 0 || lx >= CHUNK_SIZE || lz >= CHUNK_SIZE) continue;
        const was = chunk.get(lx, by, lz);
        if (was === 0 || (isLog && GROUND_PLANTS.has(was))) chunk.set(lx, by, lz, block);
      }
    }
    // The hermit's hut and the bandits' camps, where they fall in this chunk.
    if (wild) layGrounds(this, chunk, CHUNK_SIZE, (x, z, h) => { const i = this.biomeIndexAt(x, z); return [this.topAt(x, z, i, h), wildSurface(i).under]; });
    stampLandmarks(this, chunk, CHUNK_SIZE);
    // The Stone Kingdom (Phase 7e), where it reaches into this chunk — an
    // old road keeps its stones up to the city's gate.
    stampKingdom(this, chunk, CHUNK_SIZE, (x, z) => {
      const road = roadAt(this, x, z);
      return road ? roadBlock(road, x, z, this.seed, wild ? roadStones(this, x, z) : ROAD_STONES) : null;
    });
    // The Sky Kingdom and its anchor towers — only on the Stone path (see skyKingdom.js).
    stampSky(this, chunk, CHUNK_SIZE);
    // The Sky Plains' rocks, over whatever is on the ground (see skyPlains.js).
    stampSkyPlains(this, chunk, CHUNK_SIZE);
    // The Future's city, where this chunk is in it (see future.js).
    stampFuture(this, chunk, CHUNK_SIZE);
    // A Battle world's rival cities — only while `battle` is set (see rivals.js).
    stampRivals(this, chunk, CHUNK_SIZE);

    chunk.dirty = true;
  }

  /**
   * Grows the cluster around one iron or copper seed block, in local chunk
   * coordinates. Each step picks one rock block touching the cluster by a
   * face (hash-chosen, so deterministic) and turns it into the same ore.
   */
  growCluster(chunk, sx, sy, sz, ore) {
    const [lo, hi] = CLUSTER_SIZES[ore];
    const ox = chunk.cx * CHUNK_SIZE, oz = chunk.cz * CHUNK_SIZE;
    const want = lo + Math.floor(hash01(ox + sx, oz + sz, this.seed ^ (0x7c1d + sy * 0x9e37)) * (hi - lo + 1));
    // Amethyst stays inside its band; the other ores only inside the chunk.
    const lowY = ore === AMETHYST_ORE ? DIAMOND_TOP : 0, highY = ore === AMETHYST_ORE ? AMETHYST_TOP : chunk.height;
    const cells = [[sx, sy, sz]];
    const isHost = (b) => b === STONE_ID || b === COBBLE_ID || b === GRAVEL_ID || ROCK_LAYERS.some(([id]) => id === b);
    for (let step = 1; cells.length < want; step++) {
      const open = [];
      for (const [cx, cy, cz] of cells) {
        for (const [dx, dy, dz] of CLUSTER_DIRS) {
          const nx = cx + dx, ny = cy + dy, nz = cz + dz;
          if (nx < 0 || nz < 0 || nx >= CHUNK_SIZE || nz >= CHUNK_SIZE || ny < lowY || ny >= highY) continue;
          if (isHost(chunk.get(nx, ny, nz))) open.push([nx, ny, nz]);
        }
      }
      if (!open.length) return;
      const pick = open[Math.floor(hash01(ox + sx + step * 31, oz + sz, this.seed ^ (0x3a91 + sy * 0x9e37 + step)) * open.length)];
      chunk.set(pick[0], pick[1], pick[2], ore);
      cells.push(pick);
    }
  }

  /** Writes one tree, keeping only what falls inside the given chunk. */
  plant(chunk, x, z, tree) {
    const ox = chunk.cx * CHUNK_SIZE, oz = chunk.cz * CHUNK_SIZE;
    const put = (bx, by, bz, block, fillAirOnly) => {
      const lx = bx - ox, lz = bz - oz;
      if (lx < 0 || lz < 0 || lx >= CHUNK_SIZE || lz >= CHUNK_SIZE) return;
      if (by < 0 || by >= chunk.height) return;
      if (fillAirOnly && chunk.get(lx, by, lz) !== 0) return;
      chunk.set(lx, by, lz, block);
    };
    if (tree.giant) this.plantGiant(put, x, z, tree);
    else treeShape(put, x, z, tree, this.seed);
    const amber = this.amberAt(x, z, tree);
    if (amber) put(amber.x, amber.y, amber.z, AMBER_LOG, false);
  }

  /** See crownShape. */
  crown(put, cx, cy, cz, opts) {
    crownShape(put, cx, cy, cz, opts, this.seed);
  }

  /**
   * A giant: a 2×2 trunk, roots flaring out at its foot, a few boughs
   * reaching out partway up with leaves on their ends, and a crown twice the
   * width of anything else in the wood.
   */
  plantGiant(put, x, z, { style, trunk, ground, crown, form = 'spreading' }) {
    const wood = style.wood, leaves = style.leaves;
    const salt = x * 131 + z * 7;
    const h = (a, b) => hash01(x * 17 + a, z * 29 + b, this.seed ^ 0x6b1d);
    // The trunk goes down to each column's own ground, so a giant on a
    // slight slope doesn't stand on stilts.
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const g = Math.min(ground, this.heightAt(x + dx, z + dz));
      for (let y = g; y < ground + trunk; y++) put(x + dx, y, z + dz, wood, false);
    }
    // Roots: a ring round the foot, some a block high, some two.
    const ring = [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]];
    ring.forEach(([dx, dz], i) => {
      const r = h(i, 1);
      if (r < 0.25) return;
      const g = this.heightAt(x + dx, z + dz);
      put(x + dx, g, z + dz, wood, true);
      if (r > 0.7) put(x + dx, g + 1, z + dz, wood, true);
    });
    const cx = x + 1, cz = z + 1;
    const topY = ground + trunk;
    // Boughs, three storeys of them, each running out and rising as it goes,
    // ending in a ball of leaves — so the crown spreads wide and low rather
    // than sitting on a bare pole like a lollipop.
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const levels=form==='spire' ? [[0,topY-15],[1,topY-9],[2,topY-3]]
      : form==='tiered' ? [[0,topY-16],[1,topY-10],[2,topY-4]]
      : [[0,topY-11],[1,topY-7],[2,topY-3]];
    for (const [storey, at] of levels) {
      dirs.forEach(([ux, uz], i) => {
        if (h(storey * 4 + i, 7) < 0.3) return;
        const len = (form==='spire'?3:4) + Math.floor(h(storey * 4 + i, 9) * (form==='spire'?3:4)) - storey;
        // Start from the trunk face on that side.
        const sx = ux > 0 ? x + 1 : ux < 0 ? x : x + (i % 2);
        const sz = uz > 0 ? z + 1 : uz < 0 ? z : z + (i % 2);
        let bx = sx, bz = sz;
        for (let k = 1; k <= len; k++) {
          bx = sx + ux * k; bz = sz + uz * k;
          put(bx, at + Math.floor(k / 2), bz, wood, true);
        }
        this.crown(put, bx + 0.5, at + Math.floor(len / 2) + 1, bz + 0.5, { r: 3.2, below: 1, above: 2, leaves, salt: salt + i + storey * 9 });
      });
    }
    // The trunk runs on up into the crown.
    for (let y = topY; y < topY + 3; y++) {
      for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + dx, y, z + dz, wood, false);
    }
    if(form==='spire') {
      this.crown(put,cx,topY-3,cz,{r:crown+.5,below:5,above:5,leaves,salt});
      this.crown(put,cx,topY+3,cz,{r:crown-.8,below:3,above:5,leaves,salt:salt+17});
      this.crown(put,cx,topY+7,cz,{r:3.5,below:2,above:4,leaves,salt:salt+31});
    } else if(form==='tiered') {
      for(const [dy,r]of [[-7,crown+.5],[-1,crown-1],[5,crown-3]])
        this.crown(put,cx,topY+dy,cz,{r,below:2,above:3,leaves,salt:salt+dy*7});
    } else {
      this.crown(put, cx, topY + 2, cz, { r: crown + 0.5, below: 5, above: 5, leaves, salt });
    }
  }

  /**
   * Recomputes a loaded chunk's surface and biome columns.
   *
   * A saved chunk carries its blocks but not these, and they are cheap to work
   * out again from the seed — cheaper than storing two more arrays per chunk in
   * every save.
   */
  resurface(chunk) {
    const ox = chunk.cx * CHUNK_SIZE, oz = chunk.cz * CHUNK_SIZE;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        // From the blocks rather than the seed: the player may have dug the
        // ground away or piled it up, and the surface is where it is now.
        //
        // Skipping what grows on it, though. The surface is the ground you
        // walk on, and counting a tree would have every wooded column report
        // the top of its canopy — which is where the settlers would then try
        // to walk and where a building would be checked for a roof.
        let h = 0;
        for (let y = chunk.height - 1; y >= 0; y--) {
          const b = chunk.get(lx, y, lz);
          if (b !== 0 && !GROWS_ON_TOP.has(b)) { h = y + 1; break; }
        }
        chunk.surface[lz * CHUNK_SIZE + lx] = h;
        chunk.biomes[lz * CHUNK_SIZE + lx] = this.biomeIndexAt(ox + lx, oz + lz);
      }
    }
  }
}

function seeded(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tuned on the fixed-size generator and carried over unchanged, so an endless
// world is made of the same country the old one was.
const FREQ = 0.045;
const FREQ_DETAIL = 0.12;
const FREQ_RIVER = 0.006;
const RIVER_WIDTH = 0.045;
const RIVER_DEPTH = 6;
/** Where the land over a channel is looked at, for how high its water stands. */
const BESIDE_CHANNEL = [[0, 0], ...[1, 3].flatMap((k) => [[k, 0], [-k, 0], [0, k], [0, -k]])];
/** The worlds whose channels are filled level (`depths`, see theDeep.js). */
export const RIVERS_DEPTHS = 6;
// A shorter, narrower ridge than the river's own — see streamCut. Several
// of these can cross one mountain range, unlike the single river line.
const FREQ_STREAM = 0.05;
const STREAM_WIDTH = 0.05;
const STREAM_DEPTH = 4;
// The bias that keeps the settlement on buildable ground. In blocks now rather
// than a fraction of the map, because an endless map has no fraction to take.
const HOME_RADIUS = 51;
const AIR = 0;
const SNOW_ID = 12, SANDSTONE_ID = 333;
/** Whether a tree of the big countries roots in this top: not in snow or bare rock, and in the desert only in grass. */
const ROOTS_IN = (index, top) => top !== SNOW_ID && top !== SANDSTONE_ID && top !== GRAVEL_ID && !(index === DESERT_INDEX && top !== 1);
const SAND = 6;
const WATER = 11;
const LAVA = 45;
// caveAt's "nothing carved here" answer — distinct from AIR (also 0) so the
// caller can tell "leave the rock alone" apart from "this rock is now open
// air," which a bare falsy check on AIR could not.
const NOT_CARVED = -1;
const RIVERBED = 6;   // sand under the water, the way a bank looks
const SILT = 25;      // the sea's own bed, so it doesn't borrow Sand from the Desert biome
// Requested directly: three times the old 64, so there is genuine room for a
// deep ocean, a 100-block layer of diggable rock, and a mountain that
// actually reaches 70 blocks above the country around it — see SEA_LEVEL and
// every biome's own base/amplitude in config/biomes.js.
const WORLD_HEIGHT = 200;
// Anywhere the blended terrain dips below this floods — see seaLevelAt. Sits
// with roughly a hundred blocks of rock beneath it before bedrock, which is
// the "increase the depth of soil and rock" ask: not a separate constant,
// just what having this much world above y=0 already gives caves to work
// with. Kept under every biome's own floor except the two mountain tiers, so
// ordinary country never floods on its own noise.
const SEA_LEVEL = 100;
// How many blocks above sea level still counts as shore — see fill's own
// beach note.
const BEACH_BAND = 4;
// And how far from the sea it can be. Without this, every dry column within
// BEACH_BAND of sea level was sand wherever it stood — two thirds of all the
// land, measured, mostly plains and birch woods nowhere near water (reported
// directly: "the world is mostly sand. Sand should only occur in deserts or
// beaches next to an ocean").
const BEACH_REACH = 3;
/** Where to look for the sea from a shore column: every way, one to BEACH_REACH out. */
const BEACH_PROBES = [];
for (let r = 1; r <= BEACH_REACH; r++) {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) BEACH_PROBES.push([dx * r, dz * r]);
}
/** The far terrain's cheaper look: just the ring at BEACH_REACH. */
export const FAR_BEACH_PROBES = BEACH_PROBES.slice(-8);
// A small safety floor, not a real limit any biome's own numbers reach any
// more — see WORLD_HEIGHT.
const MIN_HEIGHT = 6;
// A finer, more common field than the mountain ranges' own — see
// flatFactor's own note on why this is tuned to turn up often rather than
// to gate a rare feature. Lower than before: "flat areas of 50 to 100
// blocks" needs a wider characteristic wavelength than the old 0.017 gave.
const FREQ_FLAT = 0.005;
const FLAT_BASE = 0.32;
const FLAT_POWER = 1.6;
// Caves: a narrow band around zero of a 3D field, everywhere, well below the
// surface — see caveAt.
const CAVE_FREQ = 0.06;
const CAVE_FREQ_Y = 0.09;
const CAVE_WIDTH = 0.05;
// How many blocks of solid roof always sit between a cave and the surface.
const CAVE_SURFACE_BUFFER = 6;
// Nor higher than this: a tall mountain's rock is solid above it. Carved
// to the top, a huge peak was holes from its roots to its summit, breaking
// out all over its slopes — twice the land to draw, and phones gave up.
const CAVE_TOP = 120;
// Never carve within this many blocks of bedrock — a cave with no floor
// underneath it is a hole, not a cave.
const CAVE_FLOOR = 3;
// The ring ores (Phase 7c): only below this height, and only this often a
// block of rock — before the "is it on a cave wall" check, which most fail.
const RING_ORE_TOP = 30;
const RING_ORE_CHANCE = 0.0002;
const SUNSTONE_ORE = 191;
// Chests on deep cave floors (Phase 7c): below this height, this often a
// cave floor.
const LOOT_TOP = 60;
const LOOT_CHANCE = 0.00007;
const CHEST = 148;
/** What an old road is laid with (playtest, P9), and what bridges water. */
const ROAD_STONES = { calcada: 209, cobble: 8, gravel: 23 };
export const BRIDGE = 7;
const NIGHTSTONE_ORE = 192;
// Mountains 2's own enormous caverns: the same field, a much wider band, and
// only down in a deep zone well under its peak — see caveAt.
const CAVERN_WIDTH = 0.15;
const CAVERN_Y_MAX = 95;
const CAVERN_LAVA_TOP = 40;
const CAVERN_LAVA_CHANCE = 0.15;
const CAVERN_WATER_CHANCE = 0.2;

/**
 * A tree's size class turned into a trunk and a crown. Tall and towering
 * trees grow a bigger, taller crown to match — a pole with a normal head on
 * it would just look stretched. Shared with a sapling growing up (see
 * duilt/Saplings.js), so a planted tree is the same as a wild one.
 */
export function sizedTree(style, ground, base, size) {
  const canopy = style.canopy ?? 2;
  // A small or normal crown's lowest leaves are a block under the top of
  // its trunk (treeShape), so the trunk is at least LEAF_CLEARANCE + 1.
  const low = LEAF_CLEARANCE + 1;
  if (size === 'small') return { style, trunk: Math.max(low, base - 2), ground, size, canopy: Math.max(1, canopy - (canopy > 1 ? 1 : 0)) };
  if (size === 'normal') return { style, trunk: Math.max(low, base), ground, size, canopy };
  const stretch = size === 'tall' ? 1.5 : 2;
  const crown = canopy + (size === 'tall' ? 1 : 2);
  // A tall crown hangs `below` blocks under the top of its trunk plus one
  // (treeShape's crownShape): a trunk tall enough to keep that clear too.
  const below = Math.round(crown + 0.6);
  return { style, trunk: Math.max(Math.round(base * stretch), LEAF_CLEARANCE + below - 1), ground, size, canopy: crown };
}

/**
 * Lays out one (not giant) tree through `put(x, y, z, block, fillAirOnly)`:
 * the trunk, then the crown. Pure in its arguments, so world generation and
 * a sapling growing up draw exactly the same tree.
 */
export function treeShape(put, x, z, tree, seed) {
  if (tree.form) return formShape(put, x, z, tree, seed, crownShape);
  const { style, trunk, ground } = tree;
  for (let i = 0; i < trunk; i++) put(x, ground + i, z, style.wood, false);

  const topY = ground + trunk;

  if (tree.size === 'tall' || tree.size === 'towering') {
    // A crown in proportion: an egg of leaves, deeper below the top of
    // the trunk the bigger the tree, and a trunk that carries on up into it.
    const r = (tree.canopy ?? 3) + 0.6;
    for (let i = 0; i < 2; i++) put(x, topY + i, z, style.wood, false);
    crownShape(put, x + 0.5, topY + 1, z + 0.5, { r, below: Math.round(r), above: Math.round(r * 0.8), leaves: style.leaves, salt: x * 31 + z }, seed);
    return;
  }

  // A rounded crown rather than a box. Requested directly: leaves "be
  // somehow more rounded instead of sharp cubes." Each layer is a disc, the
  // widest in the middle; the top is a small dome, not one block on a flat
  // lid; and the rim is ragged, a few of its leaves missing, so no two
  // trees are the same square.
  const canopy = tree.canopy ?? style.canopy ?? 2;
  const layers = [[-1, canopy + 0.25], [0, canopy + 0.55], [1, Math.max(1, canopy - 0.35)], [2, canopy > 1 ? 1 : 0]];
  for (const [dy, radius] of layers) {
    const r = Math.floor(radius + 0.5);
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const d2 = dx * dx + dz * dz;
        if (d2 > radius * radius + 0.6) continue;
        const rim = d2 > (radius - 1) * (radius - 1) + 0.6;
        if (rim && (dx || dz) && hash01(x * 31 + dx, z * 17 + dz * 7 + dy * 131, seed ^ 0x3ea7) < 0.18) continue;
        put(x + dx, topY + dy, z + dz, style.leaves, true);
      }
    }
  }
  put(x, topY + 2, z, style.leaves, true);
}

/**
 * A mass of leaves round (cx, cy, cz): a squashed ball, `below` layers deep
 * under the middle and `above` over it, ragged at the rim. cx and cz are in
 * block-edge units, so a 2×2 trunk's crown can sit centred between its four
 * columns.
 */
export function crownShape(put, cx, cy, cz, { r, below, above, leaves, salt }, seed) {
  const R = Math.ceil(r);
  for (let dy = -below; dy <= above; dy++) {
    const t = dy < 0 ? dy / (below + 0.7) : dy / (above + 0.7);
    const layer = r * Math.sqrt(Math.max(0, 1 - t * t));
    if (layer < 0.5) continue;
    for (let bx = Math.floor(cx - R); bx <= Math.ceil(cx + R); bx++) {
      for (let bz = Math.floor(cz - R); bz <= Math.ceil(cz + R); bz++) {
        const ddx = bx + 0.5 - cx, ddz = bz + 0.5 - cz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 > layer * layer) continue;
        const rim = d2 > (layer - 1.1) * (layer - 1.1);
        if (rim && hash01(bx * 13 + salt, bz * 7 + dy * 101, seed ^ 0x3ea7) < 0.22) continue;
        put(bx, cy + dy, bz, leaves, true);
      }
    }
  }
}

/** Wood, leaves and saplings: standing on the ground rather than part of it. */
const GROWS_ON_TOP = new Set([20, ...TRUNK_IDS, ...LEAF_IDS, ...WILD_PLANTS.map((p) => p.id)]);
/** What a fallen log lies down over. */
const GROUND_PLANTS = new Set([WILD_HEMP_ID, 565, 566, 567, ...WILD_PLANTS.map((p) => p.id)]);

export { CHUNK_SIZE, surfaceFor, WORLD_HEIGHT };
