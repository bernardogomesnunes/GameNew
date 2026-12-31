import { AIR, FACING_STEP, isFluid, isSystemBlock, turned, LICHEN_STONE } from '../config/blocks.js';
import { overLibrary, touchesLibrary } from '../world/library.js';
import { isRail, nextRail } from '../world/Trains.js';
import { NATURAL, WALLING, drillLine, lava, placeAhead } from './Drills.js';

/**
 * AGE-6: the Winch, which digs a way down for the mine carts. Set down and
 * started, it cuts a shaft that drops one block a step, three wide, with a
 * rail down the middle and a stair beside it. Where it breaks into a cave it
 * goes on in the open on a wooden trestle, down to the cave's floor or to the
 * water. Each step takes a rail; each open one takes planks as well.
 *
 * The rock it cuts is not handed over, the same as a mine's stairs. When it
 * is done it winds carts up its line (world/Carts.js).
 *
 * Only the rules are here. The game side is game/GameCarts.js, the machine
 * and its carts are drawn by render/MineCartView.js.
 */

/** Seconds a step takes in rock, and out in the open. */
export const ROCK_SECONDS = 12, OPEN_SECONDS = 5;
/** Planks an open step takes. */
export const STEP_PLANKS = 3;
/** The most rails and planks it holds. */
export const WINCH_RAILS = 128, WINCH_PLANKS = 256;
/** The most winches one world holds. */
export const WINCHES_MAX = 6;
/** Level track in front of it before the way down starts, and where it comes out. */
export const LEVEL = 3;
/** How high it cuts over the rail. A slope wants more than a level drift. */
const TALL = 4;
/** It counts as a cave when this many steps in a row are open, this far under the land. */
const CAVE_STEPS = 6, CAVE_UNDER = 12;
/** The lowest a rail goes. */
const LOWEST = 6;
/** The most corners in one line. */
const TURNS = 8;
/** The longest post under a trestle. */
const POST_MAX = 48;
const TICK_MAX = 0.5;

const RAIL = 378, PLANKS = 7, STONE_STAIRS = 29, WOOD_STAIRS = 30, POST = 289, LANTERN = 26;

/** Where a line starts: the winch's own cell. A state says where the last rail lies and how the line goes on from it. */
const start = (w) => ({ x: w.x, y: w.y, z: w.z, f: w.facing, k: 0, open: 0, cave: false, flat: LEVEL, turn: 0, turns: 0 });

/** The rail of the step after `s`: level or one down. */
function railAfter(s) {
  const [fx, fz] = FACING_STEP[s.f];
  return { x: s.x + fx, y: s.y - (s.flat ? 0 : 1), z: s.z + fz };
}
/** `side` to the right of the rail `r` and `up` from it, for a line that runs the way `f`. */
function beside(r, f, side, up) {
  const [sx, sz] = FACING_STEP[(f + 1) & 3];
  return { x: r.x + sx * side, y: r.y + up, z: r.z + sz * side };
}

/** The cells it stands on: three wide, two long. */
export function winchBox(w) {
  const [fx, fz] = FACING_STEP[w.facing], [sx, sz] = FACING_STEP[(w.facing + 1) & 3];
  const a = [w.x - fx - sx, w.z - fz - sz], b = [w.x + sx, w.z + sz];
  return { minX: Math.min(a[0], b[0]), maxX: Math.max(a[0], b[0]), minZ: Math.min(a[1], b[1]), maxZ: Math.max(a[1], b[1]), minY: w.y, maxY: w.y + 1 };
}

/** One line for how it ended or why it stands still. */
export function winchLine(why) {
  switch (why?.code) {
    case 'cave': return 'It has reached the floor of a cave';
    case 'lake': return 'It has reached water';
    case 'bottom': return 'This is as deep as it goes';
    case 'rails': return 'It is out of rails';
    case 'planks': return 'It is out of planks';
    default: return drillLine(why);
  }
}
/** Ends that are not failures: the line is as long as it will ever be. */
export const ARRIVED = new Set(['cave', 'lake', 'bottom']);

const solid = (world, c) => { const id = world.getBlock(c.x, c.y, c.z); return id !== AIR && !isFluid(id) && world.isCollidable(c.x, c.y, c.z); };

