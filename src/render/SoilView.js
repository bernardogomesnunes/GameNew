import * as THREE from 'three';
import { CROPS_BY_KIND } from '../config/crops.js';

/**
 * MINI-2, MINI-14: the farm close-up picture and its clocks (docs/design/minigames-3d.md,
 * spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 3).
 * A raised bed of 5 plots in a row, each with a hole on top. A seed dropped in a
 * hole lands in 0.3 s and the plant grows through 4 stages (sprout, 1, 2, ripe).
 * An unwatered plant ripens in 3 s, a watered one in 2 s, and a weed in the
 * row adds 1 s to every plant until it is pulled. A ripe plant bobs and glows,
 * and a pick pulls it up in 0.5 s. The camera, light and fog are the shell's.
 * Rules (what it gives, the rest) live in games/soilGame.js and DuiltGame.farmRound.
 *
 * At most 35 meshes: 5 plots of 5, a weed, a can, and up to 6 seed packets.
 */
export const PLOTS = 5;
export const DROP_SECONDS = 0.3;
export const GROW_SECONDS = 3;
export const WATERED_SECONDS = 2;
export const WEED_SECONDS = 1;
export const PULL_SECONDS = 0.5;
export const CAN_SECONDS = 0.45;
export const RIPE_STAGE = 3;
/** Plots stand 1 block apart, 0.92 wide, 0.3 high. */
export const SPACING = 1;
export const BED_HEIGHT = 0.3;
/** Packets stand this far in front of the row, and the plants rise this high. */
export const PACKET_Z = 1.35;

const SOIL = 0x7a4d2c, WET = 0x4d321c, HOLE = 0x2a170b, SEED = 0xd9c48a, WEED = 0x4f7a2c, CAN = 0x7d8da0;
/** Per stage: leaf height and width. */
const LEAF = [[0.12, 0.1], [0.22, 0.2], [0.34, 0.3], [0.42, 0.36]];
/** Per stage: crop size (0 = not there yet). */
const FRUIT = [0, 0, 0.12, 0.2];

/** Plot x offsets from the middle of the row. */
export const plotX = (i) => (i - (PLOTS - 1) / 2) * SPACING;

export class SoilView {
  constructor({ scene }) {
    this.scene = scene; // the stage group; the shell frames and lights it
    this.group = null;
    this.kind = null;
    this.crop = null;
    this.plots = [];
    this.packets = [];
    this.weedRound = false;
    this.weedOn = false;
    this.canT = 0;
    this.t = 0;
  }

  get active() {
    return this.group != null;
  }

  /** True while the crop has not been chosen. */
  get choosing() {
    return this.active && this.kind == null;
  }

  /** Plots with a seed in them (dropping or beyond). */
  get sown() {
    return this.plots.filter((p) => p.phase !== 'empty').length;
  }

  /** Plots pulled out of the soil. */
  get picked() {
    return this.plots.filter((p) => p.phase === 'gone' || p.phase === 'pulling').length;
  }

  get allSown() {
    return this.sown === PLOTS;
  }

  /** A weed stands in the row. */
  get weed() {
    return this.weedOn;
  }

  /** 0 to 3 once a plot's seed has landed; -1 before. */
  stageOf(i) {
    const p = this.plots[i];
    if (p.phase === 'empty' || p.phase === 'dropping') return -1;
    return Math.min(RIPE_STAGE, Math.floor(p.p * RIPE_STAGE + 1e-6));
  }

  /** Seconds a plant takes to ripen from sprout now: 3 dry, 2 watered, 1 more with the weed. */
  need(p) {
    return (p.watered ? WATERED_SECONDS : GROW_SECONDS) + (this.weedOn ? WEED_SECONDS : 0);
  }

  /** Growth 0 to 1 of the slowest plant: an empty plot counts 0, a picked one 1. */
  get progress() {
    if (!this.plots.length) return 0;
    return Math.min(...this.plots.map((p) => (p.phase === 'gone' || p.phase === 'pulling' ? 1 : p.phase === 'empty' || p.phase === 'dropping' ? 0 : p.p)));
  }

  /** Every plot is out of the soil: the round is over. */
  get done() {
    return this.plots.length === PLOTS && this.plots.every((p) => p.phase === 'gone');
  }

