import { LairView } from '../render/LairView.js';
import { LairBar } from '../ui/LairBar.js';
import { Ear } from '../duilt/Lairs.js';
import { bed, isAwake, rouse } from '../world/CaveBeast.js';
import { groundBy, lairsNear } from '../world/lairs.js';
import { compass } from '../world/Wanderers.js';
import { BEAST, CRYSTALS, EAR } from '../config/lairs.js';
import { MOBS_BY_ID } from '../config/mobs.js';
import { itemName } from '../config/items.js';

/**
 * AGE-7: the beasts that sleep on Sunstone and Nightstone in the great caves,
 * and the Climbing Claws made from theirs.
 */
const LOOK_S = 0.5;
/** A beast is put in its nest this near, and heard snoring from this far. */
const BRING = 74, SNORE = 46, SNORE_S = 3.6;
/** How near and how straight on you point at a crystal to take it. */
const REACH = 4.4, AIM = 0.955;
const GLOW = { sun: { color: 0xffc860, intensity: 6, distance: 19, decay: 1, y: 1.9 }, night: { color: 0xa892ff, intensity: 7, distance: 19, decay: 1, y: 1.9 } };
const TYPE = { sun: 'sunback', night: 'nightback' };

/** Every frame of play. */
export function tickLairs(dt, playing) {
  const d = this.duilt, p = this.player?.position, gen = this.world?.gen;
  if (!d || !p || !this.mobs || !this.world.endless || !(gen?.depths > 0 || this.floors) || this.title || this.showcase) return void this.leaveLairs();
  this.player.canCling = () => holdsClaws(this);
  this.mobs.onBeast ??= (m, what) => this.beastDid(m, what);
  this.mobs.inAir ??= () => !this.player.grounded && !this.player.swimming;
  this.lairView ??= new LairView(this.scene);
  this.lairLook = (this.lairLook ?? 0) - dt;
  if (this.lairLook <= 0) { this.lairLook = LOOK_S; this.lookForLairs(p, gen); }
  const beasts = this.lairBeasts;
  for (const m of beasts) if (m.dead) { this.lairLook = 0; break; }
  this.lairView.update(this.closeUp?.active ? [] : beasts.filter((m) => !m.dead), dt, this.lairEar?.stirring > 0 ? this.lairHeard : null);
  if (playing) this.listenedTo(dt, p); else this.lairBar?.hide();
}

/** Away from the caves, or out of the world: nothing of theirs is left. */
export function leaveLairs() {
  if (!this.lairSign && !this.lairBar?.on) return;
  this.lairSign = null; this.lairBeasts = []; this.lairNests = []; this.lairEar = null; this.lairHeard = null;
  this.lairView?.clear(); this.lairBar?.hide();
  if (this.world?.lights) for (const k of [...this.world.lights.keys()]) if (String(k).startsWith('lair:')) this.world.lights.delete(k);
}

/** Which nests are near, what is left in them, and a beast asleep in each that should have one. */
export function lookForLairs(p, gen) {
  const d = this.duilt, nests = [], lights = this.world.lights, was = this.lairNests ?? [];
  if (!this.floors && p.y < gen.height - 40) for (const lair of lairsNear(gen, p.x, p.z)) {
    if (p.y > lair.roof + 14) continue;
    const at = d.lairs.spot(this.world, lair);
    if (!at || !this.world.hasChunk(Math.floor(at.x) >> 4, Math.floor(at.z) >> 4)) continue;
    const crystals = d.lairs.crystals(lair, at, gen.seed, d.days).map((c) => ({ ...c, y: groundBy(this.world, c.x, c.y, c.z) })), beaten = d.lairs.state(lair.key, d.days).beaten;
    nests.push({ ...at, key: lair.key, kind: lair.kind, crystals, beaten });
    if (!beaten && Math.hypot(at.x - p.x, at.z - p.z) < BRING && !this.mobs.list.some((m) => m.lair === lair.key)) {
      const m = bed(this.mobs.make(MOBS_BY_ID.get(TYPE[lair.kind]), at.x, at.y, at.z), at);
      m.lair = lair.key;
      this.mobs.list.push(m);
    }
  }
  for (const n of was) if (!nests.some((x) => x.key === n.key)) lights?.delete(`lair:${n.key}`);
  for (const n of nests) {
    // The more crystals, the more light.
    if (n.crystals.length) lights?.set(`lair:${n.key}`, { x: n.x - 0.5, y: n.y, z: n.z - 0.5, light: { ...GLOW[n.kind], intensity: GLOW[n.kind].intensity * (0.4 + 0.6 * n.crystals.length / CRYSTALS) } });
    else lights?.delete(`lair:${n.key}`);
  }
  this.lairNests = nests;
  this.lairBeasts = this.mobs.list.filter((m) => m.lair && !m.dead);
  const sign = `:${nests.map((n) => `${n.key}/${n.crystals.map((c) => c.i).join('')}`).join()}`;
  if (sign !== this.lairSign) { this.lairSign = sign; this.lairView.set(nests, (x, y, z) => groundBy(this.world, x, y, z)); }
}

