import { hash01, sizedTree } from './ChunkGen.js';
import { landmarksFor } from './landmarks.js';
import { landmarksNear } from './wildPlaces.js';
import { roadArrivals, roadAt } from './roads.js';
import { formTree } from './wildGen.js';
import { ALENTEJO, ALGARVE, DESERT, HOME, MARSH, MINHO, SINTRA, WOODS } from './countries.js';
import {
  GOLDEN_TURF, RED_EARTH, GRANITE, MOSSY_GRANITE, CORK_LEAVES, CORK_TRUNK, OLIVE_LEAVES, PINE_LOG, PINE_NEEDLES,
  FERN, TALL_GRASS, GOLDEN_GRASS, POPPIES, LAVENDER, DAISIES, BROOM, HYDRANGEA, AGAVE, ROCKROSE, SUNFLOWER, VINE_ROW,
  BLUEBELLS, FOXGLOVE, DAFFODILS, YELLOW_IRIS, PRICKLY_PEAR, ALOE, DRY_BUSH, PALM_LOG, PALM_FRONDS, WILLOW_LEAVES,
} from '../config/wildLand.js';

/**
 * The grounds round the places somebody built (LAND-2; owner, 30 December:
 * "buildings should be more inserted in the landscape with paths and change in
 * trees around"). Before, each stood on a square of dirt cut out of the wood.
 *
 * Here every place has a plan: the ground eased up to its floor, a worn path from
 * where the road arrives to its door, and what its people would have planted or
 * cut down: an orchard at the hermit's, stumps round a camp, cypresses up to a
 * temple, vineyards and fields under a city's walls. What it is made of follows
 * the country it stands in (world/countries.js).
 *
 * A plan is worked out from the seed the first time a column near it is asked
 * about, so every chunk and the far view get the same. Only in the land with the
 * big countries: older worlds keep their places as they were.
 */
const GRASS = 1, DIRT = 2, WOOD = 4, LEAVES = 5, SAND = 6, COBBLE = 8, MOSS = 22, GRAVEL = 23, WHITE_WOOD = 41, WHITE_LEAVES = 42,
  DARK_WOOD = 43, FARMLAND = 21, DARK_MOSS = 46, WHITE_STONE = 235, COBBLE_WALL = 161, SAND_PATH = 335, SANDSTONE = 333, WOOD_PLANKS = 7, MARBLE = 17;

/** How far a plan reaches past a place's own footprint. */
const REACH = { city: 34, ruined_city: 26, ruined_temple: 28, hermit: 20, outpost: 18, tribe: 14 };
const REACH_ELSE = 16;
/** Past a building's wall the ground may rise or fall by a block for each block out, as far as this. */
const EASE = 5;

const OAK = { trunk: [5, 8], canopy: 3, wood: WOOD, leaves: LEAVES }, DARK = { trunk: [6, 9], canopy: 2, wood: DARK_WOOD, leaves: 44 };
const OLIVE = { form: 'olive', trunk: [4, 5], canopy: 2, wood: WOOD, leaves: OLIVE_LEAVES }, ALMOND = { trunk: [4, 5], canopy: 2, wood: WHITE_WOOD, leaves: WHITE_LEAVES };
const PINE = { form: 'pine', trunk: [8, 11], canopy: 4, wood: PINE_LOG, leaves: PINE_NEEDLES }, CORK = { form: 'cork', trunk: [4, 6], canopy: 4, wood: CORK_TRUNK, leaves: CORK_LEAVES };
const CYPRESS = { form: 'cypress', trunk: [8, 11], canopy: 1, wood: PINE_LOG, leaves: PINE_NEEDLES };

const PALM = { form: 'palm', trunk: [6, 9], canopy: 3, wood: PALM_LOG, leaves: PALM_FRONDS }, WILLOW = { form: 'willow', trunk: [5, 6], canopy: 3, wood: WOOD, leaves: WILLOW_LEAVES };

