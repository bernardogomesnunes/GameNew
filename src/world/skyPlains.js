import { hash01, treeShape, sizedTree } from './ChunkGen.js';
import { BIOMES_BY_ID } from '../config/biomes.js';
import { CHAIN, SKY_LIFT, flowingWater, isWater } from '../config/blocks.js';
import { landmarksFor } from './landmarks.js';
import { landmarksNear } from './wildPlaces.js';
import { rivalSites, RIVAL_AWAY } from './rivals.js';
import { roadAt } from './roads.js';
import { skyAt, skyColumn, towerNear, FLOOR, ISLAND_R, SKY_REACH } from './skyKingdom.js';
import { PAST_AWAY, PAST_EDGE } from './past.js';

/**
 * The Sky Plains (owner, 29 December: "a new biome which is sky plains,
 * which are sky rocks with a plains biome on top with cows"): groups of 3 to
 * 6 rocks hanging in the air, grass and a few trees on top, ragged stone
 * under, with Sky Cows on them (config/mobs.js).
 *
 * The country is cut into squares CELL blocks wide, home in the middle of
 * one, and a square holds one group or none. Which, and where, comes from
 * the seed and home alone, so every chunk that reaches a rock works out the
 * same one. A group lies whole inside its square, so a chunk asks about one
 * square, and most of the time the answer is "nothing here".
 *
 * The ground under a rock is not touched: `heightAt` and `chunk.surface` are
 * still the ground's. What needs the rock's own height asks `floatingAt`.
 *
 * The way up is a sky lift: one on the ground, its chain straight up through
 * the lowest rock, and one on top (Game.chainLift rides it).
 */

export const CELL = 600;
/** Nothing of a group is nearer home than this. */
export const HOME_CLEAR = 260;
/** How far from its middle anything of a group reaches. */
export const GROUP_REACH = 92;
/** The share of squares that try for a group. */
const CHANCE = 0.7;
/** How many places in its square a group tries before the square stays empty. */
const TRIES = 6;
/** The lowest and highest a rock's grass lies. */
export const TOP_LO = 150, TOP_HI = 170;
/** Room kept between the ground and a rock's lowest stone: the tallest ordinary tree fits under it. */
const CLEAR_UNDER = 26;
/** How far a group keeps from each kingdom, and a rock from any other place. */
const FROM_SKY = 260, FROM_STONE = 260, FROM_RIVAL = 200, FROM_PLACE = 10;
/** No tree stands this near the lift's foot. */
const FOOT_CLEAR = 3;
/** Nor this near the middle of a Sky Kingdom anchor tower. */
const TOWER_CLEAR = 12;

const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, LEAVES = 5, WATER = 11, MOSS = 22, DARK_MOSS = 46, COBBLE = 8,
      FIREFLY = 190, GREY_STONE = 238, MARBLE = 17, SKY_MARBLE = 158;

/** The square a point is in, along one axis. */
const cellAt = (v, home) => Math.floor((v - home + CELL / 2) / CELL);

/** The group in the square (x, z) is in, or null. Kept once worked out; the rest of the time a look in a table. */
export function skyGroupAt(gen, x, z) {
  const hx = gen.biomes?.centreX ?? 0, hz = gen.biomes?.centreZ ?? 0;
  let c = gen.skyPlains;
  // A settlement moved while the world is made moves the squares too.
  if (!c || c.hx !== hx || c.hz !== hz) c = gen.skyPlains = { hx, hz, groups: new Map() };
  const i = cellAt(x, hx), j = cellAt(z, hz), key = (i + 100000) * 200003 + j;
  let g = c.groups.get(key);
  if (g === undefined) c.groups.set(key, g = planGroup(gen, i, j, hx, hz));
  return g;
}

/** Every group within `reach` of a point. */
export function skyGroupsNear(gen, x, z, reach) {
  const out = [], r = reach + GROUP_REACH;
  const hx = gen.biomes?.centreX ?? 0, hz = gen.biomes?.centreZ ?? 0;
  for (let i = cellAt(x - r, hx); i <= cellAt(x + r, hx); i++) {
    for (let j = cellAt(z - r, hz); j <= cellAt(z + r, hz); j++) {
      const g = skyGroupAt(gen, hx + i * CELL, hz + j * CELL);
      if (g && Math.hypot(g.x - x, g.z - z) <= reach + g.half) out.push(g);
    }
  }
  return out;
}

