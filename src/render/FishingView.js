import * as THREE from 'three';
import { FISH_SHAPES } from '../config/fish.js';
import { heldGeometryFor } from './heldModel.js';

/**
 * FISH-1: what you see when you fish, in the world itself: the line from the
 * rod's tip, the float, the fish under it and the splashes. Everything is
 * square pixels, the fish too: its letters (config/fish.js) given thickness
 * and cut in three, so it bends as it swims.
 */

/** Pixels thick, by how far a pixel is from the edge of the body: round in the middle, thin at the rim. Fins are one. */
const ROUND = [2, 3, 4, 5];
const SHADOW = 0x10262c;
const LINE = 18, DROPS = 40;
const X = new THREE.Vector3(1, 0, 0);

/** One fish as three pieces (tail, middle, head), a block long, nose to +x, middle at 0. */
export function fishPieces(fish) {
  const rows = FISH_SHAPES[fish.shape], h = rows.length, w = Math.max(...rows.map((r) => r.length)), px = 1 / w;
  const at = (x, y) => rows[y]?.[x] ?? '.';
  const body = (x, y) => { const c = at(x, y); return c !== '.' && c !== 'f'; };
  const thick = (x, y) => {
    const c = at(x, y);
    if (c === '.' || c === 'f') return c === 'f' ? 1 : 0;
    let d = 0;
    while (d < 3 && body(x - d - 1, y) && body(x + d + 1, y) && body(x, y - d - 1) && body(x, y + d + 1)) d++;
    return ROUND[d] + (c === 'E' ? 1 : 0);
  };
  const cuts = [Math.round(w * 0.24), Math.round(w * 0.52), w];
  const c = new THREE.Color();
  return cuts.map((to, i) => {
    const from = i ? cuts[i - 1] : 0, joint = (i === 0 ? to : from) * px - 0.5;
    const pos = [], nor = [], col = [], index = [];
    const quad = (a, b, d, e, n, hex) => {
      const k = pos.length / 3;
      pos.push(...a, ...b, ...d, ...e);
      c.setHex(hex);
      for (let j = 0; j < 4; j++) { nor.push(...n); col.push(c.r, c.g, c.b); }
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    for (let y = 0; y < h; y++) for (let x = from; x < to; x++) {
      const t = thick(x, y);
      if (!t) continue;
      const ch = at(x, y), hex = fish.colours[ch === 'f' ? 'F' : ch] ?? 0x888888;
      const x0 = x * px - 0.5 - joint, x1 = x0 + px, y1 = (h / 2 - y) * px, y0 = y1 - px, z = t * px * 0.5;
      quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], hex);
      quad([x1, y0, -z], [x0, y0, -z], [x0, y1, -z], [x1, y1, -z], [0, 0, -1], hex);
      if (thick(x, y - 1) < t) quad([x0, y1, z], [x1, y1, z], [x1, y1, -z], [x0, y1, -z], [0, 1, 0], hex);
      if (thick(x, y + 1) < t) quad([x0, y0, -z], [x1, y0, -z], [x1, y0, z], [x0, y0, z], [0, -1, 0], hex);
      if (thick(x + 1, y) < t || x + 1 === to) quad([x1, y0, z], [x1, y0, -z], [x1, y1, -z], [x1, y1, z], [1, 0, 0], hex);
      if (thick(x - 1, y) < t || x === from) quad([x0, y0, -z], [x0, y0, z], [x0, y1, z], [x0, y1, -z], [-1, 0, 0], hex);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(index);
    return { geometry: g, joint };
  });
}

