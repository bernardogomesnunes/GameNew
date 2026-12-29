import { hash01 } from './ChunkGen.js';
import { galleryAt, insideBy } from './theDeep.js';
import { townSite, HALF, DEEP, HIGH, OVER, EVERY, LONGEST } from './townSite.js';
import { turned, LIT_WINDOW, TABLET, COUNTING_DESK, COIN_SCALES, CHAIN_LAMP, GEAR_CLOCK, IRON_BED, IRON_BED_HEAD, LEDGER_SHELF, STRONGBOX, BRASS_DOOR, doorBlock } from '../config/blocks.js';

/**
 * Goblin towns (UNDER-6). Asked for directly: "cities from the little people
 * ... miners that live in caves ... These guys have big bunkers full of
 * bricks, and gold iron and diamond blocks", and then "goblin town should be
 * more like integrated in the walls of the caverns".
 *
 * So a town is a cliff. A bay is cut from a great gallery into its wall, and
 * the end of the bay is the town's face: six storeys of lit windows, doors and
 * balconies, with every room, passage and stair inside the rock behind it. Two
 * hollow pillars stand in the bay, reached by bridges. The brick hall is behind
 * the gate, the bunker behind the hall. A lamplit boardwalk runs out over the
 * lake, and at the start's gallery all the way to the library's island.
 *
 * Every place in a town is [a, h, s]: a blocks into the rock from its face
 * (below 0 is out in the bay), h up from the floor you walk in on, s to the
 * right as you walk in.
 */

/** The version of the deep that has them (see DEPTHS). */
export const TOWN_DEPTHS = 4;
/** Under the floor the lake goes this far. */
const UNDER = 8, EDGE = 3;
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export { HALF, DEEP, HIGH };

const AIR = 0, STONE = 3, GREY_STONE = 238, LICHEN = 668, WATER = 11, LAVA = 45, GRAVEL = 23, COBBLE = 8, BRICK = 9, DARK_BRICK = 157, STONE_BRICK = 329, GOLD_TRIM = 159,
  PLANKS = 7, DARK_PLANKS = 288, DARK_LOG = 43, DARK_FENCE = 289, PLANK_STAIRS = 30, GLASS = 508, CHAIN = 229, CHANDELIER = 85, LANTERN = 26, CAMPFIRE = 228,
  TABLE = 416, CHAIR = 417, RED_RUG = 35, GOLD_BLOCK = 13, IRON_BLOCK = 532, DIAMOND_BLOCK = 700, RAIL = 378, BRICK_WALL = 163, BRICK_CHIMNEY = 331;

/** The storeys: the floor of the k-th is at 5k. */
const STOREYS = 6, TALL = 5;
/** Rooms from side to side, for the right half; the left is its mirror. Over the hall there are three more. */
const FRONT = [[9, 12], [14, 18]], BACK = [[9, 13]], MIDDLE = [[-7, -3], [-1, 1], [3, 7]];

/** The town of one square of the grid of galleries, or null: { x, y, z, dir, long, ... }, the middle of its gate. */
export function townOf(gen, gx, gz) {
  return (gen?.depths ?? 0) >= TOWN_DEPTHS ? townSite(gen, gx, gz) : null;
}

/** The furthest a town's blocks reach from its gate. */
const REACH = LONGEST + 8 + HALF;

/** The town whose blocks can reach (x, z), or null. */
export function townNear(gen, x, z, { site = false, more = 0 } = {}) {
  const depths = gen?.depths ?? 0;
  if (!depths || (!site && depths < TOWN_DEPTHS)) return null;
  const { centreX, centreZ } = gen.biomes, w = 128 * EVERY;
  // The nearest square with one; its town is at most 150 blocks from the middle of it.
  const gx = Math.round((x - centreX) / w) * EVERY, gz = Math.round((z - centreZ) / w) * EVERY;
  if (Math.max(Math.abs(centreX + gx * 128 - x), Math.abs(centreZ + gz * 128 - z)) > 170) return null;
  const t = townSite(gen, gx, gz);
  return t && Math.abs(t.x - x) < REACH + more && Math.abs(t.z - z) < REACH + more ? t : null;
}

/** World x, z to a town's [a, s], and back. */
export function inTown(t, x, z) {
  const [fx, fz] = STEP[t.dir], [sx, sz] = STEP[(t.dir + 1) & 3], dx = x - t.x, dz = z - t.z;
  return [dx * fx + dz * fz, dx * sx + dz * sz];
}
export function fromTown(t, a, s) {
  const [fx, fz] = STEP[t.dir], [sx, sz] = STEP[(t.dir + 1) & 3];
  return [t.x + fx * a + sx * s, t.z + fz * a + sz * s];
}

