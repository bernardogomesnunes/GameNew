// PAST-1: the camp in the Past in the running game. Roping a dinosaur, the
// tug, leading it to the pen, and what the lookout does. The rules are in
// duilt/Camp.js. Each function runs with `this` set to the Game.
import { MOBS_BY_ID } from '../config/mobs.js';
import { AMBER_LOG } from '../config/blocks.js';
import { DINOSAURS, inside } from '../duilt/Ranch.js';
import { Tug, THROW, ROPE, CAMP_HALF } from '../duilt/Camp.js';
import { inPast } from '../world/past.js';
import { RopeView } from '../render/RopeView.js';
import { TugBar } from '../ui/TugBar.js';

/** On the lead: how close it comes, and how far behind it slips the rope. */
const HEEL = 3.4, LOST = 18;
/** Stuck behind a trunk this long, it is brought round to you, as a pet is. */
const STUCK = 3;
/** How far past the camp's edge the lookout sees amber. */
const SEES = 48;

const nameOf = (m) => MOBS_BY_ID.get(m.type).name.toLowerCase();
/** The height its rope sits at: the neck, or the chest of the tall one. */
const neckOf = (m) => { const s = MOBS_BY_ID.get(m.type); return m.y + s.leg + s.body.h * 0.8; };

/** The wild dinosaur a rope thrown now would catch: within THROW and roughly ahead, or null. */
export function ropeTarget() {
  if (!this.duilt || this.tug || this.riding || this.armed) return null;
  const p = this.player.position, look = this.player.lookDirection();
  const flat = Math.hypot(look.x, look.z) || 1;
  let best = null, score = Infinity;
  for (const m of this.mobs?.list ?? []) {
    if (!DINOSAURS.includes(m.type) || m.owned || m.penId || m.still || m.dead || m.dying > 0) continue;
    const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1;
    const reach = THROW + MOBS_BY_ID.get(m.type).body.l / 2;
    if (d > reach || Math.abs(m.y - p.y) > 5) continue;
    const ahead = (dx * look.x + dz * look.z) / (d * flat);
    if (ahead < 0.82 && d > 3) continue;
    const s = d * (2 - ahead);
    if (s < score) { score = s; best = m; }
  }
  return best;
}

/** Place with a rope in hand. Returns whether it did something. */
export function throwRope() {
  if (this.led) {
    if (this.ropeTarget() !== this.led) return false;
    this.freeLed();
    this.ui.toast({ kind: 'xp', title: 'You let it go' });
    return true;
  }
  const m = this.ropeTarget();
  if (!m) return false;
  if (!this.duilt.inventory.endless && !this.duilt.inventory.countOf('rope')) return false;
  this.tug = { mob: m, sim: new Tug(m.type), pulling: false, at: { x: this.player.position.x, z: this.player.position.z } };
  m.tugged = true; m.chasing = false; m.fleeFor = 0; m.target = null;
  this.setBreaking?.(false); this.setPlacing?.(false);
  this.tugBar ??= new TugBar({
    root: this.uiRoot,
    onPull: (on) => { if (this.tug) this.tug.pulling = on; },
    onLetGo: () => this.endTug('let go'),
  });
  this.tugBar.show(MOBS_BY_ID.get(m.type).name);
  this.sound?.strike?.({ weapon: false });
  return true;
}

/** Rope in hand and nothing to throw it at. */
export function ropeHint() {
  this.ui.toast(this.led
    ? { kind: 'xp', title: `The ${nameOf(this.led)} is on your rope`, body: 'Walk into the dinosaur pen at your camp and it follows you in.' }
    : { kind: 'xp', title: 'No dinosaur near', body: 'Get within 9 blocks of a wild one in the Past and face it, then Place.' });
}

