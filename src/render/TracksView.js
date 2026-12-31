import * as THREE from 'three';

/** AGE-8: the prints of a wanted beast on the ground. Flat squares, four to a print, one draw for all. */
const MOST = 160;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const OLD = new THREE.Color(0x3a2418), FRESH = new THREE.Color(0xe8a040);

function printShape() {
  const pos = [], index = [];
  // A heel and three toes, pointing at +z.
  for (const [x0, z0, x1, z1] of [[-0.13, -0.2, 0.13, 0.04], [-0.17, 0.09, -0.07, 0.22], [-0.05, 0.12, 0.05, 0.27], [0.07, 0.09, 0.17, 0.22]]) {
    const n = pos.length / 3;
    pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1);
    index.push(n, n + 2, n + 1, n, n + 3, n + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}

export class TracksView {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(printShape(), new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MOST);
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
