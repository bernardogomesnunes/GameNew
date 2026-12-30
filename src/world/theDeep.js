import { createNoise2D, createNoise3D } from 'simplex-noise';
import { hash01 } from './ChunkGen.js';
import { inFuture } from './future.js';
import { deepCaveSite } from './deepCaves.js';
import { LICHEN_STONE, SUNSTONE_ORE, NIGHTSTONE_ORE } from '../config/blocks.js';

/**
 * The deep (UNDER-1, asked for directly: "caves that give megalophobia ...
 * 30 blocks below the minimum point of top soil contacting air, we should
 * start seeing caves that are like natural tunes, with big galleries full of
 * ores").
 *
 * Galleries 40 to 55 high and 80 to 150 long stand on a grid counted from the
 * settlement, one of them right under it, and round tunnels join each to its
 * neighbours. A tunnel comes out part way up a gallery's wall, and a ridge of
 * rock runs down from its mouth to the floor. Every answer is a column's, from
 * the seed and the home alone, so chunks agree at their edges and the land
 * worker makes the same rock as the game.
 *
 * Only a world whose `gen.depths` is set has them (see ChunkGen): a world
 * from before keeps its rock until its player opens it.
 */

/** What a new world is made with: 1 the caves, 2 the library and the tablets too, 3 the abandoned mines, 4 the goblin towns, 5 their vaults, 6 rivers that fill their channels (ChunkGen.levelInChannel), 7 the first vault past the last closed border, 8 the drowned cellar under the library (drowned.js). A world saved with a lower number gets the difference (see deepen.js). */
export const DEPTHS = 8;
/** From one gallery's middle to the next, before each is nudged. */
export const CELL = 128;
const NUDGE = 12;
/** Rock kept between a gallery's roof and the lowest ground near it. */
export const ROOF = 30;
/** The lowest floor, and what lies in anything deeper: lava, in a gallery with no lake. */
const LOWEST = 7, LAVA_TOP = 5, BOTTOM = 3;
/** A gallery lower than this between floor and roof is not worth having. */
const LEAST_HIGH = 30;
/** The home gallery keeps its middle clear: the library stands there (UNDER-2). */
const HOME_CLEAR = 30;
/** Blocks of rock round a gallery that ordinary caves leave alone, so its walls are whole. */
const SHELL = 6;
/** A tunnel's half width, and how much it varies: 5 to 9 blocks across. */
const TUBE = 2.7, TUBE_MORE = 1.8;
/** Headroom above a tunnel's floor, and how steep it may run. */
const TUNNEL_SLOPE = 0.6;

const AIR = 0, STONE = 3, LICHEN = LICHEN_STONE, WATER = 11, LAVA = 45, GREY_STONE = 238;
const COAL = 379, IRON = 38, COPPER = 39, GOLD = 40, AMETHYST = 254, DIAMOND = 250;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

/** What was worked out for this generator, let go of when the settlement moves. */
function memo(gen) {
  const { centreX, centreZ } = gen.biomes;
  let m = gen._deep;
  if (!m || m.x !== centreX || m.z !== centreZ) {
    m = gen._deep = { x: centreX, z: centreZ, galleries: new Map(), tunnels: new Map(), chunks: new Map(), noise: m?.noise ?? null };
  }
  return m;
}

function noises(gen) {
  const m = memo(gen);
  if (!m.noise) {
    const rand = (salt) => { let i = 0; return () => hash01(i++, salt, gen.seed ^ 0x5de7); };
    m.noise = { wall: createNoise2D(rand(1)), floor: createNoise2D(rand(2)), seam: createNoise3D(rand(3)) };
  }
  return m.noise;
}

/**
 * The gallery of one square of the grid, or null: its middle, its half
 * lengths, the way it lies, its floor and its roof. The home square and the
 * eight round it always have one if the ground is high enough.
 */
export function galleryAt(gen, gx, gz) {
  const m = memo(gen), key = `${gx},${gz}`;
  if (!m.galleries.has(key)) m.galleries.set(key, findGallery(gen, gx, gz));
  return m.galleries.get(key);
}

