// AGE-6: the fair on the game's side: opening its three games, the prize
// stall, a Sky Rocket sent up by hand, and the fireworks of a fair day. The
// rules are in config/fair.js and duilt/Fair.js. Every function runs with
// `this` set to the Game.
import { FireworkView } from '../render/FireworkView.js';
import { daylightAt } from '../render/DayCycle.js';
import { fairGame, isFairDay } from '../config/fair.js';
import { itemName } from '../config/items.js';
import { miniGames } from './miniGames.js';
import { handShell } from './GameStructures.js';

/** How near a Fairground you must be to see its fireworks. */
export const SHOW_REACH = 110;

/** One of the three games, on the building shell. It can be played again at once. */
export function startFairGame(structure, id) {
  const g = fairGame(id);
  if (!this.duilt || structure?.type !== 'fairground' || !g) return false;
  if (!structure.valid) return void this.ui.toast({ kind: 'xp', title: 'The Fairground is closed', body: 'Repair it first.' }), false;
  const games = miniGames(this, () => this.startFairGame(structure, id));
  if (!games) return false;
  const shell = handShell.call(this, games), opened = shell.open(games[g.module], structure);
  if (!opened.ok) { this.ui.toast({ kind: 'xp', title: opened.reason }); return false; }
  this.openMachine(shell, shell.round.anchor);
  return true;
}

/** The stall: tickets for a prize. */
export function buyPrize(id) {
  const d = this.duilt;
  if (!d) return { ok: false };
  const r = d.fair.buy(id, d.days, d.inventory);
  if (!r.ok) this.ui.toast({ kind: 'xp', title: 'No prize yet', body: r.reason });
  else { this.sound?.chime?.(); this.editedAt = Date.now(); this.ui.toast({ kind: 'challenge', title: itemName(id), body: 'From the prize stall' }); }
  return r;
}

/** One rocket from (x, y, z): it opens under a roof, or `top` blocks up. */
export function sendRocket(x, y, z, top = 20) {
  this.fireworkView ??= new FireworkView(this.scene);
  let room = 2;
  while (room < top && !this.world.isCollidable(Math.floor(x), Math.floor(y + room + 1), Math.floor(z))) room++;
  const up = this.fireworkView.launch(x, y, z, { top: room, onBurst: (at) => this.sound?.firework?.(at) });
  if (up) this.sound?.rocket?.({ x, z });
  return up;
}

/** Place with a Sky Rocket in hand: it goes up from the ground in front of you. */
export function launchRocket() {
  const d = this.duilt, p = this.player.position, look = this.player.lookDirection(), flat = Math.hypot(look.x, look.z) || 1;
  if (!d || !(d.inventory.endless || d.inventory.countOf('sky_rocket') > 0)) return false;
  if (!this.sendRocket(p.x + (look.x / flat) * 2, p.y + 0.3, p.z + (look.z / flat) * 2)) return false;
  if (!d.inventory.endless) d.inventory.remove('sky_rocket', 1);
  this.editedAt = Date.now();
  return true;
}

/** Each frame: what is in the sky, and on a fair day after dark a rocket every second or two over a Fairground near you. */
export function tickFair(dt, playing = true) {
  this.fireworkView?.update(dt);
  const d = this.duilt;
  if (!d || !playing || this.era === 'past') return;
  this.fairWait = (this.fairWait ?? 2) - dt;
  if (this.fairWait > 0) return;
  this.fairWait = 1 + Math.random() * 1.8;
  if (!isFairDay(d.days) || daylightAt(this.dayCycle?.time ?? 0.5).day > 0.3) return;
  const p = this.player.position;
  const at = d.structures.list().find((s) => s.type === 'fairground' && s.valid && Math.hypot((s.region.minX + s.region.maxX) / 2 - p.x, (s.region.minZ + s.region.maxZ) / 2 - p.z) < SHOW_REACH);
  if (!at) return;
  const r = at.region, spot = (a, b) => a + (b + 1 - a) * (0.2 + Math.random() * 0.6);
  this.sendRocket(spot(r.minX, r.maxX), r.maxY + 1, spot(r.minZ, r.maxZ), 14 + Math.random() * 10);
}
