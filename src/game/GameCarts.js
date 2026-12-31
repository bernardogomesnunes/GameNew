// AGE-6: mine carts and the Winch in the running game (world/Carts.js and
// duilt/Winch.js have the rules, render/MineCartView.js draws them). Each
// function runs with `this` set to the Game.
import { AIR, FACING_STEP, isChest } from '../config/blocks.js';
import { ITEMS_BY_ID } from '../config/items.js';
import { NATURAL } from '../duilt/Drills.js';
import { ARRIVED, ROCK_SECONDS, WINCH_PLANKS, WINCH_RAILS, lineOf, survey, winchBox, winchLine } from '../duilt/Winch.js';
import { rayBox } from '../world/Mobs.js';
import { RAIL } from '../world/Trains.js';
// Game.js imports this file and this file imports Game.js: REACH is only read
// inside functions, after both modules have loaded.
import { REACH } from '../Game.js';

const WINCH_TALL = 2.6;
/** Half a cart's length and width, and its height, for the crosshair. */
const CART = { long: 0.6, wide: 0.46, tall: 1.05 };
/** Your feet this far over the rail, sitting in a cart. */
const SEAT = 0.1;
/** How much of the slope the view of a rider takes over. */
const LEAN = 0.85;
/** Seconds a cart that has emptied itself stands before it rolls back down. */
const BACK_AFTER = 3;
/** This near you see it happen, so nothing is said. */
const NEAR_YOU = 10;
const COMPASS = ['North', 'East', 'South', 'West'];

function guestWaits() {
  if (this.peerSession?.role !== 'guest') return false;
  this.ui?.toast({ kind: 'xp', title: 'Only the host can work the winch and the carts' });
  return true;
}
const say = (game, kind, title, body) => void game.ui?.toast({ kind, title, ...(body ? { body } : {}) });

// ---- the Winch ----

/** Hold a Winch and press Place: it stands where you point, its line going the way you look. */
export function setDownWinch() {
  const d = this.duilt, hit = this.raycast();
  if (!d || !hit || guestWaits.call(this)) return;
  const facing = this.lookFacing(), [fx, fz] = FACING_STEP[facing], n = hit.normal ?? { x: 0, y: 1, z: 0 };
  const at = n.y > 0 ? { x: hit.x, y: hit.y + 1, z: hit.z } : { x: hit.x + n.x, y: hit.y + Math.min(0, n.y), z: hit.z + n.z };
  for (let i = 0; i < 4 && !this.world.isCollidable(at.x, at.y - 1, at.z); i++) at.y--;
  let why = 'It needs 3 by 2 blocks of level ground, open 2 blocks up.';
  for (const step of [0, 1, -1, 2, -2]) {
    const spot = { x: at.x + fx * step, y: at.y, z: at.z + fz * step, facing }, no = winchRefused.call(this, spot);
    if (no) { if (no !== true) why = no; continue; }
    const r = d.placeWinch(spot.x, spot.y, spot.z, facing);
    if (!r.ok) return say(this, 'xp', 'No Winch set down', r.reason);
    this.editedAt = Date.now();
    this.sound?.lever?.();
    this.syncBulks();
    say(this, 'challenge', 'Winch set down', 'Open it to choose a way down, put in rails and planks, and press Dig.');
    this.ui?.openWinch?.(r.winch.id);
    return;
  }
  say(this, 'xp', 'No room for it here', why);
}

/** Why a winch may not stand at `spot`: a line, true for "not level or not open", or null when it may. */
function winchRefused(spot) {
  const d = this.duilt, b = winchBox(spot), p = this.player.position;
  if (p.x + 0.3 > b.minX && p.x - 0.3 < b.maxX + 1 && p.z + 0.3 > b.minZ && p.z - 0.3 < b.maxZ + 1 && p.y < b.maxY + 1 && p.y + 1.8 > b.minY) return true;
  for (let x = b.minX; x <= b.maxX; x++) for (let z = b.minZ; z <= b.maxZ; z++) {
    if (!d.territory.contains(x, z)) return 'It works on your own land only.';
    if (!this.world.isCollidable(x, b.minY - 1, z)) return true;
    for (let y = b.minY; y <= b.maxY; y++) { const id = this.world.getBlock(x, y, z); if (id !== AIR && (this.world.isCollidable(x, y, z) || !NATURAL.has(id))) return true; }
  }
  const meets = (o) => o.minX <= b.maxX && o.maxX >= b.minX && o.minZ <= b.maxZ && o.maxZ >= b.minZ && o.minY <= b.maxY && o.maxY >= b.minY;
  if (d.structures.list().some((s) => meets(s.region))) return 'A building stands there.';
  return d.winches.list.some((w) => meets(winchBox(w))) ? true : null;
}

