import * as THREE from 'three';
import { MOBS_BY_ID } from '../config/mobs.js';
import { stillCopy } from './Models.js';

/**
 * MINI-10, MINI-14: the pen close up (spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md
 * section 3). One animal of each kind that lives in the pen (only those) on a patch
 * of grass, each with its own gesture:
 *  - the hen: tap the nest twice (lift the straw, collect the egg);
 *  - the sheep: swipe across the fleece 3 times;
 *  - the cow: hold on it 1.5 s (letting go starts over);
 *  - the pig: tap the trough, then the pig.
 * Between tasks the animals step about inside a patch about 2 blocks wide, so a
 * tap has to find them; their hit area is 1.4 times the model. A task not done
 * wears a gold marker, a task done stands still under a green one. The rules
 * (what each task pays, the rest) live in DuiltGame.penRound and games/penGame.js;
 * the camera, light and fog are the shell's.
 *
 * The animal is its real model (Models.stillCopy) once loaded, else boxes from
 * its mob spec.
 */
export const HOLD_SECONDS = 1.5;
/** Strokes across the sheep that shear it. */
export const SWIPES = 3;
/** An animal steps about this far (half-width) from its spot: a patch about 2 blocks wide with the model. */
export const WANDER = 0.7;
/** Animals walk this fast, blocks a second. */
export const SPEED = 0.45;
/** The hit mesh is this many times the model. */
export const HIT_SCALE = 1.4;
/** What each kind's task is. `how` names the gesture; `steps` the taps or strokes it takes (a hold is 1). */
export const PEN_TASKS = {
  chicken: { hold: false, how: 'nest', steps: 2, noun: 'hen', label: 'Collect eggs' },
  sheep: { hold: false, how: 'swipe', steps: SWIPES, noun: 'sheep', label: 'Shear' },
  cow: { hold: true, how: 'hold', steps: 1, noun: 'cow', label: 'Milk' },
  pig: { hold: false, how: 'trough', steps: 2, noun: 'pig', label: 'Feed' },
};
/** Animals are drawn larger than life so a thumb can hit them: about 1.3 blocks tall each (a hen 2x, a cow 0.9x). */
const sizeOf = (spec) => Math.max(0.9, Math.min(2.2, 1.3 / (spec.leg + spec.body.h + spec.head)));
const GRASS = 0x79974f, GOLD = 0xf1c84b, GREEN = 0x58b05a, STRAW = 0xc9a24a, STRAW_DARK = 0xa8823a, EGG = 0xf5ecd0, WOOD = 0x6b4a2b, FEED = 0x8a9a3a;

/**
 * Where kind number `i` of `n` stands (x, z) relative to the pen's middle. One
 * stands in the middle, two side by side, three or four in two rows 2.4 apart
 * with 3 blocks between the columns, so the patches of neighbours do not meet.
 */
export function penSpot(i, n) {
  if (n === 1) return [0, 0];
  if (n === 2) return [i ? 1.5 : -1.5, 0];
  const back = Math.ceil(n / 2), row = i < back ? 0 : 1, cols = row ? n - back : back, col = row ? i - back : i;
  return [(col - (cols - 1) / 2) * 3, row ? 1.2 : -1.2];
}

