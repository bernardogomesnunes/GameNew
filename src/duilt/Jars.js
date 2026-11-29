import { ITEMS_BY_ID, isFood, isJar, jarOf, JAR_PORTIONS, itemName } from '../config/items.js';
import { lifeDays } from '../config/food.js';
import { mergedUsed } from '../items/Inventory.js';

/** The share of life at which food counts as rotten (the same slack as Inventory.age). */
const SPENT = 1 - 1e-9;

/** Whether an item is a jar you can put down: the empty Glass Jar or any filled one. */
export function isJarItem(id) {
  return id === 'jar' || isJar(id);
}

/** Whether a held item can be tapped into a placed jar: raw food, not a filled jar and not Rotten Food. */
export function fillsJar(id) {
  return !!id && isFood(id) && !isJar(id);
}

/**
 * FOOD-5 (docs/design/food-keeping.md section 4): the Glass Jars standing in the world.
 * Each is { food, portions, used }: `food` the food id (null when empty), `portions` 0 to 4,
 * `used` the share of that food's life already spent. Keyed "x,y,z" like chests.
 */
export class Jars {
  constructor() {
    this.map = new Map();
  }

  get(key) {
    return this.map.get(key) ?? null;
  }

  /** Records a jar. `food` null makes an empty one. */
  put(key, { food = null, portions = 0, used = 0 } = {}) {
    const full = !!food && portions > 0;
    const rec = { food: full ? food : null, portions: full ? Math.min(JAR_PORTIONS, portions) : 0, used: full ? used : 0 };
    this.map.set(key, rec);
    return rec;
  }

  /** Removes a jar's record and returns it, or null. */
  take(key) {
    const rec = this.map.get(key) ?? null;
    this.map.delete(key);
    return rec;
  }

  /**
   * What a jar breaks into: `jar_<food>` with its portions and `used`, or an empty `jar`.
   * A jar whose food went bad (`rotten` portions) also drops that many Rotten Food.
   * Returns a list of { id, count, used }.
   */
  static itemsFor(rec) {
    const out = rec?.food && rec.portions > 0 ? [{ id: `jar_${rec.food}`, count: rec.portions, used: rec.used }] : [{ id: 'jar', count: 1, used: 0 }];
    if (rec?.rotten > 0) out.push({ id: 'rotten_food', count: rec.rotten, used: 0 });
    return out;
  }

  /**
   * Tap with food in hand: the jar takes up to `4 - portions` of that food from `bag`.
   * An empty jar takes any food, a filled one only its own. `used` merges by weighted mean.
   * Returns { ok, taken, rec } or { ok: false, reason }.
   */
  fill(key, bag, foodId) {
    const rec = this.map.get(key) ?? this.put(key);
    if (!fillsJar(foodId)) return { ok: false, reason: 'Only food goes in a jar.' };
    if (rec.rotten > 0) return { ok: false, reason: 'Rotten food is in this jar. Break it to clear it.' };
    if (rec.food && rec.food !== foodId) return { ok: false, reason: `This jar holds ${itemName(rec.food)}.` };
    const room = JAR_PORTIONS - rec.portions;
    if (room <= 0) return { ok: false, reason: 'This jar is full.' };
    const have = bag.countOf(foodId);
    if (have <= 0) return { ok: false, reason: `You have no ${itemName(foodId)}.` };
    const got = bag.take(foodId, Math.min(room, have));
    if (got.count <= 0) return { ok: false, reason: `You have no ${itemName(foodId)}.` };
    rec.used = rec.food ? mergedUsed(rec.portions, rec.used, got.count, got.used) : got.used;
    rec.food = foodId;
    rec.portions += got.count;
    return { ok: true, taken: got.count, rec };
  }

  /** Game days the food in a jar has left in `place` ('jar' or 'cellar'), or null for an empty jar. */
  daysLeft(rec, place = 'jar') {
    return rec?.food ? Math.max(0, 1 - rec.used) * lifeDays(rec.food, place) : null;
  }

  /**
   * One pass of the spoil clock: `days` game days go by for every filled jar. `placeOf(key)` says
   * 'jar' or 'cellar'. A jar that goes bad is emptied (the glass stays). Returns what went bad as
   * [{ id, count, key }], the id being the food's.
   */
  age(days, placeOf = () => 'jar') {
    const bad = [];
    if (!(days > 0)) return bad;
    for (const [key, rec] of this.map) {
      if (!rec.food) continue;
      rec.used += days / lifeDays(rec.food, placeOf(key));
      if (rec.used >= SPENT) {
        bad.push({ id: rec.food, count: rec.portions, key });
        // The portions stay in the glass as Rotten Food until the jar is broken.
        rec.rotten = rec.portions;
        rec.food = null; rec.portions = 0; rec.used = 0;
      }
    }
    return bad;
  }

  /** Forgets jars whose block is gone (`stands(key)` false). */
  prune(stands) {
    for (const key of [...this.map.keys()]) if (!stands(key)) this.map.delete(key);
  }

  toJSON() {
    return [...this.map].map(([key, r]) => ({
      key,
      ...(r.food ? { food: r.food, portions: r.portions, ...(r.used > 0 ? { used: Math.round(r.used * 1e4) / 1e4 } : {}) } : {}),
      ...(r.rotten > 0 ? { rotten: r.rotten } : {}),
    }));
  }

  loadJSON(list) {
    this.map.clear();
    for (const j of Array.isArray(list) ? list : []) {
      if (typeof j?.key !== 'string') continue;
      const food = typeof j.food === 'string' && ITEMS_BY_ID.get(j.food)?.kind === 'food' && !jarOf(j.food) ? j.food : null;
      const portions = Math.min(JAR_PORTIONS, Math.max(0, Math.floor(Number(j.portions) || 0)));
      const rec = this.put(j.key, { food, portions, used: Math.min(1, Math.max(0, Number(j.used) || 0)) });
      const rotten = Math.min(JAR_PORTIONS, Math.max(0, Math.floor(Number(j.rotten) || 0)));
      if (rotten > 0 && !rec.food) rec.rotten = rotten;
    }
  }
}
