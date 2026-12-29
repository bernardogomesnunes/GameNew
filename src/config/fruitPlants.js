/**
 * Fruit plants (FRUIT-3, FRUIT-4, POT-10). A fruit seed goes in a Plant Pot
 * and grows through 6 stages over a few game days. From stage 2 on it bears
 * fruit: a tap picks it, the plant and the pot stay, and fruit comes back
 * REGROW_HOURS later. Each stage gives more (PICK_BY_STAGE). Only an axe
 * digs the plant up (seed back); a pot with a plant in it is never broken
 * by a tap.
 *
 * The plant stands in the cell above the pot. Vines and the apple tree grow
 * into a second cell from stage 4; the raspberry bush stays in one.
 *
 * Block ids: the pot is POT_BLOCK. The plant looks are PLANT_BASE onwards,
 * one id per (kind, stage, cell, with fruit or not), listed in PLANT_BLOCKS.
 * 580 to 615 are FRUIT-4's 4-cell plant (4 kinds x 9 segments): old worlds
 * still hold them, so they stay as blocks drawn like the new stage they map
 * to (LEGACY_STAGE) until FruitPlants.grow rewrites the column.
 */

export const POT_BLOCK = 572;
export const LEGACY_BASE = 580;
export const LEGACY_SEGMENTS = ['sprout', 'young', 'base', 'low', 'mid', 'top', 'low_ripe', 'mid_ripe', 'top_ripe'];
export const PLANT_BASE = 900;
export const STAGES = 6;
/** The first stage that bears fruit. */
export const FRUIT_FROM = 2;
/** Fruit per pick at each stage: [min, max]. */
export const PICK_BY_STAGE = { 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [3, 3], 6: [4, 4] };
/** Game hours (a game day is 24) before a picked plant bears again. */
export const REGROW_HOURS = 6;
export const REGROW_DAYS = REGROW_HOURS / 24;

export const FRUIT_PLANTS = [
  { kind: 'apple', name: 'Apple Tree', fruit: 'apple', seed: 'seeds_apple', days: 5, tall: true, leaf: 0x4f9a3f, leaf2: 0x66b04c, stem: 0x6f4d2f, crop: 0xd4443c },
  { kind: 'grape', name: 'Grape Vine', fruit: 'grape', seed: 'seeds_grape', days: 4, tall: true, leaf: 0x4f8f34, leaf2: 0x6aa844, stem: 0x6b4a2e, crop: 0x5b2a7a },
  { kind: 'raspberry', name: 'Raspberry Bush', fruit: 'raspberry', seed: 'seeds_raspberry', days: 3, tall: false, leaf: 0x3d7f34, leaf2: 0x5c9c46, stem: 0x8a4a3a, crop: 0xd42a4c },
  { kind: 'passion', name: 'Passion Fruit Vine', fruit: 'passion_fruit', seed: 'seeds_passion', days: 4, tall: true, leaf: 0x2f7d45, leaf2: 0x3f9052, stem: 0x9aa84a, crop: 0x5a2560 },
];
/**
 * UNDER-4: the Zing, a plant nobody grows any more. Its Old Seeds are in no
 * shop and no explorer's pack, so it stays out of FRUIT_PLANTS and FRUIT_SEEDS.
 * Its 9 blocks are 659 to 667: stages 5 and 6 share one look.
 */
export const ZING_BASE = 659;
export const OLD_PLANTS = [
  { kind: 'zing', name: 'Zing Bush', fruit: 'zing', seed: 'old_seeds', seedName: 'Old Seeds', days: 5, tall: false, base: ZING_BASE, looks: 5, seedAgain: 1 / 6, leaf: 0x1f5a5c, leaf2: 0x2c7470, stem: 0x4a3b4f, crop: 0x5a35b0 },
];
export const ALL_FRUIT_PLANTS = [...FRUIT_PLANTS, ...OLD_PLANTS];
export const FRUIT_PLANTS_BY_KIND = new Map(ALL_FRUIT_PLANTS.map((p) => [p.kind, p]));
export const FRUIT_SEEDS = FRUIT_PLANTS.map((p) => p.seed);

