import * as THREE from 'three';
import { CROPS_BY_KIND } from '../config/crops.js';

/**
 * MINI-2: the farm close up (docs/design/minigames-3d.md). One block of turned
 * soil with furrows on top. A tap drops the crop's seed in (0.3 s), the plant
 * grows through 4 stages, one a second (sprout at 0 s, stages 1, 2 and ripe at
 * 1, 2 and 3 s after the seed lands), the ripe plant bobs and glows, and a pick
 * pulls it up (0.5 s). Five meshes in all, made at start and taken away at end;
 * nothing is made per frame. Rules (what it gives, the rest) live elsewhere.
 */
export const DROP_SECONDS = 0.3;
export const STAGE_GROW_SECONDS = 1;
export const GROW_SECONDS = 3;
export const PULL_SECONDS = 0.5;
export const RIPE_STAGE = 3;
/** Wide screens look from 1.2 up and 1.6 back; portrait screens stand further back and look lower, like KILN_CAMERA.tall. */
export const SOIL_CAMERA = { wide: { up: 1.2, back: 1.6, look: 0 }, tall: { up: 1.6, back: 2.5, look: -0.35 } };

const SOIL = 0x5b3a22, FURROW = 0x3f2716, SEED = 0xd9c48a;
/** Per stage: leaf height and width. */
const LEAF = [[0.12, 0.1], [0.22, 0.2], [0.34, 0.3], [0.42, 0.36]];
/** Per stage: crop size (0 = not there yet). */
const FRUIT = [0, 0, 0.12, 0.2];

export class SoilView {
  constructor({ scene, camera }) {
    this.scene = scene;
    this.camera = camera;
    this.group = null;
    this.kind = null;
    this.phase = 'idle';
    this.grown = 0;
  }

  get active() {
    return this.group != null;
  }

  /** 0 to 3 once planted (sprout, 1, 2, ripe); -1 before the seed lands. */
  get stage() {
    if (this.phase === 'idle' || this.phase === 'dropping') return -1;
    return Math.min(RIPE_STAGE, Math.floor(this.grown / STAGE_GROW_SECONDS + 1e-6));
  }

  /** Growth 0 to 1: 0 until the seed lands, then the stage clock over GROW_SECONDS, 1 when ripe or picked. */
  get progress() {
    if (this.phase === 'idle' || this.phase === 'dropping') return 0;
    return Math.min(1, this.grown / GROW_SECONDS);
  }

  /** Ripe and still in the soil. */
  get ripe() {
    return this.phase === 'ready';
  }

  /** True once the plant is out of the soil: the round is over. */
  get done() {
    return this.phase === 'done';
  }

  /** `at` is the soil cell {x, y, z}; its top face is the soil surface. `kind` is a crop kind from crops.js. */
  start(at, kind) {
    this.end();
    const crop = CROPS_BY_KIND.get(kind);
    if (!crop) throw new Error(`SoilView: unknown crop ${kind}`);
    this.kind = kind;
    this.phase = 'idle';
    this.grown = 0;
    this.t = 0;
    this.top = new THREE.Vector3(at.x + 0.5, at.y + 1, at.z + 0.5);
    const g = this.group = new THREE.Group();
    g.position.set(this.top.x, at.y, this.top.z);
    const mesh = (w, h, d, color, x, y, z, extra = {}) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color, ...extra }));
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    // A hair larger than the world block it stands on, so the two do not z-fight.
    mesh(1.004, 1.004, 1.004, SOIL, 0, 0.5, 0);
    // The furrows: one dark strip down the middle of the top face.
    mesh(0.8, 0.02, 0.18, FURROW, 0, 1.012, 0);
    this.seed = mesh(0.08, 0.05, 0.05, SEED, 0, 1.6, 0);
    this.seed.visible = false;
    this.leaf = mesh(1, 1, 1, crop.leaf, 0, 1, 0);
    this.fruit = mesh(1, 1, 1, crop.crop, 0, 1, 0, { emissive: crop.crop, emissiveIntensity: 0 });
    this.leaf.visible = this.fruit.visible = false;
    this.scene.add(g);
  }

  /** Drops the seed in. Only before planting; returns whether it did. */
  plant() {
    if (!this.active || this.phase !== 'idle') return false;
    this.phase = 'dropping';
    this.t = 0;
    this.seed.visible = true;
    return true;
  }

  /** Pulls the ripe plant up. Only when ripe; taps while it grows do nothing. */
  pick() {
    if (!this.active || this.phase !== 'ready') return false;
    this.phase = 'pulling';
    this.t = 0;
    return true;
  }

  /** Poses the plant for `stage` (0 to 3) with `lift` (extra height), `scale` (1 whole, 0 gone) and fruit `glow`. */
  place(stage, lift = 0, scale = 1, glow = 0) {
    const [lh, lw] = LEAF[stage], f = FRUIT[stage];
    this.leaf.scale.set(lw * scale, lh * scale, lw * scale);
    this.leaf.position.y = 1 + lift + (lh * scale) / 2;
    this.fruit.visible = f > 0 && scale > 0;
    this.fruit.scale.set(f * scale, f * scale, f * scale);
    this.fruit.position.y = 1 + lift + lh * scale + (f * scale) / 2;
    this.fruit.material.emissiveIntensity = glow;
  }

  update(dt) {
    if (!this.active) return;
    const c = SOIL_CAMERA[this.camera.aspect < 1 ? 'tall' : 'wide'];
    this.camera.position.set(this.top.x, this.top.y + c.up, this.top.z + c.back);
    this.camera.lookAt(this.top.x, this.top.y + c.look, this.top.z);
    if (this.phase === 'dropping') {
      this.t += dt;
      const k = Math.min(1, this.t / DROP_SECONDS);
      this.seed.position.y = 1.6 - 0.6 * k * k;
      if (k >= 1) {
        this.seed.visible = false;
        this.leaf.visible = true;
        this.phase = 'growing';
        this.grown = 0;
        this.place(0);
      }
    } else if (this.phase === 'growing' || this.phase === 'ready') {
      this.grown = Math.min(GROW_SECONDS, this.grown + dt);
      if (this.grown >= GROW_SECONDS) this.phase = 'ready';
      this.t += dt;
      // Ripe: the plant bobs and the fruit pulses.
      const ripe = this.phase === 'ready';
      this.place(this.stage, ripe ? 0.02 * Math.sin(this.t * 6) : 0, 1, ripe ? 0.5 + 0.3 * Math.sin(this.t * 5) : 0);
    } else if (this.phase === 'pulling') {
      this.t += dt;
      const k = Math.min(1, this.t / PULL_SECONDS);
      this.place(RIPE_STAGE, 0.6 * k, 1 - k, 0.8);
      if (k >= 1) {
        this.leaf.visible = this.fruit.visible = false;
        this.phase = 'done';
      }
    }
  }

  end() {
    if (this.group) {
      this.scene.remove(this.group);
      this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    }
    this.group = null;
    this.kind = null;
    this.phase = 'idle';
    this.grown = 0;
  }
}