/** What people build and plant with in each country: a path's blocks, a garden's tree and flowers, a big shade tree, a low wall. */
const WAYS = {
  [HOME]: { path: [DIRT, DIRT, GRAVEL, COBBLE], tree: ALMOND, shade: OAK, flowers: [DAISIES, POPPIES, LAVENDER], field: [SUNFLOWER, GOLDEN_GRASS, VINE_ROW], wall: COBBLE_WALL, wild: TALL_GRASS, rock: COBBLE },
  [ALENTEJO]: { path: [RED_EARTH, RED_EARTH, SAND_PATH], tree: OLIVE, shade: CORK, flowers: [LAVENDER, POPPIES, ROCKROSE], field: [GOLDEN_GRASS, SUNFLOWER, VINE_ROW], wall: COBBLE_WALL, wild: GOLDEN_GRASS, rock: GRANITE },
  [SINTRA]: { path: [GRAVEL, COBBLE, GRAVEL, MOSSY_GRANITE], tree: OAK, shade: DARK, flowers: [HYDRANGEA, FERN, HYDRANGEA], field: [VINE_ROW, HYDRANGEA, FERN], wall: COBBLE_WALL, wild: FERN, rock: MOSSY_GRANITE },
  [MINHO]: { path: [GRANITE, GRAVEL, DIRT, GRANITE], tree: OAK, shade: OAK, flowers: [HYDRANGEA, DAISIES, HYDRANGEA], field: [VINE_ROW, VINE_ROW, SUNFLOWER], wall: COBBLE_WALL, wild: TALL_GRASS, rock: GRANITE },
  [ALGARVE]: { path: [SAND_PATH, SAND_PATH, SAND], tree: ALMOND, shade: PINE, flowers: [AGAVE, ROCKROSE, LAVENDER], field: [VINE_ROW, GOLDEN_GRASS, LAVENDER], wall: COBBLE_WALL, wild: GOLDEN_GRASS, rock: WHITE_STONE },
  [WOODS]: { path: [DIRT, DIRT, GRAVEL], tree: ALMOND, shade: OAK, flowers: [BLUEBELLS, FOXGLOVE, DAFFODILS], field: [TALL_GRASS, SUNFLOWER, DAISIES], wall: COBBLE_WALL, wild: FERN, rock: COBBLE },
  [DESERT]: { path: [SANDSTONE, SAND_PATH, SAND_PATH], tree: PALM, shade: PALM, flowers: [ALOE, PRICKLY_PEAR, ALOE], field: [GOLDEN_GRASS, PRICKLY_PEAR, GOLDEN_GRASS], wall: COBBLE_WALL, wild: DRY_BUSH, rock: SANDSTONE },
  [MARSH]: { path: [WOOD_PLANKS, DIRT, GRAVEL], tree: WILLOW, shade: WILLOW, flowers: [YELLOW_IRIS, DAFFODILS, YELLOW_IRIS], field: [TALL_GRASS, YELLOW_IRIS, TALL_GRASS], wall: COBBLE_WALL, wild: TALL_GRASS, rock: MOSSY_GRANITE },
};
const at = (x, z) => x * 65536 + z;

/** The country the ground at x, z is in: its ways of building. */
export function waysAt(gen, x, z) {
  return WAYS[gen.shaped.countries.at(x, z)];
}

/** What a road is laid with here (roads.js roadBlock): white setts in the south, granite in the north, sand and earth on the plains. */
export function roadStones(gen, x, z) {
  return STONES[gen.shaped.countries.at(x, z)];
}
const STONES = {
  [HOME]: { calcada: 209, cobble: COBBLE, gravel: GRAVEL },
  [ALENTEJO]: { calcada: SAND_PATH, cobble: RED_EARTH, gravel: GRAVEL },
  [SINTRA]: { calcada: GRANITE, cobble: MOSSY_GRANITE, gravel: GRAVEL },
  [MINHO]: { calcada: GRANITE, cobble: COBBLE, gravel: GRAVEL },
  [ALGARVE]: { calcada: 209, cobble: SAND_PATH, gravel: SAND },
  [WOODS]: { calcada: COBBLE, cobble: DIRT, gravel: GRAVEL },
  [DESERT]: { calcada: SANDSTONE, cobble: SAND_PATH, gravel: SAND },
  [MARSH]: { calcada: MOSSY_GRANITE, cobble: WOOD_PLANKS, gravel: GRAVEL },
};

/** The tree that lines a road here, by what the road leads to. */
export function avenueTree(gen, x, z, kind) {
  const c = gen.shaped.countries.at(x, z);
  if (c === DESERT) return PALM;
  if (c === MARSH) return WILLOW;
  if (kind === 'ruined_temple' || kind === 'monument' || kind === 'gate' || kind === 'city') return CYPRESS;
  return c === ALENTEJO ? (hash01(x, z, 0x81a1) < 0.6 ? OLIVE : CORK) : c === ALGARVE ? (hash01(x, z, 0x81a1) < 0.6 ? ALMOND : PINE) : OAK;
}

/** One tree of a style, standing on `ground`, sized from where it is. */
export function plantedTree(gen, x, z, style, ground, small = true) {
  const [lo, hi] = style.trunk, base = lo + Math.floor(hash01(x, z, gen.seed ^ 0x81b1) * (hi - lo + 1));
  return style.form ? formTree(style, ground, base, hash01(x, z, gen.seed ^ 0x81b2)) : sizedTree(style, ground, base, small ? 'normal' : 'tall');
}

