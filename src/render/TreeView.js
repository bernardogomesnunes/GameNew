import * as THREE from 'three';
import { CrackView } from './CrackView.js';

/**
 * MINI-4, reshaped in MINI-6: the tree close up for the forest game
 * (docs/design/minigames-3d.md). A plain tree of 4 log blocks, a straight
 * trunk at y 0 to 3 with no branches, under the leaf canopy of the world's
 * trees (world/features.js plantTree: 5 by 5 without corners at the top log
 * and the 2 below it, 3 by 3 one above the trunk). The canopy is scenery
 * only. One log is lit at a time; a hit cracks it, the last hit drops it.
 * The canopy drops with the top log, the first one cut, and until then
 * fades while it hides the lit log.
 *
 * Meshes: 4 logs, 1 canopy, 1 crack, 2 for the axe: 8, made at start and
 * removed at end. Nothing is made per frame. Hits, tool choice and wear are
 * the machine's; this view only counts hits per block.
 */

/** The log cells relative to the tree's foot, in chop order: the trunk from the top down. */
export const TREE_CELLS = [
  { x: 0, y: 3, z: 0 }, { x: 0, y: 2, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 },
];
/**
 * The canopy cells, as plantTree lays them round a trunk of 4: y 2 to 4 are 5
 * by 5 without the 4 corners, y 5 is 3 by 3. The trunk's own cells at y 2 and 3 are logs.
 */
export const CANOPY_CELLS = [];
for (let y = 2; y <= 5; y++) {
  const r = y === 5 ? 1 : 2;
  for (let z = -r; z <= r; z++) {
    for (let x = -r; x <= r; x++) {
      if (r === 2 && Math.abs(x) === 2 && Math.abs(z) === 2) continue;
      if (x === 0 && z === 0 && y <= 3) continue;
      CANOPY_CELLS.push({ x, y, z });
    }
  }
}
/** The canopy's opacity while it is between the camera and the lit log. */
export const CANOPY_FADE = 0.35;
export const SWING_SECONDS = 0.25;
export const FALL_SECONDS = 0.4;
/** The index in TREE_CELLS whose fall also drops the canopy: the top log, the first one cut. */
export const CANOPY_FALLS_WITH = 0;
/**
 * The camera stands still and looks at one point low in the tree, so the
 * whole tree, canopy to stump, stays in the part of the screen above the bar.
 * `up` and `back` are offsets from that point; portrait screens stand further back.
 */
const CAMERA = { wide: { up: 2, back: 8 }, tall: { up: 2, back: 9.5 } };
/** The point the camera looks at, relative to the tree's foot (x and z are the trunk's centre). */
const LOOK_Y = 2.2;
/** Log and leaf colours per forest wood (the block colours of oak, white and dark). */
export const TREE_WOODS = {
  oak: { log: 0x93704c, leaf: 0x5dab45 },
  white: { log: 0xe4dfd4, leaf: 0xc6dc80 },
  dark: { log: 0x553826, leaf: 0x2f6a3a },
};

