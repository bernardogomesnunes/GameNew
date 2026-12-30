import { BIOMES, BIOME_INDEX } from '../config/biomes.js';
import {
  GOLDEN_TURF, RED_EARTH, GRANITE, MOSSY_GRANITE, OCHRE, CORK_BARK, REEDS, YELLOW_IRIS, WATER_LILY, isWildPlant,
} from '../config/wildLand.js';
import { alike, alikeBiomes } from '../config/alike.js';
import { WILD_WOODS } from '../config/wildWoods.js';
import { hash01 } from './ChunkGen.js';
import { mushroomShape, mushroomWoodAt, springBare, springTop, woodFloor, woodPlant } from './wonders.js';
import { ALENTEJO, ALGARVE, DESERT, HOME, MARSH, MINHO, SINTRA, WOODS } from './countries.js';

/**
 * What stands on the big countries (LAND-2, world/countries.js): what is on top
 * of a column, the rock in a cliff, granite boulders, the plants, the sea caves
 * and arches of the Ochre Coast, and the shapes of the trees.
 *
 * All of it is worked out from the seed and the column, as in ChunkGen, which
 * asks here only for a world made with the big countries.
 */
const GRASS = 1, DIRT = 2, STONE = 3, SAND = 6, SNOW = 12, MARBLE = 17, GRAVEL = 23, CLAY = 24, WHITE_STONE = 235, MOSS = 22, SANDSTONE = 333;
const SEA = 100;
const I = (id) => BIOME_INDEX.get(id);
const PLAINS = I('plains'), OAK = I('forestOak'), BIRCH = I('forestBirch'), DARK = I('forestDark'), GROVE = I('giantGrove'), WET = I('wetland'), DRY = I('desert'),
  M1 = I('mountains1'), M2 = I('mountains2'), OCEAN = I('ocean'), AL = I('alentejo'), SI = I('sintra'), MI = I('minho'), AG = I('algarve');
/** The highest a marsh lies. */
const MARSH_TOP = 104;
/** This far round the start's middle the ground is the home meadow, whatever country it is in. */
const MEADOW = 46;

const ease = (v) => { const t = v < 0 ? 0 : v > 1 ? 1 : v; return t * t * (3 - 2 * t); };

/** Which biome a dry column is, before the sea has its say. `map` is the BiomeMap. */
export function wildBiome(map, x, z, massif) {
  const form = map.shaped, countries = form.countries;
  // From land 4 a wood asks how high the land is, which asks this: ChunkGen.biomeIndexAt lays it on after.
  if (!form.natural && mushroomWoodAt(form, x, z)) return DARK;
  const nearHome = Math.hypot(x - map.centreX, z - map.centreZ);
  const kind = nearHome < MEADOW ? HOME : countries.at(x, z);
  if (massif) {
    const share = Math.min(1, Math.max(0, (massif.ridge - 0.12) / 0.55)) * massif.influence;
    if (share > 0.42 + 0.12 * countries.small(x * 0.05, z * 0.05)) return massif.ridge > 0.8 ? M2 : M1;
  }
  // Woods and clearings inside a country, about 300 blocks across.
  const wet = (map.wet(x * 0.0034, z * 0.0034) + 1) / 2 + 0.05 * countries.small(x * 0.04 + 9, z * 0.04);
  switch (kind) {
    case ALENTEJO: return AL;
    case SINTRA: return wet > 0.86 ? GROVE : wet < 0.26 ? DARK : SI;
    case MINHO: return wet > 0.7 ? OAK : wet < 0.1 ? BIRCH : MI;
    case ALGARVE: return AG;
    case WOODS: {
      if (wet > 0.8) return GROVE;
      if (wet > 0.44) return OAK;
      if (wet > 0.4) return PLAINS;
      return map.temp(x * 0.004, z * 0.004) + 0.12 * countries.small(x * 0.04 + 19, z * 0.04) > 0 ? BIRCH : DARK;
    }
    case DESERT: return DRY;
    case MARSH: return WET;
    default: return nearHome < MEADOW ? PLAINS : wet > 0.62 ? OAK : wet < 0.32 ? BIRCH : PLAINS;
  }
}

/** A marsh up on a hill is the country round it. */
export function dryBiome(index, h) {
  return index === WET && h > MARSH_TOP ? PLAINS : index;
}

