import * as THREE from 'three';
import { CROPS_BY_KIND } from '../config/crops.js';
import { Kit, LOOKS, look, Shadows, Glows } from './gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { plantGeometry, weedKit, packetKit, canKit } from './plants.js';
import { hash } from './RockView.js';

/**
 * MINI-2, MINI-14: the farm close-up picture and its clocks (docs/design/minigames-3d.md,
 * spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 3).
 * A raised, timber-framed bed of 5 plots, 3 behind and 2 before (MINI-19: a row
 * of 5 left each plot 70 px wide on a phone, this gives 110), each with a hole on top. A seed dropped in a
 * hole lands in 0.3 s and the plant grows through 4 stages (sprout, 1, 2, ripe).
 * An unwatered plant ripens in 3 s, a watered one in 2 s, and a weed in the
 * row adds 1 s to every plant until it is pulled. A ripe plant bobs and glows,
 * and a pick pulls it up in 0.5 s. The camera, light and fog are the shell's.
 * Rules (what it gives, the rest) live in games/soilGame.js and DuiltGame.farmRound.
 *
 * At most 37 meshes: 5 plots of 5, the bed, a weed, a can, glows, shadows, and up to 6 seed packets.
 */
export const PLOTS = 5;
export const DROP_SECONDS = 0.3;
export const GROW_SECONDS = 3;
export const WATERED_SECONDS = 2;
export const WEED_SECONDS = 1;
export const PULL_SECONDS = 0.5;
export const CAN_SECONDS = 0.45;
export const RIPE_STAGE = 3;
/** Plots are 1 block wide; along x each stands half a block from the last, behind and before in turn. */
export const SPACING = 0.5;
export const BED_HEIGHT = 0.3;
/** Seeds fall from this high. */
const SEED_FROM = 1.6;

/** What watering does to the soil's colour. */
const WET = 0x8f7a80;