  /** True when every sown plant is ripe or picked and nothing is empty. */
  get allRipe() {
    return this.plots.length === PLOTS && this.plots.every((p) => p.phase === 'ripe' || p.phase === 'pulling' || p.phase === 'gone');
  }

  /**
   * Builds the bed at soil cell `at` ({x, y, z}; the row runs along x over its
   * top face). `kinds` are the crops sown in the farm: one is planted at once,
   * more show as seed packets to tap. `weed` says a weed sprouts once every
   * plot is sown. Box of the picture, in world units, is `box`.
   */
  start({ at, kinds, weed = false }) {
    this.end();
    this.t = 0;
    this.weedRound = weed;
    this.weedOn = false;
    this.weedDone = false;
    this.canT = 0;
    this.kind = null;
    this.crop = null;
    const g = this.group = new THREE.Group();
    g.position.set(at.x + 0.5, at.y + 1, at.z + 0.5);
    const mesh = (w, h, d, color, x, y, z, extra = {}) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color, ...extra }));
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    this.plots = Array.from({ length: PLOTS }, (_, i) => {
      const x = plotX(i);
      const block = mesh(0.92, BED_HEIGHT, 0.92, SOIL, x, BED_HEIGHT / 2, 0, { emissive: 0x000000 });
      block.userData.plot = i;
      const hole = mesh(0.5, 0.02, 0.5, HOLE, x, BED_HEIGHT + 0.011, 0);
      const seed = mesh(0.1, 0.06, 0.06, SEED, x, 1.6, 0);
      const leaf = mesh(1, 1, 1, 0x6ea653, x, BED_HEIGHT, 0);
      const fruit = mesh(1, 1, 1, 0xe8873a, x, BED_HEIGHT, 0, { emissive: 0xe8873a, emissiveIntensity: 0 });
      seed.visible = leaf.visible = fruit.visible = false;
      return { i, x, block, hole, seed, leaf, fruit, phase: 'empty', t: 0, p: 0, watered: false };
    });
    // The weed: one tuft at the front of the row, shown when the row is sown.
    this.weedMesh = mesh(0.5, 0.42, 0.5, WEED, plotX(1) + 0.15, BED_HEIGHT + 0.21, 0.62);
    this.weedMesh.visible = false;
    // The can: a body and a spout that tip over the plot being watered.
    this.can = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.26), new THREE.MeshLambertMaterial({ color: CAN }));
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.07), new THREE.MeshLambertMaterial({ color: CAN }));
    spout.position.set(-0.3, 0.06, 0);
    this.can.add(body, spout);
    this.can.visible = false;
    g.add(this.can);
    // Packets, when there is a choice.
    this.packets = [];
    if (kinds.length === 1) this.choose(kinds[0]);
    else {
      kinds.forEach((kind, k) => {
        const crop = CROPS_BY_KIND.get(kind);
        const m = mesh(0.62, 0.42, 0.12, crop?.crop ?? 0xcccccc, (k - (kinds.length - 1) / 2) * 0.82, 0.24, PACKET_Z, { emissive: 0x000000 });
        m.rotation.x = -0.35;
        m.userData.kind = kind;
        this.packets.push(m);
      });
    }
    this.scene.add(g);
    this.box = new THREE.Box3(
      new THREE.Vector3(g.position.x - (PLOTS * SPACING) / 2, g.position.y, g.position.z - 0.5),
      new THREE.Vector3(g.position.x + (PLOTS * SPACING) / 2, g.position.y + 1.1, g.position.z + (this.packets.length ? PACKET_Z + 0.3 : 0.9)),
    );
  }

  /** Picks the crop to sow: its colours go on every plant, the packets go away. Only once. */
  choose(kind) {
    const crop = CROPS_BY_KIND.get(kind);
    if (!this.active || this.kind || !crop) return false;
    this.kind = kind;
    this.crop = crop;
    for (const p of this.plots) {
      p.leaf.material.color.setHex(crop.leaf);
      p.fruit.material.color.setHex(crop.crop);
      p.fruit.material.emissive.setHex(crop.crop);
    }
    for (const m of this.packets) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.packets = [];
    return true;
  }

  /** Drops a seed in plot `i`. Only an empty plot, once a crop is chosen. */
  sow(i) {
    const p = this.plots[i];
    if (!this.kind || !p || p.phase !== 'empty') return false;
    p.phase = 'dropping';
    p.t = 0;
    p.seed.visible = true;
    return true;
  }

  /** Waters plot `i`: it ripens in 2 s from here. Only a plant that is growing and dry. */
  water(i) {
    const p = this.plots[i];
    if (!p || p.phase !== 'growing' || p.watered) return false;
    p.watered = true;
    p.block.material.color.setHex(WET);
    this.can.position.set(p.x - 0.1, BED_HEIGHT + 0.85, 0.1);
    this.can.rotation.z = 0.5;
    this.can.visible = true;
    this.canT = CAN_SECONDS;
    return true;
  }

  /** Pulls the weed out (1 tap). */
  pullWeed() {
    if (!this.weedOn) return false;
    this.weedOn = false;
    this.weedMesh.visible = false;
    return true;
  }

  /** Pulls the ripe plant in plot `i` up. Only when ripe. */
  pick(i) {
    const p = this.plots[i];
    if (!p || p.phase !== 'ripe') return false;
    p.phase = 'pulling';
    p.t = 0;
    return true;
  }

  /** Poses plot `p`'s plant for `stage` (0 to 3) with `lift` (extra height), `scale` (1 whole, 0 gone) and fruit `glow`. */
  place(p, stage, lift = 0, scale = 1, glow = 0) {
    const [lh, lw] = LEAF[stage], f = FRUIT[stage], base = BED_HEIGHT + lift;
    p.leaf.scale.set(lw * scale, lh * scale, lw * scale);
    p.leaf.position.y = base + (lh * scale) / 2;
    p.fruit.visible = f > 0 && scale > 0;
    p.fruit.scale.set(f * scale, f * scale, f * scale);
    p.fruit.position.y = base + lh * scale + (f * scale) / 2;
    p.fruit.material.emissiveIntensity = glow;
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    for (const p of this.plots) {
      if (p.phase === 'dropping') {
        p.t += dt;
        const k = Math.min(1, p.t / DROP_SECONDS);
        p.seed.position.y = 1.6 - (1.6 - BED_HEIGHT) * k * k;
        if (k >= 1) {
          p.seed.visible = false;
          p.leaf.visible = true;
          p.phase = 'growing';
          p.p = 0;
          this.place(p, 0);
        }
      } else if (p.phase === 'growing' || p.phase === 'ripe') {
        if (p.phase === 'growing') {
          p.p = Math.min(1, p.p + dt / this.need(p));
          if (p.p >= 1) p.phase = 'ripe';
        }
        const ripe = p.phase === 'ripe';
        this.place(p, this.stageOf(p.i), ripe ? 0.02 * Math.sin(this.t * 6 + p.i) : 0, 1, ripe ? 0.5 + 0.3 * Math.sin(this.t * 5 + p.i) : 0);
      } else if (p.phase === 'pulling') {
        p.t += dt;
        const k = Math.min(1, p.t / PULL_SECONDS);
        this.place(p, RIPE_STAGE, 0.6 * k, 1 - k, 0.8);
        if (k >= 1) {
          p.leaf.visible = p.fruit.visible = false;
          p.phase = 'gone';
        }
      }
    }
    // The weed sprouts once every plot is sown.
    if (this.weedRound && !this.weedOn && !this.weedDone && this.allSown) {
      this.weedOn = true;
      this.weedDone = true;
      this.weedMesh.visible = true;
    }
    if (this.canT > 0) {
      this.canT = Math.max(0, this.canT - dt);
      this.can.rotation.z = 0.5 + 0.5 * (1 - this.canT / CAN_SECONDS);
      if (!this.canT) this.can.visible = false;
    }
    if (this.weedOn) this.weedMesh.rotation.z = 0.08 * Math.sin(this.t * 3);
  }

  end() {
    if (this.group) {
      this.group.removeFromParent();
      this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    }
    this.group = null;
    this.kind = null;
    this.crop = null;
    this.plots = [];
    this.packets = [];
    this.weedOn = false;
    this.weedDone = false;
    this.weedMesh = null;
    this.can = null;
  }
}