/** Whether the step after `s` is out in the open: 10 of its 12 cells are air already. */
function isOpen(world, s) {
  const r = railAfter(s);
  let clear = 0;
  for (let side = -1; side <= 1; side++) for (let up = 0; up < TALL; up++) { const c = beside(r, s.f, side, up); if (world.getBlock(c.x, c.y, c.z) === AIR) clear++; }
  return clear >= 10;
}
/** The rail `n` steps down the line from `s`. */
function ahead(s, n) { const [fx, fz] = FACING_STEP[s.f]; return { x: s.x + fx * n, y: s.y - n, z: s.z + fz * n }; }
/** How far under the rail at `s` the ground is; water counts as ground. */
function drop(world, s) {
  let n = 1;
  while (n < 90 && s.y - n > 0 && [AIR, PLANKS].includes(world.getBlock(s.x, s.y - n, s.z))) n++;
  return n;
}
/** Which way to turn at a cave's wall: the one with more open steps after it, or that comes to the floor. 0 when neither has 6. */
function bestTurn(world, s) {
  const [fx, fz] = FACING_STEP[s.f], corner = { x: s.x + 2 * fx, y: s.y, z: s.z + 2 * fz };
  let best = 0, most = 5;
  for (const turn of [1, -1]) {
    let t = { ...corner, f: (s.f + turn) & 3, flat: 1 }, n = 0;
    while (n < 30 && t.y > LOWEST && isOpen(world, t)) { t = { ...railAfter(t), f: t.f, flat: 0 }; n++; }
    if (n > 1 && n < 6 && drop(world, t) <= 3) n = 6;
    if (n > most) { most = n; best = turn; }
  }
  return best;
}

/**
 * What the step after `s` would do: { cells: [{ x, y, z, id, next }], after,
 * planks, seconds }, `after` the state it leaves, or { why: { code, of } }.
 * Nothing in the world changes.
 */
export function planShaft(world, duilt, s) {
  // In a cave: down on its floor it is done. A wall close ahead and the floor still far down, and it turns along the wall.
  if (s.cave && !s.flat) {
    const down = drop(world, s);
    if (!isOpen(world, s)) {
      if (down <= 4) return { why: { code: 'cave' } };
      s = { ...s, cave: false };
    } else if (down > 6 && s.turns < TURNS && !isOpen(world, { ...s, ...ahead(s, 3) })) {
      const turn = bestTurn(world, s);
      if (turn) s = { ...s, flat: 2, turn, turns: s.turns + 1 };
    }
  }
  const rail = railAfter(s), at = (side, up) => beside(rail, s.f, side, up);
  if (rail.y < LOWEST) return { why: { code: 'bottom' } };
  const far = at(2, TALL), near = at(-2, -1);
  const box = { minX: Math.min(far.x, near.x), maxX: Math.max(far.x, near.x), minZ: Math.min(far.z, near.z), maxZ: Math.max(far.z, near.z), minY: near.y, maxY: far.y };
  const taken = placeAhead(world, duilt, box);
  const over = taken?.of === 'library' && !touchesLibrary(world.gen, box); // high over its roof
  if (taken && !over) return { why: taken };
  if (duilt && !(duilt.territory.contains(near.x, near.z) && duilt.territory.contains(far.x, far.z))) return { why: { code: 'border' } };

  const cells = [], put = (c, next) => { const id = world.getBlock(c.x, c.y, c.z); if (id !== next) cells.push({ ...c, id, next }); };
  const deep = (world.gen?.heightAt ? world.gen.heightAt(rail.x, rail.z) - rail.y : CAVE_UNDER) >= CAVE_UNDER;
  let wet = false;
  for (let side = -2; side <= 2; side++) for (let up = -1; up <= TALL; up++) {
    const c = at(side, up), id = world.getBlock(c.x, c.y, c.z), own = Math.abs(side) < 2 && up >= 0 && up < TALL;
    if (id === AIR) continue;
    if (lava(id)) return { why: { code: 'lava' } };
    if (isFluid(id)) { if (up === (s.flat ? 0 : -1)) wet = true; else if (up >= 0) return { why: { code: 'water' } }; continue; }
    if (!own) continue;
    if (isSystemBlock(id)) return { why: { code: 'hard' } };
    if (!(NATURAL.has(id) || id === LICHEN_STONE)) return { why: { code: 'built', of: id } };
    if (WALLING.has(id) && world.gen?.heightAt && c.y >= world.gen.heightAt(c.x, c.z)) return { why: { code: 'made' } };
  }
  if (wet) return { why: { code: s.cave ? 'lake' : 'water' } };

  const air = isOpen(world, s), open = air ? s.open + 1 : 0;
  let planks = 0;
  for (let side = -1; side <= 1; side++) {
    for (let up = 0; up < TALL; up++) {
      let next = AIR;
      if (up === 0 && side === 0) next = RAIL;
      // The stair climbs back towards the winch.
      else if (up === 0 && side === -1 && !s.flat) next = turned(air ? WOOD_STAIRS : STONE_STAIRS, (s.f + 2) & 3);
      else if (up === 0 && side === 1 && s.k % 8 === 4 && !s.turn) next = LANTERN; // none in a corner's way
      put(at(side, up), next);
    }
    const floor = at(side, -1);
    if (!solid(world, floor)) { put(floor, PLANKS); planks++; }
  }
  // Every fourth open step stands on two posts, down to whatever is there.
  if (planks && s.k % 4 === 0 && !overLibrary(world.gen, box)) for (const side of [-1, 1]) {
    const leg = [];
    for (let up = -2; up >= -POST_MAX; up--) {
      const c = at(side, up), id = world.getBlock(c.x, c.y, c.z);
      if (c.y < 1) break;
      if (id !== AIR && !isFluid(id)) { for (const p of leg) put(p, POST); break; }
      leg.push(c);
    }
  }
  const corner = s.flat === 1 && s.turn;
  return {
    cells, planks: planks ? STEP_PLANKS : 0, seconds: air ? OPEN_SECONDS : ROCK_SECONDS,
    after: { ...rail, f: corner ? (s.f + s.turn) & 3 : s.f, k: s.k + 1, open, cave: s.cave || (deep && open >= CAVE_STEPS), flat: corner ? 1 : Math.max(0, s.flat - 1), turn: corner ? 0 : s.turn, turns: s.turns },
  };
}

