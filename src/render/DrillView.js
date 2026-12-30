import * as THREE from 'three';
import { BLOCKS_BY_ID, FACING_STEP } from '../config/blocks.js';
import { ORES, drillAt } from '../duilt/Drills.js';
import { CRACK_STAGES, crackTile } from './CrackView.js';

/**
 * The Mining Drill, drawn (UNDER-7, duilt/Drills.js). In its own frame the
 * front is +z, the floor y = 0 and the middle of its three by three the
 * origin: tracks, an iron body banded with brass, a chest on its back, a coal
 * hopper on top, two lamps, and on its nose a stack of toothed wheels with a
 * cone turning in front. Running, a boom lifts the stack to the middle of the
 * tunnel and a folding frame spreads the wheels over the whole face: 2 by 2
 * for a tunnel of 5, 3 by 3 for 7, 4 by 4 for 10.
 *
 * Every face is painted here, 16 pixels to a block like the blocks round it,
 * with a light edge, a dark edge and rivets, on one sheet for all of it. One
 * drill is six draws: body, glow, track links, wheels, bars and cone. The
 * cracks, the chips and the sparks are one pool each for all drills.
 */

const P = 16; // pixels a block
const SHEET_W = 256, SHEET_H = 256;
/** The storybook palette's iron, brass and wood (config/palette.js), darkest to lightest. */
const TONES = {
  iron: [0x5b5868, 0x7c7889, 0x9c98a9, 0xc4c0d0],
  dark: [0x24222c, 0x35323f, 0x474352, 0x635e70],
  brass: [0x74583a, 0xa17f50, 0xc9a86c, 0xf0dcab],
  steel: [0x6f6c80, 0x9f9cae, 0xc0bdcc, 0xefecf6],
  wood: [0x744b3a, 0x94654b, 0xa8724e, 0xc08e64],
  coal: [0x131218, 0x1f1d26, 0x2d2a36, 0x4d495a],
  oak: [0x5a3b2c, 0x7a543c, 0x94694a, 0xb48558], rope: [0x8a6a44, 0xa98556, 0xc4a06c, 0xe0c290], stone: [0x6d6a76, 0x86838f, 0x9d9aa6, 0xb9b6c0], // AGE-6
};
const LAMP_ON = new THREE.Color(0xfff0b8), LAMP_OFF = new THREE.Color(0xb9b3a6), FIRE_ON = new THREE.Color(0xff8a2e), FIRE_OFF = new THREE.Color(0x3a2622);

