import { hash01 } from './ChunkGen.js';
import { galleryAt, insideBy, tunnelPoints } from './theDeep.js';
import { townSite, overTown, EVERY } from './townSite.js';
import { mineOf } from './deepMines.js';
import { turned, STRONGBOX, TABLET, VAULT_PLATE, VAULT_DOOR, VAULT_DOOR_OPEN, VAULT_RIM } from '../config/blocks.js';

/**
 * The goblins' vaults (UNDER-7). Asked for directly: "This guys have keys for
 * other structure that is the vault. vaults are super OP loot structures, that
 * have all the armor, weapons, and mining gear needed."
 *
 * A round tunnel leaves the wall of a gallery and opens into a chamber of bare
 * rock with a steel wall at its end. In the wall is a round brass door seven
 * blocks across. Nothing breaks the steel or the brass. A goblin key opens it,
 * and the door rolls away along its groove. Behind it is a round room: three
 * chests, and the first Mining Drill on a dais in the middle.
 *
 * Each goblin town has one, in the wall of a gallery beside its own. The first
 * town's lies past Age 9's border, 160 blocks out, which is the last that stops
 * you: "I think vaults are post borders open". At Age 10 you can walk to it.
 *
 * Places are [a, h, s] as in goblinTown.js: a blocks into the rock from the
 * steel wall, h up from the floor, s to the right as you walk in.
 */
export const VAULT_DEPTHS = 5;
/** From here on the first vault is past the last closed border. A world from before has it at 129 to 150. */
export const PAST_BORDER_DEPTHS = 7;
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** The chamber before the door, the room behind it, and how high they are. */
export const HALL = 13, WIDE = 13, ROOM = 12, ROUND = 9, HIGH = 10, DEEP = 23;
/** The door: how high its middle is, half its width, and how far it rolls. */
export const DOOR_AT = 2, DOOR_R = 3.5, ROLL = 8;
/** The first vault in a world from before: its room, counted from the middle of the settlement, and how far when there is no place there. */
const NEAR = 129, FAR = 150, LAST = 182;
/** The first vault now: all of its steel is this far out, so nobody reaches the door from inside Age 9's 160, and none of it further than OUTER. */
const OUT = 168, OUTER = 232;
/** From a gallery's wall to the steel: the shortest that has room is taken. */
const LENGTHS = [22, 27, 31, 38, 46], LONGER = [20, 24, 29, 34, 41, 50];

const AIR = 0, STONE = 3, GREY_STONE = 238, LICHEN = 668, COBBLE = 8, STONE_BRICK = 329, GOLD_TRIM = 159, GOLD_BLOCK = 13, IRON_BLOCK = 532, DARK_FENCE = 289, LANTERN = 26, CHANDELIER = 85, CHAIN = 229, DARK_BRICK = 157;

/** The vault of the town in one square of the grid of galleries, or null: { x, y, z, dir, long }, the middle of its door. */
export function vaultOf(gen, gx, gz) {
  if (!((gen?.depths ?? 0) >= VAULT_DEPTHS) || gx % EVERY || gz % EVERY) return null;
  const g = galleryAt(gen, gx, gz);
  if (!g || !townSite(gen, gx, gz)) return null;
  if (g.vault !== undefined) return g.vault;
  // Where the first look finds no room, a closer one: every block along the wall, and longer tunnels.
  // Far from home any cavern beside the town will do, so they are looked at one by one.
  if (!g.home) {
    for (let k = 0; k < 8 && !g.vault; k++) g.vault = findVault(gen, g, 3, LENGTHS, FAR, BESIDE[(k + Math.floor(hash01(gx, gz, gen.seed ^ 0x3b7) * 4)) % 4 + (k & 4)]);
    return g.vault ??= null;
  }
  if (gen.depths >= PAST_BORDER_DEPTHS) return g.vault = findVault(gen, g, 3, LENGTHS, OUTER) ?? findVault(gen, g, 1, LONGER, OUTER);
  return g.vault = findVault(gen, g, 3, LENGTHS) ?? findVault(gen, g, 1, LONGER) ?? findVault(gen, g, 1, LONGER, LAST);
}

