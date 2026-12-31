// FISH-1: fishing in the running game. The rules are in duilt/Fishing.js, the
// picture in render/FishingView.js, the bar in ui/FishBar.js. It comes with the
// mini games, after the title screen (games/all.js), and the Game keeps one.
import * as THREE from 'three';
import { WATER, isClear } from '../config/blocks.js';
import { BIOMES } from '../config/biomes.js';
import { FISH_BY_ID, HOOK_BITE, RODS, waterOf, givesOf } from '../config/fish.js';
import { Angling, BITE, FLIGHT, GOOD } from '../duilt/Fishing.js';
import { castVoxelRay } from '../interaction/VoxelRaycast.js';
import { WATER_DIP } from '../render/WaterLook.js';
import { itemName } from '../config/items.js';
import { FishingView, bendRod, rodTip } from '../render/FishingView.js';
import { FishBar } from '../ui/FishBar.js';
import { inPast } from '../world/past.js';

/** How much water makes a pond, how far you may walk from the float. */
export const POND = 24, STRAY = 3;
/** A cave lake lies this far under the ground above it. */
const UNDER = 12;
/** How near the fish comes before it leaves the water, and how long you hold it up. */
const BANK = 2.4, SHOWN = 6;

const wet = (world, x, y, z) => world.getBlock(Math.floor(x), y, Math.floor(z)) === WATER;

