import { createNoise2D } from 'simplex-noise';
import { mountainRangeAt } from './mountainRanges.js';
import { Countries } from './countries.js';
import { shapeWonder } from './wonders.js';

/**
 * Land shaped by its water (LAND-1).
 *
 * The old rivers were the zero line of a noise field. They never looked at the
 * ground, so they closed into rings, crossed each other and climbed hills
 * (owner, 30 December: "Rivers are not realistic at all"). Here the water comes
 * first. A slow field says how high the country lies. Points about CELL apart
 * each drain to the lowest point beside them, and what drains through a point
 * makes the river there wider. The valleys, plains, lakes and falls are then
 * cut to fit those rivers.
 *
 * Everything is worked out from the seed and the column asked about, so any
 * chunk, worker or far view gets the same answer.
 *
 * A world keeps the land it was made with: `land` in its save, 0 for the old one,
 * 1 for the first with real rivers, 2 for the big countries (world/countries.js),
 * 3 for the wonders (world/wonders.js), 4 for wonders and places that come of themselves,
 * without end (world/wildPlaces.js).
 */
export const LAND = 4;
/** The first land with the big countries, the first with wonders, and the first where they and the places have no list. */
export const COUNTRIES = 2, WONDERS = 3, NATURAL = 4;

/** How far apart the points that rivers run between are, in blocks. */
const CELL = 118;
const SEA = 100;
/** Country this low is sea bed: no river starts there or runs on through it. */
const SEA_BED = SEA - 4;
/** What drains through a point before it shows as a river. */
const LEAST_FLOW = 1.5;
/** How high the start lies, and how far round it the country stays level. */
const HOME_HIGH = 108, HOME_LEVEL = 60, HOME_FADE = 300;
/** The widest a valley reaches past its river's bank. */
const WIDEST = 60;
/** A drop of this many blocks between two points is one fall, and past TWO_FALLS it is two. */
const ONE_FALL = 9, TWO_FALLS = 34;
const PARTS = 22;
/** The highest a summit stands. */
const SUMMIT = 184;
const TILE = 32;
/** The columns kept: KEEP by KEEP, a power of two. */
const KEEP = 256;

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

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
/** The six points beside one. Every second row stands half a cell over, so no two of the lines between them cross. */
const BESIDE = [0, 1].map((odd) => [[1, 0], [-1, 0], [odd, 1], [odd - 1, 1], [odd, -1], [odd - 1, -1]]);
/** How far apart the rows are. */
const ROW = CELL * 0.87;

export class Landform {
  /** @param biomes the BiomeMap, for where the start and the mountains are */
  constructor(seed, biomes, land = LAND) {
    this.seed = seed | 0;
    this.map = biomes;
    const field = (n) => createNoise2D(stream(this.seed + 31000 + n * 97));
    this.country = field(1);
    this.hill = field(2);
    this.rough = field(3);
    this.fine = field(4);
    this.shelf = field(5);
    // The start leans one way, so its river has somewhere to go.
    const lean = roll(this.seed, 7, 0x3c11) * Math.PI * 2;
    this.leanX = Math.cos(lean) * 0.02;
    this.leanZ = Math.sin(lean) * 0.02;
    /** The big countries, or null in a world from before them. */
    this.countries = land >= COUNTRIES ? new Countries(seed, (x, z) => this.height0(x, z)) : null;
    /** Whether this land has wonders, and whether the start is still being chosen (StarterWorld): none stand until it is. */
    this.wondrous = land >= WONDERS;
    this.placing = false;
    /** Whether wonders and places come of themselves, square by square (LAND-7). */
    this.natural = land >= NATURAL;
    this.grove = this.natural ? field(6) : null;
    this.keptX = new Int32Array(KEEP * KEEP);
    this.keptZ = new Int32Array(KEEP * KEEP);
    // One past the end is where `raw` works.
    this.keptH = new Int16Array(KEEP * KEEP + 1);
    this.keptW = new Int16Array(KEEP * KEEP + 1);
    this.keptKind = new Uint8Array(KEEP * KEEP + 1);
    this.forget();
  }