const hash = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** One sheet of painted faces. `face(w, h, tone, mark)` paints one the first time and answers its corners in 0..1. */
export class Sheet {
  constructor() {
    this.data = new Uint8Array(SHEET_W * SHEET_H * 4).fill(255);
    this.x = this.y = this.row = 0;
    this.done = new Map();
  }
  put(x, y, hex) { const o = (y * SHEET_W + x) * 4; this.data[o] = hex >> 16; this.data[o + 1] = (hex >> 8) & 255; this.data[o + 2] = hex & 255; }
  face(w, h, tone, mark = '') {
    w = Math.max(1, Math.min(64, Math.round(w))); h = Math.max(1, Math.min(64, Math.round(h)));
    const key = `${w}x${h}:${tone}:${mark}`;
    if (!this.done.has(key)) {
      if (this.x + w > SHEET_W) { this.x = 0; this.y += this.row; this.row = 0; }
      if (this.y + h > SHEET_H) { this.y = 0; this.x = 0; } // never happens with the parts below (tests/drill.test.mjs)
      const at = { x: this.x, y: this.y };
      this.paint(at.x, at.y, w, h, TONES[tone], mark, this.done.size);
      this.x += w; this.row = Math.max(this.row, h);
      this.done.set(key, [at.x / SHEET_W, at.y / SHEET_H, (at.x + w) / SHEET_W, (at.y + h) / SHEET_H]);
    }
    return this.done.get(key);
  }
  /** y = 0 is the bottom row of a face. */
  paint(ox, oy, w, h, t, mark, salt) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const edge = Math.min(x, y, w - 1 - x, h - 1 - y), n = hash(x, y, salt);
      let c = n < 0.14 ? t[1] : t[2];
      if (w > 3 && h > 3) {
        if (y === h - 1 || x === 0) c = t[3];
        if (y === 0 || x === w - 1) c = t[1];
        if (y === 0 && n < 0.6) c = t[0];
      }
      if (mark.includes('flat')) c = y === h - 1 && h > 2 ? t[3] : t[2];
      if (mark.includes('rivet') && w > 7 && h > 7 && edge === 2 && (x === 2 || x === w - 3 || (w > 18 && x === (w >> 1))) && (y === 2 || y === h - 3)) c = t[3];
      if (mark.includes('plate') && h > 10 && y === (h >> 1)) c = t[0];
      if (mark.includes('plank')) { if (y % 4 === 0) c = t[0]; else if (y % 4 === 3 && n > 0.3) c = t[3]; else c = n < 0.25 ? t[1] : t[2]; }
      if (mark.includes('grille') && x > 1 && x < w - 2 && y > 1 && y < h - 2) c = y % 3 === 0 ? t[0] : y % 3 === 1 ? TONES.dark[1] : t[1];
      if (mark.includes('lumps')) c = n < 0.3 ? t[0] : n < 0.75 ? t[1] : n < 0.93 ? t[2] : t[3];
      if (mark.includes('stripe')) { if ((x + y) % 8 < 4) c = TONES.dark[1]; }
      if (mark.includes('wheels')) { // three road wheels seen from the side
        c = n < 0.2 ? TONES.dark[0] : TONES.dark[1];
        for (let i = 0; i < 3; i++) {
          const r = Math.hypot(x + 0.5 - w * (i + 0.5) / 3, y + 0.5 - h / 2);
          if (r < h * 0.46) c = r > h * 0.33 ? t[1] : r > h * 0.16 ? t[2] : TONES.brass[2];
          if (r < h * 0.46 && y > h * 0.62 && r > h * 0.33) c = t[3];
        }
      }
      if (mark.includes('gear')) { // a toothed wheel's plate: a dark web, a bright rim, a brass hub
        const cx = x + 0.5 - w / 2, cy = y + 0.5 - h / 2, r = Math.hypot(cx, cy) / (w / 2), corner = Math.abs(cx) + Math.abs(cy) > w * 0.76;
        c = r < 0.26 ? TONES.brass[r < 0.12 ? 3 : 2] : r < 0.34 ? TONES.dark[0] : r < 0.72 ? (Math.abs(cx) < 1.2 || Math.abs(cy) < 1.2 ? t[2] : TONES.dark[2]) : r < 0.98 ? t[n < 0.2 ? 1 : 2] : t[2];
        if (corner) c = TONES.steel[3];
      }
      if (mark.includes('lock') && Math.abs(x + 0.5 - w / 2) < 2 && y > h * 0.4 && y < h * 0.8) c = Math.abs(x + 0.5 - w / 2) < 1 && y < h * 0.62 ? TONES.dark[0] : TONES.brass[3];
      this.put(ox + x, oy + y, c);
    }
  }
  texture() {
    const tex = new THREE.DataTexture(this.data, SHEET_W, SHEET_H, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }
}

/** Collects painted boxes into one geometry. */
export class Parts {
  constructor(sheet) { this.sheet = sheet; this.pos = []; this.nor = []; this.uv = []; this.idx = []; }
  /**
   * A box from (x0, y0, z0) to (x1, y1, z1) in `tone`. `marks` paints it: a
   * word for every side, or { side, front, back, top }. `skip` leaves out
   * faces nobody sees ('bottom', 'front', ...). `twist` turns it about z.
   */
  box(x0, y0, z0, x1, y1, z1, tone, marks = '', { skip = '', twist = 0 } = {}) {
    const of = (k) => (typeof marks === 'string' ? marks : marks[k] ?? marks.all ?? '');
    const w = (x1 - x0) * P, h = (y1 - y0) * P, d = (z1 - z0) * P;
    const face = (name, n, a, b, c, e, fw, fh, mark) => {
      if (skip.includes(name)) return;
      const [u0, v0, u1, v1] = this.sheet.face(fw, fh, tone, mark), at = this.pos.length / 3, co = Math.cos(twist), si = Math.sin(twist);
      for (const p of [a, b, c, e]) this.pos.push(p[0] * co - p[1] * si, p[0] * si + p[1] * co, p[2]);
      for (let i = 0; i < 4; i++) this.nor.push(n[0] * co - n[1] * si, n[0] * si + n[1] * co, n[2]);
      this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      this.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
    };
    face('front', [0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], w, h, of('front'));
    face('back', [0, 0, -1], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], w, h, of('back'));
    face('right', [1, 0, 0], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], d, h, of('side'));
    face('left', [-1, 0, 0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], d, h, of('side'));
    face('top', [0, 1, 0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], w, d, of('top'));
    face('bottom', [0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], w, d, of('bottom'));
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}

/** The track runs round two ends of radius R, their middles at z = TZ0 and TZ1. */
const TRACK = { x: 0.8, wide: 0.4, r: 0.3, y: 0.34, z0: -1.06, z1: 0.6, links: 15 };
const TRACK_LONG = 2 * (TRACK.z1 - TRACK.z0) + 2 * Math.PI * TRACK.r;
/** The lamps' middles, and where the boom leaves the body. */
const LAMP = { x: 0.62, y: 1.62, z: 0.72 };
const NOSE = { y: 0.98, z: 0.86 };