const BESIDE = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

function findVault(gen, home, step, lengths, last = FAR, only = null) {
  const { centreX, centreZ } = gen.biomes, town = townSite(gen, home.gx, home.gz), past = last === OUTER;
  // Every place first, then the rock round the cheapest: the first that is whole is the one.
  const places = [];
  const wide = last === LAST ? 2 : 1;
  for (let i = -wide; i <= wide; i++) for (let j = -wide; j <= wide; j++) {
    const g = (i || j) && (!only || (i === only[0] && j === only[1])) && galleryAt(gen, home.gx + i, home.gz + j);
    if (!g) continue;
    const points = tunnelPoints(gen, g.gx, g.gz), others = [];
    for (let k = -1; k <= 1; k++) for (let l = -1; l <= 1; l++) { const o = (k || l) && galleryAt(gen, g.gx + k, g.gz + l); if (o) others.push(o); }
    for (let dir = 0; dir < 4; dir++) for (let side = -48; side <= 48; side += step) {
      const [fx, fz] = STEP[dir], [sx, sz] = STEP[(dir + 1) & 3];
      const at = (a, s = 0) => [g.x + fx * a + sx * (side + s), g.z + fz * a + sz * (side + s)];
      let edge = -1;
      for (let a = 0; a < 80; a += 2) if (insideBy(gen, g, ...at(a)) > 4) edge = a; else if (edge >= 0) break;
      if (edge < 6) continue;
      for (const long of lengths) {
        const face = edge + long, [x, z] = at(face), [rx, rz] = at(face + ROOM), off = Math.max(Math.abs(rx - centreX), Math.abs(rz - centreZ));
        const [dx, dz] = at(face + DEEP), end = Math.max(Math.abs(dx - centreX), Math.abs(dz - centreZ));
        const near = past ? steelFrom(at, face, centreX, centreZ) : 0;
        if (past ? near < OUT || end > last || off > last : home.home && (off < NEAR || off > last || end > last + 8)) continue;
        const cost = long + hash01(g.gx * 9 + dir, side, gen.seed ^ 0x7e3) * 6 + (past ? (near - OUT) * 0.4 : home.home ? Math.abs(off - 136) * 0.4 : 0);
        places.push({ cost, x, z, dir, long, face, at, g, others, points });
      }
    }
  }
  const p = places.sort((a, b) => a.cost - b.cost).find((q) => clear(gen, q.g, q.others, q.points, q.at, q.face, town));
  return p ? { x: p.x, z: p.z, y: p.g.floor + 1, dir: p.dir, long: p.long, cost: p.cost, wet: p.g.wet, home: home.home, gx: home.gx, gz: home.gz, by: [p.g.gx, p.g.gz] } : null;
}

/** How far the nearest of the steel and the door is from the middle of the settlement, as the border counts it. */
function steelFrom(at, face, centreX, centreZ) {
  const [ax, az] = at(face - 1, -WIDE), [bx, bz] = at(face + DEEP, WIDE);
  const gap = (a, b, c) => Math.max(0, Math.min(a, b) - c, c - Math.max(a, b));
  return Math.max(gap(ax, bx, centreX), gap(az, bz, centreZ));
}

