import * as THREE from 'three';

/** Pool size: one InstancedMesh of this many unit cubes, one draw call. */
export const POOL = 48;

/**
 * Per-event feedback (spec section 1): particles, flash, shake, sound, haptic.
 *
 * | fx    | cubes | flash       | shake          | sound       | haptic        |
 * | chip  | 6     | 0.6, 90 ms  | 0.03, 120 ms   | dig         | 12            |
 * | crack | 14    | 0.9, 120 ms | 0.06, 180 ms   | break       | 25            |
 * | pop   | 8 up  | none        | none           | click       | 10            |
 * | miss  | 3 grey| none        | none           | swing       | none          |
 * | spark | 1 up  | none        | none           | none        | none          |
 * | glow  | 20 gold| 0.5, 300ms | none           | chime       | [20, 40, 20]  |
 *
 * `sound` is the Sound.js instance, `haptics()` says whether the settings
 * toggle is on, `reduceMotion()` turns shake off. Nothing is allocated per
 * frame: particles live in typed arrays and one reused matrix.
 */
export const FX = {
  chip: { cubes: 6, flash: [0.6, 0.09], shake: [0.03, 0.12], sound: 'dig', haptic: 12 },
  crack: { cubes: 14, big: true, flash: [0.9, 0.12], shake: [0.06, 0.18], sound: 'break', haptic: 25 },
  pop: { cubes: 8, up: true, sound: 'click', haptic: 10 },
  spark: { cubes: 1, up: true },
  miss: { cubes: 3, color: 0x888888, sound: 'swing' },
  glow: { cubes: 20, color: 0xffd34a, flash: [0.5, 0.3], sound: 'chime', haptic: [20, 40, 20], whole: true },
};

const GRAVITY = 9;
const LIFE = 0.75; // exact in a Float32Array

export class HitFx {
  constructor({ group, camera, sound = null, haptics = () => true, reduceMotion = () => false, vibrate = null }) {
    this.group = group;
    this.camera = camera;
    this.sound = sound;
    this.haptics = haptics;
    this.reduceMotion = reduceMotion;
    this.vibrate = vibrate ?? ((ms) => { try { globalThis.navigator?.vibrate?.(ms); } catch { /* no vibration on this phone */ } });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), POOL);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = POOL;
    this.pos = new Float32Array(POOL * 3);
    this.vel = new Float32Array(POOL * 3);
    this.age = new Float32Array(POOL).fill(LIFE); // age >= LIFE: free
    this.size = new Float32Array(POOL);
    this.spin = new Float32Array(POOL * 3); // turns a second about x, y, z: a chip tumbles as it flies
    this.e = new THREE.Euler();
    this.next = 0;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.s = new THREE.Vector3();
    this.p = new THREE.Vector3();
    this.c = new THREE.Color();
    this.flashes = []; // { mesh, level, left, total }
    this.shakeAmp = 0;
    this.shakeLeft = 0;
    this.shakeTotal = 0;
    this.offset = new THREE.Vector3();
    this.group.add(this.mesh);
    for (let i = 0; i < POOL; i++) { this.hide(i); this.mesh.setColorAt(i, this.c.set(0xffffff)); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  hide(i) {
    this.m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(i, this.m);
  }

  /** Plays one hit event: { fx, at, color, sound, mesh?, silent?, scale? }. Unknown fx is ignored. */
  play(ev) {
    const fx = FX[ev?.fx];
    if (!fx) return false;
    const color = fx.color ?? ev.color ?? 0xcccccc;
    for (let n = 0; n < fx.cubes; n++) this.spawn(ev.at, color, fx.up, (fx.big && n % 3 === 0 ? 1.8 : 1) * (ev.scale ?? 1));
    if (fx.flash && ev.mesh?.material?.emissive) this.flashes.push({ mesh: ev.mesh, level: fx.flash[0], left: fx.flash[1], total: fx.flash[1] });
    if (fx.shake && !this.reduceMotion()) { this.shakeAmp = fx.shake[0]; this.shakeLeft = this.shakeTotal = fx.shake[1]; }
    if (ev.silent) return true; // an extra burst on top of a hit that already sounded
    this.sound?.[fx.sound]?.(ev.sound);
    if (fx.haptic && this.haptics()) this.vibrate(fx.haptic);
    return true;
  }

  spawn(at, color, up, big = 1) {
    const i = this.next;
    this.next = (this.next + 1) % POOL;
    const r = () => Math.random() - 0.5;
    this.pos.set([at.x, at.y, at.z], i * 3);
    this.vel.set([r() * 3, up ? 2.5 + Math.random() * 2 : 1 + Math.random() * 2.5, r() * 3], i * 3);
    this.age[i] = 0;
    this.size[i] = (0.06 + Math.random() * 0.07) * big;
    this.spin.set([r() * 18, r() * 18, r() * 18], i * 3);
    // No two chips the same shade: broken stone and bark show light and dark sides.
    this.mesh.setColorAt(i, this.c.set(color).multiplyScalar(0.72 + Math.random() * 0.5));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** Number of particles in flight. */
  get live() {
    let n = 0;
    for (let i = 0; i < POOL; i++) if (this.age[i] < LIFE) n++;
    return n;
  }

  update(dt) {
    for (let i = 0; i < POOL; i++) {
      if (this.age[i] >= LIFE) continue;
      this.age[i] += dt;
      if (this.age[i] >= LIFE) { this.hide(i); continue; }
      const k = i * 3;
      this.vel[k + 1] -= GRAVITY * dt;
      for (let a = 0; a < 3; a++) this.pos[k + a] += this.vel[k + a] * dt;
      const fade = 1 - this.age[i] / LIFE;
      this.p.set(this.pos[k], this.pos[k + 1], this.pos[k + 2]);
      this.s.setScalar(this.size[i] * Math.min(1, fade * 2.5)); // whole while it flies, gone at the end
      this.q.setFromEuler(this.e.set(this.spin[k] * this.age[i], this.spin[k + 1] * this.age[i], this.spin[k + 2] * this.age[i]));
      this.m.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.left -= dt;
      const on = f.left > 0;
      f.mesh.material.emissive.setScalar(on ? f.level * (f.left / f.total) : 0);
      if (!on) this.flashes.splice(i, 1);
    }
    // Shake: subtract last frame's offset, add this frame's.
    this.camera.position.sub(this.offset);
    if (this.shakeLeft > 0) {
      this.shakeLeft = Math.max(0, this.shakeLeft - dt);
      const a = this.shakeAmp * (this.shakeLeft / this.shakeTotal);
      this.offset.set((Math.random() - 0.5) * 2 * a, (Math.random() - 0.5) * 2 * a, 0);
    } else this.offset.set(0, 0, 0);
    this.camera.position.add(this.offset);
  }

  /** Takes the shake back off the camera, frees the pool's geometry and material. */
  dispose() {
    this.camera.position.sub(this.offset);
    this.offset.set(0, 0, 0);
    for (const f of this.flashes) f.mesh.material?.emissive?.setScalar(0);
    this.flashes.length = 0;
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose?.();
    this.mesh.removeFromParent();
  }
}
