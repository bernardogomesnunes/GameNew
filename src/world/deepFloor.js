import { LOOKS, TWISTS, lookOf, guardianOf } from '../config/deepFloors.js';

/**
 * END-3: one floor under the library, worked out from a seed and its number.
 * Pure: the blocks, the rooms and what is in each. GameFloors stamps it far out
 * in the rock, FloorRun plays it.
 *
 * Nine squares of eighteen blocks, three by three, and north of them the hall of
 * the guardian. A way goes from the room you come into through four to six more
 * and into the hall; a square beside it may hold a chest. Inside a room y 0 is
 * the floor and 1 the first air. The rock round it all is left as it is.
 */
export const PITCH = 18, WIDE = 56, LONG = 88, PIT = 5;
const HALL = 12, HALL_TALL = 13, HALL_Z = 15;
const colX = (c) => 10 + c * PITCH, rowZ = (r) => LONG - 10 - r * PITCH;

const AIR = 0, WATER = 11, LAVA = 45, WAY_OUT = 253, LICHEN = 668, CAMPFIRE = 228, CHANDELIER = 85, CHEST = 148, URN = 181, VASE = 180, FIREFLY = 190, FENCE = 289,
  STONE_BRICK = 329, DARK_BRICK = 157, DARK_STONE = 156, GOLD_TRIM = 159, DARK_PILLAR = 167, MARBLE_PILLAR = 166, STONE_PILLAR = 165, MARBLE = 17, GREY = 238, STONE = 3, COBBLE = 8, MOSS = 22,
  DARK_PLANKS = 288, DARK_LOG = 43, BOOKCASE = 657, CALCADA = 210, OBSIDIAN = 14, AMETHYST = 18, RED_RUG = 35, TURQUOISE = 236, SUNSTONE = 191, GRAVEL = 23, VINES = 509;
/** The bars that shut a doorway. */
export const BARS = FENCE;

/** What each look is made of: the wall, its foot and band, the floor, a second floor for a border, the roof, a pillar and what shines in the walls. */
const MADE = {
  stacks: { wall: [STONE_BRICK, STONE_BRICK, COBBLE], foot: DARK_BRICK, band: DARK_PLANKS, floor: DARK_PLANKS, edge: DARK_STONE, roof: DARK_PLANKS, pillar: DARK_LOG, shine: LICHEN, prop: [BOOKCASE, URN, VASE] },
  drowned: { wall: [STONE_BRICK, MOSS, COBBLE], foot: GREY, band: TURQUOISE, floor: CALCADA, edge: MOSS, roof: STONE_BRICK, pillar: MARBLE_PILLAR, shine: LICHEN, prop: [URN, MOSS, VASE] },
  crystal: { wall: [GREY, STONE, GREY], foot: DARK_STONE, band: AMETHYST, floor: GREY, edge: DARK_STONE, roof: STONE, pillar: STONE_PILLAR, shine: AMETHYST, prop: [AMETHYST, URN, STONE] },
  cellars: { wall: [DARK_BRICK, DARK_BRICK, DARK_STONE], foot: DARK_STONE, band: GOLD_TRIM, floor: DARK_STONE, edge: DARK_BRICK, roof: DARK_BRICK, pillar: DARK_PILLAR, shine: LICHEN, prop: [URN, DARK_PLANKS, URN] },
  ember: { wall: [DARK_STONE, OBSIDIAN, DARK_STONE], foot: OBSIDIAN, band: SUNSTONE, floor: DARK_STONE, edge: OBSIDIAN, roof: OBSIDIAN, pillar: DARK_PILLAR, shine: SUNSTONE, prop: [URN, COBBLE, GRAVEL] },
};

