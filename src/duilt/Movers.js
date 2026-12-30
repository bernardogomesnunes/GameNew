import {
  AIR, BLOCKS_BY_ID, BOOKCASE, FACING_STEP, LEVER_WALL, PUSH_STEP, SECRET_LEVER, STORAGE_INTERFACE,
  blockName, isFluid, isLever, isMover, moverFor,
  isClear,
} from '../config/blocks.js';
import { cropOf } from '../config/crops.js';
import { plantOf } from '../config/fruitPlants.js';
import { mushyOf } from './MushyLogs.js';

/**
 * UNDER-4: the Mover, a block that slides the blocks in front of it, and the
 * levers that switch it. Owner: "on the library we can have a secret door (I
 * think we need some kind of mechanic that allows moving blocks)".
 *
 * What moves: the block touching the Mover's face and every block of the same
 * kind joined to it by its faces, up to GROUP_MAX. A Secret Lever is of the
 * bookcase's kind, so it goes along with its wall.
 *
 * The blocks change place in one go, and the slide you see is drawn over that
 * (render/MoverView.js). So the world, and any save of it, never holds half a
 * move: every block is in the old place or in the new one.
 *
 * A record is only kept for a Mover that is out, or that was set by hand. A
 * Mover the land came with has none, and works from the block alone.
 */

/** The furthest a Mover pushes, and the most blocks it moves. */
export const PUSH_MAX = 4;
export const GROUP_MAX = 12;
/** A lever switches every Mover this near, counted along each axis. */
export const LEVER_REACH = 6;

/** The shapes that slide. Whatever opens, holds something, is worked at or hangs from something stays where it is. */
const SLIDES = new Set(['cube', 'slab', 'slab_top', 'stair', 'wall', 'pillar', 'window', 'panel_plain', 'panel_pattern', 'panel_twotone', 'fence', 'roof', 'path', 'chimney']);
const SIX = PUSH_STEP;
const keyOf = (x, y, z) => `${x},${y},${z}`;

/** What a block counts as when a group is put together: its kind, whichever way it is turned. */
export function kindOf(id) {
  if (id === SECRET_LEVER) return BOOKCASE;
  return BLOCKS_BY_ID.get(id)?.stateOf ?? id;
}

/** Whether a Mover can slide this block. */
export function slides(id) {
  const b = BLOCKS_BY_ID.get(id);
  if (!b || b.system || b.station || b.crop || isFluid(id) || isMover(id) || id === STORAGE_INTERFACE) return false;
  return SLIDES.has(b.shape ?? 'cube') && !cropOf(id) && !mushyOf(id) && !plantOf(id);
}

/** Whether a block grows out of the one under it. */
const grows = (id) => !!cropOf(id) || !!plantOf(id) || BLOCKS_BY_ID.get(id)?.shape === 'sapling';

/**
 * The blocks a Mover at (x, y, z) facing `push` would take along:
 * { cells: [{ x, y, z, id }], kind }, or { why } when there is nothing to move.
 */
export function groupOf(world, { x, y, z }, push) {
  const [dx, dy, dz] = PUSH_STEP[push];
  const first = { x: x + dx, y: y + dy, z: z + dz };
  const id = world.getBlock(first.x, first.y, first.z);
  if (id === AIR || isFluid(id) || !world.inBounds(first.x, first.y, first.z)) return { why: 'nothing' };
  if (!slides(id)) return { why: 'fixed', id };
  const kind = kindOf(id);
  const cells = [{ ...first, id }], seen = new Set([keyOf(first.x, first.y, first.z)]);
  for (let i = 0; i < cells.length; i++) {
    for (const [ax, ay, az] of SIX) {
      const c = { x: cells[i].x + ax, y: cells[i].y + ay, z: cells[i].z + az };
      const key = keyOf(c.x, c.y, c.z);
      if (seen.has(key) || !world.inBounds(c.x, c.y, c.z)) continue;
      const other = world.getBlock(c.x, c.y, c.z);
      if (kindOf(other) !== kind || !slides(other)) continue;
      if (cells.length >= GROUP_MAX) return { why: 'many', id };
      seen.add(key);
      cells.push({ ...c, id: other });
    }
  }
  return { cells, kind };
}

/** How many blocks long a group is along the way it is pushed: what a Mover nobody has set pushes by. */
export function lengthAlong(cells, push) {
  const axis = PUSH_STEP[push].findIndex((v) => v !== 0);
  const at = cells.map((c) => [c.x, c.y, c.z][axis]);
  return Math.min(PUSH_MAX, Math.max(...at) - Math.min(...at) + 1);
}

/**
 * Slides `cells` `far` blocks along `step`. Returns the move:
 * { from, to, changes, swept, step, far }, or { why, ...} for what is in the way.
 * `changes` is the whole of it, each cell once: { x, y, z, prev, next }.
 */