const SURFACES = alike(BIOMES.map((b, i) => (i === M1 || i === M2 ? { top: GRANITE, under: GRANITE, depth: 3, rock: STONE } : b.surface)));
/** What a biome is made of here: the mountains are granite, everything else as config/biomes.js says. */
export function wildSurface(index) {
  return SURFACES[index];
}

/** The block on top of dry ground at x, z. */
export function wildTop(gen, x, z, index, h) {
  const c = gen.shaped.countries, spring = springTop(gen.shaped, x, z);
  if (spring) return spring;
  const wood = index === DARK && mushroomWoodAt(gen.shaped, x, z);
  if (wood) return woodFloor(wood, x, z);
  if (index === M2 || index === M1) {
    const n = c.small(x * 0.03 + 40, z * 0.03), m = c.small(x * 0.11 + 40, z * 0.11);
    if (h > 150 + 9 * n + 3 * m) return SNOW;
    // Turf climbs the slopes and thins out to rock.
    return h < 136 + 16 * n + 5 * m ? (h < 118 + 6 * m ? GRASS : MOSS) : m > 0.5 ? GRAVEL : GRANITE;
  }
  if (index === AG || index === AL) {
    // Dry grass, with green in the hollows and bare red earth on the rises.
    const n = c.small(x * 0.013 + 70, z * 0.013) + 0.35 * c.small(x * 0.05 + 70, z * 0.05);
    if (index === AG) return n > 0.62 ? RED_EARTH : n < -0.28 ? GRASS : GOLDEN_TURF;
    return n > 0.72 ? RED_EARTH : n < -0.72 ? GRASS : GOLDEN_TURF;
  }
  if (index === SI) {
    const n = c.small(x * 0.02 + 110, z * 0.02) + 0.4 * c.small(x * 0.09 + 110, z * 0.09);
    return n > 0.5 ? MOSS : BIOMES[index].surface.top;
  }
  if (index === DRY) {
    // Sand, bare rock on the tables, and green by the water.
    if (nearWater(gen, x, z)) return GRASS;
    return h > 116 && c.small(x * 0.04 + 130, z * 0.04) > -0.2 ? SANDSTONE : SAND;
  }
  if (index === WET) {
    const n = c.small(x * 0.03 + 150, z * 0.03) + 0.4 * c.small(x * 0.12 + 150, z * 0.12);
    return h <= SEA + 1 && n > -0.1 ? CLAY : n > 0.35 ? MOSS : GRASS;
  }
  if (index === GROVE || index === DARK || index === BIRCH) {
    // Moss in the damp places.
    const n = c.small(x * 0.024 + 170, z * 0.024) + 0.4 * c.small(x * 0.1 + 170, z * 0.1);
    if (n > (index === BIRCH ? 0.75 : 0.45)) return MOSS;
  }
  return BIOMES[index].surface.top;
}

/** Whether a river, a lake or a pool is within five blocks: where a desert turns green. */
function nearWater(gen, x, z) {
  for (const [dx, dz] of BY_WATER) if (gen.shaped.waterAt(x + dx, z + dz)) return true;
  return false;
}
const BY_WATER = [[5, 0], [-5, 0], [0, 5], [0, -5], [3, 3], [3, -3], [-3, 3], [-3, -3], [2, 0], [-2, 0], [0, 2], [0, -2]];

/** The rock of a cliff face or a field wall in the country at x, z. */
export function wildRock(gen, x, y, z, index) {
  if (index === AG || (index !== M1 && index !== M2 && gen.shaped.countries.at(x, z) === ALGARVE)) {
    // Beds of ochre with a pale one now and then, all leaning a little.
    const bed = Math.floor(y + 2.2 * gen.shaped.countries.small(x * 0.02, z * 0.02));
    const r = hash01(bed, 3, gen.seed ^ 0x6f11);
    return r < 0.16 ? WHITE_STONE : r < 0.3 ? SANDSTONE : OCHRE;
  }
  if (index === DRY) {
    // The desert's tables: thin beds of sandstone, red and pale.
    const r = hash01(Math.floor(y + 1.5 * gen.shaped.countries.small(x * 0.03, z * 0.03)), 5, gen.seed ^ 0x6f13);
    return r < 0.22 ? RED_EARTH : r < 0.42 ? OCHRE : r < 0.5 ? WHITE_STONE : SANDSTONE;
  }
  const r = hash01(x * 5 + y, z * 7 - y, gen.seed ^ 0x6f12);
  if (index === SI) return r < 0.35 ? MOSSY_GRANITE : GRANITE;
  if (index === AL) return r < 0.1 ? MARBLE : GRANITE;
  return r < 0.07 ? STONE : GRANITE;
}

