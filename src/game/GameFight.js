// Your side of a fight by hand: the chain of blows, the charged blow, the
// guard, the special move, and what is seen, heard and felt of them. The sums
// are in duilt/Fight.js and the numbers in config/fighting.js; how those you
// fight swing back is in world/Wanderers.js. Every function runs with `this`
// set to the Game, which delegates to it. Nothing here runs at import time.
import { lateFile } from './lateFiles.js';
import { Fight } from '../duilt/Fight.js';
import { CHAINS, CHARGE, GUARD, STAMINA, SPECIAL, FEEL, weaponKind } from '../config/fighting.js';
import { ITEMS_BY_ID, itemName } from '../config/items.js';
import { WANDERERS } from '../config/wanderers.js';
import { MOBS_BY_ID } from '../config/mobs.js';
import { castVoxelRay } from '../interaction/VoxelRaycast.js';
import { SWORD_KNOCK } from '../world/bodies.js';
import { drawShot, FULL_DRAW_MS, BOLT_SPEED } from '../world/Arrows.js';
import { DODGE_TIME } from '../player/PlayerController.js';

/** A blow when there is no Fight to ask (a Game made for a test): one like every other. */
const PLAIN = { step: 0, last: false, damage: 1, knock: 1, reach: 7, sweep: null };
/** This near the hold's start, a charge counts from there: a press is a press. */
const PRESS_MS = 700;
/** How far off, and how far to the side (radians), a foe is in front of you for a charged blow. */
const AHEAD = 4.4, AHEAD_ANGLE = 0.55;
/** Nobody in front of you for this long, and a hold that was charging digs. */
const GONE_MS = 900;
/** Tips wait this long for one another. */
const TIP_EVERY_MS = 9000;
const SPARK = 0xffe9a8, STEEL = 0xdfe8f2, DUST = 0xb9a98c;

/** Less motion asked for, in the phone's or computer's own settings: the camera stays put. */
export const lessMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bigness = (m) => MOBS_BY_ID.get(m.type)?.body.l ?? 1;

// ---- a light blow ------------------------------------------------------------

/** The blow this press comes to: the chain's next (Fight.strike), with its swing in your hand. */
export function nextStrike(now) {
  const swing = this.fight?.strike(now) ?? PLAIN;
  this.handView?.strike?.(swing.step);
  this.avatarView?.strike?.(swing.step);
  return swing;
}

/** What a light blow does besides its damage: a spark, the third one's sweep, a tip. `blocked` hit a shield. */
export function struck(foe, swing, { blocked = false, person = true } = {}) {
  if (!this.fight) return;
  const now = performance.now();
  if (blocked) {
    this.spark(foe, STEEL, 'crack');
    this.sound?.guard?.({ x: foe.x, z: foe.z });
    this.fightTip('charge', { shield: true });
    return;
  }
  this.spark(foe, SPARK, swing.last ? 'crack' : 'chip');
  if (this.fightsBack(foe, person)) {
    this.fight.landed(now);
    this.tapped = (this.tapped ?? 0) + 1;
    if (this.tapped >= 4) this.fightTip('charge');
  }
  if (!swing.last) return;
  this.hitStop(FEEL.stop.third);
  this.pushCamera(FEEL.push.third);
  if (swing.sweep) this.sweepBlow(foe, swing.sweep, swing.damage, SWORD_KNOCK);
}

/** Whether `foe` is one a blow on fills the special: somebody, or something, that comes for you. */
export function fightsBack(foe, person = !foe?.type) {
  if (!foe) return false;
  if (!person) return !foe.owned && !foe.penId && !!(foe.chasing || foe.angryFor > 0);
  const spec = WANDERERS[foe.kind];
  return !!(spec?.hp && (spec.hits || spec.shoots) && !spec.flees && (foe.dead || this.wanderers?.hostileOf(foe)));
}