/** Whether (x, y, z) is inside a town's rooms or on its face, `more` blocks round it. */
export function insideTown(t, x, y, z, more = 0) {
  if (!t) return false;
  const [a, s] = inTown(t, x, z), h = y - t.y;
  return a >= -8 - more && a <= DEEP + more && Math.abs(s) <= HALF + more && h >= -2 - more && h <= HIGH + more;
}

/** The bunker behind the hall: what is in it belongs to them. */
const BUNKER = { a0: 21, a1: 35, half: 11, high: 7 };
export function inBunker(t, x, y, z) {
  if (!t) return false;
  const [a, s] = inTown(t, x, z), h = y - t.y;
  return a >= BUNKER.a0 && a <= BUNKER.a1 && Math.abs(s) <= BUNKER.half && h >= 0 && h <= BUNKER.high;
}

/** The kind of loot in a town's chest at (x, y, z), or null when it is not one. */
export function townChest(gen, x, y, z) {
  const t = townNear(gen, x, z);
  return t && inBunker(t, x, y, z) && townPlan(gen, t).chests.some((c) => c.x === x && c.y === y && c.z === z) ? 'goblin_bunker' : null;
}

/** The notice on the quay of the first town (world/tablets.js). */
export const townTablet = (t) => { const [x, z] = fromTown(t, -4, 6); return { x, y: t.y, z }; };

const KEEP = 0xffff;

/** A town's blocks: a box counted in [a, h, s], and its boardwalk; and the people in it. Worked out once and kept. */
export function townPlan(gen, t) {
  if (t.plan) return t.plan;
  return t.plan = design(gen, t);
}