function findGallery(gen, gx, gz) {
  const roll = (salt) => hash01(gx, gz, gen.seed ^ salt);
  const home = gx === 0 && gz === 0;
  if (Math.max(Math.abs(gx), Math.abs(gz)) > 1 && roll(0x61d1) < 0.2) return null;
  const { centreX, centreZ } = gen.biomes;
  const x = Math.round(centreX + gx * CELL + (home ? 0 : (roll(0x71a3) * 2 - 1) * NUDGE));
  const z = Math.round(centreZ + gz * CELL + (home ? 0 : (roll(0x83b9) * 2 - 1) * NUDGE));
  if (inFuture(x - CELL, centreX)) return null;
  // The eight round home are kept smaller, so there is rock and a real tunnel between.
  const ring = Math.max(Math.abs(gx), Math.abs(gz)) === 1;
  const a = home ? 60 : 40 + roll(0x9c55) * (ring ? 16 : 35), b = home ? 46 : Math.min(a, 29 + roll(0xa1f7) * (ring ? 11 : 17));
  // The old cave complexes, far out, keep their own halls.
  const old = deepCaveSite(gen, x, z);
  if (old && x > old.x - 70 - a && x < old.x + 130 + a && z > old.z - 40 - a && z < old.z + 50 + a) return null;
  // The roof stays ROOF under the lowest ground anywhere over it.
  let low = Infinity;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) low = Math.min(low, gen.heightAt(Math.round(x + i * a * 0.3), Math.round(z + j * a * 0.3)));
  const roof = low - ROOF - 1;
  const floor = Math.max(LOWEST, Math.min(home ? 12 : 30, Math.round(roof - 40 - roll(0xb2e1) * 15)));
  if (roof - floor < LEAST_HIGH) return null;
  const turn = roll(0xc30d) * Math.PI;
  return { gx, gz, x, z, a, b, cos: Math.cos(turn), sin: Math.sin(turn), floor, roof: Math.min(roof, floor + 55), home, wet: home || roll(0xd417) < 0.55 };
}

/** How many blocks inside a gallery's wall a column is: below 0 it is in the rock. */
export function insideBy(gen, g, x, z) {
  const dx = x - g.x, dz = z - g.z;
  const q = Math.hypot((dx * g.cos + dz * g.sin) / g.a, (dz * g.cos - dx * g.sin) / g.b);
  if (q > 1.4) return -99;
  const { wall } = noises(gen);
  return (1 - q - 0.14 * wall(x / 38, z / 38) - 0.045 * wall(x / 11 + 60, z / 11)) * g.b;
}

/** Where a tunnel towards (tx, tz) leaves a gallery: just inside its wall on that side. */
function mouthTowards(gen, g, tx, tz) {
  const far = Math.hypot(tx - g.x, tz - g.z), ux = (tx - g.x) / far, uz = (tz - g.z) / far;
  let r = 12;
  while (r < g.a * 1.35 && insideBy(gen, g, g.x + ux * (r + 1), g.z + uz * (r + 1)) > 3) r++;
  return { x: g.x + ux * r, z: g.z + uz * r, ux: -ux, uz: -uz, r };
}

/**
 * The tunnel from a square's gallery to the one east (0) or south (1) of it,
 * or null: points along its floor, each with a half width, and how each end
 * comes out — `mouths`, a height above the gallery floor and the ridge down.
 */
function tunnelAt(gen, gx, gz, south) {
  const m = memo(gen), key = `${gx},${gz},${south}`;
  if (!m.tunnels.has(key)) m.tunnels.set(key, digTunnel(gen, gx, gz, south));
  return m.tunnels.get(key);
}