/** A roll of its own for every floor: 0 to 1. */
export function roller(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SIDES = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const BACK = { n: 's', e: 'w', s: 'n', w: 'e' };

/** A way from the bottom row to the top one through `want` squares, or as near that as this start allows: [[col, row]]. */
function wander(roll, want) {
  const start = [Math.floor(roll() * 3), 0], ways = [];
  const go = (way) => {
    const [c, r] = way.at(-1);
    if (r === 2 && way.length >= 4) ways.push(way);
    if (way.length >= 8) return;
    for (const [dc, dr] of Object.values(SIDES)) {
      const c2 = c + dc, r2 = r - dr;
      if (c2 < 0 || c2 > 2 || r2 < 0 || r2 > 2 || way.some(([a, b]) => a === c2 && b === r2)) continue;
      go([...way, [c2, r2]]);
    }
  };
  go([start]);
  const off = Math.min(...ways.map((w) => Math.abs(w.length - want)));
  const best = ways.filter((w) => Math.abs(w.length - want) === off);
  return best[Math.floor(roll() * best.length)];
}

/** The floor `n` of a seed: see the top of this file for what is in it. */
export function makeFloor({ seed, n, look = lookOf(n).id }) {
  const roll = roller(Math.imul(seed ^ 0x5bd1, 31) + n * 7919);
  const pick = (l) => l[Math.floor(roll() * l.length)];
  const twist = n < 2 ? null : pick(TWISTS).id;
  const made = MADE[look] ?? MADE[LOOKS[0].id];
  const cells = new Map(), key = (x, y, z) => ((y + 8) * LONG + z) * WIDE + x;
  const put = (x, y, z, id) => cells.set(key(x, y, z), id);
  const get = (x, y, z) => cells.get(key(x, y, z));

  // ---- which rooms, and what is in each ----
  const way = wander(roll, Math.min(8, 5 + Math.floor(n / 4) + Math.floor(roll() * 2)));
  const traps = ['spikes', 'tiles', 'plates'].sort(() => roll() - 0.5);
  const rooms = way.map(([c, r], i) => {
    const kind = i === 0 ? 'start' : i === way.length - 1 ? 'rest' : i % 2 ? 'fight' : 'trap';
    const trap = kind === 'trap' ? traps[(i / 2 - 1) % 3] : null;
    const big = trap || kind === 'fight';
    return { c, r, kind, trap, i, hw: big ? 6 : 4 + Math.floor(roll() * 2), hl: big ? 6 : 4 + Math.floor(roll() * 2), tall: trap === 'tiles' ? 7 : 5 + Math.floor(roll() * 3), doors: [] };
  });
  const at = (c, r) => rooms.find((q) => q.c === c && q.r === r);
  const join = (a, side, b, more = {}) => { a.doors.push({ side, to: b, ...more }); if (b !== 'hall') b.doors.push({ side: BACK[side], to: a, ...more }); };
  const sideOf = (a, b) => Object.keys(SIDES).find((k) => a.c + SIDES[k][0] === b.c && a.r - SIDES[k][1] === b.r);
  for (let i = 1; i < way.length; i++) join(rooms[i - 1], sideOf(rooms[i - 1], rooms[i]), rooms[i]);
  // A chest beside the way, in a square nothing else uses.
  const extra = [];
  for (const a of rooms.slice(1, -1).sort(() => roll() - 0.5)) {
    if (extra.length >= 1 + (n >= 5 ? 1 : 0) || a.kind === 'trap') continue;
    const free = Object.entries(SIDES).map(([side, [dc, dr]]) => ({ side, c: a.c + dc, r: a.r - dr })).filter((q) => q.c >= 0 && q.c <= 2 && q.r >= 0 && q.r <= 2 && !at(q.c, q.r));
    if (!free.length) continue;
    const f = pick(free), b = { c: f.c, r: f.r, kind: 'chest', trap: null, i: -1, hw: 4, hl: 4, tall: 5, doors: [] };
    rooms.push(b); extra.push(b); join(a, f.side, b, { side_way: true });
  }
  for (const q of rooms) Object.assign(q, { x: colX(q.c), z: rowZ(q.r) });
  const last = rooms[way.length - 1];
  const hall = { kind: 'hall', x: Math.max(HALL + 2, Math.min(WIDE - HALL - 3, last.x)), z: HALL_Z, hw: HALL, hl: HALL, tall: HALL_TALL, trap: null, i: way.length, doors: [{ side: 's', to: last, x: last.x }] };
  join(last, 'n', 'hall');

  // ---- walls, floors and roofs ----
  const wallAt = (y, tall) => (y <= 1 ? made.foot : y === tall ? made.band : roll() < 0.72 ? made.wall[0] : roll() < 0.6 ? made.wall[1] : made.wall[2]);
  const shell = (q) => {
    const deep = q.trap === 'tiles' ? PIT : 1;
    for (let x = q.x - q.hw - 1; x <= q.x + q.hw + 1; x++) for (let z = q.z - q.hl - 1; z <= q.z + q.hl + 1; z++) {
      const edge = Math.abs(x - q.x) > q.hw || Math.abs(z - q.z) > q.hl, rim = Math.abs(x - q.x) === q.hw || Math.abs(z - q.z) === q.hl;
      put(x, -deep, z, made.foot);
      put(x, q.tall + 1, z, made.roof);
      for (let y = 1 - deep; y <= q.tall; y++) put(x, y, z, edge ? wallAt(y, q.tall) : y > 0 ? AIR : y === 0 ? (rim ? made.edge : made.floor) : AIR);
    }
  };
  for (const q of [...rooms, hall]) shell(q);
  // ---- the ways between them: three wide, four high ----
  const ways = [];
  for (const a of rooms) for (const d of a.doors) {
    const [dx, dz] = SIDES[d.side], b = d.to === 'hall' ? hall : d.to;
    // The doorway itself: the cells in the plane of the room's wall.
    const half = dx ? a.hw : a.hl;
    d.x = a.x + dx * (half + 1); d.z = a.z + dz * (half + 1);
    d.cells = [-1, 0, 1].flatMap((k) => [1, 2, 3, 4].map((y) => [d.x + (dx ? 0 : k), y, d.z + (dx ? k : 0)]));
    if (d.to !== 'hall' && (rooms.indexOf(b) < rooms.indexOf(a))) continue;
    const from = half + 1, to = d.to === 'hall' ? a.z - (hall.z + hall.hl + 1) : PITCH - (dx ? b.hw : b.hl) - 1;
    const run = [];
    for (let k = from; k <= to; k++) {
      const x = a.x + dx * k, z = a.z + dz * k;
      run.push([x, z]);
      for (let s = -2; s <= 2; s++) for (let y = 0; y <= 5; y++) {
        const px = x + (dx ? 0 : s), pz = z + (dx ? s : 0), out = Math.abs(s) === 2 || y === 5;
        // The two ends lie in walls that stand already: only the way through is cut.
        if (out && (k === from || k === to)) continue;
        put(px, y, pz, out ? wallAt(y, 9) : y === 0 ? (s === 0 ? made.floor : made.edge) : AIR);
        if (y === 0) put(px, -1, pz, made.foot);
      }
    }
    ways.push(run);
    const m = run[Math.floor(run.length / 2)];
    if (run.length > 3) put(m[0] + (dx ? 0 : 2), 3, m[1] + (dx ? 2 : 0), made.shine);
  }
  hall.doors[0].z = hall.z + hall.hl + 1;
  hall.doors[0].cells = [-1, 0, 1].flatMap((k) => [1, 2, 3, 4].map((y) => [last.x + k, y, hall.doors[0].z]));

  // ---- what stands in them ----
  /** Whether (x, z) is on the straight way from a door to the middle, two blocks each side of it. */
  const onWay = (q, x, z) => q.doors.some((d) => { const [dx, dz] = SIDES[d.side]; const a = x - q.x, b = z - q.z; return dx ? a * dx >= -2 && Math.abs(b) <= 2 : b * dz >= -2 && Math.abs(a) <= 2; });
  const lamps = (q) => {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      put(q.x + sx * (q.hw + 1), 3, q.z + sz * (q.hl - 2), made.shine);
      if (q.kind === 'hall' || q.hw >= 6) put(q.x + sx * (q.hw - 2), 3, q.z + sz * (q.hl + 1), made.shine);
    }
  };
  const corners = (q) => {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = q.x + sx * q.hw, z = q.z + sz * q.hl;
      for (let y = 1; y <= q.tall; y++) put(x, y, z, made.pillar);
      if (roll() < 0.75) { const id = pick(made.prop); put(x - sx, 1, z, id); if (id === BOOKCASE || id === AMETHYST) put(x - sx, 2, z, roll() < 0.5 ? id : AIR); }
      if (roll() < 0.5) put(x, 1, z - sz, pick(made.prop));
    }
  };
  const pools = (q, id) => {
    for (const sx of [-1, 1]) {
      const x0 = q.x + sx * (q.hw - 1), long = q.hl - 1;
      for (let k = 0; k < 2; k++) for (let dz = -long; dz <= long; dz++) {
        const x = x0 - sx * k, z = q.z + dz;
        if (!onWay(q, x, z) && !get(x, 1, z)) { put(x, 0, z, id); put(x, -1, z, made.foot); }
      }
    }
  };
  for (const q of rooms) {
    if (q.trap !== 'tiles') corners(q);
    lamps(q);
    if (q.kind === 'fight' && look === 'ember') pools(q, LAVA);
    if (q.kind === 'fight' && look === 'drowned') pools(q, WATER);
    if (look === 'drowned' || look === 'stacks') for (let k = 0; k < 6; k++) { const x = q.x - q.hw + 1 + Math.floor(roll() * (q.hw * 2 - 1)), z = q.z + (roll() < 0.5 ? -q.hl : q.hl); if (look === 'drowned' && !get(x, q.tall, z)) put(x, q.tall, z, VINES); }
    // Two pillars in some rooms, to put between you and an arrow.
    if (q.kind === 'fight' && roll() < 0.6) {
      const cut = roll() < 0.5 ? 1 : -1;
      for (const s of [-1, 1]) { const x = q.x + 3 * s, z = q.z + 3 * s * cut; for (let y = 1; y <= q.tall; y++) put(x, y, z, made.pillar); }
    }
  }
  lamps(hall); corners(hall);
  put(hall.x, hall.tall, hall.z, CHANDELIER);
  // Four posts in the hall: what charges into one is stunned.
  hall.posts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = hall.x + sx * 6, z = hall.z + sz * 6;
    hall.posts.push([x, z]);
    for (let y = 1; y <= hall.tall; y++) put(x, y, z, y === 1 || y === hall.tall ? made.band : made.pillar);
  }

  // The start: the way out in its south wall, and a rug from it.
  const start = rooms[0], exit = { x: start.x, y: 1, z: start.z + start.hl + 1 };
  for (const k of [-1, 0, 1]) for (let y = 1; y <= 3; y++) put(exit.x + k, y, exit.z, WAY_OUT);
  for (let z = start.z - 1; z <= start.z + start.hl; z++) put(start.x, 1, z, RED_RUG);
  // The last room before the hall: a fire, and somewhere to look at it from.
  put(last.x + 2, 1, last.z, CAMPFIRE);
  const chests = extra.map((q) => {
    const d = SIDES[q.doors[0].side], x = q.x - d[0] * 2, z = q.z - d[1] * 2;
    const facing = { n: 0, e: 1, s: 2, w: 3 }[q.doors[0].side]; // its latch towards the door
    put(x, 1, z, CHEST + facing);
    for (const s of [-1, 1]) put(x + (d[0] ? 0 : s), 1, z + (d[0] ? s : 0), FIREFLY);
    return { x, y: 1, z, room: q };
  });

  // ---- the traps ----
  for (const q of rooms) {
    if (q.trap === 'spikes') {
      q.spikes = [];
      for (let x = q.x - q.hw; x <= q.x + q.hw; x++) for (let z = q.z - q.hl; z <= q.z + q.hl; z++) {
        if (get(x, 1, z) || q.doors.some((d) => Math.max(Math.abs(d.x - x), Math.abs(d.z - z)) <= 2)) continue;
        const phase = (((x - q.x + 60) >> 1) + ((z - q.z + 60) >> 1) * 2) % 3;
        q.spikes.push({ x, z, phase });
        put(x, 0, z, made.foot);
      }
    } else if (q.trap === 'tiles') tiles(q, roll, put, made, n);
    else if (q.trap === 'plates') {
      q.plates = [];
      for (const dz of [-4, 0, 4]) for (const dx of [-4, 0, 4]) { q.plates.push({ x: q.x + dx, z: q.z + dz }); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) put(q.x + dx + a, 0, q.z + dz + b, MARBLE); }
    }
  }

  // Where they come up in a fight, away from every door.
  const clear = (x, z) => [0, 1].every((k) => !get(x, 1 + k, z)) && get(x, 0, z) !== LAVA && get(x, 0, z) !== WATER;
  const spotsOf = (q, off) => {
    const out = [];
    for (let x = q.x - q.hw + 1; x < q.x + q.hw; x++) for (let z = q.z - q.hl + 1; z < q.z + q.hl; z++) {
      if (q.doors.some((d) => Math.hypot(d.x - x, d.z - z) < off)) continue;
      if ([-1, 0, 1].every((a) => clear(x + a, z) && clear(x, z + a))) out.push({ x: x + 0.5, y: 1, z: z + 0.5 });
    }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  };
  for (const q of rooms) if (q.kind === 'fight') q.spots = spotsOf(q, 5);
  hall.spots = spotsOf(hall, 9);

  return {
    n, look, twist, guardian: guardianOf(n), rooms, hall, chests, ways, cells, made, exit,
    entry: { x: start.x + 0.5, y: 1, z: start.z + start.hl - 0.5 },
    throne: { x: hall.x + 0.5, y: 1, z: hall.z - 5.5 },
    /** Its blocks, one after the other. */
    each(f) { for (const [k, id] of cells) f(k % WIDE, Math.floor(k / (WIDE * LONG)) - 8, Math.floor(k / WIDE) % LONG, id); },
    get: (x, y, z) => get(x, y, z),
  };
}

