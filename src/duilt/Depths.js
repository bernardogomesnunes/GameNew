import { KEEPSAKES, MEND_EVERY, RUNES, RUNES_BY_ID } from '../config/deepFloors.js';
import { roller } from '../world/deepFloor.js';

/**
 * END-3: how far down you have been (config/deepFloors.js), saved with the world.
 *
 *   cleared  floors whose guardian you beat. The lid opens on the one after
 *   runes    { id: how many }, what you chose
 *   tries    how often you went down: every time the rooms are others
 *   offer    three runes on the table, when a guardian fell and you have not chosen
 *   back     where you went in, while you are down there. A world saved inside opens there
 *   open     you have been told that the well is open
 *   owed     a thing for your house that did not fit in your bag
 */
const whole = Number.isSafeInteger;

export class Depths {
  constructor() { this.cleared = 0; this.runes = {}; this.tries = 0; this.offer = null; this.back = null; this.open = false; this.owed = null; this.felled = 0; }

  get next() { return this.cleared + 1; }
  get count() { return Object.values(this.runes).reduce((n, v) => n + v, 0); }

  /** What your runes of one kind come to: 0 with none. */
  power(id) { return (this.runes[id] ?? 0) * (RUNES_BY_ID.get(id)?.each ?? 0); }

  /** The guardian of the floor you were on is down. Three runes to choose from, or null when you have them all. */
  clear(n, seed) {
    this.cleared = Math.max(this.cleared, n);
    const left = RUNES.filter((r) => (this.runes[r.id] ?? 0) < r.most), roll = roller(Math.imul(seed ^ 0x3c6e, 131) + n * 6151 + this.count * 97);
    for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; }
    this.offer = left.length ? left.slice(0, 3).map((r) => r.id) : null;
    return this.offer;
  }

  /** Takes one of the three. */
  choose(id) {
    if (!this.offer?.includes(id)) return false;
    this.runes[id] = (this.runes[id] ?? 0) + 1;
    this.offer = null;
    return true;
  }

  /** A foe fell to you: whether the Rune of Mending gives half a heart for it. One rune at every fifth, three at every second. */
  mends() {
    const n = this.runes.mend ?? 0;
    if (!n) return false;
    this.felled++;
    if (this.felled < Math.max(2, MEND_EVERY - (n - 1) * 1.5)) return false;
    this.felled = 0;
    return true;
  }

  toJSON() {
    if (!this.cleared && !this.tries && !this.open && !this.back) return undefined;
    return { cleared: this.cleared, runes: this.runes, tries: this.tries, offer: this.offer ?? undefined, back: this.back ?? undefined, open: this.open || undefined, owed: this.owed ?? undefined };
  }

  loadJSON(data) {
    this.cleared = whole(data?.cleared) && data.cleared > 0 ? data.cleared : 0;
    this.tries = whole(data?.tries) && data.tries > 0 ? data.tries : 0;
    this.open = data?.open === true;
    this.owed = Object.values(KEEPSAKES).includes(data?.owed) ? data.owed : null;
    this.runes = {};
    for (const [id, n] of Object.entries(data?.runes ?? {})) { const r = RUNES_BY_ID.get(id); if (r && whole(n) && n > 0) this.runes[id] = Math.min(r.most, n); }
    const offer = Array.isArray(data?.offer) ? data.offer.filter((id) => RUNES_BY_ID.has(id) && (this.runes[id] ?? 0) < RUNES_BY_ID.get(id).most) : [];
    this.offer = offer.length ? offer.slice(0, 3) : null;
    const b = data?.back;
    this.back = b && [b.x, b.y, b.z].every(Number.isFinite) ? { x: b.x, y: b.y, z: b.z } : null;
    this.felled = 0;
  }
}

/** What floor `n` leaves for your house, or null. */
export const keepsakeOf = (n) => KEEPSAKES[n] ?? null;