/** Everything all drills share: the sheet, the shapes, the materials. Made once, the first time one is drawn. */
let kit = null;
function makeKit() {
  const sheet = new Sheet();
  const body = new Parts(sheet);
  // Tracks: the plate with its road wheels, and a guard over each.
  for (const s of [-1, 1]) {
    const inner = s * 0.62, outer = s * 0.94, x0 = Math.min(inner, outer), x1 = Math.max(inner, outer);
    body.box(x0, 0.06, -1.3, x1, 0.66, 0.84, 'iron', { side: 'wheels', all: '' }, { skip: s > 0 ? 'left-bottom-top' : 'right-bottom-top' });
    body.box(s > 0 ? 0.6 : -1.02, 0.72, -1.4, s > 0 ? 1.02 : -0.6, 0.82, 0.92, 'brass', '');
  }
  // The frame, and the engine with its bands.
  body.box(-0.62, 0.2, -1.34, 0.62, 0.86, 0.86, 'dark', { all: 'rivet', front: 'stripe' });
  body.box(-0.7, 0.82, -0.42, 0.7, 1.42, 0.78, 'iron', { side: 'rivet-plate', front: 'rivet', top: 'rivet' }, { skip: 'bottom' });
  body.box(-0.745, 0.82, -0.44, 0.745, 1.465, -0.3, 'brass', '', { skip: 'bottom' });
  body.box(-0.745, 0.82, 0.66, 0.745, 1.465, 0.82, 'brass', '', { skip: 'bottom' });
  body.box(-0.78, 0.96, 0.02, 0.78, 1.26, 0.44, 'dark', { side: 'grille' }, { skip: 'front-back-top-bottom' });
  // The collar the boom comes out of.
  body.box(-0.42, 0.62, 0.8, 0.42, 1.34, 0.96, 'brass', 'rivet', { skip: 'back' });
  // The coal hopper: a neck, a flared mouth and the coal in it.
  body.box(-0.34, 1.42, -0.2, 0.34, 1.58, 0.4, 'dark', '', { skip: 'bottom-top' });
  body.box(-0.5, 1.56, -0.34, 0.5, 1.92, 0.54, 'iron', { all: 'rivet', top: 'lumps' }, { skip: 'top' });
  body.box(-0.43, 1.76, -0.27, 0.43, 1.93, 0.47, 'coal', 'lumps', { skip: 'bottom-left-right-front-back' });
  for (const [x, z, s, h] of [[-0.22, -0.06, 0.3, 0.16], [0.12, 0.2, 0.36, 0.22], [0.2, -0.12, 0.24, 0.12], [-0.18, 0.28, 0.24, 0.1]]) body.box(x - s / 2, 1.9, z - s / 2, x + s / 2, 1.93 + h, z + s / 2, 'coal', 'lumps', { skip: 'bottom' });
  body.box(-0.53, 1.88, -0.37, 0.53, 1.96, -0.27, 'brass', '');
  body.box(-0.53, 1.88, 0.47, 0.53, 1.96, 0.57, 'brass', '');
  body.box(-0.53, 1.88, -0.27, -0.43, 1.96, 0.47, 'brass', '', { skip: 'front-back' });
  body.box(0.43, 1.88, -0.27, 0.53, 1.96, 0.47, 'brass', '', { skip: 'front-back' });
  // Its chimney.
  body.box(-0.68, 1.42, -0.36, -0.52, 2.06, -0.2, 'dark', '', { skip: 'bottom' });
  body.box(-0.72, 2.02, -0.4, -0.48, 2.12, -0.16, 'brass', '');
  // A pipe along each side, from the cylinder to the engine.
  for (const s of [-1, 1]) body.box(s > 0 ? 0.74 : -0.84, 1.3, -0.3, s > 0 ? 0.84 : -0.74, 1.39, 0.66, 'brass', 'flat', { skip: 'front-back' });
  // The chest on its back, strapped down.
  body.box(-0.64, 0.86, -1.42, 0.64, 1.32, -0.52, 'wood', { all: 'plank' }, { skip: 'bottom' });
  body.box(-0.67, 1.32, -1.45, 0.67, 1.56, -0.5, 'wood', { all: 'plank' }, { skip: '' });
  for (const z of [-1.3, -0.74]) body.box(-0.69, 0.86, z, 0.69, 1.6, z + 0.12, 'brass', '', { skip: 'bottom' });
  body.box(-0.1, 1.14, -1.5, 0.1, 1.42, -1.42, 'brass', { back: 'lock', all: '' }, { skip: 'front' });
  // The lamps' housings.
  for (const s of [-1, 1]) {
    body.box(s * LAMP.x - 0.17, LAMP.y - 0.17, LAMP.z - 0.2, s * LAMP.x + 0.17, LAMP.y + 0.17, LAMP.z + 0.12, 'brass', '');
    body.box(s * LAMP.x - 0.05, 1.42, LAMP.z - 0.12, s * LAMP.x + 0.05, LAMP.y - 0.17, LAMP.z + 0.02, 'dark', '', { skip: 'top-bottom' });
  }

  // What glows: the lamps' glass, and the fire behind its door at the side.
  const lamp = new Parts(sheet), fire = new Parts(sheet);
  for (const s of [-1, 1]) lamp.box(s * LAMP.x - 0.125, LAMP.y - 0.125, LAMP.z + 0.1, s * LAMP.x + 0.125, LAMP.y + 0.125, LAMP.z + 0.15, 'steel', '', { skip: 'back' });
  for (const s of [-1, 1]) for (const y of [1.02, 1.12]) fire.box(s > 0 ? 0.77 : -0.79, y, 0.08, s > 0 ? 0.79 : -0.77, y + 0.055, 0.38, 'steel', '', { skip: s > 0 ? 'left-front-back-top-bottom' : 'right-front-back-top-bottom' });

  // A link of the track, lying along z with its outside up.
  const link = new Parts(sheet).box(-TRACK.wide / 2, -0.08, -0.19, TRACK.wide / 2, 0.03, 0.19, 'dark', '', { skip: 'bottom-front-back' }).box(-TRACK.wide / 2 - 0.02, 0.02, -0.08, TRACK.wide / 2 + 0.02, 0.09, 0.08, 'iron', 'flat', { skip: 'bottom' });
  // A cutter wheel two blocks and a bit across, facing z: three square plates turned a third of a corner each.
  const wheel = new Parts(sheet);
  for (let i = 0; i < 3; i++) wheel.box(-0.84, -0.84, -0.13 - i * 0.025, 0.84, 0.84, 0.13 + i * 0.025, 'iron', { front: 'gear', back: 'gear', all: 'flat' }, { twist: i * Math.PI / 6 });
  wheel.box(-0.2, -0.2, -0.3, 0.2, 0.2, 0.3, 'brass', '');
  // The cone: square steps, each turned on from the last, so its edges run round it like a thread.
  const cone = new Parts(sheet);
  [[0.62, 0.16], [0.56, 0.16], [0.48, 0.17], [0.39, 0.18], [0.29, 0.18], [0.19, 0.2], [0.1, 0.2]].reduce((z, [r, long], i) => {
    cone.box(-r, -r, z, r, r, z + long, i % 3 === 1 ? 'brass' : 'steel', 'flat', { twist: i * 0.3, skip: 'back' });
    return z + long - 0.02;
  }, 0);
  // A bar one block long and one across, to be stretched from joint to joint.
  const bar = new Parts(sheet).box(-0.5, -0.5, 0, 0.5, 0.5, 1, 'steel', '', { skip: 'front-back' });

  const map = sheet.texture();
  const metal = new THREE.MeshLambertMaterial({ map });
  const cracks = Array.from({ length: CRACK_STAGES }, (_, i) => {
    const t = new THREE.DataTexture(crackTile(i), 16, 16, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  });
  return {
    sheet, metal, cracks, body: body.geometry(), lamp: lamp.geometry(), fire: fire.geometry(), link: link.geometry(), wheel: wheel.geometry(), cone: cone.geometry(), bar: bar.geometry(),
    barMetal: new THREE.MeshLambertMaterial({ map, color: 0xd9b26a }),
  };
}
const kitOf = () => (kit ??= makeKit());

/** The middles of a tunnel's wheels, from the middle of its face. */
export function wheelGrid(size) {
  const n = size === 5 ? 2 : size === 7 ? 3 : 4, gap = size === 5 ? 2.5 : size === 7 ? 2.36 : 2.52, out = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push([(c - (n - 1) / 2) * gap, (r - (n - 1) / 2) * gap]);
  return { n, gap, at: out };
}
const WHEELS_MAX = 16, BARS_MAX = 44;

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), D = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const ease = (t) => t * t * (3 - 2 * t);
const near = (a, b, step) => (a < b ? Math.min(b, a + step) : Math.max(b, a - step));