/** Cells a plant of `kind` fills at `stage`: 2 for a vine or tree from stage 4, else 1. */
export const cellsAt = (kind, stage) => (FRUIT_PLANTS_BY_KIND.get(kind)?.tall && stage >= 4 ? 2 : 1);
/** Most a plant can be with only one cell of room above its pot. */
export const LOW_STAGE = 3;

/** A segment name: 'sprout' for stage 1, else 's<stage>', 'u' for the upper cell, '_ripe' with fruit. */
export const segmentName = (stage, cell = 0, fruit = false) => (stage === 1 ? 'sprout' : `s${stage}${cell ? 'u' : ''}${fruit ? '_ripe' : ''}`);
export const isRipeSegment = (segment) => segment.endsWith('_ripe');

/** Every new plant block: { id, kind, segment, stage, cell, fruit, shape }. */
export const PLANT_BLOCKS = [];
{
  let id = PLANT_BASE;
  for (const p of ALL_FRUIT_PLANTS) {
    if (p.base) id = p.base;
    for (let stage = 1; stage <= (p.looks ?? STAGES); stage++) {
      for (let cell = 0; cell < cellsAt(p.kind, stage); cell++) {
        for (const fruit of stage >= FRUIT_FROM ? [false, true] : [false]) {
          const segment = segmentName(stage, cell, fruit);
          PLANT_BLOCKS.push({ id: id++, kind: p.kind, segment, stage, cell, fruit, shape: `fplant_${p.kind}_${segment}` });
        }
      }
    }
  }
}
const BY_ID = new Map(PLANT_BLOCKS.map((b) => [b.id, b]));
const BY_KEY = new Map(PLANT_BLOCKS.map((b) => [`${b.kind}:${b.segment}`, b]));

// A plant with fewer looks than stages keeps its last one to the end.
for (const p of OLD_PLANTS) for (const ripe of ['', '_ripe']) BY_KEY.set(`${p.kind}:s6${ripe}`, BY_KEY.get(`${p.kind}:s${p.looks}${ripe}`));

/** FRUIT-4's segments, as the new stage, cell and fruit they show as. */
export const LEGACY_STAGE = {
  sprout: [1, 0, false], young: [3, 0, false], base: [6, 0, false],
  low: [6, 1, false], mid: [6, 1, false], top: [6, 1, false],
  low_ripe: [6, 1, true], mid_ripe: [6, 1, true], top_ripe: [6, 1, true],
};
/** The legacy blocks: { id, kind, segment (new), stage, cell, fruit, shape, legacy }. */
export const LEGACY_PLANT_BLOCKS = FRUIT_PLANTS.flatMap((p, k) => LEGACY_SEGMENTS.map((old, s) => {
  let [stage, cell, fruit] = LEGACY_STAGE[old];
  if (cell >= cellsAt(p.kind, stage)) cell = 0;
  const segment = segmentName(stage, cell, fruit);
  return { id: LEGACY_BASE + k * LEGACY_SEGMENTS.length + s, kind: p.kind, segment, stage, cell, fruit, shape: `fplant_${p.kind}_${segment}`, legacy: old };
}));
for (const b of LEGACY_PLANT_BLOCKS) BY_ID.set(b.id, b);

/** The block id of a plant look. `segment` as segmentName gives it. */
export const plantBlock = (kind, segment) => BY_KEY.get(`${kind}:${segment}`)?.id ?? -1;
/** Every new plant block id, in order. */
export const PLANT_IDS = PLANT_BLOCKS.map((b) => b.id);

/** { kind, segment, stage, cell, fruit, legacy? } for a plant block (new or FRUIT-4's), or null. */
export function plantOf(id) {
  return BY_ID.get(id) ?? null;
}