// ---- which plan --------------------------------------------------------------

const BUCKET = 6;
/** The places whose reach touches the bucket x, z is in, with how far each reaches, or none. */
function placesNear(gen, x, z) {
  if (gen.shaped?.natural) return wildPlacesNear(gen, x, z);
  let all = gen.groundsNear;
  if (!all) {
    all = gen.groundsNear = new Map();
    gen.grounds = new Map();
    for (const lm of landmarksFor(gen)) {
      if (lm.kind === 'kingdom' || lm.emerging || lm.wonder) continue;
      const r = lm.half + (REACH[lm.kind] ?? REACH_ELSE);
      for (let i = (lm.x - r) >> BUCKET; i <= (lm.x + r) >> BUCKET; i++) for (let j = (lm.z - r) >> BUCKET; j <= (lm.z + r) >> BUCKET; j++) {
        const key = at(i, j);
        if (!all.has(key)) all.set(key, []);
        all.get(key).push([lm, r]);
      }
    }
  }
  return all.get(at(x >> BUCKET, z >> BUCKET));
}

/** The same where the places have no list (LAND-7): worked out bucket by bucket. */
function wildPlacesNear(gen, x, z) {
  const all = gen.groundsNear ??= new Map(), i = x >> BUCKET, j = z >> BUCKET, key = at(i, j);
  gen.grounds ??= new Map();
  let out = all.get(key);
  if (out === undefined) {
    const mid = (1 << BUCKET) / 2, x0 = i << BUCKET, z0 = j << BUCKET;
    out = [];
    for (const lm of landmarksNear(gen, x0 + mid, z0 + mid, mid + REACH.city)) {
      if (lm.kind === 'kingdom' || lm.emerging || lm.wonder) continue;
      const r = lm.half + (REACH[lm.kind] ?? REACH_ELSE);
      if (Math.abs(lm.x - x0 - mid) <= r + mid && Math.abs(lm.z - z0 - mid) <= r + mid) out.push([lm, r]);
    }
    all.set(key, out = out.length ? out : null);
  }
  return out;
}

/** The plan x, z belongs to, or null: of two places in reach, the one whose wall is nearer. */
export function groundsAt(gen, x, z) {
  const near = placesNear(gen, x, z);
  if (!near) return null;
  let best = null, reach = 0, least = Infinity;
  for (const [lm, r] of near) {
    const d = Math.max(Math.abs(x - lm.x), Math.abs(z - lm.z));
    if (d <= r && d - lm.half < least) { least = d - lm.half; best = lm; reach = r; }
  }
  return best && planOf(gen, best, reach);
}

function planOf(gen, lm, r) {
  let plan = gen.grounds.get(lm);
  if (!plan) {
    plan = new Plan(gen, lm, r);
    gen.grounds.set(lm, plan);
    plan.draw();
  }
  return plan;
}

/** The plans that reach into a chunk. */
export function groundsIn(gen, ox, oz, size) {
  const out = new Set();
  for (const [x, z] of [[ox, oz], [ox + size - 1, oz], [ox, oz + size - 1], [ox + size - 1, oz + size - 1]]) for (const [lm, r] of placesNear(gen, x, z) ?? []) if (Math.abs(x - lm.x) <= r + size && Math.abs(z - lm.z) <= r + size) out.add(planOf(gen, lm, r));
  return out;
}

