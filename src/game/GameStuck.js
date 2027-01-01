import { inPast } from '../world/past.js';
import { inFuture } from '../world/future.js';
import { compass } from '../world/Wanderers.js';
import { wayOut, setDown } from '../world/wayOut.js';

/**
 * PLAY-38: "I am stuck", in the menu. Outside your border nothing can be dug
 * or placed, so a hole with no way out kept you until you starved. Where there
 * is a way, it says which way. Where there is none, it puts you on the grass
 * above. Bound to Game, as the other files here.
 */

/** Whether the menu offers it: on foot, in the open world, off your own land. */
export function canBeStuck() {
  const d = this.duilt, p = this.player?.position, mid = this.world?.centreX ?? 0;
  return !!(d && !d.sandbox && p && this.world.endless && !this.title && !this.floors && !this.peerSession && !this.riding && !this.driving
    && !d.territory.contains(p.x, p.z) && !inPast(p.x, mid) && !inFuture(p.x, mid));
}

/** Nothing to walk, jump or swim to from here. Asked on every blow at a block off your land, so an answer holds for 3 seconds. */
export function trapped(now = performance.now()) {
  if (!this.canBeStuck()) return false;
  if (!(now - this.trappedLook?.at < 3000)) this.trappedLook = { at: now, is: !wayOut(this.world, this.player.position).out };
  return this.trappedLook.is;
}

export function climbOut() {
  if (!this.canBeStuck()) return false;
  const p = this.player.position, way = wayOut(this.world, p);
  if (way.out) {
    this.ui?.toast({ kind: 'xp', title: 'There is a way out', body: `Start to the ${compass(way.first[0] + 0.5 - p.x, way.first[2] + 0.5 - p.z)}.`, duration: 8000 });
    return false;
  }
  const to = setDown(this.world, p, way.seen);
  if (!to) {
    this.ui?.toast({ kind: 'xp', title: 'No open ground near here', body: 'Move a little way and try again.' });
    return false;
  }
  this.player.teleport(to.x, to.y + 0.05, to.z);
  this.editedAt = Date.now();
  this.ui?.toast({ kind: 'xp', title: 'You climbed out', body: 'There was no way on from down there.', duration: 6000 });
  return true;
}