/** Everybody who is fighting you within `reach`, with how far off they are and how far to the side. */
export function foesRound(reach, arc = 360, except = null) {
  const at = this.player.position, yaw = this.player.yaw, half = (arc * Math.PI) / 360, out = [];
  const look = (foe, person, size) => {
    if (foe === except || Math.abs(foe.y - at.y) > 3) return;
    const dx = foe.x - at.x, dz = foe.z - at.z, d = Math.max(0, Math.hypot(dx, dz) - size);
    if (d > reach || !this.fightsBack(foe, person)) return;
    const side = d < 0.6 ? 0 : Math.abs(turn(Math.atan2(-dx, -dz) - yaw));
    if (side <= half) out.push({ foe, person, d, side });
  };
  for (const p of this.wanderers?.list ?? []) if (!p.dead && !p.still) look(p, true, 0);
  for (const m of this.mobs?.list ?? []) if (!m.dead && !(m.dying > 0)) look(m, false, bigness(m) / 2);
  return out.sort((a, b) => a.d - b.d);
}

/** The third blow of a chain carrying on into whoever else stands there. */
export function sweepBlow(main, sweep, damage, knock) {
  let left = sweep.most ?? Infinity;
  for (const { foe, person } of this.foesRound(sweep.reach, sweep.arc, main)) {
    if (left-- <= 0) break;
    this.blowOn(foe, person, { damage: damage * sweep.share, knock });
  }
}

/**
 * One blow of yours by hand on `foe`, outside the plain chain: a sweep, a
 * charged blow or a special. Everything a blow does, it does: a potion's fire,
 * your guardian's eye, what they drop. Returns the result, or null.
 */
export function blowOn(foe, person, { damage, knock = 1, charged = false }) {
  const tool = ITEMS_BY_ID.get(this.selectedItemId), { x, z } = this.player.position;
  if (!person) {
    const res = this.mobs.hit(foe, this.blowDamage(tool, { god: false }) * damage, x, z, knock);
    if (res.killed) this.mobFell(foe, res.drops);
    else { this.potionStrike(foe, false); if (charged) foe.biteIn = Math.max(foe.biteIn ?? 0, CHARGE.stagger); }
    foe.biteWind = 0;
    return res;
  }
  const res = this.wanderers.hit(foe, this.blowDamage(tool, { god: !!WANDERERS[foe.kind]?.god }) * damage, x, z, knock, { charged });
  if (!res) return null;
  if (res.blocked) { this.spark(foe, STEEL, 'chip'); return res; }
  this.focusGuardian(foe, res);
  if (res.killed) this.banditFell(foe, res);
  else {
    this.potionStrike(foe, true);
    if (tool?.element) this.wanderers.afflict(foe, tool.element);
  }
  return res;
}

/** The weapon a little more worn, for a charged blow or a special. */
export function wearWeapon() {
  const tool = ITEMS_BY_ID.get(this.selectedItemId);
  if (tool?.damage && this.duilt?.inventory.useTool(tool.id) === 'worn') {
    this.ui?.toast({ kind: 'xp', title: `${itemName(tool.id)} broke`, body: 'Worn out — craft another' });
  }
}

// ---- the charged blow --------------------------------------------------------

/** Whether somebody who fights you is in front of you and in reach, with nothing between. */
export function foeAhead(reach = AHEAD) {
  const near = this.foesRound(reach, (AHEAD_ANGLE * 360) / Math.PI);
  if (!near.length) return null;
  const eye = this.player.eyePosition();
  for (const f of near) {
    const dx = f.foe.x - eye.x, dy = f.foe.y + 1.1 - eye.y, dz = f.foe.z - eye.z, d = Math.hypot(dx, dy, dz) || 1;
    if (!castVoxelRay(this.world, eye, { x: dx / d, y: dy / d, z: dz / d }, d - 0.3, { plants: false })) return f;
  }
  return null;
}

