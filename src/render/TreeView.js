import * as THREE from 'three';
import { CrackView } from './CrackView.js';

/**
 * MINI-4: the tree close up for the forest game (docs/design/minigames-3d.md).
 * One tree of 10 log blocks beside the camera: a trunk 6 high (y 0 to 5), a
 * west branch of 2 blocks at y 4 and an east branch of 2 blocks at y 5, under
 * a leaf canopy that is scenery only. One log is lit at a time; a hit cracks
 * it, the last hit drops it. The camera follows the lit block down the tree.
 *
 * Meshes: 10 logs, 1 canopy, 1 crack, 2 for the axe: 14, made at start and
 * removed at end. Nothing is made per frame. Hits, tool choice and wear are
 * the machine's; this view only counts hits per block.
 */

/** The log cells relative to the tree's foot, in chop order: east branch from its tip, west branch from its tip, trunk top down. */
export const TREE_CELLS = [
  { x: 2, y: 5, z: 0 }, { x: 1, y: 5, z: 0 },
  { x: -2, y: 4, z: 0 }, { x: -1, y: 4, z: 0 },
  { x: 0, y: 5, z: 0 }, { x: 0, y: 4, z: 0 }, { x: 0, y: 3, z: 0 }, { x: 0, y: 2, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 },
];
/** The canopy cells: 5 by 3 at y 6 and 3 by 3 at y 7, over the top of the trunk. */
export const CANOPY_CELLS = [];
for (let z = -1; z <= 1; z++) {
  for (let x = -2; x <= 2; x++) CANOPY_CELLS.push({ x, y: 6, z });
  for (let x = -1; x <= 1; x++) CANOPY_CELLS.push({ x, y: 7, z });
}
/** The canopy's opacity while it is between the camera and the lit log. */
export const CANOPY_FADE = 0.35;
export const SWING_SECONDS = 0.25;
export const FALL_SECONDS = 0.4;
/** The index in TREE_CELLS whose fall also drops the canopy: the top trunk block. */
export const CANOPY_FALLS_WITH = 4;
/** Camera offsets from the lit block; portrait screens stand further back. */
const CAMERA = { wide: { up: 3, back: 6 }, tall: { up: 3.5, back: 9 } };
/** Log and leaf colours per forest wood (the block colours of oak, white and dark). */
export const TREE_WOODS = {
  oak: { log: 0x93704c, leaf: 0x5dab45 },
  white: { log: 0xe4dfd4, leaf: 0xc6dc80 },
  dark: { log: 0x553826, leaf: 0x2f6a3a },
};

/** Every canopy cell as one geometry, in world coordinates relative to the group. */
function canopyGeometry(bx, by, bz) {
  const pos = [], nor = [];
  for (const c of CANOPY_CELLS) {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    g.translate(bx + c.x + 0.5, by + c.y + 0.5, bz + c.z + 0.5);
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    g.dispose();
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
    this.focus = this.litCentre(new THREE.Vector3());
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

  /** All 10 logs have been hit down. */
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
    const target = this.litCentre(new THREE.Vector3());
    this.focus.lerp(target, Math.min(1, dt * 6));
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
    const box = new THREE.Box3(new THREE.Vector3(b.x - 2, b.y + 6, b.z - 1), new THREE.Vector3(b.x + 3, b.y + 8, b.z + 2));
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