/** Whether the country's own rock shows here and not the ordinary bands: near the top, or in the Ochre Coast. */
export function wildShell(index, h, y) {
  return index === AG ? y > 84 && y > h - 30 : index === DRY ? y > h - 20 : (index === M1 || index === M2) && y > h - 9;
}

// ---- plants --------------------------------------------------------------------

/** How far from the start's middle the first plot is left nearly bare, to build on. */
const PLOT = 19;

/** The plant on a dry column with this top, or 0. */
export function wildPlant(gen, x, z, index, h, top) {
  if (springBare(gen.shaped, x, z)) return 0;
  const wood = index === DARK && mushroomWoodAt(gen.shaped, x, z);
  if (wood) return woodPlant(wood, x, z);
  const c = gen.shaped.countries, seed = gen.seed;
  const plot = Math.max(Math.abs(x - gen.biomes.centreX), Math.abs(z - gen.biomes.centreZ)) <= PLOT;
  let roll = hash01(x, z, seed ^ 0x71c1);
  // At the water's edge.
  if (h <= SEA + 40 && c.small(x * 0.06 + 210, z * 0.06) > -0.1 && top !== SAND) {
    for (let q = 0; q < 4; q++) {
      const wx = x + (q === 0 ? 1 : q === 1 ? -1 : 0), wz = z + (q === 2 ? 1 : q === 3 ? -1 : 0);
      const level = gen.shaped.waterAt(wx, wz);
      if (level && h - level <= 1 && hash01(x, z, seed ^ 0x71c2) < 0.5) return c.small(x * 0.05 + 230, z * 0.05) > 0.3 ? YELLOW_IRIS : REEDS;
    }
  }
  const plants = WOODS_OF[index]?.plants ?? BIOMES[index].plants;
  if (!plants) return 0;
  if (plot) roll *= 7;
  for (let k = 0; k < plants.length; k++) {
    const p = plants[k];
    if (!p.on.includes(top)) continue;
    const n = c.small(x * 0.019 + p.block * 13, z * 0.019 - p.block * 7);
    const chance = p.base + (p.dense - p.base) * ease((n - p.patch) / 0.22);
    if (roll < chance) return p.block;
    roll -= chance;
  }
  return 0;
}
/** config/wildWoods.js by the biome's number. */
const WOODS_OF = alikeBiomes(BIOMES.map((b) => WILD_WOODS[b.id] ?? {}));

/** The water lily on still water at x, z whose surface is at `level`, over a bed at h, or 0. */
export function wildLily(gen, x, z, index, h, level) {
  if (index === OCEAN || index === DRY || level - h > 3 || springBare(gen.shaped, x, z)) return 0;
  const n = gen.shaped.countries.small(x * 0.045 + 250, z * 0.045);
  return hash01(x, z, gen.seed ^ 0x71c3) < (index === WET ? 0.3 * ease((n + 0.1) / 0.4) : 0.22 * ease((n - 0.35) / 0.3)) ? WATER_LILY : 0;
}

/** A biome's trees here: its richer woods where it has them. */
export function woodsOf(index) { return WOODS_OF[index]?.trees ?? BIOMES[index].trees; }
/** The highest one of them stands, or null. */
export function treeLine(index) { return WOODS_OF[index]?.treeMaxHeight ?? BIOMES[index].treeMaxHeight ?? null; }

// ---- bushes --------------------------------------------------------------------

