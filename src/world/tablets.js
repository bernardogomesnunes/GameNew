import { hash01 } from './ChunkGen.js';
import { galleryAt } from './theDeep.js';
import { LIBRARY_DEPTHS, libraryTablet } from './library.js';
import { mineOf, mineTablet } from './deepMines.js';
import { townOf, townTablet } from './goblinTown.js';
import { VAULT_DEPTHS, vaultOf, vaultTablet } from './vault.js';
import { TABLETS } from '../config/tablets.js';
import { TABLET, turned } from '../config/blocks.js';

/**
 * Where the tablets stand (UNDER-3): the traveller's in the library, and one
 * in the middle of each gallery round it, on an island of its own with four
 * broken pillars. The islands reach over the lakes, so each can be seen from
 * the mouth you come in by. The last three are the goblins': in the mine that
 * holds their ledger, on their quay, and in their vault.
 */
const AROUND = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const GREY_STONE = 238, DARK_BRICK = 157, CALCADA = 210, DARK_PILLAR = 167, MOSS = 22, STONE_STAIRS = 29, AIR = 0;
/** The island's two steps, across from its middle. */
const WIDE = 6.4, UPPER = 4.2;

/** Every tablet of this world: [{ id, x, y, z }], the traveller's first. */
export function tabletsIn(gen) {
  if (!((gen?.depths ?? 0) >= LIBRARY_DEPTHS)) return [];
  const { centreX, centreZ } = gen.biomes, kept = gen._tablets;
  if (kept && kept.x === centreX && kept.z === centreZ && kept.depths === gen.depths) return kept.list;
  const list = [], first = libraryTablet(gen);
  if (first) list.push({ id: TABLETS[0].id, ...first });
  AROUND.forEach(([gx, gz], i) => {
    const g = galleryAt(gen, gx, gz);
    if (g) list.push({ id: TABLETS[i + 1].id, x: g.x, y: g.floor + 2, z: g.z, floor: g.floor });
  });
  // UNDER-8: three more, where the goblins put them. Those are written by the places they stand in.
  if (gen.depths >= VAULT_DEPTHS) {
    const mine = mineOf(gen, 0, 0), town = townOf(gen, 0, 0), vault = vaultOf(gen, 0, 0);
    if (mine) list.push({ id: 'walk', ...mineTablet(mine) });
    if (town) list.push({ id: 'door', ...townTablet(town) });
    if (vault) list.push({ id: 'digger', ...vaultTablet(vault) });
  }
  gen._tablets = { x: centreX, z: centreZ, depths: gen.depths, list };
  return list;
}

/** The tablet at (x, y, z), or null. */
export const tabletAt = (gen, x, y, z) => tabletsIn(gen).find((t) => t.x === x && t.y === y && t.z === z) ?? null;

/** Writes the parts of the tablets' islands that fall in this chunk. */
export function stampTablets(gen, chunk) {
  const ox = chunk.cx * 16, oz = chunk.cz * 16;
  for (const t of tabletsIn(gen)) {
    if (t.floor == null || t.x + 7 < ox || t.x - 7 >= ox + 16 || t.z + 7 < oz || t.z - 7 >= oz + 16) continue;
    for (let lx = Math.max(0, t.x - 7 - ox); lx <= Math.min(15, t.x + 7 - ox); lx++) {
      for (let lz = Math.max(0, t.z - 7 - oz); lz <= Math.min(15, t.z + 7 - oz); lz++) {
        const dx = ox + lx - t.x, dz = oz + lz - t.z, far = Math.hypot(dx, dz) + 0.7 * hash01(dx, dz, gen.seed ^ 0x3c1);
        if (far > WIDE) continue;
        // The first air here: one step up at the rim, two in the middle.
        const up = t.floor + (far < UPPER ? 1 : 0);
        for (let y = 4; y < up; y++) chunk.set(lx, y, lz, y < up - 1 ? GREY_STONE : hash01(dx, dz, gen.seed ^ 0x3c2) < 0.2 ? MOSS : far < UPPER ? CALCADA : DARK_BRICK);
        for (let y = up; y < t.floor + 9; y++) chunk.set(lx, y, lz, AIR);
        if (Math.abs(dx) === 3 && Math.abs(dz) === 3) {
          const tall = 2 + Math.floor(5 * hash01(dx, dz, gen.seed ^ 0x3c3));
          for (let y = t.floor; y < t.floor + tall; y++) chunk.set(lx, y, lz, DARK_PILLAR);
        }
        if (!dx && !dz) { chunk.set(lx, up, lz, DARK_BRICK); chunk.set(lx, up + 1, lz, turned(TABLET, facingHome(gen, t))); }
        else if (Math.abs(dx) + Math.abs(dz) === 1) {
          // A step up to it on every side.
          const f = dz === 1 ? 0 : dx === -1 ? 1 : dz === -1 ? 2 : 3;
          chunk.set(lx, up, lz, turned(STONE_STAIRS, f));
        }
      }
    }
  }
}

/** It looks back the way you came from: towards the library. */
function facingHome(gen, t) {
  const dx = gen.biomes.centreX - t.x, dz = gen.biomes.centreZ - t.z;
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0);
}