// ---- where a group is ----------------------------------------------------------

function planGroup(gen, i, j, hx, hz) {
  if (!i && !j) return null;
  const seed = (gen.seed ?? 0) ^ 0x5b1a;
  const h = (salt) => hash01(i, j, seed ^ Math.imul(salt, 0x3d4d51cb));
  if (h(1) >= CHANCE) return null;
  const midX = hx + i * CELL, midZ = hz + j * CELL, slack = CELL / 2 - GROUP_REACH - 16;
  // The Past and the Future have skies of their own, and the god's cube hangs in this one.
  if (Math.abs(i * CELL) > PAST_AWAY - PAST_EDGE - CELL * 2) return null;
  if (Math.abs(j) <= 1 && Math.abs(i * CELL) > 28000 && Math.abs(i * CELL) < 42000) return null;
  const sky = skyAt(gen);
  for (let t = 0; t < TRIES; t++) {
    const x = Math.round(midX + (h(10 + t) * 2 - 1) * slack), z = Math.round(midZ + (h(30 + t) * 2 - 1) * slack);
    if (Math.hypot(x - sky.x, z - sky.z) < SKY_REACH + GROUP_REACH + FROM_SKY) continue;
    const far = Math.hypot(x - hx, z - hz);
    if (far < HOME_CLEAR + GROUP_REACH) continue;
    if (Math.abs(far - RIVAL_AWAY) < 700
      && rivalSites(gen).some((r) => Math.hypot(r.x - x, r.z - z) < r.half + GROUP_REACH + FROM_RIVAL)) continue;
    const g = placeGroup(gen, x, z, (salt) => h(100 + t * 200 + salt));
    if (g) return g;
  }
  return null;
}

/** A group with its middle at (x, z), or null where the land under it won't do. */
function placeGroup(gen, x, z, h) {
  const n = 2 + Math.floor(h(1) * 4);                 // 2 to 5 round the big one
  const big = rock(x, z, 17 + Math.floor(h(2) * 9), h, 0);
  const rocks = [big];
  const turn = h(3) * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const a = turn + ((k + (h(20 + k) - 0.5) * 0.3) / n) * Math.PI * 2;
    // Never so wide it meets the rock beside it on the ring.
    const gap = 3 + h(30 + k) * 4;
    let r = 9 + Math.floor(h(40 + k) * 11);
    while (r > 9 && r * 1.06 + 3 > Math.sin(Math.PI / n * 0.85) * (big.r + gap + r)) r--;
    const d = big.r + gap + r;
    rocks.push(rock(Math.round(x + Math.cos(a) * d), Math.round(z + Math.sin(a) * d), r, h, k + 1));
  }
  // How high each has to hang to clear the land under it.
  const wanted = TOP_LO + 4 + h(4) * 10;
  for (const [k, r] of rocks.entries()) {
    let ground = 0;
    for (let dx = -r.r; dx <= r.r; dx += 6) for (let dz = -r.r; dz <= r.r; dz += 6) ground = Math.max(ground, gen.heightAt(r.x + dx, r.z + dz));
    const need = ground + CLEAR_UNDER + r.deep + 3;
    if (need > TOP_HI) return null;
    r.top = Math.round(Math.min(TOP_HI, Math.max(need, wanted + (k ? (h(60 + k) - 0.5) * 9 : 0))));
  }
  // Clear of every place on the ground, the Stone Kingdom well clear. Places
  // that turn up while you play are left out: a rock may not move for one.
  for (const l of new Set([...landmarksFor(gen), ...landmarksNear(gen, x, z, 150)])) {
    if (l.emerging) continue;
    const away = l.kind === 'kingdom' ? FROM_STONE : FROM_PLACE;
    if (rocks.some((r) => Math.max(Math.abs(l.x - r.x), Math.abs(l.z - r.z)) < l.half + r.r + away)) return null;
  }
  const lift = liftFor(gen, rocks, h);
  if (!lift) return null;
  const half = Math.max(...rocks.map((r) => Math.hypot(r.x - x, r.z - z) + r.r + 2));
  const g = { kind: 'sky_plains', x, z, half: Math.ceil(half), rocks, lift, falls: [], trees: [] };
  waterfalls(gen, g, h);
  plantTrees(gen, g, h);
  return g;
}