/** The stage a plant has reached `age` game days after sowing: 1 to 6. */
export function stageAtAge(kind, age) {
  const step = FRUIT_PLANTS_BY_KIND.get(kind).days / (STAGES - 1);
  return Math.max(1, Math.min(STAGES, 1 + Math.floor((age + 1e-9) / step)));
}
/** Game days from sowing until `stage` is reached. */
export function ageOfStage(kind, stage) {
  return (FRUIT_PLANTS_BY_KIND.get(kind).days / (STAGES - 1)) * (stage - 1);
}
/** Fruit one pick gives at `stage`, 0 before FRUIT_FROM. */
export function pickCount(stage, rand = Math.random) {
  const r = PICK_BY_STAGE[stage];
  if (!r) return 0;
  return r[0] + Math.floor(rand() * (r[1] - r[0] + 1));
}

// ---- how they look -------------------------------------------------------------

const box = (x0, y0, z0, x1, y1, z1, color) => ({ minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1, color });

/** A pot, standing in its cell: terracotta with a rim and dark soil. */
export function potBoxes() {
  return [
    box(0.22, 0, 0.22, 0.78, 0.1, 0.78, 0x9c4f33),
    box(0.16, 0.1, 0.16, 0.84, 0.48, 0.84, 0xb85f3c),
    box(0.12, 0.48, 0.12, 0.88, 0.6, 0.88, 0xc46c45),
    box(0.2, 0.6, 0.2, 0.8, 0.64, 0.8, 0x5a3b26),
  ];
}

/**
 * How far a plant is drawn below its own cell: its cell sits on the pot cell,
 * whose soil is at 0.6 to 0.64, so the stem starts at 0.62 of the pot cell
 * (0.38 down), inside the dirt, instead of on top of the block.
 */
export const PLANT_SINK = 0.38;

/** Boxes (unit cell) of one segment of one kind of plant, sunk PLANT_SINK into the pot below. */
export function plantBoxes(kind, segment) {
  const b = BY_KEY.get(`${kind}:${segment}`);
  if (!b) return [];
  const out = [];
  for (const m of plantModel(kind, b.stage, b.fruit)) {
    // The model stands on the soil (y 0); cell 0 starts PLANT_SINK above it.
    const y0 = m.minY - PLANT_SINK - b.cell, y1 = m.maxY - PLANT_SINK - b.cell;
    const lo = b.cell === 0 ? -Infinity : 0;
    const hi = b.cell === 0 && cellsAt(kind, b.stage) === 2 ? 1 : Infinity;
    const a = Math.max(y0, lo), z = Math.min(y1, hi);
    if (z - a > 1e-6) out.push({ ...m, minY: a, maxY: z });
  }
  return out;
}

/** Stable pseudo-random numbers for a look, so a plant is drawn the same every time. */
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp01 = (v, pad) => Math.max(pad, Math.min(1 - pad, v));

/**
 * A 3-lobed leaf: a blade at the base, a long middle lobe and two side lobes
 * with a notch between each, 4 boxes. `s` is its size. `dir` 'x' or 'z'
 * stands it upright, facing out along that axis; '+x', '-x', '+z' or '-z'
 * lays it flat, its middle lobe pointing that way from (cx, cz).
 */
function leaf3(cx, cy, cz, s, dir, color, thin = 0.018) {
  const lobes = [[-0.38, 0.08, 0.38, 0.42], [-0.13, 0.42, 0.13, 1.0], [-0.5, 0.3, -0.24, 0.74], [0.24, 0.3, 0.5, 0.74]];
  const c = (v) => clamp01(v, 0.005);
  return lobes.map(([u0, v0, u1, v1]) => {
    if (dir === 'x') return box(cx - thin, cy + v0 * s, c(cz + u0 * s), cx + thin, cy + v1 * s, c(cz + u1 * s), color);
    if (dir === 'z') return box(c(cx + u0 * s), cy + v0 * s, cz - thin, c(cx + u1 * s), cy + v1 * s, cz + thin, color);
    // Flat: v runs out along the pointing direction, u across it.
    const sign = dir[0] === '-' ? -1 : 1;
    const a0 = sign * v0 * s, a1 = sign * v1 * s;
    if (dir[1] === 'x') return box(c(cx + Math.min(a0, a1)), cy, c(cz + u0 * s), c(cx + Math.max(a0, a1)), cy + thin * 1.6, c(cz + u1 * s), color);
    return box(c(cx + u0 * s), cy, c(cz + Math.min(a0, a1)), c(cx + u1 * s), cy + thin * 1.6, c(cz + Math.max(a0, a1)), color);
  });
}

