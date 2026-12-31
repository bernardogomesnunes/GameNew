// UNDER-7: the Mining Drill in the running game (duilt/Drills.js has the
// rules, render/DrillView.js draws it). Each function runs with `this` set to
// the Game.
import { AIR, FACING_STEP } from '../config/blocks.js';
import { COAL_BLOCKS, COAL_MAX, DRILL_SIZES, FACE, FIRST, NATURAL, ORES, bodyBox, boxOf, drillAt, drillLine, spread } from '../duilt/Drills.js';
import { winchBulks } from './GameCarts.js'; // AGE-6
import { rayBox } from '../world/Mobs.js';
// Game.js imports this file and this file imports Game.js: REACH is only read
// inside functions, after both modules have loaded.
import { REACH } from '../Game.js';

/** Half the machine's length and width, and its height: what you bump into and point at. */
export const DRILL_BODY = { long: 1.5, wide: 1, tall: 2 };
/** Seconds it takes to roll one block on. */
const ROLL_SECONDS = 1.1;
/** This near you see it stop, so nothing is said. */
const NEAR_YOU = 9;
/** Seconds between two beats of its engine, a little under the length of the sound. */
const ENGINE_EVERY = 1.45;

/** A guest plays in the host's world, which only the host's game changes. */
function guestWaits() {
  if (this.peerSession?.role !== 'guest') return false;
  this.ui?.toast({ kind: 'xp', title: 'Only the host can work the drill' });
  return true;
}

const bulkOf = (d) => {
  const at = drillAt(d), ew = d.facing & 1, hx = ew ? DRILL_BODY.long : DRILL_BODY.wide, hz = ew ? DRILL_BODY.wide : DRILL_BODY.long;
  return { minX: at.x - hx, maxX: at.x + hx, minY: d.y, maxY: d.y + DRILL_BODY.tall, minZ: at.z - hz, maxZ: at.z + hz };
};

/**
 * Hold a Mining Drill and press Place: it stands on the ground you point at,
 * facing the way you look, as near to that spot as its three by three fits.
 */
export function setDownDrill() {
  const d = this.duilt, hit = this.raycast();
  if (!d || !hit || guestWaits.call(this)) return;
  const facing = this.lookFacing(), [fx, fz] = FACING_STEP[facing];
  // The top of the block you point at; at a wall, the ground in front of it.
  const n = hit.normal ?? { x: 0, y: 1, z: 0 };
  const at = n.y > 0 ? { x: hit.x, y: hit.y + 1, z: hit.z } : { x: hit.x + n.x, y: hit.y + Math.min(0, n.y), z: hit.z + n.z };
  for (let i = 0; i < 4 && !this.world.isCollidable(at.x, at.y - 1, at.z); i++) at.y--;
  let why = 'It needs 3 by 3 blocks of level ground, open 2 blocks up.';
  for (const step of [0, 1, -1, 2, -2, -3]) {
    const spot = { x: at.x + fx * step, y: at.y, z: at.z + fz * step, facing };
    const no = this.drillRefused(spot);
    if (no) { if (no !== true) why = no; continue; }
    const r = d.placeDrill(spot.x, spot.y, spot.z, facing);
    if (!r.ok) return void this.ui.toast({ kind: 'xp', title: 'No drill set down', body: r.reason });
    this.editedAt = Date.now();
    this.sound?.lever?.();
    this.syncBulks();
    this.ui.toast({ kind: 'challenge', title: 'Mining Drill set down', body: 'Place on it for its panel: coal, tunnel size and Start. Hold Break to pick it up.' });
    return;
  }
  this.ui.toast({ kind: 'xp', title: 'No room for it here', body: why });
}

/** Why a drill may not stand at `spot`: a line, true for "not level or not open", or null when it may. */
export function drillRefused(spot) {
  const d = this.duilt, box = bodyBox(spot), p = this.player.position;
  if (p.x + 0.3 > box.minX && p.x - 0.3 < box.maxX + 1 && p.z + 0.3 > box.minZ && p.z - 0.3 < box.maxZ + 1 && p.y < box.maxY + 1 && p.y + 1.8 > box.minY) return true;
  let held = 0;
  for (let x = box.minX; x <= box.maxX; x++) for (let z = box.minZ; z <= box.maxZ; z++) {
    if (!d.territory.contains(x, z)) return 'It works on your own land only.';
    if (this.world.isCollidable(x, box.minY - 1, z)) held++;
    for (let y = box.minY; y <= box.maxY; y++) if (this.world.getBlock(x, y, z) !== AIR && (this.world.isCollidable(x, y, z) || !NATURAL.has(this.world.getBlock(x, y, z)))) return true;
  }
  if (held < 7) return true;
  if (d.structures.list().some((s) => s.region.minX <= box.maxX && s.region.maxX >= box.minX && s.region.minZ <= box.maxZ && s.region.maxZ >= box.minZ && s.region.minY <= box.maxY && s.region.maxY >= box.minY)) return 'A building stands here.';
  if (d.drills.list.some((o) => { const b = bodyBox(o); return b.minX <= box.maxX && b.maxX >= box.minX && b.minZ <= box.maxZ && b.maxZ >= box.minZ && b.minY <= box.maxY && b.maxY >= box.minY; })) return true;
  return null;
}

