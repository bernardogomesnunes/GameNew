import * as THREE from 'three';
import { Sheet, Parts } from './DrillView.js';
import { railPoint } from '../world/Trains.js';

/**
 * AGE-6: the mine carts (world/Carts.js) and the Winch (duilt/Winch.js),
 * drawn. Painted like the Mining Drill, 16 pixels to a block. A cart is a tub
 * of planks banded with iron on four square wheels, heaped when it carries
 * something. The Winch is a drum between two trestles under a small roof.
 * While it holds a cart, its rope runs down the middle of the rails to it.
 */

const FLOOR = 0.34, RIM = 0.94, LONG = 0.56, WIDE = 0.42;
/** The drum's middle over the ground, and how far behind the winch's front it hangs. */
const DRUM = { y: 1.15, z: -0.5, r: 0.36 };
/** The most rails a rope is drawn along. */
const ROPE_MAX = 200;

let kit = null;
function makeKit() {
  const sheet = new Sheet(), tub = new Parts(sheet), wheel = new Parts(sheet), heap = new Parts(sheet);
  // The frame and the tub: a floor and four walls you can see into.
  tub.box(-0.3, 0.22, -0.5, 0.3, 0.32, 0.5, 'dark', 'flat');
  tub.box(-WIDE, 0.32, -LONG, WIDE, FLOOR + 0.06, LONG, 'oak', 'plank');
  for (const s of [-1, 1]) {
    const a = s * WIDE, b = s * (WIDE - 0.08);
    tub.box(Math.min(a, b), FLOOR, -LONG, Math.max(a, b), RIM, LONG, 'oak', { side: 'plank', top: 'flat' }, { skip: 'bottom' });
    const c = s * LONG, d = s * (LONG - 0.08);
    tub.box(-WIDE + 0.08, FLOOR, Math.min(c, d), WIDE - 0.08, RIM, Math.max(c, d), 'oak', { front: 'plank', back: 'plank', top: 'flat' }, { skip: 'bottom' });
    // The iron rim, and a band up each corner.
    tub.box(Math.min(s * (WIDE + 0.03), s * (WIDE - 0.1)), RIM - 0.02, -LONG - 0.03, Math.max(s * (WIDE + 0.03), s * (WIDE - 0.1)), RIM + 0.05, LONG + 0.03, 'iron', 'flat');
    tub.box(-WIDE, RIM - 0.02, Math.min(s * (LONG + 0.03), s * (LONG - 0.1)), WIDE, RIM + 0.05, Math.max(s * (LONG + 0.03), s * (LONG - 0.1)), 'iron', 'flat');
    for (const z of [-1, 1]) {
      const x0 = s * (WIDE + 0.025), x1 = s * (WIDE - 0.1), z0 = z * (LONG + 0.025), z1 = z * (LONG - 0.1);
      tub.box(Math.min(x0, x1), FLOOR - 0.02, Math.min(z0, z1), Math.max(x0, x1), RIM, Math.max(z0, z1), 'iron', 'flat', { skip: 'bottom-top' });
    }
    // A lamp and the coupling hook at each end.
    tub.box(-0.11, 0.56, Math.min(s * 0.56, s * 0.7), 0.11, 0.8, Math.max(s * 0.56, s * 0.7), 'brass', '');
    tub.box(-0.07, 0.24, Math.min(s * 0.5, s * 0.66), 0.07, 0.34, Math.max(s * 0.5, s * 0.66), 'brass', 'flat');
  }
  for (const [r, h] of [[0.17, 0.12], [0.12, 0.17]]) wheel.box(-0.045, -r, -h, 0.045, r, h, 'dark', 'flat');
  wheel.box(-0.065, -0.05, -0.05, 0.065, 0.05, 0.05, 'brass', 'flat');
  // What it carries: lumps of rock with a little ore between.
  for (const [x, z, s, h, t] of [[-0.16, -0.26, 0.3, 0.14, 'stone'], [0.14, -0.3, 0.34, 0.2, 'stone'], [0.0, 0.0, 0.42, 0.26, 'stone'], [-0.18, 0.26, 0.32, 0.18, 'stone'], [0.18, 0.22, 0.3, 0.13, 'coal'], [0.2, -0.04, 0.2, 0.22, 'brass'], [-0.2, 0.02, 0.2, 0.16, 'coal']]) {
    heap.box(x - s / 2, FLOOR, z - s / 2, x + s / 2, RIM - 0.08 + h, z + s / 2, t, 'lumps', { skip: 'bottom' });
  }

  // The Winch: in its own frame the shaft is at +z, its cells run from z = -1.5 to 0.5.
  const stand = new Parts(sheet), drum = new Parts(sheet);
  stand.box(-1.4, 0, -1.4, 1.4, 0.14, 0.4, 'oak', { top: 'plank', all: 'flat' }, { skip: 'bottom' });
  for (const s of [-1, 1]) {
    for (const z of [-1.25, 0.12]) stand.box(s * 1.1 - 0.09, 0.14, z - 0.09, s * 1.1 + 0.09, 2.2, z + 0.09, 'oak', 'plank', { skip: 'bottom' });
    stand.box(s * 1.1 - 0.07, DRUM.y - 0.12, -1.2, s * 1.1 + 0.07, DRUM.y + 0.06, 0.08, 'oak', 'flat');
    stand.box(s * 1.1 - 0.12, DRUM.y - 0.16, DRUM.z - 0.16, s * 1.1 + 0.12, DRUM.y + 0.16, DRUM.z + 0.16, 'iron', 'rivet');
    // The roof, in three steps each side.
    for (let i = 0; i < 4; i++) stand.box(-1.46, 2.16 + i * 0.12, DRUM.z + (s > 0 ? 0 : -1.12 + i * 0.28), 1.46, 2.3 + i * 0.12, DRUM.z + (s > 0 ? 1.12 - i * 0.28 : 0), 'wood', { top: 'plank', front: 'flat', back: 'flat', side: 'flat' });
  }
  const z = 0;
  for (let i = 0; i < 3; i++) drum.box(-0.8, -DRUM.r + i * 0.05, -DRUM.r + 0.1 - i * 0.05, 0.8, DRUM.r - i * 0.05, DRUM.r - 0.1 + i * 0.05, 'rope', 'plank');
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) drum.box(s * 0.86 - 0.06, -0.5 + i * 0.12, -0.38 - i * 0.12 + z, s * 0.86 + 0.06, 0.5 - i * 0.12, 0.38 + i * 0.12, 'oak', 'plank');
  drum.box(-1.3, -0.07, -0.07, 1.3, 0.07, 0.07, 'iron', 'flat');
  // The crank, on the right.
  drum.box(1.26, -0.06, -0.06, 1.36, 0.42, 0.06, 'iron', 'flat');
  drum.box(1.3, 0.32, -0.05, 1.62, 0.42, 0.05, 'oak', 'flat');

  return {
    paint: new THREE.MeshLambertMaterial({ map: sheet.texture() }), rope: new THREE.MeshLambertMaterial({ color: 0xb99762, side: THREE.DoubleSide }),
    tub: tub.geometry(), wheel: wheel.geometry(), heap: heap.geometry(), stand: stand.geometry(), drum: drum.geometry(),
  };
}