/**
 * Whether the button held down now is charging a blow. It is only so with a
 * foe in front of you, or one near and no block to dig under the crosshair.
 * Any other hold is digging, as it always was. `from` is when the hold began.
 */
export function holdsCharge(now, from = this.breakHeldSince ?? now) {
  const f = this.fight;
  if (!f || this.breakOnce || !this.duilt || this.duilt.sandbox) return false;
  if (f.chargeFrom != null) {
    // They have gone, and there is a block to dig: it is digging after all.
    if (this.foeAhead(6)) this.aheadAt = now;
    if (now - this.aheadAt < GONE_MS || !this.raycast()) return true;
    f.dropCharge();
    return false;
  }
  if (!f.canCharge(now) || this.moving || this.armed || this.manning || this.glass || this.riding) return false;
  if (!this.foeAhead() && !(this.nearFoe && !this.raycast())) return false;
  this.digTarget = null;
  this.aheadAt = now;
  return f.startCharge(now - from < PRESS_MS ? from : now);
}

/** A finger held still on the picture: true when that starts a charged blow and not a dig. `from` is when it came down. */
export function touchCharge(from) {
  if (!this.isPlaying || this.sleeping || !this.holdsCharge(performance.now(), from)) return false;
  this.quietPress = true; // nothing has been struck by this press yet
  return true;
}

/** The button came up: a ready blow goes, and one that was not is a light one on a phone. Taken away, dropCharge came first. */
export function endHold() {
  const f = this.fight;
  if (!f) return;
  const quiet = this.quietPress, now = performance.now(), was = f.chargeFrom != null;
  this.quietPress = false;
  if (was && this.isPlaying) {
    if (f.charged(now) >= 1) this.heavyBlow(now);
    else if (quiet) { f.dropCharge(); this.primaryAction(); }
  }
  f.letGo();
}

/** The charged blow lands: on who you point at, or the nearest in front, and on those beside. */
export function heavyBlow(now = performance.now()) {
  const b = this.fight?.release(now);
  if (!b) return;
  this.lastStrikeAt = now;
  this.handView?.strike?.(3);
  this.avatarView?.strike?.(3);
  this.sound?.heavySwing?.();
  const hit = this.raycast(), aimed = this.banditTarget(hit) ?? this.mobTarget(hit);
  let main = aimed && this.fightsBack(aimed) ? { foe: aimed, person: !aimed.type } : null;
  main ??= this.foesRound(b.reach, b.arc)[0] ?? null;
  if (!main) return;
  // A blow that throws, whatever they were doing: a shield in the way goes down with it.
  const res = this.blowOn(main.foe, main.person, { damage: b.damage, knock: b.knock, charged: true });
  if (res && !res.killed && main.person) this.wanderers.stagger(main.foe, b.stagger);
  this.spark(main.foe, SPARK, 'crack');
  if (b.share) this.sweepBlow(main.foe, b, b.damage, b.knock * 0.7);
  this.fight.landed(now, SPECIAL.charged);
  this.wearWeapon();
  this.sound?.blow?.(true, { x: main.foe.x, z: main.foe.z });
  this.hitStop(FEEL.stop.heavy);
  this.pushCamera(FEEL.push.heavy);
}

// ---- the guard ---------------------------------------------------------------

/** The shield on your arm, or null. */
export function shieldWorn() {
  const spec = ITEMS_BY_ID.get(this.duilt?.worn?.offhand?.id);
  return spec?.block ? spec : null;
}

/** Whether the Guard button is any use now: a shield, and somebody to hold it against. */
export function guardReady() { return !!this.nearFoe && !!this.shieldWorn() && this.canFight(); }

/** On your own two feet, with your hands free. */
export function canFight() {
  return !!this.duilt && !this.duilt.sandbox && this.isPlaying && !this.sleeping && !this.moving && !this.manning && !this.glass && !this.riding && !this.piloting && !this.driving;
}