function digTunnel(gen, gx, gz, south) {
  const from = galleryAt(gen, gx, gz), to = galleryAt(gen, gx + (south ? 0 : 1), gz + (south ? 1 : 0));
  if (!from || !to) return null;
  const roll = (salt) => hash01(gx * 2 + south, gz, gen.seed ^ salt);
  if (!from.home && !to.home && roll(0x3b1d) < 0.12) return null;
  const mouth = (g, other, salt) => {
    const end = mouthTowards(gen, g, other.x, other.z);
    const most = Math.min(22, (g.roof - g.floor) * 0.45, (end.r - (g.home ? HOME_CLEAR + 5 : 8)) / 1.5);
    return { ...end, g, up: roll(salt) < 0.25 ? 1 : Math.max(1, Math.round(most * (0.55 + 0.45 * roll(salt + 1)))) };
  };
  const A = mouth(from, to, 0x4c2f), B = mouth(to, from, 0x5d3a);
  const length = Math.max(6, Math.hypot(B.x - A.x, B.z - A.z));
  // Too steep to walk: the higher mouth comes down.
  const over = (A.g.floor + A.up) - (B.g.floor + B.up), limit = length * TUNNEL_SLOPE;
  if (over > limit) A.up = Math.max(1, Math.round(A.up - (over - limit)));
  if (-over > limit) B.up = Math.max(1, Math.round(B.up - (-over - limit)));
  const y0 = A.g.floor + A.up, y1 = B.g.floor + B.up;
  const { floor } = noises(gen);
  const steps = Math.ceil(length * 1.25 / 1.2), points = [];
  const nx = -(B.z - A.z) / length, nz = (B.x - A.x) / length, bend = Math.min(15, length * 0.3) * (roll(0x6e44) * 2 - 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, mid = Math.sin(Math.PI * t), off = bend * mid + 4 * mid * floor(i / 9, gx * 31 + gz * 17 + south * 7);
    points.push({ x: A.x + (B.x - A.x) * t + nx * off, z: A.z + (B.z - A.z) * t + nz * off,
      y: Math.round(y0 + (y1 - y0) * smooth(t)), r: TUBE + TUBE_MORE * (0.5 + 0.5 * floor(i / 7 + 40, gx * 13 - gz * 29 + south)) });
  }
  return { points, mouths: [A, B] };
}

/** Every point of the tunnels of a square and those round it, for whoever builds in the rock beside them. */
export function tunnelPoints(gen, gx, gz) {
  const out = [];
  for (let i = -2; i <= 1; i++) for (let j = -2; j <= 1; j++) for (const south of [0, 1]) out.push(...tunnelAt(gen, gx + i, gz + j, south)?.points ?? []);
  return out;
}

/** The tunnel mouths that open into a gallery. */
function mouthsOf(gen, g) {
  if (g.mouths) return g.mouths;
  const { gx, gz } = g, out = [];
  for (const [x, z, south] of [[gx, gz, 0], [gx, gz, 1], [gx - 1, gz, 0], [gx, gz - 1, 1]]) {
    for (const end of tunnelAt(gen, x, z, south)?.mouths ?? []) if (end.g === g) out.push(end);
  }
  return g.mouths = out;
}

/** The pillars a gallery was left with, clear of the ridges and of the library's ground. */
function pillarsOf(gen, g) {
  if (g.pillars) return g.pillars;
  const out = [], ends = mouthsOf(gen, g);
  for (let i = 0; i < 7; i++) {
    const roll = (salt) => hash01(g.x + i * 101, g.z - i * 57, gen.seed ^ salt);
    const turn = roll(0x1f3) * Math.PI * 2, far = 0.25 + 0.5 * roll(0x2e7);
    const u = Math.cos(turn) * far * g.a, v = Math.sin(turn) * far * g.b;
    const x = g.x + u * g.cos - v * g.sin, z = g.z + u * g.sin + v * g.cos, r = 2.5 + roll(0x3d9) * 3.5;
    if (g.home && Math.hypot(x - g.x, z - g.z) < HOME_CLEAR + r) continue;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 22)) continue;
    if (ends.some((e) => {
      const s = Math.max(0, Math.min(e.up * 1.5 + 4, (x - e.x) * e.ux + (z - e.z) * e.uz));
      return Math.hypot(x - e.x - e.ux * s, z - e.z - e.uz * s) < r + 7;
    })) continue;
    out.push({ x, z, r });
  }
  return g.pillars = out;
}