/** A vine twisting up round a centre: thin boxes, each joining one point of a helix to the next. */
function helix({ height, radius, step, turn, t, color, phase = 0 }) {
  const out = [];
  const at = (y) => { const a = phase + (y / step) * turn; return [0.5 + radius * Math.cos(a), 0.5 + radius * Math.sin(a)]; };
  for (let y = 0; y < height - 1e-6; y += step) {
    const h = Math.min(step, height - y);
    const [x0, z0] = at(y), [x1, z1] = at(y + h);
    out.push(box(Math.min(x0, x1) - t / 2, y, Math.min(z0, z1) - t / 2, Math.max(x0, x1) + t / 2, y + h + t * 0.5, Math.max(z0, z1) + t / 2, color));
  }
  return { boxes: out, at, angle: (y) => phase + (y / step) * turn };
}

/** The whole plant at a stage, standing on the soil (y 0), up to 2.3 high for a tall one. */
export function plantModel(kind, stage, fruit) {
  const p = FRUIT_PLANTS_BY_KIND.get(kind);
  if (kind === 'grape' || kind === 'passion') return vineModel(p, stage, fruit);
  if (kind === 'raspberry') return bushModel(p, stage, fruit);
  if (kind === 'zing') return zingModel(p, stage, fruit);
  return treeModel(p, stage, fruit);
}

/** Fruit shown at a stage: as many as the most one pick gives. */
const fruitShown = (stage) => PICK_BY_STAGE[stage]?.[1] ?? 0;

/**
 * Grape and passion fruit: a vine twisting up a cane. The grape's stem is
 * woody and thick with big 3-lobed leaves and hanging bunches; the passion
 * fruit's is thin and green, with smaller leaves, more turns, a white and
 * purple flower at the middle stages and round purple fruit.
 */