/** Guard down on the button or the key, and up again. */
export function raiseGuard(on) {
  const f = this.fight;
  if (!f) return false;
  if (!on) { f.lower(); return false; }
  if (!this.shieldWorn() || !this.canFight()) return false;
  if (this.drawing) this.releaseDraw({ cancel: true });
  const was = f.guarding;
  if (!f.raise(performance.now())) return false;
  this.digTarget = null;
  if (!was) this.sound?.swing?.();
  return true;
}

/** Whether your arms are taken: behind your shield, thrown open, or in the middle of a special. */
export function armsBusy(now = performance.now()) {
  const f = this.fight;
  return !!f && (f.guarding || f.open(now) || !!this.specialOn);
}

/**
 * A blow of `hits` on its way to you from `from` ({ x, z }), against your
 * guard. `shot` is an arrow, thrown by somebody too far off to feel it.
 * Returns { how, hits }: what is left of it.
 */
export function guardBlow(from, hits, { shot = false } = {}) {
  const f = this.fight, shield = this.shieldWorn();
  if (!f || !shield || !(f.guarding || f.canParry) || this.duilt.dodging?.()) return { how: 'none', hits };
  const at = this.player.position, now = performance.now();
  const front = Math.abs(turn(Math.atan2(at.x - from.x, at.z - from.z) - this.player.yaw)) <= (GUARD.arc * Math.PI) / 360;
  const r = f.blowComes(now, { hits, front, stops: GUARD.stops[shield.id] ?? GUARD.stopsOther, block: shield.block });
  if (r.how === 'none') return r;
  this.duilt.wearShield();
  this.handView?.block?.();
  this.avatarView?.block?.();
  this.spark(from, r.how === 'parried' ? SPARK : STEEL, r.how === 'guarded' ? 'chip' : 'crack', 0.55);
  if (r.how === 'parried') {
    this.sound?.parry?.();
    this.hitStop(FEEL.stop.parry);
    this.pushCamera(FEEL.push.parry);
    f.landed(now);
    if (!shot) {
      if (from.kind) this.wanderers?.stagger(from, GUARD.stagger, { sure: true });
      else { from.biteIn = Math.max(from.biteIn ?? 0, GUARD.stagger + 0.5); from.biteWind = 0; }
    }
  } else if (r.how === 'guarded') {
    this.sound?.guard?.();
    this.guarded = (this.guarded ?? 0) + 1;
    if (this.guarded >= 3) this.fightTip('parry');
  } else {
    this.sound?.guardBreak?.();
    this.pushCamera(FEEL.push.broken);
    this.fightTip('broken');
  }
  return r;
}

// ---- the special move --------------------------------------------------------

/** The special, if it is full: the button's and the key's. Returns whether it went. */
export function useSpecial() {
  const f = this.fight, now = performance.now();
  if (!f || !this.canFight() || this.specialOn) return false;
  if ((f.kind === 'bow') && this.duilt && !this.duilt.inventory.has('arrow', 1)) {
    this.ui?.toast({ kind: 'xp', title: 'No arrows', body: 'Make them at the bench from planks and string' });
    return false;
  }
  const s = f.useSpecial(now);
  if (!s) return false;
  this.lastStrikeAt = now;
  this.digTarget = null;
  this.specialOn = { spec: s, from: now, beat: 0, met: new Set() };
  const p = this.player;
  // Nothing they swing lands while it lasts.
  p.dodgeTime = Math.max(p.dodgeTime ?? 0, Math.min(DODGE_TIME, s.ms / 1000));
  this.handView?.strike?.(s.kind === 'whirl' ? 4 : 3);
  this.avatarView?.strike?.(s.kind === 'whirl' ? 4 : 3);
  if (s.kind === 'whirl') { this.sound?.whirl?.(); this.fightView?.whirl(p.position, s.reach, s.ms / 1000); }
  if (s.kind === 'slam') { this.sound?.heavySwing?.(); if (p.grounded) p.velocity.y = 5.5; }
  if (s.kind === 'dash') {
    this.sound?.dash?.();
    p.knock.x = -Math.sin(p.yaw) * s.speed;
    p.knock.z = -Math.cos(p.yaw) * s.speed;
  }
  if (s.kind === 'fan') this.fanShot(s, f.kind);
  return true;
}

