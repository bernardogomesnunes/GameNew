import * as THREE from 'three';

/** PAST-1: the rope from your hand to a dinosaur's neck, short square lengths that sag when it is slack. */
const PIECES = 14, THICK = 0.055;
const CALM = new THREE.Color(0xc9a878), WORN = new THREE.Color(0xd2452c);
const X = new THREE.Vector3(1, 0, 0);

export class RopeView {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, THICK, THICK), new THREE.MeshLambertMaterial({ color: 0xffffff }), PIECES);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    for (let i = 0; i < PIECES; i++) this.mesh.setColorAt(i, CALM);
    scene.add(this.mesh);
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.mid = new THREE.Vector3(); this.way = new THREE.Vector3();
    this.turn = new THREE.Quaternion(); this.size = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.colour = new THREE.Color();
  }

  hide() { this.mesh.visible = false; }

  /** @param sag how far the middle hangs, in blocks; @param strain 0..1, how worn: it reddens. */
  update(from, to, { sag = 0.5, strain = 0 } = {}) {
    this.mesh.visible = true;
    const at = (t, out) => out.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - sag * 4 * t * (1 - t), from.z + (to.z - from.z) * t);
    at(0, this.a);
    for (let i = 0; i < PIECES; i++) {
      at((i + 1) / PIECES, this.b);
      this.way.subVectors(this.b, this.a);
      const len = this.way.length() || 1e-3;
      this.turn.setFromUnitVectors(X, this.way.divideScalar(len));
      this.mid.addVectors(this.a, this.b).multiplyScalar(0.5);
      this.mesh.setMatrixAt(i, this.m.compose(this.mid, this.turn, this.size.set(len * 1.04, 1, 1)));
      // Two browns in turn, so it reads as twisted.
      this.mesh.setColorAt(i, this.colour.copy(CALM).multiplyScalar(i % 2 ? 0.86 : 1).lerp(WORN, Math.max(0, (strain - 0.35) / 0.65)));
      this.a.copy(this.b);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