/** Whether the rock round the chamber and the room is whole, and nobody else's. */
function clear(gen, g, others, points, at, face, town) {
  const [ax, az] = at(face - HALL - 1, -WIDE - 3), [bx, bz] = at(face + DEEP + 2, WIDE + 3);
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
  if (overTown(town, x0, z0, x1, z1)) return false;
  // A tunnel may cross the chamber: that is one more way in. It keeps off the steel, the wall and the round room.
  const [rx, rz] = at(face + ROOM), [wx, wz] = at(face), [ex, ez] = at(face, 1), sx = ex - wx, sz = ez - wz;
  for (const p of points) {
    if (Math.hypot(p.x - rx, p.z - rz) < p.r + 13) return false;
    const dx = p.x - wx, dz = p.z - wz;
    if (Math.abs(dx * sx + dz * sz) < p.r + WIDE + 1 && Math.abs(dx * sz - dz * sx) < p.r + 3) return false;
  }
  // A mine in the same wall goes 40 blocks in, and 14 to each side.
  for (const o of [g, ...others]) {
    const m = mineOf(gen, o.gx, o.gz);
    if (m && m.x > x0 - 44 && m.x < x1 + 44 && m.z > z0 - 44 && m.z < z1 + 44 && mineHits(m, x0, z0, x1, z1)) return false;
  }
  const under = [];
  for (let a = face - 5; a <= face + DEEP + 2; a += 6) for (let s = -WIDE - 3; s <= WIDE + 3; s += 8) {
    const [x, z] = at(a, s);
    // The corners behind the round room are nobody's.
    if (a > face + 3 && Math.hypot(a - face - ROOM, s) > 14) continue;
    if (insideBy(gen, g, x, z) > -1) return false;
    for (const o of others) if (insideBy(gen, o, x, z) > -3) return false;
    under.push(x, z);
  }
  // The land overhead last: a height costs more than all of the rest.
  for (let i = 0; i < under.length; i += 2) if (g.floor + HIGH + 14 >= gen.heightAt(under[i], under[i + 1])) return false;
  return true;
}

function mineHits(m, x0, z0, x1, z1) {
  const [fx, fz] = STEP[m.dir], wide = 15, long = 46;
  const ax = m.x - fx * 7 - Math.abs(fz) * wide, bx = m.x + fx * long + Math.abs(fz) * wide, az = m.z - fz * 7 - Math.abs(fx) * wide, bz = m.z + fz * long + Math.abs(fx) * wide;
  return Math.max(ax, bx) >= x0 && Math.min(ax, bx) <= x1 && Math.max(az, bz) >= z0 && Math.min(az, bz) <= z1;
}

/** The vault whose blocks can reach (x, z), or null. */
export function vaultNear(gen, x, z, more = 0) {
  if (!((gen?.depths ?? 0) >= VAULT_DEPTHS)) return null;
  const { centreX, centreZ } = gen.biomes, w = 128 * EVERY;
  const v = vaultOf(gen, Math.round((x - centreX) / w) * EVERY, Math.round((z - centreZ) / w) * EVERY);
  return v && Math.abs(v.x - x) < 60 + more && Math.abs(v.z - z) < 60 + more ? v : null;
}

/** World x, z to a vault's [a, s], and back. */
export function inVault(v, x, z) {
  const [fx, fz] = STEP[v.dir], [sx, sz] = STEP[(v.dir + 1) & 3], dx = x - v.x, dz = z - v.z;
  return [dx * fx + dz * fz, dx * sx + dz * sz];
}
export function fromVault(v, a, s) {
  const [fx, fz] = STEP[v.dir], [sx, sz] = STEP[(v.dir + 1) & 3];
  return [v.x + fx * a + sx * s, v.z + fz * a + sz * s];
}

/** Whether (x, y, z) is in the chamber or the room; `room` for the room alone. */
export function insideVault(v, x, y, z, { room = false } = {}) {
  if (!v) return false;
  const [a, s] = inVault(v, x, z), h = y - v.y;
  return a >= (room ? 2 : -HALL) && a <= DEEP && Math.abs(s) <= WIDE && h >= -1 && h <= HIGH + 1;
}

/** The cells the door fills when its middle is `s` along: the middle one, then the rest of the round. */
export function doorCells(v, s, open = false) {
  const out = [], at = (h, c, id) => { const [x, z] = fromVault(v, -1, c); out.push({ x, y: v.y + h, z, id }); };
  at(DOOR_AT, s, turned(open ? VAULT_DOOR_OPEN : VAULT_DOOR, (v.dir + 2) & 3));
  for (let dh = -2; dh <= 3; dh++) for (let ds = -3; ds <= 3; ds++) if ((dh || ds) && Math.hypot(dh, ds) < 3.4) at(DOOR_AT + dh, s + ds, VAULT_RIM);
  return out;
}