function vineModel(p, stage, fruit) {
  const grape = p.kind === 'grape';
  const out = [];
  if (stage === 1) {
    out.push(box(0.47, 0, 0.47, 0.53, 0.24, 0.53, grape ? 0x7a5a3a : p.stem));
    out.push(...leaf3(0.48, 0.2, 0.5, 0.18, '-x', p.leaf2));
    out.push(...leaf3(0.52, 0.22, 0.5, 0.16, '+x', p.leaf));
    return out;
  }
  const H = (grape ? [0, 0.28, 0.6, 1.05, 1.6, 1.95, 2.25] : [0, 0.28, 0.62, 1.1, 1.62, 1.98, 2.28])[stage];
  // The cane it climbs.
  out.push(box(0.485, 0, 0.485, 0.515, H + 0.06, 0.515, 0xd2bf8a));
  const t = grape ? 0.035 + 0.006 * stage : 0.026;
  const v = helix({ height: H, radius: grape ? 0.12 : 0.15, step: grape ? 0.13 : 0.11, turn: grape ? 0.75 : 0.95, t, color: grape ? (stage >= 4 ? 0x5e4028 : 0x7a5a3a) : p.stem, phase: grape ? 0 : 1.3 });
  out.push(...v.boxes);
  // Leaves, out from the vine along its spiral, alternating sides.
  const n = (grape ? [0, 0, 2, 4, 6, 7, 8] : [0, 0, 3, 6, 7, 9, 11])[stage];
  const size = grape ? 0.22 + 0.03 * stage : 0.16 + 0.02 * stage;
  const spots = [];
  for (let i = 0; i < n; i++) {
    const y = H * (0.18 + 0.74 * (i + 0.5) / n);
    const a = v.angle(y) + (i % 2 ? 0.5 : -0.5);
    const r = (grape ? 0.12 : 0.15) + size * 0.45;
    const cx = 0.5 + r * Math.cos(a), cz = 0.5 + r * Math.sin(a);
    // Upright leaves face x and z in turn, and every third lies flat, so some show from any side.
    const axis = i % 3 === 0 ? 'z' : i % 3 === 2 ? 'x' : Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? 'x' : 'z';
    const s = size * (0.85 + 0.3 * hash(i + stage * 7 + (grape ? 0 : 50)));
    const color = i % 2 ? p.leaf : p.leaf2;
    if (i % 3 === 1) {
      // Every third leaf lies flat, pointing out from the stem, so some show from any side and from above.
      const vx = 0.5 + (grape ? 0.12 : 0.15) * Math.cos(a), vz = 0.5 + (grape ? 0.12 : 0.15) * Math.sin(a);
      const dir = (axis === 'x' ? (Math.cos(a) > 0 ? '+' : '-') : (Math.sin(a) > 0 ? '+' : '-')) + axis;
      out.push(...leaf3(vx, y, vz, s, dir, color));
    } else {
      const lx = Math.max(0.06 + s * 0.5, Math.min(0.94 - s * 0.5, cx)), lz = Math.max(0.06 + s * 0.5, Math.min(0.94 - s * 0.5, cz));
      out.push(...leaf3(axis === 'x' ? cx : lx, y - s * 0.35, axis === 'z' ? cz : lz, s, axis, color));
    }
    spots.push({ x: cx, y, z: cz, a });
  }
  // Passion flowers, open at the middle stages: white petals in a cross and a purple centre.
  if (!grape && stage >= 3 && stage <= 5) {
    const fl = stage === 3 ? 1 : 2;
    for (let i = 0; i < fl; i++) {
      const y = H * (0.55 + 0.3 * i);
      const a = v.angle(y) + Math.PI;
      const cx = clamp01(0.5 + 0.26 * Math.cos(a), 0.12), cz = clamp01(0.5 + 0.26 * Math.sin(a), 0.12);
      out.push(box(cx - 0.12, y, cz - 0.04, cx + 0.12, y + 0.02, cz + 0.04, 0xf6f2fb));
      out.push(box(cx - 0.04, y, cz - 0.12, cx + 0.04, y + 0.02, cz + 0.12, 0xf6f2fb));
      out.push(box(cx - 0.055, y + 0.01, cz - 0.055, cx + 0.055, y + 0.05, cz + 0.055, 0x7a3a9a));
    }
  }
  if (fruit) {
    const k = fruitShown(stage);
    for (let i = 0; i < k; i++) {
      const sp = spots[(spots.length - 1 - i * 2 + spots.length * 4) % spots.length] ?? { x: 0.7, y: H * 0.6, a: 0 };
      const a = sp.a + Math.PI * 0.5;
      const cx = clamp01(0.5 + 0.22 * Math.cos(a), 0.12), cz = clamp01(0.5 + 0.22 * Math.sin(a), 0.12);
      const y = Math.max(0.2, sp.y - 0.06);
      if (grape) {
        // A bunch: three tiers narrowing down, hanging from a short stalk.
        const w = 0.07 + 0.008 * stage;
        out.push(box(cx - 0.012, y - 0.04, cz - 0.012, cx + 0.012, y + 0.02, cz + 0.012, 0x6b5a2e));
        out.push(box(cx - w, y - 0.12, cz - w, cx + w, y - 0.04, cz + w, p.crop));
        out.push(box(cx - w * 0.72, y - 0.2, cz - w * 0.72, cx + w * 0.72, y - 0.12, cz + w * 0.72, 0x6e3591));
        out.push(box(cx - w * 0.38, y - 0.27, cz - w * 0.38, cx + w * 0.38, y - 0.2, cz + w * 0.38, p.crop));
      } else {
        // A round fruit: a cube and a wider, flatter one through it.
        out.push(box(cx - 0.012, y - 0.04, cz - 0.012, cx + 0.012, y + 0.02, cz + 0.012, p.stem));
        out.push(box(cx - 0.06, y - 0.17, cz - 0.06, cx + 0.06, y - 0.04, cz + 0.06, p.crop));
        out.push(box(cx - 0.075, y - 0.14, cz - 0.075, cx + 0.075, y - 0.07, cz + 0.075, 0x6c2f72));
      }
    }
  }
  return out;
}

