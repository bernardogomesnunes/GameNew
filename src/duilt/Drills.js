import { WILD_BLOCKS, WILD_PLANTS } from '../config/wildLand.js';
import { AIR, FACING_STEP, FROST_LAYER, blockName, isFluid, isLava, isLavaFlow, isSystemBlock } from '../config/blocks.js';
import { STRUCTURES_BY_ID } from '../config/structures.js';
import { Inventory } from '../items/Inventory.js';
import { oldPlaceIn, oldPlaceName } from '../world/oldPlaces.js';

/**
 * UNDER-7: the Mining Drill, a machine that digs a tunnel by itself. Owner:
 * "when placed and turned on it can dig tunnels 5x5 7x7 or 10x10, and stores
 * the items on a storage integrated, it should stop when reaches any
 * structure too."
 *
 * One step cuts one layer of the tunnel and moves the machine one block on.
 * What it cuts goes in its own store, a pickaxe's goods and no more: no XP
 * and no quests, the same as a mine's stairs or the Factory. All of a step is
 * done at once at its end, so a save never holds half of one.
 *
 * Only the rules are here. The game side is game/GameDrill.js, the machine
 * you see is render/DrillView.js.
 */

/** Tunnel sizes: how many blocks a step cuts, and how long it takes. */
export const DRILL_SIZES = {
  5: { blocks: 25, seconds: 20 },
  7: { blocks: 49, seconds: 40 },
  10: { blocks: 100, seconds: 80 },
};
/** Blocks one coal is good for. */
export const COAL_BLOCKS = 25;
export const DRILL_SLOTS = 18;
/** The most coal its slot holds, the same as a steam engine's bunker. */
export const COAL_MAX = 64;
/** Seconds a step takes when there is only air ahead: it just rolls on. */
export const AIR_SECONDS = 2;
/** The most drills one world holds. */
export const DRILLS_MAX = 8;
/**
 * The body stands on the cells from 1 behind its middle to 1 ahead. The cutter
 * frame folds out in front of that, so the first layers (2 and 3 ahead) are cut
 * standing still, and from then on the face is FACE blocks ahead of its middle.
 */
export const FIRST = 2, FACE = 4;
/** How high the body is, in whole blocks, for what stands in its way. */
export const BODY_TALL = 2;
/** The longest single tick that counts: a game that was closed or asleep catches nothing up. */
const TICK_MAX = 0.5;

/**
 * What the ground is made of: the blocks the generator puts in the land by
 * itself. Anything else was built by somebody, and stops it.
 */
export const NATURAL = new Set([
  1, 2, 3, 6, 8, 17, 22, 23, 24, 25, 46, 147, 235, 236, 237, 238, 333, 668, // ground and rock
  38, 39, 40, 191, 192, 250, 251, 254, 379, // ore
  4, 5, 41, 42, 43, 44, 517, 240, 241, 242, 243, 244, 245, // trees
  340, 565, 566, 567, // wild hemp and mushrooms
  ...WILD_BLOCKS.map((b) => b.id), ...WILD_PLANTS.map((p) => p.id), // LAND-2
]);
/** Rock the land never has over its own surface: up there, somebody put it down. */
export const WALLING = new Set([3, 8, 17, 235, 236, 237, 238, 333]);
/** What throws sparks. */
export const ORES = new Set([38, 39, 40, 191, 192, 250, 251, 254, 379]);

export const lava = (id) => isLava(id) || isLavaFlow(id);

/** The tunnel's sides, counted from its middle column: [-2, 2], [-3, 3] or [-5, 4]. */
export const spread = (size) => [-Math.floor(size / 2), Math.ceil(size / 2) - 1];

/** The world cell `along` ahead of a drill's middle, `side` to its right and `up` from its floor. */
export function cellOf(d, along, side, up = 0) {
  const [fx, fz] = FACING_STEP[d.facing], [sx, sz] = FACING_STEP[(d.facing + 1) & 3];
  return { x: d.x + fx * along + sx * side, y: d.y + up, z: d.z + fz * along + sz * side };
}

