import { PRACTICE_AGE, PRACTICE_IN, PRACTICE_LASTS, MARKS } from '../config/practice.js';

/**
 * AGE-9: where the practice stands (config/practice.js). Bookkeeping only: Game
 * (game/GamePractice.js) sends the Company out and tells this what they did.
 *
 *   idle     nothing on; `last` is the report of the one before
 *   called   the horn has sounded, and they set out in `t` seconds
 *   on       they are here, for `t` seconds so far
 *
 * `broke` is every block their ram knocked out, saved with the world: they
 * put it all back, even when you left in the middle.
 */
export class Practice {
  constructor() { this.runs = 0; this.marks = new Set(); this.last = null; this.broke = []; this.reset(); }

  reset() { this.stage = 'idle'; this.t = 0; this.robbed = []; this.hits = 0; this.down = false; }
  get on() { return this.stage !== 'idle'; }
  get all() { return MARKS.every((m) => this.marks.has(m.id)); }

  /** Why it can't be sounded now, or null. */
  refusal({ age, war, sandbox, battle }) {
    if (sandbox || battle || age < PRACTICE_AGE) return 'The Straw Company comes in Age 9.';
    if (this.on) return 'They are here already.';
    if (war?.stage === 'warned' || war?.stage === 'fighting') return 'Not now. The real ones are coming.';
    return null;
  }

  call() { if (this.on) return false; this.reset(); this.stage = 'called'; this.t = PRACTICE_IN; return true; }

  /** 'send' when they are due, 'late' when their time is up. */
  tick(dt) {
    if (this.stage === 'called') { this.t = Math.max(0, this.t - dt); return this.t > 0 ? null : 'send'; }
    if (this.stage === 'on') { this.t += dt; return this.t >= PRACTICE_LASTS ? 'late' : null; }
    return null;
  }
  sent() { this.stage = 'on'; this.t = 0; }

  /** Blocks the ram knocked out: [{ x, y, z, prev }]. `of` is the building's name, or null for a loose wall. */
  breaks(changes, of = null) { for (const c of changes) this.broke.push([c.x, c.y, c.z, c.prev]); this.hits += changes.length; this.hitOf ??= of; }
  robs(name) { this.robbed.push(name); }

  /**
   * Over. `left` is how many of them still stood. Returns the report:
   * { marks: { walls, stores, stood }, fresh: [first time ids], all (true the time the third is earned), ... }
   */
  finish(left) {
    const marks = { walls: !this.hits, stores: !this.robbed.length, stood: !this.down && !left };
    const had = this.all, fresh = MARKS.filter((m) => marks[m.id] && !this.marks.has(m.id)).map((m) => m.id);
    for (const id of fresh) this.marks.add(id);
    this.last = { marks, broke: this.hits, of: this.hitOf ?? null, robbed: this.robbed[0] ?? null, down: this.down, left };
    this.hitOf = null;
    this.runs++;
    this.reset();
    return { ...this.last, fresh, all: !had && this.all };
  }

  toJSON() {
    return { runs: this.runs, marks: [...this.marks], ...(this.last ? { last: this.last } : {}), ...(this.broke.length ? { broke: this.broke } : {}) };
  }

  loadJSON(d) {
    this.reset();
    this.runs = Math.max(0, Math.floor(Number(d?.runs) || 0));
    this.marks = new Set(MARKS.map((m) => m.id).filter((id) => Array.isArray(d?.marks) && d.marks.includes(id)));
    const l = d?.last, text = (v) => (typeof v === 'string' ? v.slice(0, 60) : null), n = (v) => Math.max(0, Math.floor(Number(v) || 0));
    this.last = l?.marks ? { marks: Object.fromEntries(MARKS.map((m) => [m.id, l.marks[m.id] === true])), broke: n(l.broke), of: text(l.of), robbed: text(l.robbed), down: l.down === true, left: n(l.left) } : null;
    this.broke = (Array.isArray(d?.broke) ? d.broke : []).filter((c) => Array.isArray(c) && c.length === 4 && c.every(Number.isInteger)).slice(0, 4000);
  }
}

/** What went wrong, and what to do about it, worst first. Nothing when it all held. */
export function practiceAdvice(r) {
  if (!r) return [];
  const out = [];
  if (!r.marks.walls) out.push(r.of ? `The ram broke blocks out of this: ${r.of}. It is slow. Meet it outside and break it first.` : 'The ram broke a wall. It is slow. Meet it outside and break it first.');
  if (!r.marks.stores) out.push(`They reached this: ${r.robbed}. Close that side with a wall, or post soldiers there.`);
  if (r.down) out.push('You went down. Step back as they swing, and eat before a fight.');
  else if (r.left) out.push(`${r.left} of them still stood at the end. Train more soldiers at the barracks.`);
  return out;
}
