import * as THREE from 'three';
import { CrackView } from './CrackView.js';

/**
 * MINI-4, reshaped in MINI-6 and MINI-8: the tree close up for the forest
 * game (docs/design/minigames-3d.md). It draws the world's own tree, its real
 * log cells (3 to 8, a plantTree trunk is 4 or 5) and its real leaf cells, at
 * their world positions; the machine hides the world's blocks there while
 * the round is open. The canopy is scenery only. One log is lit at a time; a hit cracks it, the last hit drops it.
 * The canopy drops with the top log, the first one cut, and until then
 * fades while it hides the lit log.
 *
 * Meshes: one per log (3 to 8), 1 canopy, 1 crack, 2 for the axe, made at
 * start and removed at end. Nothing is made per frame. Hits, tool choice and wear are
 * the machine's; this view only counts hits per block.
 */

/**
 * A tree's cells as plantTree (world/features.js) lays them: `n` logs from
 * (x, y, z), the bottom log, leaves 5 by 5 without corners over the top log
 * and the 2 below it, 3 by 3 one above. Logs are listed top first, the chop
 * order. Used by tests, and the shape of what the world scan returns:
 * { x, y, z (the bottom log), wood, logs: [{x,y,z}], leaves: [{x,y,z}] }.
 */
export function plainTree(x, y, z, n = 4, wood = 'oak') {
  const logs = [], leaves = [];
  for (let i = n - 1; i >= 0; i--) logs.push({ x, y: y + i, z });
  const top = y + n;
  for (let dy = -2; dy <= 1; dy++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (dy === 1 && (Math.abs(dx) > 1 || Math.abs(dz) > 1)) continue;
        if (dx === 0 && dz === 0 && dy < 0) continue;
        leaves.push({ x: x + dx, y: top + dy, z: z + dz });
      }
    }
  }
  return { x, y, z, wood, logs, leaves };
}
/** The canopy's opacity while it is between the camera and the lit log. */
export const CANOPY_FADE = 0.35;
export const SWING_SECONDS = 0.25;
export const FALL_SECONDS = 0.4;
/** The index in the logs whose fall also drops the canopy: the top log, the first one cut. */
export const CANOPY_FALLS_WITH = 0;
/**
 * The camera stands still and looks at one point low in the tree, so the
 * whole tree, canopy to stump, stays in the part of the screen above the bar.
 * `up` and `back` are offsets from that point; portrait screens stand further back.
 */
const CAMERA = { wide: { up: 2, back: 8 }, tall: { up: 2, back: 9.5 } };
/**
 * The camera is fixed per tree. A tree whose cells span h blocks from the
 * lowest log to the highest leaf (6 for a 4 log tree) is looked at 0.37 h
 * above its foot (2.2 for 6), and the camera stands back 1.6 blocks more per
 * block of h above 6.
 */
export const lookY = (h) => (2.2 / 6) * h;
export const backFor = (aspect, h) => CAMERA[aspect < 1 ? 'tall' : 'wide'].back + Math.max(0, h - 6) * 1.6;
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
function canopyGeometry(cells) {
  const has = new Set(cells.map((c) => `${c.x},${c.y},${c.z}`));
  const pos = [], nor = [];
  for (const c of cells) {
    for (const f of FACES) {
      if (has.has(`${c.x + f.d[0]},${c.y + f.d[1]},${c.z + f.d[2]}`)) continue;
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const v = f.v[k];
        pos.push(c.x + v[0], c.y + v[1], c.z + v[2]);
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

  /**
   * Draws the world's own tree: `tree` is { logs, leaves, wood? } in world
   * cells, logs top first (see plainTree). Hiding the world's blocks there
   * is the machine's job; this view draws them where they stand.
   */
  start(key, tree) {
    this.end();
    this.key = key;
    if (TREE_WOODS[tree.wood]) this.wood = tree.wood;
    this.cells = tree.logs.map((c) => ({ x: c.x, y: c.y, z: c.z }));
    this.leafCells = tree.leaves.map((c) => ({ x: c.x, y: c.y, z: c.z }));
    const foot = this.cells[this.cells.length - 1];
    this.base = new THREE.Vector3(foot.x, foot.y, foot.z);
    let minX = foot.x, maxX = foot.x, minZ = foot.z, maxZ = foot.z, minY = this.cells[0].y, maxY = this.cells[0].y;
    for (const c of this.leafCells) {
      minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x); minZ = Math.min(minZ, c.z); maxZ = Math.max(maxZ, c.z);
      minY = Math.min(minY, c.y); maxY = Math.max(maxY, c.y);
    }
    this.height = Math.max(maxY, this.cells[0].y) + 1 - foot.y;
    this.canopyBox = new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX + 1, maxY + 1, maxZ + 1));
    const look = TREE_WOODS[this.wood];
    const g = this.group = new THREE.Group();
    const logGeo = new THREE.BoxGeometry(1, 1, 1);
    this.logs = this.cells.map((c) => {
      const m = new THREE.Mesh(logGeo, new THREE.MeshLambertMaterial({ color: look.log }));
      m.userData.sharedGeometry = true;
      m.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
      g.add(m);
      return m;
    });
    this.canopy = new THREE.Mesh(canopyGeometry(this.leafCells), new THREE.MeshLambertMaterial({ color: look.leaf }));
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
    this.hits = this.cells.map(() => 0);
    this.felled = this.cells.map(() => false);
    this.fall = this.cells.map(() => -1);   // seconds into the fall, or -1
    this.canopyFall = -1;
    this.canopyOpacity = 1;
    this.swing = -1;
    this.lit = 0;
    this.focus = new THREE.Vector3(foot.x + 0.5, foot.y + lookY(this.height), foot.z + 0.5);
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

  /** Every log has been hit down. */
  get done() {
    return this.active && this.remaining === 0;
  }

  /** The lit log's world cell, or null when none is left. */
  get litCell() {
    return this.active && this.lit < this.cells.length ? this.cells[this.lit] : null;
  }

  /** Whether the axe is mid-swing, so taps are ignored. */
  get swinging() {
    return this.swing >= 0;
  }

  /** The world position of the centre of the lit block, or of the tree's foot once all are down. */
  litCentre(out) {
    const c = this.litCell ?? this.base;
    return out.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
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
    return this.cells[i];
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
    this.camera.position.set(this.focus.x, this.focus.y + c.up, this.focus.z + backFor(this.camera.aspect, this.height));
    this.camera.lookAt(this.focus);
    this.fadeCanopy(dt);
  }

  /** Whether the canopy lies between the camera and the lit log. */
  canopyCovers() {
    if (this.canopyFall >= 0 || !this.litCell) return false;
    const to = this.litCentre(new THREE.Vector3());
    const dir = to.clone().sub(this.camera.position), len = dir.length();
    if (!(len > 0)) return false;
    const hit = new THREE.Ray(this.camera.position, dir.normalize()).intersectBox(this.canopyBox, new THREE.Vector3());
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
