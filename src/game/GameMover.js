// UNDER-4: Movers and levers in the running game (duilt/Movers.js has the
// rules, render/MoverView.js draws the slide). Each function runs with `this`
// set to the Game.
import { FACING_STEP, MOVER, PUSH_STEP, SECRET_LEVER, blockName, isLever, isMover, moverFor } from '../config/blocks.js';
import { LEVER_REACH, PUSH_MAX, groupOf, lengthAlong, leversNear, moversNear, whyNot } from '../duilt/Movers.js';

const WAYS = ['Pushes north.', 'Pushes east.', 'Pushes south.', 'Pushes west.', 'Pushes up.', 'Pushes down.'];
/** The shoulders and height of whoever may stand in the way. */
const BODY = { half: 0.35, tall: 1.8 };

/**
 * Why a move may not go ahead for reasons the blocks alone do not show, as a
 * `why` for whyNot, or null: a claimed building, the border, somebody there.
 */
export function moveRefused(move) {
  const d = this.duilt;
  if (d?.structures.blocking(move.changes)) return { why: 'building' };
  const inside = (c) => !!d?.territory.contains(c.x, c.z);
  if (d && move.from.some((c, i) => inside(c) !== inside(move.to[i]))) return { why: 'border' };
  const cells = move.swept;
  if (cells.some((c) => this.blockOverlapsPlayerAABB(c))) return { why: 'you' };
  for (const list of [this.mobs?.list, this.wanderers?.list, d?.settlers?.people, d?.defenders?.soldiers, d?.army?.field, d?.guardian ? [d.guardian] : null]) {
    for (const b of list ?? []) {
      if (b.dead) continue;
      if (cells.some((c) => b.x + BODY.half > c.x && b.x - BODY.half < c.x + 1 && b.z + BODY.half > c.z && b.z - BODY.half < c.z + 1 && b.y + BODY.tall > c.y && b.y < c.y + 1)) return { why: 'body' };
    }
  }
  return null;
}

/** A guest plays in the host's world, which only the host's game changes. */
function guestWaits() {
  if (this.peerSession?.role !== 'guest') return false;
  this.ui?.toast({ kind: 'xp', title: 'Only the host can switch it' });
  return true;
}

/**
 * Switches one Mover: out if it is in, in if it is out. Returns { ok: true },
 * { ok: false, line } with what is in the way, or { ok: false } while it is
 * still sliding.
 */
export function switchMover(at) {
  const d = this.duilt;
  if (!d || !isMover(this.world.getBlock(at.x, at.y, at.z))) return { ok: false };
  const move = d.movers.plan(this.world, at);
  if (move.why) return { ok: false, line: whyNot(move) };
  const view = this.moverView;
  if (view && [...move.changes, ...move.from].some((c) => view.busy(c.x, c.y, c.z))) return { ok: false };
  const no = this.moveRefused(move);
  if (no) return { ok: false, line: whyNot(no) };
  d.movers.commit(this.world, move);
  view?.start(move);
  this.world.veil = view?.veil() ?? null;
  this.afterMove(move.changes, at);
  return { ok: true, out: move.out, far: move.far, blocks: move.from.length };
}

/** What a change of blocks sets off, for the ones a Mover slid. The same as applyChanges does, without a bill. */
export function afterMove(changes, at) {
  const far = new Set();
  for (const c of changes) {
    const key = `${c.x >> 4},${c.z >> 4}`;
    if (!far.has(key)) { far.add(key); this.farTerrain?.invalidateAt(c.x, c.z); }
    this.water?.touch(c.x, c.y, c.z);
    this.lava?.touch(c.x, c.y, c.z);
  }
  this.redrawLevers(at);
  this.remeshDirty();
  const d = this.duilt;
  if (d) {
    d.structures.revalidateAround(changes);
    d.settlers.revalidate();
    d.territory.onBlocksChanged(changes);
    d.noteBlocksChanged?.(changes);
  }
  this.editedAt = Date.now();
  if (this.peerSession?.role === 'host') void this.peerSession.broadcastEdits(changes).catch(() => {});
}

/** The levers near a Mover are drawn thrown while it is out, so they are drawn again. */
export function redrawLevers(at) {
  for (const l of leversNear(this.world, at)) {
    const chunk = this.world.getChunk(l.x >> 4, l.z >> 4, false);
    if (chunk) chunk.dirty = true;
  }
}

/**
 * A tap on a lever: every Mover within LEVER_REACH. If one of them is out they
 * all come in, so two that got out of step are together again.
 */
export function pullLever(hit) {
  if (guestWaits.call(this)) return;
  this.sound?.lever?.();
  if (hit.block === SECRET_LEVER) this.moverView?.pullBook(hit.x, hit.y, hit.z, hit.normal);
  const movers = moversNear(this.world, hit);
  if (!movers.length) {
    this.ui.toast({ kind: 'xp', title: 'No Mover near this lever', body: `It switches every Mover within ${LEVER_REACH} blocks.` });
    return;
  }
  const out = movers.filter((m) => this.duilt?.movers.isOut(this.world, m.x, m.y, m.z));
  const done = (out.length ? out : movers).map((m) => this.switchMover(m));
  this.tellMove(done);
}

