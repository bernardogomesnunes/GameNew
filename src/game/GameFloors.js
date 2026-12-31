import { AIR } from '../config/blocks.js';
import { GUARDIAN_HP, RUNES_BY_ID, SIDE_CHEST, TWIST, TWISTS_BY_ID, keeperStage, lookOf, prize } from '../config/deepFloors.js';
import { itemName } from '../config/items.js';
import { MOBS_BY_ID } from '../config/mobs.js';
import { WANDERERS } from '../config/wanderers.js';
import { CHUNK_SIZE } from '../world/World.js';
import { bed, rouse } from '../world/CaveBeast.js';
import { WAY_OUT } from '../world/godCube.js';
import { librarySite } from '../world/library.js';
import { keepsakeOf } from '../duilt/Depths.js';
import { redraw } from './GameGod.js';
import { lateFile, lateNow, offerReload } from './lateFiles.js';

/**
 * END-3: the floors under the library, in the game. duilt/Depths.js is what you
 * have, world/deepFloor.js the rooms, world/FloorRun.js what happens in them.
 * A floor is stamped far out in the rock, and every time in another place, so
 * nothing of the one before is left in it. Every function runs with `this` set
 * to the Game.
 */
const AWAY = 30000, HIGH = 40, APART = 96, PLACES = 40;
/** The well, from the middle of the library (world/library.js): its ballroom's floor. */
const WELL = { x: 0, y: 2, z: 11 };
/** The lights of the hall: one high in the middle, and one at each post. */
const HALL_LIGHTS = [[-6, -6], [6, -6], [-6, 6], [6, 6]];
const GLOW = { color: 0xd8f4ff, intensity: 9, distance: 34, decay: 1, y: 0 }, LAMP = { color: 0x8ff0da, intensity: 4, distance: 14, decay: 1, y: 0 };
const NEAR_WELL = 60, REACH = 4.6, LOOK_S = 0.5;
const TELL = {
  spikes: ['Spikes', 'The holes glow red before the spikes come up. Cross while they are down.'],
  tiles: ['A floor over nothing', 'A tile cracks when you stand on it, and then it falls. Keep moving.'],
  plates: ['The stones light up', 'Watch them, then stand on them in the same order. Stop on each one until it lights.'],
  chest: ['A room beside the way', 'Somebody left a chest here.'],
  rest: ['A fire', 'You get your health back here. The guardian is behind the next door.'],
};
const HINT = {
  hollow_captain: 'Hold a blow to break his shield, and hit him after he misses',
  sunback: 'Step aside when it charges, so it runs into a wall. Then hit it',
  nightback: 'Step aside when it charges, so it runs into a wall. Then hit it',
  keeper: 'Stand in front of a post when he charges, then step aside',
};
const OPEN = 'He is stunned. Hit him!', OPEN_BEAST = 'It is stunned. Hit it!';
const HEAL_EVERY = 0.5;

const toast = (game, kind, title, body, duration = 6000) => game.ui?.toast({ kind, title, body, duration });

/** Where the well stands, or null in a world without the library. */
export function wellAt() {
  const at = librarySite(this.world?.gen);
  return at && { x: at.x + WELL.x, y: at.y + WELL.y, z: at.z + WELL.z };
}

/** Whether you may go down at all: the god beaten, or his stash taken. */
export function floorsOpen() {
  const d = this.duilt;
  return !!(d && !d.sandbox && this.world?.endless && this.world.gen && (d.cube.beaten || d.cube.stash));
}

/** Why not now, or null. */
export function floorRefuses() {
  const d = this.duilt;
  if (!this.floorsOpen()) return 'The stone does not move';
  if (this.peerSession?.role === 'guest') return 'Only the owner of this world can go down';
  if (d.war.live.stage === 'fighting') return 'A round of the war is on. You are needed at home.';
  if (this.siege) return 'Your soldiers are at the fort and wait for you';
  if (d.cube.inside) return 'The cube holds you';
  return null;
}