const FACES = [
  { d: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { d: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { d: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { d: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { d: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { d: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

/**
 * Every canopy cell as one geometry, in world coordinates relative to the
 * group. A face between two leaf cells is left out, so the fade shows one
 * skin and not a stack of faces.
 */
function canopyGeometry(bx, by, bz) {
  const has = new Set(CANOPY_CELLS.map((c) => `${c.x},${c.y},${c.z}`));
  const pos = [], nor = [];
  for (const c of CANOPY_CELLS) {
    for (const f of FACES) {
      if (has.has(`${c.x + f.d[0]},${c.y + f.d[1]},${c.z + f.d[2]}`)) continue;
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const v = f.v[k];
        pos.push(bx + c.x + v[0], by + c.y + v[1], bz + c.z + v[2]);
        nor.push(...f.d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return geo;
}

export class TreeView {
  /** `wood` is the forest's: 'oak', 'white' or 'dark'. */
  constructor({ scene, camera, wood = 'oak' }) {
    this.scene = scene;
    this.camera = camera;
    this.wood = TREE_WOODS[wood] ? wood : 'oak';
    this.key = null;
    this.group = null;
    this.hitsPerBlock = 2;
  }

  get active() {
    return this.key != null;
  }

  /** The tree grows from the top of the ground block `at`. */
  start(key, at) {
    this.end();
    this.key = key;
    this.base = new THREE.Vector3(at.x, at.y + 1, at.z);
    const look = TREE_WOODS[this.wood];
    const g = this.group = new THREE.Group();
    const logGeo = new THREE.BoxGeometry(1, 1, 1);
    this.logs = TREE_CELLS.map((c) => {
      const m = new THREE.Mesh(logGeo, new THREE.MeshLambertMaterial({ color: look.log }));
      m.userData.sharedGeometry = true;
      m.position.set(this.base.x + c.x + 0.5, this.base.y + c.y + 0.5, this.base.z + c.z + 0.5);
      g.add(m);
      return m;
    });
    this.canopy = new THREE.Mesh(canopyGeometry(this.base.x, this.base.y, this.base.z), new THREE.MeshLambertMaterial({ color: look.leaf }));
    g.add(this.canopy);
    this.crackView = new CrackView(g);
    // The axe hangs beside the lit block and swings about its handle's foot.
    this.axe = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), new THREE.MeshLambertMaterial({ color: 0x7a5530 }));
    handle.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.1), new THREE.MeshLambertMaterial({ color: 0x9aa0a8 }));
    head.position.set(0.18, 0.82, 0);
    this.axe.add(handle, head);
    g.add(this.axe);
    this.hits = TREE_CELLS.map(() => 0);
    this.felled = TREE_CELLS.map(() => false);
    this.fall = TREE_CELLS.map(() => -1);   // seconds into the fall, or -1
    this.canopyFall = -1;
    this.canopyOpacity = 1;
    this.swing = -1;
    this.lit = 0;
    this.focus = new THREE.Vector3(this.base.x + 0.5, this.base.y + LOOK_Y, this.base.z + 0.5);
    this.scene.add(g);
    this.placeAxe();
    this.crackView.update(null);
    this.update(0);
  }

  end() {
    if (this.group) {
      this.scene.remove(this.group);
      this.group.traverse((o) => { if (o.isMesh) { if (!o.userData.sharedGeometry) o.geometry.dispose(); o.material.dispose(); } });
      this.crackView?.textures.forEach((t) => t.dispose());
    }
    this.group = null;
    this.crackView = null;
    this.key = null;
  }

  /** How many hits fell a block: 2 for a Stone Axe, 1 for a Dragon Axe. Hits already made stay. */
  setHitsPerBlock(n) {
    this.hitsPerBlock = Math.max(1, Math.floor(n));
  }

  get remaining() {
    return this.active ? this.felled.filter((f) => !f).length : 0;
  }

  /** All 4 logs have been hit down. */
  get done() {
    return this.active && this.remaining === 0;
  }

  /** The lit log's cell relative to the foot, or null when none is left. */
  get litCell() {
    return this.active && this.lit < TREE_CELLS.length ? TREE_CELLS[this.lit] : null;
  }

  /** Whether the axe is mid-swing, so taps are ignored. */
  get swinging() {
    return this.swing >= 0;
  }

  /** The world position of the centre of the lit block, or of the tree's foot once all are down. */
  litCentre(out) {
    const c = this.litCell ?? { x: 0, y: 0, z: 0 };
    return out.set(this.base.x + c.x + 0.5, this.base.y + c.y + 0.5, this.base.z + c.z + 0.5);
  }

  /**
   * One tap on the lit log. Returns { ok: false } while swinging or when none
   * is left; otherwise { ok: true, index, hits, need, felled, done }.
   */
  hit() {
    if (!this.active || this.done || this.swing >= 0) return { ok: false };
    const index = this.lit, need = this.hitsPerBlock;
    this.swing = 0;
    this.hits[index]++;
    const felled = this.hits[index] >= need;
    if (felled) {
      this.felled[index] = true;
      this.fall[index] = 0;
      this.logs[index].material.transparent = true;
      if (index === CANOPY_FALLS_WITH) { this.canopyFall = 0; this.canopy.material.transparent = true; }
      this.lit = index + 1;
      this.crackView.update(null);
    } else {
      this.crackView.update(this.logCentre(index), this.hits[index] / need);
    }
    return { ok: true, index, hits: this.hits[index], need, felled, done: this.done };
  }

  logCentre(i) {
    const c = TREE_CELLS[i];
    return { x: this.base.x + c.x, y: this.base.y + c.y, z: this.base.z + c.z };
  }

  /** Whether `raycaster` (set from a tap) crosses a log still standing. Leaves and sky are not targets. */
  pickLog(raycaster) {
    if (!this.active) return false;
    this.group.updateMatrixWorld(true);
    const standing = this.logs.filter((_, i) => !this.felled[i]);
    return raycaster.intersectObjects(standing, false).length > 0;
  }

  placeAxe() {
    const c = this.litCentre(new THREE.Vector3());
    // Left of the block, towards the camera, so it never hides the lit face.
    this.axe.position.set(c.x - 0.9, c.y - 0.4, c.z + 0.9);
    this.axe.visible = !this.done;
  }

  update(dt) {
    if (!this.active) return;
    if (this.swing >= 0) {
      this.swing += dt;
      if (this.swing >= SWING_SECONDS) this.swing = -1;
    }
    // Swing: wind back, strike towards the block, return.
    const s = this.swing < 0 ? 0 : Math.sin((this.swing / SWING_SECONDS) * Math.PI);
    this.axe.rotation.z = -0.5 - s * 1.0;
    this.axe.rotation.y = -0.6;
    for (let i = 0; i < this.fall.length; i++) {
      if (this.fall[i] < 0) continue;
      this.fall[i] = Math.min(FALL_SECONDS, this.fall[i] + dt);
      this.dropMesh(this.logs[i], this.fall[i], this.logCentre(i).y + 0.5);
    }
    if (this.canopyFall >= 0) {
      this.canopyFall = Math.min(FALL_SECONDS, this.canopyFall + dt);
      this.dropMesh(this.canopy, this.canopyFall, 0);
    }
    this.placeAxe();
    const c = CAMERA[this.camera.aspect < 1 ? 'tall' : 'wide'];
    this.camera.position.set(this.focus.x, this.focus.y + c.up, this.focus.z + c.back);
    this.camera.lookAt(this.focus);
    this.fadeCanopy(dt);
  }

  /** Whether the canopy lies between the camera and the lit log. */
  canopyCovers() {
    if (this.canopyFall >= 0 || !this.litCell) return false;
    const b = this.base, to = this.litCentre(new THREE.Vector3());
    const dir = to.clone().sub(this.camera.position), len = dir.length();
    if (!(len > 0)) return false;
    const box = new THREE.Box3(new THREE.Vector3(b.x - 2, b.y + 2, b.z - 2), new THREE.Vector3(b.x + 3, b.y + 6, b.z + 3));
    const hit = new THREE.Ray(this.camera.position, dir.normalize()).intersectBox(box, new THREE.Vector3());
    return !!hit && hit.distanceTo(this.camera.position) < len;
  }

  /** The canopy fades to 35% while it would hide the lit log, and comes back after. */
  fadeCanopy(dt) {
    if (this.canopyFall >= 0) return;
    const m = this.canopy.material, target = this.canopyCovers() ? CANOPY_FADE : 1;
    this.canopyOpacity = this.canopyOpacity ?? 1;
    this.canopyOpacity += Math.max(-1, Math.min(1, (target - this.canopyOpacity) * Math.min(1, dt * 8 + (dt === 0 ? 1 : 0))));
    m.opacity = this.canopyOpacity;
    m.transparent = this.canopyOpacity < 0.999;
  }

  /** A falling mesh drops 1.5 blocks over FALL_SECONDS, fading, then hides. */
  dropMesh(m, t, restY) {
    const k = t / FALL_SECONDS;
    m.position.y = restY - 1.5 * k * k;
    m.material.opacity = 1 - k;
    if (k >= 1) m.visible = false;
  }
}
