import * as THREE from 'three';
import { TILES } from '../config/deepFloors.js';
import { stoneTile } from './GodView.js';

/**
 * END-3: what moves on a floor under the library and is no block: the spikes,
 * the cracks in a tile about to fall, the light of the stones you follow, the
 * dust where somebody comes up. And the well in the library that leads down.
 * One mesh of stone pieces, one of steel and one of light, a box each.
 */
const SOLID = 1800, FLAT = 1200;
const STEEL = [[0.21, 0.4, 0x7f8c90], [0.14, 0.75, 0xb4c0c2], [0.065, 1.02, 0xf2f8f8]], TEAL = 0x5fe0c4, PALE = 0xb6ffe9, WARM = 0xffc04a, RED = 0xff5a3c, DUST = [0x8a8478, 0x6e685e, 0xa39c8e];
/** The four points of a cell of spikes. */
const POINTS = [[0.27, 0.27], [0.73, 0.3], [0.3, 0.73], [0.72, 0.72]];
const CRACKS = [[0, 0, 1.5, 0.08, 0.5], [0.3, 0.35, 0.8, 0.07, -0.7], [-0.4, -0.2, 0.9, 0.07, 1.9], [0.1, -0.55, 0.7, 0.06, 0.2], [-0.35, 0.5, 0.8, 0.07, 1.2]];

class Boxes {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    const cube = new THREE.BoxGeometry(1, 1, 1);
    this.solid = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ map: stoneTile() }), SOLID);
    this.flat = new THREE.InstancedMesh(cube.clone(), new THREE.MeshBasicMaterial({ toneMapped: false }), FLAT);
    this.steel = new THREE.InstancedMesh(cube.clone(), new THREE.MeshLambertMaterial(), SOLID);
    this.c = new THREE.Color(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
    for (const [mesh, n] of [[this.solid, SOLID], [this.steel, SOLID], [this.flat, FLAT]]) {
      mesh.frustumCulled = false; mesh.count = 0; mesh.userData.max = n;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, this.c.set(0xffffff));
      this.group.add(mesh);
    }
    scene.add(this.group);
  }

  put(mesh, x, y, z, sx, sy, sz, hex, rx = 0, ry = 0, rz = 0, k = 1) {
    if (mesh.count >= mesh.userData.max) return;
    this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ'));
    mesh.setMatrixAt(mesh.count, this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sx, sy, sz)));
    mesh.setColorAt(mesh.count, this.c.set(hex).multiplyScalar(k));
    mesh.count++;
  }

  begin() { this.solid.count = 0; this.steel.count = 0; this.flat.count = 0; }
  end() { for (const mesh of [this.solid, this.steel, this.flat]) { mesh.visible = mesh.count > 0; if (mesh.count) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } } }

  dispose() {
    this.scene.remove(this.group);
    for (const mesh of [this.solid, this.steel, this.flat]) { mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose(); mesh.dispose(); }
  }
}

export class FloorView extends Boxes {
  constructor(scene) { super(scene); this.bits = []; this.now = 0; }

  /** `n` pieces thrown up from (x, y, z) in the world. */
  burst(x, y, z, n, { hex = null, speed = 3, up = 4, size = 0.22, shine = false, wide = 0.5 } = {}) {
    for (let i = 0; i < n && this.bits.length < 260; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
      this.bits.push({ x: x + Math.sin(a) * wide * Math.random(), y: y + Math.random() * 0.3, z: z + Math.cos(a) * wide * Math.random(), vx: Math.sin(a) * v, vy: up * (0.4 + Math.random() * 0.8), vz: Math.cos(a) * v,
        s: size * (0.5 + Math.random()), hex: hex ?? DUST[i % 3], turn: Math.random() * 6, age: 0, life: 0.6 + Math.random() * 0.6, shine, floor: y });
    }
  }