class OneDrill {
  constructor(scene) {
    const k = kitOf();
    this.scene = scene;
    this.group = new THREE.Group();
    this.inner = new THREE.Group(); // what shakes
    this.group.add(this.inner);
    const add = (mesh, to = this.inner) => { to.add(mesh); return mesh; };
    this.body = add(new THREE.Mesh(k.body, k.metal));
    this.lampMat = new THREE.MeshBasicMaterial({ color: LAMP_OFF });
    this.fireMat = new THREE.MeshBasicMaterial({ color: FIRE_OFF });
    this.lamp = add(new THREE.Mesh(k.lamp, this.lampMat));
    this.fire = add(new THREE.Mesh(k.fire, this.fireMat));
    this.links = add(new THREE.InstancedMesh(k.link, k.metal, TRACK.links * 2));
    this.wheels = add(new THREE.InstancedMesh(k.wheel, k.metal, WHEELS_MAX));
    this.bars = add(new THREE.InstancedMesh(k.bar, k.barMetal, BARS_MAX));
    this.cone = add(new THREE.Mesh(k.cone, k.metal));
    for (const m of [this.body, this.wheels, this.cone]) m.castShadow = true;
    this.cracks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), k.cracks[0], 100);
    this.cracks.count = 0;
    scene.add(this.group, this.cracks);
    for (const m of [this.links, this.wheels, this.bars, this.cracks]) m.frustumCulled = false;
    this.open = 0; this.spin = 0; this.reach = 0; this.travel = 0; this.lit = 0; this.time = 0; this.links0 = null;
    this.size = null; this.plan = null; this.light = null;
  }

  /** `s`: seconds. `work`: whether it is cutting now. */
  update(d, dt, { work, fx, world }) {
    const at = drillAt(d);
    this.time += dt;
    this.group.position.set(at.x, at.y, at.z);
    this.group.rotation.y = Math.PI - (d.facing * Math.PI) / 2;
    // Folded until it runs. A size chosen while it stands still is taken before it opens.
    if (this.open <= 0.001 || this.size === null) this.size = d.size;
    this.open = near(this.open, d.running ? 1 : 0, dt / 1.6);
    const cutting = work && this.open > 0.98 && !(d.roll > 0) && !d.held;
    this.spin += dt * (work ? 1 : 0) * (cutting ? 3.4 : 1.6) * this.open;
    this.lit = near(this.lit, d.running ? 1 : 0, dt * 3);
    this.lampMat.color.lerpColors(LAMP_OFF, LAMP_ON, this.lit);
    this.fireMat.color.lerpColors(FIRE_OFF, FIRE_ON, this.lit * (0.85 + 0.15 * Math.sin(this.time * 9)));
    // The engine's shake, harder with its teeth in the rock.
    const shake = work ? (cutting ? 1 : 0.4) : 0;
    this.inner.position.set(Math.sin(this.time * 47) * 0.006 * shake, Math.abs(Math.sin(this.time * 33)) * 0.014 * shake, Math.sin(this.time * 41) * 0.006 * shake);
    this.inner.rotation.z = Math.sin(this.time * 37) * 0.003 * shake;

    const [fx0, fz0] = FACING_STEP[d.facing], pos = (at.x * fx0 + at.z * fz0);
    this.rollLinks(pos);
    this.place(d, cutting);
    this.drawCracks(d, world);
    this.shine(d, at, world, fx0, fz0);
    if (cutting && d.plan?.cost) this.chips(d, dt, fx);
    if (work) this.smoke(d, at, dt, fx);
  }

  /** The links go round as the ground goes by. */
  rollLinks(pos) {
    if (this.links0 !== null && Math.abs(pos - this.links0) < 1e-4) return;
    this.links0 = pos;
    const { r, z0, z1, y } = TRACK, flat = z1 - z0, bend = Math.PI * r;
    let i = 0;
    for (const s of [-1, 1]) for (let n = 0; n < TRACK.links; n++) {
      // Along the top it runs forward, so on the ground it stands still.
      let u = (((n / TRACK.links) * TRACK_LONG + pos) % TRACK_LONG + TRACK_LONG) % TRACK_LONG, z, h, a;
      if (u < flat) { z = z0 + u; h = y + r; a = 0; }
      else if (u < flat + bend) { a = (u - flat) / r; z = z1 + Math.sin(a) * r; h = y + Math.cos(a) * r; }
      else if (u < 2 * flat + bend) { z = z1 - (u - flat - bend); h = y - r; a = Math.PI; }
      else { a = Math.PI + (u - 2 * flat - bend) / r; z = z0 + Math.sin(a) * r; h = y + Math.cos(a) * r; }
      M.makeRotationX(a).setPosition(s * TRACK.x, h, z);
      this.links.setMatrixAt(i++, M);
    }
    this.links.instanceMatrix.needsUpdate = true;
  }

  /** The boom, the frame, the wheels and the cone, folded or spread. */
  place(d, cutting) {
    const size = this.size, { n, gap, at } = wheelGrid(size), lift = ease(Math.min(1, this.open * 1.6)), wide = ease(Math.max(0, this.open * 1.6 - 0.6));
    const share = d.plan?.cost ? d.t / d.plan.seconds : 0;
    // How far ahead the wheels work: against the face, pressing in as the step goes on.
    const face = d.cut - 0.5, want = d.running ? face - 0.62 + (d.plan?.cost ? 0.1 + share * 0.3 : 0) : NOSE.z + 0.2;
    this.reach += (want - this.reach) * (this.reach === 0 ? 1 : 0.12);
    const mid = { x: (size === 10 ? 0.5 : 0) * lift, y: NOSE.y + (size / 2 - NOSE.y) * lift, z: Math.max(NOSE.z + 0.2, this.reach) };
    const centre = size === 7 ? 4 : -1;
    for (let i = 0; i < WHEELS_MAX; i++) {
      const on = i < at.length && i !== centre && (i < 4 || wide > 0.02), [ox, oy] = at[i] ?? [0, 0];
      const small = 0.56 + 0.56 * wide * (gap / 2.36), turn = this.spin * (((i % n) + Math.floor(i / n)) % 2 ? -1 : 1) + i * 0.35;
      Q.setFromAxisAngle(Z, turn);
      V.set(mid.x + ox * wide, mid.y + oy * wide, mid.z + (1 - wide) * (i % 4) * 0.13);
      M.compose(V, Q, on ? S.set(small, small, 0.45 + 0.55 * wide) : S.set(0, 0, 0));
      this.wheels.setMatrixAt(i, M);
    }
    this.wheels.instanceMatrix.needsUpdate = true;
    this.cone.position.set(mid.x, mid.y, mid.z + (wide < 1 ? (1 - wide) * 0.42 : 0) + (size === 7 ? -0.1 : 0) - 0.3 * wide);
    this.cone.rotation.z = -this.spin * 1.7;
    this.cone.scale.setScalar(0.9 + 0.35 * wide);

    let b = 0;
    const bar = (ax, ay, az, bx, by, bz, thick) => {
      if (b >= BARS_MAX) return;
      D.set(bx - ax, by - ay, bz - az);
      const long = D.length();
      Q.setFromUnitVectors(Z, D.normalize());
      M.compose(V.set(ax, ay, az), Q, S.set(thick, thick, long));
      this.bars.setMatrixAt(b++, M);
    };
    const back = mid.z - 0.34 - 0.06 * (1 - wide), p = (r, c) => [mid.x + at[r * n + c][0] * wide, mid.y + at[r * n + c][1] * wide];
    if (wide > 0.02) {
      // Scissors along every row, and up both sides: they fold flat with the wheels.
      for (let r = 0; r < n; r++) for (let c = 0; c + 1 < n; c++) {
        const [x0, y0] = p(r, c), [x1] = p(r, c + 1), h = 0.42 + (1 - wide) * 0.5;
        bar(x0, y0 - h, back, x1, y0 + h, back, 0.12);
        bar(x0, y0 + h, back - 0.1, x1, y0 - h, back - 0.1, 0.12);
      }
      for (const c of [0, n - 1]) for (let r = 0; r + 1 < n; r++) { const [x0, y0] = p(r, c), [, y1] = p(r + 1, c); bar(x0, y0, back - 0.05, x0, y1, back - 0.05, 0.16); }
    }
    // The boom, and the four struts that hold the frame up.
    bar(0, NOSE.y, NOSE.z - 0.05, mid.x, mid.y, back, 0.34);
    if (wide > 0.02) for (const s of [0, n - 1]) {
      const side = s ? 1 : -1, low = p(0, s), high = p(Math.min(n - 1, 2), s);
      bar(side * 0.6, 0.7, 0.8, low[0], low[1], back, 0.14);
      bar(side * 0.6, 1.36, 0.74, high[0], high[1], back, 0.14);
    }
    this.bars.count = b;
    this.bars.instanceMatrix.needsUpdate = true;
  }

  /** Cracks over every block of the layer being cut, as far along as the step is. */
  drawCracks(d, world) {
    const plan = d.running ? d.plan : null;
    if (!plan?.cost || (d.roll ?? 0) > 0) { this.cracks.count = 0; this.plan = null; return; }
    if (this.plan !== plan) {
      this.plan = plan;
      const [fx, fz] = FACING_STEP[d.facing];
      let n = 0;
      for (const c of plan.cells) {
        if (world.isCollidable(c.x - fx, c.y, c.z - fz)) continue; // still behind something
        Q.setFromAxisAngle(S.set(0, 1, 0), -(d.facing * Math.PI) / 2);
        M.makeRotationFromQuaternion(Q).multiply(new THREE.Matrix4().makeRotationZ(((c.x * 3 + c.y * 5 + c.z * 7) & 3) * Math.PI / 2));
        M.setPosition(c.x + 0.5 - fx * 0.506, c.y + 0.5, c.z + 0.5 - fz * 0.506);
        if (n < 100) this.cracks.setMatrixAt(n++, M);
      }
      this.cracksN = n;
      this.cracks.instanceMatrix.needsUpdate = true;
    }
    const share = d.t / plan.seconds, stage = Math.floor(share * (CRACK_STAGES + 1)) - 1;
    this.cracks.count = stage < 0 ? 0 : this.cracksN;
    if (stage >= 0) this.cracks.material = kitOf().cracks[Math.min(CRACK_STAGES - 1, stage)];
  }

  /** The lamps' light, handed to the same pool as every lantern's (LightManager). */
  shine(d, at, world, fx, fz) {
    const key = `drill:${d.id}`;
    if (this.lit <= 0.01) { if (this.light) { world.lights?.delete(key); this.light = null; } return; }
    this.light ??= { x: 0, y: 0, z: 0, light: { color: 0xffdf9e, intensity: 7, distance: 20, decay: 1, y: 0.5 } };
    this.light.x = at.x + fx - 0.5; this.light.y = d.y + 1.2 + d.size * 0.12; this.light.z = at.z + fz - 0.5;
    // A bigger tunnel, a stronger lamp: the far corners of 10 by 10 are 7 blocks off.
    this.light.light.intensity = (4.6 + d.size * 0.5) * this.lit;
    this.light.light.distance = 15 + d.size * 1.4;
    if (world.lights?.get(key) !== this.light) world.lights?.set(key, this.light);
    this.world = world; this.key = key;
  }

  /** Chips and dust off the face, sparks off ore. */
  chips(d, dt, fx) {
    this.owed = (this.owed ?? 0) + dt * (d.size === 5 ? 34 : d.size === 7 ? 46 : 60);
    const [ax, az] = FACING_STEP[d.facing];
    const onFace = (c) => ({ x: c.x + 0.5 - ax * 0.56 + (ax ? 0 : Math.random() - 0.5), y: c.y + Math.random(), z: c.z + 0.5 - az * 0.56 + (az ? 0 : Math.random() - 0.5) });
    // A shower of sparks off one lump of ore or another, a few times a second.
    if (this.orePlan !== d.plan) { this.orePlan = d.plan; this.ore = d.plan.cells.filter((c) => ORES.has(c.id)); }
    this.flint = (this.flint ?? 0) - dt;
    if (this.ore.length && this.flint <= 0) {
      this.flint = 0.12 + Math.random() * 0.2;
      const p = onFace(this.ore[Math.floor(Math.random() * this.ore.length)]);
      for (let i = 0; i < 6; i++) fx.spark(p, ax, az);
    }
    while (this.owed >= 1) {
      this.owed--;
      const c = d.plan.cells[Math.floor(Math.random() * d.plan.cells.length)], p = onFace(c);
      const color = BLOCKS_BY_ID.get(c.id)?.color ?? 0xa8a4b0;
      if (Math.random() < 0.55) fx.chip(p, color, ax, az); else fx.dust(p, color, ax, az);
    }
  }

  smoke(d, at, dt, fx) {
    this.puff = (this.puff ?? 0) - dt;
    if (this.puff > 0) return;
    this.puff = 0.38;
    V.set(-0.6, 2.2, -0.28).applyAxisAngle(S.set(0, 1, 0), this.group.rotation.y);
    fx.smoke({ x: at.x + V.x, y: at.y + V.y, z: at.z + V.z });
  }

  show(on) { this.group.visible = on; if (!on) this.cracks.count = 0; }

  dispose() {
    this.scene.remove(this.group, this.cracks);
    for (const m of [this.links, this.wheels, this.bars, this.cracks]) m.dispose();
    this.cracks.geometry.dispose();
    this.lampMat.dispose(); this.fireMat.dispose();
    if (this.key) this.world?.lights?.delete(this.key);
  }
}