export function slide(world, cells, step, far) {
  const from = new Map(cells.map((c) => [keyOf(c.x, c.y, c.z), c]));
  const swept = new Map();
  for (const c of cells) {
    const over = world.getBlock(c.x, c.y + 1, c.z);
    if (!from.has(keyOf(c.x, c.y + 1, c.z)) && grows(over)) return { why: 'grows', id: over };
    for (let k = 1; k <= far; k++) {
      const t = { x: c.x + step[0] * k, y: c.y + step[1] * k, z: c.z + step[2] * k };
      const key = keyOf(t.x, t.y, t.z);
      if (from.has(key) || swept.has(key)) continue;
      if (!world.inBounds(t.x, t.y, t.z)) return { why: 'edge' };
      const id = world.getBlock(t.x, t.y, t.z);
      if (!isClear(id)) return { why: isFluid(id) ? 'water' : 'blocked', id, at: t };
      swept.set(key, t);
    }
  }
  const to = cells.map((c) => ({ x: c.x + step[0] * far, y: c.y + step[1] * far, z: c.z + step[2] * far, id: c.id }));
  const next = new Map([...from.keys()].map((key) => [key, AIR]));
  for (const c of to) next.set(keyOf(c.x, c.y, c.z), c.id);
  const changes = [];
  for (const [key, id] of next) {
    const [x, y, z] = key.split(',').map(Number);
    const prev = from.get(key)?.id ?? AIR;
    if (prev !== id) changes.push({ x, y, z, prev, next: id });
  }
  return { from: cells, to, changes, swept: [...swept.values()], step, far };
}

/** What is in the way, in one line. */
export function whyNot(r, name = blockName) {
  switch (r.why) {
    case 'nothing': return 'Nothing stands in front of it.';
    case 'many': return `More than ${GROUP_MAX} ${name(r.id)} blocks are joined there.`;
    case 'fixed': return `${name(r.id)} does not slide.`;
    case 'grows': return `${name(r.id)} is growing on it.`;
    case 'edge': return 'The world ends there.';
    case 'body': return 'Somebody is in the way.';
    case 'you': return 'You are in the way.';
    case 'building': return 'A building stands there. Unlock it first.';
    case 'border': return 'That would cross your border.';
    default: return `${name(r.id)} is in the way.`;
  }
}

/** Every Mover a lever at (x, y, z) switches. */
export function moversNear(world, { x, y, z }) {
  return near(world, x, y, z, isMover);
}
/** Every lever that switches a Mover at (x, y, z). */
export function leversNear(world, { x, y, z }) {
  return near(world, x, y, z, isLever);
}
function near(world, x, y, z, is) {
  const out = [], R = LEVER_REACH;
  for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    if (!world.inBounds(x + dx, y + dy, z + dz)) continue;
    const id = world.getBlock(x + dx, y + dy, z + dz);
    if (is(id)) out.push({ x: x + dx, y: y + dy, z: z + dz, id });
  }
  return out;
}

export class Movers {
  constructor() { this.list = new Map(); }

  /** The record of the Mover standing at (x, y, z), or null. One left behind by another block is dropped. */
  get(world, x, y, z) {
    const key = keyOf(x, y, z), r = this.list.get(key);
    if (!r) return null;
    if (world.getBlock(x, y, z) !== moverFor(r.push)) { this.list.delete(key); return null; }
    if (r.out) {
      // A pushed block that was dug up, or built over, is no longer the Mover's to draw back.
      r.out.cells = r.out.cells.filter((c) => world.getBlock(c.x, c.y, c.z) === c.id);
      if (!r.out.cells.length) r.out = null;
    }
    return r;
  }

  isOut(world, x, y, z) { return !!this.get(world, x, y, z)?.out; }

  /** How far it is set to push, 1 to 4, or null for as far as its blocks are long. */
  farOf(world, x, y, z) { return this.get(world, x, y, z)?.far ?? null; }

  /** Sets how far it pushes. Not while it is out: false then. */
  setFar(world, x, y, z, far) {
    const id = world.getBlock(x, y, z);
    if (!isMover(id) || !Number.isInteger(far) || far < 1 || far > PUSH_MAX) return false;
    const r = this.get(world, x, y, z);
    if (r?.out) return false;
    this.list.set(keyOf(x, y, z), { x, y, z, push: id - moverFor(0), far, out: null });
    return true;
  }

  /** Forgets the Mover at (x, y, z). What it pushed out stays where it is. */
  remove(x, y, z) { this.list.delete(keyOf(x, y, z)); }

  /** After the block itself was turned another way: the record follows. */
  turned(world, x, y, z) {
    const r = this.list.get(keyOf(x, y, z)), id = world.getBlock(x, y, z);
    if (r && isMover(id)) r.push = id - moverFor(0);
  }

  /** What switching the Mover at `at` would do: a move (see slide) with `out` for after it, or { why }. Changes nothing. */
  plan(world, at) {
    const push = world.getBlock(at.x, at.y, at.z) - moverFor(0);
    const step = PUSH_STEP[push];
    if (!step) return { why: 'nothing' };
    const r = this.get(world, at.x, at.y, at.z);
    if (r?.out) {
      const back = step.map((v) => -v);
      return { ...slide(world, r.out.cells, back, r.out.far), at, push, out: false };
    }
    const group = groupOf(world, at, push);
    if (group.why) return group;
    const far = r?.far ?? lengthAlong(group.cells, push);
    return { ...slide(world, group.cells, step, far), at, push, out: true };
  }

