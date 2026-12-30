import { geyserOf, warmAt, wondersOf } from '../world/wonders.js';
import { daylightAt } from '../render/DayCycle.js';
import { GeyserView, COLUMN } from '../render/GeyserView.js';

/**
 * What the wonders do (LAND-3): the geyser that throws you up, and the warm water
 * that heals you. Where they stand is world/wonders.js. The bounce of a red
 * mushroom cap is the player's own (player/PlayerController.js).
 */

/** Seconds from one eruption to the next, how long one lasts, and how long the ground shakes before it. */
export const EVERY = 150, BLOWS = 8, WARNS = 4;
/** The speed that carries a player COLUMN blocks up against the player's own gravity. */
export const THROW = Math.sqrt(2 * 26 * COLUMN);
/** How far from a spring its steam and its geyser are drawn, and how near the sound of it is heard. */
const SEEN = 150, HEARD = 70;

/** How hard a geyser blows `t` seconds into its round: up in one second, down over the last two. */
export function powerAt(t) {
  if (t < 0 || t >= BLOWS) return 0;
  return Math.min(1, t / 0.9, (BLOWS - t) / 2);
}

/** Each frame. */
export function tickWonders(dt) {
  const form = this.world?.gen?.shaped, p = this.player?.position;
  this.inWarm = false;
  let near = null, best = SEEN;
  if (form?.wondrous && p) for (const w of wondersOf(form)) {
    const d = Math.hypot(w.x - p.x, w.z - p.z);
    if (w.kind === 'spring' && d < best) { best = d; near = w; }
  }
  if (!near) { this.geyserView?.update(null); return; }
  this.geyserView ??= new GeyserView(this.scene);
  const vent = geyserOf(near), clock = this.wonderClock = (this.wonderClock ?? 0) + dt;
  // The first minute at a spring has an eruption in it.
  const into = (clock + EVERY - 25) % EVERY, power = powerAt(into), was = this.geyserInto ?? into;
  this.geyserInto = into;
  if (into > EVERY - WARNS && was <= EVERY - WARNS && best < HEARD) {
    this.sound?.rumble?.();
    if (Math.hypot(vent.x - p.x, vent.z - p.z) < 30 && !this.geyserTold) {
      this.geyserTold = true;
      this.ui?.toast({ kind: 'challenge', title: 'The geyser is about to blow', body: 'Stand on it and it throws you up. You land softly' });
    }
  }
  if (was > into && best < HEARD) { this.sound?.boom?.({ x: vent.x, y: vent.y, z: vent.z }); this.sound?.splash?.(); }
  this.geyserView.update({ x: near.x + 0.5, z: near.z + 0.5, y: near.y + 1, vent, power }, clock, daylightAt(this.dayCycle.time).day ?? 1);
  if (power > 0.6 && !this.player.flying && Math.hypot(vent.x + 0.5 - p.x, vent.z + 0.5 - p.z) < 1.5 && p.y > vent.y - 3 && p.y < vent.y + 1.5) {
    this.player.throwUp(THROW);
    this.sound?.dash?.();
  }
  // Up to your knees or your neck in it, it heals.
  if (warmAt(form, Math.floor(p.x), Math.floor(p.z)) && p.y < near.y + 1 && this.player.isWaterAt(p.x, p.y + 0.1, p.z)) {
    this.inWarm = true;
    if (!this.warmTold) { this.warmTold = true; this.ui?.toast({ kind: 'xp', title: 'The water is warm', body: 'Rest in it and your hearts come back' }); }
  }
}
