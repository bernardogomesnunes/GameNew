import * as THREE from 'three';

/**
 * LAUNCH-39: rain. One set of thin slivers in a box round the camera, falling
 * in the shader, so a storm costs one draw call and nothing on the CPU. Under
 * a roof the nearest drops go, and you watch it from indoors.
 */
const DROPS = 1800, BOX = [20, 14, 20];

export class RainView {
  constructor(scene) {
    // Each drop is an upright sliver that turns to face you: `corner` is its side (-1, 1) and end (0, 1).
    const pos = new Float32Array(DROPS * 12), corner = new Float32Array(DROPS * 8), index = [];
    for (let i = 0; i < DROPS; i++) {
      const at = [Math.random() * BOX[0], Math.random() * BOX[1], Math.random() * BOX[2]];
      for (let v = 0; v < 4; v++) {
        pos.set(at, (i * 4 + v) * 3);
        corner.set([v % 2 ? 1 : -1, v >> 1], (i * 4 + v) * 2);
      }
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
    geo.setIndex(index);
    this.uniforms = {
      time: { value: 0 }, eye: { value: new THREE.Vector3() }, level: { value: 0 }, clear: { value: 0 },
      box: { value: new THREE.Vector3(...BOX) }, color: { value: new THREE.Color(0xbfd3e6) },
    };
    this.drops = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        uniform float time, level, clear; uniform vec3 eye, box; attribute vec2 corner; varying float a;
        void main() {
          vec3 p = position; p.y -= time * 17.0;
          p = mod(p - eye, box) - box * 0.5;
          float d = length(p.xz);
          a = level * (1.0 - smoothstep(box.x * 0.3, box.x * 0.5, d)) * step(clear, d) * (1.0 - corner.y * 0.6);
          vec2 side = vec2(-p.z, p.x) / max(d, 0.01) * 0.018 * corner.x;
          p += eye; p.xz += side; p.y += corner.y * 0.7; p.x += corner.y * 0.06;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'uniform vec3 color; varying float a; void main() { if (a < 0.01) discard; gl_FragColor = vec4(color, a * 0.8); }',
    }));
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 6;
    this.drops.visible = false;
    scene.add(this.drops);
    this.level = 0;
  }

  /** `want` 0..1 how hard it rains, `roofed` whether there is something over your head. */
  update(dt, eye, want, roofed) {
    this.level += Math.sign(want - this.level) * Math.min(Math.abs(want - this.level), dt / 5);
    const u = this.uniforms;
    this.drops.visible = this.level > 0.01;
    if (!this.drops.visible) return;
    u.time.value = (u.time.value + dt) % (BOX[1] * 17);
    u.eye.value.copy(eye);
    u.level.value = this.level;
    u.clear.value = roofed ? 3 : 0.6;
  }
}
