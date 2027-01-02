import * as THREE from 'three';
import { GOD, MOVES, RING } from '../config/godFight.js';
import { SLAB_SIZE, slabMiddle } from '../world/cubeFloor.js';

/**
 * END-1: everything of the god's fight that is not a person or a block: the
 * marks on the floor before a blow, the wave of a slam, what falls from the
 * roof, the cracks of the last stage, the ball of light, slabs on their way
 * down. Square pieces only. Two instanced meshes: flat ones that shine
 * (marks, light) and solid ones with a pixel to every sixteenth of a block.
 */
const FLAT = 1500, SOLID = 640, BITS = 260;
const LOOKS = {
  dark_god: { mark: 0xff7a1e, lit: 0xffc04a, rock: [0x3a3444, 0x2a2533, 0x4a4258], hot: 0xb06cff, slab: [0x39343f, 0x1f1b27], light: 0xb06cff },
  keeper: { mark: 0xff7a1e, lit: 0xffc04a, rock: [0x747b85, 0x565c66, 0x8f96a0], hot: 0x5fe0c4, slab: [0x747b85, 0x565c66], light: 0x5fe0c4 }, // END-3
  sky_king: { mark: 0xff7a1e, lit: 0xffc04a, rock: [0xe9e3d3, 0xd8cfb8, 0xf6f1e4], hot: 0xffe08a, slab: [0xe6e0d2, 0xcfd9e6], light: 0xfff0b8 }, // PLAY-47
  white_god: { mark: 0xff7a1e, lit: 0xffc04a, rock: [0xe9e3d3, 0xd8cfb8, 0xf6f1e4], hot: 0xffe08a, slab: [0xe6e0d2, 0xcfd9e6], light: 0xfff0b8 },
};