/** How the whole way would go from where it is now: { rails, planks, seconds, deep, turns, why }. Nothing changes. */
export function survey(world, duilt, w) {
  let rails = 0, planks = 0, seconds = 0, s = w.s ?? start(w);
  for (;;) {
    const p = planShaft(world, duilt, s);
    if (p.why || rails >= 200) return { rails, planks, seconds, deep: w.y - s.y, turns: s.turns, why: p.why ?? { code: 'bottom' }, end: s };
    rails++; planks += p.planks; seconds += p.seconds; s = p.after;
  }
}

/** The rails a winch holds, from its own end down: every cell of the line that starts in front of it. */
export function lineOf(world, w) {
  const [fx, fz] = FACING_STEP[w.facing], first = [0, -1, 1].map((dy) => ({ x: w.x + fx, y: w.y + dy, z: w.z + fz })).find((c) => isRail(world, c.x, c.y, c.z));
  if (!first) return [];
  const out = [first], seen = new Set([`${first.x},${first.y},${first.z}`]);
  for (let from = { x: w.x, y: first.y, z: w.z }, at = first; out.length < LINE_MAX;) {
    const next = nextRail(world, from, at);
    if (!next || seen.has(`${next.x},${next.y},${next.z}`)) break;
    out.push(next); seen.add(`${next.x},${next.y},${next.z}`);
    from = at; at = next;
  }
  return out;
}
const LINE_MAX = 400;

const whole = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));

/** A saved state, or null when it is not one. */
function stateOf(r) {
  if (!r || ![r.x, r.y, r.z].every(Number.isInteger)) return null;
  return { x: r.x, y: r.y, z: r.z, f: whole(r.f, 3), k: whole(r.k, 200), open: whole(r.open, 200), cave: !!r.cave, flat: whole(r.flat, LEVEL), turn: Math.sign(Number(r.turn) || 0), turns: whole(r.turns, TURNS) };
}

