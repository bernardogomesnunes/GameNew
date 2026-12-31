// PAST-2: what the Future sends home, in the running game. Stepping through a
// pair of teleport pads, the Recall, Slow Time and Shrink potions, and Iris's
// stall. Each function runs with `this` set to the Game.
import { AIR, TELEPORT_PAD, STEEL_PANEL, NEON_CYAN, NEON_PINK, TINTED_GLASS, FUTURE_LAMP } from '../config/blocks.js';
import { SLOW_TIME, SHRUNK } from '../config/potions.js';
import { inPast } from '../world/past.js';
import { inFuture, futureArrival, FUTURE_GROUND } from '../world/future.js';
import { LightBeam } from '../render/LightBeam.js';

/** Seconds you stand on a pad before it takes you. */
export const PAD_CHARGE = 1.1;
/** How long the light stays about you where you come out. */
const AFTERGLOW = 0.8;

/** The part of a second the world around you moves in one of yours: 1, or less under Slow Time. */
export function worldPace() { return this.duilt?.boosted('p_slow') ? SLOW_TIME : 1; }

/** Each frame: how big you are. Under Shrink you stay small until there is room to stand up. */
export function tickSize(dt) {
  const d = this.duilt, p = this.player;
  if (!d) return;
  document.body.classList.toggle('slow-time', !!d.boosted('p_slow'));
  const want = d.boosted('p_small') ? SHRUNK : 1;
  if (p.size === want) return;
  const next = want < p.size ? Math.max(want, p.size - dt * 1.6) : Math.min(want, p.size + dt * 1.6);
  if (next > p.size && !p.fitsAt(next)) return;
  p.size = next;
}

/** Each frame: whether you stand on a pad, and the light that gathers before it takes you. */
export function tickPads(dt) {
  const d = this.duilt;
  if (!d) return;
  // From inside, the light would hide the world: under half of it, seen with your own eyes.
  const dim = (this.player.view ?? 'first') === 'first' ? 0.4 : 1;
  if (this.padGlow > 0) {
    this.padGlow -= dt;
    this.padBeam.show(dt, { ...this.padAt, strength: dim * Math.max(0, this.padGlow / AFTERGLOW) });
    if (this.padGlow <= 0) this.padBeam.hide();
  }
  if (!d.pads.list.length) return;
  const p = this.player.position, pad = d.pads.under(p.x, p.y, p.z);
  if (!pad) {
    if (this.padFor > 0 && !(this.padGlow > 0)) this.padBeam?.hide();
    this.padFor = 0; this.padSpent = false;
    return;
  }
  if (this.padSpent || this.tug || this.riding || this.sleeping) return;
  const to = d.pads.other(pad);
  if (!to) {
    this.padSpent = true;
    return void this.ui.toast({ kind: 'xp', title: 'This pad waits for another', body: 'Set down a second Teleport Pad: at home, at your camp in the Past or in the Future\'s plaza.' });
  }
  if (!(this.padFor > 0)) this.sound?.lift?.();
  this.padFor = (this.padFor ?? 0) + dt;
  this.padBeam ??= new LightBeam(this.scene);
  this.padBeam.show(dt, { x: pad.x + 0.5, y: pad.y + 0.1, z: pad.z + 0.5, width: 0.92, height: 3.4, strength: dim * Math.min(1, this.padFor / PAD_CHARGE) });
  if (this.padFor >= PAD_CHARGE) this.stepThrough(pad, to);
}

/** From one pad to the other, your following animals with you. */
export function stepThrough(from, to) {
  const d = this.duilt;
  const at = { x: to.x + 0.5, y: to.y + 0.13, z: to.z + 0.5 };
  this.goTo(at, { x: from.x + 0.5, y: from.y + 0.13, z: from.z + 0.5 });
  this.padFor = 0;
  // Gone while you were away: you are there all the same, and that pad waits again.
  if (this.world.getBlock(to.x, to.y, to.z) !== TELEPORT_PAD) d.pads.remove(to.x, to.y, to.z);
  this.padSpent = true;
  this.padGlow = AFTERGLOW;
  this.padAt = { x: at.x, y: at.y, z: at.z, width: 0.92, height: 3.4 };
  this.editedAt = Date.now();
}

/**
 * Takes you to `at` whichever time it is in, and keeps the time machine's own
 * way home right: gone out by pad, the machine there brings you back to
 * `from`; come home by pad or potion, no trip is left open.
 */
export function goTo(at, from = null) {
  const d = this.duilt, gen = this.world.gen, cx = this.world.centreX, p = this.player.position;
  const away = (x) => inPast(x, cx) || inFuture(x, cx);
  if (away(at.x)) { if (!away(p.x) && from) d.time.back = { ...from }; } else d.time.back = null;
  if (this.wanderers && !inFuture(at.x, cx)) this.wanderers.list = this.wanderers.list.filter((q) => q.landmark?.kind !== 'future');
  this.stopRide?.();
  this.bringPack(p, at);
  // One on your rope comes too.
  if (this.led) { this.led.x = at.x + 1.5; this.led.y = at.y; this.led.z = at.z + 1.5; }
  this.player.teleport?.(at.x, at.y, at.z) ?? p.set(at.x, at.y, at.z);
  this.player.velocity?.set?.(0, 0, 0);
  if (gen && inFuture(at.x, cx) && !this.wanderers?.list.some((q) => q.landmark?.kind === 'future')) this.peopleTheFuture(futureArrival(gen.biomes.centreX, gen.biomes.centreZ), FUTURE_GROUND);
}

/** The Recall potion: home at once, from wherever you are. Returns why not, or null. */
export function recallRefuses() {
  if (this.duilt?.cube.inside) return 'The cube holds you. Only its Way Out leads home.';
  if (this.floors) return 'You are too deep for it. Leave by the way out first.'; // END-3
  if (this.tug) return 'Let go of the rope first.';
  return null;
}
export function recallHome() {
  const home = this.respawnPoint({ home: true });
  this.goTo({ x: home.x, y: home.y + 0.05, z: home.z });
  this.padBeam ??= new LightBeam(this.scene);
  this.padGlow = AFTERGLOW;
  this.padAt = { x: home.x, y: home.y, z: home.z, width: 1.1, height: 4 };
  this.sound?.lift?.();
  this.editedAt = Date.now();
}

/**
 * Iris's stall on the Future's plaza, set down where nothing stands: a steel
 * counter with neon in it, a glass roof on two posts and a lamp.
 */
export function futureStall(at, y) {
  const x0 = at.x - 6, z0 = at.z - 5, cells = [];
  for (let k = 0; k < 4; k++) cells.push([k, 0, 1, k === 1 || k === 2 ? NEON_CYAN : STEEL_PANEL], [k, 3, 0, TINTED_GLASS], [k, 3, 1, k === 0 || k === 3 ? NEON_PINK : TINTED_GLASS]);
  for (const k of [0, 3]) for (let h = 1; h < 3; h++) cells.push([k, h, 1, STEEL_PANEL]);
  cells.push([0, 0, 0, STEEL_PANEL], [3, 0, 0, STEEL_PANEL], [3, 1, 0, FUTURE_LAMP]);
  for (const [dx, dy, dz, block] of cells) if (this.world.getBlock(x0 + dx, y + dy, z0 + dz) === AIR) this.world.setBlock(x0 + dx, y + dy, z0 + dz, block);
  this.remeshDirty();
  return { x: x0 + 2, y, z: z0 + 0.5 };
}
