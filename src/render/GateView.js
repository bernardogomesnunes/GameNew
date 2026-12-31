import * as THREE from 'three';
import { dress, poseBone } from './Models.js';
import { FORT } from '../config/siege.js';

/**
 * END-2: the gate of a fort under siege, hung in front of the blocks that shut
 * it. It jolts under every blow, its loose boards swing and drop as it breaks,
 * and at the end both leaves fall into the yard and lie there.
 */
const JOLT = 0.28, FALL = 0.55;
/** What is left of the gate when each board goes, and which way it swings first. */
const BOARDS = [['b1', 0.78, 0.5], ['b2', 0.55, -0.6], ['b3', 0.32, 0.4]];

export class GateView {
  constructor(scene, fort) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.set(fort.x + 0.5, fort.y, fort.z + FORT.wall + 1.1);
    scene.add(this.group);
    this.jolt = 0; this.side = 1; this.left = 1; this.down = 0;
    this.off = BOARDS.map(() => 0);
  }

  /** A blow, `heavy` when it is the ram's. */
  hit(left, heavy) {
    this.left = left;
    this.jolt = heavy ? JOLT : Math.max(this.jolt, JOLT * 0.5);
    this.side = -this.side;
  }

  update(dt, shut) {
    if (!shut) this.down = Math.min(1, this.down + dt / FALL);
    this.jolt = Math.max(0, this.jolt - dt);
    const m = dress(this.group, 'fort_gate');
    if (!m) return;
    const push = (this.jolt / JOLT) ** 2, shake = push * Math.sin(this.jolt * 60) * 0.02;
    // The way a board tips over: slow at first, then all at once, with a small bounce.
    const t = this.down, fall = t < 1 ? t * t : 1, lean = (fall * Math.PI) / 2 - (t > 0.9 && t < 1 ? 0.05 : 0);
    poseBone(m.bones.l, lean + push * 0.03, shake + push * 0.05 * (this.side > 0 ? 1 : 0.3), 0);
    poseBone(m.bones.r, lean + push * 0.03, shake - push * 0.05 * (this.side < 0 ? 1 : 0.3), 0);
    BOARDS.forEach(([id, at, way], i) => {
      const b = m.bones[id];
      if (!b || this.left > at) return;
      this.off[i] += dt;
      const s = Math.min(1, this.off[i] / 0.35), drop = Math.max(0, this.off[i] - 1.4);
      poseBone(b, 0, 0, way * s * (1 + 0.15 * Math.sin(this.off[i] * 9) * Math.exp(-this.off[i] * 2)));
      b.position.y = b.userData.rest.position.y - drop * drop * 9;
      b.visible = drop < 0.6 && this.down === 0;
    });
  }

  dispose() { this.scene.remove(this.group); }
}