/** Three arrows (or bolts) at once, side by side. Each arrow is one of yours. */
export function fanShot(s, kind) {
  const d = this.duilt, eye = this.player.eyePosition(), dir = this.player.lookDirection();
  let shots = s.shots;
  if (kind === 'bow') {
    shots = Math.min(shots, d.inventory.countOf('arrow'));
    d.inventory.remove('arrow', shots);
    this.wearWeapon();
  }
  const shot = drawShot(FULL_DRAW_MS);
  for (let i = 0; i < shots; i++) {
    const a = (i - (shots - 1) / 2) * s.spread * (Math.PI / 180), sin = Math.sin(a), cos = Math.cos(a);
    const way = { x: dir.x * cos + dir.z * sin, y: dir.y, z: dir.z * cos - dir.x * sin };
    const from = { x: eye.x + way.x * 0.5, y: eye.y + way.y * 0.5 - 0.08, z: eye.z + way.z * 0.5 };
    if (kind === 'bow') this.arrows?.shoot(from, way, shot.speed, shot.damage);
    else this.arrows?.shoot(from, way, BOLT_SPEED, d.magic.wandDamage(d.hatMagicBonus?.() ?? 0), true);
  }
  this.lastShotAt = this.lastCastAt = performance.now();
  this.sound?.bow?.();
}

/** One frame of a special going on: its blows, each at its beat; a dash's on whoever you pass. */
export function tickSpecial(now) {
  const on = this.specialOn;
  if (!on) return;
  const s = on.spec, t = now - on.from;
  while (on.beat < (s.beats?.length ?? 0) && t >= s.beats[on.beat]) {
    on.beat++;
    const round = this.foesRound(s.reach);
    for (const { foe, person } of round) this.specialHit(foe, person, s);
    if (s.kind === 'slam') {
      this.sound?.slam?.();
      this.fightView?.slam(this.player.position, s.reach);
      this.pushCamera(FEEL.push.special);
      this.hitStop(FEEL.stop.special);
    } else if (round.length) this.hitStop(FEEL.stop.third);
  }
  if (s.kind === 'dash') {
    this.fightView?.streak(this.player.position);
    for (const { foe, person } of this.foesRound(s.reach)) {
      if (on.met.has(foe)) continue;
      on.met.add(foe);
      this.specialHit(foe, person, s);
      this.hitStop(FEEL.stop.third);
    }
  }
  if (t < s.ms) return;
  this.specialOn = null;
  if (s.kind !== 'fan') this.wearWeapon();
}

/** One blow of a special on somebody. */
export function specialHit(foe, person, s) {
  const res = this.blowOn(foe, person, { damage: s.damage, knock: s.knock, charged: true });
  this.spark(foe, SPARK, 'crack');
  if (!res || res.killed) return;
  if (person) this.wanderers.stagger(foe, s.down ?? CHARGE.stagger, { floored: !!s.down });
  else foe.biteIn = Math.max(foe.biteIn ?? 0, s.down ?? CHARGE.stagger);
}

// ---- those who swing at you --------------------------------------------------

/** Somebody starts a swing at you: a glint over them, and the sound of it, another for a heavy one. */
export function foeWindsUp(p, blow) {
  const beast = p.type ? MOBS_BY_ID.get(p.type) : null;
  this.fightView?.sign(p, blow.heavy, beast ? beast.leg + beast.body.h + beast.head + 0.4 : 2.35);
  const at = { x: p.x, z: p.z };
  if (blow.heavy) this.sound?.windupHeavy?.(at); else this.sound?.windup?.(at);
}