/** The sound of a switch, and why nothing moved if nothing did. */
export function tellMove(done) {
  if (done.some((r) => r.ok)) this.sound?.stoneSlide?.();
  const stuck = done.find((r) => r.line);
  if (!stuck) return;
  if (!done.some((r) => r.ok)) this.sound?.stoneStuck?.();
  this.ui.toast({ kind: 'xp', title: 'The Mover is stuck', body: stuck.line });
}

/** Each frame, whatever is open: the slides, and the cells they have reached. */
export function tickMovers(dt) {
  const done = this.moverView?.update(dt);
  if (!done || !this.world) return;
  const veil = this.moverView.veil();
  this.world.veil = veil.length ? veil : null;
  // The mesher left these out: their chunks, and the ones beside them, are drawn again.
  for (const c of done) for (const [dx, dz] of [[0, 0], ...FACING_STEP]) {
    const chunk = this.world.getChunk((c.x + dx) >> 4, (c.z + dz) >> 4, false);
    if (chunk) chunk.dirty = true;
  }
  this.remeshDirty();
}

/** What a Mover's panel shows: { far, set, out, way, moves, line, mine }. */
export function moverState(at) {
  const { x, y, z } = at, d = this.duilt, id = this.world.getBlock(x, y, z);
  if (!isMover(id)) return null;
  const push = id - MOVER, set = d.movers.farOf(this.world, x, y, z), out = d.movers.isOut(this.world, x, y, z);
  const group = out ? null : groupOf(this.world, at, push);
  const far = set ?? (group?.cells ? lengthAlong(group.cells, push) : null);
  return {
    far, out, way: WAYS[push], max: PUSH_MAX,
    line: out ? `It holds ${d.movers.get(this.world, x, y, z).out.cells.length} blocks out.` : group.cells ? `It moves ${group.cells.length} x ${blockName(group.cells[0].id)}.` : whyNot(group),
    // Out in the land that is not yours a Mover can be switched, not changed.
    mine: d.sandbox || d.territory.contains(x, z),
  };
}

/** Place on a Mover with no block in hand, or a tap on its hint: how far, which way, and push. */
export function openMover(hit) {
  if (guestWaits.call(this)) return;
  this.ui.openMover({ x: hit.x, y: hit.y, z: hit.z });
}

/** From the panel: switch it, set how far it pushes, or turn it. Returns false when it may not. */
export function setMover(at, { far = null, turn = false, push = false } = {}) {
  const { x, y, z } = at, d = this.duilt, id = this.world.getBlock(x, y, z);
  if (!d || !isMover(id)) return false;
  if (push) { this.tellMove([this.switchMover(at)]); return true; }
  if (!this.moverState(at)?.mine || d.movers.isOut(this.world, x, y, z)) return false;
  if (far) { this.editedAt = Date.now(); return d.movers.setFar(this.world, x, y, z, far); }
  if (!turn) return false;
  const next = moverFor((id - MOVER + 1) % PUSH_STEP.length);
  this.world.setBlock(x, y, z, next);
  d.movers.turned(this.world, x, y, z);
  this.afterMove([{ x, y, z, prev: id, next }], at);
  return true;
}

/** What a Mover or a lever says under the crosshair. */
export function moverHint(hit) {
  const tap = this.ui?.isTouch;
  if (isLever(hit.block)) {
    const down = this.duilt?.movers.leverDown(hit.x, hit.y, hit.z);
    if (hit.block === SECRET_LEVER) {
      if (down) return tap ? 'One red book · tap to push it in' : 'One red book · right click to push it in';
      return tap ? 'One red book · tap to pull it' : 'One red book · right click to pull it';
    }
    if (down) return tap ? 'Lever · tap to draw the Movers back' : 'Lever · right click to draw the Movers back';
    return tap ? 'Lever · tap to switch the Movers' : 'Lever · right click to switch the Movers';
  }
  // With a block in hand Place builds against it, so the hint itself is the way in.
  if (!this.selectedItemId) return tap ? 'Mover · tap here to set it' : 'Mover · put your block away to set it';
  if (this.duilt?.movers.isOut(this.world, hit.x, hit.y, hit.z)) return tap ? 'Mover · out. Tap to draw it back' : 'Mover · out. Right click to draw it back';
  return tap ? 'Mover · tap to set it' : 'Mover · right click to set it';
}

/** The way a Mover pushes when it is put against a face: into that block. In water or on nothing, the way you look. */
export function moverAgainst(normal) {
  if (normal) {
    const push = PUSH_STEP.findIndex(([x, y, z]) => x === -Math.round(normal.x) && y === -Math.round(normal.y) && z === -Math.round(normal.z));
    if (push >= 0) return moverFor(push);
  }
  return moverFor(this.lookFacing());
}

/** After blocks change by hand: a Mover put down starts afresh, and one taken away is forgotten. */
export function moversChanged(changes) {
  for (const c of changes) {
    if (c.prev === c.next) continue;
    if (isMover(c.prev) || isMover(c.next)) {
      this.duilt.movers.remove(c.x, c.y, c.z);
      this.redrawLevers(c);
    }
  }
}

