import {
  SINTER, GREEN_MAT, YELLOW_MAT, ORANGE_MAT, RUST_MAT, GLOW_GILLS, GILL_LAMP, RED_PUFF, LILAC_PUFF, PALE_PUFF, FERN,
} from '../config/wildLand.js';

/**
 * The wonders of the land (LAND-3; owner, 30 December: "It should feel enchanted
 * whimsical and magical"): the Rainbow Spring, a hot pool with rings of colour
 * round it and a geyser beside it, and the Mushroom Wood, where the mushrooms are
 * as tall as houses. One of the two always stands inside the Age 5 border, and
 * more of both lie farther out.
 *
 * Where they stand is worked out from the land without them (Landform.raw), so
 * every chunk, worker and far view agrees. The spring then changes the land round
 * it: Landform.at asks `shapeWonder` last. What stands on it is world/ChunkGen.js's
 * to ask for, and what it does to you is game/GameWonders.js.
 */
const CAP_RED = 505, CAP_LILAC = 506, STEM = 507, CAP_PALE = 516;
const SMALL_MUSHROOMS = [565, 566, 567];
const MOSS = 22, DARK_MOSS = 46, FOREST_FLOOR = 147;
const SEA = 100;

/** How far each reaches from its middle, with the ground eased into the land round it. */
export const SPRING_HALF = 26;
const WOOD_NEAR = 24, WOOD_FAR = 32;
/** The far edge of the Age 5 border, in blocks from the start's middle. */
export const NEAR_BORDER = 80;
/** How near the start's middle one may come: the first plot is 16 blocks to each side. */
const NEAREST = 42;
/** How far out the others are looked for, and which kind: the near one's, or the other. */
const FARTHER = [[230, 340, 1], [420, 640, 0], [620, 900, 1], [820, 1150, 0]];

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
function roll(x, z, salt) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- where they stand ----------------------------------------------------------

/** Every wonder of a Landform: [{ kind, x, z, y, half, near }], the near one first. None while the start is being chosen. */
export function wondersOf(form) {
  if (!form?.wondrous || form.placing) return NONE;
  if (form.homeX !== form.map.centreX || form.homeZ !== form.map.centreZ) form.forget();
  if (form.wonders) return form.wonders;
  const seed = form.seed, home = form.map, out = [];
  form.wonders = NONE; // what is asked for from here on is the land without them
  const first = roll(seed, 3, 0x91a1) < 0.5 ? 'spring' : 'mushroom_wood', other = first === 'spring' ? 'mushroom_wood' : 'spring';
  out.push(nearSite(form, first));
  FARTHER.forEach(([lo, hi, swap], k) => {
    const kind = swap ? other : first, half = kind === 'spring' ? SPRING_HALF : WOOD_FAR;
    let best = null;
    // Twelve tries round the compass: the first that is dry and level, or the best of them if that is fair.
    for (let q = 0; q < 12; q++) {
      const a = (roll(seed, 11 + k, 0x91a2) + q * 0.381966) * Math.PI * 2, r = lo + (hi - lo) * roll(seed, 20 + k * 12 + q, 0x91a3);
      const x = Math.round(home.centreX + Math.cos(a) * r), z = Math.round(home.centreZ + Math.sin(a) * r);
      if (out.some((w) => Math.hypot(w.x - x, w.z - z) < 150)) continue;
      const s = groundOf(form, x, z, half, 6);
      if (s.wet * 4 + s.rough < (best?.score ?? (kind === 'spring' ? 9 : 14))) best = { kind, x, z, y: s.y, half, near: false, score: s.wet * 4 + s.rough };
      if (best && best.score <= 5) break;
    }
    if (best) out.push(best);
  });
  for (const w of out) { w.seed = Math.floor(roll(w.x, w.z, seed ^ 0x91a4) * 1e6); w.wonder = true; w.blocks = []; }
  return form.wonders = out;
}
const NONE = [];

/** How the ground lies under a circle: its middling height, how much it varies, and how many of the points looked at are wet. */
function groundOf(form, x, z, half, step) {
  const hs = [];
  let wet = 0;
  for (let dx = -half; dx <= half; dx += step) for (let dz = -half; dz <= half; dz += step) {
    if (dx * dx + dz * dz > half * half) continue;
    const h = form.raw(x + dx, z + dz);
    if (form.rawWater || h < SEA + 1) wet++;
    hs.push(h);
  }
  hs.sort((a, b) => a - b);
  const n = hs.length - 1;
  return { y: hs[n >> 1], rough: hs[Math.ceil(n * 0.95)] - hs[Math.floor(n * 0.05)], wet };
}