/** Small cubes in the air: chips that fall and dust that hangs, lit like the rock, and sparks that light themselves. */
const BITS = 200, SPARKS = 64;
class Bits {
  constructor(scene) {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ color: 0xffffff }), BITS);
    this.hot = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial({ color: 0xffffff }), SPARKS);
    this.pools = [this.mesh, this.hot].map((mesh, i) => {
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color(0xffffff));
      scene.add(mesh);
      return { mesh, max: i ? SPARKS : BITS, list: [] };
    });
    this.c = new THREE.Color();
  }
  add(pool, b) { const p = this.pools[pool]; if (p.list.length >= p.max) p.list.shift(); p.list.push(b); }
  chip(p, color, ax, az) {
    const r = () => Math.random() - 0.5, s = 0.07 + Math.random() * 0.13;
    this.add(0, { ...p, vx: -ax * (1 + Math.random() * 2) + r() * 1.6, vy: 0.4 + Math.random() * 1.6, vz: -az * (1 + Math.random() * 2) + r() * 1.6, g: 9, s, grow: 0, life: 0.9, age: 0, color, tone: 0.75 + Math.random() * 0.3 });
  }
  dust(p, color, ax, az) {
    const r = () => Math.random() - 0.5;
    this.add(0, { ...p, vx: -ax * (0.3 + Math.random() * 0.5) + r() * 0.5, vy: 0.12 + r() * 0.3, vz: -az * (0.3 + Math.random() * 0.5) + r() * 0.5, g: 0.25, s: 0.09, grow: 0.17, life: 1.3, age: 0, color, tone: 1.08 });
  }
  smoke(p) {
    this.add(0, { ...p, vx: (Math.random() - 0.5) * 0.15, vy: 0.75, vz: (Math.random() - 0.5) * 0.15, g: -0.1, s: 0.09, grow: 0.08, life: 1.4, age: 0, color: 0xd6d2dc, tone: 1 });
  }
  spark(p, ax, az) {
    const r = () => Math.random() - 0.5;
    this.add(1, { ...p, vx: -ax * (2 + Math.random() * 3) + r() * 3.4, vy: 1 + Math.random() * 2.6, vz: -az * (2 + Math.random() * 3) + r() * 3.4, g: 11, s: 0.05 + Math.random() * 0.03, grow: 0, life: 0.55, age: 0, color: Math.random() < 0.4 ? 0xfff2b0 : 0xffa23a, tone: 1, long: true });
  }
  update(dt) {
    for (const p of this.pools) {
      p.list = p.list.filter((b) => (b.age += dt) < b.life);
      p.list.forEach((b, i) => {
        b.vy -= b.g * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const t = b.age / b.life, s = Math.max(0.001, (b.s + b.grow * Math.min(1, t * 2)) * (t > 0.6 ? (1 - t) / 0.4 : 1));
        if (b.long) { D.set(b.vx, b.vy, b.vz); Q.setFromUnitVectors(Z, D.normalize()); S.set(s, s, s * 3.5); }
        else { Q.identity(); S.set(s, s, s); }
        M.compose(V.set(b.x, b.y, b.z), Q, S);
        p.mesh.setMatrixAt(i, M);
        p.mesh.setColorAt(i, this.c.setHex(b.color).multiplyScalar(b.tone));
      });
      p.mesh.count = p.list.length;
      p.mesh.visible = p.list.length > 0;
      if (p.list.length) { p.mesh.instanceMatrix.needsUpdate = true; p.mesh.instanceColor.needsUpdate = true; }
    }
  }
  clear() { for (const p of this.pools) { p.list.length = 0; p.mesh.count = 0; p.mesh.visible = false; } }
}