export class Winches {
  constructor() { this.list = []; this.nextId = 1; }

  place(x, y, z, facing) {
    const w = { id: this.nextId++, x, y, z, facing: facing & 3, s: null, t: 0, rails: 0, planks: 0, running: false, why: null, told: true, plan: null };
    this.list.push(w);
    return w;
  }
  remove(w) {
    const i = this.list.indexOf(w);
    if (i >= 0) this.list.splice(i, 1);
    return i >= 0;
  }
  /** Turned a quarter: only before its first step. */
  turn(w, by) {
    if (w.s || w.running) return false;
    w.facing = (w.facing + by) & 3;
    w.why = w.plan = null;
    return true;
  }

  start(w, world, duilt, endless = false) {
    const plan = this.next(w, world, duilt, endless);
    w.running = !plan.why;
    w.why = plan.why ?? null;
    w.told = !!plan.why;
    w.plan = plan.why ? null : plan;
    return { ok: !plan.why, why: plan.why };
  }
  stop(w, why = null) { w.running = false; w.why = why; w.plan = null; }

  /** The next step's plan, or what it lacks for it. */
  next(w, world, duilt, endless) {
    const plan = planShaft(world, duilt, w.s ?? start(w));
    if (plan.why || endless) return plan;
    if (w.rails < 1) return { why: { code: 'rails' } };
    if (w.planks < plan.planks) return { why: { code: 'planks' } };
    return plan;
  }

  secondsLeft(w) { return Math.max(0, (w.plan?.seconds ?? ROCK_SECONDS) - w.t); }

  /**
   * One frame of every winch. `env`: world, duilt, endless, near(w), blocked(w, plan),
   * apply(changes) puts the blocks down, onStep(w, changes), onStop(w).
   */
  tick(dt, env) {
    for (const w of [...this.list]) {
      w.held = false;
      if (!w.running || !env.near(w)) continue;
      const halt = (why) => { this.stop(w, why); env.onStop?.(w); };
      w.plan ??= this.next(w, env.world, env.duilt, env.endless);
      if (w.plan.why) { halt(w.plan.why); continue; }
      w.t = Math.min(w.plan.seconds, w.t + Math.min(dt, TICK_MAX));
      if (w.t < w.plan.seconds) continue;
      // The land may have changed while it worked, so it looks again before it cuts.
      const plan = this.next(w, env.world, env.duilt, env.endless);
      if (plan.why) { halt(plan.why); continue; }
      if (env.blocked?.(w, plan)) { w.held = true; continue; }
      const changes = plan.cells.map((c) => ({ x: c.x, y: c.y, z: c.z, prev: c.id, next: c.next }));
      if (!env.apply(changes)) { halt({ code: 'hard' }); continue; }
      if (!env.endless) { w.rails--; w.planks -= plan.planks; }
      w.s = plan.after; w.t = 0;
      env.onStep?.(w, changes);
      const next = this.next(w, env.world, env.duilt, env.endless);
      if (next.why) halt(next.why); else w.plan = next;
    }
  }

  toJSON() {
    if (!this.list.length) return undefined;
    return this.list.map((w) => ({ x: w.x, y: w.y, z: w.z, f: w.facing, ...(w.s ? { s: { ...w.s } } : {}), t: Math.round(w.t * 100) / 100, rails: w.rails, planks: w.planks, on: w.running ? 1 : 0, ...(w.why ? { why: w.why } : {}) }));
  }
  loadJSON(data) {
    this.list = [];
    for (const r of Array.isArray(data) ? data : []) {
      if (![r?.x, r?.y, r?.z].every(Number.isInteger) || this.list.length >= WINCHES_MAX) continue;
      const w = this.place(r.x, r.y, r.z, whole(r.f, 3));
      Object.assign(w, { s: stateOf(r.s), t: Math.max(0, Math.min(ROCK_SECONDS, Number(r.t) || 0)), rails: whole(r.rails, WINCH_RAILS), planks: whole(r.planks, WINCH_PLANKS), running: !!r.on, told: !r.on,
        why: r.why?.code ? { code: String(r.why.code), ...(['string', 'number'].includes(typeof r.why.of) ? { of: r.why.of } : {}) } : null });
    }
  }
}