  /** Carries out a plan: every block at once, and the record with it. */
  commit(world, move) {
    for (const c of move.changes) world.setBlock(c.x, c.y, c.z, c.next);
    const { x, y, z } = move.at, key = keyOf(x, y, z);
    const far = this.list.get(key)?.far ?? null;
    if (move.out) this.list.set(key, { x, y, z, push: move.push, far, out: { far: move.far, cells: move.to } });
    else if (far) this.list.set(key, { x, y, z, push: move.push, far, out: null });
    else this.list.delete(key);
  }

  /** Whether a lever at (x, y, z) shows as thrown: a Mover it switches is out. */
  leverDown(x, y, z) {
    const R = LEVER_REACH;
    for (const r of this.list.values()) {
      if (r.out && Math.abs(r.x - x) <= R && Math.abs(r.y - y) <= R && Math.abs(r.z - z) <= R) return true;
    }
    return false;
  }

  /** [x, y, z, push, far or 0, how far it is out or 0, ...x, y, z, id of each block it holds out]. */
  toJSON() {
    if (!this.list.size) return undefined;
    return [...this.list.values()].map((r) => [r.x, r.y, r.z, r.push, r.far ?? 0, r.out?.far ?? 0, ...(r.out?.cells ?? []).flatMap((c) => [c.x, c.y, c.z, c.id])]);
  }

  loadJSON(data) {
    this.list.clear();
    const upTo = (v, max) => v >= 0 && v <= max;
    for (const r of Array.isArray(data) ? data : []) {
      if (!Array.isArray(r) || r.length < 6 || r.length > 6 + GROUP_MAX * 4 || (r.length - 6) % 4 || !r.every(Number.isInteger)) continue;
      const [x, y, z, push, far, outBy, ...rest] = r;
      if (!upTo(push, 5) || !upTo(far, PUSH_MAX) || !upTo(outBy, PUSH_MAX)) continue;
      const cells = [];
      for (let i = 0; i < rest.length; i += 4) cells.push({ x: rest[i], y: rest[i + 1], z: rest[i + 2], id: rest[i + 3] });
      const out = outBy && cells.length && cells.every((c) => slides(c.id)) ? { far: outBy, cells } : null;
      if (far || out) this.list.set(keyOf(x, y, z), { x, y, z, push, far: far || null, out });
    }
  }
}

/**
 * A secret door for the land to be made with: the cells to write, and nothing
 * else to do. No record is needed. The first pull of a lever finds the Mover,
 * the Mover finds its blocks, and the bookcases sink into the floor.
 *
 * (x, y, z) is the lowest block of the door at one end. `facing` is the way
 * its front looks (FACING_STEP), and the door runs `width` blocks along
 * FACING_STEP[facing + 1]. `width` x `height` is 12 at most, `height` 4 at most.
 *
 *   row y + height   post  Mover beam        beside or above a ceiling, so nobody sees it
 *   the door         post  books  books post  book column with the secret lever
 *   under the floor        air    air         `height` deep, for the door to sink into
 *
 * The posts keep the door apart from other bookcases in the same wall. A
 * bookcase must not touch the door from the front or the back either.
 * Behind the door a plain lever hangs on the first post, for the way out.
 *
 * Returns { cells: [{ x, y, z, id }], door, mover, lever, inner }.
 */
export function secretDoor({ x, y, z, facing = 2, width = 2, height = 3, frame = 7 }) {
  if (width * height > GROUP_MAX || height > PUSH_MAX || width < 1 || height < 1) throw new RangeError('A secret door is 12 blocks at most, and 4 high.');
  if (kindOf(frame) === BOOKCASE) throw new RangeError('The posts of a secret door are not bookcases.');
  const [ax, az] = FACING_STEP[(facing + 1) & 3], [fx, fz] = FACING_STEP[facing & 3];
  const at = (along, up, front = 0) => ({ x: x + ax * along + fx * front, y: y + up, z: z + az * along + fz * front });
  const cells = [], door = [];
  const put = (c, id) => { cells.push({ ...c, id }); return c; };
  for (let i = 0; i < width; i++) for (let up = 0; up < height; up++) {
    door.push(put(at(i, up), BOOKCASE));
    put(at(i, up - height), AIR);
  }
  for (let up = 0; up <= height; up++) { put(at(-1, up), frame); put(at(width, up), frame); }
  for (let i = 1; i < width; i++) put(at(i, height), frame);
  const mover = put(at(0, height), moverFor(5));
  const eye = Math.min(1, height - 1);
  for (let up = 0; up < height; up++) if (up !== eye) put(at(-2, up), BOOKCASE);
  const lever = put(at(-2, eye), SECRET_LEVER);
  const inner = put(at(-1, eye, -1), LEVER_WALL + (facing & 3));
  return { cells, door, mover, lever, inner };
}