  /** The mountains stand off from the start, so moving the start changes the land. */
  forget() {
    this.homeX = this.map.centreX;
    this.homeZ = this.map.centreZ;
    this.points = new Map();
    this.tiles = new Map();
    this.keptX.fill(0x7fffffff);
    this.spring = null;
    this.wonders = null;
    this.turn = null;
    this.springs = new Map();
    this.patches = new Map();
    this.woodsSeen = new Map();
    this.nearSprings = null;
    this.woodX = NaN;
  }

  // ---- the lie of the land ---------------------------------------------------

  /** How high the country lies here, smooth: what the water runs down. */
  lie(x, z) {
    let high = this.height0(x, z);
    if (this.countries) high = this.countries.lie(x, z, high);
    const far = ease((Math.hypot(x, z) - HOME_LEVEL) / (HOME_FADE - HOME_LEVEL));
    return far >= 1 ? high : mix(HOME_HIGH + x * this.leanX + z * this.leanZ, high, far);
  }

  /** The same before the start and the countries have their say. */
  height0(x, z) {
    const c = this.country(x * 0.00095, z * 0.00095) * 0.72 + this.country(x * 0.0023 + 50, z * 0.0023) * 0.28;
    return c < -0.42 ? 97 - 22 * ease((-0.42 - c) / 0.25) : 97 + 42 * Math.pow((c + 0.42) / 1.42, 0.95);
  }

  /** What the mountains add on top of country `low` high. None out at sea. */
  raise(massif, low) {
    if (!massif) return 0;
    return massif.uplift * Math.max(0, (SUMMIT - low) / 84) * ease((low - SEA) / 5);
  }

  /** 0 on open plains to 1 in broken hills. None round the start. */
  broken(x, z) {
    const far = ease((Math.hypot(x, z) - 90) / 130);
    const rough = far && ease((this.rough(x * 0.0016, z * 0.0016) + 0.35) / 0.9) * far;
    return this.countries && far ? this.countries.shape(x, z).broken * (0.45 * far + 0.55 * rough) : rough;
  }

  // ---- where the water runs --------------------------------------------------

  /** One of the points rivers run between. */
  point(i, j) {
    const key = i * 65536 + j;
    let n = this.points.get(key);
    if (n) return n;
    const x = (i + (j & 1) / 2 + 0.2 + 0.6 * roll(i, j, this.seed ^ 1)) * CELL, z = (j + 0.2 + 0.6 * roll(i, j, this.seed ^ 2)) * ROW;
    const low = this.lie(x, z), up = this.raise(mountainRangeAt(this.map, x, z), low);
    const uneven = ease((Math.hypot(x, z) - 150) / 150);
    n = { i, j, x, z, up, e: low + up * 0.72 + roll(i, j, this.seed ^ 3) * (0.2 + 2 * uneven) };
    if (this.points.size > 20000) { this.points.clear(); this.tiles.clear(); }
    this.points.set(key, n);
    return n;
  }

  /** The point its water runs to: the lowest beside it, or null in the sea and in a hollow. */
  down(n) {
    if (n.down !== undefined) return n.down;
    n.down = null;
    if (n.e <= SEA_BED) return null;
    for (const [a, b] of BESIDE[n.j & 1]) {
      const m = this.point(n.i + a, n.j + b);
      if (m.e < n.e && (!n.down || m.e < n.down.e)) n.down = m;
    }
    return n.down;
  }

  /** The points whose water runs to this one. */
  feeders(n) {
    if (n.feeders) return n.feeders;
    const out = [];
    for (const [a, b] of BESIDE[n.j & 1]) {
      const m = this.point(n.i + a, n.j + b);
      if (m.e > n.e && this.down(m) === n) out.push(m);
    }
    return n.feeders = out;
  }

