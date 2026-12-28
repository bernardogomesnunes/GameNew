import * as THREE from 'three';

/** SKY-ARRIVE: the cloud the Sky King and his two guards come down on, flat boxes in white and gold. */
const PUFFS = [
  [0, -0.22, 0, 5.4, 0.4, 2.6], [-1.7, -0.5, 0.3, 2.6, 0.5, 2.4], [1.5, -0.52, -0.2, 3, 0.5, 2.2], [0.2, -0.84, 0, 2.6, 0.5, 1.7],
  [-2.8, -0.28, -0.3, 1.2, 0.36, 1.6], [2.9, -0.3, 0.3, 1.2, 0.34, 1.5], [-0.8, -0.2, 1.4, 1.8, 0.34, 0.9], [1.1, -0.24, -1.4, 2, 0.34, 0.8],
];
export class CloudStep {
  constructor(scene) {
    const m = new THREE.Matrix4();
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8a8272 }), PUFFS.length);
    PUFFS.forEach(([x, y, z, w, h, d], i) => {
      this.mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, y, z));
      this.mesh.setColorAt(i, new THREE.Color(i % 4 === 3 ? 0xffedc4 : i % 2 ? 0xeef3fb : 0xffffff));
    });
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  hide() { this.mesh.visible = false; }

  /** @param size 0..1: it melts to nothing. */
  show(dt, { x, y, z, turn, size }) {
    this.mesh.visible = size > 0.02;
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.y = turn;
    this.mesh.scale.set(0.4 + 0.6 * size, Math.max(0.02, size), 0.4 + 0.6 * size);
  }
}