/** The one inside the Age 5 border: always found, the best ground there is. */
function nearSite(form, kind) {
  const half = kind === 'spring' ? SPRING_HALF : WOOD_NEAR, far = NEAR_BORDER - half, G = 4, N = NEAR_BORDER / G;
  const cx = form.map.centreX, cz = form.map.centreZ, W = N * 2 + 1, hs = new Int16Array(W * W), wet = new Uint8Array(W * W);
  for (let i = 0; i < W; i++) for (let j = 0; j < W; j++) {
    const h = form.raw(cx + (i - N) * G, cz + (j - N) * G);
    hs[i * W + j] = h; wet[i * W + j] = form.rawWater || h < SEA + 1 ? 1 : 0;
  }
  let best = null;
  const R = Math.floor(half / G), all = [];
  for (let i = -Math.floor(far / G); i <= far / G; i++) for (let j = -Math.floor(far / G); j <= far / G; j++) {
    if (Math.max(Math.abs(i), Math.abs(j)) * G < NEAREST) continue;
    let w = 0;
    all.length = 0;
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      if ((a * a + b * b) * G * G > half * half) continue;
      const k = (i + a + N) * W + j + b + N;
      w += wet[k]; all.push(hs[k]);
    }
    all.sort((p, q) => p - q);
    const rough = all[Math.ceil((all.length - 1) * 0.95)] - all[Math.floor((all.length - 1) * 0.05)];
    const score = w * 3 + rough + Math.hypot(i, j) * 0.12 + roll(i, j, form.seed ^ 0x91a5) * 1.5;
    if (!best || score < best.score) best = { kind, x: cx + i * G, z: cz + j * G, y: all[all.length >> 1], half, near: true, score, wet: w };
  }
  return best;
}

/**
 * The wonder that column x, z belongs to, or null. Asked several times for every
 * column, so the answer for the last square of 32 by 32 is kept: nearly all have none.
 */
export function wonderAt(form, x, z) {
  const all = wondersOf(form), i = x >> 5, j = z >> 5;
  if (form.nearOf !== all || form.nearI !== i || form.nearJ !== j) {
    form.nearOf = all; form.nearI = i; form.nearJ = j;
    form.nearWonder = all.find((w) => w.x + w.half >= i * 32 && w.x - w.half < i * 32 + 32 && w.z + w.half >= j * 32 && w.z - w.half < j * 32 + 32) ?? null;
  }
  const w = form.nearWonder;
  return w && (x - w.x) ** 2 + (z - w.z) ** 2 <= w.half * w.half ? w : null;
}

// ---- the Rainbow Spring --------------------------------------------------------

/** From the middle: deep water, warm shallows, and the ground over that is the spring's own; past EASE_FROM it goes over into the land. */
const DEEP = 5, SHALLOW = 9.2, MOUND = 12, EASE_FROM = 20.5;
/** The geyser's cone stands this far from the middle, and is this wide. */
const CONE_AT = 16.5, CONE = 4.4;
/** How high the ground stands at the vent and at its lip, over the ground round the spring. */
const VENT_DEEP = 1, LIP = 3;

/** Where a spring's geyser stands: { x, z, y }, y the water's top in its vent. */
export function geyserOf(w) {
  if (!w.geyser) {
    const a = (w.seed % 997) / 997 * Math.PI * 2;
    w.geyser = { x: w.x + Math.round(Math.cos(a) * CONE_AT), z: w.z + Math.round(Math.sin(a) * CONE_AT), y: w.y + LIP };
  }
  return w.geyser;
}

/** The colours run out in tongues: how far column x, z lies along them. */
function along(w, x, z) {
  const d = Math.hypot(x - w.x, z - w.z), a = Math.atan2(z - w.z, x - w.x), s = w.seed;
  const tongue = Math.sin(a * 5 + s) + 0.7 * Math.sin(a * 9 + s * 1.7) + 0.5 * Math.sin(a * 17 + s * 2.3);
  return d + tongue * (d < 8 ? 0.25 : 0.25 + (d - 8) * 0.16) + (roll(x, z, s) - 0.5) * 0.9;
}

/** The spring's own ground at a column: { h, water, top } or null where the land is as it was. */
function springColumn(w, x, z) {
  const d = Math.hypot(x - w.x, z - w.z);
  if (d > SPRING_HALF + 0.01) return null;
  const g = geyserOf(w), c = Math.hypot(x - g.x, z - g.z);
  if (x === g.x && z === g.z) return { h: w.y + VENT_DEEP, water: w.y + LIP, top: SINTER };
  const lean = c + (roll(x, z, w.seed ^ 0x52) - 0.5) * 0.9;
  if (c < 1.5) return { h: w.y + LIP, water: 0, top: SINTER };
  if (lean < CONE) return { h: w.y + (lean < 2.9 ? 2 : 1), water: 0, top: SINTER };
  const v = along(w, x, z), level = w.y + 1;
  if (d < DEEP) return { h: level - 2 - Math.round((DEEP - d) * 0.9), water: level, top: SINTER };
  if (d < SHALLOW) return { h: level - 1, water: level, top: v < 6.4 ? SINTER : v < 8 ? GREEN_MAT : YELLOW_MAT };
  const top = v < 10.8 ? YELLOW_MAT : v < 13.6 ? ORANGE_MAT : v < 16.2 ? RUST_MAT : SINTER;
  return { h: d < MOUND ? level : w.y, water: 0, top };
}