/**
 * Raspberry: a low bush, as wide as its cell and never more than 1.1 high. Short
 * reddish canes fan out of the pot under a dome of small serrated leaves
 * (two crossed boxes each, so the edge is jagged): a few flat on top, the
 * rest upright, facing x and z in turn, so the bush is leafy from any side. Red berries hang under the outer leaves.
 */
function bushModel(p, stage, fruit) {
  const out = [];
  const W = [0, 0.3, 0.5, 0.68, 0.84, 0.94, 1.0][stage];
  const H = [0, 0.2, 0.34, 0.5, 0.66, 0.82, 0.98][stage];
  const canes = [0, 1, 3, 4, 5, 6, 6][stage];
  for (let i = 0; i < canes; i++) {
    const a = i * 2.4 + 0.3;
    const r = W * 0.22;
    const x = 0.5 + r * Math.cos(a), z = 0.5 + r * Math.sin(a);
    const h = H * (0.4 + 0.2 * hash(i + 3));
    out.push(box(x - 0.017, 0, z - 0.017, x + 0.017, h, z + 0.017, p.stem));
  }
  const n = [0, 3, 7, 11, 15, 18, 21][stage];
  const ls = 0.12 + 0.012 * stage;
  const spots = [];
  const c = (v) => clamp01(v, 0.01);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + stage;
    const f = n <= 3 ? 0.6 : Math.sqrt((i + 0.5) / n);
    const r = f * (W / 2 - 0.05);
    const x = 0.5 + r * Math.cos(a), z = 0.5 + r * Math.sin(a);
    const color = i % 3 === 0 ? p.leaf2 : p.leaf;
    if (f > 0.4 && stage >= 3) {
      // Round the sides: upright, facing out, lower down the dome.
      const y = H * (0.06 + 0.62 * hash(i + stage * 5));
      const alongX = i % 2 === 0;
      const t = 0.015;
      const up = (u, v0, v1) => (alongX
        ? box(x - t, y + v0, c(z - u), x + t, y + v1, c(z + u), color)
        : box(c(x - u), y + v0, z - t, c(x + u), y + v1, z + t, color));
      out.push(up(ls * 0.6, ls * 0.15, ls * 0.85), up(ls * 0.32, 0, ls * 1.1));
      spots.push({ x, y, z, f });
    } else {
      const y = Math.max(0.06, H * (0.72 + 0.2 * (1 - f * f)) - 0.05 + 0.05 * hash(i + stage * 11));
      out.push(box(c(x - ls * 0.6), y, c(z - ls * 0.35), c(x + ls * 0.6), y + 0.025, c(z + ls * 0.35), color));
      out.push(box(c(x - ls * 0.35), y + 0.004, c(z - ls * 0.6), c(x + ls * 0.35), y + 0.029, c(z + ls * 0.6), color));
      spots.push({ x, y, z, f });
    }
  }
  if (fruit) {
    const k = fruitShown(stage) * 2;
    const outer = spots.filter((s) => s.f > 0.4);
    for (let i = 0; i < k && outer.length; i++) {
      const s = outer[(i * 2 + 1) % outer.length];
      const a = Math.atan2(s.z - 0.5, s.x - 0.5) + (hash(i + 21) - 0.5) * 0.6;
      const x = c(s.x + 0.04 * Math.cos(a)), z = c(s.z + 0.04 * Math.sin(a));
      const y = Math.max(0.1, s.y - 0.03 - 0.04 * hash(i + 5));
      out.push(box(c(x - 0.035), y - 0.075, c(z - 0.035), c(x + 0.035), y, c(z + 0.035), p.crop));
    }
  }
  return out;
}

