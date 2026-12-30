import { hash01 } from '../world/ChunkGen.js';
import { drownedFinds } from '../world/drowned.js';
import { isFluid, isWater } from '../config/blocks.js';

/**
 * What lies on the bed of deep water (FISH-3): clams, and now and then a
 * sunken chest. No blocks: every world has them, an old one too, wherever its
 * water is deep enough. Where they lie comes from the seed and the column, so
 * the same place always has the same thing.
 *
 * About a clam in three has a pearl, and lets a line of bubbles up. A clam
 * comes back after 4 days. A chest does not.
 */
export const CLAM_DEEP = 3, CHEST_DEEP = 6, CLAM_DAYS = 4, PEARL_SHARE = 0.35;
/** Columns looked at in a chunk, and one square of CHEST_EVERY chunks has at most one chest. */
const TRIES = 5, CHEST_EVERY = 4;
/** How far off a find can be reached, and how near the middle of your view it must be. */
const REACH = 4.6, AIM = 0.93;
const CHUNK = 16;

/** Where a run of water at least `deep` stands on solid ground in a column, highest first: [{ y, depth }]. */
export function bedsIn(chunk, lx, lz, height) {
  const out = [];
  let run = 0;
  for (let y = height - 1; y > 0; y--) {
    const id = chunk.get(lx, y, lz);
    if (isWater(id)) { run++; continue; }
    if (run >= CLAM_DEEP && id && !isFluid(id)) out.push({ y: y + 1, depth: run });
    run = 0;
  }
  return out;
}

/** The finds of one chunk: [{ key, kind: 'clam' | 'pearl' | 'chest', x, y, z, top, turn }]. */
export function findsIn(world, cx, cz) {
  const chunk = world.getChunk(cx, cz, false);
  if (!chunk) return null;
  const seed = world.gen?.seed ?? 0, out = [];
  const add = (kind, x, y, z, depth) => out.push({ key: `${x},${y},${z}`, kind, x: x + 0.5, y, z: z + 0.5, top: y + depth, turn: hash01(x, z, seed ^ 0xc1a) * Math.PI * 2 });
  const cell = (n) => Math.floor(n / CHEST_EVERY), pick = Math.floor(hash01(cell(cx), cell(cz), seed ^ 0xc4e5) * CHEST_EVERY * CHEST_EVERY);
  const has = (((cx % CHEST_EVERY) + CHEST_EVERY) % CHEST_EVERY) * CHEST_EVERY + (((cz % CHEST_EVERY) + CHEST_EVERY) % CHEST_EVERY) === pick;
  let chest = has;
  for (let i = 0; i < TRIES; i++) {
    const roll = (salt) => hash01(cx * 16 + i, cz, seed ^ (0xc1a0 + salt));
    // Two blocks in from the edge, so the water round it is this chunk's own.
    const lx = 2 + Math.floor(roll(1) * 12), lz = 2 + Math.floor(roll(2) * 12);
    for (const { y, depth } of bedsIn(chunk, lx, lz, world.height)) {
      // A shaft you filled yourself is no lake: water two blocks off on every side.
      if (![[2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => isWater(chunk.get(lx + a, y + 1, lz + b)))) continue;
      const x = cx * CHUNK + lx, z = cz * CHUNK + lz;
      if (out.some((f) => Math.hypot(f.x - x, f.z - z) < 3)) continue;
      if (chest && depth >= CHEST_DEEP) { chest = false; add('chest', x, y, z, depth); } else if (roll(3 + y) < 0.6) add(roll(203 + y) < PEARL_SHARE ? 'pearl' : 'clam', x, y, z, depth);
    }
  }
  // The rooms of the drowned cellar keep theirs at the back.
  for (const f of drownedFinds(world.gen)) if (f.x >> 4 === cx && f.z >> 4 === cz && isWater(chunk.get(f.x & 15, f.y, f.z & 15))) add(f.kind, f.x, f.y, f.z, 4);
  return out;
}

/** The finds round you, and which are open. Saved with the world. */
export class SeaFinds {
  constructor() { this.open = new Map(); this.chunks = new Map(); }

  /** Whether it is still shut on this day. */
  shut(find, day) {
    const was = this.open.get(find.key);
    return was == null || (was >= 0 && day - was >= CLAM_DAYS);
  }

  /** The finds still shut within `range` chunks. Chunks are read once; `forget` reads them again. */
  near(world, x, z, day, range = 3) {
    const cx = Math.floor(x) >> 4, cz = Math.floor(z) >> 4, out = [];
    if (this.chunks.size > 300) this.chunks.clear();
    for (let i = -range; i <= range; i++) for (let j = -range; j <= range; j++) {
      const key = `${cx + i},${cz + j}`;
      let list = this.chunks.get(key);
      if (!list) {
        list = findsIn(world, cx + i, cz + j);
        if (!list) continue;
        this.chunks.set(key, list);
      }
      for (const f of list) if (this.shut(f, day)) out.push(f);
    }
    return out;
  }

  forget() { this.chunks.clear(); }

  /** The one you point at from `eye` along `dir`, within reach, or null. */
  static aimed(finds, eye, dir) {
    let best = null, most = AIM;
    for (const f of finds) {
      const dx = f.x - eye.x, dy = f.y + 0.25 - eye.y, dz = f.z - eye.z, d = Math.hypot(dx, dy, dz);
      if (d > REACH) continue;
      // Right beside it the angle says little: the nearer, the more it forgives.
      const near = (dx * dir.x + dy * dir.y + dz * dir.z) / (d || 1) + Math.max(0, 2 - d) * 0.12;
      if (near > most) { most = near; best = f; }
    }
    return best;
  }

  /** Opens one: 'chest', 'pearl' or 'clam'. */
  take(find, day) {
    this.open.set(find.key, find.kind === 'chest' ? -1 : day);
    return find.kind;
  }

  toJSON() { return [...this.open]; }
  loadJSON(data, day = 0) {
    this.open = new Map((Array.isArray(data) ? data : []).filter((e) => Array.isArray(e) && typeof e[0] === 'string' && Number.isFinite(e[1]) && (e[1] < 0 || day - e[1] < CLAM_DAYS)));
    this.chunks.clear();
  }
}
