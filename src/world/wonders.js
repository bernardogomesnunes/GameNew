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
 *
 * From land 4 (LAND-7; owner, 30 December: "We should have natural world
 * generation") nothing is counted out any more: a Mushroom Wood is a biome that
 * grows wherever a slow field and the country say so, in any size, and every
 * square of the map has a chance of springs of its own. See the end of this file.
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
  if (!form?.wondrous || form.placing || form.natural) return NONE;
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

/**
 * How the ground lies under a circle: its middling height, how much it varies, and how many of the points looked at are wet.
 * Null once it is certain to score `limit` or more (wet * 4 + rough): one point in four, spread over it, mostly settles that.
 */
function groundOf(form, x, z, half, step, limit = Infinity) {
  const hs = [], across = Math.floor((half * 2) / step) + 1, few = Math.floor(across * across * 0.05);
  let wet = 0;
  for (let pass = 0; pass < 4; pass++) {
    for (let i = pass & 1; i < across; i += 2) for (let j = pass >> 1; j < across; j += 2) {
      const dx = i * step - half, dz = j * step - half;
      if (dx * dx + dz * dz > half * half) continue;
      const h = form.raw(x + dx, z + dz);
      if ((form.rawWater || h < SEA + 1) && ++wet * 4 >= limit) return null;
      hs.push(h);
    }
    hs.sort((a, b) => a - b);
    // The points still to come cannot bring the twentieths at either end closer together than this.
    if (hs.length > few * 2 && wet * 4 + hs[hs.length - 1 - few] - hs[few] >= limit) return null;
  }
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
  if (form.natural) return springAt(form, x, z);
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

/** Every geyser of a spring: always one in land 3, none to three from land 4. */
export function geysersOf(w) {
  if (w.wide === undefined) return [geyserOf(w)];
  if (!w.geysers) {
    const n = w.vents, a0 = (w.seed % 997) / 997 * Math.PI * 2, r = Math.min(CONE_AT * w.wide, EASE_FROM * w.wide - CONE);
    w.geysers = Array.from({ length: n }, (_, k) => {
      const a = a0 + (k / n + (roll(k, 3, w.seed) - 0.5) * 0.12) * Math.PI * 2;
      return { x: w.x + Math.round(Math.cos(a) * r), z: w.z + Math.round(Math.sin(a) * r), y: w.y + LIP };
    });
  }
  return w.geysers;
}

const MATS = [GREEN_MAT, YELLOW_MAT, ORANGE_MAT, RUST_MAT];

/** The colours run out in tongues: how far column x, z lies along them. */
function along(w, x, z) {
  const q = w.wide ?? 1, d = Math.hypot(x - w.x, z - w.z) / q, a = Math.atan2(z - w.z, x - w.x), s = w.seed;
  const tongue = Math.sin(a * 5 + s) + 0.7 * Math.sin(a * 9 + s * 1.7) + 0.5 * Math.sin(a * 17 + s * 2.3);
  return d + tongue * (d < 8 ? 0.25 : 0.25 + (d - 8) * 0.16) + (roll(x, z, s) - 0.5) * 0.9 / q;
}

/** The spring's own ground at a column: { h, water, top } or null where the land is as it was. */
function springColumn(w, x, z) {
  const real = Math.hypot(x - w.x, z - w.z);
  if (real > w.half + 0.01) return null;
  for (const g of geysersOf(w)) {
    const c = Math.hypot(x - g.x, z - g.z);
    if (x === g.x && z === g.z) return { h: w.y + VENT_DEEP, water: w.y + LIP, top: SINTER };
    const lean = c + (roll(x, z, w.seed ^ 0x52) - 0.5) * 0.9;
    if (c < 1.5) return { h: w.y + LIP, water: 0, top: SINTER };
    if (lean < CONE) return { h: w.y + (lean < 2.9 ? 2 : 1), water: 0, top: SINTER };
  }
  const q = w.wide ?? 1, d = real / q, v = along(w, x, z), level = w.y + 1, [inner, first, second, last] = w.mats ?? MATS;
  if (d < DEEP) return { h: level - 2 - Math.round((DEEP * q - real) * 0.9), water: level, top: SINTER };
  if (d < SHALLOW) return { h: level - 1, water: level, top: v < 6.4 ? SINTER : v < 8 ? inner : first };
  const top = v < 10.8 ? first : v < 13.6 ? second : v < 16.2 ? last : SINTER;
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
  const from = EASE_FROM * (w.wide ?? 1), out = ease((d - from) / (w.half - from));
  if (out <= 0) { form.keptH[k] = s.h; form.keptW[k] = s.water; form.keptKind[k] = 0; return; }
  if (form.keptW[k]) return;
  form.keptH[k] = Math.round(s.h + (form.keptH[k] - s.h) * out);
}

/** The block on the spring's ground at a column, wet or dry, or 0 where the land's own ground shows. */
export function springTop(form, x, z) {
  const w = wonderAt(form, x, z);
  if (!w || w.kind !== 'spring') return 0;
  const d = Math.hypot(x - w.x, z - w.z) / (w.wide ?? 1);
  // The pale crust thins out into the grass.
  if (d > 18 && roll(x, z, w.seed ^ 0x51) < ease((d - 18) / 6)) return 0;
  return springColumn(w, x, z)?.top ?? 0;
}

/** Whether a column is the spring's own ground: nothing grows or lies there. */
export function springBare(form, x, z) {
  const w = wonderAt(form, x, z);
  return !!w && w.kind === 'spring' && Math.hypot(x - w.x, z - w.z) < EASE_FROM * (w.wide ?? 1) + 1.5;
}

/** The spring whose warm water is at a column, or null. */
export function warmAt(form, x, z) {
  const w = wonderAt(form, x, z);
  return w?.kind === 'spring' && Math.hypot(x - w.x, z - w.z) < SHALLOW * (w.wide ?? 1) ? w : null;
}

// ---- the Mushroom Wood ---------------------------------------------------------

/** The Mushroom Wood a column is in, or null: its edge wanders. */
export function mushroomWoodAt(form, x, z) {
  if (form.natural) return naturalWoodAt(form, x, z);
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
  if (w.natural) return patchOf(form, Math.floor(x / PATCH), Math.floor(z / PATCH)).all.get(x * 65536 + z)?.tree ?? null;
  return mushroomsOf(form, w).get(x * 65536 + z)?.tree ?? null;
}

/** Whether an old tree on this column would grow into a mushroom's cap. */
export function capNear(form, w, x, z) {
  if (w.natural) {
    const i0 = Math.floor((x - CAP_REACH) / PATCH), i1 = Math.floor((x + CAP_REACH) / PATCH), j0 = Math.floor((z - CAP_REACH) / PATCH), j1 = Math.floor((z + CAP_REACH) / PATCH);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (patchOf(form, i, j).caps.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 3.4)) return true;
    return false;
  }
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

// ---- from land 4: grown, not placed ---------------------------------------------

/**
 * Neither the springs nor the woods are moved to the start. The start is chosen
 * beside one instead: the same rules are read from TURNS different places, and the
 * world takes the first where a spring or a wood lies near the plot by itself.
 */
const TURNS = 60;
/** How near the start's middle one may lie, and how far off still counts as near it. */
const FREE = 44, NEAR = NEAR_BORDER + 4;

/** Which of the places the rules are read from is this world's. */
export function turnOf(form) {
  if (form.homeX !== form.map.centreX || form.homeZ !== form.map.centreZ) form.forget();
  if (form.turn !== null) return form.turn;
  const ways = [springNear, woodNear];
  if (roll(form.seed, 3, 0x91a1) < 0.5) ways.reverse();
  for (const near of ways) for (let t = 0; t < TURNS; t++) if (near(form, t)) return form.turn = t;
  return form.turn = 0;
}

/** Every square of this many blocks has its chance of springs. They stay IN blocks inside it, so a column asks one square. The start is in the middle of one. */
const SQUARE = 288, IN = 70, ASIDE = 160;
const squareOf = (x) => Math.floor((x + ASIDE) / SQUARE);
/** The chance by country, in the order of world/countries.js: most in the desert and on the meadow, least by the warm sea. */
const SPRING_ODDS = [0.42, 0.24, 0.2, 0.32, 0.1, 0.18, 0.42, 0.26];
/** The orders the colours come in, from the water out. */
const HUES = [MATS, MATS, [GREEN_MAT, GREEN_MAT, YELLOW_MAT, ORANGE_MAT], [YELLOW_MAT, ORANGE_MAT, RUST_MAT, RUST_MAT], [YELLOW_MAT, GREEN_MAT, ORANGE_MAT, RUST_MAT], [ORANGE_MAT, YELLOW_MAT, GREEN_MAT, GREEN_MAT]];

/** Where a square's spring would be and how big, or null where the dice or the country say no. */
function springDice(form, i, j, t) {
  const q = form.seed ^ Math.imul(t + 1, 0x2545f491), span = SQUARE - 2 * IN;
  const x = Math.round(i * SQUARE - ASIDE + IN + roll(i, j, q ^ 0xa1) * span), z = Math.round(j * SQUARE - ASIDE + IN + roll(i, j, q ^ 0xa2) * span);
  if (roll(i, j, q ^ 0xa3) >= 0.42 || roll(i, j, q ^ 0xa3) >= SPRING_ODDS[form.countries.at(x, z)]) return null;
  const b = roll(i, j, q ^ 0xa4), wide = b < 0.3 ? 0.42 + b : b < 0.75 ? 0.78 + (b - 0.3) * 0.7 : 1.1 + (b - 0.75) * 1.2;
  return { x, z, wide, half: Math.round(SPRING_HALF * wide), salt: Math.floor(roll(i, j, q ^ 0xa5) * 1e6), mx: (i + 0.5) * SQUARE - ASIDE, mz: (j + 0.5) * SQUARE - ASIDE };
}

function clearOfHome(form, x, z, half) {
  return Math.hypot(x - form.map.centreX, z - form.map.centreZ) >= Math.max(FREE, half + 24);
}

/** The great spring those dice come to on this land, or null: { x, z, y }. */
function greatSpring(form, d) {
  let best = null;
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4 + d.salt, r = k * 4, x = Math.round(d.x + Math.cos(a) * r), z = Math.round(d.z + Math.sin(a) * r);
    if (Math.max(Math.abs(x - d.mx), Math.abs(z - d.mz)) > SQUARE / 2 - IN || !clearOfHome(form, x, z, d.half)) continue;
    const g = groundOf(form, x, z, d.half, Math.max(3, d.half / 3.4), best?.score ?? 8);
    if (!g) continue;
    const score = g.wet * 4 + g.rough;
    if (score < (best?.score ?? 8) && g.y > SEA + 1) best = { x, z, y: g.y, score };
    if (best && best.score <= 4) break;
  }
  return best;
}

/** That spring and the small hot pools round it, the great one first. */
function springsFrom(form, d, best) {
  if (!best) return NONE;
  const r = (n, k = 0) => roll(n, k, d.salt), out = [];
  const make = (x, z, y, wide, half, more) => out.push({ kind: 'spring', x, z, y, half, wide, near: false, wonder: true, blocks: NONE, mats: HUES[Math.floor(r(1) * HUES.length)], seed: Math.floor(roll(x, z, form.seed ^ 0x91a4) * 1e6), ...more });
  make(best.x, best.z, best.y, d.wide, d.half, { vents: d.wide < 0.8 ? 0 : d.wide < 1.1 ? (r(2) < 0.8 ? 1 : 0) : 1 + Math.floor(r(2) * 3) });
  const pools = Math.floor(r(3) * 5) + (d.wide < 0.8 ? 1 : 0);
  for (let k = 0; k < pools; k++) for (let q = 0; q < 4; q++) {
    const wide = 0.27 + 0.16 * r(4, k), half = Math.round(SPRING_HALF * wide), a = r(5, k * 4 + q) * Math.PI * 2, off = d.half + half + 1 + 7 * r(6, k * 4 + q);
    const x = Math.round(best.x + Math.cos(a) * off), z = Math.round(best.z + Math.sin(a) * off);
    if (!clearOfHome(form, x, z, half) || out.some((w) => Math.hypot(w.x - x, w.z - z) < w.half + half + 1)) continue;
    const g = groundOf(form, x, z, half, 3, 4);
    if (!g || g.wet || g.rough > 3 || g.y <= SEA + 1) continue;
    make(x, z, g.y, wide, half, { vents: 0, minor: true });
    break;
  }
  return out;
}

/** How far past its own half a spring's pools can lie, and how far from where its dice fell the great one is looked for (12 tries, 4 further out each). */
const POOLS = 34, STRAY = 44;

/** The springs of square i, j, or none if they cannot come within `reach` of x, z. No more ground is looked at than settles that. */
function springsIn(form, i, j, x, z, reach) {
  const t = turnOf(form), key = i * 65536 + j;
  let s = form.springs.get(key);
  if (!s) form.springs.set(key, s = { dice: springDice(form, i, j, t), great: undefined, all: null });
  if (s.all) return s.all;
  if (!s.dice) return s.all = NONE;
  const off = (p) => Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) - reach - s.dice.half - POOLS;
  if (s.great === undefined) {
    if (off(s.dice) > STRAY) return NONE;
    s.great = greatSpring(form, s.dice);
  }
  if (s.great && off(s.great) > 0) return NONE;
  return s.all = springsFrom(form, s.dice, s.great);
}

