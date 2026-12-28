import * as THREE from 'three';

/**
 * PAST-2, SKY-ARRIVE: a column of light, square like everything here: two
 * shells brightest at the foot, and square rings rising through it. It adds
 * its colour to what is behind it, so it needs no light of its own.
 */
const RINGS = 4;
export class LightBeam {
  constructor(scene, { colour = 0x7fe9ff } = {}) {
    this.group = new THREE.Group();
    this.group.visible = false;
    const shell = () => {
      const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.5, 0);
      const c = new THREE.Color(colour), pos = g.attributes.position, out = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { const k = pos.getY(i) > 0.5 ? 0 : 1; out[i * 3] = c.r * k; out[i * 3 + 1] = c.g * k; out[i * 3 + 2] = c.b * k; }
      g.setAttribute('color', new THREE.BufferAttribute(out, 3));
      return g;
    };
    const mat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.outer = new THREE.Mesh(shell(), mat());
    this.inner = new THREE.Mesh(this.outer.geometry, mat());
    // A square ring: four thin bars.
    const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), RINGS * 4);
    bars.frustumCulled = false;
    this.bars = bars;
    this.group.add(this.outer, this.inner, bars);
    for (const m of this.group.children) m.renderOrder = 5;
    scene.add(this.group);
    this.m = new THREE.Matrix4();
    this.clock = 0;
  }

  hide() { this.group.visible = false; }

  /** @param strength 0..1, how bright; @param width, height in blocks. */
  show(dt, { x, y, z, width = 1, height = 4, strength = 1 }) {
    this.group.visible = strength > 0.01;
    this.group.position.set(x, y, z);
    this.outer.scale.set(width, height, width);
    this.inner.scale.set(width * 0.55, height * 0.8, width * 0.55);
    this.outer.material.opacity = 0.42 * strength;
    this.inner.material.opacity = 0.6 * strength;
    this.bars.material.opacity = 0.7 * strength;
    this.clock += dt * (0.5 + strength);
    const t = 0.06 * Math.max(1, width * 0.6);
    for (let r = 0; r < RINGS; r++) {
      const up = (this.clock * 0.5 + r / RINGS) % 1, w = width * (1.04 - up * 0.3), h = up * height * 0.8, thin = t * (1 - up);
      for (let s = 0; s < 4; s++) {
        const side = s < 2, k = s % 2 ? 0.5 : -0.5;
        this.m.makeScale(side ? w : thin, thin, side ? thin : w).setPosition(side ? 0 : k * w, h, side ? k * w : 0);
        this.bars.setMatrixAt(r * 4 + s, this.m);
      }
    }
    this.bars.instanceMatrix.needsUpdate = true;
  }
}