/** The nearest of `list` the crosshair is on, in front of the block behind it. `boxOf(o)` its box. */
function aimedAt(game, list, boxOf, hit, more) {
  if (!list?.length) return null;
  const eye = game.player.eyePosition(), dir = game.player.lookDirection();
  let best = null;
  for (const o of list) {
    const b = boxOf(o), t = rayBox(eye, dir, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
    if (t != null && t <= REACH + more && (!best || t < best.t)) best = { o, t };
  }
  if (!best) return null;
  if (hit) {
    const t = rayBox(eye, dir, hit.x, hit.y, hit.z, hit.x + 1, hit.y + 1, hit.z + 1);
    // The rail a cart stands on is no wall in front of it.
    if (t != null && t < best.t && hit.block !== RAIL) return null;
  }
  return best.o;
}
const winchBulk = (w) => { const b = winchBox(w); return { minX: b.minX, maxX: b.maxX + 1, minY: w.y, maxY: w.y + WINCH_TALL, minZ: b.minZ, maxZ: b.maxZ + 1 }; };
/** The boxes of the winches you bump into (GameDrill.syncBulks). */
export const winchBulks = (list) => list.map(winchBulk);

export function winchTarget(hit = this.raycast()) { return this.carting ? null : aimedAt(this, this.duilt?.winches?.list, winchBulk, hit, 1); }

/** Place on it: rails or planks in hand go in, anything else opens its panel. */
export function useWinch(w) {
  if (guestWaits.call(this)) return;
  const id = this.selectedItemId;
  if (id === 'rail' || id === 'planks') {
    const n = this.duilt.fillWinch(w, id);
    if (n) { this.editedAt = Date.now(); if (w.why?.code === 'rails' || w.why?.code === 'planks') w.why = null; }
    return say(this, 'xp', n ? `${n} ${ITEMS_BY_ID.get(id).name} in the Winch` : 'It holds no more of those');
  }
  this.ui.openWinch(w.id);
}

export function pickUpWinch(hit) {
  const w = this.winchTarget(hit);
  if (!w) return false;
  this.holdSpent = true; // one press, one machine
  if (!guestWaits.call(this)) takeWinch.call(this, w);
  return true;
}
function takeWinch(w) {
  const r = this.duilt.pickUpWinch(w);
  say(this, 'xp', r.ok ? 'Winch picked up' : 'Can\'t pick it up', r.ok ? 'It is back in your bag, with its rails and planks. The line stays.' : r.reason);
  if (r.ok) { this.editedAt = Date.now(); this.syncBulks(); }
  return r.ok;
}

/** The line a winch holds, read again when it has grown and every 2 seconds. */
function lineFor(w) {
  const now = performance.now(), key = `${w.s?.k ?? 0}:${w.facing}`;
  if (!w.line || w.line.key !== key || now - w.line.at > 2000) {
    const cells = lineOf(this.world, w);
    w.line = { key, at: now, cells, index: new Map(cells.map((c, i) => [`${c.x},${c.y},${c.z}`, i])) };
  }
  return w.line;
}
/** The winch that holds a cart's line, and where on it the cart is: { w, i } or null. */
function holderOf(cart) {
  for (const w of this.duilt?.winches?.list ?? []) {
    if (cart.to && cart.holder === w.id) return { w, i: cart.to.way < 0 === cart.to.up ? cart.u : cart.trail.length - 1 - cart.u };
    const c = this.duilt.carts.cellOf(cart), i = lineFor.call(this, w).index.get(`${c.x},${c.y},${c.z}`);
    if (i !== undefined) return { w, i };
  }
  return null;
}

/** From the panel. `act`: turn, dig, stop, rails, planks, pick, up, down. Returns false when nothing changed. */
export function setWinch(id, act, value = null) {
  const d = this.duilt, w = d?.winches.list.find((o) => o.id === id);
  if (!w || guestWaits.call(this)) return false;
  let did = true;
  if (act === 'turn') { did = value !== w.facing && d.winches.turn(w, value - w.facing); w.line = w.ways = null; }
  else if (act === 'dig') {
    const r = d.winches.start(w, this.world, d, d.inventory.endless);
    this.sound?.[r.ok ? 'drillStart' : 'stoneStuck']?.({ x: w.x, z: w.z });
    if (!r.ok) say(this, 'xp', 'It does not start', `${winchLine(r.why)}.`);
  } else if (act === 'stop') { d.winches.stop(w); this.sound?.drillStop?.({ x: w.x, z: w.z }); }
  else if (act === 'rails' || act === 'planks') {
    did = d.fillWinch(w, act === 'rails' ? 'rail' : 'planks') > 0;
    if (did && w.why?.code === act) w.why = null;
  } else if (act === 'pick') did = takeWinch.call(this, w);
  else if (act === 'up' || act === 'down') {
    const cart = cartsOn.call(this, w)[0];
    did = !!cart && this.sendCart(cart, act === 'up');
  }
  if (did) { this.editedAt = Date.now(); this.syncBulks(); }
  return did;
}
/** The carts on a winch's line, the lowest first. */
function cartsOn(w) {
  return (this.duilt?.carts.list ?? []).map((c) => ({ c, h: holderOf.call(this, c) })).filter((o) => o.h?.w === w).sort((a, b) => b.h.i - a.h.i).map((o) => o.c);
}

/** Where one way goes, for the panel: a word for its end, and what it takes. */
function wayOf(w, facing) {
  const s = survey(this.world, this.duilt, { ...w, s: null, facing }), good = s.why.code === 'cave' || s.why.code === 'lake' || (s.why.code === 'place' && s.why.of !== 'library');
  return { facing, name: COMPASS[facing], good: good && s.rails > 20, ...s, line: s.rails < 20 ? `${winchLine(s.why)} after ${s.rails} rails` : END[s.why.code] ?? `${winchLine(s.why)}` };
}
const END = { cave: 'Down to the floor of a cave', lake: 'Down to water in a cave', bottom: 'Rock all the way down' };

/** What its panel shows, or null when it is gone. The four ways are worked out one a call. */
export function winchState(id) {
  const d = this.duilt, w = d?.winches.list.find((o) => o.id === id);
  if (!w) return null;
  const fresh = !w.s;
  if (fresh) {
    w.ways ??= [];
    const next = [0, 1, 2, 3].map((i) => (w.facing + i) & 3).find((f) => !w.ways[f]);
    if (next !== undefined) w.ways[next] = wayOf.call(this, w, next);
  }
  // Under way, the rest of the line is worked out again after every step.
  const key = w.s?.k ?? -1;
  if (!fresh && w.rest?.key !== key) w.rest = { key, ...survey(this.world, d, w) };
  const rest = fresh ? w.ways[w.facing] : w.rest, done = ARRIVED.has(w.why?.code) || (!fresh && !w.running && rest.rails === 0);
  const left = Math.ceil(d.winches.secondsLeft(w)), carts = cartsOn.call(this, w), h = carts[0] && holderOf.call(this, carts[0]);
  const all = Math.ceil((rest?.seconds ?? 0) / 60);
  const line = w.running
    ? !this.winchNear(w) ? 'It waits until you are nearer.' : w.held ? 'You are in its way.' : `Digging. ${left} s to the next step, about ${all} min in all.`
    : done ? `${winchLine(w.why ?? rest.why)}. ${w.s?.k ?? 0} rails long.` : w.why ? `Stopped: ${winchLine(w.why)}.` : fresh ? 'Choose a way down.' : 'Stopped. It goes on where it left off.';
  const need = { rails: rest?.rails ?? 0, planks: rest?.planks ?? 0 }, have = (o) => (d.inventory.endless ? Infinity : d.inventory.countOf(o));
  return {
    running: w.running, done, fresh, line, facing: w.facing, ways: fresh ? w.ways : null, share: w.t / (w.plan?.seconds ?? ROCK_SECONDS),
    rails: w.rails, planks: w.planks, need, endless: d.inventory.endless, max: { rails: WINCH_RAILS, planks: WINCH_PLANKS },
    haveRails: have('rail'), havePlanks: have('planks'), k: w.s?.k ?? 0,
    carts: carts.length, cartUp: h ? h.i < 0.5 : false, cartMoving: !!carts[0]?.to || carts[0] === this.carting,
  };
}
export function winchHint(w) {
  const id = this.selectedItemId;
  if (id === 'rail' || id === 'planks') return `Place to put them in · it holds ${w.rails} rails and ${w.planks} planks`;
  return `${this.winchState(w.id).line} · Place to open · hold Break to pick up`;
}

/** Whether the land its next step cuts is loaded round you. */
export function winchNear(w) {
  const p = this.player.position, s = w.s ?? w;
  if (Math.hypot(s.x - p.x, s.z - p.z) > (this.renderDistance ?? 64)) return false;
  if (!this.world.endless) return true;
  for (const dx of [-3, 3]) for (const dz of [-3, 3]) if (!this.world.hasChunk((s.x + dx) >> 4, (s.z + dz) >> 4)) return false;
  return true;
}

// ---- the carts ----

/** Hold a Mine Cart and Place on a rail. */
export function setDownCart() {
  const d = this.duilt, hit = this.raycast();
  if (!d || !hit || guestWaits.call(this)) return;
  if (hit.block !== RAIL) return say(this, 'xp', 'Set it on a rail', 'Lay rails, or let a Winch lay them on the way down.');
  const r = d.placeCart({ x: hit.x, y: hit.y, z: hit.z });
  if (!r.ok) return say(this, 'xp', 'No cart set down', r.reason);
  this.editedAt = Date.now();
  this.sound?.cartClack?.({ x: hit.x, z: hit.z }, 1);
  say(this, 'challenge', 'Mine Cart on the rails', 'Open it to load it, ride it or send it up the line.');
}

const cartBulk = (game) => (c) => {
  const p = game.duilt.carts.at(c), along = Math.abs(Math.sin(p.yaw)) > 0.7, hx = along ? CART.long : CART.wide, hz = along ? CART.wide : CART.long;
  return { minX: p.x - hx, maxX: p.x + hx, minY: p.y, maxY: p.y + CART.tall, minZ: p.z - hz, maxZ: p.z + hz };
};
export function cartTarget(hit = this.raycast()) { return this.carting ? null : aimedAt(this, this.duilt?.carts?.list, cartBulk(this), hit, 0); }

export function pickUpCart(hit) {
  const c = this.cartTarget(hit);
  if (!c) return false;
  this.holdSpent = true;
  if (guestWaits.call(this)) return true;
  const r = this.duilt.pickUpCart(c);
  say(this, 'xp', r.ok ? 'Mine Cart picked up' : 'Can\'t pick it up', r.ok ? undefined : r.reason);
  if (r.ok) this.editedAt = Date.now();
  return true;
}

/** Up its line to the winch, or down to the far end, with nobody in it. */
export function sendCart(c, up) {
  if (guestWaits.call(this) || c === this.carting) return false;
  const h = holderOf.call(this, c);
  if (!h) { say(this, 'xp', 'No Winch holds this line', 'A Winch winds a cart up its own rails.'); return false; }
  c.to = null;
  if (!this.duilt.carts.send(c, h.w, up)) { say(this, 'xp', up ? 'It is at the top already' : 'It is at the end of the line already'); return false; }
  c.holder = h.w.id;
  c.back = 0;
  this.editedAt = Date.now();
  this.sound?.lever?.();
  return true;
}

/** What a cart's panel says about sending it: { up, down }, null without a winch. */
export function cartState(c) {
  const h = holderOf.call(this, c);
  if (!h) return null;
  return { moving: !!c.to, up: h.i > 0.5, down: h.i < lineFor.call(this, h.w).cells.length - 1.5 };
}

/** The lamp on the cart you ride: it shows the track ahead under the ground. */
const LAMP = { color: 0xffd9a0, intensity: 2.6, distance: 24, decay: 0.8, y: 0 };
export function cartLight() {
  if (!this.carting || !(this.deep > 0.05)) return null;
  const p = this.duilt.carts.at(this.carting), way = Math.sign(this.carting.speed) || 1;
  return { x: p.x + Math.sin(p.yaw) * way * 1.6 - 0.5, y: p.y + 1.6, z: p.z + Math.cos(p.yaw) * way * 1.6 - 0.5, light: LAMP, strength: this.deep };
}

/** Into the cart. Forward pushes it the way you look; down a slope it goes by itself. */
export function rideCart(c) {
  if (!c || this.carting || guestWaits.call(this)) return;
  this.ui.closePanel?.('panel-store');
  this.stopRide(); this.leaveMachine(); this.leaveTrain?.();
  c.to = null; c.back = 0;
  this.carting = c;
  this.player.flying = false;
  // Facing the way it can go: away from the end of the line, else down the slope.
  const { carts } = this.duilt, p = carts.at(c), more = (way) => (way > 0 ? c.u < c.trail.length - 1.05 : c.u > 0.05) || carts.read(c, way);
  const front = more(1), back = !front || (more(-1) && carts.slopeAt(c) > 0);
  this.cartYaw = p.yaw; this.cartTilt = 0;
  this.player.yaw = p.yaw + Math.PI + (back ? Math.PI : 0);
  say(this, 'xp', 'In the cart', 'Forward pushes it. Back brakes. Down a slope it rolls by itself. Sneak to get out.');
}

export function leaveCart(stay = false) {
  const c = this.carting;
  if (!c) return;
  this.carting = null;
  if (stay || !this.duilt) return;
  // Out beside it, on whatever side has room.
  const p = this.duilt.carts.at(c);
  for (const s of [1, -1]) for (const up of [0, 1, -1]) {
    const x = p.x + Math.cos(p.yaw) * s, z = p.z - Math.sin(p.yaw) * s, y = Math.floor(p.y + 0.01) + up, bx = Math.floor(x), bz = Math.floor(z);
    if (this.world.isCollidable(bx, y, bz) && this.world.isCollidable(bx, y + 1, bz)) continue;
    if (this.player.collidesAt?.(x, y + 0.6, z) || !this.world.isCollidable(bx, y - 1, bz) && !this.world.isCollidable(bx, y, bz)) continue;
    this.player.position.set(x, y + 0.6, z);
    this.player.fallPeak = null;
    this.player.velocity?.set?.(0, 0, 0);
    return;
  }
}

/** The chest a cart at the end of its line empties into: beside its rail. */
function chestBeside(c) {
  const at = this.duilt.carts.cellOf(c);
  for (const dy of [0, 1]) for (const [dx, dz] of FACING_STEP) if (isChest(this.world.getBlock(at.x + dx, at.y + dy, at.z + dz))) return this.duilt.chestAt(at.x + dx, at.y + dy, at.z + dz);
  return null;
}
/** Everything that fits goes over. Returns { n, left, chest }. */
function tipOut(c) {
  const chest = chestBeside.call(this, c), load = c.load;
  if (!chest || chest.grave || !load) return { n: 0, left: load?.slots.some(Boolean), chest: null };
  let n = 0;
  load.slots.forEach((s, i) => { if (s) n += load.moveTo(chest.inventory, i); });
  return { n, left: load.slots.some(Boolean), chest };
}

/** Each frame: the digging, the rolling, you in the cart, and what happens at the end of a line. */
export function tickCarts(dt, working = true) {
  const d = this.duilt;
  if (!d?.winches || !this.world) return;
  const host = this.peerSession?.role !== 'guest', { winches, carts } = d;
  if (this.carting && !carts.list.includes(this.carting)) this.leaveCart(true);
  if (winches.list.length && working && host && !this.world.hidden?.size) {
    winches.tick(dt, {
      world: this.world, duilt: d, endless: d.inventory.endless,
      near: (w) => this.winchNear(w),
      blocked: (w, plan) => { const p = this.player.position; return plan.cells.some((c) => c.next !== AIR && c.next !== RAIL && c.x < p.x + 0.3 && c.x + 1 > p.x - 0.3 && c.z < p.z + 0.3 && c.z + 1 > p.z - 0.3 && c.y < p.y + 1.8 && c.y + 1 > p.y); },
      apply: (changes) => this.applyChanges(changes, { chargeResources: false, gather: false, quiet: true }),
      onStep: (w, changes) => {
        this.sound?.[changes.some((c) => c.prev !== AIR) ? 'drillCut' : 'cartClack']?.({ x: w.s.x, z: w.s.z }, w.s.open ? 1 : false);
        this.editedAt = Date.now();
      },
      onStop: (w) => {
        this.editedAt = Date.now();
        this.sound?.drillStop?.({ x: w.x, z: w.z });
        if (!w.told) say(this, 'challenge', ARRIVED.has(w.why?.code) ? 'The way down is open' : 'The Winch stopped', [`${winchLine(w.why)}.`, ARRIVED.has(w.why?.code) && 'Set a Mine Cart on the rails at the top and ride.'].filter(Boolean).join(' '));
        w.told = true;
      },
    });
  }
  if (carts.list.length && working && host) {
    const me = this.carting;
    // Saved on its way: it goes on.
    for (const c of carts.list) if (c.resume != null) { const up = c.resume; delete c.resume; if (holderOf.call(this, c)) this.sendCart(c, up); }
    if (me && this.player.sneaking) this.leaveCart();
    const ended = carts.tick(Math.min(dt, 0.1), {
      push: (c) => (c === this.carting ? pushOf.call(this, c) : 0),
      ridden: (c) => c === this.carting,
      wound: (c) => c === this.carting && !!holderOf.call(this, c),
    });
    for (const e of ended) atEnd.call(this, e);
    for (const c of carts.list) {
      if (c.back > 0) { c.back -= dt; if (c.back <= 0 && !c.to && c !== this.carting) this.sendCart(c, false); }
      clack.call(this, c, dt);
    }
    sit.call(this, dt);
  }
  if (carts.list.length || winches.list.length || this.mineCartView?.carts.size || this.mineCartView?.winches.size) {
    const p = this.player.position, far = this.renderDistance ?? 64;
    this.mineCartView?.update(carts, winches, dt, {
      near: (x, z) => Math.hypot(x - p.x, z - p.z) < far,
      working: (w) => w.running && working && this.winchNear(w),
      holds: (w) => { const c = cartsOn.call(this, w)[0], h = c && holderOf.call(this, c); return h ? { cells: lineFor.call(this, w).cells, u: h.i } : null; },
    });
  }
  this.ui?.duiltUI?.tickWinch?.();
}

/** The stick along the cart's trail: forward is the way you look. */
function pushOf(c) {
  const z = this.player.moveInput().z;
  if (!z) return 0;
  const p = this.duilt.carts.at(c), yaw = this.player.yaw, along = -Math.sin(yaw) * Math.sin(p.yaw) - Math.cos(yaw) * Math.cos(p.yaw);
  return Math.sign(along) * Math.sign(z);
}

/** You, in it: your place, and your view turning with it round a corner. */
function sit(dt) {
  const c = this.carting;
  if (!c) return;
  const at = this.duilt.carts.at(c), p = this.player;
  // Sent somewhere in one go (a respawn, a bed): the cart stays behind.
  if (this.cartSat && Math.hypot(p.position.x - this.cartSat.x, p.position.z - this.cartSat.z) > 12) { this.cartSat = null; return void this.leaveCart(true); }
  p.position.set(at.x, at.y + SEAT, at.z);
  p.velocity?.set?.(0, 0, 0);
  p.fallPeak = null; p.landing = 0; // rolling down a slope is not a fall
  this.cartSat = { x: at.x, z: at.z };
  const turn = Math.atan2(Math.sin(at.yaw - this.cartYaw), Math.cos(at.yaw - this.cartYaw));
  p.yaw += turn;
  this.cartYaw = at.yaw;
  // The view leans with the slope, so the rails ahead stay in it.
  const ahead = -Math.sin(p.yaw) * Math.sin(at.yaw) - Math.cos(p.yaw) * Math.cos(at.yaw);
  const lean = Math.atan(this.duilt.carts.slopeAt(c)) * ahead * LEAN, step = (lean - this.cartTilt) * Math.min(1, dt * 3);
  this.cartTilt += step;
  p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch + step));
  p.syncCamera?.();
}

