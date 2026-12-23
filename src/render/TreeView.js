import * as THREE from 'three';
import { CrackView } from './CrackView.js';
import { disposeTree } from './gameStage.js';
import { Kit, look, targetFrame, Shadows } from './gameKit.js';
import { hash } from './RockView.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { BLOCKS_BY_ID } from '../config/blocks.js';

/**
 * MINI-4, reshaped in MINI-6, MINI-8 and MINI-14: the tree picture for the
 * forest game (docs/design/minigames-3d.md). It draws the world's own tree,
 * its real log cells (3 to 8, a plantTree trunk is 4 or 5) and its real leaf
 * cells, at their world positions; the shell (render/BuildingGame.js) hides
 * the world's blocks there while the round is open and frames the camera.
 * The canopy is scenery only. One log is lit at a time, with an axe cut on
 * its camera side; a hit cracks the log, a hit on the cut counts double,
 * the last hit drops it. The canopy drops with the top log, the first one
 * cut. The canopy sways on every hit. The last log tips away behind a 0.3
 * block stump that stays.
 *
 * MINI-19: bark, rings and leaves are the world's own tiles. The leaves
 * between the camera and the trunk are left out (they were a see-through box
 * before), so the trunk is seen against the back of a solid crown.
 *
 * Meshes: one per log (3 to 8), 1 canopy, 1 cut, 1 stump, 1 crack, 1 target
 * frame, 1 shadow, made at start and removed at end; the axe is the shell's
 * (gameKit.HeldTool). Nothing is made per frame. Hits,
 * tool choice and wear are the game's (games/treeGame.js); this view only
 * counts hits per block.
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
export const SWING_SECONDS = 0.25;
export const FALL_SECONDS = 0.4;
/** The last log tips away over this long, then lies behind the stump. */
export const TIP_SECONDS = 0.6;
/** The canopy sways this far (blocks) for this long on every hit. */
export const SWAY = 0.05;
export const SWAY_SECONDS = 0.2;
/** How high the stump stands. */
export const STUMP_HEIGHT = 0.3;
/** The index in the logs whose fall also drops the canopy: the top log, the first one cut. */
export const CANOPY_FALLS_WITH = 0;
/** Log and leaf blocks per forest wood, and their colours, for the pieces and the chips that fly off them. */
const wood = (logId, leafId) => ({ logId, leafId, log: BLOCKS_BY_ID.get(logId).color, leaf: BLOCKS_BY_ID.get(leafId).color });
export const TREE_WOODS = { oak: wood(4, 5), white: wood(41, 42), dark: wood(43, 44) };

/** The notch's size (blocks): wide enough to hit with a thumb at 45 px a block. */
const NOTCH = { w: 0.56, h: 0.4 };