class OneCart {
  constructor(scene) {
    kit ??= makeKit();
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    this.tub = new THREE.Mesh(kit.tub, kit.paint);
    this.tub.castShadow = true;
    this.heap = new THREE.Mesh(kit.heap, kit.paint);
    this.wheels = new THREE.InstancedMesh(kit.wheel, kit.paint, 4);
    this.wheels.frustumCulled = false;
    this.group.add(this.tub, this.heap, this.wheels);
    this.turn = 0;
    this.time = 0;
    scene.add(this.group);
  }
  update(cart, carts, dt) {
    const p = carts.at(cart), used = cart.load?.slots.filter(Boolean).length ?? 0;
    this.time += dt * Math.min(1, Math.abs(cart.speed) / 6);
    this.group.position.set(p.x, p.y + Math.abs(Math.sin(this.time * 31)) * 0.012, p.z);
    this.group.rotation.set(-p.pitch, p.yaw, Math.sin(this.time * 23) * 0.012);
    this.heap.visible = used > 0;
    this.heap.scale.y = 0.62 + 0.38 * Math.min(1, used / 12);
    this.turn += (cart.speed * dt) / 0.17;
    let i = 0;
    for (const x of [-0.25, 0.25]) for (const z of [-0.3, 0.3]) this.wheels.setMatrixAt(i++, M.makeRotationX(this.turn).setPosition(x, 0.3, z));
    this.wheels.instanceMatrix.needsUpdate = true;
  }
  drop() { this.group.removeFromParent(); this.wheels.dispose(); }
}
const M = new THREE.Matrix4();

