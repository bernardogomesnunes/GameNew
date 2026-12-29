import { hash01 } from './ChunkGen.js';
import { galleryAt, insideBy } from './theDeep.js';
import { overTown, townSite } from './townSite.js';
import { turned, TABLET } from '../config/blocks.js';

/**
 * Abandoned mines in the walls of the great caves (UNDER-5). Asked for
 * directly: "big galleries full of ores, and structures such as abandoned
 * mines".
 *
 * A jetty on posts stands against a gallery's wall, a timbered drift goes 34
 * blocks into the rock behind it, and three side drifts leave it, each ending
 * at a face of ore nobody had time to take. At the end is the miners' room,
 * with a chest. The gallery under the start always has one, about 45 blocks
 * from the middle, and that chest holds the goblins' lost ledger (UNDER-6).
 */
export const MINES_DEPTHS = 3;
const ONE_IN = 0.45;
const LONG = 34, TALL = 3, JETTY = 6;
/** The side drifts: how far along, which side, how long. */
const SIDES = [[9, -1, 9], [17, 1, 12], [25, -1, 7]];
const AIR = 0, PLANKS = 7, DARK_PLANKS = 288, POST = 43, DARK_FENCE = 289, RAIL = 378, LANTERN = 26, CHEST = 148, STONE_STAIRS = 30, GRAVEL = 23, COBBLE = 8,
  TABLE = 416, CHAIR = 417, WATER = 11, LAVA = 45;
const COAL = 379, IRON = 38, COPPER = 39, GOLD = 40, AMETHYST = 254;
const FACES = [COAL, IRON, COPPER, IRON, GOLD, AMETHYST];
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The mine of one square of the grid of galleries, or null: where its mouth is, the way in, and its floor. */
export function mineOf(gen, gx, gz) {
  if (!((gen?.depths ?? 0) >= MINES_DEPTHS)) return null;
  const g = galleryAt(gen, gx, gz);
  if (!g) return null;
  if (g.mine !== undefined) return g.mine;
  return g.mine = findMine(gen, g);
}

function findMine(gen, g) {
  const roll = (salt) => hash01(g.gx * 7 + 3, g.gz * 5 + 1, gen.seed ^ salt);
  if (!g.home && roll(0x91d) > ONE_IN) return null;
  // Between two of the tunnels, which leave to the four sides.
  const corner = Math.floor(roll(0x92e) * 4), town = townSite(gen, g.gx, g.gz);
  for (let i = 0; i < 4; i++) {
    const turn = Math.PI / 4 + ((corner + i) & 3) * Math.PI / 2, ux = Math.cos(turn), uz = Math.sin(turn);
    let r = 14;
    while (r < g.a * 1.35 && insideBy(gen, g, g.x + ux * (r + 1), g.z + uz * (r + 1)) > 2) r++;
    if (g.home && r < 36) continue;
    const dir = roll(0x93f) < 0.5 ? (ux > 0 ? 1 : 3) : (uz > 0 ? 2 : 0);
    const x = Math.round(g.x + ux * r), z = Math.round(g.z + uz * r), [fx, fz] = STEP[dir], wide = 14;
    // The goblins' town has the first pick of the walls.
    if (overTown(town, x - fx * JETTY - fz * wide, z - fz * JETTY - fx * wide, x + fx * (LONG + 9) + fz * wide, z + fz * (LONG + 9) + fx * wide)) continue;
    return { x, z, y: g.floor + 1, dir, home: g.home, gx: g.gx, gz: g.gz };
  }
  return null;
}

/** The mines whose blocks can reach a chunk. */
function minesNear(gen, cx, cz) {
  const { centreX, centreZ } = gen.biomes, out = [], gx = Math.round((cx * 16 + 8 - centreX) / 128), gz = Math.round((cz * 16 + 8 - centreZ) / 128);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const m = mineOf(gen, gx + i, gz + j);
    if (m && Math.abs(m.x - cx * 16 - 8) < LONG + 24 && Math.abs(m.z - cz * 16 - 8) < LONG + 24) out.push(m);
  }
  return out;
}

