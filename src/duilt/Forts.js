import { FORTS_WANTED, HAUL, HAUL_DAYS, HAUL_MOST } from '../config/siege.js';

/**
 * END-2: the Stone forts you took (config/siege.js), saved with the world.
 *
 *   taken    [{ x, z, y, since }]  its place, and the day its watch last gave
 *                                  you what they had put by
 *   marked   the 'x,z' of the fort marked on your map as the next one
 *   gate     blocks a siege set in a gateway: [x, y, z, what was there]. A
 *            world left in the middle of one opens the gate again
 *   before   this world met the old goal (a tribe or a fort robbed) before
 *            there were sieges, so Age 11 does not ask for it twice
 */
const key = (l) => `${l.x},${l.z}`;
const whole = Number.isSafeInteger;

export class Forts {
  constructor() { this.taken = []; this.marked = null; this.gate = []; this.before = false; }

  get count() { return this.taken.length; }
  get enough() { return this.before || this.count >= FORTS_WANTED; }

  find(l) { return l ? this.taken.find((f) => f.x === l.x && f.z === l.z) ?? null : null; }
  holds(l) { return !!this.find(l); }

  take(l, days) {
    if (this.holds(l)) return false;
    this.taken.push({ x: l.x, z: l.z, y: l.y, since: days });
    if (this.marked === key(l)) this.marked = null;
    return true;
  }

  mark(l) { this.marked = key(l); }

  /** The fort of yours nearest (x, z), or null. */
  nearest(x, z) {
    let best = null, d = Infinity;
    for (const f of this.taken) { const e = Math.hypot(f.x - x, f.z - z); if (e < d) { d = e; best = f; } }
    return best && { ...best, d };
  }

  /** What the watch has put by since you last came, and it is yours now: { id: n }, empty when there is nothing yet. */
  haul(l, days) {
    const f = this.find(l), out = {};
    if (!f) return out;
    const n = Math.floor((days - f.since) / HAUL_DAYS);
    if (n < 1) return out;
    // Where the round of things stood when they started: each fort keeps its place in it.
    const from = Math.max(0, Math.floor(f.since / HAUL_DAYS));
    for (let i = 0; i < Math.min(HAUL_MOST, n); i++) { const [id, k] = HAUL[(from + i) % HAUL.length]; out[id] = (out[id] ?? 0) + k; }
    f.since = n > HAUL_MOST ? days : f.since + n * HAUL_DAYS;
    return out;
  }

  toJSON() {
    if (!this.taken.length && !this.marked && !this.gate.length && !this.before) return undefined;
    return { taken: this.taken, marked: this.marked ?? undefined, gate: this.gate.length ? this.gate : undefined, before: this.before || undefined };
  }

  /** @param before  whether the old goal was met; only asked of a save from before the sieges */
  loadJSON(data, before = false) {
    this.taken = [];
    for (const f of Array.isArray(data?.taken) ? data.taken : []) {
      if (whole(f?.x) && whole(f.z) && whole(f.y) && !this.holds(f)) this.taken.push({ x: f.x, z: f.z, y: f.y, since: Number.isFinite(f.since) ? f.since : 0 });
    }
    this.marked = typeof data?.marked === 'string' ? data.marked : null;
    this.gate = (Array.isArray(data?.gate) ? data.gate : []).filter((c) => Array.isArray(c) && c.length === 4 && c.every(whole));
    this.before = data ? data.before === true : before;
  }
}