/** One Zing: a plum but longer, a lighter side, and two leaves on top. `s` is half its width. Its top is at y. */
export function zingBoxes(x, y, z, s, p = OLD_PLANTS[0]) {
  return [
    box(x - s * 0.68, y - s * 3, z - s * 0.68, x + s * 0.68, y, z + s * 0.68, 0x4b2a9a),
    box(x - s, y - s * 2.45, z - s, x + s, y - s * 0.5, z + s, p.crop),
    box(x - s * 1.02, y - s * 1.35, z - s * 0.4, x + s * 1.02, y - s * 0.75, z + s * 0.5, 0x7450cc),
    box(x - s * 1.15, y, z - s * 0.28, x - s * 0.1, y + s * 0.34, z + s * 0.28, 0x4f9a52),
    box(x + s * 0.1, y + s * 0.1, z - s * 0.28, x + s * 1.15, y + s * 0.44, z + s * 0.28, 0x63b05c),
  ];
}

/**
 * Zing (UNDER-4): a low bush of broad dark blue-green leaves in rings, the
 * lowest widest, with its fruits standing out round the edge.
 */
function zingModel(p, stage, fruit) {
  const out = [];
  const c = (v) => clamp01(v, 0.01);
  if (stage === 1) {
    out.push(box(0.47, 0, 0.47, 0.53, 0.2, 0.53, p.stem));
    out.push(box(0.28, 0.16, 0.42, 0.48, 0.2, 0.58, p.leaf2), box(0.52, 0.2, 0.42, 0.72, 0.24, 0.58, p.leaf));
    return out;
  }
  const n = Math.min(stage, 5);
  const W = [0, 0, 0.28, 0.35, 0.41, 0.46][n], H = [0, 0, 0.34, 0.48, 0.62, 0.76][n];
  out.push(box(0.46, 0, 0.46, 0.54, H * 0.8, 0.54, p.stem));
  // Rings of leaves, each a flat blade with a raised rib, the upper ring turned an eighth.
  const rings = [0, 0, 2, 2, 3, 3][n];
  for (let r = 0; r < rings; r++) {
    const y = H * (0.3 + 0.62 * (r / (rings - 1 || 1))), reach = W * (1 - 0.26 * r), w = reach * 0.4;
    const tone = r % 2 ? p.leaf2 : p.leaf;
    for (let k = 0; k < 4; k++) {
      const dx = [1, 0, -1, 0][k], dz = [0, 1, 0, -1][k], y0 = y + (k % 2) * 0.03;
      if (r % 2) {
        // The diagonal ones: a square blade out at the corner.
        const cx = 0.5 + (dx - dz) * reach * 0.52, cz = 0.5 + (dx + dz) * reach * 0.52, h = reach * 0.36;
        out.push(box(c(cx - h), y0, c(cz - h), c(cx + h), y0 + 0.045, c(cz + h), tone));
      } else {
        const a0 = 0.04, a1 = reach;
        out.push(box(
          c(0.5 + (dx ? Math.min(dx * a0, dx * a1) : -w)), y0, c(0.5 + (dz ? Math.min(dz * a0, dz * a1) : -w)),
          c(0.5 + (dx ? Math.max(dx * a0, dx * a1) : w)), y0 + 0.045, c(0.5 + (dz ? Math.max(dz * a0, dz * a1) : w)), tone));
      }
    }
  }
  // The body of the bush: two crossed lumps, so the leaves stand out of a mass and not off a pole.
  const b0 = H * 0.2, b1 = H * 0.86, bw = W * 0.62;
  out.push(box(0.5 - bw, b0, 0.5 - bw * 0.7, 0.5 + bw, b1 - 0.05, 0.5 + bw * 0.7, 0x1b4f52), box(0.5 - bw * 0.7, b0 + 0.04, 0.5 - bw, 0.5 + bw * 0.7, b1, 0.5 + bw, 0x245f60));
  // Each low leaf's tip turns down.
  for (let k = 0; k < 4; k++) {
    const dx = [1, 0, -1, 0][k], dz = [0, 1, 0, -1][k], y = H * 0.3 + (k % 2) * 0.03, w = W * 0.26;
    const cx = 0.5 + dx * W * 0.98, cz = 0.5 + dz * W * 0.98, t = 0.025;
    out.push(box(c(cx - (dx ? t : w)), y - 0.07, c(cz - (dz ? t : w)), c(cx + (dx ? t : w)), y + 0.02, c(cz + (dz ? t : w)), p.leaf2));
  }
  out.push(box(0.5 - W * 0.3, H - 0.06, 0.5 - W * 0.3, 0.5 + W * 0.3, H, 0.5 + W * 0.3, p.leaf2));
  if (fruit) {
    const k = [0, 0, 1, 2, 3, 4][n], s = 0.075 + 0.005 * n;
    for (let i = 0; i < k; i++) {
      const a = 0.5 + i * (Math.PI / 2), r = W * 0.78;
      out.push(...zingBoxes(0.5 + r * Math.cos(a), H * 0.92 - 0.05 * (i % 2), 0.5 + r * Math.sin(a), s, p));
    }
  }
  return out;
}