/** A gallery's open span over one column, or null in its walls and pillars. */
function galleryColumn(gen, g, x, z, d) {
  if (d <= 0) return null;
  const { wall, floor: rough } = noises(gen);
  const high = g.roof - g.floor;
  const t = clamp01(d / (g.b * 0.5));
  let ceiling = g.floor + high * (0.5 + 0.5 * Math.sqrt(1 - (1 - t) * (1 - t))) - 2.5 * (1 + rough(x / 9, z / 9));
  let floor = g.floor + 1.8 * rough(x / 21 + 9, z / 21);
  const fromMiddle = Math.hypot(x - g.x, z - g.z);
  // Pits and lake beds: the floor falls away.
  const pit = wall(x / 47 - 80, z / 47) + (g.home ? 0.45 : -0.12);
  if (pit > 0 && !(g.home && fromMiddle < HOME_CLEAR)) floor -= Math.min(1, pit * 3.2) * 12;
  // The library's ground: level, a little above the lake round it.
  if (g.home && fromMiddle < HOME_CLEAR) floor = g.floor + (fromMiddle < HOME_CLEAR - 5 ? 0 : 0.8 * rough(x / 8, z / 8));
  // Ledges along the walls, where the rock was harder.
  const ledge = wall(x / 29 + 200, z / 29);
  const wide = 9 * clamp01((ledge - 0.05) * 3);
  if (d < wide) floor = Math.max(floor, g.floor + 6 + 3 * Math.round(4 * clamp01(0.5 + rough(x / 60, z / 60 + 30))));
  else if (d < 4) floor += (4 - d) * 0.9;
  // Hanging rock, and what has dripped up under it.
  const sx = Math.floor(x / 9), sz = Math.floor(z / 9), drip = hash01(sx, sz, gen.seed ^ 0x77e1);
  if (drip < 0.42) {
    const px = sx * 9 + 2 + hash01(sx, sz, 0x11) * 5, pz = sz * 9 + 2 + hash01(sx, sz, 0x12) * 5;
    const r = 1.3 + drip * 5, off = Math.hypot(x - px, z - pz);
    if (off < r) {
      ceiling -= (5 + drip * 32) * (1 - off / r);
      if (drip < 0.16 && !g.home) floor += (3 + drip * 22) * (1 - off / r);
    }
  }
  for (const p of pillarsOf(gen, g)) {
    const off = Math.hypot(x - p.x, z - p.z) + 0.9 * rough(x / 5, z / 5);
    if (off < p.r) return null;
    const k = 1 - (off - p.r) / 8;
    if (k > 0) { ceiling -= k * k * high * 0.42; floor += k * k * k * high * 0.3; }
  }
  // The ridges running down from the tunnels' mouths.
  for (const e of mouthsOf(gen, g)) {
    const s = (x - e.x) * e.ux + (z - e.z) * e.uz, side = Math.abs((x - e.x) * e.uz - (z - e.z) * e.ux);
    if (s < -7 || s > e.up * 1.5 + 6 || side > 14) continue;
    const wideAt = s < 4 ? 4.5 : 2.4;
    const top = g.floor + e.up - Math.max(0, s - 3) / 1.5;
    const h = top - Math.max(0, side - wideAt) * (2.2 + rough(x / 6, z / 6));
    if (side <= wideAt) { if (h >= g.floor - 1) floor = h; ceiling = Math.max(ceiling, h + 7); } else if (h > floor) floor = h;
  }
  floor = Math.max(BOTTOM + 1, Math.round(floor));
  ceiling = Math.min(g.roof, Math.round(ceiling));
  return ceiling - floor >= 3 ? { floor, ceiling } : null;
}

/**
 * One chunk of the deep, or null where there is none: `block(lx, y, lz)` is
 * what lies there — AIR, water, lava, or the rock of a wall with its ore —
 * and -1 where the deep has no say.
 */
