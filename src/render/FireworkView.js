import * as THREE from 'three';

/**
 * AGE-6: fireworks, drawn as small cubes: a rocket climbing on a tail of
 * sparks, then a burst that opens, hangs and falls. One instanced mesh for
 * all of them, and nothing drawn while the sky is empty.
 */
const MAX = 420, UP = 17, BURST = 54, LIFE = 1.7, TAIL = 0.45, G = 5.5;
/** Two colours to a burst: its heart and its rim. */
export const COLOURS = [[0xff5a4a, 0xffd86a], [0x5ab4ff, 0xe8f6ff], [0x6fe07a, 0xfff0a0], [0xc88aff, 0xffb8e0], [0xffc23a, 0xffffff], [0x48e0d0, 0xff8a5a]];
/** A burst is a ball, a ring, or a fountain that drops. */
const FORMS = ['ball', 'ring', 'willow'];

export class FireworkView {
  constructor(scene, { rand = Math.random } = {}) {
    this.rand = rand;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: false }), MAX);
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // makes the colour buffer before the shader is built
    scene.add(this.mesh);
    this.rockets = [];
    this.sparks = [];
    this.m = new THREE.Matrix4();
    this.c = new THREE.Color();
    this.fade = new THREE.Color(0x40140c);
  }

  /** Sends one up from (x, y, z) to `top` blocks above. `onBurst(at)` is called when it opens. */
  launch(x, y, z, { top = 20, onBurst = null, colour = Math.floor(this.rand() * COLOURS.length), form = FORMS[Math.floor(this.rand() * FORMS.length)] } = {}) {
    if (this.rockets.length >= 5) return false;
    this.rockets.push({ x, y, z, goal: y + Math.max(2, top), dx: (this.rand() - 0.5) * 1.6, dz: (this.rand() - 0.5) * 1.6, colour, form, onBurst, drip: 0 });
    return true;
  }

  spark(x, y, z, vx, vy, vz, hex, life, size, g = G) {
    if (this.sparks.length < MAX - 5) this.sparks.push({ x, y, z, vx, vy, vz, hex, life, age: 0, size, g });
  }

  burst(r) {
    const [heart, rim] = COLOURS[r.colour], turn = this.rand() * Math.PI, lean = (this.rand() - 0.5) * 1.2;
    for (let i = 0; i < BURST; i++) {
      let v;
      if (r.form === 'ring') {
        const a = (i / BURST) * Math.PI * 2, s = i % 3 ? 7.5 : 3.6;
        v = [Math.cos(a) * s, Math.sin(a) * s * Math.sin(lean), Math.sin(a) * s * Math.cos(lean)];
      } else {
        // Evenly over a ball: the golden angle.
        const h = 1 - (2 * (i + 0.5)) / BURST, a = i * 2.39996 + turn, w = Math.sqrt(1 - h * h), s = r.form === 'willow' ? 4.6 : i % 3 ? 7 : 3.8;
        v = [Math.cos(a) * w * s, h * s + (r.form === 'willow' ? 2.5 : 0.8), Math.sin(a) * w * s];
      }
      this.spark(r.x, r.y, r.z, ...v, i % 3 ? rim : heart, LIFE * (r.form === 'willow' ? 1.4 : 1) * (0.8 + this.rand() * 0.35), i % 3 ? 0.3 : 0.42, r.form === 'willow' ? 6.5 : 4);
    }
    r.onBurst?.({ x: r.x, y: r.y, z: r.z });
  }

  get live() { return this.rockets.length + this.sparks.length; }

  update(dt) {
    if (!this.live) { if (this.mesh.visible) { this.mesh.visible = false; this.mesh.count = 0; } return; }
    for (const r of [...this.rockets]) {
      r.y += UP * dt; r.x += r.dx * dt; r.z += r.dz * dt;
      r.drip += dt;
      while (r.drip > 0.03) { r.drip -= 0.03; this.spark(r.x, r.y - 0.4, r.z, (this.rand() - 0.5) * 1.2, -2, (this.rand() - 0.5) * 1.2, 0xffc46a, TAIL, 0.14, 2); }
      if (r.y >= r.goal) { this.rockets.splice(this.rockets.indexOf(r), 1); this.burst(r); }
    }
    let n = 0;
    const drag = Math.exp(-1.5 * dt);
    this.sparks = this.sparks.filter((s) => {
      s.age += dt;
      if (s.age >= s.life) return false;
      s.vx *= drag; s.vz *= drag; s.vy = s.vy * drag - s.g * dt * 0.6;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const k = s.age / s.life, size = s.size * (k < 0.6 ? 1 : (1 - k) / 0.4);
      this.mesh.setMatrixAt(n, this.m.makeScale(size, size, size).setPosition(s.x, s.y, s.z));
      this.mesh.setColorAt(n++, this.c.setHex(s.hex).lerp(this.fade, Math.max(0, k - 0.45) * 1.2));
      return true;
    });
    for (const r of this.rockets) { this.mesh.setMatrixAt(n, this.m.makeScale(0.22, 0.5, 0.22).setPosition(r.x, r.y, r.z)); this.mesh.setColorAt(n++, this.c.setHex(0xfff0c8)); }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  clear() { this.rockets = []; this.sparks = []; }
}