/** Their swing found nothing. */
export function foeMisses(p) { this.sound?.swing?.({ x: p.x, z: p.z }); }

// ---- what it feels like ------------------------------------------------------

/** A burst of sparks on `foe`, between the two of you. `up` is how far up them. */
export function spark(foe, color, fx = 'chip', near = 0) {
  if (!this.hitFx || !foe) return;
  const at = this.player.position, d = Math.hypot(foe.x - at.x, foe.z - at.z) || 1;
  const k = near ? Math.min(near, d) / d : Math.max(0, 1 - 0.4 / d);
  this.hitFx.play({ fx, color, silent: true, scale: 0.3, at: { x: at.x + (foe.x - at.x) * k, y: (near ? at.y : foe.y) + 1.25, z: at.z + (foe.z - at.z) * k } });
}

/** The world holds its breath for a few hundredths of a second. */
export function hitStop(seconds) {
  if (!(seconds > 0)) return;
  this.stopUntil = Math.max(this.stopUntil ?? 0, performance.now() + seconds * 1000);
}

/** How fast the world goes this frame, next to its usual pace. */
export function fightPace() { return performance.now() < (this.stopUntil ?? 0) ? 0.06 : 1; }

/** A push of the camera into a blow, gone again in a fifth of a second. None with less motion asked for. */
export function pushCamera(blocks) {
  if (lessMotion()) return;
  this.push = Math.max(this.push ?? 0, blocks);
}

/** A few words the first time a move would help. One at a time, each once a world. */
export function fightTip(id, { shield = false } = {}) {
  const d = this.duilt, now = performance.now();
  if (!d || d.sandbox || d.fightTips.includes(id) || now - (this.tippedAt ?? -Infinity) < TIP_EVERY_MS) return;
  const touch = this.ui?.isTouch, s = this.fight?.special;
  const tip = {
    charge: [shield ? 'Their shield stops light blows' : 'You can hit harder',
      touch ? 'Hold a finger still on them until the ring is full, then let go. It throws them off and knocks a shield down.'
        : 'Hold the button until the ring is full, then let go. It throws them off and knocks a shield down.'],
    guard: ['You can guard with your shield', touch ? 'Hold Guard when they raise an arm. It stops most of a blow from the front and costs stamina.'
      : 'Hold your Guard key when they raise an arm. It stops most of a blow from the front and costs stamina.'],
    parry: ['Guard at the last moment', 'Raise your shield just as the blow comes and you throw it back. They are off balance for a second.'],
    broken: ['Your guard broke', 'With no stamina left you are open for a second. Lower the shield between blows to get it back.'],
    special: ['Your special move is ready', touch ? 'Tap the gold button. It empties if you change weapon.' : 'Press your Special move key. It empties if you change weapon.'],
    scramble: ['You are climbing out', 'Keep swimming at the rock and you go up it with your hands. Stop, and you slide back into the water.'],
    heavy: ['Watch for the orange sign', 'It means a heavy blow. Step back or dodge it, and hit them while they catch their breath.'],
  }[id];
  if (!tip || (id === 'special' && !s)) return;
  d.fightTips.push(id);
  this.tippedAt = now;
  this.ui?.toast({ kind: 'challenge', title: tip[0], body: tip[1], duration: 8000 });
}

// ---- every frame -------------------------------------------------------------