/** A room over a pit: a ledge at each door, tiles two by two between them. Some are gone, never so many that there is no way. */
function tiles(q, roll, put, made, n) {
  const N = 6, x0 = q.x - q.hw, z0 = q.z - q.hl, to = (v) => Math.min(N - 1, v >> 1);
  const span = (i) => [i * 2, i === N - 1 ? i * 2 + 2 : i * 2 + 1];
  const list = [];
  for (let tz = 0; tz < N; tz++) for (let tx = 0; tx < N; tx++) {
    const [ax, bx] = span(tx), [az, bz] = span(tz);
    list.push({ i: tz * N + tx, x0: x0 + ax, x1: x0 + bx, z0: z0 + az, z1: z0 + bz, gone: false });
  }
  const ledge = (x, z) => q.doors.some((d) => (Math.abs(d.x - x) <= 1 && Math.abs(d.z - z) <= 1) || (d.side === 'n' || d.side === 's' ? Math.abs(d.x - x) <= 1 && Math.abs(d.z - z) <= 2 : Math.abs(d.z - z) <= 1 && Math.abs(d.x - x) <= 2));
  q.ledge = ledge;
  const doors = q.doors.map((d) => to(Math.max(0, Math.min(12, d.z - z0))) * N + to(Math.max(0, Math.min(12, d.x - x0))));
  const whole = () => {
    const seen = new Set([doors[0]]), edge = [doors[0]];
    while (edge.length) { const i = edge.pop(), x = i % N, z = Math.floor(i / N); for (const [a, b] of Object.values(SIDES)) { const x2 = x + a, z2 = z + b, j = z2 * N + x2; if (x2 < 0 || z2 < 0 || x2 >= N || z2 >= N || seen.has(j) || list[j].gone) continue; seen.add(j); edge.push(j); } }
    return doors.every((d) => seen.has(d));
  };
  const most = Math.min(18, 10 + n);
  let out = 0;
  for (const i of [...list.keys()].sort(() => roll() - 0.5)) {
    if (out >= most || doors.includes(i)) continue;
    list[i].gone = true;
    if (whole()) out++; else list[i].gone = false;
  }
  q.tiles = list;
  for (const t of list) for (let x = t.x0; x <= t.x1; x++) for (let z = t.z0; z <= t.z1; z++) {
    put(x, 0, z, ledge(x, z) ? made.edge : t.gone ? AIR : (t.i + Math.floor(t.i / N)) % 2 ? made.floor : MARBLE);
  }
  // A light at the bottom, so you see how far down it goes.
  for (let k = 0; k < 10; k++) put(q.x - q.hw + Math.floor(roll() * (q.hw * 2 + 1)), -PIT, q.z - q.hl + Math.floor(roll() * (q.hl * 2 + 1)), LICHEN);
}

/** The blocks of a tile, [x, y, z]: the ones that go when it falls. */
export function tileCells(q, t) {
  const out = [];
  for (let x = t.x0; x <= t.x1; x++) for (let z = t.z0; z <= t.z1; z++) if (!q.ledge(x, z)) out.push([x, 0, z]);
  return out;
}
export const tileId = (made, t) => ((t.i + Math.floor(t.i / 6)) % 2 ? made.floor : MARBLE);