/** Shortest turn from yaw `a` to `b`. */
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class PenView {
  constructor({ scene, rand = Math.random }) {
    this.scene = scene; // the stage group; the shell frames, lights and fogs it
    this.rand = rand;
    this.group = null;
    this.animals = new Map();
    this.t = 0;
    this.mark = new THREE.Matrix4();
    this.markQ = new THREE.Quaternion();
    this.up = new THREE.Vector3(0, 1, 0);
    this.one = new THREE.Vector3(1, 1, 1);
  }

  get active() {
    return this.group != null;
  }

  /** The kinds in the round, in the order they stand. */
  get kinds() {
    return [...this.animals.keys()];
  }

  /** The kinds whose task is finished. */
  get doneKinds() {
    return this.kinds.filter((k) => this.animals.get(k).done);
  }

  /** Every task is done: the round is over. */
  get done() {
    return this.active && this.animals.size > 0 && this.doneKinds.length === this.animals.size;
  }

  /** 0 to 1: how far the hold on the cow has got (0 when not holding). */
  get progress() {
    return this.animals.get('cow')?.progress ?? 0;
  }

  get holding() {
    return [...this.animals.values()].some((a) => a.holding);
  }

  /** 0 to 1 over the whole round: each kind's share is its steps done over its steps (the cow's is its milk). */
  get fraction() {
    if (!this.animals.size) return 0;
    let sum = 0;
    for (const [kind, a] of this.animals) sum += a.done ? 1 : kind === 'cow' ? a.progress : a.step / PEN_TASKS[kind].steps;
    return sum / this.animals.size;
  }

  /**
   * `at` is { x, y, z }: the middle of the pen's floor, y the animals' feet.
   * `kinds` are the kinds standing in the pen. Sets `box`, the picture's bounds in world units.
   */
  start(at, kinds) {
    this.end();
    this.t = 0;
    this.top = new THREE.Vector3(at.x, at.y, at.z);
    const g = this.group = new THREE.Group();
    g.position.copy(this.top);
    const list = kinds.filter((k) => PEN_TASKS[k] && MOBS_BY_ID.get(k));
    const spots = list.map((_, i) => penSpot(i, list.length));
    const reachX = Math.max(0.5, ...spots.map(([x]) => Math.abs(x))) + WANDER + 1.1;
    const reachZ = Math.max(0.5, ...spots.map(([, z]) => Math.abs(z))) + WANDER + 0.9;
    this.markers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, list.length));
    this.markers.frustumCulled = false;
    this.markers.count = 0;
    g.add(this.markers);
    list.forEach((kind, i) => this.buildAnimal(kind, spots[i]));
    this.scene.add(g);
    this.box = new THREE.Box3(
      new THREE.Vector3(at.x - reachX + 0.3, at.y, at.z - reachZ + 0.4),
      new THREE.Vector3(at.x + reachX - 0.3, at.y + 1.9, at.z + reachZ - 0.2),
    );
  }

  buildAnimal(kind, [x, z]) {
    const spec = MOBS_BY_ID.get(kind), SIZE = sizeOf(spec);
    const root = new THREE.Group();
    root.position.set(x, 0.04, z);
    const body = new THREE.Group();
    body.scale.setScalar(SIZE);
    root.add(body);
    // Real model when loaded (it faces -z, the camera is at +z), else boxes.
    const still = stillCopy(kind);
    if (still) {
      still.rotation.y = Math.PI;
      body.add(still);
    } else {
      this.boxes(body, spec);
    }
    const { w, h, l } = spec.body, top = spec.leg + h + spec.head;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w, 0.5), top, Math.max(l, 0.5)), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = (top / 2) * SIZE;
    hit.scale.setScalar(SIZE * HIT_SCALE);
    hit.userData.kind = kind;
    hit.userData.part = 'animal';
    root.add(hit);
    const marker = { y: (top + 0.3) * SIZE, index: this.animals.size };
    this.markers.count = this.animals.size + 1;
    this.markers.setColorAt(marker.index, new THREE.Color(GOLD));
    this.group.add(root);
    const a = { kind, root, body, hit, marker, still, home: [x, z], goal: [x, z], wait: this.rand() * 1.2, yaw: 0, busy: 0,
      step: 0, done: false, holding: false, progress: 0, pumped: 0, held: 0, phase: this.animals.size * 1.3, pulse: 0 };
    this.animals.set(kind, a);
    if (kind === 'chicken') this.buildNest(a);
    if (kind === 'pig') this.buildTrough(a);
  }

  /** The hen's nest: straw, a lid of straw that lifts, and the egg under it. Beside her spot, toward the middle. */
  buildNest(a) {
    const [hx, hz] = a.home, x = hx + (hx > 0 ? -0.8 : 0.8), z = hz + 0.55;
    const mesh = (w, h, d, color, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color, emissive: 0x000000 }));
      m.position.set(px, py, pz);
      this.group.add(m);
      return m;
    };
    const base = mesh(0.62, 0.14, 0.5, STRAW, x, 0.11, z);
    const lid = base;
    const egg = mesh(0.15, 0.2, 0.15, EGG, x, 0.24, z);
    egg.visible = false;
    for (const m of [base]) { m.userData.kind = 'chicken'; m.userData.part = 'nest'; }
    a.nest = { base, lid, egg, x, z, lift: 0, eggT: 0 };
  }

  /** The pig's trough, empty until it is filled, and the spot the pig eats at. */
  buildTrough(a) {
    const [hx, hz] = a.home, x = hx + (hx > 0 ? -1 : 1), z = hz + 0.6;
    const mesh = (w, h, d, color, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color, emissive: 0x000000 }));
      m.position.set(px, py, pz);
      this.group.add(m);
      return m;
    };
    const base = mesh(0.95, 0.28, 0.42, WOOD, x, 0.18, z);
    const feed = mesh(0.8, 0.06, 0.28, FEED, x, 0.34, z);
    feed.visible = false;
    base.userData.kind = 'pig';
    base.userData.part = 'trough';
    a.trough = { base, feed, x, z, fed: false };
  }

  /** The animal as boxes: body, head at the front (+z), legs, in the spec's colours. */
  boxes(into, spec) {
    const { w, h, l } = spec.body, leg = spec.leg, legs = spec.legs ?? 4;
    const box = (bw, bh, bd, color, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), new THREE.MeshLambertMaterial({ color }));
      m.position.set(x, y, z);
      into.add(m);
    };
    box(w, h, l, spec.colour, 0, leg + h / 2, 0);
    box(spec.head, spec.head, spec.head, spec.headColour, 0, leg + h * 0.85, l / 2 + spec.head * 0.3);
    const lw = Math.max(0.06, w * 0.2);
    for (let i = 0; i < legs; i++) {
      const sx = legs === 2 ? (i ? 1 : -1) * w * 0.25 : (i % 2 ? 1 : -1) * (w / 2 - lw / 2);
      const sz = legs === 2 ? 0 : (i < 2 ? 1 : -1) * (l / 2 - lw);
      box(lw, leg, lw, spec.legColour, sx, leg / 2, sz);
    }
  }

  /** What a ray can reach, nearest first is the caller's job: every animal's hit mesh, the nest and the trough. */
  get meshes() {
    const out = [];
    for (const a of this.animals.values()) out.push(a.hit, ...(a.nest ? [a.nest.base] : []), ...(a.trough ? [a.trough.base] : []));
    return out;
  }

  /** The hen's nest taps: the first lifts the straw and shows the egg, the second collects it. Returns 'lift', 'collect' or false. */
  tapNest() {
    const a = this.animals.get('chicken');
    if (!a || a.done) return false;
    a.busy = 0.5;
    if (a.step === 0) { a.step = 1; a.pulse = 0.25; return 'lift'; }
    a.step = 2;
    a.nest.eggT = 0.4;
    this.finish(a);
    return 'collect';
  }

  /** One stroke across the fleece. Returns 'swipe', 'done' (the third) or false. */
  swipe() {
    const a = this.animals.get('sheep');
    if (!a || a.done) return false;
    a.step++;
    a.busy = 0.6;
    a.pulse = 0.2;
    if (a.step >= SWIPES) { this.finish(a); return 'done'; }
    return 'swipe';
  }

  /** The trough is tapped: it fills and the pig walks to it. Only once. */
  feed() {
    const a = this.animals.get('pig');
    if (!a || a.done || a.trough.fed) return false;
    a.trough.fed = true;
    a.trough.feed.visible = true;
    a.step = 1;
    a.goal = [a.trough.x, a.trough.z - 0.55];
    return true;
  }

  /** The pig is tapped once the trough is full. */
  tapPig() {
    const a = this.animals.get('pig');
    if (!a || a.done || !a.trough.fed) return false;
    a.step = 2;
    a.pulse = 0.25;
    this.finish(a);
    return true;
  }

  /**
   * A hold on the cow, `seconds` on it so far (set, not added: let go and it starts over).
   * Returns true the moment it finishes.
   */
  milk(seconds) {
    const a = this.animals.get('cow');
    if (!a || a.done) return false;
    a.holding = true;
    a.busy = 0.3;
    a.held = Math.max(0, seconds);
    return this.sync(a);
  }

  /** The action button: half a second of milk each press, kept when the hand is lifted. */
  pump(seconds = 0.5) {
    const a = this.animals.get('cow');
    if (!a || a.done) return false;
    a.pumped += seconds;
    a.busy = 0.3;
    return this.sync(a);
  }

  sync(a) {
    a.progress = Math.min(1, Math.max(a.held, a.pumped) / HOLD_SECONDS);
    if (a.progress < 1) return false;
    this.finish(a);
    return true;
  }

  /** The hand is lifted: a half-done milking from a hold starts over (presses of the button stay). */
  release() {
    const a = this.animals.get('cow');
    if (!a || a.done) return;
    a.holding = false;
    a.held = 0;
    a.progress = Math.min(1, a.pumped / HOLD_SECONDS);
  }

  finish(a) {
    a.done = true;
    a.holding = false;
    a.progress = 1;
    a.step = PEN_TASKS[a.kind].steps;
    this.markers.setColorAt(a.marker.index, new THREE.Color(GREEN));
    this.markers.instanceColor.needsUpdate = true;
    a.body.rotation.set(0, 0, 0);
    a.goal = [a.root.position.x, a.root.position.z];
  }

  /** Where goods pop out for `kind`, in world units: over the hen's nest, else over the animal at `lift`. */
  spot(kind, lift = 0.9) {
    const a = this.animals.get(kind);
    const base = a.nest ? { x: a.nest.x, z: a.nest.z, y: 0.5 } : { x: a.root.position.x, z: a.root.position.z, y: lift };
    return new THREE.Vector3(this.group.position.x + base.x, this.group.position.y + base.y, this.group.position.z + base.z);
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    for (const a of this.animals.values()) {
      a.busy = Math.max(0, a.busy - dt);
      a.pulse = Math.max(0, a.pulse - dt);
      if (a.kind === 'cow' && a.holding && !a.done) {
        a.progress = Math.min(1, Math.max(a.held, a.pumped) / HOLD_SECONDS);
      }
      const p = a.root.position;
      let moving = false;
      if (!a.done && a.busy <= 0) {
        // Step toward the goal; at the goal wait, then pick a new spot in the patch (the fed pig stays at its trough).
        const dx = a.goal[0] - p.x, dz = a.goal[1] - p.z, d = Math.hypot(dx, dz);
        if (d > 0.04) {
          const s = Math.min(d, SPEED * dt);
          p.x += (dx / d) * s;
          p.z += (dz / d) * s;
          a.yaw += turn(a.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
          moving = true;
        } else if (a.trough?.fed) a.yaw += turn(a.yaw, 0) * Math.min(1, dt * 8);
        else if ((a.wait -= dt) <= 0) {
          a.goal = [a.home[0] + (this.rand() * 2 - 1) * WANDER, a.home[1] + (this.rand() * 2 - 1) * WANDER];
          a.wait = 0.4 + this.rand() * 1.2;
        }
      } else a.yaw += turn(a.yaw, 0) * Math.min(1, dt * 8);
      a.root.rotation.y = a.yaw;
      // Waiting animals hop a little when they walk; a held cow shakes; a gesture squashes the animal for a moment.
      p.y = 0.04 + (moving ? Math.abs(Math.sin(this.t * 7 + a.phase)) * 0.05 : 0);
      a.body.rotation.z = a.holding && !a.done ? Math.sin(this.t * 30) * 0.05 : 0;
      a.body.scale.y = a.body.scale.x * (1 - (a.pulse > 0 ? 0.12 * Math.sin((a.pulse / 0.25) * Math.PI) : 0));
      this.mark.compose(new THREE.Vector3(p.x, p.y + a.marker.y, p.z), this.markQ.setFromAxisAngle(this.up, this.t * 2), this.one);
      this.markers.setMatrixAt(a.marker.index, this.mark);
      if (a.nest) this.updateNest(a, dt);
    }
    this.markers.instanceMatrix.needsUpdate = true;
  }

  updateNest(a, dt) {
    const n = a.nest, goal = a.step === 1 ? 1 : 0;
    n.lift += Math.sign(goal - n.lift) * Math.min(Math.abs(goal - n.lift), dt * 5);
    n.base.scale.y = 1 + n.lift * 1.2; // the straw is lifted
    if (n.eggT > 0) {
      // Collected: the egg rises and shrinks away.
      n.eggT = Math.max(0, n.eggT - dt);
      const k = 1 - n.eggT / 0.4;
      n.egg.visible = n.eggT > 0;
      n.egg.position.y = 0.24 + k * 0.5;
      n.egg.scale.setScalar(Math.max(0.01, 1 - k));
    } else {
      n.egg.visible = a.step === 1;
      n.egg.position.y = 0.24;
      n.egg.scale.setScalar(1);
    }
  }

  end() {
    if (this.group) {
      this.group.removeFromParent();
      this.group.traverse((o) => {
        if (!o.isMesh) return;
        if (!o.userData.sharedGeometry) o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
    }
    this.group = null;
    this.animals.clear();
  }
}