export function deepChunk(gen, cx, cz) {
  if (!gen.depths) return null;
  const { chunks } = memo(gen), key = `${cx},${cz}`;
  if (chunks.has(key)) return chunks.get(key);
  const made = carve(gen, cx, cz);
  if (chunks.size >= 128) chunks.clear();
  chunks.set(key, made);
  return made;
}

const W = 18;
/** The furthest from the middle of its square a gallery can touch a chunk: its longest half, its nudge both ways, and the chunk's own. */
const GALLERY_REACH = 75 * 1.35 + 14 + NUDGE * Math.SQRT2;
/** The same for a tunnel, off the line between two squares: nudge, bend, width and half a chunk. */
const TUNNEL_REACH = NUDGE * Math.SQRT2 + 19 + TUBE + TUBE_MORE + 14;

function carve(gen, cx, cz) {
  const { centreX, centreZ } = gen.biomes;
  const x0 = cx * 16 - 1, z0 = cz * 16 - 1, midX = x0 + 9, midZ = z0 + 9;
  const gx = Math.round((midX - centreX) / CELL), gz = Math.round((midZ - centreZ) / CELL);
  const galleries = [], points = [];
  // Only what can reach this chunk is worked out: finding a gallery reads 81 heights of the land over it.
  const midOf = (i, j) => [centreX + (gx + i) * CELL - midX, centreZ + (gz + j) * CELL - midZ];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (Math.hypot(...midOf(i, j)) > GALLERY_REACH) continue;
    const g = galleryAt(gen, gx + i, gz + j);
    if (g && Math.hypot(g.x - midX, g.z - midZ) < g.a * 1.35 + 14) galleries.push(g);
  }
  for (let i = -2; i <= 1; i++) for (let j = -2; j <= 1; j++) for (const south of [0, 1]) {
    const [ox, oz] = midOf(i, j), along = south ? oz : ox, aside = south ? ox : oz;
    if (Math.abs(aside) > TUNNEL_REACH || along > TUNNEL_REACH || along < -CELL - TUNNEL_REACH) continue;
    for (const p of tunnelAt(gen, gx + i, gz + j, south)?.points ?? []) {
      if (Math.abs(p.x - midX) < 9 + p.r + 3 && Math.abs(p.z - midZ) < 9 + p.r + 3) points.push(p);
    }
  }
  if (!galleries.length && !points.length) return null;
  const cols = new Array(W * W).fill(null);
  let top = 0, any = false;
  for (let i = 0; i < W; i++) for (let k = 0; k < W; k++) {
    const x = x0 + i, z = z0 + k;
    let col = null;
    const hold = (lo, hi) => { col ??= { spans: [], lo: 999, hi: 0, wet: 0, liquid: AIR, base: 0, pale: 0 }; col.lo = Math.min(col.lo, lo); col.hi = Math.max(col.hi, hi); };
    for (const g of galleries) {
      const d = insideBy(gen, g, x, z);
      if (d < -SHELL) continue;
      hold(BOTTOM, g.roof + SHELL);
      col.base = g.floor;
      const span = galleryColumn(gen, g, x, z, d);
      if (!span) continue;
      col.spans.push(span);
      if (g.wet) { col.wet = g.floor - 1; col.liquid = WATER; } else { col.wet = LAVA_TOP; col.liquid = LAVA; }
    }
    let best = null, near = 1.7;
    for (const p of points) {
      const off = Math.hypot(x - p.x, z - p.z) / p.r;
      if (off < near) { near = off; best = p; }
    }
    if (best) {
      hold(best.y - 3, best.y + 13);
      col.base ||= best.y;
      const ceiling = best.y + Math.round(best.r * 2 * Math.sqrt(Math.max(0, 1 - near * near)));
      if (near < 1 && ceiling >= best.y + 2) join(col.spans, { floor: best.y, ceiling });
    }
    if (!col) continue;
    any = true;
    // Grey stone below, the common stone above: the rock darkens on the way down.
    col.pale = col.base + 22 + 14 * noises(gen).floor(x / 26, z / 26);
    cols[k * W + i] = col;
    if (i > 0 && i < W - 1 && k > 0 && k < W - 1) top = Math.max(top, col.hi);
  }
  return any ? { top, cols, block: (lx, y, lz) => blockAt(gen, noises(gen).seam, cols, x0 + 1 + lx, y, z0 + 1 + lz, (lz + 1) * W + lx + 1) } : null;
}

