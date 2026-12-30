import { isRail, nextRail, railNeighbours, railPoint } from './Trains.js';

/**
 * AGE-6: mine carts. One block long, on the same rails as the trains. A cart
 * has no engine: it rolls down by its own weight, you can push it along the
 * level, and a Winch (duilt/Winch.js) winds it back up its line.
 *
 * Each cart keeps the stretch of rail it is on as a `trail` of cells and how
 * far along it stands (`u`, in cells). Sent somewhere, it reads the whole way
 * first, so it still gets there when you have walked off.
 *
 * Pure logic: game/GameCarts.js drives it, render/MineCartView.js draws it.
 */

export const CART_SLOTS = 27;
/** The most carts one world holds. */
export const CARTS_MAX = 12;
/** Blocks a second: the most it does, pushed on the level, and wound up a line. */
export const FASTEST = 11, PUSHED = 4, WOUND = 5, SENT = 8;
const WEIGHT = 6, PUSH = 3, BRAKE = 8, DRAG = 0.5;
/** The longest way it reads ahead when it is sent. */
const FAR = 500;

const same = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;
const whole = (c) => [c?.x, c?.y, c?.z].every(Number.isInteger);

export class Carts {
  /** @param makeLoad (saved?) → what a cart carries, given by DuiltGame. */
  constructor({ world, makeLoad = null }) {
    this.world = world;
    this.makeLoad = makeLoad;
    this.list = [];
    this.nextId = 1;
  }

  /** A cart set down on the rail at `at`. Returns { ok, reason, cart }. */
  place(at) {
    const w = this.world;
    if (!isRail(w, at.x, at.y, at.z)) return { ok: false, reason: 'Set it down on a rail.' };
    const near = railNeighbours(w, at);
    if (!near.length) return { ok: false, reason: 'It needs a line of rail, 2 long at least.' };
    if (this.list.some((c) => same(this.cellOf(c), at))) return { ok: false, reason: 'A cart stands there already.' };
    const cart = { id: this.nextId++, trail: [{ ...at }, near[0]], u: 0, speed: 0, to: null, load: this.makeLoad?.() ?? null };
    this.list.push(cart);
    return { ok: true, cart };
  }

  remove(cart) {
    const i = this.list.indexOf(cart);
    if (i >= 0) this.list.splice(i, 1);
    return i >= 0;
  }

  /** The rail cell it stands on. */
  cellOf(c) { return c.trail[Math.max(0, Math.min(c.trail.length - 1, Math.round(c.u)))]; }

  /** One more cell read on to the front (`way` 1) or the back (-1) of its trail. False at the end of the line. */
  read(c, way) {
    const t = c.trail, n = t.length;
    const next = way > 0 ? nextRail(this.world, t[n - 2], t[n - 1]) : nextRail(this.world, t[1], t[0]);
    if (!next || t.some((o) => same(o, next))) return false;
    if (way > 0) t.push(next); else { t.unshift(next); c.u++; }
    return true;
  }

  /**
   * Sent to the end of its line nearer to `cell` (`up` true: a winch's end),
   * or the other one. It reads the way there now. Returns false when it
   * stands there already.
   */
  send(c, cell, up) {
    for (let i = 0; i < FAR && this.read(c, 1); i++);
    for (let i = 0; i < FAR && this.read(c, -1); i++);
    const last = c.trail.length - 1, from = (o) => Math.abs(o.x - cell.x) + Math.abs(o.y - cell.y) + Math.abs(o.z - cell.z);
    const top = from(c.trail[0]) < from(c.trail[last]) ? 0 : last, to = up ? top : last - top;
    if (Math.abs(c.u - to) < 0.02) return false;
    c.to = { way: to ? 1 : -1, up };
    c.speed = 0;
    return true;
  }

