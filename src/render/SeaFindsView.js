import * as THREE from 'three';

/**
 * FISH-3: clams, sunken chests and the bubbles over a pearl, in the look of
 * the fish: square pieces, flat colours. One instanced mesh for each, so a sea
 * full of them is four draws.
 */
const MOST = 96, BUBBLES = 60, OPEN_S = 1.6;
const SHELL = 0x8f7f9a, RIB = 0xb7a8c0, LIP = 0xe6d8dc, FLESH = 0xe8a8a0, PEARL = 0xf6f2ff;
const WOOD = 0x6a4a2c, DARK = 0x4a3420, IRON = 0x4e6a6a, LOCK = 0xe0b83a, WEED = 0x3f7a52;

/** Boxes [x0, y0, z0, x1, y1, z1, colour] as one geometry with its colours in the corners. */
function boxes(list) {
  const pos = [], nor = [], col = [], index = [], c = new THREE.Color();
  for (const [x0, y0, z0, x1, y1, z1, hex] of list) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const from = pos.length / 3;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    c.setHex(hex);
    for (let i = 0; i < 24; i++) col.push(c.r, c.g, c.b);
    for (const i of g.index.array) index.push(from + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(index);
  return out;
}

/** Half a shell, its hinge at z = 0 and its mouth at +z. `up` turns it into the lid. */
const half = (up) => {
  const y = (a, b) => (up ? [a, b] : [-b, -a]), out = [];
  for (const [w, d0, d1, lo, hi, hex] of [[0.36, 0.02, 0.6, 0, 0.09, SHELL], [0.3, 0.05, 0.52, 0.09, 0.17, SHELL], [0.2, 0.09, 0.4, 0.17, 0.23, RIB]]) {
    const [a, b] = y(lo, hi);
    out.push([-w, a, d0, w, b, d1, hex]);
  }
  for (const x of [-0.24, -0.02, 0.2]) { const [a, b] = y(0.03, 0.2); out.push([x, a, 0.08, x + 0.05, b, 0.56, RIB]); }
  const [a, b] = y(-0.005, 0.03);
  out.push([-0.34, a, 0.56, 0.34, b, 0.64, LIP]);
  return out;
};
const CLAM = [...half(false), ...half(true)].map(([x0, y0, z0, x1, y1, z1, h]) => [x0, y0 + 0.24, z0 - 0.3, x1, y1 + 0.24, z1 - 0.3, h]);
const CHEST = [
  [-0.44, 0, -0.3, 0.44, 0.4, 0.3, WOOD], [-0.46, 0.4, -0.32, 0.46, 0.5, 0.32, DARK], [-0.44, 0.5, -0.28, 0.44, 0.64, 0.28, WOOD],
  ...[-0.36, 0.26].flatMap((x) => [[x, -0.01, -0.33, x + 0.1, 0.66, 0.33, IRON]]),
  [-0.08, 0.32, 0.3, 0.08, 0.5, 0.36, LOCK], [-0.02, 0.36, 0.35, 0.02, 0.43, 0.37, DARK],
  // What has grown on it.
  [-0.5, 0, 0.1, -0.44, 0.3, 0.2, WEED], [-0.5, 0.3, 0.14, -0.46, 0.46, 0.2, WEED], [0.1, 0.64, -0.2, 0.3, 0.68, 0, WEED], [0.44, 0, -0.24, 0.48, 0.2, -0.1, WEED],
];

export class SeaFindsView {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    const skin = new THREE.MeshLambertMaterial({ vertexColors: true });
    const many = (list, n, material = skin) => {
      const m = new THREE.InstancedMesh(boxes(list), material, n);
      m.count = 0; m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.clams = many(CLAM, MOST);
    this.chests = many(CHEST, 24);
    this.bubbles = many([[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, 0xe8fbff]], BUBBLES, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    // The one that is opening: the two halves apart, and the pearl.
    this.opening = new THREE.Group();
    const low = new THREE.Mesh(boxes([...half(false), [-0.26, -0.04, 0.08, 0.26, 0.02, 0.5, FLESH]]), skin);
    this.lid = new THREE.Mesh(boxes(half(true)), skin);
    this.pearl = new THREE.Mesh(boxes([[-0.09, -0.06, -0.06, 0.09, 0.06, 0.06, PEARL], [-0.06, -0.09, -0.06, 0.06, 0.09, 0.06, PEARL], [-0.06, -0.06, -0.09, 0.06, 0.06, 0.09, PEARL]]), new THREE.MeshBasicMaterial({ vertexColors: true }));
    low.position.set(0, 0.24, -0.3); this.lid.position.set(0, 0.24, -0.3);
    this.opening.add(low, this.lid, this.pearl);
    this.opening.visible = false;
    this.group.add(this.opening);
    this.t = 0; this.left = 0; this.bubbling = [];
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }

  /** Lays out what is there. Called when the list changes, not every frame. */
  set(finds) {
    let c = 0, h = 0;
    this.bubbling = finds.filter((f) => f.kind === 'pearl');
    for (const f of finds) {
      const chest = f.kind === 'chest', mesh = chest ? this.chests : this.clams, i = chest ? h : c;
      if (i >= (chest ? 24 : MOST)) continue;
      this.q.setFromAxisAngle(this.up, f.turn);
      this.m.compose(this.p.set(f.x, f.y, f.z), this.q, this.s.setScalar(chest ? 1 : 0.85 + (f.turn % 1) * 0.3));
      mesh.setMatrixAt(i, this.m);
      if (chest) h++; else c++;
    }
    this.clams.count = c; this.chests.count = h;
    this.clams.instanceMatrix.needsUpdate = this.chests.instanceMatrix.needsUpdate = true;
  }

  /** A clam opens, turning its mouth to you. */
  show(find, eye) {
    this.left = OPEN_S;
    this.opening.visible = true;
    this.opening.position.set(find.x, find.y, find.z);
    this.from = find.turn;
    this.turn = Math.atan2(Math.sin(Math.atan2(eye.x - find.x, eye.z - find.z) - find.turn), Math.cos(Math.atan2(eye.x - find.x, eye.z - find.z) - find.turn));
    this.pearl.visible = find.kind === 'pearl';
  }

  tick(dt, eye) {
    this.t += dt;
    if (this.left > 0) {
      this.left -= dt;
      const k = Math.min(1, (OPEN_S - this.left) / 0.35);
      this.opening.rotation.y = this.from + this.turn * k;
      this.lid.rotation.x = -1.15 * k * (2 - k);
      this.pearl.position.set(0, 0.34 + Math.max(0, OPEN_S - this.left - 0.35) * 0.35, 0);
      this.pearl.rotation.y += dt * 2;
      if (this.left <= 0) this.opening.visible = false;
    }
    let n = 0;
    this.q.identity();
    for (const f of this.bubbling) {
      if (Math.hypot(f.x - eye.x, f.z - eye.z) > 34) continue;
      const deep = f.top + 0.02 - f.y;
      // Four a line, each a little to its own side, gone at the surface.
      for (let i = 0; i < 4 && n < BUBBLES; i++) {
        const at = (this.t * 0.32 / Math.max(1, deep / 4) + i / 4 + f.turn) % 1, size = 0.07 + 0.06 * ((i * 7 + 3) % 4) / 3 + at * 0.06;
        this.m.compose(this.p.set(f.x + Math.sin(this.t * 2 + i * 2.1 + f.turn) * 0.09, f.y + 0.4 + at * (deep - 0.4), f.z + Math.cos(this.t * 1.7 + i) * 0.09), this.q, this.s.setScalar(size));
        this.bubbles.setMatrixAt(n++, this.m);
      }
    }
    this.bubbles.count = n;
    this.bubbles.instanceMatrix.needsUpdate = n > 0;
  }

  clear() { this.set([]); this.bubbles.count = 0; this.opening.visible = false; this.left = 0; }
}