function design(gen, t) {
  const A0 = t.long + 6, nA = A0 + DEEP + 3, nH = UNDER + HIGH + OVER + 1, S0 = HALF + EDGE, nS = S0 * 2 + 1;
  const cells = new Uint16Array(nA * nH * nS).fill(KEEP);
  const idx = (a, h, s) => ((a + A0) * nS + s + S0) * nH + h + UNDER;
  const within = (a, h, s) => a >= -A0 && a <= DEEP + 2 && h >= -UNDER && h <= HIGH + OVER && Math.abs(s) <= S0;
  const put = (a, h, s, id) => { if (within(a, h, s)) cells[idx(a, h, s)] = id; };
  const get = (a, h, s) => (within(a, h, s) ? cells[idx(a, h, s)] : KEEP);
  const fill = (a0, a1, h0, h1, s0, s1, id) => { for (let a = a0; a <= a1; a++) for (let s = s0; s <= s1; s++) for (let h = h0; h <= h1; h++) put(a, h, s, typeof id === 'function' ? id(a, h, s) : id); };
  const seed = gen.seed ^ (t.gx * 911 + t.gz * 353), roll = (a, b, salt) => hash01(a, b, seed ^ salt);
  /** A smooth wobble, -1 to 1. */
  const wob = (u, v, salt) => {
    const i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, e = (x) => x * x * (3 - 2 * x), c = (m, n) => roll(i + m, j + n, salt) * 2 - 1;
    return (c(0, 0) * (1 - e(p)) + c(1, 0) * e(p)) * (1 - e(q)) + (c(0, 1) * (1 - e(p)) + c(1, 1) * e(p)) * e(q);
  };
  const rock = (a, h, s) => (h < 17 + 5 * wob(a / 9, s / 9, 0x31) ? GREY_STONE : STONE);
  const facing = (f) => (t.dir + f) & 3; // 0 is into the rock, 2 back out
  const g = galleryAt(gen, t.gx, t.gz);
  const wet = t.wet;

  // --- the bay ---
  for (let a = -A0; a < 0; a++) for (let s = -S0; s <= S0; s++) {
    const [x, z] = fromTown(t, a, s), open = insideBy(gen, g, x, z);
    if (open > 9) continue;
    const half = 18.5 + 1.8 * wob(a / 7, 3, 0x41 + (s < 0 ? 1 : 0)), u = Math.abs(s) / half;
    const top = Math.round(HIGH - 1 - 13 * u ** 5 + 2.4 * wob(a / 6, s / 6, 0x42));
    const shore = clamp((Math.abs(s) - half + 4) / 4), bottom = wet ? Math.round(-6 + 5.5 * shore + 1.2 * wob(a / 5, s / 5, 0x43)) : Math.round(-0.6 + 2.2 * shore + 0.8 * wob(a / 5, s / 5, 0x43));
    for (let h = -UNDER; h <= HIGH + OVER; h++) {
      if (u <= 1 && h >= bottom && h <= top) { if (open < 9) put(a, h, s, wet && h <= -2 ? WATER : AIR); }
      else if (open < -1 && (u > 1 ? Math.abs(s) <= half + 3 : h >= bottom - 2 && h <= top + 3)) put(a, h, s, glow(a, h, s) ? LICHEN : rock(a, h, s));
    }
  }
  function glow(a, h, s) {
    const i = Math.floor(a / 9), j = Math.floor(h / 9), k = s < 0 ? 0 : 1;
    if (h < 3 || roll(i * 7 + j, k, 0x51) > 0.3) return false;
    return Math.hypot(a - i * 9 - 4, h - j * 9 - 4) < 0.8 + 1.7 * roll(a, h + s, 0x52);
  }

  // --- the cliff, with its bumps ---
  fill(0, DEEP + 2, -3, HIGH + OVER, -S0, S0, rock);
  for (let s = -HALF; s <= HALF; s++) for (let h = -UNDER; h <= HIGH; h++) {
    const n = wob(s / 4.5, h / 4.5, 0x61);
    if (h < 0 || n > 0.25) put(-1, h, s, rock(0, h, s));
    if (h < -1 || n > 0.62) put(-2, h, s, rock(0, h, s));
  }

  const people = [], lamps = [];
  const live = (kind, a, h, s, more = {}) => people.push({ kind, a, h, s, ...more });
  const y = (k) => k * TALL;
  /** A room cut in the rock: brick up to the sill in some, planks underfoot, a beam at the corners. */
  const room = (a0, a1, h, high, s0, s1, floor = PLANKS) => {
    fill(a0, a1, h - 1, h - 1, s0, s1, floor);
    fill(a0, a1, h, h + high - 1, s0, s1, AIR);
    for (const a of [a0, a1]) for (const s of [s0, s1]) fill(a, a, h, h + high - 1, s, s, DARK_LOG);
  };

  // --- passages, storey by storey ---
  for (let k = 0; k < STOREYS; k++) {
    const h = y(k);
    for (const m of k < 3 ? [-1, 1] : [1]) {
      const from = k < 3 ? 8 : -15, to = 15;
      for (let s = from; s <= to; s++) for (const a of [8, 9]) {
        put(a, h - 1, m * s, DARK_PLANKS);
        for (let n = 0; n < 3; n++) put(a, h + n, m * s, AIR);
      }
      for (let s = from; s <= to; s++) if ((s + 40) % 6 === 0) { put(8, h + 2, m * s, DARK_LOG); put(9, h + 2, m * s, DARK_LOG); put(8, h + 1, m * s, AIR); }
    }
  }
  // --- two stairwells ---
  for (const m of [-1, 1]) {
    for (let k = 0; k < STOREYS; k++) {
      const h = y(k);
      for (let a = 7; a <= 14; a++) for (let s = 16; s <= 18; s++) {
        const up = k > 0 && s === ((k - 1) % 2 ? 18 : 17) && a >= 8 && a <= 12;
        if (!up) put(a, h - 1, m * s, DARK_PLANKS);
        for (let n = 0; n < (k === STOREYS - 1 ? 4 : TALL - 1); n++) put(a, h + n, m * s, AIR);
        if (up) put(a, h - 1, m * s, AIR);
      }
    }
    for (let k = 0; k < STOREYS - 1; k++) for (let i = 0; i < 5; i++) {
      const lane = m * (k % 2 ? 18 : 17), a = k % 2 ? 12 - i : 8 + i, h = y(k) + i;
      put(a, h, lane, turned(PLANK_STAIRS, facing(k % 2 ? 2 : 0)));
      for (let n = 1; n <= 3; n++) put(a, h + n, lane, AIR);
      if (i) put(a, h - 1, lane, STONE_BRICK);
    }
    for (let k = 0; k < STOREYS; k += 2) { put(14, y(k) + 1, m * 16, LANTERN); put(14, y(k), m * 16, DARK_FENCE); }
  }

  // --- the brick hall ---
  const bricks = (a, h, s) => (h === 4 || h === 9 || h < 1 ? DARK_BRICK : BRICK);
  fill(1, 16, -1, 14, -8, 8, bricks);
  fill(2, 15, 0, 13, -7, 7, AIR);
  fill(2, 15, -1, -1, -7, 7, (a, h, s) => ((a + s) & 1 ? BRICK : DARK_BRICK));
  fill(1, 16, 14, 14, -8, 8, DARK_PLANKS);
  for (const s of [-7, 7]) for (const a of [2, 15]) fill(a, a, 0, 13, s, s, DARK_LOG);
  for (const a of [5, 11]) for (const s of [-5, 5]) { fill(a, a, 0, 13, s, s, BRICK); put(a, 0, s, DARK_BRICK); put(a, 13, s, DARK_BRICK); }
  // Two galleries round it, a storey apart, open to the hall.
  for (const h of [y(1), y(2)]) {
    for (let a = 2; a <= 15; a++) for (let s = -7; s <= 7; s++) {
      if (Math.abs(s) < 6 && a < 14) continue;
      if (get(a, h - 1, s) === AIR) put(a, h - 1, s, DARK_PLANKS);
      if ((Math.abs(s) === 6 && a < 14) || (a === 14 && Math.abs(s) < 6)) put(a, h, s, DARK_FENCE);
    }
    for (const s of [-8, 8]) for (const a of [8, 9]) for (let n = 0; n < 3; n++) put(a, h + n, s, AIR);
    for (const s of [-7, 7]) { put(4, h, s, DARK_FENCE); put(4, h + 1, s, LANTERN); }
  }
  for (const s of [-8, 8]) for (const a of [8, 9]) for (let n = 0; n < 3; n++) put(a, n, s, AIR);
  // Chandeliers on chains, two kilns that are never cold, stacks of brick, and the long table.
  for (const a of [5, 11]) { for (let h = 11; h <= 13; h++) put(a, h, 0, CHAIN); put(a, 10, 0, CHANDELIER); }
  for (const m of [-1, 1]) {
    fill(4, 6, 0, 3, m * 7, m * 7, DARK_BRICK); fill(5, 5, 0, 1, m * 7, m * 7, AIR);
    put(5, -1, m * 8, STONE_BRICK); put(5, 0, m * 8, CAMPFIRE); put(5, 1, m * 8, AIR); put(5, 0, m * 7, AIR); put(5, 1, m * 7, AIR);
    fill(12, 14, 0, 0, m * 6, m * 6, BRICK); put(13, 1, m * 6, BRICK);
  }
  for (let s = -2; s <= 2; s++) put(11, 0, s, TABLE);
  put(11, 1, -2, LANTERN); put(11, 1, 2, LANTERN); put(11, 1, -1, COIN_SCALES);
  // The books behind it, the clock they all go by, and the chief's own desk.
  for (const s of [-5, -4, -3, 3, 4]) put(15, 0, s, turned(LEDGER_SHELF, facing(2)));
  put(15, 0, 5, turned(GEAR_CLOCK, facing(2)));
  put(8, 0, -5, turned(COUNTING_DESK, facing(1)));
  live('goblin_keeper', 12, 0, 0, { trader: 'lamplender', name: 'Tallow' });
  live('goblin_chief', 8, 0, -3, t.home ? { name: 'Old Wick' } : {}); live('goblin_guard', 14, 0, -3); live('goblin_guard', 14, 0, 3);
  live('goblin_miner', 7, 0, 3); live('goblin_miner', 15, y(1), 0); live('goblin_miner', 8, y(2), 7);

  // --- the gate ---
  fill(-1, 1, -1, 6, -4, 4, (a, h, s) => (Math.abs(s) === 4 && h > 5 ? get(a, h, s) : h === 6 && Math.abs(s) === 3 ? get(a, h, s) : bricks(a, h, s)));
  fill(-1, 1, 0, 3, -2, 2, AIR); fill(-1, 1, 4, 4, -1, 1, AIR);
  put(-1, 5, 0, GOLD_TRIM); for (const s of [-3, 3]) { put(-1, 2, s, GOLD_TRIM); put(-2, 3, s, LANTERN); put(-2, 2, s, DARK_FENCE); put(-2, 1, s, DARK_FENCE); put(-2, 0, s, DARK_FENCE); }
  // Over it, their sign: a wide hat with a light on the brim.
  const HAT = ['..XXX..', '.XXXXX.', '.XBBBX.', 'XXXOXXX'];
  HAT.forEach((row, i) => [...row].forEach((c, j) => { if (c !== '.') { put(-1, 11 - i, j - 3, c === 'O' ? LIT_WINDOW : c === 'B' ? GOLD_TRIM : DARK_BRICK); put(-2, 11 - i, j - 3, AIR); } }));

  // --- rooms, and what the face shows of them ---
  const windowAt = (s0, s1, h0, h1, { sill = true } = {}) => {
    for (let s = s0; s <= s1; s++) for (let h = h0; h <= h1; h++) { put(-2, h, s, AIR); put(-1, h, s, AIR); put(0, h, s, LIT_WINDOW); put(1, h, s, rock(1, h, s)); }
    for (let h = h0; h <= h1; h++) for (const s of [s0 - 1, s1 + 1]) { put(-1, h, s, BRICK); put(0, h, s, BRICK); }
    for (let s = s0 - 1; s <= s1 + 1; s++) { put(-1, h1 + 1, s, DARK_BRICK); if (sill) put(-1, h0 - 1, s, DARK_PLANKS); }
  };
  const balcony = (s0, s1, h, door) => {
    fill(-3, -1, h, h + 2, s0, s1, AIR);
    fill(-3, -1, h - 1, h - 1, s0, s1, DARK_PLANKS);
    for (let s = s0; s <= s1; s++) put(-3, h, s, DARK_FENCE);
    for (const s of [s0, s1]) { put(-2, h, s, DARK_FENCE); put(-1, h, s, DARK_FENCE); put(-1, h - 2, s, DARK_LOG); }
    fill(0, 1, h, h + 1, door, door, AIR); for (const top of [false, true]) put(0, h + (top ? 1 : 0), door, doorBlock({ base: BRASS_DOOR, top, facing: facing(2) })); fill(0, 1, h - 1, h - 1, door, door, DARK_PLANKS);
    put(0, h + 2, door, DARK_BRICK); put(-1, h + 2, door, AIR);
    put(-3, h + 1, s0, LANTERN);
  };
  const kinds = ['bunks', 'table', 'store', 'forge', 'bunks', 'table'];
  const furnish = (a0, a1, h, s0, s1, n, doorA) => {
    const kind = kinds[Math.floor(roll(n, h, 0x71) * kinds.length)], deep = doorA === a1 ? a0 : a1, mid = Math.round((s0 + s1) / 2);
    put(Math.round((a0 + a1) / 2), h + 3, mid, CHAIN_LAMP);
    // Their own furniture (world/goblinShapes.js), backs to the walls: what you can make at home once you have been here.
    if (kind === 'table') {
      put(a0 + 2, h, s1, turned(COUNTING_DESK, facing(3))); if (s1 - s0 > 2) put(a0 + 2, h, s1 - 1, turned(CHAIR, facing(1)));
      put(a0 + 3, h, s0, turned(roll(n, h, 0x72) < 0.5 ? LEDGER_SHELF : GEAR_CLOCK, facing(1)));
    }
    if (kind === 'bunks') for (const s of s1 - s0 > 2 ? [s0, s1] : [s1]) { put(a0 + 2, h, s, turned(IRON_BED, facing(0))); put(a0 + 3, h, s, turned(IRON_BED_HEAD, facing(0))); }
    if (kind === 'store') { put(a0 + 2, h, s0, turned(LEDGER_SHELF, facing(1))); put(a0 + 3, h, s0, turned(LEDGER_SHELF, facing(1))); for (let i = 0; i < 3; i++) put(a0 + 1 + i, h, s1, i === 1 ? BRICK : BRICK_WALL); put(a0 + 2, h + 1, s1, BRICK); }
    if (kind === 'forge') { put(a0 + 1, h, s0, BRICK); put(a0 + 3, h, s0, BRICK); put(a0 + 2, h, s0, CAMPFIRE); put(a0 + 1, h + 1, s0, BRICK); put(a0 + 3, h + 1, s0, BRICK); put(a0 + 2, h + 2, s0, BRICK_CHIMNEY); }
    if (n % 2 === 0) live('goblin_miner', a0 + 2, h, mid);
  };
  let n = 0;
  const frontRoom = (k, s0, s1) => {
    const h = y(k), door = Math.round((s0 + s1) / 2);
    room(2, 6, h, 4, s0, s1);
    fill(7, 7, h, h + 1, door, door, AIR); put(7, h - 1, door, DARK_PLANKS);
    furnish(2, 6, h, s0, s1, ++n + k * 13, 6);
    const kind = roll(s0 + 40, k, 0x81), wide = s1 - s0;
    if (k > 0 && kind < 0.45) { balcony(s0 - 1, s1 + 1, h, s0 + 1); if (wide > 2) windowAt(s1 - 1, s1 - (wide > 3 ? 0 : 1), h + 1, h + 2, { sill: false }); }
    else if (kind < 0.75) windowAt(s0 + (wide > 3 ? 1 : 0), s1 - 1, h + 1, h + 2);
    else { windowAt(s0, s0, h + 1, h + 2); windowAt(s1, s1, h + 1, h + 2); }
  };
  const backRoom = (k, s0, s1) => {
    const h = y(k), door = Math.round((s0 + s1) / 2);
    room(11, 15, h, 4, s0, s1);
    fill(10, 10, h, h + 1, door, door, AIR); put(10, h - 1, door, DARK_PLANKS);
    furnish(11, 15, h, s0, s1, ++n + k * 13, 11);
  };
  for (let k = 0; k < STOREYS; k++) {
    for (const m of [-1, 1]) {
      for (const [s0, s1] of FRONT) frontRoom(k, m < 0 ? -s1 : s0, m < 0 ? -s0 : s1);
      for (const [s0, s1] of BACK) backRoom(k, m < 0 ? -s1 : s0, m < 0 ? -s0 : s1);
    }
    if (k >= 3) for (const [s0, s1] of MIDDLE) { frontRoom(k, s0, s1); if (s1 - s0 > 2) backRoom(k, s0, s1); }
  }
  // Two chimneys up the face, from the workshops to the roof of the bay.
  for (const s of [-13, 13]) for (let h = 0; h <= HIGH - 2; h++) { put(-1, h, s, h % 5 === 4 ? DARK_BRICK : BRICK); put(0, h, s, BRICK); put(-2, h, s, AIR); }

  // --- two pillars, hollow, with a bridge each ---
  const pillars = [{ a: -Math.min(12, t.long - 4), s: 12, k: 2 }, { a: -Math.min(19, t.long), s: -12, k: 4 }];
  for (const p of pillars) {
    const h0 = y(p.k);
    for (let a = p.a - 7; a <= p.a + 7; a++) for (let s = p.s - 7; s <= p.s + 7; s++) {
      const r = Math.hypot(a - p.a, s - p.s);
      for (let h = -UNDER; h <= HIGH + 3; h++) {
        const flare = Math.max(0, (h - HIGH + 9) / 9) ** 2 * 2.6 + Math.max(0, (1 - h) / 7) * 1.4;
        if (r > 4.4 + flare + 0.5 * wob(a / 3 + h / 7, s / 3, 0x91)) continue;
        const floor = ((h % TALL) + TALL) % TALL === TALL - 1;
        put(a, h, s, r < 3 && h >= 0 && h < HIGH - 6 ? (floor ? DARK_PLANKS : AIR) : rock(a, h, s));
      }
    }
    for (let k = 0; k < STOREYS; k++) for (let q = 0; q < 4; q++) {
      const [da, ds] = STEP[q];
      if ((k === p.k && da === 0 && ds === -1) || roll(k * 5 + q, p.s, 0x92) < 0.3) continue;
      for (const r of [3, 4, 5]) for (let h = y(k) + 1; h <= y(k) + 2; h++) put(p.a + (q & 1 ? 0 : ds ? 0 : 0) + (q === 0 ? r : q === 2 ? -r : 0), h, p.s + (q === 1 ? r : q === 3 ? -r : 0), r === 4 ? LIT_WINDOW : r === 5 ? AIR : AIR);
    }
    // The bridge, from the face to a door in the pillar.
    for (let a = p.a + 3; a <= -1; a++) for (let s = p.s - 1; s <= p.s + 1; s++) {
      put(a, h0 - 1, s, DARK_PLANKS);
      for (let h = h0; h < h0 + 3; h++) put(a, h, s, s === p.s || h > h0 || a > -2 || Math.hypot(a - p.a, s - p.s) < 5 ? AIR : DARK_FENCE);
    }
    fill(0, 2, h0, h0 + 1, p.s, p.s, AIR); put(0, h0 - 1, p.s, DARK_PLANKS); put(1, h0 - 1, p.s, DARK_PLANKS);
    for (const s of [p.s - 1, p.s + 1]) { fill(-2, -2, h0, h0 + 1, s, s, DARK_LOG); put(-2, h0 + 2, s, LANTERN); }
    put(p.a, h0 + 2, p.s, LANTERN); put(p.a, h0 + 3, p.s, CHAIN); put(p.a - 2, h0, p.s, TABLE);
    live('goblin_miner', p.a, h0, p.s - 1);
  }

  // --- the bunker ---
  const B = BUNKER;
  fill(B.a0 - 1, B.a1 + 1, -2, B.high + 2, -B.half - 1, B.half + 1, DARK_BRICK);
  fill(B.a0, B.a1, 0, B.high, -B.half, B.half, AIR);
  fill(16, B.a0 - 1, -1, -1, -1, 1, DARK_BRICK); fill(16, B.a0 - 1, 0, 2, -1, 1, AIR);
  for (const s of [-2, 2]) fill(16, B.a0 - 1, 0, 3, s, s, DARK_BRICK);
  fill(16, B.a0 - 1, 3, 3, -1, 1, DARK_BRICK); put(17, 2, 0, LANTERN);
  for (const a of [18]) for (const s of [-1, 1]) fill(a, a, 0, 2, s, s, GOLD_TRIM);
  for (const a of [B.a0 + 3, B.a0 + 10]) for (const s of [-6, 6]) fill(a, a, 0, B.high, s, s, STONE_BRICK);
  for (const a of [B.a0 + 4, B.a0 + 11]) { put(a, B.high, 0, CHAIN); put(a, B.high - 1, 0, CHANDELIER); }
  // Bricks by the hundred, stacked; iron, gold and a few diamond blocks at the back.
  for (const [a, s, wide, long, high] of [[23, -10, 2, 4, 4], [23, 9, 2, 4, 3], [29, -10, 2, 3, 3], [29, 9, 2, 5, 4], [23, -4, 2, 2, 2]]) {
    for (let i = 0; i < long; i++) for (let j = 0; j < wide; j++) for (let h = 0; h < high; h++) if (h < high - 1 || roll(a + i, s + j, 0xa1) < 0.6) put(a + i, h, s + j, BRICK);
  }
  const pile = (id, list) => { for (const [a, h, s] of list) put(a, h, s, id); };
  pile(IRON_BLOCK, [[33, 0, -6], [33, 0, -5], [33, 0, -4], [33, 1, -5], [34, 0, -6], [34, 0, -5], [34, 1, -5], [34, 0, -4], [34, 1, -4], [34, 2, -5]]);
  pile(GOLD_BLOCK, [[34, 0, -1], [34, 0, 0], [34, 0, 1], [33, 0, 0], [34, 1, 0]]);
  pile(DIAMOND_BLOCK, [[34, 0, 5], [34, 1, 5]]);
  put(33, 0, 3, turned(STRONGBOX, facing(2))); put(33, 0, 7, turned(STRONGBOX, facing(2)));
  live('goblin_guard', 23, 0, 0); live('goblin_guard', 31, 0, 2);

  // --- the quay ---
  fill(-7, -1, -1, -1, -8, 8, (a, h, s) => (Math.abs(s) === 8 || a === -7 ? DARK_BRICK : COBBLE));
  fill(-7, -2, 0, 4, -8, 8, (a, h, s) => (get(a, h, s) === KEEP || [STONE, GREY_STONE, LICHEN].includes(get(a, h, s)) ? AIR : get(a, h, s)));
  if (wet) for (const s of [-8, -4, 4, 8]) for (const a of [-7, -3]) fill(a, a, -UNDER, -2, s, s, DARK_LOG); else fill(-7, -1, -3, -2, -8, 8, rock);
  for (const s of [-7, 7]) { put(-6, 0, s, DARK_FENCE); put(-6, 1, s, DARK_FENCE); put(-6, 2, s, LANTERN); }
  live('goblin_guard', -3, 0, -4); live('goblin_guard', -3, 0, 4); live('goblin_miner', -5, 0, 1);

  if (t.home && gen.depths >= 5) put(-4, 0, 6, turned(TABLET, facing(2)));

  // Nobody stands in the furniture: the nearest free place on the same floor is theirs.
  const free = (a, h, s) => get(a, h, s) === AIR && get(a, h + 1, s) === AIR && ![AIR, WATER, LANTERN].includes(get(a, h - 1, s));
  for (const p of people) {
    if (free(p.a, p.h, p.s)) continue;
    let best = 9;
    for (const [a0, s0] of [[p.a, p.s]]) for (let a = a0 - 2; a <= a0 + 2; a++) for (let s = s0 - 2; s <= s0 + 2; s++) {
      const far = Math.hypot(a - a0, s - s0);
      if (far < best && free(a, p.h, s)) { best = far; p.a = a; p.s = s; }
    }
  }
  for (const p of people) { const [x, z] = fromTown(t, p.a, p.s); p.dx = x - t.x + 0.5; p.dy = p.h; p.dz = z - t.z + 0.5; }
  return { cells, A0, nA, nH, nS, S0, people, walk: boardwalk(gen, t, g), chests: [[33, 0, 3], [33, 0, 7]].map(([a, h, s]) => { const [x, z] = fromTown(t, a, s); return { x, y: t.y + h, z }; }) };
}