export class FishingView {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    const white = () => new THREE.MeshLambertMaterial({ color: 0xffffff });
    // The line, in square lengths as the rope is (render/RopeView.js), a quarter as thick.
    this.line = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.016, 0.016), new THREE.MeshBasicMaterial({ color: 0xffffff }), LINE);
    this.line.frustumCulled = false;
    this.group.add(this.line);
    // The float: a red cap, a white band, a stick through it.
    this.float = new THREE.Group();
    for (const [w, h, y, color] of [[0.16, 0.1, 0.09, 0xd2402c], [0.16, 0.08, 0, 0xf4f0e2], [0.05, 0.12, 0.2, 0xd2402c], [0.05, 0.14, -0.1, 0x3a2a1c]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshLambertMaterial({ color }));
      m.position.y = y;
      this.float.add(m);
    }
    this.float.scale.setScalar(1.35);
    this.group.add(this.float);
    // The bite: a mark in square pixels over the float, turned to you.
    this.mark = new THREE.Group();
    const gold = new THREE.MeshBasicMaterial({ color: 0xffd45a }), ink = new THREE.MeshBasicMaterial({ color: 0x2b1d12 });
    for (const [w, h, y, z, m] of [[0.2, 0.44, 0.3, 0, ink], [0.12, 0.36, 0.3, 0.03, gold], [0.2, 0.2, -0.02, 0, ink], [0.12, 0.12, -0.02, 0.03, gold]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), m);
      b.position.set(0, y, z);
      this.mark.add(b);
    }
    this.group.add(this.mark);
    this.drops = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), white(), DROPS);
    this.drops.frustumCulled = false;
    this.group.add(this.drops);
    this.bits = []; // { x, y, z, vx, vy, vz, size, left, ring }
    this.fish = new THREE.Group();
    this.group.add(this.fish);
    this.skin = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.dark = new THREE.MeshBasicMaterial({ color: SHADOW });
    this.pieces = [];
    this.kinds = new Map();
    this.beat = 0;
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.mid = new THREE.Vector3(); this.way = new THREE.Vector3();
    this.turn = new THREE.Quaternion(); this.size = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.colour = new THREE.Color();
    this.hide();
  }

  hide() {
    this.group.visible = false; this.fish.visible = this.line.visible = this.float.visible = this.mark.visible = false;
    this.bits.length = 0;
  }

  /** Puts a kind on: its pieces are built once and kept. */
  setFish(fish) {
    if (this.kind === fish?.id) return;
    this.kind = fish?.id ?? null;
    this.fish.clear(); this.pieces = [];
    if (!fish) return;
    if (!this.kinds.has(fish.id)) this.kinds.set(fish.id, fishPieces(fish));
    const [tail, middle, head] = this.kinds.get(fish.id).map(({ geometry, joint }) => {
      const mesh = new THREE.Mesh(geometry, this.skin);
      mesh.position.x = joint;
      mesh.frustumCulled = false;
      return mesh;
    });
    this.pieces = [tail, middle, head];
    this.fish.add(tail, middle, head);
  }

  /** The fish: where, which way its nose is, how long. `dark` is the shape under the water, `beat` how fast it swims. */
  showFish(dt, { x, y, z, yaw = 0, pitch = 0, roll = 0, long = 1, dark = false, beat = 6, bend = 0.35, turn = null }) {
    this.group.visible = this.fish.visible = true;
    this.beat += dt * beat;
    this.fish.position.set(x, y, z);
    this.fish.rotation.set(roll, yaw, pitch, 'YZX');
    this.fish.scale.setScalar(long);
    const s = Math.sin(this.beat);
    const [tail, middle, head] = this.pieces;
    if (!tail) return;
    for (const p of this.pieces) p.material = dark ? this.dark : this.skin;
    // The tail swings behind the joint and the head nods the other way.
    tail.rotation.y = s * bend * 1.5; middle.rotation.y = 0; head.rotation.y = 0;
    if (turn) this.fish.quaternion.copy(turn); else this.fish.rotation.y += s * bend * 0.22;
  }

  hideFish() { this.fish.visible = false; }

  showFloat(x, y, z, tilt = 0) {
    this.group.visible = this.float.visible = true;
    this.float.position.set(x, y, z);
    this.float.rotation.set(tilt * 0.7, 0, tilt);
  }

  hideFloat() { this.float.visible = this.mark.visible = false; }

  /** The mark over the float: `t` seconds since the bite, `yaw` the way you look. */
  showMark(on, { x, y, z, t = 0, yaw = 0 } = {}) {
    this.mark.visible = on;
    if (!on) return;
    this.mark.position.set(x, y + 0.65 + Math.min(1, t * 9) * 0.15, z);
    this.mark.rotation.y = yaw;
    this.mark.scale.setScalar(1 + Math.max(0, 0.6 - t * 5) + (Math.floor(t * 8) % 2) * 0.08);
  }

  /** The line from the rod's tip: it hangs when slack and reddens as it tightens. */
  showLine(from, to, { sag = 0.4, strain = 0 } = {}) {
    this.group.visible = this.line.visible = true;
    const at = (t, out) => out.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - sag * 4 * t * (1 - t), from.z + (to.z - from.z) * t);
    this.colour.setHex(0xeeeae0).lerp(this.red ??= new THREE.Color(0xe03a1e), Math.max(0, (strain - 0.45) / 0.55));
    at(0, this.a);
    for (let i = 0; i < LINE; i++) {
      at((i + 1) / LINE, this.b);
      this.way.subVectors(this.b, this.a);
      const len = this.way.length() || 1e-3;
      this.turn.setFromUnitVectors(X, this.way.divideScalar(len));
      this.mid.addVectors(this.a, this.b).multiplyScalar(0.5);
      this.line.setMatrixAt(i, this.m.compose(this.mid, this.turn, this.size.set(len * 1.03, 1, 1)));
      this.line.setColorAt(i, this.colour);
      this.a.copy(this.b);
    }
    this.line.instanceMatrix.needsUpdate = true;
    this.line.instanceColor.needsUpdate = true;
  }

  hideLine() { this.line.visible = false; }

  /** Drops thrown up at a spot, and a square ring that runs out over the water. `way` leans them to one side. */
  splash(x, y, z, { n = 10, high = 3, ring = true, way = null } = {}) {
    this.group.visible = true;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, out = 0.4 + Math.random() * 1.1;
      this.bits.push({ x, y, z, vx: Math.cos(a) * out + (way?.x ?? 0) * 2.4, vy: high * (0.5 + Math.random() * 0.6), vz: Math.sin(a) * out + (way?.z ?? 0) * 2.4, size: 0.05 + Math.random() * 0.06, left: 1.2, floor: y });
    }
    if (ring) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.bits.push({ x, y: y + 0.01, z, vx: Math.cos(a) * 1.1, vy: 0, vz: Math.sin(a) * 1.1, size: 0.09, left: 0.7, ring: true });
    }
    if (this.bits.length > DROPS) this.bits.splice(0, this.bits.length - DROPS);
  }

  step(dt) {
    if (!this.group.visible) return;
    const bits = this.bits;
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.left -= dt;
      b.x += b.vx * dt; b.z += b.vz * dt;
      if (!b.ring) { b.vy -= 11 * dt; b.y += b.vy * dt; }
      if (b.left <= 0 || (!b.ring && b.vy < 0 && b.y < b.floor)) bits.splice(i, 1);
    }
    this.drops.count = bits.length;
    this.drops.visible = bits.length > 0;
    for (let i = 0; i < bits.length; i++) {
      const b = bits[i], s = b.ring ? b.size * (0.4 + b.left) : b.size;
      this.drops.setMatrixAt(i, this.m.compose(this.mid.set(b.x, b.y, b.z), this.turn.identity(), this.size.set(s, b.ring ? 0.02 : s, s)));
    }
    this.drops.instanceMatrix.needsUpdate = true;
  }
}