  /** @param run  the floor (world/FloorRun.js)  @param at  its corner in the world */
  update(run, at, dt, you) {
    this.begin();
    this.now += dt;
    const { solid, flat, now } = this, top = at.y + 1;
    // Only the room you are in and what is next to it.
    for (const q of run.rooms) {
      if (Math.hypot(q.x - you.x, q.z - you.z) > 26) continue;
      if (q.spikes) this.spikes(run, q, at, top);
      if (q.tiles) this.tiles(q, at, top);
      if (q.plates) this.plates(run, q, at, top);
    }
    for (const p of run.foes) {
      if (!(p.rising > 0)) continue;
      // A ring of broken floor round whoever is coming up.
      for (let i = 0; i < 9; i++) { const a = (i * Math.PI * 2) / 9 + p.id, r = 0.55 + (i % 3) * 0.12; this.put(solid, p.x + Math.sin(a) * r, top + 0.06, p.z + Math.cos(a) * r, 0.3, 0.2, 0.24, DUST[i % 3], 0.2, a, 0.15); }
      this.put(flat, p.x, top + 0.02, p.z, 0.9, 0.02, 0.9, TEAL, 0, now, 0, 0.5);
    }
    this.bits = this.bits.filter((b) => {
      b.age += dt; b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < b.floor + b.s / 2 && b.vy < 0) { b.y = b.floor + b.s / 2; b.vy *= -0.25; b.vx *= 0.5; b.vz *= 0.5; }
      const k = Math.min(1, (b.life - b.age) * 3);
      if (k > 0) this.put(b.shine ? flat : solid, b.x, b.y, b.z, b.s * k, b.s * k, b.s * k, b.hex, b.turn + b.age * 3, b.turn, 0);
      return b.age < b.life;
    });
    this.end();
  }

  spikes(run, q, at, top) {
    for (const s of q.spikes) {
      const out = run.spikeOut(s.phase), x = at.x + s.x, z = at.z + s.z;
      if (out <= 0) {
        // The holes they come from, that glow before they do.
        const warn = -out;
        for (let i = 0; i < 4; i++) this.put(warn > 0.02 ? this.flat : this.solid, x + POINTS[i][0], top + 0.012, z + POINTS[i][1], 0.17, 0.02, 0.17, warn > 0.02 ? RED : 0x24282c, 0, 0, 0, warn > 0.02 ? 0.35 + warn * 0.65 : 1);
        continue;
      }
      // Steel in three steps, each thinner and brighter than the one under it.
      for (let i = 0; i < 4; i++) {
        let low = 0;
        for (const [wide, high, hex] of STEEL) { this.put(this.steel, x + POINTS[i][0], top + (out * (low + high)) / 2, z + POINTS[i][1], wide, out * (high - low), wide, hex); low = high; }
      }
    }
  }

  tiles(q, at, top) {
    for (const t of q.tiles) {
      if (!(t.crack > 0)) continue;
      const k = 1 - t.crack / TILES.holds, x = at.x + (t.x0 + t.x1 + 1) / 2, z = at.z + (t.z0 + t.z1 + 1) / 2, shake = Math.sin(this.now * 50) * 0.03 * k;
      CRACKS.forEach(([ox, oz, w, d, a], i) => { if (i / CRACKS.length <= k * 1.3) this.put(this.flat, x + ox + shake, top + 0.012, z + oz, w, 0.02, d, 0x14181a, 0, a, 0); });
      const w = t.x1 - t.x0 + 0.9, d = t.z1 - t.z0 + 0.9;
      for (const [ox, oz, sx, sz] of [[0, -d / 2, w, 0.08], [0, d / 2, w, 0.08], [-w / 2, 0, 0.08, d], [w / 2, 0, 0.08, d]]) this.put(this.flat, x + ox, top + 0.014, z + oz, sx, 0.02, sz, WARM, 0, 0, 0, 0.5 + 0.5 * k);
    }
  }

  plates(run, q, at, top) {
    const lit = q.state === 'done' ? -2 : run.lit(q);
    q.plates.forEach((p, i) => {
      const x = at.x + p.x + 0.5, z = at.z + p.z + 0.5, on = i === lit || lit === -2, hex = on ? PALE : 0x3a4a4c, k = lit === -2 ? 0.55 : 1, mesh = on ? this.flat : this.solid;
      // A frame, and the sign in it: a cross, a ring or a bar, so no two next to each other are alike.
      for (const [ox, oz, sx, sz] of [[0, -1.3, 2.8, 0.18], [0, 1.3, 2.8, 0.18], [-1.3, 0, 0.18, 2.8], [1.3, 0, 0.18, 2.8]]) this.put(mesh, x + ox, top + 0.015, z + oz, sx, 0.03, sz, hex, 0, 0, 0, k);
      const sign = i % 3;
      if (sign === 0) { this.put(mesh, x, top + 0.015, z, 1.4, 0.03, 0.36, hex, 0, 0, 0, k); this.put(mesh, x, top + 0.016, z, 0.36, 0.03, 1.4, hex, 0, 0, 0, k); }
      else if (sign === 1) for (const [ox, oz, sx, sz] of [[0, -0.55, 1.4, 0.32], [0, 0.55, 1.4, 0.32], [-0.55, 0, 0.32, 0.8], [0.55, 0, 0.32, 0.8]]) this.put(mesh, x + ox, top + 0.015, z + oz, sx, 0.03, sz, hex, 0, 0, 0, k);
      else for (const o of [-0.5, 0, 0.5]) this.put(mesh, x, top + 0.015, z + o, 1.4 - Math.abs(o) * 1.2, 0.03, 0.26, hex, 0, 0, 0, k);
      if (on && lit !== -2) { this.put(this.flat, x, top + 0.006, z, 2.5, 0.01, 2.5, TEAL, 0, 0, 0, 0.45); }
    });
  }
}

