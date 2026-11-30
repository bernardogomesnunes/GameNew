import * as THREE from 'three';
import { ITEMS_BY_ID, jarOf } from '../config/items.js';
import { FACING_STEP } from '../config/blocks.js';
import { SHELF_LEVEL } from '../duilt/Shelves.js';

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

/**
 * FOOD-6: the jars on a Pantry Shelf are drawn here, a glass box and the food in it. A shelf is 2 blocks
 * wide and 0.45 deep against its back, a jar gets a third of a block, and the two levels stand on the
 * boards at y 0.08 and 0.54 (propShapes shelf_left). `key` is the left half's "x,y,z", `facing` its facing.
 */
export const SHELF_GLASS = { w: 0.26, h: 0.34 }, SHELF_FILL = { w: 0.2, base: 0.03, h: 0.28 };
export const SHELF_FLOORS = [0.08, 0.54];

/** The centre of the footprint of slot `slot` (0 to 11) on the shelf at `key`, and the height it stands at. */
export function shelfSpot(key, facing, slot) {
  const [x, y, z] = key.split(',').map(Number);
  const [fx, fz] = FACING_STEP[facing & 3];
  const rx = fz, rz = -fx; // to the right as you face the shelf
  const along = -0.5 + ((slot % SHELF_LEVEL) + 0.5) / 3;
  const back = -0.275;
  return { x: x + 0.5 + rx * along + fx * back, y: y + SHELF_FLOORS[Math.floor(slot / SHELF_LEVEL)], z: z + 0.5 + rz * along + fz * back };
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
    // The glass of jars on shelves: a pale see-through box each.
    this.glassMaterial = new THREE.MeshLambertMaterial({ color: 0xcfe6d8, transparent: true, opacity: 0.4, depthWrite: false });
    this.glass = new THREE.InstancedMesh(this.geometry, this.glassMaterial, MAX);
    this.glass.count = 0;
    this.glass.frustumCulled = false;
    scene.add(this.glass);
    this.last = -Infinity;
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
  }

  /** Once a frame: every 250 ms, lay out the filled jars near `player` (anything with x and z). */
  update(jars, player, now = performance.now(), shelves = null) {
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
    // FOOD-6: jars on shelves.
    let g = 0;
    for (const [key, shelf] of shelves?.map ?? []) {
      const [x, , z] = key.split(',').map(Number);
      if (player && (x + 0.5 - player.x) ** 2 + (z + 0.5 - player.z) ** 2 > NEAR * NEAR) continue;
      shelf.slots.forEach((s, i) => {
        if (!s || g >= MAX) return;
        const at = shelfSpot(key, shelf.facing, i);
        this.matrix.makeScale(SHELF_GLASS.w, SHELF_GLASS.h, SHELF_GLASS.w).setPosition(at.x, at.y + SHELF_GLASS.h / 2, at.z);
        this.glass.setMatrixAt(g++, this.matrix);
        const bad = s.rotten > 0, portions = bad ? s.rotten : jarOf(s.id) ? s.count : 0;
        if (portions <= 0 || n >= MAX) return;
        const h = SHELF_FILL.h * Math.min(4, portions) / 4;
        this.matrix.makeScale(SHELF_FILL.w, h, SHELF_FILL.w).setPosition(at.x, at.y + SHELF_FILL.base + h / 2, at.z);
        m.setMatrixAt(n, this.matrix);
        m.setColorAt(n, this.color.setHex(bad ? ITEMS_BY_ID.get('rotten_food').color : (ITEMS_BY_ID.get(jarOf(s.id))?.color ?? 0xcccccc)));
        n++;
      });
    }
    this.glass.count = g;
    this.glass.instanceMatrix.needsUpdate = true;
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.scene.remove(this.glass);
    this.mesh.dispose?.();
    this.glass.dispose?.();
    this.glassMaterial.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