class Plan {
  constructor(gen, lm, reach) {
    this.gen = gen; this.lm = lm; this.reach = reach;
    this.ways = waysAt(gen, lm.x, lm.z);
    this.suits = SUITS[gen.shaped.countries.at(lm.x, lm.z)] ?? null;
    /** Column to the tree on it, and to what lies on top of it and stands over that. */
    this.trees = new Map();
    this.tops = new Map();
    this.over = new Map();
    // How far each column is from the nearest thing built: 0 on it.
    const n = this.n = lm.half + EASE, w = this.w = n * 2 + 1, far = this.far = new Uint8Array(w * w).fill(99);
    this.floor = new Set();
    for (const [dx, dy, dz, id] of lm.blocks) if (dy >= -1 && dy < 6 && id && Math.abs(dx) <= n && Math.abs(dz) <= n) far[(dz + n) * w + dx + n] = 0;
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < w * w; k++) {
      const i = pass ? w * w - 1 - k : k, x = i % w, z = (i / w) | 0, s = pass ? 1 : -1;
      for (const [a, b] of [[s, 0], [0, s], [s, s], [-s, s]]) {
        const nx = x + a, nz = z + b;
        if (nx >= 0 && nz >= 0 && nx < w && nz < w) far[i] = Math.min(far[i], far[nz * w + nx] + 1);
      }
    }
    this.built = this.shut();
  }

  /** The columns a wall or a post stands on at head height, which no path goes through. */
  shut() {
    const out = new Set();
    for (const [dx, dy, dz, id] of this.lm.blocks) if (id && (dy === 0 || dy === 1)) out.add(at(this.lm.x + dx, this.lm.z + dz));
    return out;
  }

  /** How far x, z is from what is built, up to EASE; 99 past that. */
  off(x, z) {
    const dx = x - this.lm.x + this.n, dz = z - this.lm.z + this.n;
    return dx < 0 || dz < 0 || dx >= this.w || dz >= this.w ? 99 : this.far[dz * this.w + dx];
  }

  /** How high the ground is made here: the floor's own under the building, eased out to the land's. */
  high(x, z) {
    const d = this.off(x, z), h = this.gen.heightAt(x, z);
    if (d > EASE) return h;
    const y = this.lm.y, by = Math.max(0, d - 1);
    return Math.max(y - by, Math.min(y + by, h));
  }

  roll(x, z, n) { return hash01(x * 3 + n, z * 5 - n, this.gen.seed ^ 0x82c1); }
  dry(x, z) { return !this.gen.waterLevelAt(x, z) && !this.gen.bareAt(x, z); }
  /** Open ground: nothing of this place on it, no road, no water. */
  open(x, z) { return this.off(x, z) > 0 && !this.over.has(at(x, z)) && !this.trees.has(at(x, z)) && !roadAt(this.gen, x, z) && this.dry(x, z); }
  /** Whether the ground round here is near enough level to plant or to walk. */
  level(x, z, by = 1) { const h = this.high(x, z); return Math.abs(this.high(x + 1, z) - h) <= by && Math.abs(this.high(x, z + 1) - h) <= by && Math.abs(this.high(x - 1, z) - h) <= by && Math.abs(this.high(x, z - 1) - h) <= by; }

  top(x, z, id) { if (this.dry(x, z)) this.tops.set(at(x, z), id); }
  stand(x, z, ...ids) { if (this.open(x, z)) this.over.set(at(x, z), this.suits ? ids.map((id) => this.suits.plants[id] ?? id) : ids); }
  /** A tree, on ground clear of the building by the width of its crown. */
  tree(x, z, style, clear = 3) {
    x = Math.round(x); z = Math.round(z);
    if (!this.open(x, z) || this.off(x, z) < clear) return;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (this.trees.has(at(x + a, z + b))) return;
    this.trees.set(at(x, z), plantedTree(this.gen, x, z, this.suits?.tree ?? style, this.high(x, z)));
  }

  /** A path trodden from one place to another: round whatever is built, on the easiest ground, a little crooked. */
  path(x0, z0, x1, z1, wide = 1, blocks = this.ways.path) {
    const { lm, reach } = this, w = reach * 2 + 1, ix = (x, z) => (z - lm.z + reach) * w + x - lm.x + reach;
    const inside = (x, z) => Math.abs(x - lm.x) <= reach && Math.abs(z - lm.z) <= reach;
    x0 = Math.round(x0); z0 = Math.round(z0); x1 = Math.round(x1); z1 = Math.round(z1);
    if (!inside(x0, z0) || !inside(x1, z1)) return;
    const cost = new Float32Array(w * w).fill(Infinity), from = new Int32Array(w * w).fill(-1), open = [[0, x0, z0]];
    cost[ix(x0, z0)] = 0;
    while (open.length) {
      let best = 0;
      for (let k = 1; k < open.length; k++) if (open[k][0] < open[best][0]) best = k;
      const [, x, z] = open[best];
      open[best] = open[open.length - 1]; open.pop();
      if (x === x1 && z === z1) break;
      const i = ix(x, z), h = this.high(x, z);
      for (const [a, b] of STEPS) {
        const nx = x + a, nz = z + b;
        if (!inside(nx, nz) || this.built.has(at(nx, nz))) continue;
        const up = Math.abs(this.high(nx, nz) - h);
        if (up > 1 && !(nx === x1 && nz === z1)) continue;
        const c = cost[i] + 1 + up * 2 + 1.6 * this.roll(nx, nz, 3) + (this.gen.waterLevelAt(nx, nz) ? 12 : 0) + (this.off(nx, nz) === 1 ? 2 : 0) - (this.tops.has(at(nx, nz)) ? 0.7 : 0);
        const j = ix(nx, nz);
        if (c < cost[j] - 1e-6) { cost[j] = c; from[j] = i; open.push([c + Math.abs(nx - x1) + Math.abs(nz - z1), nx, nz]); }
      }
    }
    for (let j = ix(x1, z1), n = 0; j >= 0 && n < 400; j = from[j], n++) {
      if (cost[j] === Infinity) return;
      const x = (j % w) + lm.x - reach, z = ((j / w) | 0) + lm.z - reach;
      for (let a = 0; a <= wide; a++) for (let b = 0; b <= wide; b++) {
        if (a + b > wide || ((a || b) && this.roll(x + a, z + b, 9) < 0.25)) continue;
        const px = x + a, pz = z + b;
        if (this.built.has(at(px, pz)) || roadAt(this.gen, px, pz) || !this.dry(px, pz)) continue;
        if (this.off(px, pz) === 0 && !(px === x1 && pz === z1)) continue;
        this.tops.set(at(px, pz), blocks[Math.floor(this.roll(px, pz, 5) * blocks.length)]);
        this.over.set(at(px, pz), NONE);
      }
    }
  }

  /** Flowers and low plants round a place, thinning out: `near` the chance beside it, nothing `wide` blocks off. */
  sow(plants, near, wide, from = 1) {
    const { lm } = this, r = lm.half + wide;
    for (let x = lm.x - r; x <= lm.x + r; x++) for (let z = lm.z - r; z <= lm.z + r; z++) {
      const d = this.off(x, z), out = d < 99 ? d : Math.hypot(x - lm.x, z - lm.z) - lm.half;
      if (out < from || out > wide || this.roll(x, z, 21) > near * (1 - (out - from) / (wide - from + 1))) continue;
      if (this.open(x, z)) this.stand(x, z, plants[Math.floor(this.roll(x >> 1, z >> 1, 23) * plants.length)]);
    }
  }

  /** Ground trodden bare, or gone over to `ids`, thinning out in the same way. */
  wear(ids, near, wide) {
    const { lm } = this, r = Math.min(this.reach, lm.half + wide);
    for (let x = lm.x - r; x <= lm.x + r; x++) for (let z = lm.z - r; z <= lm.z + r; z++) {
      const d = this.off(x, z), out = d < 99 ? d : Math.hypot(x - lm.x, z - lm.z) - lm.half * 0.7;
      if (d === 0 || out > wide || this.roll(x, z, 31) > near * (1 - out / (wide + 1)) || roadAt(this.gen, x, z)) continue;
      this.top(x, z, ids[Math.floor(this.roll(x, z, 33) * ids.length)]);
    }
  }

  /** Something every few blocks round a circle. */
  round(r, step, put, jitter = 0) {
    const n = Math.max(1, Math.round((Math.PI * 2 * r) / step));
    for (let k = 0; k < n; k++) {
      const a = ((k + jitter * (this.roll(k, r, 41) - 0.5)) / n) * Math.PI * 2, d = r + jitter * 4 * (this.roll(k, r, 43) - 0.5);
      put(Math.round(this.lm.x + Math.cos(a) * d), Math.round(this.lm.z + Math.sin(a) * d), k);
    }
  }

  /** A field in rows with a low wall round it, laid on the land as it lies. `bare` one gone wild. */
  field(x0, z0, x1, z1, crop, { bare = false } = {}) {
    const row = crop === VINE_ROW || crop === SUNFLOWER || crop === LAVENDER;
    const wide = x1 - x0 > z1 - z0;
    let n = 0, wet = 0;
    for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2) { n++; if (!this.dry(x, z) || this.off(x, z) < 2 || !this.level(x, z, 2)) wet++; }
    if (wet > n * 0.3) return;
    const gate = Math.floor(this.roll(x0, z0, 51) * 4);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      if (!this.open(x, z) || this.tops.has(at(x, z)) || this.off(x, z) < 2) continue;
      const edge = x === x0 || x === x1 || z === z0 || z === z1, mid = Math.abs(x - (x0 + x1) / 2) < 1.5 || Math.abs(z - (z0 + z1) / 2) < 1.5;
      if (edge) {
        const side = x === x0 ? 0 : x === x1 ? 1 : z === z0 ? 2 : 3;
        if (!(mid && side === gate) && this.roll(x, z, 53) > (bare ? 0.6 : 0.06)) this.stand(x, z, this.ways.wall);
        continue;
      }
      const line = wide ? z - z0 : x - x0;
      if (bare) { if (this.roll(x, z, 55) < 0.45) this.stand(x, z, this.roll(x, z, 57) < 0.7 ? this.ways.wild : row && line % 3 === 1 ? crop : BROOM); continue; }
      if (row) {
        // A line of crop, two of earth or grass.
        if (line % 3 === 1) { this.top(x, z, this.ways === WAYS[ALENTEJO] ? RED_EARTH : DIRT); if (this.roll(x, z, 59) < 0.94) this.stand(x, z, crop); }
        else if (crop !== VINE_ROW && this.roll(x, z, 61) < 0.5) this.top(x, z, DIRT);
        else this.over.set(at(x, z), NONE);
      } else if (this.roll(x, z, 63) < 0.93) this.stand(x, z, crop);
    }
  }

  /** Trees in rows. */
  orchard(x0, z0, x1, z1, step, style) {
    for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) this.tree(x, z, style);
    for (let x = x0 - 2; x <= x1 + 2; x++) for (let z = z0 - 2; z <= z1 + 2; z++) if (this.open(x, z) && this.roll(x, z, 65) < 0.12) this.stand(x, z, this.ways.wild);
  }

  /** Stumps of what was cut down. */
  stumps(r0, r1, count, wood) {
    for (let k = 0; k < count; k++) {
      const a = this.roll(k, 1, 71) * Math.PI * 2, d = r0 + (r1 - r0) * this.roll(k, 2, 73), x = Math.round(this.lm.x + Math.cos(a) * d), z = Math.round(this.lm.z + Math.sin(a) * d);
      if (this.off(x, z) > 2 && !this.tops.has(at(x, z))) this.stand(x, z, wood);
    }
  }

  /** Whether the wild trees and boulders keep off here: a round clearing with a ragged edge. */
  clears(x, z) {
    const { lm } = this, d = Math.hypot(x - lm.x, z - lm.z);
    return d < (CLEARING[lm.kind] ?? lm.half + 5) + 3 * (this.roll(x >> 2, z >> 2, 81) - 0.5) || this.off(x, z) <= 4 || this.tops.has(at(x, z)) || this.over.has(at(x, z));
  }

  draw() {
    const { lm, ways } = this, { x, z } = lm;
    // From each road's end to the door.
    const [dx, dz] = DOORS[lm.kind] ?? [0, lm.half];
    for (const e of roadArrivals(this.gen, lm)) this.path(e.x, e.z, x + dx, z + dz, lm.half > 14 ? 2 : 1);
    this[lm.kind]?.(x, z, ways);
  }

  // ---- each kind of place ------------------------------------------------------

  hermit(x, z, w) {
    // Flowers under the walls, a hedge of them on the wind's side, an orchard, and rows of sunflowers by the garden.
    this.sow(w.flowers, 0.75, 3);
    for (let k = -7; k <= 7; k++) if (Math.abs(k) > 1) this.stand(x - 8, z + k, w.flowers[0]);
    this.orchard(x + 9, z - 9, x + 21, z + 3, 6, w.tree);
    for (let a = 0; a < 6; a++) for (const b of [6, 8]) { this.top(x - 2 - a, z + b, DIRT); this.stand(x - 2 - a, z + b, SUNFLOWER); }
    // The woodpile.
    for (const b of [-1, 0, 1]) this.stand(x - 4, z + b, 240, ...(b ? [] : [240]));
    this.path(x, z + 3, x + 9, z + 3, 0);
    this.tree(x - 5, z - 8, w.shade);
    this.sow([w.wild], 0.3, 16, 4);
  }

  camp(x, z, w) {
    this.wear([DIRT, DIRT, GRAVEL], 0.85, 9);
    this.stumps(9, 18, 13, w.shade.wood === CORK_TRUNK ? WOOD : w.shade.wood);
    this.round(19, 6, (a, b) => this.tree(a, b, this.roll(a, b, 91) < 0.6 ? PINE : w.shade), 0.8);
    // Firewood by the tents, and scrub nobody cut.
    for (const [a, b] of [[7, -2], [7, -1], [8, -2]]) this.stand(x + a, z + b, 240);
    this.sow([w.wild, BROOM], 0.35, 14, 5);
  }

  ruin(x, z, w) {
    // The wood has come back over it: moss, ferns, fallen stones, and a great tree against the wall.
    this.wear([MOSS, MOSS, DARK_MOSS, COBBLE], 0.7, 8);
    this.trees.set(at(x - 6, z + 5), plantedTree(this.gen, x - 6, z + 5, { trunk: [7, 8], canopy: 4, wood: WOOD, leaves: LEAVES }, this.high(x - 6, z + 5), false));
    this.round(8, 5, (a, b, k) => { if (k % 2) this.stand(a, b, this.roll(a, b, 93) < 0.5 ? COBBLE : w.rock); }, 1);
    this.sow([FERN, FERN, HYDRANGEA, w.wild], 0.62, 9);
    this.round(13, 7, (a, b) => this.tree(a, b, w.shade), 1);
  }

  ruined_temple(x, z, w) {
    // Two rows of cypresses up to the steps, lavender between them.
    for (let k = 8; k <= 26; k++) {
      for (let a = -1; a <= 1; a++) if (this.dry(x + a, z + k) && this.roll(x + a, z + k, 95) > 0.12) { this.top(x + a, z + k, this.roll(x + a, z + k, 97) < 0.5 ? WHITE_STONE : this.roll(x + a, z + k, 97) < 0.75 ? MARBLE : GRAVEL); this.over.set(at(x + a, z + k), NONE); }
      if (k % 5 === 0) for (const a of [-4, 4]) this.tree(x + a, z + k, CYPRESS);
      for (const a of [-3, 3]) if (k % 5 && this.roll(x + a, z + k, 99) < 0.75) this.stand(x + a, z + k, LAVENDER);
    }
    for (const [a, b] of [[-8, -8], [8, -8], [-9, 0], [9, 0], [0, -10]]) this.tree(x + a, z + b, CYPRESS, 2);
    this.wear([MOSS, GRAVEL], 0.35, 6);
    this.sow([w.wild, LAVENDER, FERN], 0.4, 10);
  }

  monument(x, z, w) {
    this.round(6, 1, (a, b) => { if (this.off(a, b) > 0) { this.top(a, b, w.path[0]); this.over.set(at(a, b), NONE); } });
    for (const [a, b] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) this.tree(x + a, z + b, CYPRESS);
    this.round(8, 1, (a, b, k) => { if (this.roll(k >> 2, 5, 101) < 0.7) this.stand(a, b, w.flowers[(k >> 3) % w.flowers.length]); });
    this.round(15, 8, (a, b) => this.tree(a, b, w.tree), 0.5);
  }

  mine(x, z, w) {
    // Heaps of what came out of it, bare ground where the carts turned, and the wood cut for props.
    this.wear([GRAVEL, GRAVEL, DIRT, COBBLE], 0.7, 7);
    for (const [cx, cz, r] of [[-13, 7, 3.4], [-15, -6, 2.8], [-9, 11, 2.3]]) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const t = Math.round(r * (1 - Math.hypot(a, b) / (r + 0.6)) * 0.9);
      if (t > 0 && this.off(x + cx + a, z + cz + b) > 1) this.stand(x + cx + a, z + cz + b, ...Array.from({ length: t }, (_, k) => (this.roll(a + k, b, 103) < 0.7 ? GRAVEL : COBBLE)));
    }
    this.path(x - 9, z, x - 20, z - 1, 1, [GRAVEL, DIRT]);
    this.stumps(11, 20, 10, WOOD);
    this.round(21, 7, (a, b) => this.tree(a, b, PINE), 0.8);
    this.sow([BROOM, w.wild], 0.25, 14, 4);
  }

  outpost(x, z, w) {
    this.wear([DIRT, GRAVEL, COBBLE], 0.8, 7);
    this.stumps(14, 24, 16, DARK_WOOD);
    for (let k = 12; k <= 26; k += 5) for (const a of [-4, 4]) this.tree(x + a, z + k, CYPRESS);
    this.sow([w.wild], 0.2, 14, 6);
  }

  city(x, z, w, bare = false) {
    // Avenues from both gates, and fields and orchards under the walls.
    for (const s of [-1, 1]) for (let k = 29; k <= 58; k++) {
      if (k % 6 === 0) for (const a of [-4, 4]) if (!bare || this.roll(a, k * s, 105) < 0.5) this.tree(x + a, z + s * k, bare ? w.shade : CYPRESS);
      if (!roadAt(this.gen, x, z + s * k) && this.level(x, z + s * k)) for (let a = -1; a <= 1; a++) if (this.dry(x + a, z + s * k) && this.roll(x + a, k * s, 107) > (bare ? 0.6 : 0.15)) { this.top(x + a, z + s * k, w.path[Math.floor(this.roll(a, k, 109) * w.path.length)]); this.over.set(at(x + a, z + s * k), NONE); }
    }
    const crops = w.field;
    [[30, -22, 48, -6], [30, 6, 48, 22], [-48, -22, -30, -6], [-48, 6, -30, 22]].forEach(([a, b, c, d], k) => this.field(x + a, z + b, x + c, z + d, crops[k % crops.length], { bare }));
    for (const s of [-1, 1]) for (const [a, b] of [[9, 23], [-23, -9]]) this.orchard(x + a, z + (s > 0 ? 34 : -52), x + b, z + (s > 0 ? 52 : -34), 6, bare ? w.shade : w.tree);
    this.sow(bare ? [w.wild, FERN, BROOM] : [...w.flowers, w.wild], bare ? 0.6 : 0.4, 5);
  }

  ruined_city(x, z, w) {
    this.wear([MOSS, MOSS, GRAVEL], 0.5, 6);
    this.city(x, z, w, true);
  }

  tribe(x, z, w) {
    this.wear([MOSS, DARK_MOSS], 0.6, 8);
    this.sow([FERN, FERN, HYDRANGEA, w.wild], 0.5, 12, 1);
    this.round(20, 6, (a, b) => this.tree(a, b, w.shade), 1);
  }

  caravan(x, z) {
    this.wear([SAND, SAND, GRAVEL], 0.7, 8);
    this.sow([AGAVE, GOLDEN_GRASS, ROCKROSE], 0.18, 14, 3);
    this.round(16, 9, (a, b) => this.tree(a, b, PINE), 1);
  }

  mossfolk(x, z) {
    this.wear([MOSS, DARK_MOSS, MOSS], 0.9, 12);
    this.sow([FERN, HYDRANGEA, FERN], 0.55, 12);
    this.round(15, 5, (a, b) => this.tree(a, b, DARK), 1);
  }

  dragon_nest() {
    // Burnt: bare stony ground, and black trunks with nothing on them.
    this.wear([GRAVEL, 156, GRAVEL, DIRT], 0.95, 9);
    this.round(12, 5, (a, b, k) => { if (this.off(a, b) > 2) this.stand(a, b, ...Array(2 + ((k * 7) % 4)).fill(DARK_WOOD)); }, 1);
  }
}
/** What would never grow in the sand or the marsh, and what stands there in its place. */
const SUITS = {
  [DESERT]: { tree: PALM, plants: { [FERN]: DRY_BUSH, [HYDRANGEA]: ALOE, [LAVENDER]: GOLDEN_GRASS, [BROOM]: PRICKLY_PEAR, [ROCKROSE]: DRY_BUSH, [AGAVE]: PRICKLY_PEAR } },
  [MARSH]: { tree: WILLOW, plants: { [LAVENDER]: YELLOW_IRIS, [HYDRANGEA]: YELLOW_IRIS, [BROOM]: TALL_GRASS, [AGAVE]: TALL_GRASS, [ROCKROSE]: DAFFODILS } },
};
const NONE = [];
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Where each kind's way in is, from its middle. */
const DOORS = { hermit: [0, 3], camp: [0, 2], ruin: [0, 5], ruined_temple: [0, 7], mine: [-7, 0], monument: [0, 6], outpost: [0, 10], tribe: [0, -2], city: [0, 25], ruined_city: [0, 25], caravan: [0, 6], mossfolk: [0, 7], dragon_nest: [0, 7] };
/** How far round each the wild wood stands back. The rest: its half and 5. */
const CLEARING = { hermit: 23, camp: 17, ruin: 10, city: 54, ruined_city: 44, outpost: 25, tribe: 19, ruined_temple: 14, mossfolk: 12 };