/** The well, if that is what you point at. */
export function wellTarget() {
  const at = this.well && !this.floors && !this.title ? this.well.at : null;
  if (!at) return null;
  const eye = this.player.eyePosition(), dir = this.player.lookDirection();
  // Where your look meets the top of the kerb.
  const t = (at.y + 0.4 - eye.y) / (dir.y || -1e-6);
  if (!(t > 0) || t > REACH + 1.5) return null;
  const x = eye.x + dir.x * t - at.x - 0.5, z = eye.z + dir.z * t - at.z - 0.5;
  return x > -2 && x < 4.6 && Math.abs(z) < 2 && Math.hypot(at.x + 0.5 - eye.x, at.z + 0.5 - eye.z) < REACH + 1.5 ? at : null;
}

/** Shows the well when you are near it, and says once that it is open. */
export function tickWell(dt, playing) {
  this.wellLook = (this.wellLook ?? 0) - dt;
  const p = this.player?.position;
  if (this.wellLook <= 0) {
    this.wellLook = LOOK_S;
    const at = p && !this.title && !this.floors && !this.cube && this.floorsOpen() ? this.wellAt() : null;
    const near = at && Math.hypot(at.x - p.x, at.z - p.z) < NEAR_WELL && Math.abs(at.y - p.y) < 40;
    const files = near ? lateNow('floors') : null;
    if (near && !files) lateFile('floors').catch(() => {});
    if (!near || !files) this.dropWell();
    else if (!this.well) this.well = new files.WellView(this.scene, at);
    if (playing && p && !this.title && !this.cube && !this.floors && this.floorsOpen() && !this.duilt.depths.open) {
      this.duilt.depths.open = true;
      this.editedAt = Date.now();
      this.sound?.rumble?.();
      toast(this, 'story', 'A stone has moved, deep down', this.wellAt()
        ? 'There is a well open in the ballroom of the old library, under the place where you first woke up.'
        : 'Your Sanctuary leads to a door that was not there before.', 10000);
    }
  }
  this.well?.update(dt, p ? Math.max(0, 1 - Math.hypot(this.well.at.x - p.x, this.well.at.z - p.z) / 12) : 0);
}

export function dropWell() { this.well?.dispose(); this.well = null; }

/** Asks, and goes down to the next floor. From the well, or from your Sanctuary. */
export async function goDown() {
  const d = this.duilt, no = this.floorRefuses();
  if (no) return void toast(this, 'xp', 'You cannot go down now', no);
  if (this.floorAsk) return;
  this.floorAsk = true;
  try {
    const files = await lateFile('floors').catch(async () => { if (!await offerReload(this)) toast(this, 'xp', 'You cannot go down now', 'Check your connection and try again.'); return null; });
    if (!files || this.duilt !== d) return;
    // A rune you have not chosen yet comes first.
    if (d.depths.offer) await this.chooseRune();
    if (this.duilt !== d || !await files.askFloor(this.ui.root, { n: d.depths.next, runes: d.depths.runes, cleared: d.depths.cleared })) return;
    if (this.duilt === d && !this.floorRefuses()) await this.enterFloor();
  } finally { this.floorAsk = false; }
}

/** Three runes on the table: takes one. False when you put it off. */
export async function chooseRune() {
  const d = this.duilt, files = lateNow('floors');
  if (!d?.depths.offer || !files) return false;
  const id = await files.askRune(this.ui.root, { offer: d.depths.offer, runes: d.depths.runes });
  if (!id || this.duilt !== d || !d.depths.choose(id)) return false;
  d.runesChanged();
  const r = RUNES_BY_ID.get(id);
  this.sound?.crystal?.(); this.sound?.charged?.();
  toast(this, 'achievement', r.name, r.text);
  this.editedAt = Date.now();
  return true;
}