/** The tug is over: 'caught', 'snapped', 'slipped' or 'let go'. */
export function endTug(how) {
  const t = this.tug;
  if (!t) return;
  this.tug = null;
  this.tugBar?.hide();
  const m = t.mob;
  m.tugged = false; m.target = null; m.speed = 0;
  if (how === 'caught') {
    m.led = true;
    this.led = m; this.ledFor = 0; this.ledBest = Infinity;
    this.duilt.skills.record('foraging', 5);
    this.sound?.lift?.();
    const pen = this.duilt.campBuilding('dino_pen');
    this.ui.toast({ kind: 'challenge', title: `You caught a ${nameOf(m)}`, body: pen ? 'It follows you. Lead it into the pen at your camp.' : 'It follows you. Build a Dinosaur Pen at your camp, then lead it in.', duration: 6000 });
    return;
  }
  this.ropeView?.hide();
  if (how === 'snapped') {
    if (!this.duilt.inventory.endless) this.duilt.inventory.remove('rope', 1);
    if (MOBS_BY_ID.get(m.type).charges) m.angryFor = MOBS_BY_ID.get(m.type).charges.for;
    this.ui.toast({ kind: 'xp', title: 'The rope snapped', body: 'Let go while it bucks and the rope rests.' });
  } else if (how === 'slipped') this.ui.toast({ kind: 'xp', title: 'It slipped the rope', body: 'Hold to pull while it is calm.' });
}

/** The one you lead goes back to the wild, the rope to your bag. */
export function freeLed() {
  if (!this.led) return;
  this.led.led = false; this.led.target = null; this.led.speed = 0;
  this.led = null;
  this.ropeView?.hide();
}

/** Each frame: the tug or the one you lead, the camp's border and its lookout. */
export function tickCamp(dt) {
  const d = this.duilt;
  if (!d || !this.world?.gen?.biomes) return;
  const p = this.player.position;
  d.territory.showCamp(inPast(p.x, this.world.centreX));
  this.campClock = (this.campClock ?? 0) - dt;
  if (this.campClock <= 0) {
    this.campClock = 1;
    this.campWatched = !!d.territory.camp && !!d.campBuilding('camp_lookout');
    if (this.mobs) this.mobs.warded = (x, z) => this.campWatched && this.duilt?.territory.holds(x, z);
  }
  if (this.tug) this.tickTug(dt);
  else if (this.led) this.tickLed(dt);
}

function drawRope(m, sag, strain) {
  this.ropeView ??= new RopeView(this.scene);
  const p = this.player.position, yaw = this.player.yaw ?? 0;
  // From your right hand, a little ahead of you.
  const from = { x: p.x + Math.cos(yaw) * 0.5 - Math.sin(yaw) * 0.9, y: p.y + 1.1, z: p.z - Math.sin(yaw) * 0.5 - Math.cos(yaw) * 0.9 };
  this.ropeView.update(from, { x: m.x, y: neckOf(m), z: m.z }, { sag, strain });
}

export function tickTug(dt) {
  const t = this.tug, m = t.mob, p = this.player.position;
  const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1;
  if (m.dead || m.dying > 0 || !this.mobs.list.includes(m) || d > ROPE + 5 || this.sleeping) return void this.endTug('slipped');
  // Heels dug in: you stand where you threw it, and your eyes follow it.
  if (Math.hypot(p.x - t.at.x, p.z - t.at.z) > 0.05) { p.x = t.at.x; p.z = t.at.z; }
  this.player.velocity.x = 0; this.player.velocity.z = 0;
  const want = Math.atan2(-dx, -dz);
  const off = Math.atan2(Math.sin(want - this.player.yaw), Math.cos(want - this.player.yaw));
  this.player.yaw += off * Math.min(1, dt * 5);

  const was = t.sim.bucking;
  const over = t.sim.step(dt, t.pulling);
  const spec = MOBS_BY_ID.get(m.type), { bucking, strain, tired } = t.sim;
  if (bucking && !was) { this.sound?.strike?.({ weapon: false }); t.side = Math.random() < 0.5 ? 1 : -1; }
  const near = 3.2 + spec.body.l / 2;
  if (bucking) {
    // It throws itself out and across you, no further than the rope lets it.
    const a = Math.atan2(dx, dz) + (t.side ?? 1) * (d > ROPE - 2 ? 1.5 : 0.7);
    m.target = { x: m.x + Math.sin(a) * 4, z: m.z + Math.cos(a) * 4 };
    m.speed = spec.run * 0.75;
  } else if (t.pulling && d > near) {
    m.target = { x: p.x + (dx / d) * near, z: p.z + (dz / d) * near };
    m.speed = Math.max(1.2, spec.walk);
  } else { m.target = null; m.speed = 0; }
  drawRope.call(this, m, t.pulling || bucking ? 0.08 : 0.7, strain);
  this.tugBar.update({ tired, strain, bucking, pulling: t.pulling });
  if (over) this.endTug(over);
}