/** Whether enough water joins this cell to hold fish: a poured bucket does not. */
export function isPond(world, x, y, z, need = POND) {
  const seen = new Set([`${x},${z}`]), next = [[x, z]];
  while (next.length && seen.size < need) {
    const [cx, cz] = next.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${cx + dx},${cz + dz}`;
      if (seen.has(k) || !wet(world, cx + dx, y, cz + dz)) continue;
      seen.add(k); next.push([cx + dx, cz + dz]);
    }
  }
  return seen.size >= need;
}

/** The water your cast lands in: what you look at, or the nearest open water that way. { x, y, z } is the surface cell. */
export function castSpot(world, eye, look, far = RODS.fishing_rod.cast) {
  const top = (x, y, z) => { while (wet(world, x, y + 1, z)) y++; return isClear(world.getBlock(x, y + 1, z)) ? { x, y, z } : null; };
  const seen = castVoxelRay(world, eye, look, far, { plants: false });
  if (seen && world.getBlock(seen.x, seen.y, seen.z) === WATER) return top(seen.x, seen.y, seen.z);
  const flat = Math.hypot(look.x, look.z);
  if (flat < 0.2) return null;
  // Looking over it, or at the bank before it: water ahead of you all the same.
  for (let d = far - 1; d >= 3; d -= 1) {
    const x = Math.floor(eye.x + (look.x / flat) * d), z = Math.floor(eye.z + (look.z / flat) * d);
    for (let y = Math.floor(eye.y); y > eye.y - 9; y--) {
      const b = world.getBlock(x, y, z);
      if (isClear(b)) continue;
      if (b !== WATER) break;
      const to = { x: x + 0.5 - eye.x, y: y + 0.9 - eye.y, z: z + 0.5 - eye.z }, len = Math.hypot(to.x, to.y, to.z);
      const hit = castVoxelRay(world, eye, { x: to.x / len, y: to.y / len, z: to.z / len }, len - 0.2, { plants: false });
      if (!hit || world.getBlock(hit.x, hit.y, hit.z) === WATER) return { x, y, z };
      break;
    }
  }
  return null;
}

export class Fisher {
  constructor(game) {
    this.game = game;
    this.view = new FishingView(game.scene);
    this.trip = null;
    this.holding = false;
    this.shown = null;
    this.rest = 0;
    this.bend = 0;
    this.tip = new THREE.Vector3(); this.nose = new THREE.Vector3(); this.front = new THREE.Vector3(); this.pose = new THREE.Quaternion(); this.euler = new THREE.Euler();
    this.bar = new FishBar({
      root: game.uiRoot,
      onHold: (on) => { this.holding = on; },
      onPress: () => { if (this.trip?.phase === 'bite') this.strike(); },
      onTap: () => { if (this.trip && this.trip.age > 0.35 && (this.trip.phase === 'near' || this.trip.phase === 'wait')) this.strike(); },
      onStop: () => (this.trip ? this.end('in') : this.away()),
      onAgain: () => { this.rest = 0; this.cast(); },
    });
  }

  get active() { return !!this.trip; }

  /** What a cast at this spot can meet. */
  waters(at) {
    const g = this.game, gen = g.world.gen;
    const biome = gen?.biomeIndexAt ? BIOMES[gen.biomeIndexAt(at.x, at.z)]?.id : 'plains';
    const cave = !!gen?.heightAt && at.y < gen.heightAt(at.x, at.z) - UNDER;
    const time = g.dayCycle?.time ?? 0.5;
    return { water: waterOf({ biome, cave, past: !!gen && inPast(at.x, g.world.centreX) }), night: time < 0.24 || time > 0.76, rain: (g.rainView?.level ?? 0) > 0.3 };
  }

  /** Throws the float. Returns whether it went. */
  cast() {
    const g = this.game, d = g.duilt;
    const rod = RODS[g.selectedItemId];
    if (this.trip || !d || g.sleeping || !rod || performance.now() < this.rest) return false;
    const eye = g.player.eyePosition(), at = castSpot(g.world, eye, g.player.lookDirection(), rod.cast);
    if (!at || !isPond(g.world, at.x, at.y, at.z)) {
      g.ui.toast(at ? { kind: 'xp', title: 'No fish in here', body: 'Fish live in ponds, rivers, lakes and the sea.' }
        : { kind: 'xp', title: 'No water there', body: `Look at water within ${rod.cast} blocks and tap.` });
      return false;
    }
    this.away();
    g.setBreaking?.(false); g.setPlacing?.(false);
    this.at = at;
    this.top = at.y + 1 - WATER_DIP;
    this.float = { x: at.x + 0.5, z: at.z + 0.5, dip: 0, vy: 0 };
    this.stood = { x: g.player.position.x, z: g.player.position.z };
    this.hearts = d.health?.value;
    // The very first one is always the easy one.
    const hook = d.inventory.has('bone_hook');
    this.trip = new Angling(this.waters(at), { line: rod.line, bite: hook ? HOOK_BITE : 1, pick: d.fish.caught ? d.fish.picker(hook) : () => FISH_BY_ID.get('brook_minnow') });
    this.swim = null;
    this.holding = false;
    this.turn = 0.7;
    this.bar.wait();
    this.bar.tell('Out it goes');
    g.handView?.strike?.(2); g.avatarView?.strike?.();
    g.sound?.play?.('swing', { gain: 0.5, rate: 0.8 });
    return true;
  }

  strike() {
    const how = this.trip?.strike(), g = this.game;
    if (how === 'hooked') {
      const f = this.trip.fish;
      this.bar.fight(f.name);
      this.view.splash(this.float.x, this.top, this.float.z, { n: 14, high: 3.4 });
      g.sound?.splash?.(); g.handView?.strike?.(1);
      this.ticked = 0;
      this.dist = this.start = Math.max(BANK + 1, Math.hypot(this.float.x - g.player.position.x, this.float.z - g.player.position.z));
      this.angle = Math.atan2(this.float.x - g.player.position.x, this.float.z - g.player.position.z);
      this.way = 1;
    } else if (how === 'scared') {
      this.bar.tell('Too soon. It swam off, but another will come');
      this.flee = 1;
    } else if (how === 'in') this.end('in');
  }

  /** The cast is over: 'caught', 'snapped', 'shaken' or 'in'. */
  end(how) {
    const g = this.game, trip = this.trip;
    if (!trip) return;
    this.trip = null;
    this.rest = performance.now() + 600;
    this.view.hideFloat(); this.view.hideLine();
    if (how === 'caught') return this.land(trip);
    this.view.hideFish();
    if (how === 'in') return void this.bar.hide();
    g.sound?.play?.(how === 'snapped' ? 'bow' : 'splash', { gain: 0.6 });
    this.bar.lost(how === 'snapped' ? `The line snapped. The ${trip.fish.name} got away` : `The line went slack. The ${trip.fish.name} shook the hook out`);
    this.shown = { left: SHOWN };
  }

  /** It is yours: into the book and the bag, and held up to look at. */
  land({ fish, size, where }) {
    const g = this.game, d = g.duilt, gives = givesOf(fish, size.kg);
    const { first, best } = d.fish.note(fish.id, size.kg, where.water);
    d.jobReady(d.board.landed()); // AGE-8
    let lost = 0;
    for (const [id, n] of gives) {
      const left = d.inventory.add(id, n);
      // A trophy is never thrown back: a full bag sends it to your stores.
      if (left > 0) { if (id === fish.trophy) d.structures.deliver({ [id]: left }); else lost += left; }
    }
    if (lost) g.ui.toast({ kind: 'xp', title: 'Your bag is full', body: 'What did not fit went back in the water.' });
    d.skills.record('foraging', fish.giant ? 20 : first ? 6 : 2);
    for (const r of d.fish.due()) {
      const pay = { coin: r.coins, ...(r.item ? { [r.item[0]]: r.item[1] } : {}) };
      for (const [id, n] of Object.entries(pay)) { const left = d.inventory.add(id, n); if (left > 0) d.structures.deliver({ [id]: left }); }
      g.ui.toast({ kind: 'achievement', title: `Fish book: ${r.at} kinds`, body: r.item ? `+${r.coins} coins and ${r.item[1]} ${itemName(r.item[0])}` : `+${r.coins} coins`, duration: 6000 });
    }
    g.editedAt = Date.now();
    this.view.splash(this.swim.x, this.top, this.swim.z, { n: 18, high: 4 });
    g.sound?.splash?.(); g.sound?.lift?.();
    this.shown = { left: SHOWN, fish, long: size.long, from: { x: this.swim.x, y: this.top, z: this.swim.z }, t: 0 };
    this.bar.caught(fish, { kg: size.kg, first, best, gives });
  }

  /** The rod is down, the last fish and its card are gone. */
  away() {
    this.shown = null;
    this.bar.hide();
    this.view.hide();
  }

  /** Another world, or none. */
  drop() { this.trip = null; this.away(); }

  tick(dt) {
    const g = this.game;
    if (!this.trip && !this.shown) { if (this.bend > 0.01) this.flex(dt, 0); return; }
    if (!g.duilt || !RODS[g.selectedItemId] || g.sleeping || g.riding) return void this.drop();
    if (this.trip) this.play(dt); else this.show(dt);
    this.view.step(dt);
  }

  flex(dt, k, side = 0) {
    this.bend += (k - this.bend) * Math.min(1, dt * 9);
    this.lean = (this.lean ?? 0) + (side - (this.lean ?? 0)) * Math.min(1, dt * 6);
    bendRod(this.game.handView, this.bend, this.lean);
  }

  /** The end of the rod: in your hand, or by your shoulder when you see yourself. */
  rodEnd() {
    if (rodTip(this.game.handView, this.tip)) return this.tip;
    const p = this.game.player.position, yaw = this.game.player.yaw ?? 0;
    return this.tip.set(p.x + Math.cos(yaw) * 0.4 - Math.sin(yaw) * 0.9, p.y + 2.1, p.z - Math.sin(yaw) * 0.4 - Math.cos(yaw) * 0.9);
  }

  /** Your eyes go to a point, gently. */
  watch(dt, x, y, z, speed) {
    const p = this.game.player, e = p.eyePosition(), dx = x - e.x, dz = z - e.z;
    const yaw = Math.atan2(-dx, -dz), pitch = Math.max(-1.2, Math.min(0.4, Math.atan2(y - e.y, Math.hypot(dx, dz))));
    p.yaw += Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * Math.min(1, dt * speed);
    p.pitch += (pitch - p.pitch) * Math.min(1, dt * speed);
  }

  play(dt) {
    const g = this.game, trip = this.trip, p = g.player.position, f = this.float, view = this.view;
    if (Math.hypot(p.x - this.stood.x, p.z - this.stood.z) > STRAY || (g.duilt.health?.value ?? 0) < (this.hearts ?? 0)) return void this.end('in');
    const said = trip.step(dt, this.holding);
    const tip = this.rodEnd();
    if (trip.phase === 'fly') {
      const t = 1 - Math.max(0, trip.left) / FLIGHT;
      const x = tip.x + (f.x - tip.x) * t, z = tip.z + (f.z - tip.z) * t, y = tip.y + (this.top - tip.y) * t + Math.sin(t * Math.PI) * 1.6;
      view.showFloat(x, y, z, t * 5);
      view.showLine(tip, { x, y, z }, { sag: 0.1 });
      this.flex(dt, 0.25 * Math.sin(t * Math.PI));
      this.watch(dt, f.x, this.top, f.z, 3);
      return;
    }
    if (said === 'plop') {
      view.splash(f.x, this.top, f.z, { n: 6, high: 2 });
      g.sound?.play?.('bucketPour', { gain: 0.35, rate: 1.5 });
      this.bar.tell('Wait for a fish');
    } else if (said === 'near') {
      view.setFish(trip.fish);
      const a = Math.random() * Math.PI * 2;
      this.swim = { a, r: 3.4, x: f.x, z: f.z, yaw: 0, y: this.top - 0.5 };
      this.flee = 0;
      this.bar.tell(trip.fish.giant ? 'Something very big is down there' : 'A fish is near the float');
    } else if (said === 'nudge') {
      f.vy = -1; this.tap = 0.35;
      view.splash(f.x, this.top, f.z, { n: 3, high: 1.2 });
      g.sound?.play?.('click', { gain: 0.25, rate: 0.7 });
      this.bar.tell('It tries the bait. Not yet...');
    } else if (said === 'bite') {
      view.splash(f.x, this.top, f.z, { n: 9, high: 2.6 });
      g.sound?.splash?.();
      this.bar.tell(g.ui.isTouch ? 'NOW! Tap' : 'NOW! Click');
      this.bar.el.classList.add('bucking');
    } else if (said === 'missed') {
      this.bar.el.classList.remove('bucking');
      this.bar.tell('It took the bait and left. Another will come');
      this.flee = 1;
    }
    if (trip.phase === 'fight' || trip.phase === 'over') return void this.wrestle(dt, said, tip);
    // The float rides the water, bobs at a nudge and goes under at a bite.
    const under = trip.phase === 'bite' ? -0.42 : 0;
    f.vy += ((under - f.dip) * 60 - f.vy * 7) * dt;
    f.dip += f.vy * dt;
    const swell = Math.sin(trip.age * 2.1) * 0.02;
    view.showFloat(f.x, this.top + f.dip + swell, f.z, Math.sin(trip.age * 1.7) * 0.08);
    view.showLine(tip, { x: f.x, y: this.top + f.dip + 0.2, z: f.z }, { sag: trip.phase === 'bite' ? 0.1 : 0.55 });
    const bite = trip.phase === 'bite';
    view.showMark(bite, { x: f.x, y: this.top, z: f.z, t: BITE - trip.left, yaw: g.player.yaw });
    if (bite && Math.random() < dt * 14) view.splash(f.x, this.top, f.z, { n: 2, high: 1.6 });
    this.flex(dt, bite ? 0.34 : 0.04);
    if (this.turn > 0) { this.turn -= dt; this.watch(dt, f.x, this.top, f.z, 3); }
    this.circle(dt);
  }

  /** A dark shape in the water: in from 3 blocks off, round the float, and away again when it is scared. */
  circle(dt) {
    const s = this.swim, f = this.float, trip = this.trip;
    if (!s) return;
    if (this.flee) {
      s.r += dt * 6;
      if (s.r > 5) { this.swim = null; this.flee = 0; return void this.view.hideFish(); }
    } else if (trip.phase === 'bite') s.r += (0.1 - s.r) * Math.min(1, dt * 14);
    else {
      this.tap = Math.max(0, (this.tap ?? 0) - dt);
      s.r += ((this.tap > 0 ? 0.35 : 1.15) - s.r) * Math.min(1, dt * (this.tap > 0 ? 12 : 2.2));
    }
    s.a += dt * (this.flee || trip.phase === 'bite' ? 0.4 : 2.1 / Math.max(0.7, s.r));
    const x = f.x + Math.cos(s.a) * s.r, z = f.z + Math.sin(s.a) * s.r;
    const vx = x - s.x, vz = z - s.z;
    if (Math.hypot(vx, vz) > 1e-4) {
      const want = Math.atan2(-vz, vx);
      s.yaw += Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)) * Math.min(1, dt * 10);
    }
    s.x = x; s.z = z;
    // Only where there is water to swim in: at the bank it is out of sight for a moment.
    if (!wet(this.game.world, x, this.at.y, z)) return void this.view.hideFish();
    this.view.showFish(dt, { x, y: s.y, z, yaw: s.yaw, long: (trip.size?.long ?? 0.6) * 1.2, dark: true, beat: this.flee ? 22 : 9 });
  }

  /** The fight: it pulls out, across and down, and comes nearer as it tires. */
  wrestle(dt, said, tip) {
    const g = this.game, trip = this.trip, fight = trip.fight, p = g.player.position, view = this.view, long = trip.size.long;
    const s = this.swim ??= { x: this.float.x, z: this.float.z, yaw: 0, y: this.top - 0.5 };
    const { move, tension, tired, side } = fight;
    const runs = move === 'run' || move === 'leap', away = Math.max(BANK, this.start * (1 - tired) + BANK * tired);
    const want = away + (move === 'run' ? 2.2 : move === 'dive' ? 0.6 : this.holding ? -0.4 : 0.5);
    this.dist += (want - this.dist) * Math.min(1, dt * 1.8);
    const swing = move === 'run' ? 0.62 : move === 'leap' ? 0.4 : move === 'warn' ? 0.12 : 0.05;
    this.angle += side * swing * dt * this.way;
    let x = p.x + Math.sin(this.angle) * this.dist, z = p.z + Math.cos(this.angle) * this.dist;
    if (!wet(g.world, x, this.at.y, z)) {
      // The bank is there: it turns back towards the open water it was hooked in.
      const home = Math.atan2(this.float.x - p.x, this.float.z - p.z), off = Math.atan2(Math.sin(home - this.angle), Math.cos(home - this.angle));
      this.angle += off * Math.min(1, dt * 3);
      if (Math.abs(off) > 0.1) this.way = Math.sign(off) * side || 1;
      if (tired < 0.97) { x = s.x; z = s.z; }
    }
    s.x += (x - s.x) * Math.min(1, dt * 7); s.z += (z - s.z) * Math.min(1, dt * 7);
    let deep = 0;
    while (deep < 3 && wet(g.world, s.x, this.at.y - deep - 1, s.z)) deep++;
    if (said === 'leap') { this.jump = 0; view.splash(s.x, this.top, s.z, { n: 14, high: 3.6 }); g.sound?.splash?.(); }
    if (said === 'run' || said === 'dive') { view.splash(s.x, this.top, s.z, { n: 10, high: 2.4 }); g.sound?.play?.('splash', { gain: 0.45, rate: 1.2 }); }
    const across = this.angle + Math.PI / 2 * side * this.way;
    if (said === 'warn') { view.splash(s.x + Math.sin(across) * 0.5, this.top, s.z + Math.cos(across) * 0.5, { n: 7, high: 1.8, ring: false, way: { x: Math.sin(across), z: Math.cos(across) } }); g.sound?.play?.('click', { gain: 0.4, rate: 0.6 }); }
    let y = this.top - 0.24 + Math.sin(trip.age * 5) * 0.05 - (move === 'dive' || move === 'sulk' ? Math.min(deep, 2) * 0.8 : 0), pitch = move === 'dive' ? -0.5 : 0, roll = 0;
    if (this.jump != null) {
      this.jump += dt / 0.7;
      if (this.jump >= 1) { this.jump = null; view.splash(s.x, this.top, s.z, { n: 16, high: 3 }); g.sound?.splash?.(); }
      else { y = this.top - 0.3 + Math.sin(this.jump * Math.PI) * (1.1 + long * 0.4); pitch = Math.cos(this.jump * Math.PI) * 0.9; roll = this.jump * 3; }
    }
    s.y += (y - s.y) * Math.min(1, dt * (this.jump != null ? 30 : 4));
    // Its nose is to you as you reel, and to where it goes when it runs.
    const toYou = Math.atan2(z - p.z, -(x - p.x)), out = Math.atan2(-Math.cos(across), Math.sin(across));
    const nose = runs || move === 'warn' ? out : move === 'dive' ? toYou + Math.PI : toYou + Math.sin(trip.age * 3) * 0.4;
    s.yaw += Math.atan2(Math.sin(nose - s.yaw), Math.cos(nose - s.yaw)) * Math.min(1, dt * 8);
    view.showFish(dt, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch, roll, long, beat: runs ? 30 : move === 'calm' ? 12 : 18, bend: runs ? 0.5 : 0.35 });
    // The line runs from its mouth.
    this.nose.set(s.x + Math.cos(s.yaw) * long * 0.46, s.y, s.z - Math.sin(s.yaw) * long * 0.46);
    view.hideFloat();
    view.showLine(tip, this.nose, { sag: Math.max(0.02, 0.35 - tension * 0.6), strain: tension });
    const shake = tension > GOOD[1] ? Math.sin(trip.age * 60) * 0.05 : 0;
    this.flex(dt, 0.12 + tension * 0.75 + (runs ? 0.15 : 0) + shake, -side * this.way * (runs ? 1 : 0.3));
    // A little under it, so it is clear of the bar at the foot of the screen.
    this.watch(dt, s.x, this.top - this.dist * 0.16, s.z, 2.6);
    if (this.holding && (this.ticked -= dt) <= 0) { this.ticked = 0.11; g.sound?.play?.('click', { gain: 0.12, rate: 1.5 + tension * 0.6 }); }
    this.bar.update({ tired, tension, move, reeling: this.holding });
    if (trip.over) this.end(trip.over);
  }

  /** Out of the water, up to your hand, and turning there. */
  show(dt) {
    const s = this.shown, g = this.game;
    s.left -= dt;
    this.flex(dt, 0);
    if (s.left <= 0) return void this.away();
    if (!s.fish) return;
    s.t = Math.min(1, s.t + dt / 0.75);
    const cam = g.camera, high = Math.tan((cam.fov * Math.PI) / 360), wide = high * cam.aspect;
    // As far off as it takes to see all of it, in the upper half of the screen.
    const far = Math.max(1.1, s.long * 0.66 / Math.min(wide, 0.95)), k = 1 - (1 - s.t) ** 3;
    this.front.set(0, high * far * 0.3, -far).applyMatrix4(cam.matrixWorld);
    const x = s.from.x + (this.front.x - s.from.x) * k, z = s.from.z + (this.front.z - s.from.z) * k;
    const y = s.from.y + (this.front.y - s.from.y) * k + Math.sin(k * Math.PI) * 1.2;
    const turn = SHOWN - s.left;
    // Side on to your eyes, and swaying enough to show its thickness.
    this.pose.setFromEuler(this.euler.set(0.1, Math.sin(turn * 1.1) * 0.6, 0.1 + Math.sin(turn * 2) * 0.05)).premultiply(cam.quaternion);
    this.view.showFish(dt, { x, y, z, turn: this.pose, long: s.long, beat: 7 + 12 * Math.max(0, 1 - turn / 2), bend: 0.3 });
    if (s.t < 1 && Math.random() < dt * 30) this.view.splash(x, y, z, { n: 1, high: 0.5, ring: false });
  }
}
