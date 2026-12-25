import * as THREE from 'three';
import { signals } from '../config/reading.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MOBS_BY_ID } from '../config/mobs.js';
import { stillCopy } from './Models.js';
import { Kit, LOOKS, look, Shadows, roundedBox } from './gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { hash } from './RockView.js';

/**
 * MINI-10, MINI-14: the pen close up (spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md
 * section 3). One animal of each kind that lives in the pen (only those) on a patch
 * of straw and trodden earth in a rail fence (MINI-19), each with its own gesture:
 *  - the hen: tap the nest twice (lift the straw, collect the egg);
 *  - the sheep: swipe across the fleece 3 times;
 *  - the cow: hold on it 1.5 s (letting go starts over);
 *  - the pig: tap the trough, then the pig.
 * Between tasks the animals walk about inside a small patch, legs and all, so a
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
/** An animal steps about this far (half-width) from its spot. */
export const WANDER = 0.35;
/** Blocks between the two columns, and from the middle to a row. Close enough that a phone shows the animals large. */
export const COLUMN = 2.5, ROW = 1.05;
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
/** Animals are drawn larger than life so a thumb can hit them: about 1.6 blocks tall each. */
const sizeOf = (spec) => Math.max(0.9, Math.min(2.6, 1.6 / (spec.leg + spec.body.h + spec.head)));
const GOLD = 0xffcf3f, STRAWS = [0xe0bc5e, 0xc99d43, 0xd4ae52, 0xb98a38], EGG = 0xfff4dc;

/**
 * Where kind number `i` of `n` stands (x, z) relative to the pen's middle. One
 * stands in the middle, two side by side, three or four in two rows, COLUMN
 * apart, so the patches of neighbours do not meet.
 */
export function penSpot(i, n) {
  if (n === 1) return [0, 0];
  if (n === 2) return [i ? COLUMN / 2 : -COLUMN / 2, 0];
  const back = Math.ceil(n / 2), row = i < back ? 0 : 1, cols = row ? n - back : back, col = row ? i - back : i;
  return [(col - (cols - 1) / 2) * COLUMN, row ? ROW : -ROW];
}