/** Down: the floor stamped, drawn, and you at its first door. */
export async function enterFloor() {
  const files = lateNow('floors'), d = this.duilt, p = this.player.position;
  const from = d.depths.back ?? { x: p.x, y: p.y, z: p.z };
  this.stopRide?.();
  if (this.led) this.led = null;
  this.dropWell();
  await this.withLoading('Going down…', () => {
    if (this.duilt !== d) return false;
    this.dropFloor();
    const n = d.depths.next, tries = ++d.depths.tries;
    const plan = files.makeFloor({ seed: Math.imul((this.world.gen.seed ?? 1) ^ 0x7a31, 2654435 + tries), n });
    const site = { x: Math.round(d.territory.centreX) + (tries % PLACES) * APART, y: HIGH, z: Math.round(d.territory.centreZ) + AWAY };
    d.depths.back = from;
    const w = this.world;
    plan.each((x, y, z, id) => { if (w.getBlock(site.x + x, site.y + y, site.z + z) !== id) w.setBlock(site.x + x, site.y + y, site.z + z, id, { byHand: false }); });
    const abs = (at) => ({ x: site.x + at.x, y: site.y + at.y, z: site.z + at.z });
    const lm = { kind: 'floor', x: site.x + files.WIDE / 2, z: site.z + files.LONG / 2, y: site.y + 1, half: files.LONG, leave: 400 };
    const f = this.floors = { plan, site, lm, n, size: { wide: files.WIDE, long: files.LONG }, chests: new Set(), tip: 0, heal: 0, keep: null, redraw: new Set(), dirty: false };
    f.run = new files.FloorRun({
      plan, rand: this.wanderers.rand,
      set: (x, y, z, id) => { w.setBlock(site.x + x, site.y + y, site.z + z, id, { byHand: false }); f.dirty = true; },
      foe: (kind, at, extra) => this.floorFoe(kind, abs(at), extra),
      guardian: (kind, at, extra) => this.floorGuardian(kind, abs(at), extra),
      hurt: (hits, how) => this.floorHurts(hits, how),
      on: (what, data) => this.floorDid(what, data),
    });
    this.floorView = new files.FloorView(this.scene);
    this.floorBar ??= new files.GodBar({ root: this.uiRoot, stages: 1 });
    this.wanderers.nobody = () => !!this.floors;
    this.mobs.nobody = this.wanderers.nobody;
    this.mobs.onBeast ??= (m, what) => this.beastDid(m, what);
    this.mobs.inAir ??= () => !this.player.grounded && !this.player.swimming;
    if (!this.fightLooks) this.loadFightLooks();
    this.deep = this.deepWant = 1;
    const at = abs(plan.entry);
    this.player.teleport(at.x, at.y, at.z);
    this.player.yaw = 0; this.player.pitch = 0;
    // The hall is lit from its roof, so you see the marks on its floor.
    for (const [i, [x, z]] of [[0, 0], ...HALL_LIGHTS].entries()) w.lights?.set(`floor:${i}`, { x: site.x + plan.hall.x + x, y: site.y + (i ? 4 : 9), z: site.z + plan.hall.z + z, light: i ? LAMP : GLOW });
    drawFloor(this, site, files);
    this.editedAt = Date.now();
    return true;
  });
  const f = this.floors;
  if (!f) return;
  const twist = TWISTS_BY_ID.get(f.plan.twist);
  toast(this, 'story', `Floor ${f.n}`, twist ? `${lookOf(f.n).name}. ${twist.text}` : lookOf(f.n).name, 7000);
}

/** Whether a chunk is worth making and drawing: on a floor only those it stands in. The rock round it is never seen. */
export function floorChunk(cx, cz) {
  const f = this.floors;
  if (!f) return true;
  const { x, z } = f.site, { wide, long } = f.size;
  return cx >= Math.floor(x / CHUNK_SIZE) && cx <= Math.floor((x + wide) / CHUNK_SIZE) && cz >= Math.floor(z / CHUNK_SIZE) && cz <= Math.floor((z + long) / CHUNK_SIZE);
}

