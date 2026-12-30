import { FISH_BY_ID, FISH_REWARDS, fishFor, giantChance, giantOf, sizeOf } from '../config/fish.js';

/**
 * FISH-1: fishing with no picture. `Angling` is one cast from the float
 * leaving the rod to the fish in your hand; render/FishingView.js draws it and
 * game/GameFishing.js joins the two. `FishBook` is what you have caught.
 */

/** How long the float is in the air, how near the end of a fight the bank is. */
export const FLIGHT = 0.6;
/** Seconds the float stays under: the time to answer a bite. */
export const BITE = 0.95;
/** A run is shown this long before it starts, by a splash on the side it goes to. */
export const WARN = 0.42;
/** A line with no weight on it lets the fish shake the hook out after this long. */
export const SLACK = 2.6;
/** Tension the fish tires fastest in: the green part of the bar. */
export const GOOD = [0.25, 0.8];

/**
 * How each one fights. Its moves come in turn with a calm between:
 *   calm   how long it rests, [least, most] seconds
 *   moves  what it may do: how long, `heave` how fast the line tightens while
 *          you reel against it, `ease` how fast it slackens when you let go,
 *          `rest` how much strength it wins back a second while you let go
 */
const RUN = { long: [0.9, 1.6], heave: 1.35, ease: 0.08, rest: 0 };
const LEAP = { long: [0.7, 0.7], heave: 1.9, ease: 0.35, rest: 0 };
const DIVE = { long: [1.4, 2.2], heave: 0.8, ease: 0.25, rest: 0.05 };
const SULK = { long: [1.6, 2.6], heave: 0.2, ease: 0.45, rest: 0.05 };
export const MOVES = { run: RUN, leap: LEAP, dive: DIVE, sulk: SULK };
export const FIGHTS = {
  steady: { calm: [1.8, 2.8], moves: ['run'] },
  runner: { calm: [1.1, 2], moves: ['run', 'run', 'run', 'leap'] },
  leaper: { calm: [1.1, 1.9], moves: ['leap', 'leap', 'run'] },
  diver: { calm: [1.3, 2.2], moves: ['dive', 'dive', 'run'] },
  sulker: { calm: [1.2, 2], moves: ['sulk', 'sulk', 'run', 'dive'] },
  // FISH-2: a giant never does only one thing.
  giant_runner: { calm: [1.2, 2.1], moves: ['run', 'run', 'dive', 'leap'] },
  giant_leaper: { calm: [1.2, 2.1], moves: ['leap', 'leap', 'run', 'dive'] },
  giant_diver: { calm: [1.3, 2.2], moves: ['dive', 'dive', 'run', 'sulk'] },
  giant_sulker: { calm: [1.3, 2.2], moves: ['sulk', 'sulk', 'dive', 'run'] },
};

const between = ([lo, hi], rand) => lo + rand() * (hi - lo);

/** The tug of war. `step(dt, reeling)` gives what just happened: a move's name, 'warn', 'calm', 'caught', 'snapped', 'shaken' or null. */
export class Fight {
  constructor(fish, { rand = Math.random, size = 0.3, line = 1 } = {}) {
    this.style = FIGHTS[fish.fight];
    this.power = fish.power * (0.92 + size * 0.2) / line;
    this.tire = fish.tire * (0.85 + size * 0.5);
    this.rand = rand;
    this.tension = 0.2;
    this.tired = 0;
    this.slack = 0;
    this.move = 'calm';
    this.next = null;
    this.side = rand() < 0.5 ? -1 : 1;
    this.left = 1 + rand() * 0.5;
    this.over = null;
  }

  turn() {
    if (this.move === 'calm') {
      this.next = this.style.moves[Math.floor(this.rand() * this.style.moves.length)];
      this.side = this.rand() < 0.65 ? -this.side : this.side;
      this.move = 'warn'; this.left = WARN;
    } else if (this.move === 'warn') {
      this.move = this.next; this.left = between(MOVES[this.next].long, this.rand);
    } else {
      this.move = 'calm'; this.left = between(this.style.calm, this.rand);
    }
    return this.move;
  }

  step(dt, reeling) {
    if (this.over) return this.over;
    let said = null;
    this.left -= dt;
    if (this.left <= 0) said = this.turn();
    const m = MOVES[this.move];
    if (reeling) {
      this.tension += dt * (m ? m.heave * this.power : 0.27);
      const good = this.tension >= GOOD[0] && this.tension <= GOOD[1];
      this.tired += (dt / this.tire) * (m ? 0.5 : good ? 1.2 : 0.7);
    } else {
      this.tension = Math.max(0, this.tension - dt * (m ? m.ease : 0.55));
      // Running on a line that still pulls at it wears the fish out by itself.
      this.tired = Math.max(0, this.tired + dt * (m ? (m.rest ? -m.rest : this.tension > 0.1 ? 0.3 / this.tire : 0) : -0.02));
    }
    this.slack = this.tension <= 0.02 ? this.slack + dt : 0;
    if (this.tension >= 1) this.over = 'snapped';
    else if (this.tired >= 1) this.over = 'caught';
    else if (this.slack >= SLACK) this.over = 'shaken';
    return this.over ?? said;
  }
}