/** A rock: its middle, its radius, how its rim is lobed, and how deep its stone hangs. */
function rock(x, z, r, h, k) {
  return { x, z, r, top: 0, deep: Math.ceil(4 + r * 0.72) + 5, a: h(70 + k) * 6.28, b: h(80 + k) * 6.28 };
}

function rimOf(r, theta) {
  return r.r * (0.89 + 0.08 * Math.sin(3 * theta + r.a) + 0.03 * Math.sin(7 * theta + r.b));
}

/**
 * One column of one rock: its lowest stone (`bottom`), the first open cell
 * over its grass (`top`) and how far out it is (`t`, 0 to 1). Null off its edge.
 */
function columnOf(gen, r, x, z, lift = null) {
  const dx = x - r.x, dz = z - r.z;
  if (Math.abs(dx) > r.r || Math.abs(dz) > r.r) return null;
  const rho = Math.hypot(dx, dz), rim = rimOf(r, Math.atan2(dz, dx));
  if (rho > rim) return null;
  const t = rho / rim, seed = gen.seed ^ 0x5b2b;
  // A low swell in the grass, one block, and level round the lift.
  const nearLift = lift && Math.abs(x - lift.x) <= 2 && Math.abs(z - lift.z) <= 2;
  const rise = !nearLift && t < 0.82 && gen.detail(x * 0.055, z * 0.055) > 0.25 ? 1 : 0;
  // Ragged below: deep in the middle, broken by steps, the odd spike.
  const rough = gen.detail(x * 0.13 + 40, z * 0.13 - 40);
  let depth = 3 + r.r * 0.72 * Math.pow(1 - t * t, 0.9) * (0.82 + 0.18 * rough) + hash01(x, z, seed) * 1.6;
  if (t < 0.75 && hash01(z, x, seed ^ 0x11) < 0.05) depth += 2 + hash01(x + 7, z, seed ^ 0x12) * 3;
  return { rock: r, bottom: r.top - 1 - Math.round(Math.min(depth, r.deep)), top: r.top + rise, t };
}

/** Where the lift stands: dry, level ground under the lowest rock it can, well in from the rim. */
function liftFor(gen, rocks, h) {
  const order = [...rocks].sort((p, q) => p.top - q.top);
  const turn = h(5) * Math.PI * 2;
  for (const r of order) {
    for (let k = 0; k < 16; k++) {
      const a = turn + (k / 16) * Math.PI * 2, d = r.r * (k % 2 ? 0.62 : 0.5);
      const x = Math.round(r.x + Math.cos(a) * d), z = Math.round(r.z + Math.sin(a) * d);
      const y = gen.heightAt(x, z);
      let fits = true;
      for (let dx = -2; dx <= 2 && fits; dx++) for (let dz = -2; dz <= 2 && fits; dz++) {
        fits = Math.abs(gen.heightAt(x + dx, z + dz) - y) <= 1 && !gen.waterLevelAt(x + dx, z + dz) && !roadAt(gen, x + dx, z + dz);
      }
      if (fits) return { x, z, y, top: r.top, rock: r };
    }
  }
  return null;
}