export function tickLed(dt) {
  const m = this.led, p = this.player.position, spec = MOBS_BY_ID.get(m.type);
  if (m.dead || m.dying > 0 || !this.mobs?.list.includes(m)) { this.led = null; this.ropeView?.hide(); return; }
  const pen = this.duilt.structures.list().find((s) => s.type === 'dino_pen' && s.valid && inside(s.region, m.x, m.y, m.z)
    && m.x > s.region.minX + 1.5 && m.x < s.region.maxX - 0.5 && m.z > s.region.minZ + 1.5 && m.z < s.region.maxZ - 0.5);
  if (pen) {
    m.led = false; m.penId = pen.id; m.target = null; m.speed = 0;
    this.led = null;
    this.ropeView?.hide();
    this.duilt.herd.push(m);
    this.duilt.time.penned = (this.duilt.time.penned ?? 0) + 1;
    this.sound?.lift?.();
    this.ui.toast({ kind: 'achievement', title: `The ${nameOf(m)} is in the pen`, body: 'It digs for amber while you play. Shut the gates behind you.', duration: 6000 });
    this.gamification?.checkAchievements(null);
    this.editedAt = Date.now();
    return;
  }
  const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz) || 1;
  if (d > LOST * 2) {
    this.freeLed();
    return void this.ui.toast({ kind: 'xp', title: `The ${nameOf(m)} slipped the rope`, body: 'You went too far from it.' });
  }
  const heel = HEEL + spec.body.l / 2;
  if (d < (this.ledBest ?? Infinity) - 0.4 || d < heel + 1) { this.ledBest = d; this.ledFor = 0; } else this.ledFor = (this.ledFor ?? 0) + dt;
  // Held up behind a trunk or a post while you walk on: a taut rope brings it up behind you.
  if (d > LOST - 4 || (this.ledFor > STUCK && d > heel + 1)) {
    const back = this.player.yaw ?? 0, x = p.x + Math.sin(back) * heel, z = p.z + Math.cos(back) * heel;
    const y = this.mobs.groundAt(x, z, p.y + 2, spec);
    if (y != null) { m.x = x; m.z = z; m.y = y; m.vy = 0; m.target = null; m.detour = 0; }
    this.ledFor = 0; this.ledBest = Infinity;
  } else if (m.detour > 0 && m.target) { m.detour -= dt; m.speed = spec.run; }
  else if (d > heel) {
    const k = (d - heel + 0.5) / d;
    m.target = { x: m.x + dx * k, z: m.z + dz * k };
    m.speed = d > heel + 3 ? Math.max(spec.run, 6) : Math.max(spec.walk * 2, 4);
  } else { m.target = null; m.speed = 0; }
  drawRope.call(this, m, Math.max(0.15, 1 - d * 0.08), 0);
}

/** The amber in the trunks round the camp, for the map: only with a lookout up. */
export function amberNear() {
  const gen = this.world?.gen, camp = this.duilt?.territory.camp;
  if (!camp || !gen?.amberAt || !this.duilt.campBuilding('camp_lookout')) return [];
  if (this.amberSeen?.gen !== gen) {
    const found = [], far = CAMP_HALF * 2 + SEES;
    for (let x = camp.minX - SEES; x < camp.minX + far; x++) for (let z = camp.minZ - SEES; z < camp.minZ + far; z++) {
      const at = gen.amberAt(x, z);
      if (at) found.push(at);
    }
    this.amberSeen = { gen, found };
  }
  return this.amberSeen.found
    .filter(({ x, y, z }) => !this.world.hasChunk(x >> 4, z >> 4) || this.world.getBlock(x, y, z) === AMBER_LOG)
    .map(({ x, z }) => ({ x, z, kind: 'amber' }));
}
