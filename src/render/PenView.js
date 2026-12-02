import * as THREE from 'three';
import { MOBS_BY_ID } from '../config/mobs.js';
import { modelKit, stillCopy } from './Models.js';

/**
 * MINI-10: the pen close up. One animal of each kind that lives in the pen
 * (only those), standing in a line or two rows on a patch of grass, each with one task:
 * the hen lays eggs and the sheep and the pig answer one tap; the cow is
 * milked by holding on it for HOLD_SECONDS. A task not done bobs and wears a
 * gold marker; a task done stands still under a green one. The rules (what
 * each task pays, the rest) live in DuiltGame.penRound; this is the picture.
 *
 * The animal is its real model (Models.stillCopy) once loaded, else boxes
 * from its mob spec. Meshes are made at start and taken away at end.
 */
export const HOLD_SECONDS = 1.5;
/** What each kind's task is: a tap, or a hold. `noun` is the animal, `label` the chip text. */
export const PEN_TASKS = {
  chicken: { hold: false, noun: 'hen', label: 'Collect eggs' },
  sheep: { hold: false, noun: 'sheep', label: 'Shear' },
  cow: { hold: true, noun: 'cow', label: 'Milk' },
  pig: { hold: false, noun: 'pig', label: 'Take meat' },
};
/** Wide screens look from 2.4 up and 3.6 back; portrait stands further back, like SOIL_CAMERA.tall. */
export const PEN_CAMERA = { wide: { up: 2.4, back: 3.6, look: 0.3 }, tall: { up: 3.6, back: 5, look: 0.1 } };
/** Animals are drawn larger than life so a thumb can hit them: about 1.3 blocks tall each (a hen 2x, a cow 0.9x). */
const sizeOf = (spec) => Math.max(0.9, Math.min(2.2, 1.3 / (spec.leg + spec.body.h + spec.head)));
const GRASS = 0x79974f, GOLD = 0xf1c84b, GREEN = 0x58b05a;

/**
 * Where kind number `i` of `n` stands (x, z) relative to the pen's middle. One
 * or two kinds stand in a line; three or four in two rows, the back row wider
 * than the front so nobody hides behind another from the camera.
 */
export function penSpot(i, n) {
  if (n === 1) return [0, 0];
  if (n === 2) return [i ? 0.9 : -0.9, 0];
  const back = Math.ceil(n / 2), row = i < back ? 0 : 1, cols = row ? n - back : back, col = row ? i - back : i;
  return [(col - (cols - 1) / 2) * (row ? 1 : 2.8), row ? 1 : -1];
}

export class PenView {
  constructor({ scene, camera }) {
    this.scene = scene;
    this.camera = camera;
    this.group = null;
    this.animals = new Map();
    this.t = 0;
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

  /** 0 to 1: how far the hold on the cow has got (0 when not holding). */
  get progress() {
    return this.animals.get('cow')?.progress ?? 0;
  }

  get holding() {
    return [...this.animals.values()].some((a) => a.holding);
  }

  /** `at` is { x, y, z }: the middle of the pen's floor, y the animals' feet. `kinds` are the kinds standing in the pen. */
  start(at, kinds) {
    this.end();
    this.t = 0;
    this.top = new THREE.Vector3(at.x, at.y, at.z);
    const g = this.group = new THREE.Group();
    g.position.copy(this.top);
    const grass = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.04, 4.4), new THREE.MeshLambertMaterial({ color: GRASS }));
    grass.position.y = 0.02;
    g.add(grass);
    const list = kinds.filter((k) => PEN_TASKS[k] && MOBS_BY_ID.get(k));
    list.forEach((kind, i) => this.addAnimal(kind, penSpot(i, list.length)));
    this.scene.add(g);
  }

  addAnimal(kind, [x, z]) {
    const spec = MOBS_BY_ID.get(kind), SIZE = sizeOf(spec);
    const root = new THREE.Group();
    root.position.set(x, 0.04, z);
    const body = new THREE.Group();
    body.scale.setScalar(SIZE);
    root.add(body);
    // Real model when loaded (it faces -z, the camera is at +z), else boxes.
    const still = modelKit(kind) ? stillCopy(kind) : null;
    if (still) {
      still.rotation.y = Math.PI;
      body.add(still);
    } else {
      this.boxes(body, spec);
    }
    const { w, h, l } = spec.body, top = spec.leg + h + spec.head;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w, 0.5), top, Math.max(l, 0.5)), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = (top / 2) * SIZE;
    hit.scale.setScalar(SIZE);
    hit.userData.kind = kind;
    root.add(hit);
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: GOLD }));
    marker.position.y = (top + 0.3) * SIZE;
    root.add(marker);
    this.group.add(root);
    this.animals.set(kind, { root, body, hit, marker, still, done: false, holding: false, progress: 0, phase: this.animals.size * 1.3 });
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

  /** The animal under a ray, or null. */
  pick(ray) {
    if (!this.active) return null;
    this.group.updateMatrixWorld(true);
    const hits = ray.intersectObjects([...this.animals.values()].map((a) => a.hit), false);
    return hits[0]?.object.userData.kind ?? null;
  }

  /** A tap on `kind`: finishes a tap task. A hold task ignores taps. Returns whether it just finished. */
  tap(kind) {
    const a = this.animals.get(kind);
    if (!a || a.done || PEN_TASKS[kind].hold) return false;
    this.finish(a);
    return true;
  }

  /** Starts (or stops) holding on `kind`. Only a hold task, only until done; letting go starts it over. */
  hold(kind, on = true) {
    const a = this.animals.get(kind);
    if (!a || a.done || !PEN_TASKS[kind].hold) return false;
    a.holding = on;
    if (!on) a.progress = 0;
    return true;
  }

  release() {
    for (const [kind, a] of this.animals) if (a.holding) this.hold(kind, false);
  }

  finish(a) {
    a.done = true;
    a.holding = false;
    a.progress = 1;
    a.marker.material.color.setHex(GREEN);
    a.root.position.y = 0.04;
    a.body.rotation.set(0, 0, 0);
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const c = PEN_CAMERA[this.camera.aspect < 1 ? 'tall' : 'wide'];
    this.camera.position.set(this.top.x, this.top.y + c.up, this.top.z + c.back);
    this.camera.lookAt(this.top.x, this.top.y + c.look, this.top.z);
    for (const a of this.animals.values()) {
      if (a.holding && !a.done) {
        a.progress = Math.min(1, a.progress + dt / HOLD_SECONDS);
        if (a.progress >= 1) this.finish(a);
      }
      if (a.done) continue;
      // Waiting animals bob; the one being held on shakes a little.
      a.root.position.y = 0.04 + Math.abs(Math.sin(this.t * 3 + a.phase)) * 0.05;
      a.body.rotation.z = a.holding ? Math.sin(this.t * 30) * 0.05 : 0;
      a.marker.rotation.y = this.t * 2;
    }
  }

  end() {
    if (this.group) {
      this.scene.remove(this.group);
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