/** Stone in pixels: grey, that the pieces' own colours are multiplied by. */
export function stoneTile() {
  const N = 16, data = new Uint8Array(N * N * 4), tone = [176, 204, 226, 244, 255];
  let seed = 23;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const v = new Uint8Array(N * N).fill(2);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(next() * N), y = Math.floor(next() * N), w = 1 + Math.floor(next() * 3), t = [0, 1, 1, 3, 3, 4][Math.floor(next() * 6)];
    for (let k = 0; k < w; k++) v[y * N + (x + k) % N] = t;
  }
  v.forEach((t, i) => { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = tone[t]; data[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(data, N, N);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** The cracks over a slab about to go: [x, z, width, depth] from its middle. */
const CRACKS = [[-0.9, -0.3, 1.5, 0.12], [-0.2, 0.35, 0.12, 1.3], [0.5, 0.9, 1.4, 0.12], [1.15, 0.2, 0.12, 1.4], [0.3, -0.9, 0.12, 1.2], [-1.2, 1.1, 0.9, 0.12], [1.3, -1.2, 0.9, 0.12]];

export class GodView {
  constructor(scene) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    this.flat = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.86, depthWrite: false }), FLAT);
    this.solid = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ map: stoneTile() }), SOLID);
    this.group = new THREE.Group();
    this.c = new THREE.Color();
    for (const [mesh, n] of [[this.flat, FLAT], [this.solid, SOLID]]) {
      mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, this.c.set(0xffffff));
      mesh.userData.max = n;
      this.group.add(mesh);
    }
    scene.add(this.group);
    this.scene = scene;
    this.bits = [];   // pieces flying: { x, y, z, vx, vy, vz, s, hex, age, life, shine }
    this.slabs = [];  // slabs falling: { x, z, y, v, i }
    this.bursts = []; // what a blow leaves standing for a moment: { how, x, z, a, long, wide, r, age, life }
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.now = 0;
  }

  dispose() {
    this.scene.remove(this.group);
    this.flat.geometry.dispose(); this.flat.material.dispose(); this.solid.material.map.dispose(); this.solid.material.dispose();
    this.flat.dispose(); this.solid.dispose();
  }

  put(mesh, x, y, z, sx, sy, sz, hex, rx = 0, ry = 0, rz = 0, k = 1) {
    if (mesh.count >= mesh.userData.max) return;
    this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ'));
    mesh.setMatrixAt(mesh.count, this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sx, sy, sz)));
    mesh.setColorAt(mesh.count, this.c.set(hex).multiplyScalar(k));
    mesh.count++;
  }

  // ---- what happens once ------------------------------------------------------

  /** `n` pieces thrown up from (x, y, z). */
  burst(x, y, z, n, { hex = null, speed = 5, up = 6, size = 0.32, shine = false, wide = 0.6 } = {}) {
    const rock = this.look?.rock ?? [0x888888];
    for (let i = 0; i < n && this.bits.length < BITS; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
      this.bits.push({ x: x + Math.sin(a) * wide, y: y + Math.random() * 0.4, z: z + Math.cos(a) * wide, vx: Math.sin(a) * v, vy: up * (0.4 + Math.random() * 0.8), vz: Math.cos(a) * v, s: size * (0.5 + Math.random()), hex: hex ?? rock[i % rock.length], turn: Math.random() * 6, age: 0, life: 0.7 + Math.random() * 0.6, shine });
    }
  }

  /** Slab `i` falls away. */
  slab(i, site) {
    const at = slabMiddle(i);
    this.slabs.push({ x: site.x + at.x, z: site.z + at.z, y: site.y, v: -0.5, i, tip: (Math.random() - 0.5) * 0.5, roll: (Math.random() - 0.5) * 0.5, age: 0 });
  }

  /** A pillar comes down, from the roof to the floor. */
  pillar(x, z, y, tall, ux, uz) {
    for (let h = 0; h < tall && this.bits.length < BITS; h += 0.9) {
      this.bits.push({ x: x + 0.5, y: y + h, z: z + 0.5, vx: ux * (1 + h * 0.12) + Math.random() - 0.5, vy: Math.random() * 2, vz: uz * (1 + h * 0.12) + Math.random() - 0.5, s: 0.95, hex: this.look.rock[Math.floor(h) % 3], turn: Math.random() * 6, age: 0, life: 2.4, shine: false });
    }
    this.burst(x + 0.5, y, z + 0.5, 24, { speed: 7, up: 7, size: 0.45 });
  }

  strike(b) { this.bursts.push({ ...b, age: 0, life: 0.55 }); }

  // ---- every frame ---------------------------------------------------------------

  update(fight, p, dt) {
    const { flat, solid } = this;
    flat.count = 0; solid.count = 0;
    this.now += dt;
    this.look = LOOKS[fight.kind];
    const L = this.look, y = fight.y, dark = fight.kind !== 'white_god' && fight.kind !== 'sky_king', now = this.now, blink = 0.75 + 0.25 * Math.sin(now * 16);

    for (const c of fight.floor.cracking) {
      if (c.t > c.of) continue;
      const m = slabMiddle(c.i), k = 1 - c.t / c.of, x = fight.site.x + m.x, z = fight.site.z + m.z, shake = k * 0.05 * Math.sin(now * 40 + c.i);
      for (let i = 0; i < CRACKS.length; i++) if (i / CRACKS.length < k * 1.6) this.put(flat, x + CRACKS[i][0] + shake, y + 0.03, z + CRACKS[i][1], CRACKS[i][2], 0.03, CRACKS[i][3], 0x0c0910);
      const w = SLAB_SIZE - 0.3, hex = k > 0.5 ? L.mark : L.lit;
      for (const [ox, oz, sx, sz] of [[0, -w / 2, w, 0.16], [0, w / 2, w, 0.16], [-w / 2, 0, 0.16, w], [w / 2, 0, 0.16, w]]) this.put(flat, x + ox, y + 0.04, z + oz, sx, 0.03, sz, hex, 0, 0, 0, blink);
    }

    for (const s of fight.drops) {
      const k = 1 - s.t / s.of;
      this.circle(fight, s.x, s.z, s.r, k, blink);
      if (s.how !== 'stone' || s.t > 0.55) continue;
      const f = s.t / 0.55, h = f * 30;
      if (dark) {
        this.put(solid, s.x, y + 0.9 + h, s.z, 1.9, 1.7, 1.8, L.rock[0], now * 3, now * 2, 0);
        this.put(solid, s.x + 0.5, y + 1.7 + h, s.z - 0.3, 1.1, 1, 1.2, L.rock[2], now * 3, now * 2, 0);
        this.put(solid, s.x - 0.7, y + 0.6 + h, s.z + 0.5, 0.9, 1, 0.9, L.rock[1], now * 3, now * 2, 0);
      } else this.put(flat, s.x, y + 17, s.z, 0.15 + (1 - f) * 0.35, 34, 0.15 + (1 - f) * 0.35, L.light);
    }

    for (const r of fight.rings) {
      if (r.wait > 0) continue;
      const n = Math.min(110, Math.round((r.r * Math.PI * 2) / 0.95)), fade = Math.min(1, (RING.to - r.r) / 4);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x = r.x + Math.sin(a) * r.r, z = r.z + Math.cos(a) * r.r;
        if (!fight.floor.solid(x - fight.site.x, z - fight.site.z)) continue;
        const h = (0.75 + 0.25 * Math.sin(i * 2.7 + now * 9)) * fade;
        this.put(solid, x, y + h / 2 - 0.05, z, 0.82, h, 0.7, L.rock[i % 3], -0.25, a, 0);
        this.put(flat, x, y + h + 0.02, z, 0.8, 0.09, 0.62, L.hot, -0.25, a, 0);
      }
    }

    for (const b of fight.beams) {
      const k = 1 - b.t / b.of, ux = Math.sin(b.a), uz = Math.cos(b.a);
      for (let d = 1.5; d < b.long; d++) {
        const x = b.x + ux * d, z = b.z + uz * d;
        if (!fight.floor.solid(x - fight.site.x, z - fight.site.z)) continue;
        this.put(flat, x, y + 0.05, z, b.wide, 0.04, 0.9, d / b.long < k * 1.15 ? L.mark : L.lit, 0, b.a, 0, d / b.long < k * 1.15 ? blink : 0.55);
      }
    }

    for (const b of fight.balls) this.ball(b, L, now, y);
    if (p && !p.dead) this.round(fight, p, L, now, dark);
    this.last(dt, y, L, dark, fight);

    for (const mesh of [flat, solid]) {
      const n = mesh.count;
      mesh.visible = n > 0;
      if (!n) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  /** A round mark, a plate to every block: the rim at once, the middle filling outwards till the blow lands. */
  circle(fight, x, z, r, k, blink) {
    const L = this.look, y = fight.y;
    for (let bx = Math.floor(x - r); bx <= x + r; bx++) for (let bz = Math.floor(z - r); bz <= z + r; bz++) {
      const cx = bx + 0.5, cz = bz + 0.5, d = Math.hypot(cx - x, cz - z);
      if (d > r + 0.1 || !fight.floor.solid(cx - fight.site.x, cz - fight.site.z)) continue;
      const rim = d > r - 0.95, full = d < r * k;
      this.put(this.flat, cx, y + 0.05, cz, 0.92, 0.04, 0.92, rim || full ? L.mark : L.lit, 0, 0, 0, rim ? blink : full ? 0.9 : 0.4);
    }
  }

  ball(b, L, now, y) {
    const beat = 1 + 0.12 * Math.sin(now * 14), hex = b.back ? 0x9fe8ff : 0xffe9a0;
    this.put(this.flat, b.x, b.y, b.z, 0.85 * beat, 0.85 * beat, 0.85 * beat, 0xffffff, now * 2, now * 3, 0);
    this.put(this.flat, b.x, b.y, b.z, 1.15 * beat, 1.15 * beat, 1.15 * beat, hex, now * 1.3 + 0.7, now * 2 + 0.7, 0);
    for (let i = 0; i < 6; i++) {
      const a = now * 5 + (i * Math.PI) / 3;
      this.put(this.flat, b.x + Math.cos(a) * 1.05, b.y + Math.sin(a * 1.4) * 0.6, b.z + Math.sin(a) * 1.05, 0.2, 0.2, 0.2, hex, a, a, 0);
    }
    for (let i = 1; i < 6; i++) this.put(this.flat, b.x - b.vx * i * 0.42, b.y, b.z - b.vz * i * 0.42, 0.6 - i * 0.09, 0.6 - i * 0.09, 0.6 - i * 0.09, hex, now * 2 + i, 0, 0, 1 - i * 0.12);
    // Its light on the floor, so you see how near it is.
    this.put(this.flat, b.x, y + 0.05, b.z, 1.3, 0.03, 1.3, L.lit, 0, 0, 0, 0.7);
  }

  /** What goes round him: a ring of stones nothing gets through, or the stars of a stunned head. */
  round(fight, p, L, now, dark) {
    const tall = 3.2 * (fight.size ?? GOD.size), wild = fight.stage * 0.5;
    // A wheel of shards behind his head, that opens wider and turns faster as he is hurt.
    const bx = p.x - Math.sin(p.facing) * 0.75, bz = p.z - Math.cos(p.facing) * 0.75, cos = Math.cos(p.facing), sin = Math.sin(p.facing), still = fight.mood === 'stun';
    for (let i = 0; i < 10; i++) {
      const a = (still ? 0 : now * (0.5 + wild)) + (i * Math.PI) / 5, r = (i % 2 ? 1.75 : 1.4) + wild * 0.5, up = p.y + tall * 0.84 + Math.cos(a) * r, side = Math.sin(a) * r;
      this.put(i % 2 ? this.flat : this.solid, bx + cos * side, up, bz - sin * side, 0.3, i % 2 ? 0.75 : 0.55, 0.2, i % 2 ? L.hot : L.rock[0], 0, p.facing, -a);
    }
    if (fight.mood === 'change' || fight.mood === 'wake') {
      for (let i = 0; i < 12; i++) {
        const a = now * 1.8 + (i * Math.PI) / 6, h = 0.7 + (i % 3) * 1.4 + Math.sin(now * 2 + i) * 0.25, r = 2.5;
        this.put(this.solid, p.x + Math.sin(a) * r, p.y + h, p.z + Math.cos(a) * r, 0.62, 0.62, 0.62, L.rock[i % 3], a, a * 1.4, 0);
        this.put(this.flat, p.x + Math.sin(a) * r, p.y + h + 0.36, p.z + Math.cos(a) * r, 0.5, 0.08, 0.5, L.hot, 0, a * 1.4, 0);
      }
      if (fight.mood === 'change') this.put(this.flat, p.x, p.y + 18, p.z, 1.6, 36, 1.6, L.light, 0, now, 0, dark ? 0.7 : 1);
    } else if (fight.mood === 'stun') {
      for (let i = 0; i < 6; i++) { const a = now * 4 + (i * Math.PI) / 3; this.put(this.flat, p.x + Math.sin(a) * 0.95, p.y + tall + 0.15 + Math.sin(a * 2) * 0.1, p.z + Math.cos(a) * 0.95, 0.24, 0.24, 0.24, 0xffe08a, a, a, 0); }
    } else if (fight.mood === 'charge') {
      // Where he will run, and how far.
      const m = MOVES.charge, k = 1 - fight.t / m.wind;
      for (let d = 2; d < 20; d += 1.6) {
        const x = p.x + Math.sin(p.facing) * d, z = p.z + Math.cos(p.facing) * d;
        if (!fight.floor.solid(x - fight.site.x, z - fight.site.z)) break;
        for (const s of [-1, 1]) this.put(this.flat, x + Math.cos(p.facing) * 0.55 * s, fight.y + 0.05, z - Math.sin(p.facing) * 0.55 * s, 1.5, 0.04, 0.4, d / 20 < k ? L.mark : L.lit, 0, p.facing + s * 0.7, 0, d / 20 < k ? 1 : 0.5);
      }
    }
  }

  last(dt, y, L, dark, fight) {
    this.bursts = this.bursts.filter((b) => {
      b.age += dt;
      const t = b.age / b.life;
      if (t >= 1) return false;
      const up = Math.min(1, t * 6) * (t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1);
      if (b.how === 'light') this.put(this.flat, b.x, y + 17, b.z, b.r * 0.9 * (1 - t), 34, b.r * 0.9 * (1 - t), L.light, 0, 0.785, 0);
      else for (let d = 1.5; d < b.long; d += 1.05) {
        const x = b.x + Math.sin(b.a) * d, z = b.z + Math.cos(b.a) * d, h = (1.5 + ((d * 7) % 3) * 0.5) * up;
        if (!fight.floor.solid(x - fight.site.x, z - fight.site.z)) continue;
        if (dark) {
          this.put(this.solid, x, y + h / 2 - 0.1, z, 0.8, h, 0.8, L.rock[Math.floor(d) % 3], 0, b.a + 0.785, 0);
          this.put(this.solid, x, y + h * 1.1, z, 0.42, h * 0.45, 0.42, L.rock[2], 0, b.a + 0.785, 0);
          this.put(this.flat, x, y + h * 1.33, z, 0.2, 0.25 * up, 0.2, L.hot, 0, b.a + 0.785, 0);
        } else this.put(this.flat, x, y + h, z, b.wide * 0.4, h * 2, 1, L.light, 0, b.a, 0);
      }
      return true;
    });
    this.slabs = this.slabs.filter((s) => {
      s.age += dt; s.v -= 22 * dt; s.y += s.v * dt;
      this.put(this.solid, s.x, s.y, s.z, 3.94, 1.96, 3.94, L.slab[(s.i ^ (s.i / 25 | 0)) & 1], s.tip * s.age, 0, s.roll * s.age);
      return s.age < 1.7;
    });
    this.bits = this.bits.filter((b) => {
      b.age += dt; b.vy -= 22 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < y + b.s / 2 && b.vy < 0 && fight.floor.solid(b.x - fight.site.x, b.z - fight.site.z)) { b.y = y + b.s / 2; b.vy *= -0.25; b.vx *= 0.5; b.vz *= 0.5; }
      const k = Math.min(1, (b.life - b.age) * 3);
      if (k > 0) this.put(b.shine ? this.flat : this.solid, b.x, b.y, b.z, b.s * k, b.s * k, b.s * k, b.hex, b.turn + b.age * 3, b.turn, 0);
      return b.age < b.life;
    });
  }

  get busy() { return this.bits.length + this.slabs.length + this.bursts.length > 0; }
}
