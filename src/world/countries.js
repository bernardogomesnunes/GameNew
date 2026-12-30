import { createNoise2D } from 'simplex-noise';

/**
 * The four big countries of the new land (LAND-2; owner, 30 December: "Let's
 * think Portugal, Alentejo, Sintra, Minho, Algarve but bigger").
 *
 * The start is a green meadow about 180 blocks across. Seven countries stand round
 * it like slices: the four, and the woods, the desert and the marsh the game had
 * before (owner, the same day: "You can keep the biomes we have, just make them
 * more detailed and beautiful"). They lie from green to dry, the two with a coast
 * side by side. Which way they lie is turned by the seed. Past those, more of the
 * same stand SPACING apart, chosen by how high the land lies.
 *
 * `at` says whose ground a column is. `shape` says how the land lies there, and
 * is smooth, so rivers and hills run over a border without a step.
 */
export const HOME = 0, ALENTEJO = 1, SINTRA = 2, MINHO = 3, ALGARVE = 4, WOODS = 5, DESERT = 6, MARSH = 7;

/** How far out the seven stand, and how far apart the ones past them. */
const RING = 400, SPACING = 560;
/** The seven round the start, in order round it. */
const ROUND = [MINHO, WOODS, SINTRA, ALGARVE, DESERT, ALENTEJO, MARSH];
/** Added to the distance from each kind's middle: the older ones are smaller than the four. */
const PUSH = [0, 0, -15, -15, -45, 25, 45, 85];
/** Added to the distance from the start, so the meadow ends about 95 blocks out. */
const HOME_PUSH = 185;
/** How wide the band is where two countries' shapes run into each other. */
const SOFT = 150;
const STEP = 8;

/**
 * How the land lies in each: `broken` 0 plains to 1 hills, `roll` blocks of long
 * swells, `terrace` cut into fields with walls, `cliff` how often the coast is one,
 * `grain` how uneven the ground is underfoot,
 * `dune` sand in long ridges with flat-topped rocks, `marsh` pools at the sea's level,
 * `lift` and `keep` move the country's height and how much of its ups and downs stay.
 */
const SHAPE = [
  { broken: 0.3, roll: 1.5, terrace: 0, cliff: 0.2, lift: 0, keep: 1, grain: 0.7, dune: 0, marsh: 0 },
  { broken: 0.08, roll: 8, terrace: 0, cliff: 0.2, lift: 2, keep: 0.4, grain: 0.35, dune: 0, marsh: 0 },
  { broken: 1, roll: 2, terrace: 0, cliff: 0.8, lift: 9, keep: 0.8, grain: 1, dune: 0, marsh: 0 },
  { broken: 0.72, roll: 3, terrace: 1, cliff: 0.5, lift: 8, keep: 0.8, grain: 0.7, dune: 0, marsh: 0 },
  { broken: 0.4, roll: 3, terrace: 0, cliff: 1, lift: 3, keep: 0.6, grain: 0.55, dune: 0, marsh: 0 },
  { broken: 0.6, roll: 3, terrace: 0, cliff: 0.3, lift: 3, keep: 0.8, grain: 0.8, dune: 0, marsh: 0 },
  { broken: 0.12, roll: 3, terrace: 0, cliff: 0.3, lift: 3, keep: 0.4, grain: 0.3, dune: 1, marsh: 0 },
  { broken: 0, roll: 0.5, terrace: 0, cliff: 0, lift: -5, keep: 0.1, grain: 0.4, dune: 0, marsh: 1 },
];
const KEYS = Object.keys(SHAPE[0]);

