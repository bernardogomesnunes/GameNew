import { landmarksNear } from './wildPlaces.js';
import { LIBRARY_BOX, librarySite } from './library.js';
import { tabletsIn } from './tablets.js';
import { mineBoxesNear } from './deepMines.js';
import { DEEP, HALF, HIGH, fromTown, townNear, townPlan } from './goblinTown.js';
import { DEEP as VAULT_DEEP, HALL, HIGH as VAULT_HIGH, WIDE, fromVault, vaultNear } from './vault.js';
import { deepCaveSite } from './deepCaves.js';
import { rivalSites } from './rivals.js';
import { FLOOR as SKY_FLOOR, SKY_REACH, skyAt } from './skyKingdom.js';

/**
 * Which place the world came with stands in a box of blocks, if any: the
 * library, a tablet's island, a mine, a goblin town, a vault, a ruin of the great
 * caves, a landmark or a city. A digging machine asks this before each step
 * (duilt/Drills.js).
 *
 * `box` is { minX, maxX, minY, maxY, minZ, maxZ }, all inclusive. Returns
 * its kind (see oldPlaceName) or null. Every place is asked for by its own site function,
 * so a place that moves in the generator moves here too.
 */
const meets = (a, b) => a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY && a.minZ <= b.maxZ && a.maxZ >= b.minZ;

/** The lowest and highest block of a landmark's design, from its floor. Kept on the design. */
const spans = new WeakMap();
function spanOf(place) {
  if (!spans.has(place)) {
    let lo = -1, hi = 1;
    for (const [, dy] of place.blocks ?? []) { if (dy < lo) lo = dy; if (dy > hi) hi = dy; }
    // The Stone Kingdom keeps world heights, by chunk.
    for (const list of place.byChunk?.values() ?? []) for (const [, y] of list) { const dy = y - place.y; if (dy < lo) lo = dy; if (dy > hi) hi = dy; }
    spans.set(place, [lo, hi]);
  }
  return spans.get(place);
}
const footprint = (p) => {
  const [lo, hi] = spanOf(p);
  return { minX: p.x - p.half, maxX: p.x + p.half, minZ: p.z - p.half, maxZ: p.z + p.half, minY: p.y + lo, maxY: p.y + hi };
};

function overLibrary(gen, box) {
  const at = librarySite(gen), b = LIBRARY_BOX;
  // Its stair leaves by the gallery's roof, so it reaches eight blocks into the rock over that.
  return !!at && meets(box, { minX: at.x + b.minX, maxX: at.x + b.maxX, minZ: at.z + b.minZ, maxZ: at.z + b.maxZ, minY: at.y - 4, maxY: at.roof + 8 });
}

function overTown(gen, box) {
  const mx = (box.minX + box.maxX) >> 1, mz = (box.minZ + box.maxZ) >> 1;
  const t = townNear(gen, mx, mz, { more: 60 });
  if (!t) return false;
  // Its rooms, with the rock between them, as one.
  const [ax, az] = fromTown(t, -8, -HALF - 2), [bx, bz] = fromTown(t, DEEP + 2, HALF + 2);
  if (meets(box, { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz), minY: t.y - 2, maxY: t.y + HIGH })) return true;
  // Its boardwalk over the lake, chunk by chunk: x, y, z, block, how.
  const { walk } = townPlan(gen, t);
  for (let cx = box.minX >> 4; cx <= box.maxX >> 4; cx++) for (let cz = box.minZ >> 4; cz <= box.maxZ >> 4; cz++) {
    const list = walk.get(`${cx},${cz}`) ?? [];
    for (let i = 0; i < list.length; i += 5) {
      const x = list[i], y = list[i + 1], z = list[i + 2];
      if (x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY && z >= box.minZ && z <= box.maxZ) return true;
    }
  }
  return false;
}

/** A vault's steel, its room and the chamber before its door, as one. */
function overVault(gen, box) {
  const v = vaultNear(gen, (box.minX + box.maxX) >> 1, (box.minZ + box.maxZ) >> 1);
  if (!v) return false;
  const [ax, az] = fromVault(v, -HALL, -WIDE - 1), [bx, bz] = fromVault(v, VAULT_DEEP, WIDE + 1);
  return meets(box, { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz), minY: v.y - 2, maxY: v.y + VAULT_HIGH + 1 });
}

export function oldPlaceIn(gen, box) {
  if (!gen?.biomes) return null;
  if (overLibrary(gen, box)) return 'library';
  for (const t of tabletsIn(gen)) {
    if (t.floor == null) continue; // the traveller's own stands in the library
    if (meets(box, { minX: t.x - 7, maxX: t.x + 7, minZ: t.z - 7, maxZ: t.z + 7, minY: t.floor - 1, maxY: t.floor + 9 })) return 'tablet';
  }
  if (overTown(gen, box)) return 'town';
  if (overVault(gen, box)) return 'vault';
  if (mineBoxesNear(gen, box).some((b) => meets(box, b))) return 'mine';
  const ruin = deepCaveSite(gen, box.minX, box.minZ) ?? deepCaveSite(gen, box.maxX, box.maxZ);
  if (ruin && meets(box, { minX: ruin.x - 10, maxX: ruin.x + 10, minZ: ruin.z - 8, maxZ: ruin.z + 8, minY: ruin.y - 1, maxY: ruin.y + 10 })) return 'ruin';
  for (const p of [...landmarksNear(gen, (box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2, (box.maxX - box.minX + box.maxZ - box.minZ) / 2 + 2), ...rivalSites(gen)]) {
    if (p.wonder) continue;
    if (p.x + p.half < box.minX || p.x - p.half > box.maxX || p.z + p.half < box.minZ || p.z - p.half > box.maxZ) continue;
    if (meets(box, footprint(p))) return p.kind ?? 'city';
  }
  const sky = box.maxY >= SKY_FLOOR - 24 ? skyAt(gen) : null;
  if (sky && Math.hypot((box.minX + box.maxX) / 2 - sky.x, (box.minZ + box.maxZ) / 2 - sky.z) < SKY_REACH) return 'sky';
  return null;
}

/** What a kind of place is called. */
export const oldPlaceName = (kind) => PLACE[kind] ?? 'An old place';
const PLACE = {
  library: 'The old library', tablet: 'A tablet', town: 'A goblin town', vault: 'A goblin vault',
  ruin: 'An old ruin', ruined_temple: 'A forgotten temple', mine: 'An abandoned mine', monument: 'A monument',
  ruined_city: 'An abandoned city', city: 'A city', hermit: 'The hermit\'s hut', camp: 'A bandit camp',
};
