import { pastArrival, inPast } from '../world/past.js';
import { BIOMES } from '../config/biomes.js';

/**
 * The camp in the Past, its rope and its amber (PAST-1). Asked for directly:
 * "I'm thinking catching dinosaurs and building something there like a small
 * settlement", then "how do u get amber".
 *
 * The square round the time machine there is yours to build on. Three
 * buildings stand on it and nowhere else (config/structures.js `era`). The
 * rules here touch neither the screen nor the page.
 */

/** The camp's half side: a square 48 blocks across, as big as a first settlement. */
export const CAMP_HALF = 24;

/** Where the machine stood in worlds that went to the Past before there was a camp: the arrival spot, moved along until the ground is dry. */
export function oldSpot(gen) {
  let at = pastArrival(gen.biomes.centreX, gen.biomes.centreZ);
  for (let i = 0; i < 40 && gen.waterLevelAt(at.x, at.z); i++) at = { x: at.x, z: at.z + 8 };
  return at;
}

/** How poor a camp the square round x, z would make: its rise and fall, 60 for each wet corner and up to 30 for too little jungle, where the logs and the amber are. */
export function campFault(gen, x, z) {
  let low = Infinity, high = -Infinity, wet = 0, jungle = 0;
  for (let dx = -CAMP_HALF; dx <= CAMP_HALF; dx += 8) {
    for (let dz = -CAMP_HALF; dz <= CAMP_HALF; dz += 8) {
      const h = gen.heightAt(x + dx, z + dz);
      low = Math.min(low, h); high = Math.max(high, h);
      if (gen.waterLevelAt(x + dx, z + dz)) wet++;
      if (BIOMES[gen.biomeIndexAt(x + dx, z + dz)]?.trees?.amber) jungle++;
    }
  }
  return high - low + wet * 60 + Math.max(0, 10 - jungle) * 3;
}

/** Where the machine in the Past stands: the flattest dry ground by the jungle within 360 blocks of the arrival spot. */
export function campSpot(gen) {
  const from = pastArrival(gen.biomes.centreX, gen.biomes.centreZ);
  let best = null, least = Infinity;
  for (let ring = 0; ring <= 9; ring++) {
    for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
      const at = { x: from.x + i * 40, z: from.z + j * 40 };
      const fault = campFault(gen, at.x, at.z) + ring * 0.5;
      if (fault < least) { least = fault; best = at; }
    }
    if (least <= 8) break;
  }
  return least < 60 ? best : oldSpot(gen);
}

/** The camp's land, as Territory.held takes it. */
export function campLand({ x, z }) {
  return { camp: true, minX: x - CAMP_HALF, maxX: x + CAMP_HALF - 1, minZ: z - CAMP_HALF, maxZ: z + CAMP_HALF - 1 };
}

/** Why a building may not stand at `x`: the camp's belong in the Past, all others at home. Or null. */
export function eraRefuses(spec, x, centreX = 0) {
  if (!spec || x == null) return null;
  const past = inPast(x, centreX);
  if (spec.era === 'past' && !past) return 'This only stands at your camp in the Past';
  if (spec.era !== 'past' && past) return 'Your camp in the Past takes a hut, a dinosaur pen and a lookout';
  return null;
}

// ---- amber ------------------------------------------------------------------

/** The most amber one dinosaur pen digs up in a real day (owner: "10 to 15 of anything"). */
export const AMBER_A_DAY = 12;

const realDay = (now) => Math.floor(now / 86400_000);

/** What a dinosaur pen may still dig up today, out of `n`. */
export function amberLeft(pen, n, now = Date.now()) {
  const dug = pen.dug?.day === realDay(now) ? pen.dug.n : 0;
  return Math.max(0, Math.min(n, AMBER_A_DAY - dug));
}

/** Notes `n` amber dug up by a pen today. */
export function noteAmber(pen, n, now = Date.now()) {
  const day = realDay(now);
  pen.dug = { day, n: (pen.dug?.day === day ? pen.dug.n : 0) + n };
}

// ---- the rope ---------------------------------------------------------------

/** How near a dinosaur must be for the loop to reach it, and how far the rope stretches. */
export const THROW = 9;
export const ROPE = 11;

/**
 * How each one fights the rope:
 *   tire   seconds of pulling while it is calm that wear it out
 *   buck   how long it bucks, [least, most] seconds
 *   calm   how long it is quiet between
 *   heave  how fast the rope wears while you pull against a buck, a second
 */
export const FIGHTS = {
  raptor: { tire: 4.5, buck: [0.7, 1.2], calm: [1.0, 1.8], heave: 0.75 },
  trike: { tire: 6, buck: [1.0, 1.6], calm: [1.3, 2.2], heave: 0.85 },
  longneck: { tire: 8, buck: [1.2, 2.0], calm: [1.6, 2.6], heave: 0.8 },
};

/** Letting the rope hang this long lets the animal slip it. */
const SLACK = 5;

/**
 * One tug. Hold to pull while it is calm, and ease off while it bucks: the
 * rope wears when you pull against a buck and rests when you let go.
 * `step(dt, pulling)` gives 'caught', 'snapped', 'slipped' or null.
 */
export class Tug {
  constructor(type, rand = Math.random) {
    this.fight = FIGHTS[type];
    this.rand = rand;
    this.tired = 0;
    this.strain = 0;
    this.slack = 0;
    this.bucking = false;
    this.left = this.span(this.fight.calm);
    this.over = null;
  }

  span([lo, hi]) { return lo + this.rand() * (hi - lo); }

  step(dt, pulling) {
    if (this.over) return this.over;
    this.left -= dt;
    if (this.left <= 0) {
      this.bucking = !this.bucking;
      this.left = this.span(this.bucking ? this.fight.buck : this.fight.calm);
    }
    if (pulling) {
      this.slack = 0;
      this.tired += (dt / this.fight.tire) * (this.bucking ? 0.35 : 1);
      this.strain += dt * (this.bucking ? this.fight.heave : 0.04);
    } else {
      this.slack += dt;
      this.strain = Math.max(0, this.strain - dt * 0.55);
      this.tired = Math.max(0, this.tired - dt * 0.03);
    }
    if (this.strain >= 1) this.over = 'snapped';
    else if (this.tired >= 1) this.over = 'caught';
    else if (this.slack >= SLACK) this.over = 'slipped';
    return this.over;
  }
}