/** [along, side] of a mine as world x, z. */
const place = (m, along, side) => {
  const [fx, fz] = STEP[m.dir], [sx, sz] = STEP[(m.dir + 1) & 3];
  return [m.x + fx * along + sx * side, m.z + fz * along + sz * side];
};

/** The chest at the end of a mine, and the one half way down its long side drift. */
const chestsOf = (m) => [{ at: place(m, LONG + 5, 2), kind: m.home ? 'deep_mine_ledger' : 'deep_mine' }, { at: place(m, SIDES[1][0] + 1, SIDES[1][1] * (SIDES[1][2] - 2)), kind: 'deep_mine' }];

/** Where the miners pinned their last word, in the mine that holds the ledger (world/tablets.js). */
export const mineTablet = (m) => { const [x, z] = place(m, LONG + 6, -1); return { x, y: m.y, z }; };

/** The kind of loot in a mine's chest at (x, y, z), or null when it is not one. */
export function mineChest(gen, x, y, z) {
  if (!((gen?.depths ?? 0) >= MINES_DEPTHS)) return null;
  for (const m of minesNear(gen, x >> 4, z >> 4)) {
    if (m.y !== y) continue;
    for (const c of chestsOf(m)) if (c.at[0] === x && c.at[1] === z) return c.kind;
  }
  return null;
}

/** The boxes of blocks the mines near `box` are built in: the jetty, main drift and last room as one, then each side drift. */
export function mineBoxesNear(gen, box) {
  const out = [];
  for (const m of minesNear(gen, (box.minX + box.maxX) >> 5, (box.minZ + box.maxZ) >> 5)) {
    const between = (a0, s0, a1, s1) => {
      const [ax, az] = place(m, a0, s0), [bx, bz] = place(m, a1, s1);
      return { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz), minY: m.y - 2, maxY: m.y + TALL + 2 };
    };
    out.push(between(-JETTY, -4, LONG + 8, 4));
    for (const [from, way, long] of SIDES) out.push(between(from - 2, 0, from + 2, way * (long + 2)));
  }
  return out;
}

/** Standing in a mine's main drift or its last room? (the story moment, config/moments.js) */
export function inMine(gen, x, y, z) {
  for (const m of minesNear(gen, Math.floor(x) >> 4, Math.floor(z) >> 4)) {
    if (y < m.y - 1 || y > m.y + 4) continue;
    const [fx, fz] = STEP[m.dir], dx = x - m.x - 0.5, dz = z - m.z - 0.5, along = dx * fx + dz * fz;
    if (along > 2 && along < LONG + 8 && Math.abs(dx * fz - dz * fx) < 4) return true;
  }
  return false;
}

