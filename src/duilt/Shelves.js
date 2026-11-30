import { ITEMS_BY_ID, isJar, JAR_PORTIONS } from '../config/items.js';
import { lifeDays } from '../config/food.js';
import { Inventory } from '../items/Inventory.js';
import { isJarItem } from './Jars.js';

/** FOOD-6: a Pantry Shelf holds 12 jars, 2 levels of 6. Slots 0 to 5 are the bottom level, 6 to 11 the top. */
export const SHELF_SLOTS = 12;
export const SHELF_LEVEL = 6;
const SPENT = 1 - 1e-9;

/**
 * The slots behind one Pantry Shelf (docs/design/food-keeping.md section 6). Takes only `jar` and
 * `jar_<food>`, one jar to a slot: a filled jar's count is its portions. A jar whose food went bad
 * stays on the shelf as an empty jar with `rotten` portions, the same rule as a placed jar (Jars.age);
 * taking it off gives the jar and its Rotten Food. `facing` is the left half's facing (blocks.js).
 */
export class Shelf extends Inventory {
  constructor({ bus = null, facing = 0 } = {}) {
    super({ slots: SHELF_SLOTS, bus });
    this.facing = facing;
  }

  roomFor(id, count = 1) {
    if (!isJarItem(id) || count <= 0) return 0;
    const free = this.slots.filter((s) => !s).length;
    return id === 'jar' ? Math.min(count, free) : free > 0 ? count : 0;
  }

  /** The jar goes in the first free spot, bottom level first. Returns how many did not fit. */
  add(id, count = 1, { used = 0 } = {}) {
    if (!isJarItem(id) || !(count > 0)) return count;
    let left = count;
    while (left > 0) {
      const i = this.firstEmpty();
      if (i === -1) break;
      const move = id === 'jar' ? 1 : Math.min(JAR_PORTIONS, left);
      this.slots[i] = { id, count: move, wear: 0, ...(used > 0 && id !== 'jar' ? { used: Math.min(1, used) } : {}) };
      left -= move;
    }
    if (left !== count) this.changed();
    return left;
  }

  /** One pass of the spoil clock; `place` is 'loose' or 'cellar'. Returns what went bad as [{ id, count }]. */
  age(days, place = 'loose') {
    if (!(days > 0)) return [];
    const bad = [];
    let touched = false;
    for (const slot of this.slots) {
      if (!slot || !isJar(slot.id)) continue;
      touched = true;
      const used = (slot.used ?? 0) + days / lifeDays(slot.id, place);
      if (used >= SPENT) {
        bad.push({ id: slot.id, count: slot.count });
        const rotten = slot.count;
        Object.keys(slot).forEach((k) => delete slot[k]);
        Object.assign(slot, { id: 'jar', count: 1, wear: 0, rotten });
      } else slot.used = used;
    }
    if (touched) this.changed();
    return bad;
  }

  /** A jar with rotten food takes the Rotten Food along; it moves only when the other side has room for both. */
  moveTo(other, index, max) {
    const slot = this.slots[index];
    if (!(slot?.rotten > 0)) return super.moveTo(other, index, max);
    if (!other || other === this) return 0;
    if (other.roomFor('jar', 1) < 1 || other.roomFor('rotten_food', slot.rotten) < slot.rotten) return 0;
    other.add('jar', 1);
    other.add('rotten_food', slot.rotten);
    this.slots[index] = null;
    this.changed();
    return 1;
  }

  /** Jars stay one to a slot, so a stack is never halved. */
  split() { return false; }

  /** In order of name, packed from the bottom level up. */
  sortSlots() {
    const name = (s) => ITEMS_BY_ID.get(s.id)?.name ?? s.id;
    const have = this.slots.filter(Boolean).sort((a, b) => name(a).localeCompare(name(b)) || b.count - a.count);
    const next = new Array(this.slots.length).fill(null);
    have.forEach((s, i) => { next[i] = s; });
    if (JSON.stringify(next) === JSON.stringify(this.slots)) return false;
    this.slots = next;
    this.changed();
    return true;
  }

  /** What breaking the shelf gives back, as [{ id, count, used }]: every jar, and any Rotten Food. */
  items() {
    const out = [];
    for (const s of this.slots) {
      if (!s) continue;
      out.push({ id: s.id, count: s.count, used: s.used ?? 0 });
      if (s.rotten > 0) out.push({ id: 'rotten_food', count: s.rotten, used: 0 });
    }
    return out;
  }

  toJSON() {
    const json = super.toJSON();
    json.slots.forEach((s, i) => { if (s && this.slots[i].rotten > 0) s.rotten = this.slots[i].rotten; });
    return json;
  }

  loadJSON(data) {
    super.loadJSON(data);
    this.slots = this.slots.slice(0, SHELF_SLOTS).map((s, i) => {
      if (!s || !isJarItem(s.id)) return null;
      const rotten = Math.min(JAR_PORTIONS, Math.max(0, Math.floor(Number(data?.slots?.[i]?.rotten) || 0)));
      return s.id === 'jar' ? { id: 'jar', count: 1, wear: 0, ...(rotten > 0 ? { rotten } : {}) } : s;
    });
    while (this.slots.length < SHELF_SLOTS) this.slots.push(null);
  }
}

/**
 * The Pantry Shelves standing in the world, keyed by the left half's "x,y,z" like chests.
 * Each key holds a Shelf.
 */
export class Shelves {
  constructor({ bus = null } = {}) {
    this.bus = bus;
    this.map = new Map();
  }

  get(key) { return this.map.get(key) ?? null; }

  /** The shelf at `key`, made on first asking. `facing` updates the one already there. */
  ensure(key, facing = 0) {
    let shelf = this.map.get(key);
    if (!shelf) { shelf = new Shelf({ bus: this.bus, facing }); this.map.set(key, shelf); }
    else shelf.facing = facing;
    return shelf;
  }

  /** Removes a shelf's record and returns it, or null. */
  take(key) {
    const shelf = this.map.get(key) ?? null;
    this.map.delete(key);
    return shelf;
  }

  /** Ages every shelf. `placeOf(key)` says 'loose' or 'cellar'. Returns what went bad as [{ id, count, key }]. */
  age(days, placeOf = () => 'loose') {
    const bad = [];
    for (const [key, shelf] of this.map) for (const b of shelf.age(days, placeOf(key))) bad.push({ ...b, key });
    return bad;
  }

  /** Forgets shelves whose block is gone (`stands(key)` false). */
  prune(stands) {
    for (const key of [...this.map.keys()]) if (!stands(key)) this.map.delete(key);
  }

  toJSON() {
    return [...this.map].map(([key, s]) => ({ key, facing: s.facing, ...s.toJSON() }));
  }

  loadJSON(list) {
    this.map.clear();
    for (const j of Array.isArray(list) ? list : []) {
      if (typeof j?.key !== 'string') continue;
      const shelf = new Shelf({ bus: this.bus, facing: (Number(j.facing) || 0) & 3 });
      shelf.loadJSON(j);
      this.map.set(j.key, shelf);
    }
  }
}