const BUSH = 6;
/** Puts the bushes of a chunk down: a low round of leaves under and between the trees. */
export function stampBushes(gen, chunk, size) {
  const ox = chunk.cx * size, oz = chunk.cz * size;
  for (let i = Math.floor((ox - 2) / BUSH); i <= Math.floor((ox + size + 1) / BUSH); i++) for (let j = Math.floor((oz - 2) / BUSH); j <= Math.floor((oz + size + 1) / BUSH); j++) {
    const roll = hash01(i, j, gen.seed ^ 0x76a1);
    if (roll >= 0.4) continue;
    const x = i * BUSH + Math.floor(hash01(i, j, gen.seed ^ 0x76a2) * BUSH), z = j * BUSH + Math.floor(hash01(i, j, gen.seed ^ 0x76a3) * BUSH);
    const bush = WOODS_OF[gen.biomeIndexAt(x, z)]?.bush;
    if (!bush || roll * 10 >= bush[1] || Math.max(Math.abs(x - gen.biomes.centreX), Math.abs(z - gen.biomes.centreZ)) < CLEAR_OF_HOME || gen.keptClear(x, z, 2)) continue;
    const y = gen.heightAt(x, z), r = 0.9 + 1.1 * hash01(i, j, gen.seed ^ 0x76a4), tall = r > 1.4 ? 2 : 1;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let k = 0; k < tall; k++) {
      const lx = x + dx - ox, lz = z + dz - oz, d = Math.hypot(dx, dz);
      if (lx < 0 || lz < 0 || lx >= size || lz >= size || d > r - k * 0.8 + 0.25 * (hash01(x + dx, z + dz, gen.seed ^ 0x76a5) - 0.5)) continue;
      const g = chunk.surface[lz * size + lx];
      if (Math.abs(g - y) > 1 || gen.waterLevelAt(x + dx, z + dz)) continue;
      const was = chunk.get(lx, g + k, lz);
      if (was === 0 || isWildPlant(was)) chunk.set(lx, g + k, lz, bush[0]);
    }
  }
}

// ---- boulders ------------------------------------------------------------------

const CELL = 13;
export const BOULDER_REACH = 4;
const BOULDERS = { [SI]: 0.42, [OAK]: 0.06, [GROVE]: 0.12, [MI]: 0.1, [AL]: 0.09, [M1]: 0.3, [M2]: 0.2, [DARK]: 0.2 };
/** No boulder this close to the start's middle. */
const CLEAR_OF_HOME = 30;

/** The boulder of one CELL of land, or null: { x, z, y, r, tall, moss }. */
function boulderOf(gen, i, j) {
  const all = gen.boulders ??= new Map(), key = i * 65536 + j;
  let b = all.get(key);
  if (b !== undefined) return b;
  b = null;
  const roll = hash01(i, j, gen.seed ^ 0x72a1);
  if (roll < 0.42) {
    const x = i * CELL + 3 + Math.floor(hash01(i, j, gen.seed ^ 0x72a2) * (CELL - 6)), z = j * CELL + 3 + Math.floor(hash01(i, j, gen.seed ^ 0x72a3) * (CELL - 6));
    const index = gen.biomeIndexAt(x, z);
    if (roll < (BOULDERS[index] ?? 0) && Math.max(Math.abs(x - gen.biomes.centreX), Math.abs(z - gen.biomes.centreZ)) > CLEAR_OF_HOME
      && !gen.waterLevelAt(x, z) && !gen.keptClear(x, z, 4)) {
      const big = hash01(i, j, gen.seed ^ 0x72a4), r = 1.1 + 2.3 * big * big;
      b = { x, z, y: gen.heightAt(x, z), r, tall: r * (0.7 + 0.5 * hash01(i, j, gen.seed ^ 0x72a5)), moss: index === SI || index === DARK || (index === MI && big > 0.5) };
    }
  }
  if (all.size > 20000) all.clear();
  all.set(key, b);
  return b;
}

/** How high the boulders stand over the ground's own level at x, z: the first cell over them, or 0. */
export function boulderTop(gen, x, z) {
  let top = 0;
  for (let i = Math.floor((x - BOULDER_REACH) / CELL); i <= Math.floor((x + BOULDER_REACH) / CELL); i++) {
    for (let j = Math.floor((z - BOULDER_REACH) / CELL); j <= Math.floor((z + BOULDER_REACH) / CELL); j++) {
      const b = boulderOf(gen, i, j);
      if (!b) continue;
      const wob = 1 + 0.22 * (hash01(x, z, gen.seed ^ 0x72b1) - 0.5), d = Math.hypot(x - b.x, z - b.z) / (b.r * wob);
      if (d >= 1) continue;
      const t = Math.round(b.y - 0.4 + b.tall * Math.sqrt(1 - d * d));
      if (t > top && t > b.y) top = t;
    }
  }
  return top;
}