function springAt(form, x, z) {
  if (form.placing) return null;
  const i = x >> 5, j = z >> 5;
  if (form.homeX !== form.map.centreX || form.homeZ !== form.map.centreZ) form.forget();
  if (form.nearI !== i || form.nearJ !== j || !form.nearSprings) {
    const all = springsIn(form, squareOf(x), squareOf(z), i * 32 + 16, j * 32 + 16, 16);
    form.nearI = i; form.nearJ = j;
    form.nearSprings = all.length ? all.filter((w) => w.x + w.half >= i * 32 && w.x - w.half < i * 32 + 32 && w.z + w.half >= j * 32 && w.z - w.half < j * 32 + 32) : all;
  }
  for (const w of form.nearSprings) if ((x - w.x) ** 2 + (z - w.z) ** 2 <= w.half * w.half) return w;
  return null;
}

/** Every spring within `reach` of x, z, in whatever land: the small pools too, marked `minor`. */
export function springsNear(form, x, z, reach) {
  if (!form?.wondrous || form.placing) return NONE;
  if (!form.natural) return wondersOf(form).filter((w) => w.kind === 'spring' && Math.max(Math.abs(w.x - x), Math.abs(w.z - z)) <= reach + w.half);
  const out = [];
  for (let i = squareOf(x - reach); i <= squareOf(x + reach); i++) for (let j = squareOf(z - reach); j <= squareOf(z + reach); j++) {
    for (const w of springsIn(form, i, j, x, z, reach)) if (Math.max(Math.abs(w.x - x), Math.abs(w.z - z)) <= reach + w.half) out.push(w);
  }
  return out;
}