/** The box of a drill from `a0` to `a1` ahead, `s0` to `s1` across and `h0` to `h1` up. */
export function boxOf(d, a0, a1, s0, s1, h0, h1) {
  const a = cellOf(d, a0, s0, h0), b = cellOf(d, a1, s1, h1);
  return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minY: a.y, maxY: b.y, minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
}
/** The cells the body stands in. */
export const bodyBox = (d) => boxOf(d, -1, 1, -1, 1, 0, BODY_TALL - 1);
const meets = (a, b) => a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY && a.minZ <= b.maxZ && a.maxZ >= b.minZ;

/** Where its middle is drawn: a block it has just moved on is rolled over, not jumped. */
export function drillAt(d) {
  const [fx, fz] = FACING_STEP[d.facing], back = d.roll ?? 0;
  return { x: d.x + 0.5 - fx * back, y: d.y, z: d.z + 0.5 - fz * back };
}

/** One line for why it stands still. */
export function drillLine(why) {
  switch (why?.code) {
    case 'claimed': return `${STRUCTURES_BY_ID.get(why.of)?.name ?? 'A building'} is ahead`;
    case 'place': return `${oldPlaceName(why.of)} is ahead`;
    case 'built': return `${blockName(Number(why.of))} is ahead`;
    case 'plan': return 'A building you planned is ahead';
    case 'made': return 'Something you built is ahead';
    case 'drill': return 'Another Mining Drill is ahead';
    case 'border': return 'The edge of your land is ahead';
    case 'water': return 'Water is ahead';
    case 'lava': return 'Lava is ahead';
    case 'hard': return 'It cannot cut the rock ahead';
    case 'bottom': return 'This is the bottom of the world';
    case 'top': return 'This is the top of the world';
    case 'hole': return 'There is nothing under it ahead';
    case 'full': return 'Its store is full';
    case 'coal': return 'It is out of coal';
    default: return null;
  }
}

/** Whether `goods` ({ id: n }) all fit in a store, tried on a copy of it. */
export function fits(store, goods) {
  const copy = new Inventory({ slots: store.size });
  copy.loadJSON(store.toJSON());
  return Object.entries(goods).every(([id, n]) => copy.add(id, n) === 0);
}

/** The building, plan, drill or old place that `box` runs into, as a `why`, or null. `self` is the machine that asks. */
export function placeAhead(world, duilt, box, self = null) {
  const claimed = duilt?.structures.list().find((s) => meets(box, s.region));
  if (claimed) return { code: 'claimed', of: claimed.type };
  if (duilt?.waiting.some((w) => meets(box, w.region)) || duilt?.jobs.builds.some((b) => b.state === 'queued' && b.region && meets(box, b.region))) return { code: 'plan' };
  if (duilt?.drills.list.some((o) => o !== self && meets(box, bodyBox(o)))) return { code: 'drill' };
  const old = oldPlaceIn(world.gen, box);
  return old ? { code: 'place', of: old } : null;
}

/**
 * What the next step would do, or why it may not be done.
 * { cells: [{ x, y, z, id }], cost, seconds } or { why: { code, of } }.
 * `duilt` answers for the buildings, the plans and the border.
 */
