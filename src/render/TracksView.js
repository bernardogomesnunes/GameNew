import * as THREE from 'three';

/** AGE-8: the prints of a wanted beast on the ground. Pressed squares of dirt, four to a print, one draw for all. */
const MOST = 160;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const OLD = new THREE.Color(0.45, 0.45, 0.45), FRESH = new THREE.Color(1.25, 1.2, 1.1);
// The turned-up edge, the side in shadow, and the pressed floor, darkest last.
const EDGE = new THREE.Color(0xc79a6a), FLOOR = new THREE.Color(0x5e3a22), DEEP = new THREE.Color(0x3f2616);

function printShape() {
  const pos = [], colour = [], index = [];
  const flat = (x0, z0, x1, z1, y, c) => {
    const n = pos.length / 3;
    pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    for (let i = 0; i < 4; i++) colour.push(c.r, c.g, c.b);
    index.push(n, n + 2, n + 1, n, n + 3, n + 2);
  };
  // A heel and three toes, pointing at +z.
  for (const [x0, z0, x1, z1] of [[-0.14, -0.21, 0.14, 0.03], [-0.2, 0.09, -0.08, 0.21], [-0.06, 0.13, 0.06, 0.28], [0.08, 0.09, 0.2, 0.21]]) {
    const e = 0.025;
    flat(x0 - e, z0 - e, x1 + e, z1 + e, 0, EDGE);
    flat(x0, z0, x1, z1, 0.004, FLOOR);
    flat(x0, z0, x0 + (x1 - x0) * 0.45, z1, 0.008, DEEP);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  return g;
}

export class TracksView {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(printShape(), new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.setColorAt(0, C.set(0xffffff));
    scene.add(this.mesh);
  }

  /** @param prints  [{ x, y, z, turn, side, size, glow }], `glow` from 0 (old) to 1 (the next ones to follow) */
  set(prints) {
    const n = Math.min(prints.length, MOST);
    for (let i = 0; i < n; i++) {
      const p = prints[i], out = 0.22 * p.size * p.side;
      Q.setFromAxisAngle(UP, p.turn);
      M.compose(P.set(p.x + Math.cos(p.turn) * out, p.y + 0.03, p.z - Math.sin(p.turn) * out), Q, S.setScalar(p.size));
      this.mesh.setMatrixAt(i, M);
      this.mesh.setColorAt(i, C.copy(OLD).lerp(FRESH, p.glow));
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}
