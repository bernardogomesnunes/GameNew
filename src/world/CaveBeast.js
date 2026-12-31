import { BEAST } from '../config/lairs.js';
import { MOBS_BY_ID } from '../config/mobs.js';
import { turnTo } from './bodies.js';

/**
 * What a cave beast does (AGE-7), once Mobs has it in its list with a `lair`.
 * `m.mood` is what it is at, and `m.t` how long it still is:
 *
 *   sleep    on its crystals, till it hears you (duilt/Lairs.js, Ear) or is hit
 *   rouse    up on its feet, roaring
 *   hunt     coming at you, and choosing a blow
 *   swipe, charge, stomp   the wind-up of that blow, which you can see coming
 *   run      the charge itself, straight on. The rock stops it dead
 *   stun     head down, open to every blow
 *   home     you got away: back to its nest, healing
 */
const AWAKE = new Set(['rouse', 'hunt', 'swipe', 'charge', 'stomp', 'run', 'stun']);
export const isAwake = (m) => AWAKE.has(m.mood);
/** Whether a blow lands in full: asleep, stunned, or catching its breath. */
export const isOpen = (m) => m.mood === 'stun' || m.mood === 'sleep';

const TURN = 7, STEP = 0.25;
const to = (m, mood, t = 0) => { m.mood = mood; m.t = t; m.target = null; m.speed = 0; };

/** Puts a beast to sleep on its nest. */
export function bed(m, at) {
  m.home = { x: at.x, y: at.y, z: at.z };
  Object.assign(m, { x: at.x, y: at.y, z: at.z, vy: 0, pace: 0, kx: 0, kz: 0 });
  m.chargeIn = 3; m.stompIn = 0; m.swipeIn = 0; m.lost = 0; m.chasing = false; m.noticed = false; m.biteWind = 0; m.biteIn = 0;
  to(m, 'sleep');
  return m;
}

/** Wakes it. */
export function rouse(mobs, m) {
  if (m.mood !== 'sleep' && m.mood !== 'home') return false;
  to(m, 'rouse', BEAST.rouse);
  m.chasing = true; m.lost = 0; m.grazing = false;
  mobs.onBeast?.(m, 'roar');
  return true;
}

/** One of your blows on it: what gets through its hide. A blow wakes it. */
export function hideStops(mobs, m, damage) {
  const share = m.mood === 'sleep' ? BEAST.ambush : isOpen(m) ? BEAST.open : BEAST.hide;
  if (!isOpen(m)) mobs.onBeast?.(m, 'hide');
  rouse(mobs, m);
  return damage * share;
}

/** One frame of it. */
export function tickBeast(mobs, m, dt, player) {
  const spec = MOBS_BY_ID.get(m.type);
  m.hurt = Math.max(0, m.hurt - dt);
  if (m.dying > 0) {
    m.dying -= dt;
    if (m.dying <= 0) m.dead = true;
    return void mobs.move(m, dt);
  }
  m.home ??= { x: m.x, y: m.y, z: m.z };
  m.mood ??= 'sleep';
  m.t = Math.max(0, m.t - dt);
  for (const k of ['chargeIn', 'stompIn', 'swipeIn', 'biteIn']) m[k] = Math.max(0, (m[k] ?? 0) - dt);
  const dx = player.x - m.x, dz = player.z - m.z, d = Math.hypot(dx, dz) || 1, dy = (player.y ?? m.y) - m.y;
  const face = (rate = TURN) => { m.facing = turnTo(m.facing, Math.atan2(dx, dz), rate * dt); };
  face.off = () => Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - m.facing), Math.cos(Math.atan2(dx, dz) - m.facing)));
  m.chasing = isAwake(m);
  if (m.mood === 'sleep') { m.speed = 0; m.target = null; return void mobs.fall(m, dt, spec); }
  if (m.mood === 'home') return void goHome(mobs, m, dt, spec);

  // Nobody there to fight: too far from its nest, or where it cannot come.
  const far = Math.hypot(player.x - m.home.x, player.z - m.home.z) > BEAST.leash;
  const cannot = far || Math.abs(dy) > 3 || !!mobs.unseen?.();
  m.lost = cannot ? m.lost + dt : Math.max(0, m.lost - dt * 2);
  if (m.lost > BEAST.lost && m.mood !== 'run') { m.chasing = false; to(m, 'home', 14); return; }

  // A shield raised in time throws it off its feet (GameFight's guardBlow puts off its next bite).
  if (m.biteIn > 0 && m.mood !== 'stun') { const s = Math.max(m.biteIn, BEAST.tired); m.biteIn = 0; to(m, 'stun', s); }

  switch (m.mood) {
    case 'rouse': face(3); if (!m.t) to(m, 'hunt'); break;
    case 'stun': if (!m.t) to(m, 'hunt'); break;
    case 'swipe': {
      face(2.2);
      if (m.t) break;
      const { reach, hurts, arc, slack, every } = BEAST.swipe, off = face.off();
      m.swipeIn = every;
      const hit = d <= reach + slack && Math.abs(dy) < 2.6 && off <= arc * Math.PI / 360 && mobs.reaches(m, player, spec);
      to(m, 'hunt');
      mobs.onBeast?.(m, hit ? 'swipe' : 'miss');
      if (hit) mobs.onBite?.(m, hurts);
      break;
    }
    case 'stomp': {
      if (m.t) break;
      const { reach, hurts, every } = BEAST.stomp;
      m.stompIn = every;
      to(m, 'stun', BEAST.tired);
      mobs.onBeast?.(m, 'stomp');
      // Over it if your feet are off the ground as it lands.
      if (d <= reach && Math.abs(dy) < 2 && !mobs.inAir?.()) mobs.onBite?.(m, hurts);
      break;
    }
    case 'charge':
      if (m.t > 0.25) face(5);
      if (!m.t) { to(m, 'run', BEAST.charge.most); m.runX = Math.sin(m.facing); m.runZ = Math.cos(m.facing); m.struck = false; mobs.onBeast?.(m, 'charge'); }
      break;
    case 'run': run(mobs, m, dt, player, spec); return;
    default: hunt(mobs, m, dt, player, spec, d, face);
  }
  mobs.move(m, dt);
  giveGround(mobs, m, dt, player, spec, 4, BEAST.apart);
}