/** Each side's direction, corners, and how the world shades it: leaves are darker underneath and on the sides. */
const FACES = [
  { d: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { d: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { d: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { d: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { d: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { d: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

/** Whether leaf cell `c` hangs between the camera (+z) and the trunk whose top log is `top`: those are not drawn. */
export const inFront = (c, top) => c.z > top.z && Math.abs(c.x - top.x) <= 1 && c.y <= top.y + 1;

/**
 * The canopy as one geometry in world coordinates, in the leaf block's tile
 * with white as its colour (the material's colour is the leaf's). A face between
 * two leaf cells is left out. Every leaf has a tone of its own, and those deep
 * in the crown or low on it are darker, as the world's trees are.
 */
function canopyGeometry(cells, leafId) {
  const has = new Set(cells.map((c) => `${c.x},${c.y},${c.z}`));
  const pos = [], nor = [], col = [], uv = [], lay = [], l = look(leafId);
  const minY = Math.min(...cells.map((c) => c.y)), maxY = Math.max(...cells.map((c) => c.y));
  for (const c of cells) {
    const tone = 0.86 + 0.26 * hash(c.x * 3 + c.y, c.z * 5 - c.y, 4), warm = 0.97 + 0.08 * hash(c.x, c.z, c.y);
    const high = 0.72 + 0.28 * ((c.y - minY + 0.5) / (maxY - minY + 1));
    for (const f of FACES) {
      if (has.has(`${c.x + f.d[0]},${c.y + f.d[1]},${c.z + f.d[2]}`)) continue;
      const side = f.d[1] > 0 ? 1.06 : f.d[1] < 0 ? 0.5 : f.d[0] ? 0.8 : 0.9, k = tone * high * side;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const v = f.v[i];
        pos.push(c.x + v[0], c.y + v[1], c.z + v[2]);
        nor.push(...f.d);
        col.push(k * warm, k, k * (2 - warm) * 0.96);
        uv.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1);
        lay.push(l.layer);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('tileUv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('layer', new THREE.Float32BufferAttribute(lay, 1));
  return geo;
}

/** The axe cut, facing +z: a mouth of pale wood with a dark throat, chips at its lip. */
function cutGeometry() {
  const k = new Kit(), { w, h } = NOTCH;
  k.box(0x6b4526, [w, h, 0.02], [0, 0, -0.012], { ao: 0 });
  k.box(0xe9c88e, [w * 0.94, h * 0.36, 0.05], [0, h * 0.26, 0], { rot: [0.45, 0, 0], ao: 0 });
  k.box(0xf7e2b2, [w * 0.94, h * 0.36, 0.05], [0, -h * 0.26, 0], { rot: [-0.45, 0, 0], ao: 0 });
  k.box(0x3a2212, [w * 0.86, h * 0.13, 0.03], [0, 0, 0.005], { ao: 0 });
  for (let i = 0; i < 5; i++) k.box(i % 2 ? 0xf7e2b2 : 0xd8b277, [0.05, 0.08, 0.05], [(i / 4 - 0.5) * w * 0.86, (i % 2 ? 1 : -1) * h * 0.49, 0.03], { rot: [0.4, 0, i], ao: 0 });
  return k.geometry();
}

export class TreeView {
  /** `scene` is the group the tree is added to (the shell's stage group); `wood` is the forest's: 'oak', 'white' or 'dark'. */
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
   * and framing the camera are the shell's job; this view draws them where
   * they stand.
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
    const { logId, leafId, log, leaf } = TREE_WOODS[this.wood], bark = { ...look(logId), color: 0xffffff };
    const g = this.group = new THREE.Group();
    this.logs = this.cells.map((c) => {
      const m = new THREE.Mesh(new Kit().box(bark, [1, 1, 1], [0, 0, 0], { ao: 0.08, shift: 0 }).geometry(), gameMaterial({ color: log }));
      m.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
      g.add(m);
      return m;
    });
    const crown = this.leafCells.filter((c) => !inFront(c, this.cells[0]));
    this.canopy = new THREE.Mesh(canopyGeometry(crown.length ? crown : this.leafCells, leafId), gameMaterial({ color: leaf }));
    g.add(this.canopy);
    // The cut on the lit log's camera side. A tap on it hits twice as hard.
    this.notch = new THREE.Mesh(cutGeometry(), gameMaterial({ emissive: 0x3a2a10 }));
    g.add(this.notch);
    this.frame = targetFrame(1.02);
    g.add(this.frame);
    // The stump the last log leaves: bark round it, the log's rings on top. Shown when that log goes.
    const st = new Kit().box(bark, [1, STUMP_HEIGHT, 1], [0, 0, 0], { ao: 0.3, shift: 0 });
    for (const [x, z, r] of [[-0.5, 0.3, 0.3], [0.5, -0.2, 1.2], [0.25, 0.52, 2], [-0.3, -0.5, 0.8]]) st.box(bark, [0.26, 0.16, 0.3], [x, -STUMP_HEIGHT / 2 + 0.07, z], { rot: [0.2, r, 0.2], ao: 0.3 });
    this.stump = new THREE.Mesh(st.geometry(), gameMaterial({ color: log }));
    this.stump.position.set(foot.x + 0.5, foot.y + STUMP_HEIGHT / 2, foot.z + 0.5);
    this.stump.visible = false;
    g.add(this.stump);
    this.shade = new Shadows(g, 1, { opacity: 0.5 });
    this.shade.set(0, foot.x + 0.5, foot.y + 0.015, foot.z + 0.6, 2.4);
    this.crackView = new CrackView(g);
    this.hits = this.cells.map(() => 0);
    this.felled = this.cells.map(() => false);
    this.fall = this.cells.map(() => -1);   // seconds into the fall, or -1
    this.canopyFall = -1;
    this.swing = -1;
    this.sway = -1;
    this.bounce = -1;
    this.clock = 0;
    this.lit = 0;
    this.scene.add(g);
    this.crackView.update(null);
    this.update(0);
  }

  end() {
    if (this.group) {
      this.scene.remove(this.group);
      disposeTree(this.group);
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

  /** Every log is cut and the last one has landed behind the stump: the round can end. */
  get settled() {
    return this.done && this.fall.every((t, i) => t >= this.fallTime(i)) && this.canopyFall >= FALL_SECONDS;
  }

  /** How far the round is, 0 to 1: each log counts its hits over the hits it takes. */
  get progress() {
    if (!this.active) return 0;
    const need = this.hitsPerBlock;
    return this.cells.reduce((t, _, i) => t + (this.felled[i] ? 1 : Math.min(1, this.hits[i] / need)), 0) / this.cells.length;
  }

  /** Seconds log `i` takes to go: the last one tips for longer than the rest drop. */
  fallTime(i) {
    return i === this.cells.length - 1 ? TIP_SECONDS : FALL_SECONDS;
  }

  /** The lit log's world cell, or null when none is left. */
  get litCell() {
    return this.active && this.lit < this.cells.length ? this.cells[this.lit] : null;
  }

  /** The lit log's mesh, or null. */
  get litLog() {
    return this.litCell ? this.logs[this.lit] : null;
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

  /** The canopy's top centre, where leaves come off. */
  crownAt(out) {
    const b = this.canopyBox;
    return out.set((b.min.x + b.max.x) / 2, b.max.y - 0.5, (b.min.z + b.max.z) / 2);
  }

  /**
   * One tap on the lit log, `weight` 1, or 2 for a tap on the notch. Returns
   * { ok: false } while swinging or when none is left; otherwise
   * { ok: true, index, hits, need, felled, done, notch }.
   */
  hit(weight = 1) {
    if (!this.active || this.done || this.swing >= 0) return { ok: false };
    const index = this.lit, need = this.hitsPerBlock;
    this.swing = 0;
    this.sway = 0;
    this.bounce = 0;
    this.hits[index] += weight;
    const felled = this.hits[index] >= need;
    if (felled) {
      this.felled[index] = true;
      this.fall[index] = 0;
      this.logs[index].material.transparent = true;
      if (index === this.cells.length - 1) this.stump.visible = true;
      if (index === CANOPY_FALLS_WITH) { this.canopyFall = 0; this.canopy.material.transparent = true; }
      this.lit = index + 1;
      this.crackView.update(null);
    } else {
      this.crackView.update(this.logCentre(index), this.hits[index] / need);
    }
    return { ok: true, index, hits: this.hits[index], need, felled, done: this.done, notch: weight > 1 };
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

  /** The notch sits on the lit log's +z face, and breathes a little so the eye finds it. */
  placeNotch() {
    const lit = this.litCell;
    this.notch.visible = this.frame.visible = !!lit;
    if (!lit) return;
    this.notch.position.set(lit.x + 0.5, lit.y + 0.5, lit.z + 1 + 0.03);
    const k = 1 + 0.07 * Math.sin(this.clock * 6);
    this.notch.scale.set(k, k, 1);
    this.frame.position.set(lit.x + 0.5, lit.y + 0.5, lit.z + 1.03);
    this.frame.scale.setScalar(1 + 0.02 * Math.sin(this.clock * 6));
  }

  update(dt) {
    if (!this.active) return;
    this.clock += dt;
    if (this.swing >= 0) {
      this.swing += dt;
      if (this.swing >= SWING_SECONDS) this.swing = -1;
    }
    const last = this.cells.length - 1;
    for (let i = 0; i < this.fall.length; i++) {
      if (this.fall[i] < 0) continue;
      this.fall[i] = Math.min(this.fallTime(i), this.fall[i] + dt);
      if (i === last) this.tipLog(this.logs[i], this.fall[i], this.cells[i]);
      else this.dropMesh(this.logs[i], this.fall[i], this.logCentre(i).y + 0.5);
    }
    if (this.canopyFall >= 0) {
      this.canopyFall = Math.min(FALL_SECONDS, this.canopyFall + dt);
      this.dropMesh(this.canopy, this.canopyFall, 0);
    } else if (this.sway >= 0) {
      // The canopy rocks across the camera and settles.
      this.sway += dt;
      const k = this.sway / SWAY_SECONDS;
      this.canopy.position.x = k >= 1 ? 0 : SWAY * Math.sin(k * Math.PI * 3) * (1 - k);
      if (k >= 1) this.sway = -1;
    }
    // The lit log squashes a little under the blow.
    const lit = this.litLog;
    if (this.bounce >= 0) {
      this.bounce += dt;
      const k = Math.max(0, 1 - this.bounce / 0.18);
      lit?.scale.set(1 + 0.07 * k, 1 - 0.07 * k, 1 + 0.07 * k);
      if (this.bounce >= 0.18) { this.bounce = -1; lit?.scale.set(1, 1, 1); }
    }
    this.placeNotch();
  }

  /**
   * The last log tips away from the camera about the back edge of its foot
   * (accelerating, like a felled trunk) and lies behind the stump.
   */
  tipLog(m, t, cell) {
    const a = (t / TIP_SECONDS) ** 2 * (Math.PI / 2), sin = Math.sin(a), cos = Math.cos(a);
    m.rotation.x = -a;
    // The pivot is the foot's back edge; the log's centre sits (0, 0.5, 0.5) from it, turned by -a about x.
    m.position.set(cell.x + 0.5, cell.y + 0.5 * cos + 0.5 * sin, cell.z - 0.5 * sin + 0.5 * cos);
  }

  /** A falling mesh drops 1.5 blocks over FALL_SECONDS, fading, then hides. */
  dropMesh(m, t, restY) {
    const k = t / FALL_SECONDS;
    m.position.y = restY - 1.5 * k * k;
    m.material.opacity = 1 - k;
    if (k >= 1) m.visible = false;
  }
}