/** The three chests: what each holds is in duilt/Loot.js. */
const CHESTS = [[ROOM, -7, 'vault_armour', 1], [ROOM + 7, 0, 'vault_weapons', 2], [ROOM, 7, 'vault_tools', 3]];
export function vaultChest(gen, x, y, z) {
  const v = vaultNear(gen, x, z);
  if (!v || y !== v.y) return null;
  const [a, s] = inVault(v, x, z);
  return CHESTS.find((c) => c[0] === a && c[1] === s)?.[2] ?? null;
}

/** Where the tablet about the drill stands in the first vault. */
export const vaultTablet = (v) => { const [x, z] = fromVault(v, ROOM + 6, 4); return { x, y: v.y, z }; };
/** The middle of the room, where the drill stands. */
export const vaultDais = (v) => { const [x, z] = fromVault(v, ROOM, 0); return { x, y: v.y + 1, z }; };

/** Added to a block that is put only where there is rock already: the chamber's walls never close a tunnel that crosses it. */
const IN_ROCK = 0x10000;

/** What stands at one place, or -1 where the land is left as it is. */
function blockAt(gen, v, a, h, s) {
  const wob = (p, q, salt) => {
    const i = Math.floor(p), j = Math.floor(q), e = (t) => t * t * (3 - 2 * t), c = (m, n) => hash01(i + m, j + n, gen.seed ^ (salt + v.gx * 31 + v.gz)) * 2 - 1;
    return (c(0, 0) * (1 - e(p - i)) + c(1, 0) * e(p - i)) * (1 - e(q - j)) + (c(0, 1) * (1 - e(p - i)) + c(1, 1) * e(p - i)) * e(q - j);
  };
  const facing = (f) => (v.dir + f) & 3;
  // --- the round room and the steel round it ---
  if (a >= 0) {
    const r = Math.hypot(a - ROOM, s), wall = a <= 2;
    if (a > DEEP || Math.abs(s) > WIDE || h < -2 || h > HIGH + 1) return -1;
    const top = HIGH - 1 - Math.round((r / ROUND) ** 3 * 3);
    const hole = Math.abs(s) <= 2 && h >= 0 && h <= 4 && Math.hypot(h - 2, s) < 2.6;
    if (a < ROOM - 6 && Math.abs(s) <= 3 && hole) return AIR;
    if (r <= ROUND + 0.4 && !wall) {
      if (h === -1) return r < 2.4 ? GOLD_TRIM : r > 7.6 ? DARK_BRICK : r > 5.4 && r < 6.5 ? GOLD_TRIM : STONE_BRICK;
      if (h === 0 && r < 2.4) return r < 1.5 ? GOLD_BLOCK : turned(29, facing(Math.abs(s) > Math.abs(a - ROOM) ? (s > 0 ? 3 : 1) : a > ROOM ? 2 : 0));
      if (h === top - 1 && r < 0.5) return CHANDELIER;
      if (h === top && r < 0.5) return CHAIN;
      if (h >= 0 && h <= top) {
        const c = CHESTS.find((q) => q[0] === a && q[1] === s);
        if (h === 0 && c) return turned(STRONGBOX, facing(c[3] === 1 ? 1 : c[3] === 2 ? 2 : 3));
        if (Math.abs(s) === 5 && Math.abs(a - ROOM) === 5 && h < 3) return h === 2 ? LANTERN : DARK_FENCE;
        // Iron and gold in stacks between the chests, against the wall.
        const n = Math.floor((Math.atan2(s, a - ROOM) / Math.PI + 1) * 10), odd = n % 5 === 2;
        if (r > 7.7 && r <= 8.7 && odd && h < 1 + (hash01(a, s, gen.seed ^ 0x5b1) < 0.5 ? 1 : 0)) return hash01(n, h, gen.seed ^ 0x5b2) < 0.55 ? IRON_BLOCK : GOLD_BLOCK;
        return AIR;
      }
    }
    // The frame of the door, and eight iron ribs up the wall.
    if (a === 0 && h >= -1 && Math.hypot(h - DOOR_AT, s) < 4.7) return IRON_BLOCK;
    if (!wall && r <= ROUND + 1.4 && h >= 0 && h < 6 && Math.min(Math.abs(s), Math.abs(a - ROOM), Math.abs(Math.abs(s) - Math.abs(a - ROOM))) < 0.6) return IRON_BLOCK;
    // Two plates of steel all round. A band of gold where the room's wall meets its roof.
    if (r <= ROUND + 2.6 || (a <= 2 && Math.abs(s) <= WIDE)) return h === 6 && r <= ROUND + 1.4 && !wall ? GOLD_TRIM : VAULT_PLATE;
    return -1;
  }
  // --- the chamber before it ---
  const half = WIDE - 1.2 + 1.1 * wob(a / 5, h / 5, 0x611), u = Math.abs(s) / half;
  if (a >= -HALL) {
    const end = Math.max(0, (-a - HALL + 5) / 5), top = Math.round(HIGH + 1 - 5 * u ** 4 - 3.5 * end ** 2 + 1.2 * wob(a / 4, s / 4, 0x612));
    if (a === -1) {
      if (h === -2) return GOLD_TRIM;
      if (h === -1) return Math.abs(s) <= WIDE - 1 ? VAULT_RIM : GREY_STONE;
      for (const at of [0]) if (h >= 0 && h <= 5 && Math.hypot(h - DOOR_AT, s - at) < 3.4) return h === DOOR_AT && s === at ? turned(VAULT_DOOR, facing(2)) : VAULT_RIM;
    }
    if (h < -2 || h > HIGH + 3 || Math.abs(s) > WIDE + 1) return -1;
    if (h <= -1) return h === -2 ? GREY_STONE : a >= -3 && Math.abs(s) < 8 ? DARK_BRICK : Math.abs(s) <= 1 && a > -HALL ? STONE_BRICK : COBBLE;
    // Four lamps on posts, up to the door.
    if ((a === -4 || a === -9) && (s === -5 || s === (a === -4 ? 11 : 6))) return h < 3 ? DARK_FENCE : h === 3 ? LANTERN : AIR;
    if (u <= 1 && h <= top && (end < 1 || Math.hypot(s, h - 2) < 4.6)) return AIR;
    return IN_ROCK + (hash01(Math.floor(a / 3), Math.floor(h / 3), gen.seed ^ 0x615) < 0.07 && u > 0.9 ? LICHEN : h > 6 ? STONE : GREY_STONE);
  }
  // --- the round tunnel from the gallery ---
  if (a < -v.long - 3) return -1;
  const r = Math.hypot(s, h - 2.4) + 0.5 * wob(a / 4, s / 3 + h / 5, 0x613);
  if (h === -1 && Math.abs(s) <= 3) return Math.abs(s) <= 1 ? STONE_BRICK : COBBLE;
  if (h < -1) return h === -2 && Math.abs(s) <= 3 ? GREY_STONE : -1;
  if (s === 3 && ((-a) % 7) === 1 && h <= 1) return h ? LANTERN : DARK_FENCE;
  return r <= 4.3 ? AIR : -1;
}

/** Writes the part of a vault that falls in this chunk. */
export function stampVault(gen, chunk) {
  const ox = chunk.cx * 16, oz = chunk.cz * 16, v = vaultNear(gen, ox + 8, oz + 8, 12);
  if (!v) return;
  for (let lx = 0; lx < 16; lx++) for (let lz = 0; lz < 16; lz++) {
    const [a, s] = inVault(v, ox + lx, oz + lz);
    if (a < -v.long - 3 || a > DEEP || Math.abs(s) > WIDE + 1) continue;
    for (let h = -2; h <= HIGH + 3; h++) {
      const id = blockAt(gen, v, a, h, s);
      if (id < 0 || v.y + h <= 3 || (id >= IN_ROCK && !chunk.get(lx, v.y + h, lz))) continue;
      chunk.set(lx, v.y + h, lz, id & 0xffff);
    }
  }
  if (v.home) {
    const t = vaultTablet(v);
    if (t.x >> 4 === chunk.cx && t.z >> 4 === chunk.cz) chunk.set(t.x & 15, t.y, t.z & 15, turned(TABLET, (v.dir + 2) & 3));
  }
}
