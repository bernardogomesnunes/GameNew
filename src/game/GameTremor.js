import { findWall, crackCells, closeCells } from '../world/tremor.js';
import { lessMotion } from './GameFight.js';

/**
 * When the ground shakes (UNDER-8), and what it does to you. The crack itself
 * is world/tremor.js.
 */

/** Seconds down in the great caves before the first, and between one and the next. */
const FIRST = 150, EVERY = [420, 780];
/** How long a crack stays open, and when it says it is about to close. */
export const OPEN_SECONDS = 240, WARN_SECONDS = 45;
/** Nothing closes on you: it waits until you are this far from it. */
const CLEAR = 7;

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const wayTo = (dx, dz) => WAYS[Math.round(Math.atan2(dx, -dz) / (Math.PI / 4) + 8) % 8];

/** Each frame: the shaking, and the clock of whatever is open. */
export function tickTremor(dt) {
  const d = this.duilt, p = this.player?.position;
  if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
  if (!d || !p || d.sandbox || this.peerSession?.role === 'guest') return;
  const t = d.tremor;
  if (t.cells) {
    t.left -= dt;
    if (!t.warned && t.left < WARN_SECONDS && t.left > 0) {
      t.warned = true;
      if (Math.hypot(p.x - t.cells[0].x, p.z - t.cells[0].z) < 60) this.ui?.toast({ kind: 'challenge', title: 'The crack is closing', body: `${WARN_SECONDS} seconds, and then it is rock again.` });
      this.sound?.stoneSlide?.();
    }
    if (t.left <= 0 && !t.cells.some((c) => Math.hypot(p.x - c.x - 0.5, p.y - c.y, p.z - c.z - 0.5) < CLEAR)) this.closeCrack();
    return;
  }
  // Only time spent down there counts, with your own hands free.
  if (!(this.deep > 0.98) || this.ui?.isAnyPanelOpen?.()) return;
  t.wait = (t.wait ?? FIRST) - dt;
  if (t.wait > 0) return;
  // No wall to split near here: the next look is in twenty seconds.
  t.wait = this.openCrack() ? EVERY[0] + Math.random() * (EVERY[1] - EVERY[0]) : 20;
}

/** Splits a wall near you. False when there is none that will do. */
export function openCrack(rand = Math.random) {
  const d = this.duilt, p = this.player.position;
  const wall = findWall(this.world, p, rand, (x, z) => d.territory.contains(x, z));
  if (!wall) return false;
  const cells = crackCells(this.world, wall, rand), changes = cells.map((c) => ({ x: c.x, y: c.y, z: c.z, prev: c.was, next: c.id }));
  for (const c of changes) this.world.setBlock(c.x, c.y, c.z, c.next);
  Object.assign(d.tremor, { cells, left: OPEN_SECONDS, warned: false });
  this.afterMove(changes, wall);
  this.sound?.rumble?.();
  this.shake = 2.6;
  const dx = wall.x - p.x, dz = wall.z - p.z;
  this.ui?.toast({ kind: 'challenge', title: 'The ground shakes', duration: 9000,
    body: `A wall has split open ${Math.max(5, Math.round(Math.hypot(dx, dz) / 5) * 5)} blocks to the ${wayTo(dx, dz)}. There is a rich seam in it, for four minutes.` });
  this.tellMoment?.('first_tremor');
  return true;
}

export function closeCrack() {
  const d = this.duilt, { cells } = d.tremor;
  const changes = closeCells(this.world, cells).map((c) => ({ ...c, prev: this.world.getBlock(c.x, c.y, c.z) }));
  for (const c of changes) this.world.setBlock(c.x, c.y, c.z, c.next);
  d.tremor.cells = null;
  if (changes.length) this.afterMove(changes, changes[0]);
}

/** How far the camera is thrown this frame, in blocks: [across, up]. Nothing with less motion asked for. */
export function shakeNow() {
  if (!(this.shake > 0) || lessMotion()) return null;
  const k = Math.min(1, this.shake / 1.6) * 0.09, t = performance.now() / 1000;
  return [Math.sin(t * 47) * k, Math.sin(t * 61 + 1) * k * 0.7];
}