/** This far off a drill is not drawn. */
const SEEN = 110;

export class DrillView {
  constructor(scene) {
    this.scene = scene;
    this.views = new Map(); // drill record -> OneDrill
    this.bits = null;
  }

  update(list, dt, { working = true, player, world, near: loaded }) {
    for (const [d, v] of this.views) if (!list.includes(d)) { v.dispose(); this.views.delete(d); }
    if (!list.length) { if (this.bits?.pools.some((p) => p.list.length)) this.bits.update(dt); return; }
    this.bits ??= new Bits(this.scene);
    for (const d of list) {
      const far = Math.hypot(d.x - player.x, d.z - player.z) > SEEN;
      let v = this.views.get(d);
      if (!v) { if (far) continue; v = new OneDrill(this.scene); this.views.set(d, v); }
      v.show(!far);
      if (!far) v.update(d, dt, { work: d.running && working && loaded(d), fx: this.bits, world });
    }
    if (working) this.bits.update(dt);
  }

  clear() {
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    this.bits?.clear();
  }
}

/** For tests: the painted sheet, how full it is, and the triangles of one drill spread for `size`. */
export function drillFigures(size) {
  const k = kitOf(), tri = (g) => g.index.count / 3, { n } = wheelGrid(size);
  const wheels = size === 7 ? 8 : n * n, bars = n * (n - 1) * 2 + 2 * (n - 1) + 5;
  return {
    sheet: { used: (k.sheet.y + k.sheet.row) / SHEET_H, faces: k.sheet.done.size },
    triangles: tri(k.body) + tri(k.lamp) + tri(k.fire) + tri(k.link) * TRACK.links * 2 + tri(k.wheel) * wheels + tri(k.cone) + tri(k.bar) * bars,
    bars, draws: 7,
  };
}