/** All of it drawn before you see it, as the god's cube is. */
function drawFloor(game, site, { WIDE, LONG }) {
  for (let cx = Math.floor(site.x / CHUNK_SIZE); cx <= Math.floor((site.x + WIDE) / CHUNK_SIZE); cx++) {
    for (let cz = Math.floor(site.z / CHUNK_SIZE); cz <= Math.floor((site.z + LONG) / CHUNK_SIZE); cz++) {
      const chunk = game.world.getChunk(cx, cz);
      if (!chunk) continue;
      game.remeshQueue.delete(chunk);
      game.mesher.rebuild(game.world, chunk);
    }
  }
}

// ---- who is down there --------------------------------------------------------

/** One of them, up out of the floor. */
export function floorFoe(kind, at, { rising = 0, ...extra }) {
  const w = this.wanderers, f = this.floors, spec = WANDERERS[kind], y = at.y;
  const p = w.person(kind, at.x, y, at.z, { landmark: f.lm, home: { x: at.x, z: at.z }, angry: true, noticed: true, name: spec.called, ...extra });
  const you = this.player.position;
  p.facing = Math.atan2(you.x - at.x, you.z - at.z);
  if (rising > 0) {
    p.rising = rising; p.y = y - 1.9;
    p.mind = (dt) => {
      p.rising -= dt;
      p.y = y - 1.9 * Math.max(0, p.rising / rising);
      if (p.rising > 0 && !p.dead) return;
      p.rising = 0; p.y = y; p.mind = null;
    };
  }
  w.list.push(p);
  return p;
}

/** The one in the hall. */
export function floorGuardian(kind, at, { hp, fierce, pace }) {
  const f = this.floors, { hall } = f.plan, w = this.wanderers;
  if (MOBS_BY_ID.has(kind)) {
    const m = bed(this.mobs.make(MOBS_BY_ID.get(kind), at.x, at.y, at.z), at);
    Object.assign(m, { lair: 'floor', hp, most: hp, fierce, facing: 0 });
    this.mobs.list.push(m);
    rouse(this.mobs, m);
    return m;
  }
  if (kind !== 'keeper') return Object.assign(this.floorFoe(kind, at, { hp, most: hp, fierce, pace, facing: 0 }), { facing: 0 });
  const { KeeperFight, GodView } = lateNow('floors');
  const site = { x: f.site.x + hall.x - hall.hw, y: f.site.y, z: f.site.z + hall.z - hall.hl };
  const fight = new KeeperFight({
    site, wide: hall.hw * 2 + 1, posts: hall.posts.map(([x, z]) => [x - hall.x + hall.hw, z - hall.z + hall.hl]), hp, stage: keeperStage(f.n), rand: w.rand,
    hurt: (hits, how, from) => this.godHurts(Math.round(hits * fierce), how, from),
    on: (what, data) => (what === 'angry' ? this.floorDid('angry', data) : this.godDid(what, data)),
    call: (come, most) => f.run.call(come, inside(this), most),
  });
  const p = w.person(kind, at.x, at.y, at.z, { landmark: f.lm, home: { x: at.x, z: at.z }, angry: true, name: WANDERERS.keeper.called, facing: 0, fight, size: fight.size });
  p.hp = p.most = hp;
  w.list.push(p);
  this.godView = new GodView(this.scene);
  f.keep = {
    god: p, fight, site,
    /** A post he ran into, as cells of the hall: from the floor to the roof. */
    post: (x, z) => Array.from({ length: hall.tall }, (_, i) => [x, i + 1, z, AIR]), tall: hall.tall,
    lay: (cells) => { for (const [x, y, z, id] of cells) this.world.setBlock(site.x + x, site.y + y, site.z + z, id, { byHand: false }); f.dirty = true; },
  };
  return p;
}

/** You, counted from the corner of the floor. */
function inside(game) {
  const { site } = game.floors, p = game.player.position, v = game.player.velocity;
  return { x: p.x - site.x, y: p.y - site.y, z: p.z - site.z, grounded: game.player.grounded, still: Math.hypot(v.x, v.z) < 1.2 };
}

