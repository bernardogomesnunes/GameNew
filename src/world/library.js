import { hash01 } from './ChunkGen.js';
import { galleryAt } from './theDeep.js';
import { BOOKCASE, TABLET, turned } from '../config/blocks.js';
import { secretDoor } from '../duilt/Movers.js';

/**
 * The old library, right under where you woke (UNDER-2). Asked for directly:
 * "a big structure should always spawn in a cave below spawn on 0 0 ... super
 * super low ... a ball room, an hall way and then a library, on the library
 * we can have a secret door ... another room with a couple of starting gear".
 *
 * It stands on the level island of the home gallery (theDeep.js), its doors to
 * the south. In a straight line from them: the ballroom, the hallway, the
 * library with the traveller's tablet in the middle. Behind the shelves of its
 * east wall is the room of chests. South of the doors a broken stair climbs
 * round a pillar to a small room over the gallery's roof, about thirty blocks
 * under the grass.
 *
 * Every block is worked out once, from the gallery's floor and roof alone, and
 * each chunk writes the ones that fall in it.
 */

/** The version of the deep that has it (see DEPTHS). */
export const LIBRARY_DEPTHS = 2;
/** The building stands on a plinth this high. */
const PLINTH = 2;
/** The stair's middle, south of the doors and to the west of them, so the front is seen whole. */
const STAIR_X = -11, STAIR_Z = 29;
/** Nothing of yours is put up inside this, counted from the middle: { x, z } from and to. */
export const LIBRARY_BOX = { minX: -16, maxX: 20, minZ: -26, maxZ: 33 };

const AIR = 0, STONE_BRICK = 329, DARK_BRICK = 157, DARK_STONE = 156, MARBLE = 17, GOLD_TRIM = 159, MARBLE_PILLAR = 166, DARK_PILLAR = 167,
  GREY_STONE = 238, COBBLE = 8, MOSS = 22, DARK_PLANKS = 288, DARK_FENCE = 289, DARK_LOG = 43, STONE_STAIRS = 29, PLANK_STAIRS = 30,
  RED_RUG = 35, CALCADA = 210, GLASS = 508, CHAIN = 229, CHANDELIER = 85, FIREFLY = 190, URN = 181, VASE = 180, VINES = 509,
  DARK_TABLE = 416, DARK_CHAIR = 417, CHEST = 148, WHITE_BANNER = 182, BLACK_BANNER = 186, GRAVEL = 23;

/** Where the library stands: { x, y, z, roof }, y the first air over the island. Null in a world without it. */
export function librarySite(gen) {
  if (!((gen?.depths ?? 0) >= LIBRARY_DEPTHS)) return null;
  const g = galleryAt(gen, 0, 0);
  return g && g.roof - g.floor >= 34 ? { x: g.x, y: g.floor, z: g.z, roof: g.roof } : null;
}

/** Whether a plan over this region, down to `minY`, would run into the library or its stair. */
export function overLibrary(gen, { minX, maxX, minY, minZ, maxZ }, margin = 0) {
  const at = librarySite(gen), b = LIBRARY_BOX;
  return !!at && minY <= at.roof + 8 && maxX + margin >= at.x + b.minX && minX - margin <= at.x + b.maxX
    && maxZ + margin >= at.z + b.minZ && minZ - margin <= at.z + b.maxZ;
}

/** Whether a small box holds any block of it, for the Winch, which may pass over its roof (duilt/Winch.js). */
export function touchesLibrary(gen, b) {
  if (!overLibrary(gen, b)) return false;
  const blocks = libraryBlocks(gen, librarySite(gen));
  for (let cx = b.minX >> 4; cx <= b.maxX >> 4; cx++) for (let cz = b.minZ >> 4; cz <= b.maxZ >> 4; cz++) {
    const l = blocks.get(`${cx},${cz}`) ?? [];
    for (let i = 0; i < l.length; i += 4) if (l[i + 1] >= b.minY && l[i + 1] <= b.maxY && l[i] >= b.minX && l[i] <= b.maxX && l[i + 2] >= b.minZ && l[i + 2] <= b.maxZ) return true;
  }
  return false;
}