/** Adds a span to a column's, running into one it touches. */
function join(spans, s) {
  for (const o of spans) {
    if (s.floor <= o.ceiling + 1 && s.ceiling >= o.floor - 1) {
      // The higher floor stays where a tunnel lands on its ledge; its headroom opens the gallery's.
      o.ceiling = Math.max(o.ceiling, s.ceiling);
      if (s.floor < o.floor && o.floor - s.floor > 1) o.floor = s.floor;
      return;
    }
  }
  spans.push(s);
}

function openAt(col, y) {
  if (col) for (const s of col.spans) if (y >= s.floor && y <= s.ceiling) return true;
  return false;
}

function blockAt(gen, seam, cols, x, y, z, i) {
  const col = cols[i];
  if (!col || y < BOTTOM || y < col.lo || y > col.hi) return -1;
  if (openAt(col, y)) return y <= col.wet ? col.liquid : AIR;
  const seen = openAt(col, y + 1) || openAt(col, y - 1)
    || openAt(cols[i - 1], y) || openAt(cols[i + 1], y) || openAt(cols[i - W], y) || openAt(cols[i + W], y);
  if (seen) {
    const lit = lichenAt(gen, x, y, z, y > LAVA_TOP + 1 && [col, cols[i - 1], cols[i + 1], cols[i - W], cols[i + W]].every((c) => !c || y > c.wet + 1));
    if (lit) return lit;
  }
  if (seen || openAt(col, y + 2)) {
    const ore = seamAt(gen, seam, x, y, z, seen);
    if (ore) return ore;
  }
  return y < col.pale ? GREY_STONE : STONE;
}

/**
 * Ore in a wall: bands a block or two thick that run along it for a while.
 * Coal and copper high up, gold and amethyst lower, and a very few diamonds
 * by the lowest floors.
 */
function seamAt(gen, seam, x, y, z, seen) {
  if (Math.abs(seam(x / 13 + 300, y / 6, z / 13)) > 0.13) return 0;
  const rich = 0.36 + y / 260;
  if (seam(x / 31, y / 24 + 90, z / 31) < rich) return 0;
  const kind = hash01(Math.floor(x / 26) * 7 + Math.floor(y / 11), Math.floor(z / 26), gen.seed ^ 0x2ac9);
  if (y < 14 && seen && hash01(x, z, gen.seed ^ (0x99 + y)) < 0.02) return DIAMOND;
  if (y < 32) return kind < 0.3 ? GOLD : kind < 0.45 ? AMETHYST : kind < 0.8 ? IRON : COAL;
  return kind < 0.4 ? COAL : kind < 0.7 ? COPPER : kind < 0.95 ? IRON : GOLD;
}

/** Glowing lichen, a few small patches far apart, and now and then a ring ore by the lowest floors. */
function lichenAt(gen, x, y, z, dry) {
  if (y < 30 && dry) {
    const r = hash01(x, z, gen.seed ^ (0xd1c3 + y * 0x35f));
    if (r < 0.0006) return SUNSTONE_ORE;
    if (r < 0.0012) return NIGHTSTONE_ORE;
  }
  const N = 13, i = Math.floor(x / N), j = Math.floor(y / N), k = Math.floor(z / N);
  if (hash01(i * 31 + j, k, gen.seed ^ 0x61cb) > 0.42) return 0;
  const at = (salt) => 3 + hash01(i * 17 + j * 5, k, salt) * (N - 6);
  const off = Math.hypot(x - i * N - at(0x21), y - j * N - at(0x22), z - k * N - at(0x23));
  return off < 1.2 + 1.6 * hash01(x + y * 31, z, 0x24) ? LICHEN : 0;
}