/** One of them is down, by your blow or arrow. True when nothing more is to be said about it. */
export function floorFell(p, res) {
  if (p.landmark?.kind !== 'floor') return false;
  this.personKilled(p);
  this.duilt.collect(res?.drops ?? {});
  this.floorView?.burst(p.x, p.y + 0.8, p.z, 10, { hex: 0x5fe0c4, shine: true, up: 5, size: 0.16 });
  if (this.duilt.depths.mends()) this.duilt.health.heal(1);
  return true;
}

/** A trap on you. */
export function floorHurts(hits, how) {
  const d = this.duilt;
  this.foe = { kind: 'floor', rival: false };
  if (!d.hurt(hits, 'bandit')) return;
  const p = this.player;
  this.sound?.blow?.(true, { x: p.position.x, z: p.position.z });
  if (how === 'spikes' && p.grounded) p.velocity.y = 5;
}

/** Something on the floor (world/FloorRun.js): seen, heard, felt and said. */
export function floorDid(what, data) {
  const f = this.floors, v = this.floorView, s = this.sound, you = this.player.position;
  if (!f) return;
  const { site } = f, at = (q) => ({ x: site.x + q.x, y: site.y + 1, z: site.z + q.z });
  if (TELL[what] && !(this.floorTold ??= new Set()).has(what)) { this.floorTold.add(what); toast(this, 'challenge', TELL[what][0], TELL[what][1], 8000); }
  switch (what) {
    case 'shut': s?.vaultDoor?.(); this.pushCamera?.(0.06); break;
    case 'rise': { const a = at(data); s?.dig?.('stone'); v?.burst(a.x, a.y, a.z, 12, { up: 5 }); break; }
    case 'clear': s?.creak?.(true, 'gate'); s?.chime?.(); break;
    case 'solved': s?.creak?.(true, 'gate'); s?.gong?.(); break;
    case 'note': note(this, f.run.room?.plates?.indexOf(data.plate) ?? 0, at(data.plate)); break;
    case 'yours': if (!this.toldYours) { this.toldYours = true; toast(this, 'challenge', 'Your turn', 'Stand on them in the same order.', 4000); } break;
    case 'wrong': s?.guardBreak?.(); this.pushCamera?.(0.08); { const a = at(data.plate); v?.burst(a.x + 0.5, a.y, a.z + 0.5, 16, { hex: 0xff5a3c, shine: true }); } break;
    case 'stung': s?.strike?.({ weapon: true }); break;
    case 'crack': s?.dig?.('stone'); break;
    case 'tile': { const t = data.t, x = site.x + (t.x0 + t.x1 + 1) / 2, z = site.z + (t.z0 + t.z1 + 1) / 2; s?.break?.('stone', { x, z }); v?.burst(x, site.y + 0.4, z, 10, { up: 1, wide: 1 }); break; }
    case 'fell': this.player.teleport(site.x + data.x, site.y + data.y + 0.02, site.z + data.z); s?.whirl?.(); break;
    case 'guardian': f.tip = 0; this.pushCamera?.(0.1); s?.rumble?.(); break;
    case 'calls': s?.horn?.(); break;
    case 'angry': s?.roar?.({ x: you.x, z: you.z }, 0.8); this.hitStop?.(0.08); this.pushCamera?.(0.16); toast(this, 'challenge', 'He has something new', 'Look at the floor for the marks.', 5000); break;
    case 'won': this.floorWon(data.guard); break;
  }
}

/** A stone's own note, so you can follow them by ear as well. */
function note(game, i, at) {
  game.sound?.stoneNote?.(i, at);
  game.floorView?.burst(at.x + 0.5, at.y, at.z + 0.5, 6, { hex: 0xb6ffe9, shine: true, up: 3, size: 0.12, wide: 1.2 });
}