/** One frame of your side of a fight, after everybody has moved. `dt` is the real time gone. */
export function tickFight(dt) {
  const now = performance.now(), d = this.duilt;
  const f = this.fight ??= new Fight();
  const item = ITEMS_BY_ID.get(this.selectedItemId);
  if (f.hold(this.selectedItemId ?? this.selectedBlockId ?? null, weaponKind(item))) this.specialOn = null;
  f.tick(now, dt);
  if (f.guarding && (!this.shieldWorn() || !this.canFight())) f.lower();
  this.tickSpecial(now);
  // Held on and on with somebody in reach, the blow goes by itself, and the hold goes on.
  if (f.overCharged(now) && this.foeAhead(CHARGE[f.kind]?.reach ?? 3.5)) { this.heavyBlow(now); this.quietPress = false; }
  const ready = f.charged(now) >= 1;
  if (ready && !this.wasReady) this.sound?.charged?.();
  this.wasReady = ready;
  const near = !!this.nearFoe;
  if (near && !this.fightLooks) this.loadFightLooks();
  if (near && this.shieldWorn() && d.health.ratio < 1) this.fightTip('guard');
  if (near && f.full >= 1) this.fightTip('special');
  this.fightView?.update(dt);
  if (this.hitFx) { this.hitFx.mesh.visible = this.hitFx.live > 0; if (this.hitFx.mesh.visible) this.hitFx.update(dt); }
  if (this.push > 0.001) {
    const dir = this.player.lookDirection(), c = this.camera.position;
    c.x += dir.x * this.push; c.y += dir.y * this.push - this.push * 0.4; c.z += dir.z * this.push;
    this.push *= Math.exp(-14 * dt);
  } else this.push = 0;
  const shake = this.shakeNow(); // UNDER-8
  if (shake) { const dir = this.player.lookDirection(), c = this.camera.position; c.x -= dir.z * shake[0]; c.z += dir.x * shake[0]; c.y += shake[1]; }
  const fighting = near && !!d && !d.sandbox, s = f.special;
  this.ui?.setFight?.({
    on: fighting || (!!d && !d.sandbox && f.stamina < STAMINA.most - 0.5),
    stamina: f.stamina / STAMINA.most, broken: f.open(now),
    guard: fighting && !!this.shieldWorn(), guarding: f.guarding,
    special: fighting && s && f.landedBlows > 0 ? f.full : 0, name: s?.name ?? '', glyph: s?.glyph ?? '',
    charge: f.chargeFrom == null ? 0 : f.charged(now),
  });
}

/** The sparks, signs and rings of a fight, fetched the first time there is one. */
export async function loadFightLooks() {
  this.fightLooks = true;
  try {
    const [{ HitFx }, { FightView }] = await Promise.all([lateFile('sparks'), lateFile('fight')]);
    // The camera is put back where you look from every frame, so its own shake stays off (pushCamera instead).
    this.hitFx = new HitFx({ group: this.scene, camera: this.camera, reduceMotion: () => true });
    this.fightView = new FightView(this.scene, this.camera);
  } catch { this.fightLooks = false; }
}

/** How slowly you walk behind a shield, or thrown open. */
export function fightWalk() {
  const f = this.fight;
  return !f ? 1 : f.guarding || f.open(performance.now()) ? GUARD.walk : 1;
}

/** How your arms are, for the views of you: a blow drawn back (0..1), a shield held up. */
export function fightPose() {
  const f = this.fight, now = performance.now();
  return { charge: f ? f.charged(now) : 0, guard: !!f?.guarding, open: !!f?.open(now) };
}

/** A blow being charged is let down without landing. */
export function dropCharge() { this.fight?.letGo(); this.quietPress = false; }

/** How far off a light blow with this in your hand lands. */
export function blowReach() { return CHAINS[this.fight?.kind]?.reach ?? null; }

/** An arrow or a bolt of yours found somebody who fights: it fills the special as a blow does. */
export function shotLanded(foe, person) {
  this.spark(foe, SPARK, 'chip', 0);
  if (this.fight && this.fightsBack(foe, person)) this.fight.landed(performance.now());
}

/** Whether there is the strength left for a sidestep. */
export function canDodge() { return !this.fight || (this.fight.has(STAMINA.sidestep) && !this.fight.open(performance.now())); }

/** A sidestep taken: what it costs. */
export function dodged() { this.fight?.spend(STAMINA.sidestep, performance.now()); this.fight?.lower(); }