/** One or two thin falls: a spring on a rock, its stream to the rim, and the drop to a pool on the ground. */
function waterfalls(gen, g, h) {
  const wide = g.rocks.filter((r) => r.r >= 13);
  for (const [k, r] of wide.slice(0, 2).entries()) {
    if (k && h(90) < 0.6) continue;
    for (let s = 0; s < 10; s++) {
      const a = (h(91 + k) + s / 10) * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
      const cells = [];
      let drop = null, last = '';
      for (let d = rimOf(r, a) - 5; d < r.r + 6; d += 0.4) {
        const x = Math.round(r.x + ux * d), z = Math.round(r.z + uz * d);
        if (last === `${x},${z}`) continue;
        last = `${x},${z}`;
        // Never corner to corner: water runs side to side.
        const prev = cells.at(-1);
        if (prev && prev[0] !== x && prev[1] !== z && columnOf(gen, r, x, prev[1])) cells.push([x, prev[1]]);
        if (columnOf(gen, r, x, z)) { cells.push([x, z]); continue; }
        drop = { x, z };
        break;
      }
      if (!drop || cells.length < 2) continue;
      // The stream ends beside the drop, not corner to corner.
      const [lx, lz] = cells.at(-1);
      if (Math.abs(lx - drop.x) + Math.abs(lz - drop.z) !== 1) continue;
      if (Math.abs(drop.x - g.lift.x) < 8 && Math.abs(drop.z - g.lift.z) < 8) continue;
      if (cells.some(([x, z]) => Math.abs(x - g.lift.x) < 5 && Math.abs(z - g.lift.z) < 5)) continue;
      if (g.rocks.some((o) => o !== r && columnOf(gen, o, drop.x, drop.z))) continue;
      if (roadAt(gen, drop.x, drop.z)) continue;
      const wet = gen.waterLevelAt(drop.x, drop.z);
      g.falls.push({ rock: r, cells, drop, y: r.top - 1, foot: Math.max(wet, gen.heightAt(drop.x, drop.z)), pool: !wet });
      break;
    }
  }
}

/** A few trees, as the plains grow them. */
function plantTrees(gen, g, h) {
  const style = BIOMES_BY_ID.get('skyPlains').trees;
  let salt = 200;
  for (const r of g.rocks) {
    const want = r.r < 12 ? 1 : 1 + Math.floor(h(salt++) * (r.r / 7));
    for (let k = 0; k < want; k++) {
      const a = h(salt++) * Math.PI * 2, d = Math.sqrt(h(salt++)) * r.r * 0.62;
      const x = Math.round(r.x + Math.cos(a) * d), z = Math.round(r.z + Math.sin(a) * d);
      const col = columnOf(gen, r, x, z, g.lift);
      if (!col || Math.max(Math.abs(x - g.lift.x), Math.abs(z - g.lift.z)) < 5) continue;
      if (g.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) continue;
      if (g.falls.some((f) => f.cells.some(([cx, cz]) => Math.abs(cx - x) <= 2 && Math.abs(cz - z) <= 2))) continue;
      const [lo, hi] = style.trunk, base = lo + Math.floor(h(salt++) * (hi - lo + 1));
      g.trees.push({ x, z, tree: sizedTree(style, col.top, base, h(salt++) < 0.75 ? 'normal' : 'tall') });
    }
  }
}

// ---- asking about one column ----------------------------------------------------

/** The rock over (x, z), as { rock, bottom, top, t }, or null. */
export function skyRockAt(gen, x, z) {
  const g = skyGroupAt(gen, x, z);
  if (!g || Math.abs(x - g.x) > g.half || Math.abs(z - g.z) > g.half) return null;
  for (const r of g.rocks) {
    const col = columnOf(gen, r, x, z, g.lift);
    if (col) return col;
  }
  return null;
}

/**
 * The floating land over (x, z), a rock's or the Sky Kingdom's island's, as
 * { bottom, top }: its lowest stone, and the first open cell over its ground. Null under open sky.
 */
export function floatingAt(gen, x, z) {
  if (!gen?.biomes) return null;
  const rockCol = skyRockAt(gen, x, z);
  if (rockCol || !gen.sky) return rockCol;
  const at = skyAt(gen);
  if (Math.abs(x - at.x) > ISLAND_R || Math.abs(z - at.z) > ISLAND_R) return null;
  const col = skyColumn(gen.seed ?? 0, at.x, at.z, x, z);
  return col && { bottom: col.bottom, top: FLOOR };
}

/**
 * The ground at (x, z) for someone at height `y`: a rock's own top while they
 * are up on it, else the land's (World.surfaceHeight, which never counts a rock).
 */
export function groundHeightAt(world, x, z, y) {
  const land = world.endless ? floatingAt(world.gen, x, z) : null;
  return land && y >= land.bottom ? land.top : world.surfaceHeight(x, z);
}