/** The rod in your hand bends: `k` 0 to 1 pulls its tip down and `side` pulls it across. */
export function bendRod(hand, k, side = 0) {
  if (hand?.key !== 'fishing_rod') return;
  const rest = heldGeometryFor({ itemId: 'fishing_rod' });
  if (!hand.rodBend || hand.rodBend.rest !== rest) hand.rodBend = { rest, geometry: rest.clone() };
  const now = hand.rodBend.geometry;
  hand.item.geometry = now;
  const a = rest.attributes.position.array, b = now.attributes.position.array, top = ROD_TIP.y;
  for (let i = 0; i < a.length; i += 3) {
    const t = Math.max(0, a[i + 1] / top), f = t * t;
    b[i] = a[i] - f * k * 0.95; b[i + 1] = a[i + 1] - f * k * 0.42; b[i + 2] = a[i + 2] + f * side * 0.3;
  }
  now.attributes.position.needsUpdate = true;
  hand.rodBend.tip = { x: ROD_TIP.x - k * 0.95, y: ROD_TIP.y - k * 0.42, z: side * 0.3 };
}

/** The end of the rod in its own drawing (render/heldModel.js), middle of the haft at 0. */
export const ROD_TIP = { x: -0.02, y: 2.25, z: 0 };

/** Where the rod's tip is in the world, into `out`; false when your hand is not on screen. */
export function rodTip(hand, out) {
  if (!hand?.group.visible || hand.key !== 'fishing_rod') return false;
  const t = hand.rodBend?.tip ?? ROD_TIP;
  hand.item.updateWorldMatrix(true, false);
  hand.item.localToWorld(out.set(t.x, t.y, t.z));
  return true;
}