/** Joins an animal's still meshes into what moves apart: each leg, the neck with the head, and the rest. Returns those bones by name. */
function joinParts(still) {
  const material = still.userData.material, moving = [];
  still.updateMatrixWorld(true);
  still.traverse((o) => { if (/_(leg_[a-z]+|neck)$/.test(o.name)) moving.push(o); });
  const anchors = [still, ...moving], parts = new Map(anchors.map((a) => [a, []])), old = [];
  still.traverse((o) => {
    if (!o.isMesh) return;
    let a = o;
    while (!parts.has(a)) a = a.parent;
    parts.get(a).push(o.geometry.clone().applyMatrix4(new THREE.Matrix4().copy(a.matrixWorld).invert().multiply(o.matrixWorld)));
    old.push(o);
  });
  const bones = {};
  const swap = (o) => { // an anchor that was itself a mesh gives its shape up and stays as a joint
    if (o.isMesh) { o.geometry = new THREE.BufferGeometry(); o.userData.sharedGeometry = false; o.visible = true; }
  };
  for (const o of old) if (!parts.has(o)) { while (o.children.length) o.parent.attach(o.children[0]); o.removeFromParent(); } else swap(o);
  for (const [a, list] of parts) {
    const geo = list.length ? mergeGeometries(list) : null;
    if (geo) { if (a.isMesh) a.geometry = geo; else a.add(new THREE.Mesh(geo, material)); }
    if (a !== still) bones[a.name.replace(/^[a-z]+_/, '')] = { node: a, rest: a.quaternion.clone() };
  }
  return bones;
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
    this.e = new THREE.Euler();
    this.q = new THREE.Quaternion();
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
    const reachX = Math.max(0.5, ...spots.map(([x]) => Math.abs(x))) + WANDER + 0.5;
    const reachZ = Math.max(0.5, ...spots.map(([, z]) => Math.abs(z))) + WANDER + 0.7;
    this.markers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13).scale(0.8, 1.25, 0.8), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6a5520 }), Math.max(1, list.length));
    this.markers.frustumCulled = false;
    this.markers.count = 0;
    g.add(this.markers);
    this.shade = new Shadows(g, list.length + 2, { opacity: 0.5 });
    list.forEach((kind, i) => this.buildAnimal(kind, spots[i]));
    this.buildYard(reachX + 0.5, reachZ + 0.25);
    this.scene.add(g);
    this.box = new THREE.Box3(
      new THREE.Vector3(at.x - reachX, at.y, at.z - reachZ + 0.2),
      new THREE.Vector3(at.x + reachX, at.y + 1.8, at.z + reachZ),
    );
  }

  /** The yard, one mesh: trodden earth fading into the turf, scattered straw, a rail fence behind and beside, hay bales in the corners. */
  buildYard(x, z) {
    const k = new Kit(), wood = LOOKS.beam(), earth = look(2), turf = look(1), S = 0.5;
    for (let i = -Math.ceil(x / S); i < Math.ceil(x / S); i++) for (let j = -Math.ceil(z / S); j < Math.ceil(z / S); j++) {
      const cx = (i + 0.5) * S, cz = (j + 0.5) * S, edge = Math.max(Math.abs(cx) / x, Math.abs(cz) / z);
      if (hash(i, j, 1) > 1.85 - edge) continue; // the edge of the yard is ragged
      k.box(hash(i, j, 2) < edge ** 5 * 0.7 ? turf : { ...earth, color: hash(i, j, 3) > 0.5 ? 0xa9805f : 0x9c7556 }, [S, 0.03, S], [cx, 0.015 + 0.012 * hash(i, j, 4), cz], { ao: 0 });
    }
    for (let i = 0; i < 90; i++) k.box(STRAWS[i % 4], [0.16 + 0.16 * hash(i, 9), 0.014, 0.024], [(hash(i, 5) - 0.5) * 2 * x * 0.95, 0.045 + 0.01 * hash(i, 7), (hash(i, 6) - 0.5) * 2 * z * 0.95], { rot: [0, hash(i, 8) * 3.2, 0.06], ao: 0 });
    const post = (px, pz) => { k.box(wood, [0.2, 1.05, 0.2], [px, 0.52, pz], { ao: 0.35 }); k.box(wood, [0.25, 0.07, 0.25], [px, 1.07, pz], { ao: 0.1 }); };
    const nx = Math.max(2, Math.round((2 * x) / 1.5)), nz = Math.max(2, Math.round((2 * z) / 1.5));
    for (let i = 0; i <= nx; i++) post(-x + (2 * x * i) / nx, -z);
    for (const s of [-1, 1]) for (let i = 1; i < nz; i++) post(s * x, -z + (2 * z * i) / nz);
    for (const y of [0.38, 0.78]) {
      k.box(wood, [2 * x, 0.13, 0.09], [0, y, -z + 0.02], { ao: 0.25, turn: true });
      for (const s of [-1, 1]) k.box(wood, [0.09, 0.13, 2 * z * (1 - 1 / nz)], [s * x, y, -z / nz], { ao: 0.25, turn: true });
    }
    // Hay: bales bound with two cords.
    const bale = (bx, by, bz, r) => {
      const c = Math.cos(r), sn = Math.sin(r);
      k.box({ ...look(7), color: 0xe3bf5c }, [0.82, 0.46, 0.5], [bx, by + 0.23, bz], { rot: [0, r, 0], ao: 0.35, rep: 1.6 });
      for (const o of [-0.22, 0.22]) k.box(0x8a5a2c, [0.04, 0.475, 0.515], [bx + o * c, by + 0.23, bz - o * sn], { rot: [0, r, 0], ao: 0 });
      for (let i = 0; i < 9; i++) k.box(STRAWS[i % 4], [0.2, 0.02, 0.02], [bx + (hash(i, 3, bx * 9) - 0.5) * 0.9, by + 0.46 + 0.02 * hash(i, 1), bz + (hash(i, 4) - 0.5) * 0.5], { rot: [0, hash(i, 5) * 3, 0.2], ao: 0 });
    };
    bale(-x + 0.55, 0, -z + 0.42, 0.1);
    bale(x - 0.55, 0, -z + 0.42, -0.12);
    bale(x - 0.6, 0.46, -z + 0.42, 0.25);
    this.group.add(k.mesh());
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
    let bones = {};
    if (still) {
      still.position.set(0, 0, 0);
      bones = joinParts(still);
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
    const a = { kind, root, body, hit, marker, still, bones, stride: 0, girth: Math.max(w, 0.5) * SIZE, length: Math.max(l, 0.5) * SIZE, home: [x, z], goal: [x, z], wait: this.rand() * 1.2, yaw: 0, busy: 0,
      step: 0, done: false, holding: false, progress: 0, pumped: 0, held: 0, phase: this.animals.size * 1.3, pulse: 0 };
    this.animals.set(kind, a);
    if (kind === 'chicken') this.buildNest(a);
    if (kind === 'pig') this.buildTrough(a);
  }

  /** A piece of the yard with a mesh of its own, that a tap can find or that moves. */
  piece(kit, x, y, z) {
    const m = new THREE.Mesh(kit.geometry(), gameMaterial());
    m.position.set(x, y, z);
    this.group.add(m);
    return m;
  }

  /** The unseen box a finger hits for a small piece: larger than the piece, so a tap between two straws counts. */
  reach(piece, kind, part, w, h, d) {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = h / 2;
    hit.userData.kind = kind;
    hit.userData.part = part;
    piece.add(hit);
    return hit;
  }

  /** The hen's nest: a woven ring of straw, a loose heap over it that lifts off, and the egg under that. Beside her spot, toward the middle. */
  buildNest(a) {
    const [hx, hz] = a.home, x = hx + (hx > 0 ? -0.75 : 0.75), z = hz + 0.6;
    const straw = (k, n, r, y, len, salt, lean = 0.12) => {
      for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2 + hash(i, salt) * 0.3; k.box(STRAWS[(i + salt) % 4], [len, 0.05, 0.05], [Math.cos(t) * r, y + 0.03 * hash(i, salt, 1), Math.sin(t) * r * 0.86], { rot: [0, -t + Math.PI / 2 + (hash(i, salt, 2) - 0.5) * 0.6, (hash(i, salt, 3) - 0.5) * lean * 4], ao: 0.3 }); }
    };
    const ring = new Kit(), heap = new Kit(), eggs = new Kit();
    ring.shape(new THREE.CylinderGeometry(0.3, 0.26, 0.05, 14), 0x8f6a2a, [0, 0.025, 0]);
    straw(ring, 16, 0.31, 0.05, 0.26, 1); straw(ring, 16, 0.33, 0.11, 0.26, 2); straw(ring, 15, 0.32, 0.17, 0.24, 3);
    straw(heap, 12, 0.18, 0, 0.3, 4, 0.2); straw(heap, 9, 0.09, 0.06, 0.28, 5, 0.25); straw(heap, 5, 0.03, 0.12, 0.24, 6, 0.3);
    eggs.shape(new THREE.SphereGeometry(0.1, 12, 9).scale(0.86, 1.15, 0.86), EGG, [0, 0.1, 0]);
    const base = this.piece(ring, x, 0.03, z), lid = this.piece(heap, x, 0.19, z), egg = this.piece(eggs, x, 0.1, z);
    egg.visible = false;
    a.nest = { hit: this.reach(base, 'chicken', 'nest', 0.9, 0.5, 0.8), base, lid, egg, x, z, lift: 0, eggT: 0 };
    this.shade.set(this.shade.mesh.count - 2, x, 0.05, z, 1.1, 1);
  }

  /** The pig's trough, empty until it is filled, and the spot the pig eats at. */
  buildTrough(a) {
    const [hx, hz] = a.home, x = hx + (hx > 0 ? -0.85 : 0.85), z = hz + 0.62, wood = LOOKS.barrel(), k = new Kit(), mash = new Kit();
    k.box(LOOKS.deepPlank(), [0.84, 0.05, 0.3], [0, 0.1, 0]);
    for (const s of [-1, 1]) {
      k.box(wood, [0.94, 0.26, 0.06], [0, 0.2, s * 0.19], { rot: [s * 0.22, 0, 0], ao: 0.35 });
      k.box(wood, [0.07, 0.3, 0.46], [s * 0.44, 0.19, 0], { ao: 0.35 });
      k.box(LOOKS.iron, [0.09, 0.05, 0.48], [s * 0.44, 0.31, 0], { ao: 0 });
      k.box(LOOKS.beam(), [0.1, 0.1, 0.56], [s * 0.3, 0.05, 0]);
    }
    for (let i = 0; i < 26; i++) { const c = [0xc9a24a, 0x9aa63e, 0xd8803a, 0xb98a4a][i % 4], s = 0.07 + 0.05 * hash(i, 1); mash.box(c, [s * 1.3, s, s], [(hash(i, 2) - 0.5) * 0.74, 0.02 + 0.05 * hash(i, 3), (hash(i, 4) - 0.5) * 0.26], { rot: [hash(i, 5), hash(i, 6) * 3, 0], ao: 0.2 }); }
    const base = this.piece(k, x, 0.02, z), feed = this.piece(mash, x, 0.24, z);
    feed.visible = false;
    a.trough = { hit: this.reach(base, 'pig', 'trough', 1.1, 0.55, 0.7), base, feed, x, z, fed: false };
    this.shade.set(this.shade.mesh.count - 1, x, 0.05, z, 1.5, 0.95);
  }

  /** Legs, head and tail for this moment: legs stride while it walks, the head dips to graze or eat, and nods while it is tended. */
  pose(a, moving, dt) {
    a.stride += ((moving ? 1 : 0) - a.stride) * Math.min(1, dt * 10);
    const t = this.t * 9 + a.phase, swing = 0.5 * a.stride * Math.sin(t);
    for (const [name, b] of Object.entries(a.bones)) {
      let x = 0;
      if (name === 'neck') x = a.trough?.fed && !a.done && !moving ? -0.45 + 0.12 * Math.sin(this.t * 12) : a.busy > 0 ? 0.08 * Math.sin(this.t * 14) : -0.12 - 0.12 * Math.sin(this.t * 0.9 + a.phase * 2);
      else x = /leg_(fl|br|l)$/.test(name) ? swing : -swing; // legs on a diagonal swing together
      b.node.quaternion.copy(b.rest).multiply(this.q.setFromEuler(this.e.set(x, 0, 0)));
    }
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
    for (const a of this.animals.values()) out.push(a.hit, ...(a.nest ? [a.nest.hit] : []), ...(a.trough ? [a.trough.hit] : []));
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
    a.goal = [a.trough.x, a.trough.z - 0.72];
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
    this.markers.setColorAt(a.marker.index, new THREE.Color(signals().ready));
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
      p.y = 0.04 + (moving ? Math.abs(Math.sin(this.t * 9 + a.phase)) * 0.025 : 0);
      this.pose(a, moving, dt);
      this.shade.set(a.marker.index, p.x, 0.052, p.z, a.girth * 2.1, a.length * 1.75);
      a.body.rotation.z = a.holding && !a.done ? Math.sin(this.t * 30) * 0.05 : 0;
      a.body.scale.y = a.body.scale.x * (1 - (a.pulse > 0 ? 0.12 * Math.sin((a.pulse / 0.25) * Math.PI) : 0));
      // The marker floats over the thing to tap: the hen's nest and the empty trough before their animals.
      const goal = a.done ? null : a.nest ?? (a.trough && !a.trough.fed ? a.trough : null);
      this.mark.compose(new THREE.Vector3(goal?.x ?? p.x, (goal ? 0.72 : p.y + a.marker.y) + 0.05 * Math.sin(this.t * 3 + a.phase), goal?.z ?? p.z), this.markQ.setFromAxisAngle(this.up, this.t * 2), this.one);
      this.markers.setMatrixAt(a.marker.index, this.mark);
      if (a.nest) this.updateNest(a, dt);
    }
    this.markers.instanceMatrix.needsUpdate = true;
  }

  updateNest(a, dt) {
    const n = a.nest, goal = a.step === 1 ? 1 : 0;
    n.lift += Math.sign(goal - n.lift) * Math.min(Math.abs(goal - n.lift), dt * 5);
    // The loose straw is lifted off to one side.
    n.lid.position.set(n.x - 0.42 * n.lift, 0.19 + 0.45 * Math.sin(n.lift * Math.PI) - 0.12 * n.lift, n.z + 0.12 * n.lift);
    n.lid.rotation.z = 0.5 * n.lift;
    if (n.eggT > 0) {
      // Collected: the egg rises and shrinks away.
      n.eggT = Math.max(0, n.eggT - dt);
      const k = 1 - n.eggT / 0.4;
      n.egg.visible = n.eggT > 0;
      n.egg.position.y = 0.1 + k * 0.7;
      n.egg.scale.setScalar(Math.max(0.01, 1 - k));
    } else {
      n.egg.visible = a.step === 1;
      n.egg.position.y = 0.1;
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