function springNear(form, t) {
  const { centreX: cx, centreZ: cz } = form.map;
  for (let i = squareOf(cx - NEAR); i <= squareOf(cx + NEAR); i++) for (let j = squareOf(cz - NEAR); j <= squareOf(cz + NEAR); j++) {
    const d = springDice(form, i, j, t);
    if (!d || Math.max(Math.abs(d.x - cx), Math.abs(d.z - cz)) > NEAR) continue;
    const w = greatSpring(form, d);
    if (w && Math.max(Math.abs(w.x - cx), Math.abs(w.z - cz)) + d.half * 0.4 <= NEAR) return true;
  }
  return false;
}

/** How high the field must stand for a wood, by country; 9 where none grows. */
const WOOD_FROM = [0.54, 9, 0.55, 0.62, 9, 0.5, 9, 0.58];
/** Above this the caps give way to the mountain. */
const WOOD_TOP = 134;

/** How deep inside a Mushroom Wood a column is: over 0 in it. */
function woodDepth(form, x, z, t) {
  const o = t * 913.7;
  let v = form.grove(x * 0.0031 + o, z * 0.0031) * 0.82;
  if (v < 0.26) return -1;
  v += form.grove(x * 0.021 + o, z * 0.021 + 70) * 0.16 + form.fine(x * 0.07 + o, z * 0.07) * 0.06;
  // The start stays open ground.
  const d = Math.hypot(x - form.map.centreX, z - form.map.centreZ);
  if (d < 72) v -= 1.2 * ease((72 - d) / 36);
  return v < 0.48 ? -1 : v - WOOD_FROM[form.countries.at(x, z)];
}