/**
 * The land a wonder makes of raw ground `h` high with water `water`, written over
 * the column kept at k (Landform.at). The Mushroom Wood stands on the land as it is.
 */
export function shapeWonder(form, x, z, k) {
  const w = wonderAt(form, x, z);
  if (!w || w.kind !== 'spring') return;
  const s = springColumn(w, x, z), d = Math.hypot(x - w.x, z - w.z);
  const out = ease((d - EASE_FROM) / (SPRING_HALF - EASE_FROM));
  if (out <= 0) { form.keptH[k] = s.h; form.keptW[k] = s.water; form.keptKind[k] = 0; return; }
  if (form.keptW[k]) return;
  form.keptH[k] = Math.round(s.h + (form.keptH[k] - s.h) * out);
}

/** The block on the spring's ground at a column, wet or dry, or 0 where the land's own ground shows. */
export function springTop(form, x, z) {
  const w = wonderAt(form, x, z);
  if (!w || w.kind !== 'spring') return 0;
  const d = Math.hypot(x - w.x, z - w.z);
  // The pale crust thins out into the grass.
  if (d > 18 && roll(x, z, w.seed ^ 0x51) < ease((d - 18) / 6)) return 0;
  return springColumn(w, x, z)?.top ?? 0;
}

/** Whether a column is the spring's own ground: nothing grows or lies there. */
export function springBare(form, x, z) {
  const w = wonderAt(form, x, z);
  return !!w && w.kind === 'spring' && Math.hypot(x - w.x, z - w.z) < EASE_FROM + 1.5;
}

/** The spring whose warm water is at a column, or null. */
export function warmAt(form, x, z) {
  const w = wonderAt(form, x, z);
  return w?.kind === 'spring' && Math.hypot(x - w.x, z - w.z) < SHALLOW ? w : null;
}

// ---- the Mushroom Wood ---------------------------------------------------------

/** The Mushroom Wood a column is in, or null: its edge wanders. */
export function mushroomWoodAt(form, x, z) {
  const w = wonderAt(form, x, z);
  if (!w || w.kind !== 'mushroom_wood') return null;
  const d = Math.hypot(x - w.x, z - w.z), a = Math.atan2(z - w.z, x - w.x);
  return d < w.half - 2.5 + 1.3 * Math.sin(a * 4 + w.seed) + Math.sin(a * 7 + w.seed * 1.3) ? w : null;
}

const RED = { wood: STEM, leaves: CAP_RED, gills: GLOW_GILLS, lamp: GILL_LAMP }, LILAC = { ...RED, leaves: CAP_LILAC }, PALE = { ...RED, leaves: CAP_PALE };
/** The red ones you bounce up, lowest first: how far from the middle, how high the cap's top stands over the middle's ground, and how wide it is. */
const CLIMB = [[17, 3, 2.3], [15.5, 6, 2.6], [12.5, 9, 3], [8.5, 12, 3.2], [0, 15, 5.4]];
const TURN = 0.5;

/**
 * The great mushrooms of a wood by the column each stands on. A ring of red ones
 * goes up in steps to the tallest in the middle, and lilac and pale ones stand
 * round them wherever there is room.
 */