/** The well in the middle of the library's ballroom: a kerb, steps going down into the dark, and its lid laid aside. */
export class WellView extends Boxes {
  constructor(scene, at) { super(scene); this.at = at; this.now = 0; this.group.name = 'well'; }

  update(dt, near = 0) {
    this.now += dt;
    this.begin();
    const { x, y, z } = this.at, X = x + 0.5, Z = z + 0.5, { solid, flat } = this;
    // The kerb: blocks of two greys, their joints out of line.
    for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) {
      const h = 0.46 + ((i + s + 4) % 3) * 0.03;
      this.put(solid, X + i * 1.02, y + h / 2, Z + s * 1.55, 1, h, 0.42, (i + s) % 2 ? 0x7c838c : 0x6a7079);
      this.put(solid, X + s * 1.55, y + h / 2, Z + i * 1.02, 0.42, h, 1, (i + s) % 2 ? 0x6a7079 : 0x7c838c);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      this.put(solid, X + sx * 1.6, y + 0.34, Z + sz * 1.6, 0.56, 0.68, 0.56, 0x565c66);
      this.put(solid, X + sx * 1.6, y + 0.72, Z + sz * 1.6, 0.4, 0.1, 0.4, 0xb98a3c);
      this.put(flat, X + sx * 1.6, y + 0.86, Z + sz * 1.6, 0.2, 0.2 + 0.03 * Math.sin(this.now * 5 + sx + sz * 2), 0.2, TEAL, 0, this.now * 0.6, 0);
    }
    // Down into the dark: the floor of the hole, and steps that lose the light one after another.
    this.put(flat, X, y + 0.012, Z, 2.7, 0.01, 2.7, 0x05080a);
    for (let i = 0; i < 5; i++) this.put(flat, X, y + 0.36 - i * 0.075, Z + 1.1 - i * 0.5, 2.68, 0.05, 0.5, [0x59616a, 0x434a53, 0x2e343b, 0x1c2126, 0x10141a][i]);
    this.put(flat, X, y + 0.024, Z - 1.18, 1.5, 0.012, 0.2, TEAL, 0, 0, 0, 0.35 + 0.25 * Math.sin(this.now * 1.7));
    // The lid, pushed off to the side and leaning on the kerb, with the ring of runes cut in it.
    const tilt = 0.16, lx = X + 3.25;
    this.put(solid, lx, y + 0.34, Z, 2.7, 0.3, 2.7, 0x747b85, 0, 0, -tilt);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, ox = Math.sin(a) * 0.95, oz = Math.cos(a) * 0.95, up = y + 0.5 - ox * Math.tan(tilt);
      this.put(flat, lx + ox, up, Z + oz, 0.2, 0.03, i % 3 ? 0.12 : 0.3, TEAL, 0, a, -tilt, 0.55 + 0.45 * Math.max(near * 0.6, Math.sin(this.now * 1.5 + i) * 0.5 + 0.5));
    }
    // Motes that rise out of it.
    for (let i = 0; i < 9; i++) {
      const t = (this.now * 0.22 + i / 9) % 1, a = i * 2.4 + this.now * 0.3, r = 0.35 + (i % 3) * 0.3, s = 0.09 * Math.sin(t * Math.PI);
      this.put(flat, X + Math.sin(a) * r, y + 0.3 + t * 2.2, Z + Math.cos(a) * r, s, s, s, i % 2 ? TEAL : PALE, a, a, 0);
    }
    this.end();
  }
}