/** The guardian is down: what it leaves, a rune to choose, and a way out in the wall behind it. */
export function floorWon(guard) {
  const f = this.floors, d = this.duilt, { hall } = f.plan, first = f.n > d.depths.cleared;
  f.won = true; f.wonAt = 0;
  f.keep?.fight.end?.();
  this.floorBar?.hide();
  this.floorView?.burst(guard.x, f.site.y + 1.6, guard.z, 70, { speed: 8, up: 10, size: 0.4 });
  this.floorView?.burst(guard.x, f.site.y + 2, guard.z, 50, { hex: 0x5fe0c4, shine: true, speed: 6, up: 12, size: 0.24 });
  this.sound?.boom?.({ x: guard.x, z: guard.z }); this.sound?.gong?.();
  this.hitStop?.(0.12); this.pushCamera?.(0.22);
  for (const x of [-1, 0, 1]) for (const y of [1, 2, 3]) f.run.set(hall.x + x, y, hall.z - hall.hl - 1, WAY_OUT);
  const offer = d.depths.clear(f.n, this.world.gen.seed ?? 1), p = prize(f.n);
  const things = { coin: p.coin, gold_ingot: p.gold + (offer ? 0 : 4) }, keep = first ? keepsakeOf(f.n) : null;
  if (keep) things[keep] = 1;
  const got = d.collect(things);
  // A full bag must not cost you the one thing there is only one of.
  if (keep && !got[keep]) d.depths.owed = keep;
  toast(this, 'achievement', `Floor ${f.n} is behind you`, Object.entries(got).map(([id, k]) => `+${k} ${itemName(id).toLowerCase()}`).join(', '), 8000);
  if (keep) setTimeout(() => { if (this.duilt === d) toast(this, 'story', itemName(keep), 'For your house. There is only one of it.', 8000); }, 1800);
  this.gamification?.checkAchievements(null);
  this.editedAt = Date.now();
}

/** The chest of a side room: what is in it goes into your bag, and the chest with it. */
export function openFloorChest(hit) {
  const f = this.floors;
  if (!f) return false;
  const key = `${hit.x},${hit.y},${hit.z}`;
  if (f.chests.has(key)) return true;
  f.chests.add(key);
  const things = SIDE_CHEST[Math.floor(this.wanderers.rand() * SIDE_CHEST.length)], got = this.duilt.collect(things);
  this.sound?.chest?.();
  f.run.set(hit.x - f.site.x, hit.y - f.site.y, hit.z - f.site.z, AIR);
  this.floorView?.burst(hit.x + 0.5, hit.y, hit.z + 0.5, 14, { hex: 0xffc04a, shine: true, up: 6 });
  toast(this, 'challenge', 'An old chest', Object.entries(got).map(([id, k]) => `+${k} ${itemName(id).toLowerCase()}`).join(', '));
  this.editedAt = Date.now();
  return true;
}

/** Place on a way out down here: up again, or on down when the guardian is beaten. */
export async function askLeaveFloor() {
  const f = this.floors, d = this.duilt;
  if (!f || this.floorAsk) return;
  this.floorAsk = true;
  try {
    if (f.won && d.depths.offer) await this.chooseRune();
    const go = f.won
      ? await this.ui.confirm({ title: `Floor ${f.n} is behind you`, body: 'The stairs go on. You keep the health you have.', ok: 'Go up', alt: `Down to floor ${d.depths.next}` })
      : await this.ui.confirm({ title: 'Go back up?', body: 'The rooms will be new the next time you come down.', ok: 'Go up' });
    if (this.floors !== f || !go) return;
    if (go === 'alt') await this.enterFloor(); else this.leaveFloor();
  } finally { this.floorAsk = false; }
}

/** Up, to where you went in. */
export function leaveFloor() {
  const d = this.duilt, back = d?.depths.back ?? this.respawnPoint?.();
  this.dropFloor();
  if (d) d.depths.back = null;
  this.deep = this.deepWant = 0; this.deepLook = 0;
  if (back) this.player.teleport(back.x, back.y, back.z);
  this.editedAt = Date.now();
}