export function mushroomsOf(form, w) {
  if (w.mushrooms) return w.mushrooms;
  const all = w.mushrooms = new Map(), caps = [], ground = (x, z) => form.heightAt(x, z), dry = (x, z) => !form.waterAt(x, z) && ground(x, z) >= SEA;
  const add = (x, z, style, top, r) => {
    x = Math.round(x); z = Math.round(z);
    const g = ground(x, z), trunk = Math.max(1, top - g - (r > 4.5 ? 3 : 2));
    all.set(x * 65536 + z, { x, z, tree: { style, trunk, ground: g, size: 'normal', form: 'mushroom', canopy: r } });
    caps.push({ x, z, r, top });
  };
  const y = ground(w.x, w.z), from = (w.seed % 628) / 100, way = w.seed & 1 ? 1 : -1;
  CLIMB.forEach(([d, up, r], k) => {
    // A column in water gives its place to the next dry one round the ring.
    for (let q = 0; q < 8; q++) {
      const a = from + way * (k * TURN + (q ? q * 0.12 * (q & 1 ? 1 : -1) : 0)), x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d;
      if (!dry(Math.round(x), Math.round(z)) && q < 7) continue;
      add(x, z, RED, Math.max(y + up, ground(Math.round(x), Math.round(z)) + 3), r);
      break;
    }
  });
  const reach = w.half - 6.5, tries = Math.round(reach * reach * 0.42);
  for (let k = 0; k < tries; k++) {
    const a = roll(k, 1, w.seed) * Math.PI * 2, d = Math.sqrt(roll(k, 2, w.seed)) * reach, x = Math.round(w.x + Math.cos(a) * d), z = Math.round(w.z + Math.sin(a) * d);
    // Big ones first, then smaller ones into the gaps.
    const size = 1 - k / tries, big = roll(k, 3, w.seed), r = 1.3 + size * 2.9 * (0.6 + 0.4 * big);
    if (caps.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + 1.2) || !dry(x, z)) continue;
    const g = ground(x, z), kind = caps.length === CLIMB.length ? 0 : caps.length === CLIMB.length + 1 ? 0.6 : roll(k, 4, w.seed);
    add(x, z, kind < 0.5 ? LILAC : kind < 0.88 ? PALE : RED, g + Math.round(2 + r * 1.9 + 3 * big * size), r);
  }
  w.caps = caps;
  return all;
}

/** The great mushroom standing on a column of a wood, or null. */
export function mushroomAt(form, w, x, z) {
  return mushroomsOf(form, w).get(x * 65536 + z)?.tree ?? null;
}

/** Whether an old tree on this column would grow into a mushroom's cap. */
export function capNear(form, w, x, z) {
  mushroomsOf(form, w);
  return w.caps.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 3.4);
}

/** The ground of a Mushroom Wood. */
export function woodFloor(w, x, z) {
  const n = Math.sin(x * 0.31 + w.seed) + Math.sin(z * 0.27 + w.seed * 1.7) + Math.sin((x + z) * 0.17) + (roll(x, z, w.seed) - 0.5) * 1.6;
  return n > 1.1 ? DARK_MOSS : n < -1.2 ? FOREST_FLOOR : MOSS;
}

/** What grows on a dry column of a Mushroom Wood's floor, or 0. */
export function woodPlant(w, x, z) {
  let r = roll(x, z, w.seed ^ 0x77);
  if (r < 0.011) return [RED_PUFF, LILAC_PUFF, PALE_PUFF][Math.floor(roll(x, z, w.seed ^ 0x78) * 3)];
  r -= 0.011;
  if (r < 0.05) return SMALL_MUSHROOMS[Math.floor(roll(x >> 2, z >> 2, w.seed ^ 0x79) * 3)];
  r -= 0.05;
  return r < 0.17 ? FERN : 0;
}

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Lays out a great mushroom, as wildGen.js formShape does a tree: a lip that hangs, gills that glow under it, and a round back. The red ones are flatter, to land on, with more of the spots, which glow too. */
export function mushroomShape(put, x, z, tree) {
  const { style, trunk, ground, canopy: r } = tree, top = ground + trunk, red = style.leaves === CAP_RED, R = Math.ceil(r), salt = x * 7 + z * 13;
  for (let y = ground - 1; y < top; y++) {
    put(x, y, z, style.wood, false);
    // A stout foot, a collar under the cap, and a wide one stout all the way.
    if (r > 2.9) for (const [dx, dz] of SIDES) if (r > 4.5 || y < ground + Math.ceil(trunk * 0.3) || (y === top - 1 && r > 3.4)) put(x + dx, y, z + dz, style.wood, y < ground);
  }
  // Spots: about one cap block in six, never two side by side.
  const spot = (dx, dy, dz) => r > 2.2 && ((dx + 40) % 2 === 0) && ((dz + dy + 40) % 2 === 0) && roll(dx + salt, dz * 3 + dy, 0x5b0) < (red ? 0.46 : 0.3);
  const cap = (dx, y, dz, air) => put(x + dx, y, z + dz, spot(dx, y - top, dz) ? style.gills : style.leaves, air);
  const layers = red ? (r > 4.5 ? [r, r - 0.6, r - 2.2] : [r, r - 0.8]) : r > 3 ? [r, r - 0.35, r - 1.3, r - 2.5] : r > 1.9 ? [r, r - 0.6, r - 1.5] : [r, r - 0.8];
  for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
    const d = Math.hypot(dx, dz);
    if (d > r) continue;
    const rim = d > r - 1;
    if (rim && r > 2.2) cap(dx, top - 1, dz, true);
    if (rim) cap(dx, top, dz, true); else put(x + dx, top, z + dz, d < 0.5 ? style.lamp : style.gills, d >= 0.5);
    for (let k = 1; k < layers.length; k++) if (d <= layers[k]) cap(dx, top + k, dz, false);
  }
}