  /** How much water comes through a point. */
  flow(n) {
    if (n.flow !== undefined) return n.flow;
    let f = 0.55 + 0.9 * roll(n.i, n.j, this.seed ^ 5) + Math.min(1.5, n.up * 0.05);
    // There is always a river at the start.
    if (n === this.homeSpring()) f += 2.2;
    for (const m of this.feeders(n)) f += this.flow(m);
    return n.flow = f;
  }

  /** The point nearest the start. */
  homeSpring() {
    if (this.spring) return this.spring;
    let best = null;
    for (let i = -2; i <= 1; i++) for (let j = -2; j <= 1; j++) {
      const n = this.point(i, j);
      if (!best || Math.hypot(n.x, n.z) < Math.hypot(best.x, best.z)) best = n;
    }
    return this.spring = best;
  }

  /** How high the water stands at a point: a little under the land, and down to the sea before the shore. */
  stand(n) { return n.stand ??= Math.round(n.e >= 108 ? n.e - 2 : Math.max(SEA, SEA + (n.e - 104) * 1.5)); }

  /** Half a river's width. */
  half(flow) { return Math.min(11, 1.1 + 1.35 * Math.sqrt(flow)); }

  /** Which way the water passes a point, so a river goes through it without a corner. */
  heading(n) {
    if (n.heading) return n.heading;
    const to = this.down(n);
    let x = 0, z = 0, from = null;
    if (to) { x = to.x - n.x; z = to.z - n.z; }
    for (const m of this.feeders(n)) if (!from || this.flow(m) > this.flow(from)) from = m;
    if (from) { x += n.x - from.x; z += n.z - from.z; }
    const l = Math.hypot(x, z) || 1;
    return n.heading = [x / l, z / l];
  }

  /** The river from a point to the next one down, or null. */
  river(n) {
    if (n.river !== undefined) return n.river;
    const to = this.down(n), flow = this.flow(n);
    if (!to || flow < LEAST_FLOW || n.e < SEA) return n.river = null;
    const length = Math.hypot(to.x - n.x, to.z - n.z), ux = (to.x - n.x) / length, uz = (to.z - n.z) / length;
    const [ax, az] = this.heading(n), [bx, bz] = this.down(to) ? this.heading(to) : [ux, uz];
    const top = this.stand(n), foot = Math.min(top, this.stand(to)), drop = top - foot;
    const bends = 1 + Math.floor(roll(n.i, n.j, this.seed ^ 7) * 2);
    const swing = Math.min(20, length * 0.13) * (drop > 14 ? 0.35 : 1) * (roll(n.i, n.j, this.seed ^ 8) < 0.5 ? 1 : -1);
    const pull = length * 0.85, px = new Float64Array(PARTS + 1), pz = new Float64Array(PARTS + 1);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k <= PARTS; k++) {
      const t = k / PARTS, t2 = t * t, t3 = t2 * t;
      const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2;
      const side = Math.sin(t * Math.PI * 2 * bends) * swing * Math.sin(Math.PI * t);
      const x = px[k] = a * n.x + b * ax * pull + c * to.x + d * bx * pull - uz * side;
      const z = pz[k] = a * n.z + b * az * pull + c * to.z + d * bz * pull + ux * side;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    // A big drop falls in one or two places. What is left of it goes down in steps of a block.
    const falls = drop >= TWO_FALLS ? [[0.3, 0.42], [0.62, 0.4]] : drop >= ONE_FALL ? [[0.35 + 0.3 * roll(n.i, n.j, this.seed ^ 9), 0.72]] : [];
    const steps = [];
    let rest = drop;
    for (const [at, part] of falls) { const by = Math.round(drop * part); steps.push([at, by]); rest -= by; }
    for (let q = 1; q <= rest; q++) steps.push([(q - 0.5) / rest, 1]);
    steps.sort((p, q) => p[0] - q[0]);
    const fed = this.feeders(n).some((m) => this.flow(m) >= LEAST_FLOW && m.e >= SEA);
    const wide = this.half(flow);
    return n.river = {
      from: n, to, px, pz, top, foot, drop, steps, flow, x0, x1, z0, z1,
      // A river with none above it wells up narrow.
      w0: fed ? wide : 1.3, w1: Math.max(wide, this.half(Math.min(this.flow(to), flow * 1.4))), early: fed ? 1 : 4,
    };
  }