function naturalWoodAt(form, x, z) {
  if (form.placing) return null;
  if (form.woodX === x && form.woodZ === z && form.homeX === form.map.centreX && form.homeZ === form.map.centreZ) return form.woodIs;
  const t = turnOf(form), is = woodDepth(form, x, z, t) > 0 && form.heightAt(x, z) <= WOOD_TOP;
  form.wood ??= { kind: 'mushroom_wood', natural: true, seed: Math.floor(roll(form.seed, 5, 0x91a4) * 1e6) };
  form.woodX = x; form.woodZ = z;
  return form.woodIs = is ? form.wood : null;
}

function woodNear(form, t) {
  const { centreX: cx, centreZ: cz } = form.map;
  let in_ = 0;
  for (let dx = -72; dx <= 72; dx += 12) for (let dz = -72; dz <= 72; dz += 12) {
    const h = woodDepth(form, cx + dx, cz + dz, t) > 0.03 ? form.raw(cx + dx, cz + dz) : 0;
    if (h > SEA && h <= WOOD_TOP && !form.rawWater) in_++;
  }
  // A wood of some 900 blocks at least.
  return in_ >= 7;
}

/** The mushrooms are worked out by the square of PATCH blocks, each cap whole inside its own. */
const PATCH = 48, CAP_REACH = 9;
function patchOf(form, i, j) {
  const t = turnOf(form), key = i * 65536 + j;
  let p = form.patches.get(key);
  if (p) return p;
  if (form.patches.size > 3000) form.patches.clear();
  form.patches.set(key, p = { all: new Map(), caps: [] });
  const x0 = i * PATCH, z0 = j * PATCH, salt = Math.floor(roll(i, j, form.seed ^ 0x91b1) * 1e6), ground = (x, z) => form.heightAt(x, z);
  const fits = (x, z) => woodDepth(form, x, z, t) > 0.012 && !form.waterAt(x, z) && ground(x, z) > SEA && ground(x, z) <= WOOD_TOP && !springBare(form, x, z);
  const add = (x, z, style, top, r) => {
    const g = ground(x, z), trunk = Math.max(1, top - g - (r > 4.5 ? 3 : 2));
    p.all.set(x * 65536 + z, { x, z, tree: { style, trunk, ground: g, size: 'normal', form: 'mushroom', canopy: r } });
    p.caps.push({ x, z, r, top });
  };
  // A ring of red ones to climb, where the wood is deep and the ground level.
  const mx = x0 + 24 + Math.round((roll(i, j, salt) - 0.5) * 7), mz = z0 + 24 + Math.round((roll(j, i, salt) - 0.5) * 7), from = (salt % 628) / 100, way = salt & 1 ? 1 : -1;
  const ring = CLIMB.map(([d, up, r], k) => ({ x: Math.round(mx + Math.cos(from + way * k * TURN) * d), z: Math.round(mz + Math.sin(from + way * k * TURN) * d), up, r }));
  if (roll(i, j, salt ^ 0x33) < 0.6 && woodDepth(form, mx, mz, t) > 0.05 && ring.every((c) => fits(c.x, c.z) && Math.abs(ground(c.x, c.z) - ground(mx, mz)) <= 3)) {
    const y = ground(mx, mz);
    for (const c of ring) add(c.x, c.z, RED, Math.max(y + c.up, ground(c.x, c.z) + 3), c.r);
  }
  // Big ones first, then smaller ones into the gaps.
  const tries = 300;
  for (let k = 0; k < tries; k++) {
    const x = x0 + Math.floor(roll(k, 1, salt) * PATCH), z = z0 + Math.floor(roll(k, 2, salt) * PATCH), size = 1 - k / tries, big = roll(k, 3, salt), r = 1.3 + size * 2.9 * (0.6 + 0.4 * big);
    if (x - r < x0 || x + r > x0 + PATCH - 1 || z - r < z0 || z + r > z0 + PATCH - 1) continue;
    if (p.caps.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + 1.2) || !fits(x, z)) continue;
    const kind = roll(k, 4, salt);
    add(x, z, kind < 0.5 ? LILAC : kind < 0.86 ? PALE : RED, ground(x, z) + Math.round(2 + r * 1.9 + 3 * big * size), r);
  }
  return p;
}