const clamp = (v) => Math.max(0, Math.min(1, v));

/** The way in over the lake: out along the bay, and at the start's gallery round to the library's island. By chunk, as [x, y, z, id, how]. */
function boardwalk(gen, t, g) {
  const chunks = new Map(), done = new Set();
  const put = (x, y, z, id, how) => {
    const key = `${x},${y},${z}`;
    if (done.has(key)) return;
    if (how) done.add(key);
    const c = `${x >> 4},${z >> 4}`;
    if (!chunks.has(c)) chunks.set(c, []);
    chunks.get(c).push(x, y, z, id, how);
  };
  const line = [];
  const [ca, cs] = inTown(t, g.x, g.z), last = t.home ? ca : -t.long - 12;
  for (let a = -8; a >= last; a--) line.push([a, 0, 0]);
  if (t.home) for (let s = 0; Math.abs(s) <= Math.abs(cs); s += Math.sign(cs) || 1) { const [x, z] = fromTown(t, last, s); if (Math.hypot(x - g.x, z - g.z) < 27) break; line.push([last, s, 1]); }
  line.forEach(([a, s, turnedTo], i) => {
    for (let q = -1; q <= 1; q++) for (let r = turnedTo || i === line.length - 1 || line[i + 1][2] !== turnedTo ? -1 : 0; r <= (line[i + 1]?.[2] !== turnedTo ? 1 : 0); r++) {
      const [x, z] = fromTown(t, turnedTo ? a + q : a + r, turnedTo ? s : s + q);
      put(x, t.y - 1, z, DARK_PLANKS, 1);
      for (let h = 0; h < 4; h++) put(x, t.y + h, z, AIR, 2);
      if (i % 6 === 0 && q) put(x, t.y - 2, z, DARK_LOG, 3);
    }
    if (i % 9 === 4) {
      const m = i % 18 === 4 ? 2 : -2, [x, z] = fromTown(t, turnedTo ? a + m : a, turnedTo ? s : s + m);
      put(x, t.y - 1, z, DARK_PLANKS, 1); put(x, t.y - 2, z, DARK_LOG, 3); put(x, t.y, z, DARK_FENCE, 1); put(x, t.y + 1, z, DARK_FENCE, 1); put(x, t.y + 2, z, LANTERN, 1);
    }
  });
  return chunks;
}