  /** The lake where rivers end inland, or null. Kept clear of the rivers that go elsewhere. */
  lake(n) {
    if (n.lake !== undefined) return n.lake;
    const flow = this.flow(n);
    if (this.down(n) || n.e <= SEA_BED || flow < 2) return n.lake = null;
    let r = Math.min(62, 16 + 7 * Math.sqrt(flow));
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const e = this.river(this.point(n.i + a, n.j + b));
      if (!e || e.to === n) continue;
      for (let k = 0; k <= PARTS; k++) r = Math.min(r, (Math.hypot(e.px[k] - n.x, e.pz[k] - n.z) - e.w1 - 9) / 1.3);
    }
    return n.lake = r < 9 ? null : { x: n.x, z: n.z, level: this.stand(n), r };
  }

  /** The rivers and lakes that reach a TILE of land. */
  waters(x, z) {
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), key = tx * 65536 + tz;
    let t = this.tiles.get(key);
    if (t) return t;
    t = { rivers: [], lakes: [] };
    const mx = tx * TILE + TILE / 2, mz = tz * TILE + TILE / 2, ci = Math.floor(mx / CELL), cj = Math.floor(mz / ROW);
    const reach = WIDEST + TILE * 0.71 + 2;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const n = this.point(ci + i, cj + j), e = this.river(n), l = this.lake(n);
      if (e) {
        const far = reach + e.w1 * 3.2;
        if (e.x0 - far < mx && e.x1 + far > mx && e.z0 - far < mz && e.z1 + far > mz && Math.sqrt(nearest(e, mx, mz)) < far) t.rivers.push(e);
      }
      if (l && Math.hypot(l.x - mx, l.z - mz) < l.r * 1.32 + reach) t.lakes.push(l);
    }
    if (this.tiles.size > 6000) this.tiles.clear();
    this.tiles.set(key, t);
    return t;
  }

  /** The water over a column that rivers and lakes alone put there: its height, or 0. */
  wetAt(x, z, near, wob = this.fine(x * 0.03, z * 0.03)) {
    let level = 0;
    for (const e of near.rivers) {
      const d = Math.sqrt(nearest(e, x, z)), t = hit;
      if (d < widthAt(e, t) * (1 + 0.18 * wob)) { const s = levelIn(e, t); if (!level || s < level) level = s; }
    }
    for (const l of near.lakes) if (Math.hypot(x - l.x, z - l.z) < rimOf(l, x, z, wob) && (!level || l.level < level)) level = l.level;
    return level;
  }

  /**
   * Where the first plot could go, best guess first: beside a river near the
   * middle, `off` blocks from its bank. The river runs along the plot's edge,
   * so there is water for a farm and nothing is cut in two.
   */
  *plotsBeside(off) {
    const out = [];
    for (let i = -3; i <= 2; i++) for (let j = -3; j <= 2; j++) {
      const e = this.river(this.point(i, j));
      if (!e) continue;
      for (let k = 2; k < PARTS - 1; k++) {
        const dx = e.px[k + 1] - e.px[k - 1], dz = e.pz[k + 1] - e.pz[k - 1], l = Math.hypot(dx, dz) || 1, w = widthAt(e, k / PARTS) + off;
        for (const side of [1, -1]) {
          const x = Math.round(e.px[k] - (dz / l) * w * side), z = Math.round(e.pz[k] + (dx / l) * w * side), away = Math.hypot(x, z);
          if (away < 130) out.push({ x, z, away });
        }
      }
    }
    yield* out.sort((p, q) => p.away - q.away);
  }

  // ---- a column --------------------------------------------------------------

  /** Where column x, z is kept (keptH, keptW, keptKind), worked out if it is not. */
  at(x, z) {
    if (this.homeX !== this.map.centreX || this.homeZ !== this.map.centreZ) this.forget();
    const k = (z & (KEEP - 1)) * KEEP + (x & (KEEP - 1));
    if (this.keptX[k] !== x || this.keptZ[k] !== z) {
      this.work(x, z, k);
      if (this.wondrous && !this.placing) shapeWonder(this, x, z, k);
      this.keptX[k] = x; this.keptZ[k] = z;
    }
    return k;
  }

  /** The ground here before any wonder: its height, and its water's height in `rawWater`. */
  raw(x, z) {
    if (this.homeX !== this.map.centreX || this.homeZ !== this.map.centreZ) this.forget();
    this.work(x, z, KEEP * KEEP);
    this.rawWater = this.keptW[KEEP * KEEP];
    return this.keptH[KEEP * KEEP];
  }

  heightAt(x, z) { return this.keptH[this.at(x, z)]; }
  /** How high a river or a lake stands here, or 0. The sea is ChunkGen's. */
  waterAt(x, z) { return this.keptW[this.at(x, z)]; }
  /** Whether this is the open sea's bed. */
  isSea(x, z) { return this.keptKind[this.at(x, z)] === SEA_KIND; }
  /** Whether this is a sandy shore of the sea. */
  isShore(x, z) { return this.keptKind[this.at(x, z)] === SHORE_KIND; }

  work(x, z, k) {
    const c = this.countries?.shape(x, z) ?? null, broken = this.broken(x, z), wob = this.fine(x * 0.03, z * 0.03);
    let land = this.lie(x, z);
    const swell = this.hill(x * 0.0065, z * 0.0065) * 0.7 + this.hill(x * 0.017, z * 0.017) * 0.3;
    land += (2 + 24 * broken) * (swell * 0.5 + 0.35);
    const out = c && ease((Math.hypot(x, z) - 90) / 130);
    // The long swells of open country.
    if (c) land += c.roll * out * this.hill(x * 0.0043 + 200, z * 0.0043);
    // Tablelands: in places the hills are cut into level steps, the lowest just over the sea. The cliff between
    // two is a slope wherever a second field says so, which is the way up.
    if (broken > 0.05) {
      const shelf = ease((this.shelf(x * 0.0021, z * 0.0021) - 0.15) / 0.25) * ease(broken * 3);
      if (shelf > 0 && !(c && c.terrace > 0.5)) {
        const S = 9, q = (land - 4) / S, whole = Math.floor(q), way = ease((this.fine(x * 0.012 + 70, z * 0.012) - 0.1) / 0.25);
        const wall = mix(0.28, 1, way);
        land = mix(land, (whole + ease((q - whole - (1 - wall)) / wall)) * S + 4, shelf);
      }
    }
    // Minho's fields: steps of 3 with a wall to hold each, and ramps between them (ChunkGen lays the walls).
    const step = c ? ease(c.terrace * 1.6 - 0.4) * out * ease((this.shelf(x * 0.004 + 90, z * 0.004) + 0.55) / 0.3) : 0;
    if (step > 0) {
      const S = 3, q = land / S + this.fine(x * 0.02 + 40, z * 0.02) * 0.35, whole = Math.floor(q);
      const wall = mix(0.1, 1, ease((this.fine(x * 0.015 + 170, z * 0.015) - 0.25) / 0.2));
      land = mix(land, (whole + ease((q - whole - (1 - wall)) / wall)) * S, step);
    }
    // The desert: long ridges of sand, steeper on one side, and here and there a table of banded rock.
    if (c && c.dune > 0.05) {
      const across = this.hill(x * 0.021 + z * 0.009, z * 0.012 - x * 0.005 + 400), crest = 1 - Math.abs(across);
      land += c.dune * out * 6.5 * crest * crest * crest * crest * (0.55 + 0.45 * this.fine(x * 0.008 + 210, z * 0.008));
      const table = this.shelf(x * 0.0062 + 330, z * 0.0062) + 0.1 * this.fine(x * 0.05 + 330, z * 0.05);
      if (table > 0.44) land += 13 * ease(c.dune * 1.5 - 0.5) * out * ease((table - 0.44) / mix(0.05, 0.3, ease((this.fine(x * 0.014 + 90, z * 0.014) - 0.05) / 0.25)));
    }
    const up = this.raise(this.map.weigh(x, z).massif, land);
    // The coast: the ground drops away on both sides of the sea's edge, so there
    // is a beach and then deep water. In broken country the drop is a cliff.
    // Algarve's coves and headlands.
    if (c && c.algarve > 0.2 && land > SEA - 22 && land < SEA + 22) land += 10 * c.algarve * out * (this.fine(x * 0.017 + 300, z * 0.017) + 0.4 * this.fine(x * 0.05 + 300, z * 0.05)) * (1 - Math.abs(land - SEA) / 22);
    const off = land - SEA;
    let sandy = false, stack = 0;
    const marsh = c ? ease(c.marsh * 2 - 0.6) * out : 0;
    if (off > -30 && off < 30) {
      const cliff = c ? ease((c.cliff * 1.5 - 0.55 + 0.75 * this.shelf(x * 0.007 + 40, z * 0.007)) / 0.35) * out
        : ease((broken - 0.35) / 0.25) * ease((this.shelf(x * 0.006 + 40, z * 0.006) + 0.3) / 0.35);
      // Stacks: pieces of Algarve's cliff the sea has cut off.
      if (c && c.algarve > 0.5 && off < -2.5 && off > -11 && cliff > 0.4) {
        const n = this.fine(x * 0.052 + 500, z * 0.052);
        if (n > 0.7) stack = SEA + 4 + Math.min(9, (n - 0.7) * 70) + 4 * this.fine(x * 0.02 + 600, z * 0.02);
      }
      const lift = mix(3.5, c ? 11 + 4 * c.algarve : 11, cliff), wide = mix(0.8, 0.4, cliff), fades = mix(6, 11, cliff);
      land += lift * (1 - marsh) * Math.tanh(off / wide) * Math.exp(-(off * off) / (fades * fades));
      sandy = cliff < 0.5 && marsh < 0.5;
    }
    // Grain, so a gentle slope goes up in wandering edges rather than even terraces.
    const grain = this.fine(x * 0.043, z * 0.043) * (0.75 + 1.3 * broken) + this.fine(x * 0.11 + 9, z * 0.11) * 0.25;
    land += up + grain * Math.min(1, Math.abs(off) / 3) * (1 - 0.9 * step) * (c ? c.grain : 1);
    if (stack) land = Math.max(land, stack);
    // The marsh: firm ground a block or two over the sea's level, winding between pools of still water.
    if (marsh > 0) {
      const pool = this.fine(x * 0.031 + 700, z * 0.031) * 0.75 + this.fine(x * 0.085 + 700, z * 0.085) * 0.3;
      land = mix(land, 101.7 + 0.8 * this.hill(x * 0.02, z * 0.02) - 5.2 * ease((pool - 0.2) / 0.4), marsh);
    }

    // The rivers and lakes in reach cut their valleys: `cut` is how much of the
    // land is theirs, `floor` how high the valley's floor lies.
    const near = this.waters(x, z);
    let share = 0, sum = 0, left = 1, bank = Infinity, level = 0, inside = 0;
    for (const e of near.rivers) {
      const d = Math.sqrt(nearest(e, x, z)), t = hit, w = widthAt(e, t) * (1 + 0.18 * wob), out = d - w;
      const c = 1 - Math.max(0, out) / (w * 2 + 34 + 26 * (1 - broken));
      if (c <= 0) continue;
      const s = levelIn(e, t), g = c >= 1 ? 1e4 : (c * c) / (1.0001 - c);
      share += g; sum += g * s; left *= 1 - ease(c * 1.12);
      if (out < bank) bank = out;
      if (out < 0) { inside = Math.max(inside, -out); if (!level || s < level) level = s; }
    }
    for (const l of near.lakes) {
      const out = Math.hypot(x - l.x, z - l.z) - rimOf(l, x, z, wob), c = 1 - Math.max(0, out) / 46;
      if (c <= 0) continue;
      const g = c >= 1 ? 1e4 : (c * c) / (1.0001 - c);
      share += g; sum += g * l.level; left *= 1 - ease(c * 1.12);
      if (out < bank) bank = out;
      if (out < 0) { inside = Math.max(inside, -out); if (!level || l.level < level) level = l.level; }
    }
    let h = land;
    if (level) {
      h = level - Math.min(6, 1 + 0.55 * inside);
      // Out in the sea a river is only the sea.
      if (level <= SEA && land < h) h = land;
    } else if (share) {
      const s = sum / share, floor = s + 0.2 + bank * 0.045 + grain * Math.min(0.8, bank * 0.1);
      // Into the sea a valley's floor goes on only as a narrow bank.
      if (land >= SEA) h = mix(floor, land, left);
      else if (s > SEA + 0.5) h = mix(floor, land, Math.max(left, ease(bank / 9)));
      // The ground beside water is never under it.
      if (bank < 1.8) {
        for (let q = 0; q < 4; q++) {
          const by = this.wetAt(x + (q === 0 ? 1 : q === 1 ? -1 : 0), z + (q === 2 ? 1 : q === 3 ? -1 : 0), near);
          if (by > SEA && h < by) h = by;
        }
      }
    }
    h = Math.max(8, Math.min(190, Math.round(h)));
    this.keptH[k] = h;
    this.keptW[k] = level > h ? level : 0;
    this.keptKind[k] = land < SEA - 3 && h < SEA && level <= SEA ? SEA_KIND : sandy && !level && h >= SEA && land < SEA + 2.6 ? SHORE_KIND : 0;
  }
}
const SEA_KIND = 1, SHORE_KIND = 2;