/** One cast. `where` is what `fishFor` reads: { water, night, rain }. */
export class Angling {
  constructor(where, { rand = Math.random, bite = 1, line = 1, pick = fishFor } = {}) {
    this.where = where; this.rand = rand; this.bite = bite; this.line = line; this.pick = pick;
    this.phase = 'fly';
    this.left = FLIGHT;
    this.age = 0; this.nudges = 0;
    this.fish = null; this.size = null; this.fight = null;
    this.over = null;
  }

  /** The next fish is on its way. */
  wait(least = 1.4, most = 4.5) {
    this.phase = 'wait'; this.fish = null; this.size = null;
    this.left = between([least, most], this.rand) / this.bite;
  }

  step(dt, reeling = false) {
    if (this.over) return null;
    this.age += dt;
    if (this.phase === 'fight') {
      const said = this.fight.step(dt, reeling);
      if (this.fight.over) { this.over = this.fight.over; this.phase = 'over'; }
      return said;
    }
    this.left -= dt;
    if (this.left > 0) return null;
    if (this.phase === 'fly') { this.wait(); return 'plop'; }
    if (this.phase === 'wait') {
      this.fish = this.pick(this.where, this.rand);
      this.size = sizeOf(this.fish, this.rand);
      this.phase = 'near';
      this.nudges = Math.floor(this.rand() * 3);
      this.left = 1.5 + this.rand() * 1.1; // it swims in and goes round the float once
      return 'near';
    }
    if (this.phase === 'near') {
      if (this.nudges > 0) { this.nudges--; this.left = 0.7 + this.rand() * 0.9; return 'nudge'; }
      this.phase = 'bite'; this.left = BITE;
      return 'bite';
    }
    this.wait(1.2, 3); // not answered: it got the bait, and another comes
    return 'missed';
  }

  /** Your hand on the rod: 'hooked', 'scared', 'in' (nothing there, the line comes home) or null. */
  strike() {
    if (this.phase === 'bite') {
      this.phase = 'fight';
      this.fight = new Fight(this.fish, { rand: this.rand, size: this.size.t, line: this.line });
      return 'hooked';
    }
    if (this.phase === 'near') { this.wait(2, 4); return 'scared'; }
    if (this.phase === 'wait') { this.over = 'in'; this.phase = 'over'; return 'in'; }
    return null;
  }
}

/** What you have caught: how many of each kind and the heaviest, and how long each giant has waited. */
export class FishBook {
  constructor() {
    this.kinds = new Map();
    this.since = new Map(); // giant id -> catches in its waters since it last came
    this.paid = 0;          // how many of FISH_REWARDS have been given
  }

  get caught() { let n = 0; for (const k of this.kinds.values()) n += k.n; return n; }

  /** Writes one down. `first` of its kind, or a `best` that beats the last. */
  note(id, kg, water = null) {
    const was = this.kinds.get(id), fish = FISH_BY_ID.get(id), giant = water && giantOf(water);
    this.kinds.set(id, { n: (was?.n ?? 0) + 1, kg: Math.max(was?.kg ?? 0, kg) });
    if (fish?.giant) this.since.set(id, 0);
    else if (giant) this.since.set(giant.id, (this.since.get(giant.id) ?? 0) + 1);
    return { first: !was, best: !!was && kg > was.kg };
  }

  /** The rewards reached since the last look, each once. */
  due() {
    const out = [];
    while (this.paid < FISH_REWARDS.length && this.kinds.size >= FISH_REWARDS[this.paid].at) out.push(FISH_REWARDS[this.paid++]);
    return out;
  }

  /** What to pick for a cast: the giant when it is its time and your hook will hold it, else what lives here. */
  picker(hook) {
    return (where, rand) => {
      const giant = giantOf(where.water);
      return giant && hook && rand() < giantChance(this.since.get(giant.id) ?? 0) ? giant : fishFor(where, rand);
    };
  }

  toJSON() {
    if (!this.kinds.size) return undefined;
    return { kinds: [...this.kinds].map(([id, k]) => [id, k.n, k.kg]), since: this.since.size ? [...this.since] : undefined, paid: this.paid || undefined };
  }

  loadJSON(data) {
    this.kinds.clear(); this.since.clear(); this.paid = 0;
    // The first saves with fish in them were the list alone.
    const rows = Array.isArray(data) ? data : data?.kinds;
    for (const [id, n, kg] of Array.isArray(rows) ? rows : []) {
      if (FISH_BY_ID.has(id) && n > 0 && Number.isFinite(kg)) this.kinds.set(id, { n: Math.floor(n), kg });
    }
    for (const [id, n] of Array.isArray(data?.since) ? data.since : []) if (FISH_BY_ID.get(id)?.giant && n >= 0) this.since.set(id, Math.floor(n));
    if (data?.paid > 0) this.paid = Math.min(FISH_REWARDS.length, Math.floor(data.paid));
  }
}