/**
 * The Mushroom Wood round x, z as one thing to put on a map: { kind, x, z, half }, the same
 * wherever in it you stand, or null outside one or in a scrap of one.
 */
export function woodRound(form, x, z) {
  if (!form.natural || !mushroomWoodAt(form, x, z)) return null;
  const t = turnOf(form), G = 8, seen = new Set(), from = [Math.round(x / G), Math.round(z / G)], open = [from], cells = [];
  const known = form.woodsSeen.get(from[0] * 65536 + from[1]);
  if (known !== undefined) return known;
  while (open.length && cells.length < 3000) {
    const [i, j] = open.pop(), key = i * 65536 + j;
    if (seen.has(key)) continue;
    seen.add(key);
    if (woodDepth(form, i * G, j * G, t) <= 0 || form.heightAt(i * G, j * G) <= SEA) continue;
    cells.push([i, j]);
    open.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  const keep = (w) => { for (const c of cells) form.woodsSeen.set(c[0] * 65536 + c[1], w); form.woodsSeen.set(from[0] * 65536 + from[1], w); return w; };
  if (cells.length < 12) return keep(null);
  const mi = cells.reduce((n, c) => n + c[0], 0) / cells.length, mj = cells.reduce((n, c) => n + c[1], 0) / cells.length, off = (c) => Math.hypot(c[0] - mi, c[1] - mj);
  const mid = cells.reduce((a, b) => (off(b) < off(a) || (off(b) === off(a) && (b[0] - a[0] || b[1] - a[1]) < 0) ? b : a));
  return keep({ kind: 'mushroom_wood', x: mid[0] * G, z: mid[1] * G, half: Math.round(Math.sqrt(cells.length) * G / 2) });
}

/** The Mushroom Wood nearest x, z, as woodRound gives it, looked for in rings out to `reach`, or null. */
export function woodBy(form, x, z, reach) {
  if (!form?.natural || form.placing) return null;
  const t = turnOf(form);
  for (let r = 0; r <= reach; r += 32) for (let k = 0, n = Math.max(1, Math.ceil(r / 5)); k < n; k++) {
    const px = Math.round(x + Math.cos((k / n) * Math.PI * 2) * r), pz = Math.round(z + Math.sin((k / n) * Math.PI * 2) * r);
    const w = woodDepth(form, px, pz, t) > 0.02 ? woodRound(form, px, pz) : null;
    if (w) return w;
  }
  return null;
}