/** How far along the river the last `nearest` came out, 0 to 1. */
let hit = 0;
/** The square of how far x, z is from a river's middle. */
function nearest(e, x, z) {
  const { px, pz } = e;
  let best = Infinity, at = 0;
  for (let k = 0; k < PARTS; k++) {
    const ax = px[k], az = pz[k], dx = px[k + 1] - ax, dz = pz[k + 1] - az, ox = x - ax, oz = z - az;
    let v = (ox * dx + oz * dz) / (dx * dx + dz * dz);
    v = v < 0 ? 0 : v > 1 ? 1 : v;
    const cx = ox - dx * v, cz = oz - dz * v, d = cx * cx + cz * cz;
    if (d < best) { best = d; at = k + v; }
  }
  hit = at / PARTS;
  return best;
}
const widthAt = (e, t) => mix(e.w0, e.w1, Math.min(1, t * e.early));
function levelIn(e, t) {
  let s = e.top;
  for (const [at, by] of e.steps) { if (t < at) break; s -= by; }
  return s;
}
/** How far a lake's shore is from its middle, on the side x, z is. */
function rimOf(l, x, z, wob) {
  const a = Math.atan2(z - l.z, x - l.x);
  return l.r * (1 + 0.16 * Math.sin(a * 3 + l.x) + 0.1 * Math.sin(a * 5 + l.z) + 0.05 * wob);
}