  /**
   * Every frame. `push(cart)` is -1..1 along its trail from whoever rides
   * it, `wound(cart)` whether a winch holds its line, `ridden(cart)` whether
   * somebody is in it: an empty cart stands on its brake. Returns the carts that
   * came to the end of their line this frame: [{ cart, speed, sent }].
   */
  tick(dt, { push = () => 0, wound = () => false, ridden = () => true } = {}) {
    const ended = [];
    for (const c of this.list) {
      const slope = this.slopeAt(c), p = c.to ? 0 : push(c);
      if (!c.to && !ridden(c)) c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), BRAKE * dt);
      else if (c.to) {
        const top = c.to.up ? WOUND : SENT;
        c.speed += Math.sign(c.to.way * top - c.speed) * Math.min(Math.abs(c.to.way * top - c.speed), 6 * dt);
      } else {
        const climbing = p && Math.sign(p) === Math.sign(slope) && slope;
        if (climbing && wound(c)) c.speed += Math.sign(p * WOUND - c.speed) * Math.min(Math.abs(p * WOUND - c.speed), 9 * dt);
        else {
          let a = -slope * WEIGHT;
          if (p) a += Math.sign(p) !== Math.sign(c.speed) && Math.abs(c.speed) > 0.2 ? p * BRAKE : Math.abs(c.speed) < PUSHED ? p * PUSH : 0;
          c.speed += a * dt;
          // On the level it rolls out; on a slope only a brake holds it.
          if (!p) c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), DRAG * dt);
          c.speed = Math.max(-FASTEST, Math.min(FASTEST, c.speed));
        }
      }
      if (!c.speed) continue;
      const was = c.speed;
      if (this.move(c, c.speed * dt)) continue;
      // Leaning on the end of a slope it comes to it again every frame: said once.
      if (c.to || Math.abs(was) > 0.3) ended.push({ cart: c, speed: Math.abs(was), sent: c.to });
      c.speed = 0;
      c.to = null;
    }
    return ended;
  }

  /** How it leans where it stands: 1 climbing towards the front of its trail, -1 falling, 0 level. */
  slopeAt(c) {
    const i = Math.max(0, Math.min(c.trail.length - 2, Math.floor(c.u)));
    return c.trail[i + 1].y - c.trail[i].y;
  }

  /** Moves it `ds` along the way it points. False when it came to the end. */
  move(c, ds) {
    c.u += ds / (this.slopeAt(c) ? Math.SQRT2 : 1);
    while (c.u > c.trail.length - 1) if (!this.read(c, 1)) { c.u = c.trail.length - 1; return false; }
    while (c.u < 0) if (!this.read(c, -1)) { c.u = 0; return false; }
    // A rail taken up in front of it: the line ends there now. One sent out of sight goes by what it read.
    if (!c.to) {
      const i = ds > 0 ? Math.ceil(c.u) : Math.floor(c.u), o = c.trail[i];
      if (o && !isRail(this.world, o.x, o.y, o.z)) {
        if (ds > 0) { c.trail.length = Math.max(2, i); c.u = Math.min(c.u, c.trail.length - 1); }
        else { c.trail.splice(0, Math.min(i + 1, c.trail.length - 2)); c.u = 0; }
        return false;
      }
      this.trim(c);
    }
    return true;
  }

  /** Forgets the rail more than 3 cells away. */
  trim(c) {
    const front = Math.ceil(c.u) + 3, back = Math.floor(c.u) - 3;
    if (c.trail.length > front + 1) c.trail.length = front + 1;
    if (back > 0) { c.trail.splice(0, back); c.u -= back; }
  }

  /** Where it is drawn: { x, y, z, yaw, pitch }, its front down its trail. */
  at(c) {
    const p = railPoint(c.trail, c.u), a = railPoint(c.trail, c.u - 0.45), b = railPoint(c.trail, c.u + 0.45);
    const dx = b.x - a.x, dz = b.z - a.z;
    return { ...p, yaw: Math.atan2(dx, dz), pitch: Math.atan2(b.y - a.y, Math.hypot(dx, dz) || 1) };
  }

  toJSON() {
    if (!this.list.length) return undefined;
    return this.list.map((c) => {
      const i = Math.max(0, Math.min(c.trail.length - 2, Math.floor(c.u)));
      return { a: c.trail[i], b: c.trail[i + 1], u: Math.round((c.u - i) * 100) / 100, ...(c.to || c.resume != null ? { up: c.to ? !!c.to.up : c.resume } : {}), ...(c.load ? { load: c.load.toJSON() } : {}) };
    });
  }
  loadJSON(data) {
    this.list = [];
    for (const r of Array.isArray(data) ? data : []) {
      if (!whole(r?.a) || !whole(r?.b) || this.list.length >= CARTS_MAX) continue;
      this.list.push({ id: this.nextId++, trail: [{ x: r.a.x, y: r.a.y, z: r.a.z }, { x: r.b.x, y: r.b.y, z: r.b.z }], u: Math.max(0, Math.min(1, Number(r.u) || 0)), speed: 0, to: null, ...(typeof r.up === 'boolean' ? { resume: r.up } : {}), load: this.makeLoad?.(r.load) ?? null });
    }
  }
}