/** What the nearest sleeping beast hears of you, its snoring, and the bar that shows how near it is to waking. */
export function listenedTo(dt, p) {
  const d = this.duilt;
  let near = null, dist = SNORE;
  for (const m of this.lairBeasts) {
    const far = Math.hypot(m.x - p.x, m.z - p.z);
    if (m.mood === 'sleep' && !(m.dying > 0) && far < dist && Math.abs(m.y - p.y) < 22) { near = m; dist = far; }
  }
  if (near !== this.lairHeard) { this.lairHeard = near; this.lairEar = near ? new Ear() : null; }
  if (!near) return void this.lairBar?.hide();
  this.snoreIn = (this.snoreIn ?? 0) - dt;
  if (this.snoreIn <= 0 && !(this.lairEar.stirring > 0)) { this.snoreIn = SNORE_S; this.sound?.snore?.({ x: near.x, z: near.z }); }
  this.heardLairs ??= new Set();
  if (!this.heardLairs.has(near.lair)) {
    this.heardLairs.add(near.lair);
    this.ui?.toast({ kind: 'challenge', title: 'Something big is snoring', body: `It comes from the ${compass(near.x - p.x, near.z - p.z)}.`, duration: 7000 });
  }
  if (dist > EAR.near || Math.abs(near.y - p.y) > 7) return void this.lairBar?.hide();
  this.tellMoment('first_lair');
  if (d.sandbox || this.mobs.unseen?.() || this.player.flying) return void this.lairBar?.hide();
  const q = this.player, v = Math.hypot(q.velocity.x, q.velocity.z), landed = q.grounded && this.lairAir;
  this.lairAir = !q.grounded;
  if (landed && dist < EAR.near * 0.8) this.lairEar.hears(EAR.land);
  const how = v < 0.4 && q.grounded ? 'still' : q.sneaking ? 'sneak' : v > 5 ? 'run' : 'walk', was = this.lairEar.stirring;
  const says = this.lairEar.tick(dt, how, dist);
  if (says === 'stirs') this.sound?.sniff?.({ x: near.x, z: near.z });
  this.lairBar ??= new LairBar({ root: this.uiRoot });
  this.lairBar.show(this.lairEar.level, this.lairEar.stirring > 0 || was > 0 ? 'stirs' : dist < 7 ? 'near' : 'far', MOBS_BY_ID.get(near.type).name);
  if (says === 'woke') this.wakeBeast(near);
}

export function wakeBeast(m) {
  if (!rouse(this.mobs, m)) return false;
  this.lairBar?.hide();
  this.lairHeard = null; this.lairEar = null;
  return true;
}

/** A block of yours dug or set down near a sleeping beast. */
export function lairNoise(x, z) {
  const m = this.lairHeard;
  if (m && this.lairEar && !this.duilt?.sandbox && !this.mobs.unseen?.() && Math.hypot(m.x - x, m.z - z) < EAR.near && this.lairEar.hears(EAR.dug)) this.wakeBeast(m);
}

/** The crystal you point at, or null. None can be had while its beast is up. */
export function crystalTarget() {
  if (!this.lairNests?.length) return null;
  const eye = this.player.eyePosition(), dir = this.player.lookDirection();
  let best = null, most = AIM;
  for (const n of this.lairNests) {
    if (Math.hypot(n.x - eye.x, n.z - eye.z) > REACH + 3 || this.lairBeasts.some((m) => m.lair === n.key && isAwake(m) && !(m.dying > 0))) continue;
    for (const c of n.crystals) {
      const dx = c.x - eye.x, dy = c.y + 0.4 - eye.y, dz = c.z - eye.z, d = Math.hypot(dx, dy, dz);
      if (d > REACH) continue;
      const on = (dx * dir.x + dy * dir.y + dz * dir.z) / (d || 1) + Math.max(0, 2 - d) * 0.05;
      if (on > most) { most = on; best = { ...c, kind: n.kind, beaten: n.beaten }; }
    }
  }
  return best;
}