/** Puts the boulders of a chunk down. */
export function stampBoulders(gen, chunk, size) {
  const ox = chunk.cx * size, oz = chunk.cz * size;
  for (let lx = 0; lx < size; lx++) for (let lz = 0; lz < size; lz++) {
    const x = ox + lx, z = oz + lz, top = boulderTop(gen, x, z), at = lz * size + lx, ground = chunk.surface[at];
    if (top <= ground || top - ground > 7) continue;
    const mossy = MOSSED.has(BIOMES[chunk.biomes[at]].id);
    for (let y = ground - 1; y < top; y++) chunk.set(lx, y, lz, y === top - 1 && mossy ? MOSSY_GRANITE : GRANITE);
    chunk.surface[at] = top;
  }
}
const MOSSED = new Set(['sintra', 'forestDark']);

// ---- the sea's caves -----------------------------------------------------------

/**
 * How high the hollow under a cliff of the Ochre Coast goes at x, z: its first
 * solid block, or 0 where there is none. It starts at the sea's bed, so the sea
 * runs in: a cave, or an arch where it comes out on the other side.
 */
export function seaHollow(gen, x, z, h) {
  if (h < SEA + 7 || h > SEA + 24) return 0;
  const f = gen.shaped, c = f.countries;
  const n = Math.abs(c.small(x * 0.034 + 400, z * 0.034));
  if (n > 0.15 || f.countries.shape(x, z).algarve < 0.5) return 0;
  // Only within reach of the open sea.
  let sea = false;
  for (let k = 0; k < 8 && !sea; k++) sea = f.isSea(x + REACH[k][0], z + REACH[k][1]);
  if (!sea) return 0;
  return Math.min(h - 4, SEA + 1 + Math.round(8 * Math.sqrt(1 - n / 0.15)));
}
const REACH = [[6, 0], [-6, 0], [0, 6], [0, -6], [10, 0], [-10, 0], [0, 10], [0, -10]];

// ---- trees ---------------------------------------------------------------------

/** Which of a biome's trees stands at x, z: one of its `kinds`, or its only one. */
export function treeKind(style, x, z, seed) {
  if (!style?.kinds) return style;
  let roll = hash01(x, z, seed ^ 0x73c1);
  for (const k of style.kinds) if ((roll -= k.share) < 0) return withChance(k, style);
  return withChance(style.kinds[0], style);
}
const whole = new Map();
function withChance(kind, style) {
  if (!whole.has(kind)) whole.set(kind, { ...kind, chance: style.chance, giants: kind.form ? 0 : style.giants });
  return whole.get(kind);
}

/** How thick the trees stand here, against the biome's own chance: groves, and open fields between them. */
const GROVES = {
  alentejo: [0.12, 2.6], algarve: [0.1, 2.2], minho: [0.05, 2.6], sintra: [0.35, 1],
  plains: [0.3, 2.2], forestOak: [0.12, 1.15], forestBirch: [0.2, 1.1], forestDark: [0.4, 1.1], wetland: [0.2, 2], mountains1: [0.05, 1.5], mountains2: [0.05, 1.5],
};
export function grove(gen, x, z, biome) {
  const g = GROVES[biome.id];
  if (!g) return 1;
  const c = gen.shaped.countries, n = c.small(x * 0.009 + 500, z * 0.009) + 0.3 * c.small(x * 0.03 + 500, z * 0.03);
  return g[0] + (g[1] - g[0]) * ease((n + 0.15) / 0.7);
}

/** A tree with a shape of its own (a cork oak, a pine, a fir, a palm, a willow and so on), sized: what sizedTree is to the rest. */
export function formTree(style, ground, base, roll) {
  const big = roll < 0.25 ? -1 : roll < 0.75 ? 0 : 1;
  const trunk = style.form === 'fir' || style.form === 'palm' || style.form === 'willow' ? base : style.form === 'olive' ? 4 : style.form === 'cypress' ? base : Math.max(5, base + (style.form === 'pine' ? big * 2 : 0));
  const canopy = style.form === 'cypress' ? 1 : style.form === 'fir' ? (base > 12 ? 4 : 3) : Math.max(2, (style.canopy ?? 3) + big * (STEADY.has(style.form) ? 0 : 1));
  return { style, trunk, ground, size: 'normal', form: style.form, canopy };
}