/** A click at every rail joint. */
function clack(c, dt) {
  if (Math.abs(c.speed) < 0.6) return;
  c.joint = (c.joint ?? 0) + Math.abs(c.speed) * dt;
  if (c.joint < 2) return;
  c.joint %= 2;
  const at = this.duilt.carts.cellOf(c);
  this.sound?.cartClack?.(at, Math.min(1, 0.35 + Math.abs(c.speed) / 14));
}

/** A cart at the end of its line: into the chest there, if there is one. */
function atEnd({ cart, speed, sent }) {
  const at = this.duilt.carts.cellOf(cart), p = this.player.position, near = Math.hypot(at.x - p.x, at.z - p.z) < NEAR_YOU && Math.abs(at.y - p.y) < 6;
  if (speed > 2) this.sound?.cartStop?.(at);
  this.editedAt = Date.now();
  if (!sent && !(cart === this.carting && speed > 0.5)) return;
  const had = cart.load?.slots.some(Boolean), t = had ? tipOut.call(this, cart) : null;
  if (t?.n) { this.sound?.chest?.(); say(this, 'xp', `${t.n} things tipped into the chest`, t.left ? 'The chest is full, the rest stays in the cart.' : undefined); }
  else if (had && sent?.up && !near) say(this, 'xp', 'The cart is at the top', 'Stand a chest beside its last rail and it empties itself.');
  if (sent?.up && t?.n && !t.left) cart.back = BACK_AFTER;
}
