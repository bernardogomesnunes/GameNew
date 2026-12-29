import { CHAINS, CHAIN_GRACE_MS, CHARGE, STAMINA, GUARD, SPECIAL, SPECIALS, STRIKE_MS } from '../config/fighting.js';

/**
 * Your side of a fight: where you are in a chain of blows, a blow being
 * charged, your guard, your stamina and your special move.
 *
 * Pure sums, no THREE and no Game: everything takes the time as `now` in ms.
 * game/GameFight.js asks it what a press comes to and does that to the world.
 */
export class Fight {
  constructor() {
    this.kind = 'hands';
    this.weapon = null;
    this.step = 0;            // the chain's next blow, 0..2
    this.waitMs = STRIKE_MS;  // the rest after the last blow
    this.struckAt = -Infinity;
    this.chargeFrom = null;   // when the blow being charged began
    this.spent = false;       // held past an empty bar: this hold only chains
    this.stamina = STAMINA.most;
    this.spentAt = -Infinity;
    this.guardFrom = null;    // when the guard went up; null is down
    this.raisedAt = -Infinity;
    this.canParry = false;
    this.openUntil = -Infinity;
    this.landedBlows = 0;
    this.landedAt = -Infinity;
  }

  /** What is in your hand now. Another weapon starts everything over but your stamina. */
  hold(id, kind) {
    if (id === this.weapon && kind === this.kind) return false;
    this.weapon = id;
    this.kind = kind;
    this.step = 0;
    this.waitMs = STRIKE_MS;
    this.chargeFrom = null;
    this.landedBlows = 0;
    return true;
  }

  // ---- the chain ----

  /** The rest after the last blow, next to the plain one of STRIKE_MS. */
  get pace() { return this.waitMs / STRIKE_MS; }

  /** A light blow thrown at `now`: { step, damage, knock, reach, sweep }. The caller has kept to the wait. */
  strike(now) {
    const chain = CHAINS[this.kind] ?? CHAINS.hands;
    if (now - this.struckAt > this.waitMs + CHAIN_GRACE_MS) this.step = 0;
    const step = this.step, last = step === chain.waits.length - 1;
    this.step = last ? 0 : step + 1;
    this.waitMs = chain.waits[step];
    this.struckAt = now;
    return { step, last, damage: chain.damage[step], knock: chain.knock[step], reach: chain.reach, sweep: last ? chain.sweep : null };
  }

  // ---- the charged blow ----

  canCharge(now) {
    return !!CHARGE[this.kind] && !this.spent && this.guardFrom == null && !this.open(now) && this.stamina >= CHARGE.stamina;
  }

  startCharge(now) {
    if (this.chargeFrom != null) return true;
    if (!this.canCharge(now)) return false;
    this.chargeFrom = now;
    return true;
  }

  /** How far the blow is charged, 0..1. */
  charged(now) {
    return this.chargeFrom == null ? 0 : Math.max(0, Math.min(1, (now - this.chargeFrom) / CHARGE.ms));
  }

  /** Held so long that it goes by itself, if there is anybody to go at. */
  overCharged(now) { return this.chargeFrom != null && now - this.chargeFrom >= CHARGE.tires; }

  dropCharge() { this.chargeFrom = null; }

  /** Let go at `now`: the heavy blow, or null when it was not ready. */
  release(now) {
    const full = this.charged(now) >= 1;
    this.chargeFrom = null;
    if (!full) return null;
    this.spend(CHARGE.stamina, now);
    if (this.stamina < CHARGE.stamina) this.spent = true;
    this.step = 0;
    this.struckAt = now;
    this.waitMs = CHARGE.rest;
    return { damage: CHARGE.damage, stagger: CHARGE.stagger, ...CHARGE[this.kind] };
  }

  /** The button came up: a new hold may charge again. */
  letGo() { this.spent = false; this.chargeFrom = null; }

  // ---- stamina ----

  has(cost) { return this.stamina >= cost; }

  spend(cost, now) {
    this.stamina = Math.max(0, this.stamina - cost);
    this.spentAt = now;
  }

  /** One frame: stamina comes back after a rest, never with the guard up; an old special runs out. */
  tick(now, dt) {
    if (this.stamina < STAMINA.most && this.guardFrom == null && now - this.spentAt >= STAMINA.rest) {
      this.stamina = Math.min(STAMINA.most, this.stamina + STAMINA.back * dt);
    }
    if (this.landedBlows > 0 && now - this.landedAt > SPECIAL.keep) this.landedBlows = 0;
  }

  // ---- the guard ----

  get guarding() { return this.guardFrom != null; }

  /** Whether you are thrown open: a guard broken, and no strength in your arms yet. */
  open(now) { return now < this.openUntil; }

  raise(now) {
    if (this.guardFrom != null) return true;
    if (this.open(now) || this.stamina <= 0) return false;
    this.canParry = now - this.raisedAt >= GUARD.again;
    this.guardFrom = this.raisedAt = now;
    this.chargeFrom = null;
    return true;
  }

  lower() { this.guardFrom = null; }

  /** Whether a blow now would be thrown back: the first moment of a raise, held or already let go. */
  parrying(now) { return this.canParry && now - this.raisedAt <= GUARD.parry && now >= this.raisedAt; }

  /**
   * A blow of `hits` half hearts comes at you. `stops` is the share your
   * shield turns, `block` how good a shield it is, `front` whether it comes
   * from where you look, `shot` an arrow or a bite nobody is thrown by.
   * Returns { how, hits }: 'none', 'parried', 'guarded' or 'broken', and what
   * is left of it.
   */
  blowComes(now, { hits, front, stops = GUARD.stopsOther, block = 0 }) {
    if (!front) return { how: 'none', hits };
    if (this.parrying(now)) return { how: 'parried', hits: 0 };
    if (this.guardFrom == null) return { how: 'none', hits };
    this.spend((GUARD.cost + GUARD.perHit * hits) * (1 - block), now);
    const left = Math.floor(hits * (1 - stops));
    if (this.stamina > 0) return { how: 'guarded', hits: left };
    this.guardFrom = null;
    this.canParry = false;
    this.openUntil = now + GUARD.open;
    return { how: 'broken', hits: left };
  }

  // ---- the special move ----

  get special() { return SPECIALS[this.kind] ?? null; }

  /** A blow of yours landed on somebody who fights: `n` more towards the special. */
  landed(now, n = 1) {
    this.landedBlows = Math.min(this.needed, this.landedBlows + n);
    this.landedAt = now;
  }

  get needed() { return this.kind === 'bow' || this.kind === 'wand' ? SPECIAL.bowBlows : SPECIAL.blows; }

  /** How full the special is, 0..1. */
  get full() { return this.landedBlows / this.needed; }

  /** The special goes, if it is full: what it is, and the bar is empty again. */
  useSpecial(now) {
    if (this.full < 1 || !this.special || this.open(now)) return null;
    this.landedBlows = 0;
    this.chargeFrom = null;
    this.guardFrom = null;
    this.step = 0;
    this.struckAt = now;
    this.waitMs = this.special.ms;
    return this.special;
  }
}