/** Beaten down there: you wake where you went in, with all you had. */
export function fellOnFloor() {
  const { n } = this.floors;
  this.leaveFloor();
  this.duilt.health.restore();
  this.sound?.die?.();
  this.ui?.duiltUI?.flashHurt(true);
  toast(this, 'xp', `Floor ${n} beat you`, 'You woke up where you went down. You have everything you had. The rooms will be new next time.', 8000);
}

/** What a floor showed and who was on it, put away. */
export function dropFloor() {
  const f = this.floors;
  this.floors = null;
  this.floorView?.dispose(); this.floorView = null;
  this.floorBar?.hide();
  if (f?.keep) this.dropGod();
  if (!f) return;
  if (this.wanderers) { this.wanderers.list = this.wanderers.list.filter((p) => p.landmark?.kind !== 'floor'); if (this.wanderers.arrows) this.wanderers.arrows.length = 0; }
  if (this.mobs) this.mobs.list = this.mobs.list.filter((m) => m.lair !== 'floor');
  for (let i = 0; i <= HALL_LIGHTS.length; i++) this.world?.lights?.delete(`floor:${i}`);
}

/** A world saved down there opens where you went in. */
export function outOfSavedFloor() {
  this.floors = null;
  const back = this.duilt?.depths.back;
  if (!back) return;
  this.player.position.set(back.x, back.y, back.z);
  this.duilt.depths.back = null;
}

/** Every frame. */
export function tickFloors(dt, playing) {
  this.tickWell(dt, playing);
  const f = this.floors, d = this.duilt;
  if (playing && d?.depths.owed && d.inventory.roomFor(d.depths.owed, 1) > 0) { d.collect({ [d.depths.owed]: 1 }); d.depths.owed = null; }
  if (!f || !d) return;
  const { run, site, plan } = f, you = inside(this);
  // Taken away by some other road (the map of a creative world, for one): the floor is over.
  if (Math.hypot(this.player.position.x - site.x, this.player.position.z - site.z) > 400) { this.dropFloor(); d.depths.back = null; this.deep = this.deepWant = 0; return; }
  if (playing) {
    run.tick(dt, you);
    if (this.floors !== f) return;
    // Out of the rooms by some way nobody thought of: back to the last door.
    if (you.y < -12 || !run.roomAt(you.x, you.z) && you.y > 14) this.floorDid('fell', plan.entry);
    // By the fire you are whole again soon.
    if (run.room?.kind === 'rest' && d.health.value < d.health.max) { f.heal += dt; if (f.heal > HEAL_EVERY) { f.heal = 0; d.health.heal(1); } }
    if (f.won) {
      f.wonAt += dt;
      if (f.wonAt > 1.7 && !f.asked) { f.asked = true; if (d.depths.offer) void this.chooseRune(); }
    }
  }
  redraw(this, f);
  this.floorView?.update(run, site, dt, you);
  const g = run.guard;
  if (f.keep) this.godView?.update(f.keep.fight, f.keep.god, dt);
  if (!g || f.won || g.dead || g.dying > 0) return void this.floorBar?.hide();
  f.tip += dt;
  const kind = plan.guardian, beast = MOBS_BY_ID.has(kind), open = beast ? g.mood === 'stun' : f.keep ? f.keep.fight.mood === 'stun' && g.open > 1 : g.stunned > 0;
  this.floorBar?.show(beast ? MOBS_BY_ID.get(kind).name : WANDERERS[kind].called, g.hp / (g.most ?? GUARDIAN_HP[kind]), open ? (beast ? OPEN_BEAST : OPEN) : f.tip < 12 ? HINT[kind] : '', open ? 'open' : '');
}

/** How much of the usual you see: half where the lamps are nearly out. */
export function floorSight() { return this.floors?.plan.twist === 'gloom' ? TWIST.gloom.sight : 1; }
/** How much faster you walk on a floor where everyone is quick. */
export function floorPace() { return this.floors?.plan.twist === 'quick' ? TWIST.quick.you : 1; }