/** Apple: a small tree, trunk and a lumpy crown that both grow each stage. */
function treeModel(p, stage, fruit) {
  const out = [];
  if (stage === 1) {
    out.push(box(0.47, 0, 0.47, 0.53, 0.26, 0.53, p.stem));
    out.push(box(0.32, 0.18, 0.44, 0.48, 0.24, 0.56, p.leaf2), box(0.52, 0.2, 0.44, 0.68, 0.26, 0.56, p.leaf2));
    return out;
  }
  const H = [0, 0, 0.62, 1.08, 1.62, 1.98, 2.3][stage];
  const C = [0, 0, 0.34, 0.5, 0.7, 0.84, 0.96][stage];
  const tw = 0.03 + 0.012 * stage;
  const crownY = H - C * 0.85;
  out.push(box(0.5 - tw, 0, 0.5 - tw, 0.5 + tw, crownY + C * 0.3, 0.5 + tw, p.stem));
  const c0 = 0.5 - C / 2, c1 = 0.5 + C / 2;
  out.push(box(c0, crownY, c0 + C * 0.1, c1, crownY + C * 0.62, c1 - C * 0.1, p.leaf));
  out.push(box(c0 + C * 0.1, crownY + C * 0.1, c0, c1 - C * 0.1, crownY + C * 0.7, c1, p.leaf));
  out.push(box(c0 + C * 0.2, crownY + C * 0.55, c0 + C * 0.2, c1 - C * 0.2, H, c1 - C * 0.2, p.leaf2));
  if (fruit) {
    const k = fruitShown(stage);
    const s = 0.05 + 0.008 * stage;
    for (let i = 0; i < k; i++) {
      // Round the crown, a quarter turn apart, half out of its face.
      const side = i % 4;
      const along = (hash(i + 9) - 0.5) * C * 0.5;
      const x = side === 0 ? c1 : side === 2 ? c0 : 0.5 + along;
      const z = side === 1 ? c1 : side === 3 ? c0 : 0.5 + along;
      const y = crownY + C * (0.12 + 0.3 * hash(i + 4));
      out.push(box(clamp01(x - s, 0.005), y, clamp01(z - s, 0.005), clamp01(x + s, 0.005), y + s * 2, clamp01(z + s, 0.005), p.crop));
    }
  }
  return out;
}