/** Whether any floating land can be over a square `size` wide from (ox, oz): the cheap question, before asking column by column. */
export function floatingOver(gen, ox, oz, size) {
  if (!gen?.biomes) return false;
  const x = ox + size / 2, z = oz + size / 2, g = skyGroupAt(gen, x, z);
  if (g && Math.abs(x - g.x) <= g.half + size && Math.abs(z - g.z) <= g.half + size
    && g.rocks.some((r) => Math.abs(x - r.x) <= r.r + size / 2 && Math.abs(z - r.z) <= r.r + size / 2)) return true;
  if (!gen.sky) return false;
  const at = skyAt(gen);
  return Math.abs(x - at.x) <= ISLAND_R + size && Math.abs(z - at.z) <= ISLAND_R + size;
}

/** Whether a tree may not stand here: at the foot of the lift, or (`giant`) a giant that would grow into a rock. */
export function skyKeepsClear(gen, x, z, giant = false) {
  // A tree grew through an anchor tower and shut its stair and its lift for good: nothing breaks out there.
  if (gen.sky && towerNear(gen, x, z, giant ? TOWER_CLEAR + 6 : TOWER_CLEAR)) return true;
  const g = skyGroupAt(gen, x, z);
  if (!g || Math.abs(x - g.x) > g.half + 14 || Math.abs(z - g.z) > g.half + 14) return false;
  if (giant) return g.rocks.some((r) => Math.hypot(x - r.x, z - r.z) < r.r + 14);
  if (Math.abs(x - g.lift.x) <= FOOT_CLEAR && Math.abs(z - g.lift.z) <= FOOT_CLEAR) return true;
  return g.falls.some((f) => Math.abs(x - f.drop.x) <= 1 && Math.abs(z - f.drop.z) <= 1);
}

/**
 * The grass a Sky Cow can live on within `reach` of a point: { key, x, z, r,
 * most }. Every rock is one, and so is the part of the Sky Kingdom's island round you.
 */
export function pasturesNear(gen, x, z, reach) {
  if (!gen?.biomes) return [];
  const out = [];
  for (const g of skyGroupsNear(gen, x, z, reach)) {
    g.rocks.forEach((r, k) => {
      if (Math.hypot(r.x - x, r.z - z) <= reach + r.r) out.push({ key: `${g.x},${g.z}:${k}`, x: r.x, z: r.z, r: r.r * 0.8, most: r.r < 20 ? 2 : 3 });
    });
  }
  if (gen.sky) {
    const at = skyAt(gen);
    if (Math.hypot(at.x - x, at.z - z) <= ISLAND_R + reach) out.push({ key: 'sky_kingdom', x, z, r: reach, most: 6 });
  }
  return out;
}

// ---- laying it into a chunk -----------------------------------------------------

