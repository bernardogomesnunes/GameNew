/**
 * What only the Sky side does (LAUNCH-29, 30, 31; owner, 26 December: "Yes to
 * all of them let's go"): captives freed from the Stone Kingdom's forts, the
 * heirloom they send home, the peace that opens, and the Sky King's one visit.
 *
 * Bookkeeping only, saved with the world. game/GameSkyPath.js shows it.
 */

/** Captives freed that bring the Stone King to talk, and that fill Age 11's goal. Every fort holds this many. */
export const CAPTIVES_WANTED = 3;

/** What peace costs, in gold ingots: 60 before the first round, 4 less for each round you have beaten. */
export const peacePrice = (round) => Math.max(20, 60 - 4 * (Math.max(1, round) - 1));

/** Game days from the war's end to the Sky King's visit, and until he tries again. */
export const VISIT_AFTER = 0.5;
export const VISIT_AGAIN = 0.25;

/** What bringing an heirloom home earns, and what the Sky King leaves with whoever stays on the ground. */
export const HEIRLOOM_REWARD = { coin: 60, gold: 4 };
export const STAY_GIFT = { sky_marble: 64, firefly_lantern: 8 };

const ANSWERS = ['returned', 'stayed'];

export class SkyPath {
  constructor() {
    this.freed = new Set(); // 'x,z#i': the fort, and which of its captives
    this.returned = 0;      // heirlooms brought home to a city
    this.told = false;      // whether a fort has been marked on your map
    this.answer = null;     // what you told the Sky King: 'returned' or 'stayed'
    this.due = null;        // the day he comes
  }

  static key(fort, i) {
    return `${fort.x},${fort.z}#${i}`;
  }

  isFree(fort, i) {
    return this.freed.has(SkyPath.key(fort, i));
  }

  /** One captive freed. False when they already were. */
  free(fort, i) {
    const key = SkyPath.key(fort, i);
    if (this.freed.has(key)) return false;
    this.freed.add(key);
    return true;
  }

  get enough() {
    return this.freed.size >= CAPTIVES_WANTED;
  }

  /** Heirlooms you carry: one for every three captives, less those taken home. */
  get carrying() {
    return Math.max(0, Math.floor(this.freed.size / CAPTIVES_WANTED) - this.returned);
  }

  /** Whether the Sky King's day has come. The first ask sets the day. */
  visitDue(days) {
    if (this.answer) return false;
    if (this.due == null) this.due = days + VISIT_AFTER;
    return days >= this.due;
  }

  later(days) {
    this.due = days + VISIT_AGAIN;
  }

  toJSON() {
    if (!this.freed.size && !this.returned && !this.told && !this.answer && this.due == null) return undefined;
    return { freed: [...this.freed], returned: this.returned, told: this.told, answer: this.answer, due: this.due };
  }

  loadJSON(data) {
    this.freed = new Set((Array.isArray(data?.freed) ? data.freed : []).filter((k) => typeof k === 'string' && /^-?\d+,-?\d+#\d+$/.test(k)));
    this.returned = Number.isInteger(data?.returned) && data.returned > 0 ? data.returned : 0;
    this.told = data?.told === true;
    this.answer = ANSWERS.includes(data?.answer) ? data.answer : null;
    this.due = Number.isFinite(data?.due) ? data.due : null;
  }
}