/** It is long: nearer than `apart` its head would be where you are, so it steps back. */
export function giveGround(mobs, m, dt, player, spec, speed, apart) {
  const dx = player.x - m.x, dz = player.z - m.z, d = Math.hypot(dx, dz);
  if (d >= apart || Math.abs((player.y ?? m.y) - m.y) > 2.6) return;
  const s = Math.min(apart - d, speed * dt), ux = d > 0.05 ? dx / d : Math.sin(m.facing), uz = d > 0.05 ? dz / d : Math.cos(m.facing);
  const x = m.x - ux * s, z = m.z - uz * s, y = mobs.groundAt(x, z, m.y, spec);
  if (y == null || y - m.y > 1.05) return;
  m.x = x; m.z = z; m.stride -= s;
  if (y > m.y) m.y = y;
}

function hunt(mobs, m, dt, player, spec, d, face) {
  const { swipe, charge, stomp } = BEAST;
  const wind = (mood, seconds, heavy) => { to(m, mood, seconds); m.biteWind = seconds; mobs.onRear?.(m, { heavy }); };
  m.biteWind = 0;
  if (d <= stomp.reach - 1 && !m.stompIn && m.hp < (m.most ?? spec.hp) * stomp.below) return wind('stomp', stomp.wind, true);
  if (d <= swipe.reach) { face(); m.target = null; m.speed = 0; m.pace = Math.min(m.pace ?? 0, 1); if (!m.swipeIn && face.off() < 0.7) wind('swipe', swipe.wind, false); return; }
  if (!m.chargeIn && d >= charge.from && d <= charge.to && mobs.reaches(m, player, spec)) { m.chargeIn = charge.every; return wind('charge', charge.wind, true); }
  // Round whatever stopped it before it comes on again (Mobs.move).
  if (m.detour > 0 && m.target) { m.detour -= dt; m.speed = spec.run; return; }
  if (m.target) { m.target.x = player.x; m.target.z = player.z; } else m.target = { x: player.x, z: player.z };
  m.speed = spec.run;
}

/** The charge: straight on, a quarter of a block at a time, till it meets you, the rock or the end of its breath. */
function run(mobs, m, dt, player, spec) {
  const { speed, wide, hurts } = BEAST.charge, side = 0.75;
  let left = speed * dt;
  while (left > 0) {
    const s = Math.min(STEP, left), x = m.x + m.runX * s, z = m.z + m.runZ * s;
    left -= s;
    const y = mobs.groundAt(x, z, m.y, spec), nose = 1.1;
    const clear = y != null && [-side, 0, side].every((o) => mobs.groundAt(x + m.runX * nose + m.runZ * o, z + m.runZ * nose - m.runX * o, m.y, spec) != null);
    if (!clear) {
      const rock = [-side, 0, side].some((o) => mobs.rockAt(x + m.runX * nose + m.runZ * o, m.y, z + m.runZ * nose - m.runX * o));
      // Into the rock it stuns itself. At water or a drop it only pulls up.
      to(m, 'stun', rock ? BEAST.stun : BEAST.tired);
      m.pace = 0;
      mobs.onBeast?.(m, rock ? 'crash' : 'halt');
      return;
    }
    m.x = x; m.z = z; m.stride += s; m.pace = speed;
    if (y > m.y) m.y = y;
    if (!m.struck && Math.hypot(player.x - m.x, player.z - m.z) < wide && Math.abs((player.y ?? m.y) - m.y) < 2.2) {
      m.struck = true;
      mobs.onBeast?.(m, 'ram');
      mobs.onBite?.(m, hurts);
      // It stops against you, and stands a moment getting its breath.
      m.pace = 0;
      if (!(m.biteIn > 0)) { to(m, 'stun', BEAST.tired); mobs.onBeast?.(m, 'halt'); }
      return;
    }
  }
  mobs.fall(m, dt, spec);
  if (!m.t) { m.pace = 0; to(m, 'stun', BEAST.tired * 1.4); mobs.onBeast?.(m, 'halt'); }
}

function goHome(mobs, m, dt, spec) {
  const most = m.most ?? spec.hp; // END-3: a guardian has more
  m.hp = Math.min(most, m.hp + BEAST.heals * dt);
  const d = Math.hypot(m.home.x - m.x, m.home.z - m.z);
  if (d < 0.6 || !m.t) { bed(m, m.home); m.hp = most; return void mobs.onBeast?.(m, 'asleep'); }
  if (m.detour > 0 && m.target) m.detour -= dt; else m.target = { x: m.home.x, z: m.home.z };
  m.speed = spec.run * 0.8;
  m.follow = true; // round what is in its way, as one being led goes
  mobs.move(m, dt);
  m.follow = false;
}
