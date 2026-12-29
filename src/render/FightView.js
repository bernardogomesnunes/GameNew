import * as THREE from 'three';

/** Every sign, blade and puff of a fight: one InstancedMesh of this many boxes, one draw call, none when there is nothing to show. */
export const FIGHT_POOL = 72;

const WHITE = 0xfff7d8, ORANGE = 0xff8a2a, GOLD = 0xffd873, DUST = 0xc9b48c;
const NONE = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * What a fight shows besides the people in it:
 *
 *   sign    over somebody about to strike: a white star that flashes for a
 *           light blow, an orange "!" that stays for a heavy one. The shapes
 *           differ as well as the colours, for whoever can't tell those apart.
 *   whirl   blades sweeping round you
 *   slam    a ring of dust running out over the ground
 *   streak  what a dash leaves behind
 *
 * Boxes only, drawn flat (no light on them) and not worked out while nothing
 * is going on. Nothing is allocated per frame.
 */
export class FightView {
  constructor(scene, camera) {
    this.camera = camera;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false }), FIGHT_POOL);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.visible = false;
    this.signs = [];    // { p, heavy, age, life }
    this.rings = [];    // { kind, x, y, z, reach, age, life }
    this.streaks = [];  // { x, y, z, yaw, age, life }
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._spin = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._o = new THREE.Vector3();
    this._c = new THREE.Color();
    this.z = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < FIGHT_POOL; i++) { this.mesh.setMatrixAt(i, NONE); this.mesh.setColorAt(i, this._c.set(WHITE)); }
    scene.add(this.mesh);
  }

  /** A sign over `p`, `tall` above their feet, while they wind up. */
  sign(p, heavy, tall = 2.35) { this.signs.push({ p, heavy, tall, age: 0, life: heavy ? 1.4 : 0.32 }); }

  whirl(at, reach, seconds) { this.rings.push({ kind: 'whirl', at, x: at.x, y: at.y + 1, z: at.z, reach, age: 0, life: seconds }); }

  slam(at, reach) { this.rings.push({ kind: 'slam', x: at.x, y: at.y, z: at.z, reach, age: 0, life: 0.5 }); }

  streak(at) { this.streaks.push({ x: at.x, y: at.y + 0.9, z: at.z, age: 0, life: 0.28 }); }

  get busy() { return this.signs.length + this.rings.length + this.streaks.length > 0; }

  put(x, y, z, q, sx, sy, sz, hex) {
    if (this.n >= FIGHT_POOL) return;
    this._m.compose(this._p.set(x, y, z), q, this._s.set(sx, sy, sz));
    this.mesh.setMatrixAt(this.n, this._m);
    this.mesh.setColorAt(this.n, this._c.set(hex));
    this.n++;
  }

  update(dt) {
    if (!this.busy) { this.mesh.visible = false; return; }
    this.n = 0;
    const facing = this.camera.quaternion;
    for (let i = this.signs.length - 1; i >= 0; i--) {
      const s = this.signs[i], p = s.p;
      s.age += dt;
      // Struck out of it, or the blow has come: the sign goes with it.
      if (s.age >= s.life || p.dead || (!p.winding && !(p.biteWind > 0))) { this.signs.splice(i, 1); continue; }
      // Over their head, a little towards you, and always inside the picture: lower, smaller or in from the edge.
      const cam = this.camera.position, dx = cam.x - p.x, dz = cam.z - p.z, far = Math.hypot(dx, dz) || 1;
      const d = Math.max(0.6, far - 0.45), at = this._o.set(p.x + (dx / far) * (far - d), p.y + s.tall, p.z + (dz / far) * (far - d));
      at.sub(cam).applyQuaternion(this._q.copy(facing).invert());
      let size = Math.max(0.3, Math.min(1, d / 3.2));
      if (at.z < -0.3) {
        const high = Math.tan(((this.camera.fov ?? 70) * Math.PI) / 360) * -at.z, wide = high * (this.camera.aspect ?? 1);
        size = Math.min(size, wide * 0.8);
        at.x = Math.max(-wide * 0.8, Math.min(wide * 0.8, at.x));
        at.y = Math.min(at.y, high * 0.55);
      }
      at.applyQuaternion(facing).add(cam);
      const { x, y, z } = at;
      if (s.heavy) {
        const k = (1 + 0.18 * Math.sin(s.age * 18)) * size;
        this._o.set(0, 0.17 * k, 0).applyQuaternion(facing);
        this.put(x + this._o.x, y + this._o.y, z + this._o.z, facing, 0.13 * k, 0.36 * k, 0.02, ORANGE);
        this._o.set(0, -0.14 * k, 0).applyQuaternion(facing);
        this.put(x + this._o.x, y + this._o.y, z + this._o.z, facing, 0.13 * k, 0.13 * k, 0.02, ORANGE);
      } else {
        // A star of two thin bars, opening and shutting.
        const k = Math.sin((s.age / s.life) * Math.PI) * size;
        for (let b = 0; b < 2; b++) {
          this._spin.setFromAxisAngle(this.z, Math.PI / 4 + (b * Math.PI) / 2);
          this._q.copy(facing).multiply(this._spin);
          this.put(x, y, z, this._q, 0.07 * size, 0.62 * k, 0.02, WHITE);
        }
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.life) { this.rings.splice(i, 1); continue; }
      const t = r.age / r.life;
      if (r.kind === 'whirl') {
        // Two arms of blades, twice round, wide in the middle of it.
        const out = 1.1 + 0.9 * Math.sin(t * Math.PI), turn = t * Math.PI * 4;
        for (let b = 0; b < 16; b++) {
          const lag = (b >> 1) * 0.16, a = turn - lag + (b & 1) * Math.PI, thin = 1 - (b >> 1) / 8;
          this._q.setFromEuler(this._e.set(0, -a, 0));
          this.put(r.at.x + Math.cos(a) * out, r.at.y + 1.15, r.at.z + Math.sin(a) * out, this._q, 0.7 * thin, 0.05, 0.3, b < 4 ? WHITE : GOLD);
        }
      } else {
        const out = r.reach * (1 - (1 - t) * (1 - t));
        for (let b = 0; b < 20; b++) {
          const a = (b / 20) * Math.PI * 2 + (b % 3) * 0.06, size = (0.34 - 0.2 * t) * (1 + (b % 4) * 0.16);
          this._q.setFromEuler(this._e.set(a * 3, a, t * 4));
          this.put(r.x + Math.cos(a) * out, r.y + 0.15 + Math.sin(t * Math.PI) * (0.35 + (b % 3) * 0.18), r.z + Math.sin(a) * out, this._q, size, size, size, b % 3 ? DUST : GOLD);
        }
      }
    }
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.age += dt;
      if (s.age >= s.life) { this.streaks.splice(i, 1); continue; }
      const k = 1 - s.age / s.life;
      this.put(s.x, s.y, s.z, facing, 0.5 * k, 0.05, 0.05, GOLD);
      this.put(s.x, s.y - 0.45, s.z, facing, 0.34 * k, 0.04, 0.04, WHITE);
    }
    for (let i = this.n; i < (this.shown ?? 0); i++) this.mesh.setMatrixAt(i, NONE);
    this.shown = this.n;
    this.mesh.count = Math.max(1, this.n);
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
