import * as THREE from 'three';
import { LICHEN_STONE, lightOf } from '../config/blocks.js';

/**
 * The lichen of the deep, seen from far off (UNDER-1). The fog down there
 * hides a gallery's far wall, and these small lights show through it: they
 * are what tells you how far away that wall is. One batch of points, for the
 * lichen the world already keeps with its lights.
 */
const MAX = 420, LOOK_MS = 400;
const LICHEN = lightOf(LICHEN_STONE);

export class DeepView {
  constructor(scene) {
    this.scene = scene;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    geo.setDrawRange(0, 0);
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0x7fe8cf, size: 1.1, sizeAttenuation: true, map: dot(), transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.points.visible = false;
    this.looked = -Infinity;
    scene.add(this.points);
  }

  /** `deep` 0..1 is how far under you are; `reach` how far the rock is drawn, past which nothing would hide them. */
  update(world, at, { deep = 0, reach = 96, now = performance.now() } = {}) {
    this.points.visible = deep > 0.02;
    if (!this.points.visible) return;
    this.points.material.opacity = 0.55 * deep;
    if (now - this.looked < LOOK_MS) return;
    this.looked = now;
    const geo = this.points.geometry, pos = geo.attributes.position;
    let n = 0;
    for (const e of world.lights.values()) {
      if (n >= MAX) break;
      if (e.light !== LICHEN) continue;
      const dx = e.x - at.x, dz = e.z - at.z;
      if (dx * dx + dz * dz > reach * reach) continue;
      pos.setXYZ(n++, e.x + 0.5, e.y + 0.5, e.z + 0.5);
    }
    geo.setDrawRange(0, n);
    pos.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.points.material.map.dispose();
    this.points.material.dispose();
  }
}

/** A soft round dot, made in code so it needs no canvas. */
function dot() {
  const N = 32, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2), i = (y * N + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255;
    data[i + 3] = Math.round(Math.max(0, 1 - r) ** 1.6 * 255);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.needsUpdate = true;
  return t;
}