class OneWinch {
  constructor(scene) {
    kit ??= makeKit();
    this.group = new THREE.Group();
    this.stand = new THREE.Mesh(kit.stand, kit.paint);
    this.stand.castShadow = true;
    this.drum = new THREE.Mesh(kit.drum, kit.paint);
    this.drum.position.set(0, DRUM.y, DRUM.z);
    this.group.add(this.stand, this.drum);
    this.ropeGeo = new THREE.BufferGeometry();
    this.ropeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROPE_MAX * 6), 3));
    this.ropeGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(ROPE_MAX * 6).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.ropeGeo.setIndex(Array.from({ length: ROPE_MAX - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    this.rope = new THREE.Mesh(this.ropeGeo, kit.rope);
    this.rope.frustumCulled = false;
    this.rope.visible = false;
    scene.add(this.group, this.rope);
    this.u = null;
  }
  /** `hold`: the line's cells and how far down it the cart hangs, { cells, u }, or null. */
  update(w, dt, hold, working) {
    this.group.position.set(w.x + 0.5, w.y, w.z + 0.5);
    this.group.rotation.y = Math.PI - (w.facing * Math.PI) / 2;
    if (working) this.drum.rotation.x += dt * 1.2;
    const u = hold ? Math.min(hold.u, ROPE_MAX - 4) : null;
    if (u === this.u) return;
    if (u !== null && this.u !== null) this.drum.rotation.x += (u - this.u) / DRUM.r;
    this.u = u;
    this.rope.visible = u !== null;
    if (u !== null) this.lay(w, hold.cells, u);
  }
  /** The rope: off the top of the drum, down to the first rail, then along between the rails. */
  lay(w, cells, u) {
    const P = this.ropeGeo.attributes.position, yaw = this.group.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    let n = 0, last = null;
    const point = (x, y, z) => {
      if (n >= ROPE_MAX) return;
      const dx = last ? x - last[0] : s, dz = last ? z - last[1] : c, l = Math.hypot(dx, dz) || 1, a = (-dz / l) * 0.045, b = (dx / l) * 0.045;
      P.setXYZ(n * 2, x - a, y, z - b); P.setXYZ(n * 2 + 1, x + a, y, z + b);
      n++; last = [x, z];
    };
    point(this.group.position.x + s * DRUM.z, w.y + DRUM.y + DRUM.r, this.group.position.z + c * DRUM.z);
    for (let i = 0; i < u; i++) { const p = railPoint(cells, i); point(p.x, p.y + 0.24, p.z); }
    const p = railPoint(cells, u);
    point(p.x, p.y + 0.3, p.z);
    P.needsUpdate = true;
    this.ropeGeo.setDrawRange(0, Math.max(0, (n - 1) * 6));
  }
  drop() { this.group.removeFromParent(); this.rope.removeFromParent(); this.ropeGeo.dispose(); }
}

/** Every cart and winch near you. */
export class MineCartView {
  constructor(scene) { this.scene = scene; this.carts = new Map(); this.winches = new Map(); }

  /** `holds(w)`: what a winch's rope holds; `near(x, z)`: worth drawing; `working(w)`: it digs now. */
  update(carts, winches, dt, { holds, near, working }) {
    this.sync(this.carts, carts.list, (c) => { const o = carts.cellOf(c); return near(o.x, o.z); }, OneCart, (v, c) => v.update(c, carts, dt));
    this.sync(this.winches, winches.list, (w) => near(w.x, w.z), OneWinch, (v, w) => v.update(w, dt, holds(w), working(w)));
  }
  sync(map, list, near, Make, draw) {
    if (!list.length && !map.size) return;
    const seen = new Set();
    for (const o of list) {
      if (!near(o)) continue;
      seen.add(o.id);
      if (!map.has(o.id)) map.set(o.id, new Make(this.scene));
      draw(map.get(o.id), o);
    }
    for (const [id, v] of map) if (!seen.has(id)) { v.drop(); map.delete(id); }
  }
  clear() { for (const map of [this.carts, this.winches]) { for (const v of map.values()) v.drop(); map.clear(); } }
}