// ---- laid down -----------------------------------------------------------------

/** Lays the ground of every plan that reaches a chunk, before the places' own blocks: eased levels, worn tops, what stands on them. */
export function layGrounds(gen, chunk, size, under) {
  const ox = chunk.cx * size, oz = chunk.cz * size;
  for (const plan of groundsIn(gen, ox, oz, size)) {
    const { lm } = plan, clear = lm.clear ?? 7;
    for (let lx = 0; lx < size; lx++) for (let lz = 0; lz < size; lz++) {
      const x = ox + lx, z = oz + lz, i = lz * size + lx;
      if (Math.abs(x - lm.x) > plan.reach || Math.abs(z - lm.z) > plan.reach) continue;
      const d = plan.off(x, z), key = at(x, z), top = plan.tops.get(key), over = plan.over.get(key);
      if (d > EASE && top === undefined && !over) continue;
      if (groundsAt(gen, x, z) !== plan) continue;
      const was = gen.heightAt(x, z), h = plan.high(x, z);
      if (gen.waterLevelAt(x, z) && d > 1) continue;
      if (h !== was || d <= 1) {
        const [cover, earth] = under(x, z, was);
        for (let y = Math.min(was, h) - 1; y < h; y++) chunk.set(lx, y, lz, y === h - 1 ? cover : earth);
        for (let y = h; y < (d <= 1 ? Math.max(lm.y + clear, h) : was + 1); y++) chunk.set(lx, y, lz, 0);
        chunk.surface[i] = h;
      }
      if (top !== undefined && d > 0) chunk.set(lx, h - 1, lz, top);
      if (over) {
        chunk.set(lx, h, lz, 0);
        over.forEach((id, k) => chunk.set(lx, h + k, lz, id));
      }
    }
  }
}