export function planStep(world, duilt, d) {
  const [s0, s1] = spread(d.size), top = d.size - 1, a = d.cut;
  const stop = (code, of = null) => ({ why: { code, ...(of !== null ? { of } : {}) } }); // `of`: which building, block or place
  if (d.y < 2) return stop('bottom');
  if (d.y + d.size >= world.height) return stop('top');

  // Whole places first: a claimed building, a plan, another drill, a place the world came with.
  const taken = placeAhead(world, duilt, boxOf(d, a, a + 1, s0 - 1, s1 + 1, -1, top + 1), d);
  if (taken) return { why: taken };

  // Then every block of the layer, and one block round it.
  const cells = [];
  for (let ahead = a; ahead <= a + 1; ahead++) for (let side = s0 - 1; side <= s1 + 1; side++) {
    const own = ahead === a && side >= s0 && side <= s1, foot = cellOf(d, ahead, side);
    if (own && duilt && !duilt.territory.contains(foot.x, foot.z)) return stop('border');
    let ground = null; // the land's own height here, asked for only when it matters
    for (let up = 0; up <= top + 1; up++) {
      const c = { x: foot.x, y: d.y + up, z: foot.z }, id = world.getBlock(c.x, c.y, c.z);
      if (id === AIR) continue;
      if (lava(id)) return stop('lava');
      if (isFluid(id)) return stop('water');
      const mine = own && up <= top;
      if (id === FROST_LAYER) continue; // a potion's, and it melts by itself
      if (isSystemBlock(id)) return stop('hard');
      if (!NATURAL.has(id)) return stop('built', id);
      if (WALLING.has(id) && world.gen?.heightAt) {
        ground ??= world.gen.heightAt(c.x, c.z);
        if (c.y >= ground) return stop('made');
      }
      if (mine) cells.push({ ...c, id });
    }
  }

  // Where it rolls to: something in the way, or nothing to stand on.
  if (a >= FACE) {
    let held = 0;
    for (let side = -1; side <= 1; side++) {
      for (let up = 0; up < BODY_TALL; up++) {
        const c = cellOf(d, FIRST, side, up);
        if (world.isCollidable(c.x, c.y, c.z)) return stop('built', world.getBlock(c.x, c.y, c.z));
      }
      const c = cellOf(d, FIRST, side);
      if (world.isCollidable(c.x, c.y - 1, c.z) || world.isCollidable(c.x, c.y - 2, c.z)) held++;
    }
    if (held < 2) return stop('hole');
  }

  if (cells.length > d.fuel + d.coal * COAL_BLOCKS) return stop('coal');
  return { cells, cost: cells.length, seconds: cells.length ? DRILL_SIZES[d.size].seconds : AIR_SECONDS };
}

const whole = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));

export class Drills {
  /** `bus` is told when a store changes, the same as a chest's. */
  constructor({ bus = null } = {}) {
    this.bus = bus;
    this.list = [];
    this.nextId = 1;
    /** What the last one picked up was set to, and what was left of the coal in its fire. */
    this.kept = null;
  }

  makeStore(data = null) {
    const store = new Inventory({ slots: DRILL_SLOTS, bus: this.bus });
    if (data) store.loadJSON(data);
    return store;
  }


  /** Sets one down with the last one's settings. Returns the record. */
  place(x, y, z, facing = 0) {
    const d = { id: this.nextId++, x, y, z, facing, size: this.kept?.size ?? 5, running: false, coal: 0, fuel: this.kept?.fuel ?? 0, t: 0, cut: FIRST, store: this.makeStore(), why: null, told: true, plan: null };
    this.kept = null;
    this.list.push(d);
    return d;
  }

  /** Takes one off the list, remembering how it was set. */
  remove(d) {
    const i = this.list.indexOf(d);
    if (i < 0) return false;
    this.list.splice(i, 1);
    this.kept = { size: d.size, fuel: d.fuel };
    return true;
  }

  /** How many blocks its coal is good for, the piece in the fire included. */
  blocksLeft(d) { return d.fuel + d.coal * COAL_BLOCKS; }

  /** A different tunnel starts from the machine's nose again. */
  setSize(d, size) {
    if (!DRILL_SIZES[size] || d.size === size) return false;
    d.size = size;
    this.again(d);
    return true;
  }
  /** `by` quarter turns to the right. */
  turn(d, by) {
    d.facing = (d.facing + by) & 3;
    this.again(d);
  }
  again(d) { d.cut = FIRST; d.t = 0; d.plan = null; d.why = null; }

  /** Turns it on. Layers that are open already, right at its nose, are passed at once. Returns { ok, why }. */
  start(d, world, duilt) {
    let plan = planStep(world, duilt, d);
    while (!plan.why && !plan.cost && d.cut < FACE) { d.cut++; d.t = 0; plan = planStep(world, duilt, d); }
    if (plan.why) { this.stop(d, plan.why); d.told = true; return { ok: false, why: plan.why }; }
    d.running = true;
    d.why = null;
    d.told = false;
    d.plan = plan;
    return { ok: true };
  }

