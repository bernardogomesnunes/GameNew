import * as THREE from 'three';
import { ITEMS_BY_ID } from '../config/items.js';

/**
 * FOOD-5: the food inside placed Glass Jars. One InstancedMesh of boxes, each in the food's item
 * colour and `portions / 4` of the jar's inner height, drawn between the glass posts of the `jar`
 * block shape (world/propShapes.js). It shows jars within NEAR blocks of the player, up to MAX,
 * and lays them out again four times a second, which is how a fill, a break or a spoil shows up.
 * FOOD-6 draws jars on Pantry Shelves with the same view.
 */
export const NEAR = 48;
export const MAX = 1024;
/** The food fills 0.32 of the cell across, from the base (0.05) up to 0.55 high at 4 portions. */
export const FILL_WIDTH = 0.32, FILL_BASE = 0.05, FILL_HEIGHT = 0.55;

/** Where a jar's food sits: the centre and size of its box in world space. `at` is the jar's cell. */
export function contentsBox(at, portions) {
  const h = FILL_HEIGHT * Math.min(4, Math.max(0, portions)) / 4;
  return { x: at.x + 0.5, y: at.y + FILL_BASE + h / 2, z: at.z + 0.5, w: FILL_WIDTH, h };
}

export class JarView {
  constructor(scene) {
    this.scene = scene;
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.material = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.last = -Infinity;
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
  }

  /** Once a frame: every 250 ms, lay out the filled jars near `player` (anything with x and z). */
  update(jars, player, now = performance.now()) {
    if (now - this.last < 250) return;
    this.last = now;
    const m = this.mesh;
    let n = 0;
    for (const [key, rec] of jars?.map ?? []) {
      if (n >= MAX) break;
      const bad = rec.rotten > 0 && !rec.food;
      if (!bad && (!rec.food || rec.portions <= 0)) continue;
      const [x, y, z] = key.split(',').map(Number);
      if (player && (x + 0.5 - player.x) ** 2 + (z + 0.5 - player.z) ** 2 > NEAR * NEAR) continue;
      const b = contentsBox({ x, y, z }, bad ? rec.rotten : rec.portions);
      this.matrix.makeScale(b.w, b.h, b.w).setPosition(b.x, b.y, b.z);
      m.setMatrixAt(n, this.matrix);
      m.setColorAt(n, this.color.setHex(bad ? ITEMS_BY_ID.get('rotten_food').color : (ITEMS_BY_ID.get(rec.food)?.color ?? 0xcccccc)));
      n++;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.dispose?.();
    this.geometry.dispose();
    this.material.dispose();
  }
}