/** Breaks off the crystal you point at. Returns whether the press was spent on it. */
export function takeCrystal() {
  const c = this.crystalTarget?.(), d = this.duilt;
  if (!c || !d) return false;
  this.digTarget = null;
  const id = c.kind === 'sun' ? 'sunstone' : 'nightstone';
  if (!d.sandbox && d.inventory.roomFor(id, 1) < 1) { this.ui?.toast({ kind: 'xp', title: 'Your bag is full' }); return true; }
  const n = d.lairs.take(c.lair.key, c.i, d.days), got = d.collect({ [id]: 1 });
  this.hitFx?.play({ fx: 'crack', color: GLOW[c.kind].color, silent: true, scale: 0.4, at: { x: c.x, y: c.y + 0.5, z: c.z } });
  this.sound?.crystal?.();
  const m = this.lairBeasts.find((b) => b.lair === c.lair.key && b.mood === 'sleep' && !(b.dying > 0));
  this.ui?.toast({ kind: 'challenge', title: Object.values(got).some((v) => v > 0) ? `+1 ${itemName(id)}` : itemName(id), body: m && n < CRYSTALS ? 'It turned over in its sleep. Let it settle before the next one.' : undefined });
  if (m && !d.sandbox && !this.mobs.unseen?.()) {
    if (this.lairEar && this.lairHeard === m && this.lairEar.hears(EAR.taken)) this.wakeBeast(m);
    else if (n >= CRYSTALS) { d.quietHands = true; this.gamification?.checkAchievements(null); }
  }
  this.editedAt = Date.now();
  this.lairLook = 0;
  return true;
}

/** Something a beast did (world/CaveBeast.js): its sounds, the dust, and its lair when it falls. */
export function beastDid(m, what) {
  const at = { x: m.x, z: m.z }, far = Math.hypot(m.x - this.player.position.x, m.z - this.player.position.z), ahead = { x: m.x + Math.sin(m.facing) * 1.6, y: m.y, z: m.z + Math.cos(m.facing) * 1.6 };
  const push = (k) => { if (far < 14) this.pushCamera?.(k); };
  if (what === 'roar') {
    this.sound?.roar?.(at); push(0.12);
    this.lairBar?.hide();
    if (!this.toldBeast && m.lair !== 'floor') { this.toldBeast = true; this.ui?.toast({ kind: 'challenge', title: `The ${MOBS_BY_ID.get(m.type).name} is awake`, body: 'Its hide stops most of a blow. Step aside when it charges, so it runs into the rock. Then hit it.', duration: 9000 }); }
  } else if (what === 'swipe' || what === 'miss') { this.lairView?.swiped(); this.sound?.swing?.(at); }
  else if (what === 'charge') this.sound?.gallop?.(at);
  else if (what === 'crash') { this.fightView?.slam({ x: ahead.x, y: ahead.y, z: ahead.z }, 2.6); this.sound?.slam?.(); this.sound?.rumble?.(); push(0.14); }
  else if (what === 'stomp') { this.fightView?.slam(m, BEAST.stomp.reach); this.sound?.slam?.(); push(0.12); }
  else if (what === 'hide') this.spark?.(m, 0xc8c0b0, 'chip');
  else if (what === 'asleep') { this.lairLook = 0; }
  else if (what === 'fell') { if (m.lair !== 'floor') this.duilt?.lairs.beat(m.lair, this.duilt.days); this.sound?.roar?.(at, 0.7); this.lairLook = 0; this.editedAt = Date.now(); }
}

/** Climbing Claws in your hand, or on your left one. */
export function holdsClaws(game) {
  const d = game.duilt;
  return !!d && (game.selectedItemId === 'climbing_claws' || d.worn?.offhand?.id === 'climbing_claws') && !game.riding && !game.driving && !game.carting && !game.piloting;
}