/** Its chests and what each holds (duilt/Loot.js), from the middle of the library. */
const CHESTS = [
  { x: 18, z: -13, facing: 3, kind: 'library_seeds' },
  { x: 18, z: -16, facing: 3, kind: 'library_garden' },
  { x: 18, z: -18, facing: 3, kind: 'library_armour' },
  { x: 15, z: -19, facing: 2, kind: 'library_road' },
];
/** The kind of loot in the library's chest at (x, y, z), or null when it is not one of them. */
export function libraryChest(gen, x, y, z) {
  const at = librarySite(gen);
  if (!at || y !== at.y + PLINTH) return null;
  return CHESTS.find((c) => at.x + c.x === x && at.z + c.z === z)?.kind ?? null;
}

/** The traveller's tablet: in the middle of the library, facing its door. */
const TABLET_AT = { x: 0, y: PLINTH + 1, z: -16 };
export function libraryTablet(gen) {
  const at = librarySite(gen);
  return at && { x: at.x + TABLET_AT.x, y: at.y + TABLET_AT.y, z: at.z + TABLET_AT.z };
}

/**
 * The blocks, by chunk: Map of `cx,cz` to [x, y, z, id, ...]. Kept with the
 * generator until the settlement moves.
 */
function libraryBlocks(gen, at) {
  const kept = gen._library;
  if (kept && kept.x === at.x && kept.z === at.z && kept.y === at.y && kept.roof === at.roof) return kept.chunks;
  const chunks = new Map();
  for (const [key, id] of design(at.roof - at.y, gen.seed)) {
    const [dx, dy, dz] = key.split(',').map(Number), x = at.x + dx, z = at.z + dz, c = `${x >> 4},${z >> 4}`;
    if (!chunks.has(c)) chunks.set(c, []);
    chunks.get(c).push(x, at.y + dy, z, id);
  }
  gen._library = { ...at, chunks };
  return chunks;
}

/** Writes the part of the library that falls in this chunk. */
export function stampLibrary(gen, chunk) {
  const at = librarySite(gen);
  if (!at) return;
  const list = libraryBlocks(gen, at).get(`${chunk.cx},${chunk.cz}`);
  if (!list) return;
  for (let i = 0; i < list.length; i += 4) chunk.set(list[i] & 15, list[i + 1], list[i + 2] & 15, list[i + 3]);
}