/** Every block of a mine: calls put(x, y, z, id, how) — how 'floor' only fills a hole, 'prop' stands down to the ground. */
function build(gen, m, put) {
  const roll = (a, b, salt) => hash01(m.x + a * 13, m.z + b * 29, gen.seed ^ salt);
  const at = (along, up, side, id, how) => { const [x, z] = place(m, along, side); put(x, m.y + up, z, id, how); };
  const facing = (f) => (m.dir + f) & 3; // 0 is into the rock, 2 back out
  /** One slice of a drift running along `along` (or, for a side drift, along `side`). */
  const slice = (cell, i, long) => {
    const prop = i % 4 === 1;
    for (let s = -1; s <= 1; s++) {
      cell(i, -1, s, prop ? DARK_PLANKS : PLANKS, 'floor');
      for (let h = 0; h < TALL; h++) cell(i, h, s, AIR);
    }
    if (prop && i < long) {
      for (let h = 0; h < TALL - 1; h++) for (const s of [-1, 1]) cell(i, h, s, roll(i, s, 0xa1) < 0.1 && h ? AIR : DARK_FENCE);
      for (const s of [-1, 0, 1]) cell(i, TALL - 1, s, roll(i, s, 0xa2) < 0.12 ? AIR : POST);
    }
  };
  // The jetty: planks on posts, with steps down into the lake at its end.
  for (let a = -JETTY; a <= 1; a++) for (let s = -2; s <= 2; s++) {
    for (let h = 0; h < 5; h++) at(a, h, s, AIR);
    if (a > -JETTY && roll(a, s, 0xa3) < 0.08) continue;
    at(a, -1, s, a === -JETTY && Math.abs(s) < 2 ? turned(STONE_STAIRS, facing(0)) : DARK_PLANKS);
    if ((a === -JETTY || a === -1) && Math.abs(s) === 2) { at(a, -2, s, POST, 'prop'); at(a, 0, s, DARK_FENCE); }
  }
  at(-1, 1, 2, LANTERN); at(-1, 1, -2, DARK_FENCE);
  for (let a = 0; a <= LONG; a++) slice((i, h, s, id, how) => at(i, h, s, id, how), a, LONG);
  for (const [from, way, long] of SIDES) {
    for (let i = 2; i <= long; i++) slice((n, h, s, id, how) => at(from + s, h, way * n, id, how), i, long);
    // The face it was driven for: ore, three by three and a little round it.
    const ore = FACES[Math.floor(roll(from, way, 0xa4) * FACES.length)];
    for (let s = -2; s <= 2; s++) for (let h = -1; h <= TALL; h++) for (let deep = 1; deep <= 2; deep++) {
      const edge = Math.abs(s) === 2 || h === -1 || h === TALL || deep === 2;
      if (roll(from * 5 + s + deep * 9, h, 0xa5) < (edge ? 0.35 : 0.8)) at(from + s, h, way * (long + deep), ore, 'rock');
    }
  }
  // The rail, with a gap where someone took it up.
  for (let a = -3; a < LONG; a++) if (a % 11 !== 6) at(a, 0, 0, RAIL);
  // A fall of rock half across the way, and lanterns that still burn.
  for (const [s, h] of [[1, 0], [1, 1], [0, 0]]) at(20, h, s, h ? GRAVEL : COBBLE);
  at(21, 0, 1, GRAVEL);
  for (const a of [5, 29]) at(a, TALL - 2, a === 5 ? 1 : -1, LANTERN);
  at(SIDES[1][0], TALL - 1, SIDES[1][1] * 6, LANTERN);
  // The miners' room.
  for (let a = LONG + 1; a <= LONG + 7; a++) for (let s = -3; s <= 3; s++) {
    at(a, -1, s, DARK_PLANKS, 'floor');
    for (let h = 0; h < 4; h++) at(a, h, s, AIR);
    if ((a === LONG + 1 || a === LONG + 7) && Math.abs(s) === 3) for (let h = 0; h < 4; h++) at(a, h, s, POST);
  }
  at(LONG + 3, 0, -2, TABLE); at(LONG + 4, 0, -2, TABLE); at(LONG + 3, 1, -2, LANTERN);
  at(LONG + 3, 0, -1, turned(CHAIR, facing(3))); at(LONG + 5, 0, -2, turned(CHAIR, facing(2)));
  if (m.home && gen.depths >= 5) { const t = mineTablet(m); put(t.x, t.y, t.z, turned(TABLET, facing(2))); }
  const [end, half] = chestsOf(m);
  put(end.at[0], m.y, end.at[1], CHEST + facing(2));
  put(half.at[0], m.y, half.at[1], CHEST + facing(SIDES[1][1] > 0 ? 3 : 1));
}

/** Writes the parts of the mines that fall in this chunk. */
export function stampMines(gen, chunk) {
  if (!((gen.depths ?? 0) >= MINES_DEPTHS)) return;
  const ox = chunk.cx * 16, oz = chunk.cz * 16;
  const open = (id) => id === AIR || id === WATER || id === LAVA;
  for (const m of minesNear(gen, chunk.cx, chunk.cz)) build(gen, m, (x, y, z, id, how) => {
    const lx = x - ox, lz = z - oz;
    if (lx < 0 || lz < 0 || lx > 15 || lz > 15 || y < 4) return;
    const was = chunk.get(lx, y, lz);
    if (how === 'floor' && !open(was)) return;
    if (how === 'rock' && open(was)) return;
    if (how === 'prop') { for (let h = y; h > 3 && open(chunk.get(lx, h, lz)); h--) chunk.set(lx, h, lz, id); return; }
    // Lava and water stay out of the workings.
    chunk.set(lx, y, lz, id);
  });
}