const STEADY = new Set(['olive', 'palm', 'willow']);

/** How wide and deep one's leaves are, for the far view. */
export function formCrown(tree) {
  if (tree.form === 'mushroom') return { r: tree.canopy + 0.2, below: 0, above: tree.canopy > 4.5 ? 3 : 2 };
  if (tree.form === 'cypress') return { r: 1.2, below: tree.trunk - 1, above: 2 };
  if (tree.form === 'pine') return { r: tree.canopy + 0.6, below: 0.6, above: 2.2 };
  if (tree.form === 'fir') return { r: tree.canopy - 0.4, below: tree.trunk - 3, above: 2 };
  if (tree.form === 'palm') return { r: 2.6, below: 0.4, above: 1 };
  if (tree.form === 'willow') return { r: tree.canopy + 1, below: 2.4, above: 2.6 };
  if (tree.form === 'cork' || tree.form === 'oak') return { r: tree.canopy + 0.8, below: 0.8, above: 3 };
  return { r: tree.canopy + 0.8, below: 0.5, above: 2.6 };
}

/** Lays one out, as treeShape does. */
export function formShape(put, x, z, tree, seed, crown) {
  if (tree.form === 'mushroom') return mushroomShape(put, x, z, tree);
  const { style, trunk, ground, form, canopy } = tree, top = ground + trunk, salt = x * 31 + z * 17;
  const roll = (n) => hash01(x * 13 + n, z * 19 - n, seed ^ 0x74d1);
  if (form === 'cypress') {
    put(x, ground, z, style.wood, false);
    for (let y = ground + 1; y < top + 2; y++) {
      const t = (y - ground) / (trunk + 2);
      put(x, y, z, y < top - 2 ? style.wood : style.leaves, false);
      if (t > 0.86) continue;
      for (const [dx, dz] of SIDES) put(x + dx, y, z + dz, style.leaves, true);
      if (t > 0.18 && t < 0.55) for (const [dx, dz] of CORNERS) if (hash01(x + dx * 3 + y, z + dz * 5, seed) < 0.55) put(x + dx, y, z + dz, style.leaves, true);
    }
    put(x, top + 2, z, style.leaves, true);
    return;
  }
  if (form === 'fir') {
    // Skirts of needles one over another, each narrower than the one under it.
    for (let i = 0; i < trunk; i++) put(x, ground + i, z, style.wood, false);
    const from = ground + 2, high = trunk;
    for (let y = from; y <= top + 1; y++) {
      const t = (y - from) / high, step = (top + 1 - y) % 3, r = Math.max(0.4, (canopy + 0.5) * (1 - t) * (step === 0 ? 0.62 : step === 1 ? 0.84 : 1.08));
      const R = Math.ceil(r);
      for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
        const d = dx * dx + dz * dz;
        if (d > r * r + 0.3 || (y < top && !dx && !dz)) continue;
        if (d > (r - 1) * (r - 1) && d > 1 && hash01(x * 7 + dx * 3 + y * 11, z * 5 + dz * 13, seed ^ 0x74d2) < 0.2) continue;
        put(x + dx, y, z + dz, style.leaves, true);
      }
    }
    put(x, top + 2, z, style.leaves, true);
    return;
  }
  if (form === 'palm') {
    // A trunk that leans once or twice on its way up, and long fronds that arch and hang.
    const [lx, lz] = SIDES[Math.floor(roll(1) * 4)], bend = Math.round(trunk * (0.35 + 0.2 * roll(2))), bend2 = roll(3) < 0.5 ? trunk - 2 : 99;
    let px = x, pz = z;
    for (let i = 0; i < trunk; i++) {
      if (i === bend || i === bend2) { px += lx; pz += lz; put(px, ground + i - 1, pz, style.wood, false); }
      put(px, ground + i, pz, style.wood, false);
    }
    put(px, top, pz, style.leaves, true); put(px, top + 1, pz, style.leaves, true);
    for (const [dx, dz] of SIDES) { put(px + dx, top + 1, pz + dz, style.leaves, true); put(px + dx * 2, top + 1, pz + dz * 2, style.leaves, true); put(px + dx * 3, top, pz + dz * 3, style.leaves, true); if (roll(dx + 5 * dz + 9) < 0.7) put(px + dx * 3, top - 1, pz + dz * 3, style.leaves, true); }
    for (const [dx, dz] of CORNERS) { put(px + dx, top, pz + dz, style.leaves, true); put(px + dx * 2, top, pz + dz * 2, style.leaves, true); if (roll(dx + 5 * dz + 29) < 0.7) put(px + dx * 2, top - 1, pz + dz * 2, style.leaves, true); }
    return;
  }
  if (form === 'willow') {
    // A round head with long curtains of leaves down to a person's height.
    for (let i = 0; i < trunk + 1; i++) put(x, ground + i, z, style.wood, false);
    const r = canopy + 0.8, R = Math.ceil(r);
    crown(put, x + 0.5, top + 1, z + 0.5, { r, below: 1, above: 2, leaves: style.leaves, salt }, seed);
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > r || d < r - 1.5) continue;
      const long = Math.floor(hash01(x * 3 + dx, z * 3 + dz, seed ^ 0x74d3) * (trunk + 1)) - 1;
      for (let k = 0; k < long; k++) put(x + dx, top - 1 - k, z + dz, style.leaves, true);
    }
    return;
  }
  const bare = form === 'cork' ? Math.min(3, trunk - 2) : 0;
  for (let i = 0; i < trunk; i++) put(x, ground + i, z, form === 'cork' && i >= bare ? CORK_BARK : style.wood, false);
  const wood = form === 'cork' ? CORK_BARK : style.wood;
  if (form === 'pine') {
    // Boughs like the ribs of an umbrella, and a flat crown on them.
    SIDES.forEach(([dx, dz], i) => { for (let k = 1; k <= canopy - 2; k++) if (roll(i) < 0.8) put(x + dx * k, top - 1 + (k > 1 ? 1 : 0), z + dz * k, wood, true); });
    put(x, top, z, wood, false);
    crown(put, x + 0.5, top + 1, z + 0.5, { r: canopy + 0.7, below: 0, above: 2, leaves: style.leaves, salt }, seed);
    return;
  }
  if (form === 'olive') {
    // Leaning, with a second stem.
    const [dx, dz] = SIDES[Math.floor(roll(1) * 4)];
    put(x + dx, top - 1, z + dz, wood, true); put(x + dx, top, z + dz, wood, true);
    crown(put, x + dx * 0.8 + 0.5, top + 1, z + dz * 0.8 + 0.5, { r: canopy + 0.6, below: 0, above: 2, leaves: style.leaves, salt }, seed);
    crown(put, x - dx + 0.5, top, z - dz + 0.5, { r: canopy - 0.2, below: 0, above: 2, leaves: style.leaves, salt: salt + 5 }, seed);
    return;
  }
  // A cork oak, or an old broad oak: two or three heavy boughs, each with a low wide head of leaves.
  const first = Math.floor(roll(2) * 4);
  for (let b = 0; b < 3; b++) {
    if (b === 2 && roll(3) < 0.4) continue;
    const [dx, dz] = SIDES[(first + b * (b === 2 ? 1 : 2) - (b === 2 ? 1 : 0)) & 3], len = Math.max(1, Math.round(canopy * 0.5));
    for (let k = 1; k <= len; k++) put(x + dx * k, top - 1 + Math.floor((k + 1) / 2), z + dz * k, wood, true);
    crown(put, x + dx * len + 0.5, top + 1 + (b & 1), z + dz * len + 0.5, { r: canopy * 0.72 + 0.5, below: 1, above: 2, leaves: style.leaves, salt: salt + b * 11 }, seed);
  }
  crown(put, x + 0.5, top + 2, z + 0.5, { r: canopy * 0.7, below: 1, above: 2, leaves: style.leaves, salt: salt + 77 }, seed);
}
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]], CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
export const WILD_INDEX = { DRY, PLAINS, OAK, BIRCH, DARK, GROVE, WET, M1, M2, AL, SI, MI, AG };
