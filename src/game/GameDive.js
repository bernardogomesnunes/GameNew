import { Breath } from '../duilt/Breath.js';
import { SeaFinds } from '../duilt/SeaFinds.js';
import { lootFor } from '../duilt/Loot.js';
import { SeaFindsView } from '../render/SeaFindsView.js';
import { ITEMS_BY_ID, itemName } from '../config/items.js';
import { eyeInWater } from './GameDeep.js';
import { DROWNED_DEPTHS, drownedSite } from '../world/drowned.js';

/**
 * Diving (FISH-3): your breath, what lies on the bed, and the Deepwater Orb
 * that ends the one and lights the other.
 */
const LOOK_S = 0.5, AFRESH_S = 12;
/** The orb's light, for LightManager. */
const ORB_LIGHT = { color: 0xa8f0ff, intensity: 4.5, distance: 26, decay: 1, y: 0 };
/** Tide Boots: this much faster through the water. */
const TIDE_SPEED = 1.6;

export const hasOrb = (d) => !!d && (d.inventory.has('deepwater_orb') || d.worn?.offhand?.id === 'deepwater_orb');

/** Every frame of play. `playing`: not paused, not at a panel. */
export function tickDive(dt, playing) {
  const d = this.duilt, p = this.player;
  if (!d || !p || !this.world?.endless || this.title) return void this.seaView?.clear();
  const eye = p.eyePosition(), under = eyeInWater(this.world, eye), orb = hasOrb(d);
  this.breath ??= new Breath();
  p.swimScale = ITEMS_BY_ID.get(d.worn?.feet?.id)?.set === 'tide' ? TIDE_SPEED : 1;
  this.dayCycle.clearWater = under && orb;
  this.orbLit = under && orb ? 1 : 0;
  if (playing) {
    const cost = this.breath.tick(dt, under && !d.sandbox, orb);
    if (cost) d.hurt(cost, 'breath');
    this.ui?.duiltUI?.renderBreath(d.sandbox || orb ? null : this.breath.bubbles(under));
    if (under && this.breath.left < 8 && !orb && !this.toldBreath) {
      this.toldBreath = true;
      this.ui?.toast({ kind: 'xp', title: 'You are running out of breath', body: 'Come up for air. A Deepwater Orb would let you stay.' });
    }
  }
  // What lies round you, looked for twice a second.
  this.seaLook = (this.seaLook ?? 0) - dt;
  this.seaAfresh = (this.seaAfresh ?? AFRESH_S) - dt;
  if (this.seaAfresh <= 0) { this.seaAfresh = AFRESH_S; d.sea.forget(); }
  this.seaView ??= new SeaFindsView(this.scene);
  if (this.seaLook <= 0) {
    this.seaLook = LOOK_S;
    const finds = d.sea.near(this.world, p.position.x, p.position.z, d.days), sign = finds.map((f) => f.key).join();
    if (sign !== this.seaSign) { this.seaSign = sign; this.seaView.set(finds); }
    this.seaNear = finds;
    if (under && this.world.gen?.depths >= DROWNED_DEPTHS) this.lookForCellar(p.position);
  }
  this.seaView.tick(dt, eye);
}

/** The first time you swim in under the library. */
export function lookForCellar(p) {
  const at = drownedSite(this.world.gen);
  if (at && p.y < at.y - 4 && Math.max(Math.abs(p.x - at.x), Math.abs(p.z - at.z)) < 26) this.tellMoment('first_drowned');
}

/** The clam or sunken chest you point at, or null. */
export function findTarget() {
  if (!this.seaNear?.length) return null;
  return SeaFinds.aimed(this.seaNear, this.player.eyePosition(), this.player.lookDirection());
}

/** Opens what you point at. Returns whether the press was spent on it. */
export function openFind() {
  const find = this.findTarget?.(), d = this.duilt;
  if (!find || !d) return false;
  if (!d.sea.shut(find, d.days)) return true;
  const kind = d.sea.take(find, d.days);
  this.digTarget = null;
  const gives = kind === 'chest' ? lootFor('sunken', Math.floor(find.x), find.y, Math.floor(find.z), this.world.gen?.seed ?? 0) : kind === 'pearl' ? { pearl: 1 } : { bone_meal: 1 };
  const got = d.collect(gives), line = Object.entries(got).filter(([, n]) => n > 0).map(([id, n]) => `+${n} ${itemName(id)}`).join(', ');
  if (kind === 'chest') { this.sound?.chest?.(); } else { this.sound?.lift?.(); this.seaView.show(find, this.player.eyePosition()); }
  this.ui?.toast({ kind: kind === 'clam' ? 'xp' : 'challenge',
    title: kind === 'chest' ? 'A sunken chest' : kind === 'pearl' ? 'A pearl!' : 'An empty clam',
    body: line || (d.sandbox ? undefined : 'Your bag is full') });
  if (kind === 'pearl') this.tellMoment('first_pearl');
  this.editedAt = Date.now();
  this.seaLook = 0;
  return true;
}

/** The orb's light under water, or null (carriedLight). */
export function orbLight() {
  if (!this.orbLit) return null;
  const p = this.player.eyePosition(), d = this.player.lookDirection();
  return { x: p.x + d.x * 0.8 - 0.5, y: p.y, z: p.z + d.z * 0.8 - 0.5, light: ORB_LIGHT, strength: 1 };
}