/** The drill under the crosshair, nearer than the block behind it, or null. */
export function drillTarget(hit = this.raycast()) {
  const list = this.duilt?.drills?.list;
  if (!list?.length) return null;
  const eye = this.player.eyePosition(), dir = this.player.lookDirection();
  let best = null;
  for (const d of list) {
    const b = bulkOf(d), t = rayBox(eye, dir, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
    if (t != null && t <= REACH + 1 && (!best || t < best.t)) best = { d, t };
  }
  if (!best) return null;
  if (hit) {
    const blockT = rayBox(eye, dir, hit.x, hit.y, hit.z, hit.x + 1, hit.y + 1, hit.z + 1);
    if (blockT != null && blockT < best.t) return null;
  }
  return best.d;
}

/** Place on it: coal in hand goes in its slot, anything else opens its panel. */
export function useDrill(d) {
  if (guestWaits.call(this)) return;
  if (this.selectedItemId === 'coal') {
    const n = this.duilt.coalDrill(d);
    this.ui.toast(n
      ? { kind: 'xp', title: `${n} coal in the drill`, body: `Good for ${this.duilt.drills.blocksLeft(d)} blocks.` }
      : { kind: 'xp', title: 'Its coal slot is full' });
    if (n) this.editedAt = Date.now();
    return;
  }
  this.ui.openDrill(d.id);
}

/** Break on it: into your bag, with what it holds. */
export function pickUpDrill(hit) {
  const d = this.drillTarget(hit);
  if (!d) return false;
  this.holdSpent = true; // one press, one machine
  if (!guestWaits.call(this)) this.takeDrill(d);
  return true;
}
export function takeDrill(d) {
  const r = this.duilt.pickUpDrill(d);
  this.ui.toast(r.ok
    ? { kind: 'xp', title: 'Mining Drill picked up', body: 'It is back in your bag, with its coal and what it dug.' }
    : { kind: 'xp', title: 'Can\'t pick it up', body: r.reason });
  if (r.ok) { this.editedAt = Date.now(); this.syncBulks(); }
  return r.ok;
}

/** From the panel. `act`: size, turn, start, stop, coal, uncoal, take, takeAll, pick. Returns false when nothing changed. */
export function setDrill(id, act, value = null) {
  const duilt = this.duilt, d = duilt?.drills.list.find((x) => x.id === id);
  if (!d || guestWaits.call(this)) return false;
  let did = true;
  if (act === 'size') did = !d.running && duilt.drills.setSize(d, value);
  else if (act === 'turn') { did = !d.running; if (did) { duilt.drills.turn(d, value); d.roll = 0; } }
  else if (act === 'start') {
    const r = duilt.drills.start(d, this.world, duilt);
    this.sound?.[r.ok ? 'drillStart' : 'stoneStuck']?.({ x: d.x, z: d.z });
    if (!r.ok) this.ui?.toast({ kind: 'xp', title: 'The drill does not start', body: drillLine(r.why) ?? undefined });
  } else if (act === 'stop') { duilt.drills.stop(d); this.sound?.drillStop?.({ x: d.x, z: d.z }); }
  else if (act === 'coal') did = duilt.coalDrill(d, value ?? Infinity) > 0;
  else if (act === 'uncoal') did = duilt.uncoalDrill(d) > 0;
  else if (act === 'take') did = duilt.emptyDrill(d, value) > 0;
  else if (act === 'takeAll') did = duilt.emptyDrill(d) > 0;
  else if (act === 'pick') did = this.takeDrill(d);
  if (did) { this.editedAt = Date.now(); this.syncBulks(); }
  // Coal put in, or room made, answers what it stopped for.
  if (did && d.why && ((act === 'coal' && d.why.code === 'coal') || (act.startsWith('take') && d.why.code === 'full'))) d.why = null;
  return did;
}

/** What its panel shows, or null when it is gone. */
export function drillState(id) {
  const duilt = this.duilt, d = duilt?.drills.list.find((x) => x.id === id);
  if (!d) return null;
  const away = d.running && !this.drillNear(d);
  const left = Math.ceil(duilt.drills.secondsLeft(d));
  const line = d.running
    ? away ? 'It waits until you are nearer.' : d.held ? 'You are in its way.' : d.plan && !d.plan.cost ? 'Rolling on through open air.' : `Digging. ${left} s to the next step.`
    : d.why ? `Stopped: ${drillLine(d.why)}.` : d.t > 0 ? 'Stopped. It goes on where it left off.' : 'Ready.';
  return {
    size: d.size, sizes: DRILL_SIZES, running: d.running, line, left,
    share: d.plan ? Math.min(1, d.t / d.plan.seconds) : d.t / DRILL_SIZES[d.size].seconds,
    coal: d.coal, coalMax: COAL_MAX, good: duilt.drills.blocksLeft(d), each: COAL_BLOCKS,
    haveCoal: duilt.inventory.endless ? Infinity : duilt.inventory.countOf('coal'),
    slots: d.store.slots, facing: d.facing,
  };
}

/** What it says under the crosshair. */
export function drillHint(d) {
  if (this.selectedItemId === 'coal') return `Place to put coal in · good for ${this.duilt.drills.blocksLeft(d)} blocks`;
  return `${this.drillState(d.id).line} · Place to open · hold Break to pick up`;
}

/** Whether the land it works in is loaded and drawn round you. */
export function drillNear(d) {
  const p = this.player.position;
  if (Math.hypot(d.x - p.x, d.z - p.z) > (this.renderDistance ?? 64)) return false;
  if (!this.world.endless) return true;
  const [s0, s1] = spread(d.size), b = boxOf(d, -2, FACE + 2, s0 - 1, s1 + 1, 0, 0);
  for (let cx = b.minX >> 4; cx <= b.maxX >> 4; cx++) for (let cz = b.minZ >> 4; cz <= b.maxZ >> 4; cz++) if (!this.world.hasChunk(cx, cz)) return false;
  return true;
}

/** Whether you stand where the machine or its cutters go next. */
function youAhead(d) {
  const [s0, s1] = spread(d.size), b = boxOf(d, FIRST, FACE - 1, s0, s1, 0, d.size - 1), p = this.player.position;
  return p.x + 0.3 > b.minX && p.x - 0.3 < b.maxX + 1 && p.z + 0.3 > b.minZ && p.z - 0.3 < b.maxZ + 1 && p.y < b.maxY + 1 && p.y + 1.8 > b.minY;
}

/** Each frame: the work, the rolling, the solid bodies and the engine. `working` is false in a menu. */
export function tickDrills(dt, working = true) {
  const duilt = this.duilt, list = duilt?.drills?.list;
  if (!list || !this.world) return;
  if (list.length && working && this.peerSession?.role !== 'guest' && !this.world.hidden?.size) {
    duilt.drills.tick(dt, {
      world: this.world, duilt,
      near: (d) => this.drillNear(d),
      blocked: (d) => youAhead.call(this, d),
      expand: (cells) => this.withUprooted(this.withPlants(cells.map((c) => ({ x: c.x, y: c.y, z: c.z, prev: c.id, next: AIR })))),
      goods: (changes) => duilt.goodsFrom(changes),
      apply: (changes) => this.applyChanges(changes, { chargeResources: false, gather: false, quiet: true }),
      onStep: (d, changes, goods, moved) => {
        if (moved) d.roll = 1;
        const at = { x: d.x, z: d.z };
        if (changes.length) this.sound?.drillCut?.(at, changes.some((c) => ORES.has(c.prev)));
        this.editedAt = Date.now();
      },
      onStop: (d) => {
        this.editedAt = Date.now();
        this.sound?.drillStop?.({ x: d.x, z: d.z });
        const p = this.player.position, away = Math.hypot(d.x - p.x, d.z - p.z) > NEAR_YOU;
        if (away && !d.told) this.ui?.toast({ kind: 'challenge', title: 'The Mining Drill stopped', body: `${drillLine(d.why)}.` });
        d.told = true;
      },
    });
  }
  for (const d of list) {
    if (d.roll > 0) this.rollDrill(d, dt);
    if (d.running && working && this.drillNear(d)) {
      d.beat = (d.beat ?? 0) - dt;
      if (d.beat <= 0) { d.beat = ENGINE_EVERY; this.sound?.drillEngine?.({ x: d.x, z: d.z }); }
    } else d.beat = 0;
  }
  this.syncBulks();
  this.ui?.duiltUI?.tickDrill?.();
  this.drillView?.update(list, dt, { working: working && !(this.world.hidden?.size), player: this.player.position, world: this.world, near: (d) => this.drillNear(d) });
}

/** The body rolls the block it has just moved on, and takes you along if you stand on it. */
export function rollDrill(d, dt) {
  const was = bulkOf(d), p = this.player.position;
  const on = Math.abs(p.y - was.maxY) < 0.08 && p.x > was.minX - 0.3 && p.x < was.maxX + 0.3 && p.z > was.minZ - 0.3 && p.z < was.maxZ + 0.3;
  const before = d.roll;
  d.roll = Math.max(0, d.roll - dt / ROLL_SECONDS);
  if (!on) return;
  const [fx, fz] = FACING_STEP[d.facing], far = before - d.roll;
  if (!this.player.collidesAt?.(p.x + fx * far, p.y + 0.01, p.z + fz * far)) { p.x += fx * far; p.z += fz * far; }
}

/** The machines are solid: the boxes the player bumps into and stands on (PlayerController.collisionBoxesAt). */
export function syncBulks() {
  const all = [...(this.duilt?.drills?.list ?? []).map(bulkOf), ...winchBulks(this.duilt?.winches?.list ?? [])];
  if (this.world) this.world.bulks = all.length ? all : null;
}
