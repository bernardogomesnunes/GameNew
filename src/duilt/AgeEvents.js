import { AGE_EVENTS, AGE_EVENTS_BY_ID, EVENT_AFTER, EVENT_AGAIN, RAIN_SECONDS } from '../config/ageEvents.js';
import { feedValue, isFood } from '../config/items.js';

/**
 * LAUNCH-39: the Ages' own events (config/ageEvents.js), as bookkeeping on
 * the world's count of days. Saved with the world. Game asks what is due,
 * shows it, and hands back the answer.
 */
export class AgeEvents {
  constructor() {
    this.done = [];     // ids that have been and gone
    this.age = null;    // the Age `due` was set for
    this.due = 0;       // the day this Age's event comes
    this.rain = 0;      // seconds of rain left
    this.thunder = false;
    this.unpaid = false; // said yes to, without the things to pay for it
  }

  /** This Age's event when its day has come, or null. */
  next(age, days) {
    if (this.age !== age) { this.age = age; this.due = days + EVENT_AFTER; this.unpaid = false; }
    if (days < this.due) return null;
    return AGE_EVENTS.find((e) => e.age === age && !this.done.includes(e.id)) ?? null;
  }

  /** It has happened: it does not come again. */
  finish(id) {
    if (AGE_EVENTS_BY_ID.has(id) && !this.done.includes(id)) this.done.push(id);
    this.unpaid = false;
  }

  /** Closed without an answer: asked again in a while. */
  later(days, unpaid = false) {
    this.due = days + EVENT_AGAIN;
    this.unpaid = unpaid;
  }

  startRain(thunder = false) {
    this.rain = RAIN_SECONDS;
    this.thunder = thunder;
  }

  tick(dt) {
    if (this.rain > 0) this.rain = Math.max(0, this.rain - dt);
  }

  toJSON() {
    return { done: [...this.done], age: this.age, due: this.due, unpaid: this.unpaid };
  }

  loadJSON(data) {
    this.done = (Array.isArray(data?.done) ? data.done : []).filter((id) => AGE_EVENTS_BY_ID.has(id));
    this.age = Number.isInteger(data?.age) ? data.age : null;
    this.due = Number.isFinite(data?.due) ? data.due : 0;
    this.rain = 0;
    this.unpaid = !!data?.unpaid;
  }
}

/** The bill `cost` as real items from `inventory`, `food` filled with the plainest first; null when it can't be paid. */
export function billFor(cost, inventory) {
  const bill = {};
  for (const [id, n] of Object.entries(cost ?? {})) {
    if (id !== 'food') { if (!inventory.has(id, n)) return null; bill[id] = (bill[id] ?? 0) + n; continue; }
    let left = n;
    const foods = inventory.heldIds().filter(isFood).sort((a, b) => feedValue(a) - feedValue(b));
    for (const f of foods) {
      const take = Math.min(left, inventory.countOf(f));
      if (take > 0) { bill[f] = (bill[f] ?? 0) + take; left -= take; }
      if (!left) break;
    }
    if (left) return null;
  }
  return bill;
}