/** Math.hypot as plain sums: this is asked for every column, and Math.hypot is much slower. */
const far = (a, b) => Math.sqrt(a * a + b * b);
const ease = (v) => { const t = v < 0 ? 0 : v > 1 ? 1 : v; return t * t * (3 - 2 * t); };
function stream(s) {
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function roll(x, z, salt) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class Countries {
  /** @param high says how high the land lies at a place before the countries move it */
  constructor(seed, high) {
    this.seed = seed | 0;
    this.high = high;
    this.wide = createNoise2D(stream(this.seed + 52001));
    this.small = createNoise2D(stream(this.seed + 52003));
    const turn = roll(this.seed, 3, 0x51c1) * Math.PI * 2, way = roll(this.seed, 5, 0x51c2) < 0.5 ? 1 : -1;
    this.ring = ROUND.map((kind, i) => {
      const a = turn + way * ((i + 0.24 * (roll(i, 7, this.seed ^ 0x51c3) - 0.5)) / ROUND.length) * Math.PI * 2, r = RING + 40 * (roll(i, 9, this.seed ^ 0x51c4) - 0.5);
      return { kind, x: Math.cos(a) * r, z: Math.sin(a) * r, ux: Math.cos(a), uz: Math.sin(a) };
    });
    // The sea past Algarve and Sintra.
    this.bays = this.ring.flatMap((s) => (s.kind === ALGARVE ? [{ x: s.ux * 770, z: s.uz * 770, r: 385 }] : s.kind === SINTRA ? [{ x: s.ux * 830, z: s.uz * 830, r: 330 }] : []));
    this.sites = new Map();
    this.near = [];
    this.corners = new Map();
    this.weights = new Float64Array(SHAPE.length);
    this.kept = {};
  }

  /** The country of one place past the seven, or null where the seven and the start already are. */
  site(i, j) {
    const key = i * 65536 + j;
    let s = this.sites.get(key);
    if (s !== undefined) return s;
    const x = (i + (j & 1) / 2 + 0.36 * (roll(i, j, this.seed ^ 0x51d1) - 0.5)) * SPACING;
    const z = (j * 0.87 + 0.36 * (roll(i, j, this.seed ^ 0x51d2) - 0.5)) * SPACING;
    if (Math.hypot(x, z) < RING + 260) s = null;
    else {
      const high = this.high(x, z), r = roll(i, j, this.seed ^ 0x51d3);
      const kind = high < 101 ? (r < 0.55 ? ALGARVE : r < 0.85 ? SINTRA : MARSH) : high > 113 ? (r < 0.42 ? MINHO : r < 0.74 ? SINTRA : WOODS)
        : r < 0.34 ? ALENTEJO : r < 0.5 ? DESERT : r < 0.6 ? MARSH : r < 0.78 ? WOODS : r < 0.9 ? MINHO : ALGARVE;
      s = { kind, x, z };
    }
    this.sites.set(key, s);
    return s;
  }

  /** The places round x, z and how far each is: [site, distance] flat in `near`. Returns the least distance. */
  look(x, z) {
    const near = this.near;
    near.length = 0;
    const home = far(x, z) + HOME_PUSH;
    let least = home;
    near.push(HOME, home);
    for (const s of this.ring) { const d = far(x - s.x, z - s.z) + PUSH[s.kind]; near.push(s.kind, d); if (d < least) least = d; }
    if (home > RING + HOME_PUSH - 40) {
      const cj = Math.round(z / (SPACING * 0.87));
      for (let j = cj - 1; j <= cj + 1; j++) {
        const ci = Math.round(x / SPACING - (j & 1) / 2);
        for (let i = ci - 1; i <= ci + 1; i++) {
          const s = this.site(i, j);
          if (!s) continue;
          const d = far(x - s.x, z - s.z) + PUSH[s.kind];
          near.push(s.kind, d);
          if (d < least) least = d;
        }
      }
    }
    return least;
  }

  /** Whose ground a column is. A border wanders, and the last few blocks of it are mixed. */
  at(x, z) {
    if (this.atX === x && this.atZ === z) return this.atKind;
    const a = x + this.wide(x * 0.006, z * 0.006) * 42 + this.small(x * 0.03, z * 0.03) * 12 + (roll(x, z, 0x51e1) - 0.5) * 9;
    const b = z + this.wide(x * 0.006 + 90, z * 0.006) * 42 + this.small(x * 0.03 + 90, z * 0.03) * 12 + (roll(x, z, 0x51e2) - 0.5) * 9;
    const least = this.look(a, b);
    let kind = HOME;
    for (let k = 0; k < this.near.length; k += 2) if (this.near[k + 1] === least) { kind = this.near[k]; break; }
    this.atX = x; this.atZ = z;
    return this.atKind = kind;
  }

  /**
   * How the land lies at a column: SHAPE's numbers, mixed over the borders. Read it, never keep it.
   * It changes slowly, so it is worked out every STEP blocks and drawn straight between.
   */
  shape(x, z) {
    const out = this.kept;
    if (out.x === x && out.z === z) return out;
    const gx = Math.floor(x / STEP), gz = Math.floor(z / STEP), u = x / STEP - gx, v = z / STEP - gz;
    if (this.gridX !== gx || this.gridZ !== gz) {
      this.gridX = gx; this.gridZ = gz;
      this.a = this.corner(gx, gz); this.b = this.corner(gx + 1, gz); this.c = this.corner(gx, gz + 1); this.d = this.corner(gx + 1, gz + 1);
    }
    const { a, b, c, d } = this, wa = (1 - u) * (1 - v), wb = u * (1 - v), wc = (1 - u) * v, wd = u * v, n = KEYS.length;
    for (let i = 0; i < n; i++) out[KEYS[i]] = a[i] * wa + b[i] * wb + c[i] * wc + d[i] * wd;
    out.algarve = a[n] * wa + b[n] * wb + c[n] * wc + d[n] * wd;
    out.x = x; out.z = z;
    return out;
  }

  /** The same numbers at one corner of the grid, in KEYS' order, then how much of it is Algarve. */
  corner(gx, gz) {
    const key = gx * 65536 + gz;
    let out = this.corners.get(key);
    if (out) return out;
    const least = this.look(gx * STEP, gz * STEP), w = this.weights, n = KEYS.length;
    w.fill(0);
    let sum = 0;
    for (let k = 0; k < this.near.length; k += 2) {
      const c = 1 - (this.near[k + 1] - least) / SOFT;
      if (c <= 0) continue;
      w[this.near[k]] += c * c; sum += c * c;
    }
    out = new Float64Array(n + 1);
    for (let i = 0; i < SHAPE.length; i++) if (w[i]) for (let k = 0; k < n; k++) out[k] += (w[i] / sum) * SHAPE[i][KEYS[k]];
    out[n] = w[ALGARVE] / sum;
    if (this.corners.size > 20000) this.corners.clear();
    this.corners.set(key, out);
    return out;
  }

  /** The land's height once its country has had its way with it, and the bays are let in. */
  lie(x, z, high) {
    const s = this.shape(x, z);
    let h = 107 + s.lift + (high - 107) * s.keep;
    // The sea stays where the first seven leave it, and comes back in full past them.
    if (high < 101) h += (high - h) * ease((far(x, z) - 520) / 160) * ease(s.cliff * 1.6);
    for (const b of this.bays) {
      const dx = x - b.x, dz = z - b.z, d = far(dx, dz);
      if (d > b.r + 190) continue;
      // Headlands and inlets, so the shore is not a circle.
      const edge = b.r + 105 * this.wide(x * 0.0034 + 31, z * 0.0034) + 42 * this.wide(x * 0.0105 + 61, z * 0.0105);
      const f = ease((edge - d + 45) / 100);
      h += (77 - h) * f;
    }
    return h;
  }
}