/** Every block, from the middle of the island at its first air: Map of `dx,dy,dz` to id. `high` is the gallery's height. */
export function design(high, seed = 0) {
  const cells = new Map();
  const roll = (a, b, salt) => hash01(a, b, seed ^ salt);
  const put = (x, y, z, id) => cells.set(`${x},${y},${z}`, id);
  const has = (x, y, z) => cells.get(`${x},${y},${z}`);
  const fill = (x0, x1, y0, y1, z0, z1, id) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, typeof id === 'function' ? id(x, y, z) : id);
  };
  const F = PLINTH; // the first air inside
  /** Old masonry: stone brick, dark at the foot and in a band, with a worn block here and there. */
  const wall = (band) => (x, y, z) => {
    if (y <= F || y === F + band) return DARK_BRICK;
    const worn = roll(x * 31 + y, z * 17 + y * 5, 0x91);
    return worn < 0.05 ? COBBLE : worn < 0.08 ? MOSS : STONE_BRICK;
  };
  /** Four walls, air inside, a floor and a flat ceiling. x0..z1 are the walls themselves. */
  const room = (x0, x1, z0, z1, tall, floor, band) => {
    fill(x0, x1, F, F + tall, z0, z1, wall(band));
    fill(x0 + 1, x1 - 1, F, F + tall - 1, z0 + 1, z1 - 1, AIR);
    fill(x0 + 1, x1 - 1, F + tall, F + tall, z0 + 1, z1 - 1, DARK_BRICK);
    fill(x0, x1, F - 1, F - 1, z0, z1, (x, y, z) => (x === x0 || x === x1 || z === z0 || z === z1 ? DARK_BRICK : floor(x, z)));
  };
  /**
   * A stepped roof of dark stone, its ridge along x (`turn` 1) or z (0), closed at both ends. Whole blocks: laid in
   * roof tiles these three roofs were nine tenths of all there is to draw down here.
   */
  const roof = (x0, z0, w, d, y, turn) => {
    const half = (turn ? d : w) / 2;
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
      const in_ = turn ? Math.min(z, d - 1 - z) : Math.min(x, w - 1 - x), end = turn ? x === 1 || x === w - 2 : z === 1 || z === d - 2;
      if (in_ > half) continue;
      put(x0 + x, y + in_, z0 + z, DARK_STONE);
      if (end) for (let h = 0; h < in_; h++) put(x0 + x, y + h, z0 + z, STONE_BRICK);
    }
  };

  // ---- the ground: whatever the cave left here, cleared over the island and made firm under it ----
  const footprint = [[-16, 16, 2, 24], [-13, 20, -26, 2], [-15, 3, 24, 33]];
  for (const [x0, x1, z0, z1] of footprint) {
    fill(x0, x1, 0, 24, z0, z1, AIR);
    fill(x0, x1, -5, F - 2, z0, z1, (x, y) => (y >= 0 ? DARK_BRICK : GREY_STONE));
  }
  // South of the building the ground is the island's own, paved.
  fill(-16, 16, 0, 0, 23, 24, AIR);
  fill(-15, 3, 0, 0, 25, 33, AIR);
  fill(-15, 3, -1, -1, 25, 33, (x, y, z) => (roll(x, z, 0x3a) < 0.2 ? MOSS : CALCADA));
  // Up to the doors: two steps, the width of the porch.
  fill(-9, 9, F - 1, F - 1, 20, 22, DARK_STONE);
  fill(-16, -10, 0, F - 1, 20, 24, AIR);
  fill(10, 16, 0, F - 1, 20, 24, AIR);
  for (let x = -9; x <= 9; x++) {
    if (roll(x, 1, 0x71) > 0.1) put(x, F - 1, 23, turned(STONE_STAIRS, 0));
    put(x, 0, 23, DARK_BRICK);
    put(x, 0, 24, roll(x, 2, 0x71) < 0.12 ? AIR : turned(STONE_STAIRS, 0));
  }

  // ---- the ballroom ----
  const TALL = 13;
  room(-15, 15, 3, 19, TALL, (x, z) => ((x + z) & 1 ? MARBLE : DARK_STONE), 6);
  // Tall windows of old glass, a pane out here and there.
  const windowAt = (x, z, lo, hi, salt) => { for (let y = lo; y <= hi; y++) put(x, F + y, z, roll(x * 7 + z, y, salt) < 0.22 ? AIR : GLASS); };
  for (const x of [-12, -9, -6, 6, 9, 12]) windowAt(x, 19, 2, 10, 0x5a);
  for (const z of [6, 9, 13, 16]) for (const x of [-15, 15]) windowAt(x, z, 7, 11, 0x5b);
  // A balcony down both sides, with a stair up to each from beside the doors.
  for (const s of [-1, 1]) {
    fill(Math.min(s * 11, s * 14), Math.max(s * 11, s * 14), F + 5, F + 5, 4, 12, DARK_PLANKS);
    for (let z = 4; z <= 12; z++) put(s * 10, F + 5, z, DARK_LOG);
    for (let z = 4; z <= 12; z++) if (roll(s, z, 0x44) > 0.16) put(s * 10, F + 6, z, DARK_FENCE);
    put(s * 11, F + 6, 12, DARK_FENCE);
    for (let i = 0; i <= 5; i++) for (const x of [s * 12, s * 13, s * 14]) {
      put(x, F + i, 18 - i, turned(PLANK_STAIRS, 0));
      for (let y = 0; y < i; y++) put(x, F + y, 18 - i, DARK_PLANKS);
    }
  }
  // Two rows of columns, gold at the head.
  for (const x of [-9, 9]) for (const z of [5, 8, 11, 14, 17]) {
    fill(x, x, F, F + TALL - 2, z, z, MARBLE_PILLAR);
    put(x, F, z, DARK_BRICK);
    put(x, F + TALL - 1, z, GOLD_TRIM);
  }
  // Lamps on chains. Two still burn, one came down.
  const hang = (x, z, down) => { for (let y = 1; y < down; y++) put(x, F + TALL - y, z, CHAIN); put(x, F + TALL - down, z, CHANDELIER); };
  hang(-4, 8, 6);
  hang(4, 14, 6);
  for (let y = 1; y < 4; y++) put(4, F + TALL - y, 7, CHAIN);
  put(3, F, 8, DARK_FENCE); put(5, F, 7, GRAVEL); put(4, F, 7, COBBLE); put(4, F, 8, GRAVEL);
  // A table along each side, the chairs as they were left.
  for (const x of [-6, 6]) for (let z = 15; z <= 17; z++) put(x, F, z, DARK_TABLE);
  put(-5, F, 15, turned(DARK_CHAIR, 3)); put(-7, F, 16, turned(DARK_CHAIR, 1)); put(5, F, 17, turned(DARK_CHAIR, 1));
  put(-6, F + 1, 16, VASE);
  // Both gods' colours, on the wall over the way in.
  for (const x of [-7, -4]) put(x, F + 9, 4, turned(WHITE_BANNER, 2));
  for (const x of [4, 7]) put(x, F + 9, 4, turned(BLACK_BANNER, 2));
  roof(-16, 2, 33, 19, F + TALL + 1, 1);
  // One corner of the roof fell in, and lies on the floor under it.
  for (let x = 9; x <= 15; x++) for (let z = 3; z <= 9; z++) {
    if (Math.hypot(x - 13, z - 6) + 1.6 * roll(x, z, 0x2f) > 3.6) continue;
    for (let y = F + TALL; y <= F + TALL + 10; y++) put(x, y, z, AIR);
    if (roll(x, z, 0x30) < 0.6) put(x, F + 6, z, x > 10 ? (roll(z, x, 0x31) < 0.5 ? COBBLE : GRAVEL) : (has(x, F + 6, z) ?? AIR));
  }
  // The doors: an arch, no doors left in it, and four pillars under a porch.
  fill(-2, 2, F, F + 5, 19, 19, AIR);
  put(-2, F + 5, 19, DARK_BRICK); put(2, F + 5, 19, DARK_BRICK);
  fill(-3, 3, F + 6, F + 6, 19, 19, GOLD_TRIM);
  for (const x of [-8, -4, 4, 8]) { fill(x, x, F, F + 7, 22, 22, DARK_PILLAR); put(x, F, 22, DARK_BRICK); }
  fill(-9, 9, F + 8, F + 8, 20, 22, DARK_BRICK);
  fill(-9, 9, F + 9, F + 9, 22, 22, GOLD_TRIM);
  for (const x of [-6, 6]) put(x, F + 7, 21, FIREFLY);
  // The west pillar's top is gone.
  put(-8, F + 6, 22, AIR); put(-8, F + 7, 22, AIR); put(-9, F + 8, 22, AIR); put(-9, F + 9, 22, AIR); put(-8, F + 9, 22, AIR);

  // ---- the hallway ----
  room(-4, 4, -7, 3, 7, (x) => (Math.abs(x) <= 1 ? DARK_STONE : CALCADA), 5);
  fill(-2, 2, F, F + 4, 3, 3, AIR);
  fill(-1, 1, F, F, -6, 3, (x, y, z) => (roll(x, z, 0x62) < 0.12 ? AIR : RED_RUG));
  for (const z of [1, -2, -5]) for (const x of [-3, 3]) {
    fill(x, x, F, F, z, z, DARK_BRICK);
    put(x, F + 1, z, roll(x, z, 0x63) < 0.3 ? AIR : URN);
    fill(x, x, F + 5, F + 6, z, z, DARK_BRICK);
  }
  for (const z of [-1, -4]) { windowAt(-4, z, 2, 4, 0x5c); windowAt(4, z, 2, 4, 0x5c); }
  put(0, F + 6, -2, FIREFLY);
  roof(-5, -7, 11, 10, F + 8, 0);

  // ---- the library ----
  const HIGH = 12;
  room(-12, 12, -25, -7, HIGH, () => DARK_PLANKS, 6);
  fill(-2, 2, F, F + 4, -7, -7, AIR);
  // Shelves in the walls, a dark post between them.
  const shelf = (x, z, y0, y1) => { for (let y = y0; y <= y1; y++) put(x, F + y, z, roll(x * 13 + y, z * 7 + y, 0x81) < 0.07 ? AIR : BOOKCASE); };
  const post = (x, z) => { for (let y = 0; y < HIGH; y++) put(x, F + y, z, DARK_LOG); };
  for (let x = -11; x <= 11; x++) {
    if (x % 4 === 0) post(x, -24); else { shelf(x, -24, 0, 3); shelf(x, -24, 7, 10); }
  }
  for (let z = -23; z <= -8; z++) for (const x of [-11, 11]) {
    if ((z + 24) % 4 === 0 || z === -8) post(x, z); else { shelf(x, z, 0, 3); shelf(x, z, 7, 10); }
  }
  for (const x of [-10, -9, -8, 8, 9, 10]) shelf(x, -8, 0, 3);
  // A cornice over the shelves, all the way round. It hides what works the secret door.
  for (let z = -23; z <= -9; z++) for (const x of [-10, 10]) put(x, F + 4, z, DARK_PLANKS);
  for (let x = -10; x <= 10; x++) put(x, F + 4, -23, DARK_PLANKS);
  // The upper floor: round three sides, on posts, with a rail.
  const upper = (x, z) => Math.abs(x) >= 8 || z <= -21;
  for (let x = -10; x <= 10; x++) for (let z = -23; z <= -8; z++) {
    if (!upper(x, z)) continue;
    put(x, F + 6, z, DARK_PLANKS);
    if (Math.abs(x) === 8 && z > -21 || z === -21 && Math.abs(x) <= 8) put(x, F + 7, z, roll(x, z, 0x45) < 0.1 ? AIR : DARK_FENCE);
  }
  for (const x of [-8, 8]) for (const z of [-21, -16, -11]) fill(x, x, F, F + 5, z, z, DARK_LOG);
  // The stair up to it, on the west side.
  for (let i = 0; i <= 5; i++) for (const x of [-7, -6]) {
    put(x, F + i, -12 - i, turned(PLANK_STAIRS, 0));
    for (let y = 0; y < i; y++) put(x, F + y, -12 - i, BOOKCASE);
  }
  for (const x of [-7, -6]) for (const z of [-18, -19, -20]) put(x, F + 6, z, DARK_PLANKS);
  for (const z of [-19, -20]) put(-5, F + 7, z, DARK_FENCE);
  for (const z of [-19, -20]) put(-5, F + 6, z, DARK_PLANKS);
  put(-7, F + 7, -21, AIR); put(-6, F + 7, -21, AIR);
  // Shelves standing free, and the tables between them. The south-east one has fallen over.
  for (let z = -13; z <= -10; z++) { shelf(4, z, 0, 2); if (z < -10) shelf(-4, z, 0, 2); }
  for (let z = -20; z <= -18; z++) shelf(4, z, 0, 2);
  fill(6, 6, F, F, -14, -12, (x, y, z) => (z === -13 ? BOOKCASE : COBBLE));
  for (const [x, z] of [[-3, -19], [-2, -19], [2, -10], [1, -10]]) put(x, F, z, DARK_TABLE);
  put(-3, F, -20, turned(DARK_CHAIR, 2)); put(2, F, -9, turned(DARK_CHAIR, 0)); put(-2, F + 1, -19, VASE);
  // The tablet, on a step of dark stone with a light at each corner.
  fill(-2, 2, F - 1, F - 1, -18, -14, (x, y, z) => (Math.abs(x) === 2 || z === -18 || z === -14 ? GOLD_TRIM : DARK_STONE));
  fill(-1, 1, F, F, -17, -16, DARK_BRICK);
  for (const x of [-1, 0, 1]) put(x, F, -15, turned(STONE_STAIRS, 0));
  put(TABLET_AT.x, TABLET_AT.y, TABLET_AT.z, turned(TABLET, 2));
  for (const x of [-2, 2]) { fill(x, x, F, F + 1, -18, -18, DARK_PILLAR); put(x, F + 2, -18, FIREFLY); }
  for (let y = 1; y < 4; y++) put(0, F + HIGH - y, -12, CHAIN);
  put(0, F + HIGH - 4, -12, CHANDELIER);
  for (const x of [-7, 0, 7]) windowAt(x, -25, 8, 10, 0x5d);
  roof(-13, -26, 27, 19, F + HIGH + 1, 1);

  // ---- the room of chests, behind the shelves ----
  room(12, 19, -20, -11, 4, () => DARK_STONE, 3);
  fill(12, 19, F + 5, F + 5, -20, -11, STONE_BRICK);
  // The room's west wall is the library's own: whole, but for the way through.
  fill(12, 12, F, F + HIGH, -20, -11, wall(6));
  // Two wide and as tall as the shelves, so only its red book tells it from them.
  const door = secretDoor({ x: 11, y: F, z: -14, facing: 3, width: 2, height: 4, frame: DARK_LOG });
  fill(12, 12, F, F + 2, -15, -13, AIR);
  for (const c of door.cells) put(c.x, c.y, c.z, c.id);
  for (const c of CHESTS) put(c.x, F, c.z, CHEST + c.facing);
  put(18, F, -12, URN); put(14, F, -12, URN);
  put(16, F + 3, -15, FIREFLY);
  for (const [x, z] of [[15, -14], [15, -15], [15, -16], [16, -14], [16, -15], [16, -16]]) put(x, F, z, RED_RUG);

  // ---- the broken stair ----
  // Eight steps a turn round a pillar, from the paving to the room over the roof.
  const RING = [[-1, -1, 1], [0, -1, 1], [1, -1, 2], [1, 0, 2], [1, 1, 3], [0, 1, 3], [-1, 1, 0], [-1, 0, 0]];
  const top = high + 3;
  for (let y = 0; y < top; y++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
    if (Math.max(Math.abs(x), Math.abs(z)) === 2) {
      // A shaft through the rock of the roof. Below it, no wall: only what is left of one.
      if (y >= high - 5) put(STAIR_X + x, y, STAIR_Z + z, STONE_BRICK);
      else if (Math.abs(x) === 2 && Math.abs(z) === 2 && y < 3 + 9 * roll(x, z, 0x51)) put(STAIR_X + x, y, STAIR_Z + z, STONE_BRICK);
      else if (y > 22) put(STAIR_X + x, y, STAIR_Z + z, AIR);
    } else put(STAIR_X + x, y, STAIR_Z + z, !x && !z ? (roll(y, 5, 0x52) < 0.2 ? COBBLE : STONE_BRICK) : AIR);
  }
  let gap = 0;
  for (let k = 0; k < top; k++) {
    const [x, z, f] = RING[k % 8];
    // A step gone here and there, and once three in a row. Never the first turn, nor the last.
    const inner = k > 8 && k < top - 6;
    if (inner && k === Math.round(top * 0.55)) gap = 3;
    if (gap > 0) { gap--; continue; }
    if (inner && roll(k, 9, 0x53) < 0.09) continue;
    put(STAIR_X + x, k, STAIR_Z + z, turned(STONE_STAIRS, f));
  }
  // The room it comes from, in the rock.
  fill(STAIR_X - 4, STAIR_X + 4, top - 1, top + 4, STAIR_Z - 4, STAIR_Z + 4, (x, y, z) => {
    const edge = Math.abs(x - STAIR_X) === 4 || Math.abs(z - STAIR_Z) === 4 || y === top + 4;
    if (edge) return wall(1)(x, y - top + F, z);
    if (y >= top) return AIR;
    return Math.max(Math.abs(x - STAIR_X), Math.abs(z - STAIR_Z)) <= 1 ? (has(x, y, z) ?? AIR) : CALCADA;
  });
  put(STAIR_X, top - 1, STAIR_Z, STONE_BRICK); put(STAIR_X, top, STAIR_Z, DARK_PILLAR); put(STAIR_X, top + 1, STAIR_Z, FIREFLY);
  for (const [x, z] of [[-3, -3], [-2, -3], [-3, -2], [3, 3]]) put(STAIR_X + x, top, STAIR_Z + z, roll(x, z, 0x54) < 0.5 ? COBBLE : GRAVEL);
  put(STAIR_X - 3, top + 1, STAIR_Z - 3, COBBLE);
  put(STAIR_X + 3, top, STAIR_Z - 3, URN);
  return cells;
}