/** Plot offsets from the middle of the bed. */
export const plotX = (i) => (i - (PLOTS - 1) / 2) * SPACING;
export const plotZ = (i) => (i % 2 ? 0.5 : -0.5);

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
   * Builds the bed at soil cell `at` ({x, y, z}; its middle is over the
   * cell's top face). `kinds` are the crops sown in the farm: one is planted at once,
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
    const add = (geo, x, y, z, mat = {}) => {
      const m = new THREE.Mesh(geo, gameMaterial(mat));
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    const soil = look(21), bare = { ...soil, color: 0xffffff };
    this.plots = Array.from({ length: PLOTS }, (_, i) => {
      const x = plotX(i), z = plotZ(i), y = BED_HEIGHT;
      const block = add(new Kit().box(bare, [0.98, y, 0.98], [0, 0, 0], { ao: 0.3, shift: 0 }).geometry(), x, y / 2, z, { color: soil.color });
      block.userData.plot = i;
      // The hole: a dark hollow with the dug earth heaped round it.
      const h = new Kit();
      h.shape(new THREE.CircleGeometry(0.2, 14), 0x23120c, [0, 0.012, 0], { rot: [-Math.PI / 2, 0, 0] });
      for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2, s = 0.09 + 0.06 * hash(k, i); h.box(soil, [s * 1.3, s, s], [Math.cos(a) * 0.26, s * 0.3, Math.sin(a) * 0.26], { rot: [hash(k, i, 1), a, 0.3], ao: 0.35 }); }
      const hole = add(h.geometry(), x, y, z);
      const seed = add(new Kit().box(0xe9d7a0, [0.12, 0.07, 0.08], [0, 0, 0], { ao: 0.3 }).geometry(), x, SEED_FROM, z);
      const leaf = add(new THREE.BufferGeometry(), x, y, z), fruit = add(new THREE.BufferGeometry(), x, y, z);
      seed.visible = leaf.visible = fruit.visible = false;
      return { i, x, z, block, hole, seed, leaf, fruit, shape: -1, phase: 'empty', t: 0, p: 0, watered: false };
    });
    // The bed: a frame of split logs pegged at the corners, earth in the two corners the front plots leave, a little straw.
    const bed = new Kit(), wood = LOOKS.beam(), long = 3.3, deep = 2.3, high = BED_HEIGHT + 0.09;
    for (const s of [-1, 1]) {
      bed.box(wood, [long, high, 0.14], [0, high / 2, s * (deep / 2 - 0.02)], { ao: 0.4, turn: true });
      bed.box(wood, [0.14, high, deep], [s * (long / 2 - 0.05), high / 2, 0], { ao: 0.4, turn: true });
      for (const z of [-1, 1]) bed.box(wood, [0.22, high + 0.12, 0.22], [s * (long / 2 - 0.05), (high + 0.12) / 2, z * (deep / 2 - 0.02)], { ao: 0.4 });
      bed.box(soil, [0.56, BED_HEIGHT - 0.03, 1], [s * 1.27, (BED_HEIGHT - 0.03) / 2, 0.5], { ao: 0.2 });
    }
    bed.box(soil, [3.1, 0.24, 2.1], [0, 0.12, 0], { ao: 0 });
    for (let k = 0; k < 26; k++) {
      const side = k % 2 ? 1 : -1;
      bed.box(k % 3 ? 0xd9b65a : 0xc19a44, [0.2, 0.014, 0.022], [side * (1.12 + 0.36 * hash(k, 1)), BED_HEIGHT - 0.01, 0.12 + 0.85 * hash(k, 2)], { rot: [0, hash(k, 3) * 3, 0.1], ao: 0 });
    }
    g.add(bed.mesh());
    this.shade = new Shadows(g, 1, { opacity: 0.5 });
    this.shade.set(0, 0, 0.012, 0.05, 4.1, 3.1);
    // The weed: a thistle in the front of the bed, shown when every plot is sown.
    this.weedMesh = add(weedKit().geometry(), 0, BED_HEIGHT, 0.86);
    this.weedMesh.visible = false;
    // The can tips over the plot being watered.
    this.can = add(canKit().geometry(), 0, 0, 0);
    this.can.visible = false;
    // Packets, when there is a choice: held up in front of the bed, 3 to a row.
    this.packets = [];
    if (kinds.length > 1) {
      const rows = Math.ceil(kinds.length / 3);
      kinds.forEach((kind, k) => {
        const row = Math.floor(k / 3), n = Math.min(3, kinds.length - row * 3), up = (rows - 1) / 2 - row;
        const m = add(packetKit(kind).geometry(), ((k % 3) - (n - 1) / 2) * 0.95, 0.95 + up * 0.75, 0.55 - up * 0.7, { emissive: 0x000000 });
        m.rotation.x = -0.72; // square on to the camera
        m.userData.kind = kind;
        m.userData.y = m.position.y;
        this.packets.push(m);
      });
    }
    this.scene.add(g);
    if (kinds.length === 1) this.choose(kinds[0]);
    this.box = new THREE.Box3(
      new THREE.Vector3(g.position.x - long / 2, g.position.y, g.position.z - deep / 2),
      new THREE.Vector3(g.position.x + long / 2, g.position.y + 0.85, g.position.z + deep / 2),
    );
  }

  /** The ripe plants' glow, made by the game once it has the camera to face. */
  glowOn(camera) {
    this.glows = new Glows(this.group, PLOTS, camera);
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
    p.block.material.color.multiply(new THREE.Color(WET));
    this.can.position.set(p.x + 0.42, BED_HEIGHT + 0.8, p.z + 0.1);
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

  /** Gives plot `p`'s plant the shape of `stage` (0 to 3); the old shape is freed. */
  shape(p, stage) {
    if (p.shape === stage) return;
    p.shape = stage;
    p.pop = 0.22; // it springs up a little as it changes
    const g = plantGeometry(this.kind, stage);
    p.leaf.geometry.dispose();
    p.fruit.geometry.dispose();
    p.leaf.geometry = g.leaf;
    p.fruit.geometry = g.fruit ?? new THREE.BufferGeometry();
    p.bears = !!g.fruit;
  }

  /** Poses plot `p`'s plant for `stage` (0 to 3) with `lift` (extra height), `scale` (1 whole, 0 gone) and fruit `glow`. */
  place(p, stage, lift = 0, scale = 1, glow = 0) {
    this.shape(p, stage);
    const spring = 1 + 0.25 * Math.sin((p.pop / 0.22) * Math.PI);
    for (const m of [p.leaf, p.fruit]) {
      m.scale.set(scale / Math.sqrt(spring), scale * spring, scale / Math.sqrt(spring));
      m.position.y = BED_HEIGHT + lift;
      m.rotation.set(0.03 * Math.sin(this.t * 1.7 + p.i), p.i * 1.3, 0.04 * Math.sin(this.t * 1.3 + p.i * 2));
    }
    p.fruit.visible = p.bears && scale > 0;
    p.fruit.material.emissiveIntensity = glow;
    this.glows?.set(p.i, { x: p.x, y: BED_HEIGHT + 0.3 + lift, z: p.z + 0.1 }, glow > 0 ? 1.5 * scale : 0, 0xffd76a, glow * 0.28);
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    this.packets.forEach((m, k) => { m.position.y = m.userData.y + 0.03 * Math.sin(this.t * 2.4 + k); });
    for (const p of this.plots) {
      p.pop = Math.max(0, (p.pop ?? 0) - dt);
      if (p.phase === 'dropping') {
        p.t += dt;
        const k = Math.min(1, p.t / DROP_SECONDS);
        p.seed.position.y = SEED_FROM - (SEED_FROM - BED_HEIGHT) * k * k;
        p.seed.rotation.set(k * 5, k * 3, 0);
        if (k >= 1) {
          p.seed.visible = p.hole.visible = false;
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
        this.place(p, this.stageOf(p.i), ripe ? 0.02 * Math.sin(this.t * 6 + p.i) : 0, 1, ripe ? 0.32 + 0.2 * Math.sin(this.t * 5 + p.i) : 0);
      } else if (p.phase === 'pulling') {
        p.t += dt;
        const k = Math.min(1, p.t / PULL_SECONDS);
        this.place(p, RIPE_STAGE, 0.9 * k, k < 0.6 ? 1 : (1 - k) / 0.4, 0.5);
        if (k >= 1) {
          p.leaf.visible = p.fruit.visible = false;
          p.phase = 'gone';
          p.hole.visible = true;
          this.glows?.set(p.i, p, 0, 0);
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
