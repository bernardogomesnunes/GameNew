import * as THREE from 'three';

/**
 * The steam over a Rainbow Spring and the geyser beside it (LAND-3): cubes, as
 * the smoke of a chimney is. Where each one is follows from the clock alone, so
 * nothing is kept from frame to frame. Two draws, and none away from a spring.
 */
const DROPS = 130, PUFFS = 34;
/** How high the water goes, and how long one drop takes up and down. */
export const COLUMN = 20;
const FLIGHT = 1.9;

const part = (n, salt) => { const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };
const clamp = (v) => Math.max(0, Math.min(1, v));

export class GeyserView {
  constructor(scene) {
    this.scene = scene;
    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.water = new THREE.InstancedMesh(this.box, new THREE.MeshBasicMaterial({ color: 0xdff4fb, transparent: true, opacity: 0.82, depthWrite: true }), DROPS);
    this.steam = new THREE.InstancedMesh(this.box, new THREE.MeshBasicMaterial({ color: 0xf4f7f8, transparent: true, opacity: 0.17, depthWrite: false }), PUFFS);
    for (const m of [this.water, this.steam]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
    this.at = new THREE.Object3D();
    this.day = new THREE.Color();
  }

  /**
   * @param s null away from a spring, or { x, z, y, vent: { x, z, y } or null, power, wide }: its
   *   pool's middle and surface, its geyser, and how hard that blows, 0 to 1
   * @param light 0 in the dead of night, 1 by day
   */
  update(s, now = performance.now() / 1000, light = 1) {
    this.water.visible = !!s && s.power > 0.02;
    this.steam.visible = !!s;
    if (!s) return;
    const { at } = this, dim = 0.35 + 0.65 * light;
    this.steam.material.color.setRGB(0.95 * dim, 0.97 * dim, 0.98 * dim);
    this.water.material.color.setRGB(0.82 * dim, 0.94 * dim, dim);
    if (this.water.visible) {
      const { x, y, z } = s.vent;
      for (let k = 0; k < DROPS; k++) {
        const run = now / FLIGHT + part(k, 1), turn = Math.floor(run), p = run - turn, a = part(k + turn * 7, 2) * Math.PI * 2;
        // Up in a tight column, over at the top, and down in a wide veil.
        const core = k < DROPS * 0.55, high = COLUMN * s.power * (core ? 0.75 + 0.27 * part(k + turn, 3) : 0.35 + 0.6 * part(k + turn, 3));
        const out = core ? 0.16 + 0.5 * p * p : (0.5 + 2.6 * part(k + turn, 4)) * p * p;
        at.position.set(x + 0.5 + Math.cos(a) * out, y + high * (1 - (2 * p - 1) ** 2), z + 0.5 + Math.sin(a) * out);
        const size = (core ? 0.62 : 0.3) * (0.7 + 0.6 * part(k, 5)) * (p < 0.08 ? p / 0.08 : 1);
        at.scale.set(size, size * (core && p < 0.4 ? 2.2 : 1), size);
        at.rotation.set(0, a, 0);
        at.updateMatrix();
        this.water.setMatrixAt(k, at.matrix);
      }
      this.water.instanceMatrix.needsUpdate = true;
    }
    for (let k = 0; k < PUFFS; k++) {
      const cloud = k >= 22 && !!s.vent, run = now / (cloud ? 5 : 8) + part(k, 6), turn = Math.floor(run), p = run - turn, a = part(k + turn * 5, 7) * Math.PI * 2;
      let size = (0.6 + 1.8 * p) * Math.min(1, p * 5) * clamp((1 - p) * 3);
      if (cloud) {
        // Over the vent: a wisp while it sleeps, a cloud at the top of the column while it blows.
        const power = s.power, r = 0.3 + 2.4 * p * power;
        size *= 0.45 + 2.3 * power;
        at.position.set(s.vent.x + 0.5 + Math.cos(a) * r + p * 1.4, s.vent.y + power * COLUMN * 0.82 + p * (2 + 4 * power), s.vent.z + 0.5 + Math.sin(a) * r);
      } else {
        const r = Math.sqrt(part(k + turn * 3, 8)) * 8 * (s.wide ?? 1);
        at.position.set(s.x + Math.cos(a) * r + p * 1.6, s.y + 0.2 + p * 3.6, s.z + Math.sin(a) * r);
      }
      at.scale.setScalar(Math.max(0.001, size));
      at.rotation.set(p * 0.7 + k, p + k * 0.7, 0);
      at.updateMatrix();
      this.steam.setMatrixAt(k, at.matrix);
    }
    this.steam.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const m of [this.water, this.steam]) { this.scene.remove(m); m.material.dispose(); m.dispose(); }
    this.box.dispose();
  }
}
