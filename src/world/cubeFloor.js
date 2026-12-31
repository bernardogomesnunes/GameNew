import { CUBE_SIZE } from './godCube.js';

/**
 * END-1: the floor of the god's cube, in slabs of four by four blocks. Some
 * fall for good as the fight goes on, others for a while. Pure: which slab is
 * where, which is cracking and which is gone. `take` and `put` say when the
 * blocks of one go and come back.
 */
export const SLAB_SIZE = 4;
export const SLABS = CUBE_SIZE / SLAB_SIZE;
const MIDDLE = CUBE_SIZE / 2;
/** How far from the middle the floor still stands, by stage. */
const STANDS = [Infinity, 41, 20];
export const PILLAR_X = [26, CUBE_SIZE - 27], PILLAR_Z = [14, 26, 38, 50, 62, 74, 86];

export const slab = (tx, tz) => tz * SLABS + tx;
export const slabAt = (x, z) => {
  const tx = Math.floor(x / SLAB_SIZE), tz = Math.floor(z / SLAB_SIZE);
  return tx < 0 || tz < 0 || tx >= SLABS || tz >= SLABS ? -1 : slab(tx, tz);
};
export const slabMiddle = (i) => ({ x: (i % SLABS) * SLAB_SIZE + SLAB_SIZE / 2, z: Math.floor(i / SLABS) * SLAB_SIZE + SLAB_SIZE / 2 });

/** The altar and what holds up a pillar never fall. */
const HELD = new Set();
for (let tx = 10; tx <= 14; tx++) for (let tz = 0; tz <= 3; tz++) HELD.add(slab(tx, tz));
for (const x of PILLAR_X) for (const z of PILLAR_Z) HELD.add(slabAt(x, z));
export const holds = (i) => HELD.has(i);

/** Whether a slab is part of the floor in `stage` (0, 1, 2): the middle, and the way from the entrance to the altar. */
export function standsIn(i, stage) {
  if (stage <= 0 || HELD.has(i)) return true;
  const tx = i % SLABS;
  if (tx >= 11 && tx <= 13) return true;
  const { x, z } = slabMiddle(i);
  return Math.hypot(x - MIDDLE, z - MIDDLE) <= STANDS[Math.min(stage, 2)];
}

/** The slabs that go as `stage` begins, the furthest out first, sixteen by sixteen blocks at a time so the picture is rebuilt once for each. */
export function fallsAt(stage) {
  const out = [];
  for (let i = 0; i < SLABS * SLABS; i++) if (standsIn(i, stage - 1) && !standsIn(i, stage)) out.push(i);
  const part = (i) => { const { x, z } = slabMiddle(i); return Math.floor(x / 16) * 16 + Math.floor(z / 16); };
  const far = new Map();
  for (const i of out) { const { x, z } = slabMiddle(i), d = Math.hypot(x - MIDDLE, z - MIDDLE); far.set(part(i), Math.max(far.get(part(i)) ?? 0, d)); }
  return out.sort((a, b) => far.get(part(b)) - far.get(part(a)) || part(a) - part(b) || a - b);
}

export class CubeFloor {
  constructor({ stage = 0, take = () => {}, put = () => {} } = {}) {
    this.take = take;
    this.put = put;
    this.gone = new Uint8Array(SLABS * SLABS);
    for (let i = 0; i < this.gone.length; i++) if (!standsIn(i, stage)) this.gone[i] = 1;
    /** Slabs about to fall, and those on their way back: { i, t, of, back }. */
    this.cracking = [];
    this.coming = [];
  }

  solid(x, z) {
    const i = slabAt(x, z);
    return i >= 0 && !this.gone[i];
  }

  shaky(i) { return this.cracking.some((c) => c.i === i); }

  /** Slab `i` cracks for `seconds` and falls. With `back` it returns after so long. */
  crack(i, seconds, back = 0) {
    if (i < 0 || this.gone[i] || HELD.has(i)) return false;
    const on = this.cracking.find((c) => c.i === i);
    if (on) { if (!back) on.back = 0; return false; }
    this.cracking.push({ i, t: seconds, of: Math.min(seconds, 1.6), back });
    return true;
  }

  /** `keep(i)` holds a slab up a moment longer: the god is on it. */
  tick(dt, keep = () => false) {
    if (this.cracking.length) this.cracking = this.cracking.filter((c) => {
      c.t -= dt;
      if (c.t > 0) return true;
      if (c.back && keep(c.i)) return false;
      this.gone[c.i] = 1;
      this.take(c.i);
      if (c.back) this.coming.push({ i: c.i, t: c.back });
      return false;
    });
    if (this.coming.length) this.coming = this.coming.filter((c) => {
      c.t -= dt;
      if (c.t > 0) return true;
      this.raise(c.i);
      return false;
    });
  }

  raise(i) {
    if (!this.gone[i]) return;
    this.gone[i] = 0;
    this.put(i);
  }

  /** Slabs that were to come back stay down from `stage` on when they are not part of its floor. */
  settle(stage) { this.coming = this.coming.filter((c) => standsIn(c.i, stage)); }

  /** The whole floor again, slab by slab from the middle: the god is beaten. */
  mend(seconds) {
    this.cracking = [];
    const down = [];
    for (let i = 0; i < this.gone.length; i++) if (this.gone[i]) down.push(i);
    const from = (i) => { const { x, z } = slabMiddle(i); return Math.hypot(x - MIDDLE, z - MIDDLE); };
    down.sort((a, b) => from(a) - from(b));
    this.coming = down.map((i, n) => ({ i, t: (n / down.length) * seconds }));
  }

  /** The nearest sound slab to (x, z), its middle: not cracking, and none that `not` refuses. */
  nearest(x, z, not = () => false) {
    let best = null, bd = Infinity;
    for (let i = 0; i < this.gone.length; i++) {
      if (this.gone[i] || HELD.has(i) || this.shaky(i)) continue;
      const m = slabMiddle(i);
      if (m.x < 3 || m.z < 3 || m.x > CUBE_SIZE - 3 || m.z > CUBE_SIZE - 3) continue;
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < bd && !not(m)) { bd = d; best = m; }
    }
    return best;
  }
}