  stop(d, why = null) {
    d.running = false;
    d.why = why;
    d.plan = null;
  }

  /** Seconds to the end of this step. */
  secondsLeft(d) { return Math.max(0, (d.plan?.seconds ?? DRILL_SIZES[d.size].seconds) - d.t); }

  /**
   * One frame of every drill. `env` is the game's side of it:
   * world, duilt, near(d): is its land loaded round you; blocked(d): is
   * somebody in the way of its next move; expand(cells): the block changes
   * with whatever grows on them; goods(changes): { id: n }; apply(changes);
   * onStep(d, changes, goods, moved), onStop(d).
   */
  tick(dt, env) {
    for (const d of [...this.list]) {
      d.held = false;
      if (!d.running || !env.near(d)) continue;
      const halt = (why) => { this.stop(d, why); env.onStop?.(d); };
      if (!d.plan) {
        const plan = planStep(env.world, env.duilt, d);
        if (plan.why) { halt(plan.why); continue; }
        d.plan = plan;
      }
      d.t = Math.min(d.plan.seconds, d.t + Math.min(dt, TICK_MAX));
      if (d.t < d.plan.seconds) continue;
      // The land may have changed while it worked, so it looks again before it cuts.
      const plan = planStep(env.world, env.duilt, d);
      if (plan.why) { halt(plan.why); continue; }
      if (d.cut >= FACE && env.blocked?.(d)) { d.held = true; continue; }
      const changes = plan.cost ? env.expand(plan.cells) : [];
      const goods = plan.cost ? env.goods(changes) : {};
      if (!fits(d.store, goods)) { halt({ code: 'full' }); continue; }
      if (changes.length && !env.apply(changes)) { halt({ code: 'hard' }); continue; }
      for (const [id, n] of Object.entries(goods)) d.store.add(id, n);
      d.fuel -= plan.cost;
      while (d.fuel < 0) { d.coal--; d.fuel += COAL_BLOCKS; }
      const moved = d.cut >= FACE;
      if (!moved) d.cut++;
      else { const to = cellOf(d, 1, 0); d.x = to.x; d.z = to.z; }
      d.t = 0;
      d.plan = null;
      env.onStep?.(d, changes, goods, moved);
      const next = planStep(env.world, env.duilt, d);
      if (next.why) halt(next.why);
      else d.plan = next;
    }
  }

  toJSON() {
    if (!this.list.length && !this.kept) return undefined;
    return {
      list: this.list.map((d) => ({ x: d.x, y: d.y, z: d.z, f: d.facing, s: d.size, on: d.running ? 1 : 0, coal: d.coal, fuel: d.fuel, t: Math.round(d.t * 100) / 100, cut: d.cut, store: d.store.toJSON(), ...(d.why ? { why: d.why } : {}) })),
      ...(this.kept ? { kept: this.kept } : {}),
    };
  }

  loadJSON(data) {
    this.list = [];
    this.kept = data?.kept && DRILL_SIZES[data.kept.size] ? { size: data.kept.size, fuel: whole(data.kept.fuel, COAL_BLOCKS) } : null;
    for (const r of Array.isArray(data?.list) ? data.list : []) {
      if (![r?.x, r?.y, r?.z].every(Number.isInteger)) continue;
      const size = DRILL_SIZES[r.s] ? r.s : 5;
      this.list.push({
        id: this.nextId++, x: r.x, y: r.y, z: r.z, facing: whole(r.f, 3), size, running: !!r.on,
        coal: whole(r.coal, COAL_MAX), fuel: whole(r.fuel, COAL_BLOCKS), t: Math.max(0, Math.min(DRILL_SIZES[size].seconds, Number(r.t) || 0)),
        cut: Math.max(FIRST, Math.min(FACE, whole(r.cut, FACE))), store: this.makeStore(r.store),
        why: r.why?.code ? { code: String(r.why.code), ...(['string', 'number'].includes(typeof r.why.of) ? { of: r.why.of } : {}) } : null, told: !r.on, plan: null,
      });
    }
  }
}