/** Lays what of a group is over this chunk, after everything on the ground. */
export function stampSkyPlains(gen, chunk, size) {
  const ox = chunk.cx * size, oz = chunk.cz * size;
  const g = skyGroupAt(gen, ox + size / 2, oz + size / 2);
  if (!g || Math.abs(ox + size / 2 - g.x) > g.half + size || Math.abs(oz + size / 2 - g.z) > g.half + size) return;
  const seed = gen.seed ^ 0x5b3c, scatter = BIOMES_BY_ID.get('skyPlains').scatter;
  const rocks = g.rocks.filter((r) => r.x + r.r >= ox - 1 && r.x - r.r <= ox + size && r.z + r.r >= oz - 1 && r.z - r.r <= oz + size);
  if (rocks.length) {
    for (let lx = 0; lx < size; lx++) for (let lz = 0; lz < size; lz++) {
      const x = ox + lx, z = oz + lz;
      let col = null;
      for (const r of rocks) if ((col = columnOf(gen, r, x, z, g.lift))) break;
      if (!col) continue;
      const lip = col.t > 0.84;
      for (let y = col.bottom; y < col.top; y++) {
        const under = col.top - 1 - y, roll = hash01(x * 7 + y, z, seed);
        const id = under === 0 ? GRASS : under <= 2 ? DIRT
          : lip && roll < 0.3 ? MOSS
            : roll < 0.05 ? DARK_MOSS : roll > 0.93 ? COBBLE
              : gen.detail((x + y) * 0.09, (z - y) * 0.09) > 0.35 ? GREY_STONE : STONE;
        chunk.set(lx, y, lz, id);
      }
      // Strands of green hanging off the lip.
      if (col.t > 0.9 && hash01(x, z, seed ^ 0x21) < 0.16) {
        const n = 1 + Math.floor(hash01(z, x, seed ^ 0x22) * 3);
        for (let k = 1; k <= n; k++) chunk.set(lx, col.bottom - k, lz, LEAVES);
      }
      const flat = Math.abs(x - g.lift.x) <= 3 && Math.abs(z - g.lift.z) <= 3;
      if (flat || g.falls.some((f) => f.cells.some(([cx, cz]) => cx === x && cz === z))) continue;
      scatter.some((s, k) => hash01(x, z, seed ^ (0x31 + k)) < s.chance && (chunk.set(lx, col.top, lz, s.block), true));
    }
  }
  const put = (x, y, z, id, airOnly = false) => {
    const lx = x - ox, lz = z - oz;
    if (lx < 0 || lz < 0 || lx >= size || lz >= size || y < 0 || y >= chunk.height) return;
    if (airOnly && chunk.get(lx, y, lz) !== AIR) return;
    chunk.set(lx, y, lz, id);
  };
  for (const { x, z, tree } of g.trees) {
    if (x < ox - 8 || x > ox + size + 8 || z < oz - 8 || z > oz + size + 8) continue;
    treeShape(put, x, z, tree, gen.seed);
  }
  for (const f of g.falls) layFall(gen, f, put);
  layLift(g.lift, put, chunk, ox, oz, size);
}

function layFall(gen, f, put) {
  for (const [x, z] of f.cells) {
    put(x, f.y, z, WATER);
    // A swell in the grass would lie over the stream.
    put(x, f.y + 1, z, AIR);
  }
  // Water with water over it falls: the same block the game's own running water makes.
  for (let y = f.y; y >= f.foot; y--) put(f.drop.x, y, f.drop.z, flowingWater(7));
  if (!f.pool) return;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const x = f.drop.x + dx, z = f.drop.z + dz;
    // Only where the ground is level with it, so no water stands in a wall.
    let level = true;
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (gen.heightAt(x + i, z + j) < f.foot) level = false;
    if (gen.heightAt(x, z) !== f.foot || !level) continue;
    put(x, f.foot - 1, z, WATER);
    if (dx || dz) put(x, f.foot, z, AIR);
  }
}

/** The lift: a marble footing on the ground and on the rock, a firefly lamp at each, and the chain between. */
function layLift(l, put, chunk, ox, oz, size) {
  if (l.x + 3 < ox || l.x - 3 >= ox + size || l.z + 3 < oz || l.z - 3 >= oz + size) return;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    const x = l.x + dx, z = l.z + dz, corner = Math.abs(dx) === 1 && Math.abs(dz) === 1;
    const lx = x - ox, lz = z - oz;
    // Nothing growing over the way in, a crown that leans over it included.
    if (lx >= 0 && lz >= 0 && lx < size && lz < size) {
      for (let y = l.y; y < l.rock.top - l.rock.deep - 6; y++) if (!isWater(chunk.get(lx, y, lz)) && y >= (chunk.surface[lz * size + lx] || 0)) chunk.set(lx, y, lz, AIR);
    }
    if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue;
    for (const y of [l.y, l.top]) {
      put(x, y - 1, z, corner ? MARBLE : SKY_MARBLE);
      put(x, y - 2, z, STONE);
      put(x, y, z, AIR);
    }
  }
  for (const y of [l.y, l.top]) put(l.x + 1, y, l.z + 1, FIREFLY);
  for (let y = l.y + 1; y < l.top; y++) put(l.x, y, l.z, CHAIN);
  put(l.x, l.y, l.z, SKY_LIFT);
  put(l.x, l.top, l.z, SKY_LIFT);
}
