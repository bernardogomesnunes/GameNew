import { CRYSTALS, EAR, WHOLE_AFTER } from '../config/lairs.js';
import { lairSpot } from '../world/lairs.js';
import { hash01 } from '../world/ChunkGen.js';

/**
 * The lairs you have met (AGE-7), and what is left in each: which crystals are
 * gone, and since when. Saved with the world. A lair is whole again
 * WHOLE_AFTER days after you first took from it or beat its beast.
 */
export class Lairs {
  constructor() { this.spots = new Map(); this.left = new Map(); }

  /** Where a lair's beast sleeps, once its land is made. */
  spot(world, lair) {
    if (!this.spots.has(lair.key)) {
      const at = lairSpot(world, lair);
      if (at === null) return null;
      this.spots.set(lair.key, at);
    }
    return this.spots.get(lair.key) || null;
  }

  /** What is missing from a lair on this day: { taken: [crystals gone], beaten }. */
  state(key, day) {
    const s = this.left.get(key);
    if (s && day - s.day >= WHOLE_AFTER) { this.left.delete(key); return NEW; }
    return s ?? NEW;
  }

  change(key, day) {
    const s = this.state(key, day);
    if (s !== NEW) return s;
    const fresh = { day, taken: [], beaten: false };
    this.left.set(key, fresh);
    return fresh;
  }

  take(key, i, day) { const s = this.change(key, day); if (!s.taken.includes(i)) s.taken.push(i); return s.taken.length; }
  beat(key, day) { this.change(key, day).beaten = true; }

  /** The crystals of a lair still there: [{ key, lair, i, x, y, z, turn }], round its beast. */
  crystals(lair, at, seed, day) {
    const gone = this.state(lair.key, day).taken, out = [];
    for (let i = 0; i < CRYSTALS; i++) {
      if (gone.includes(i)) continue;
      const a = hash01(lair.gx, lair.gz, seed ^ 0x1a14) * Math.PI * 2 + (i + 0.5) * Math.PI * 2 / CRYSTALS;
      out.push({ key: `${lair.key}/${i}`, lair, i, x: at.x + Math.sin(a) * 2.1, y: at.y, z: at.z + Math.cos(a) * 2.1, turn: a });
    }
    return out;
  }

  toJSON() { return { spots: [...this.spots].filter(([, s]) => s).map(([k, s]) => [k, s.x, s.y, s.z]), left: [...this.left].map(([k, s]) => [k, s.day, s.taken, s.beaten ? 1 : 0]) }; }

  loadJSON(data) {
    const list = (v) => (Array.isArray(v) ? v : []).filter((e) => Array.isArray(e) && typeof e[0] === 'string');
    this.spots = new Map(list(data?.spots).filter((e) => [e[1], e[2], e[3]].every(Number.isFinite)).map(([k, x, y, z]) => [k, { x, y, z }]));
    this.left = new Map(list(data?.left).filter((e) => Number.isFinite(e[1])).map(([k, day, taken, beaten]) => [k, {
      day, beaten: !!beaten, taken: (Array.isArray(taken) ? taken : []).filter((i) => Number.isInteger(i) && i >= 0 && i < CRYSTALS) }]));
  }
}
const NEW = Object.freeze({ day: 0, taken: Object.freeze([]), beaten: false });

/**
 * What a sleeping beast has heard of you, 0 to 1. Pure sums: Game says how you
 * move and how far off you are, and gets back 'woke', 'stirs' or null.
 */
export class Ear {
  constructor(rand = Math.random) { this.rand = rand; this.level = 0; this.stirring = 0; this.stirIn = this.nextStir(); }

  nextStir() { return EAR.stirs[0] + this.rand() * (EAR.stirs[1] - EAR.stirs[0]); }

  /** @param how  'still' | 'sneak' | 'walk' | 'run' */
  tick(dt, how, dist) {
    const near = Math.max(0, Math.min(1, (EAR.near - dist) / (EAR.near - EAR.close)));
    const rate = EAR.loud[how];
    let says = null;
    if (near > 0.3) {
      if (this.stirring > 0) this.stirring -= dt;
      else if ((this.stirIn -= dt) <= 0) { this.stirIn = this.nextStir(); this.stirring = EAR.stir; says = 'stirs'; }
    } else this.stirring = 0;
    // The first moments of a stir are free: time to see it and stop.
    if (this.stirring > 0 && EAR.stir - this.stirring > EAR.notice && how !== 'still') this.level += EAR.stirred * dt;
    else this.level += rate > 0 ? rate * near * dt : rate * dt;
    this.level = Math.max(0, this.level);
    return this.level >= 1 ? 'woke' : says;
  }

  /** A crystal broken off, a block dug, a landing: heard at once. Returns whether that woke it. */
  hears(much) { this.level += much; return this.level >= 1; }
}