/** Writes the part of a town that falls in this chunk. */
export function stampTown(gen, chunk) {
  const ox = chunk.cx * 16, oz = chunk.cz * 16, t = townNear(gen, ox + 8, oz + 8, { more: 60 });
  if (!t) return;
  const p = townPlan(gen, t);
  const open = (id) => id === AIR || id === WATER || id === LAVA;
  for (let lx = 0; lx < 16; lx++) for (let lz = 0; lz < 16; lz++) {
    const [a, s] = inTown(t, ox + lx, oz + lz);
    if (a < -p.A0 || a > DEEP + 2 || Math.abs(s) > p.S0) continue;
    const at = ((a + p.A0) * p.nS + s + p.S0) * p.nH;
    for (let i = 0; i < p.nH; i++) {
      const id = p.cells[at + i], y = t.y - UNDER + i;
      if (id !== KEEP && y > 3) chunk.set(lx, y, lz, id);
    }
  }
  const list = p.walk.get(`${chunk.cx},${chunk.cz}`);
  if (list) for (let i = 0; i < list.length; i += 5) {
    const lx = list[i] & 15, y = list[i + 1], lz = list[i + 2] & 15, id = list[i + 3];
    if (list[i + 4] === 3) { for (let h = y; h > 3 && open(chunk.get(lx, h, lz)); h--) chunk.set(lx, h, lz, id); } else chunk.set(lx, y, lz, id);
  }
}
