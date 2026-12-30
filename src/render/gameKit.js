import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BLOCKS_BY_ID } from '../config/blocks.js';
import { layerFor, topLayerFor } from './BlockTextures.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { heldBoxes } from './heldModel.js';
import { pixelled } from './pixelRound.js';

/**
 * MINI-19: what the close-up games are built from. Every piece is drawn with
 * the world's own block tiles, so a quarry block in a game is the quarry
 * block outside it, and a table is planks, not a brown box. A `Kit` collects
 * any number of boxes and shapes into one geometry, so a whole tavern room
 * costs one draw call. Contact shadows, glows, the tool in hand and the gold
 * frame round a target are here too, so all nine games share them.
 */

/** A block's look: its tile and colour, or its tile in another colour (`tint`). */
export function look(id, tint = null) {
  const spec = BLOCKS_BY_ID.get(id);
  return { layer: layerFor(id), top: topLayerFor(id), color: tint ?? spec?.color ?? 0xcccccc };
}

/** Looks several games use. Wood in the tavern's browns is the plank tile in another colour. */
export const LOOKS = {
  plank: () => look(7),
  darkPlank: () => look(7, 0x7d5236),
  deepPlank: () => look(7, 0x5a3823),
  beam: () => look(345, 0x6a4329),
  barrel: () => look(7, 0xa06a3c),
  iron: 0x4a4b54,
  steel: 0xc3c8d2,
  brass: 0xe2b04a,
};

/** The 6 sides of a box: outward normal, then the corner, across and up directions as signs of the half size. */
const SIDES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Kit {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.uv = []; this.lay = []; this.idx = [];
    this.c = new THREE.Color();
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.nm = new THREE.Vector3();
  }

  /** Sets where the next piece goes. `rot` is [x, y, z] in radians. */
  place(at, rot = null, scale = 1) {
    if (rot) this.q.setFromEuler(new THREE.Euler(...rot)); else this.q.identity();
    this.m.compose(this.p.set(...at), this.q, new THREE.Vector3(scale, scale, scale));
  }

  vertex(p, n, shade, u, v, layer) {
    this.p.set(p[0], p[1], p[2]).applyMatrix4(this.m);
    this.nm.set(n[0], n[1], n[2]).applyQuaternion(this.q);
    this.pos.push(this.p.x, this.p.y, this.p.z);
    this.nor.push(this.nm.x, this.nm.y, this.nm.z);
    this.col.push(this.c.r * shade, this.c.g * shade, this.c.b * shade);
    this.uv.push(u, v);
    this.lay.push(layer);
    return this.pos.length / 3 - 1;
  }

  /**
   * A box `[w, h, d]` centred at `at`. `what` is a look (textured) or a plain
   * colour. `ao` darkens the foot of its sides (0 none). `cells` cuts big faces
   * into squares about a block wide, so a baked light has corners to land on.
   * `skip` leaves sides out by index (+x -x +y -y +z -z). `turn` runs the tile
   * the other way on every side, for upright boards.
   */
  box(what, [w, h, d], at, { rot = null, ao = 0.22, cells = false, skip = null, turn = false, rep = 1, shift = null } = {}) {
    const tex = typeof what === 'object' ? what : null;
    this.place(at, rot);
    this.c.setHex(tex ? tex.color : what);
    const half = [w / 2, h / 2, d / 2], size = [w, h, d];
    // A fixed offset per piece, so two boards side by side don't show the same grain.
    const off = shift ?? Math.abs(Math.round(at[0] * 7) * 0.31 + Math.round(at[1] * 5) * 0.17 + Math.round(at[2] * 3) * 0.23) % 1;
    SIDES.forEach((s, k) => {
      if (skip?.includes(k)) return;
      const lu = Math.abs(dot(s.u, size)), lv = Math.abs(dot(s.v, size));
      const nu = cells ? Math.max(1, Math.round(lu)) : 1, nv = cells ? Math.max(1, Math.round(lv)) : 1;
      const layer = tex ? (s.n[1] ? tex.top : tex.layer) : -1;
      const at2 = (i, j) => {
        const a = i / nu - 0.5, b = j / nv - 0.5;
        const p = [0, 1, 2].map((x) => s.n[x] * half[x] + s.u[x] * a * size[x] + s.v[x] * b * size[x]);
        const shade = s.n[1] ? (s.n[1] < 0 ? 1 - ao * 1.6 : 1) : 1 - ao * (1 - j / nv);
        const [uu, vv] = turn ? [j / nv * lv, i / nu * lu] : [i / nu * lu, j / nv * lv];
        return this.vertex(p, s.n, Math.max(0, shade), uu * rep + off, vv * rep + (cells ? 0 : off * 0.5), layer);
      };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = at2(i, j), b = at2(i + 1, j), c = at2(i + 1, j + 1), e = at2(i, j + 1);
        this.idx.push(a, b, c, a, c, e);
      }
    });
    return this;
  }

  /**
   * Any three geometry in one colour (or `paint(x, y, z)` giving a colour per
   * vertex, in the geometry's own space). With a look, its uv picks the tile, `rep` times over.
   * A round shape is cut out of cubes first (pixelRound.js): its paint goes by each face's middle, its tile by the block.
   */
  shape(geo, what, at = [0, 0, 0], { rot = null, scale = 1, paint = null, rep = [1, 1] } = {}) {
    const tex = what && typeof what === 'object' ? what : null, cut = pixelled(geo, !!paint);
    if (cut) { geo.dispose(); geo = cut; rep = [1, 1]; }
    this.place(at, rot, scale);
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
    const base = this.pos.length / 3, M = geo.attributes.mid;
    this.c.setHex(tex ? tex.color : what ?? 0xffffff);
    for (let i = 0; i < P.count; i++) {
      const p = [P.getX(i), P.getY(i), P.getZ(i)];
      if (paint) this.c.setHex(paint(...(M ? [M.getX(i), M.getY(i), M.getZ(i)] : p), i));
      this.vertex(p, [N.getX(i), N.getY(i), N.getZ(i)], 1, (U?.getX(i) ?? 0) * rep[0], (U?.getY(i) ?? 0) * rep[1], tex ? tex.layer : -1);
    }
    if (geo.index) for (const i of geo.index.array) this.idx.push(base + i);
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    geo.dispose();
    return this;
  }

  /** A set of unit-cell boxes (`minX`.. and `color`, as the props and held things are), centred on x and z, standing on `at`. */
  boxes(list, at = [0, 0, 0], { scale = 1, tex = null, ao = 0.12 } = {}) {
    for (const b of list) {
      this.box(tex?.(b.color) ?? b.color ?? 0x999999,
        [(b.maxX - b.minX) * scale, (b.maxY - b.minY) * scale, (b.maxZ - b.minZ) * scale],
        [at[0] + ((b.minX + b.maxX) / 2 - 0.5) * scale, at[1] + ((b.minY + b.maxY) / 2) * scale, at[2] + ((b.minZ + b.maxZ) / 2 - 0.5) * scale], { ao });
    }
    return this;
  }

  /** Multiplies every colour so far by `f(x, y, z, nx, ny, nz)`: a number, or [r, g, b]. Bakes corners' shade and lamps' light. */
  bake(f) {
    for (let i = 0; i < this.pos.length; i += 3) {
      const k = f(this.pos[i], this.pos[i + 1], this.pos[i + 2], this.nor[i], this.nor[i + 1], this.nor[i + 2]);
      for (let a = 0; a < 3; a++) this.col[i + a] *= typeof k === 'number' ? k : k[a];
    }
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('tileUv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('layer', new THREE.Float32BufferAttribute(this.lay, 1));
    g.setIndex(this.idx);
    return g;
  }

  /** The one mesh of everything so far. `lit: false` draws it at its own colours whatever the light (flames, glass). */
  mesh({ lit = true, ...opts } = {}) {
    return new THREE.Mesh(this.geometry(), lit ? gameMaterial(opts) : new THREE.MeshBasicMaterial({ vertexColors: true, ...opts }));
  }
}

/** One box as a mesh of its own, `at` its centre: a target, or a piece that moves. */
export function blockMesh(what, size, at = [0, 0, 0], opts = {}, mat = {}) {
  const m = new Kit().box(what, size, [0, 0, 0], opts).mesh(mat);
  m.position.set(...at);
  return m;
}

// ---- soft cards: contact shadows and glows --------------------------------------

/** A round falloff, white with the strength in alpha; `power` higher is tighter. Made once, uploaded again after a dispose. */
const falloffs = new Map();
export function falloff(power) {
  let t = falloffs.get(power);
  if (t) return t;
  const n = 32, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.min(1, Math.hypot(x - 15.5, y - 15.5) / 15.5), o = (y * n + x) * 4;
    data[o] = data[o + 1] = data[o + 2] = 255;
    data[o + 3] = Math.round(255 * (1 - r * r) ** power);
  }
  t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  falloffs.set(power, t);
  return t;
}

/** `n` soft round cards in one draw call. `flat` cards lie on the floor, the others face the camera. */
class Cards {
  constructor(group, n, { flat, material }) {
    const geo = new THREE.PlaneGeometry(1, 1);
    if (flat) geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, material, n);
    this.mesh.frustumCulled = false;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.c = new THREE.Color();
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, this.c.set(0xffffff)); }
    group.add(this.mesh);
  }
}

/** Contact shadows: a soft dark patch under each thing, which is what makes it stand on the floor. */
export class Shadows extends Cards {
  constructor(group, n, { opacity = 0.5 } = {}) {
    super(group, n, { flat: true, material: new THREE.MeshBasicMaterial({ color: 0x120a06, map: falloff(1.4), transparent: true, opacity, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) });
    this.mesh.renderOrder = 1;
  }

  /** Shadow `i` centred on (x, z) at floor height `y`, `w` by `d`; 0 hides it. */
  set(i, x, y, z, w, d = w) {
    this.mesh.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q, this.s.set(w, 1, d)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Glows: light added round a flame, a lamp or a gem, always facing the camera. */
export class Glows extends Cards {
  constructor(group, n, camera, { power = 2.2 } = {}) {
    super(group, n, { flat: false, material: new THREE.MeshBasicMaterial({ map: falloff(power), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }) });
    this.camera = camera;
    this.mesh.renderOrder = 4;
  }

  /** Glow `i` at `at` ({x, y, z}), `size` blocks across, `color` times `level`. */
  set(i, at, size, color, level = 1) {
    // Held a little toward the camera, so what it lights does not cut into it.
    this.p.setFromMatrixColumn(this.camera.matrixWorld, 2).multiplyScalar(size * 0.16);
    this.mesh.setMatrixAt(i, this.m.compose(this.p.set(this.p.x + at.x, this.p.y + at.y, this.p.z + at.z), this.camera.quaternion, this.s.setScalar(Math.max(0, size))));
    this.mesh.setColorAt(i, this.c.set(color).multiplyScalar(level));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---- shared pieces ----------------------------------------------------------------

/** A flame of stacked blocks, white at the wick and orange at the tip, standing on y = 0, about `h` high. Tinted by the material's colour. */
export function flameGeometry(h = 0.3) {
  const w = h * 0.5, k = new Kit();
  k.box(0xfff6d8, [w * 0.7, h * 0.26, w * 0.7], [0, h * 0.13, 0], { ao: 0 });
  k.box(0xffe9a0, [w, h * 0.34, w], [0, h * 0.4, 0], { ao: 0 });
  k.box(0xffc65a, [w * 0.66, h * 0.24, w * 0.66], [0, h * 0.68, 0], { ao: 0 });
  k.box(0xff9a3a, [w * 0.32, h * 0.2, w * 0.32], [0, h * 0.9, 0], { ao: 0 });
  return k.geometry();
}

/** The gold corners round the face of the block to hit, `s` across, facing +z. The same mark in every game. */
export function targetFrame(s = 1) {
  const k = new Kit(), t = 0.055 * s, arm = 0.26 * s, e = s / 2 - t / 2;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    k.box(0xffd75a, [arm, t, t], [sx * (s / 2 - arm / 2), sy * e, 0], { ao: 0 });
    k.box(0xffd75a, [t, arm - t, t], [sx * e, sy * (s / 2 - arm / 2 - t / 2), 0], { ao: 0 });
  }
  const m = k.mesh({ lit: false, fog: false, transparent: true });
  m.renderOrder = 3;
  return m;
}

/** A cube with rounded edges, as three draws it (its uv is unused). */
export const roundedBox = (w, h, d, r = 0.06, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, r);

/** A barrel standing on `at`, `h` high: bulging staves, two iron hoops, a lid. */
export function barrel(k, at, h = 0.95, r = 0.36) {
  const prof = [[0.0001, 0], [r * 0.84, 0], [r * 0.97, h * 0.25], [r, h * 0.5], [r * 0.97, h * 0.75], [r * 0.84, h], [r * 0.74, h], [r * 0.74, h - 0.05], [0.0001, h - 0.05]];
  k.shape(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 14), LOOKS.barrel(), at, { rep: [6, 1] });
  for (const [y, s] of [[0.2, 0.96], [0.8, 0.96]]) k.shape(new THREE.CylinderGeometry(r * s + 0.015, r * s + 0.015, h * 0.07, 14, 1, true), LOOKS.iron, [at[0], at[1] + h * y, at[2]]);
  return k;
}

/** A mug standing on `at`: staves, a band, a handle and a head of foam. */
export function mug(k, at, s = 1, foam = true) {
  k.shape(new THREE.CylinderGeometry(0.11 * s, 0.125 * s, 0.26 * s, 10), LOOKS.barrel(), [at[0], at[1] + 0.13 * s, at[2]], { rep: [3, 0.6] });
  for (const y of [0.05, 0.2]) k.shape(new THREE.CylinderGeometry(0.128 * s, 0.13 * s, 0.03 * s, 10, 1, true), LOOKS.brass, [at[0], at[1] + y * s, at[2]]);
  k.box(LOOKS.brass, [0.03 * s, 0.15 * s, 0.03 * s], [at[0] + 0.19 * s, at[1] + 0.13 * s, at[2]]);
  for (const y of [0.07, 0.19]) k.box(LOOKS.brass, [0.08 * s, 0.03 * s, 0.03 * s], [at[0] + 0.15 * s, at[1] + y * s, at[2]]);
  if (foam) k.shape(new THREE.SphereGeometry(0.115 * s, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xfff6e4, [at[0], at[1] + 0.25 * s, at[2]]);
  return k;
}

/** A bottle standing on `at` in glass of `color`. */
export function bottle(k, at, color, s = 1) {
  const p = [[0.0001, 0], [0.075, 0], [0.08, 0.02], [0.08, 0.2], [0.03, 0.29], [0.03, 0.38], [0.0001, 0.38]];
  k.shape(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x * s, y * s)), 8), color, at);
  k.box(0xf0e4c4, [0.09 * s, 0.09 * s, 0.03 * s], [at[0], at[1] + 0.11 * s, at[2] + 0.075 * s], { ao: 0 });
  k.box(0xb98a55, [0.04 * s, 0.05 * s, 0.04 * s], [at[0], at[1] + 0.4 * s, at[2]], { ao: 0 });
  return k;
}

/** An iron lantern hanging from `at` by a chain `drop` long: the cage into `k`, its lit glass into `lit`. Returns the glass's centre. */
export function lantern(k, lit, at, drop = 0.4, s = 1) {
  const y = at[1] - drop;
  for (let i = 0; i * 0.09 < drop; i++) k.box(LOOKS.iron, i % 2 ? [0.05, 0.08, 0.02] : [0.02, 0.08, 0.05], [at[0], at[1] - 0.045 - i * 0.09, at[2]], { ao: 0 });
  k.box(LOOKS.iron, [0.12 * s, 0.06 * s, 0.12 * s], [at[0], y - 0.02 * s, at[2]]);
  k.box(LOOKS.iron, [0.3 * s, 0.06 * s, 0.3 * s], [at[0], y - 0.08 * s, at[2]]);
  k.box(LOOKS.iron, [0.3 * s, 0.06 * s, 0.3 * s], [at[0], y - 0.45 * s, at[2]]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(LOOKS.iron, [0.04 * s, 0.32 * s, 0.04 * s], [at[0] + x * 0.12 * s, y - 0.26 * s, at[2] + z * 0.12 * s]);
  lit.box(0xffd98a, [0.2 * s, 0.3 * s, 0.2 * s], [at[0], y - 0.26 * s, at[2]], { ao: 0 });
  lit.box(0xfff4cf, [0.1 * s, 0.18 * s, 0.215 * s], [at[0], y - 0.28 * s, at[2]], { ao: 0 });
  return new THREE.Vector3(at[0], y - 0.26 * s, at[2]);
}

/**
 * A closed room the camera stands in: floor, back wall, both side walls and a
 * ceiling, running `depth` toward the camera (+z) from the back wall at
 * `at.z`, `w` wide and `h` high, floor top at `at.y`. Looks per surface.
 */
export function hall(k, at, { w, h, depth }, { floor, wall, ceiling, side = wall, upright = false }) {
  const z = at.z + depth / 2, t = 0.4;
  k.box(floor, [w, t, depth], [at.x, at.y - t / 2, z], { cells: true, ao: 0, skip: [0, 1, 3, 4, 5], shift: 0 });
  k.box(wall, [w, h, t], [at.x, at.y + h / 2, at.z - t / 2], { cells: true, ao: 0, skip: [0, 1, 2, 3, 5], turn: upright, shift: 0 });
  k.box(side, [t, h, depth], [at.x - w / 2 - t / 2, at.y + h / 2, z], { cells: true, ao: 0, skip: [1, 2, 3, 4, 5], turn: upright, shift: 0 });
  k.box(side, [t, h, depth], [at.x + w / 2 + t / 2, at.y + h / 2, z], { cells: true, ao: 0, skip: [0, 2, 3, 4, 5], turn: upright, shift: 0 });
  k.box(ceiling, [w, t, depth], [at.x, at.y + h + t / 2, z], { cells: true, ao: 0, skip: [0, 1, 2, 4, 5], shift: 0 });
  return k;
}

/** A bake for a room: darker into its corners, and warm where each lamp ({ at, reach, color }) falls. */
export function roomLight(at, { w, h }, lamps, { base = 0.55, corner = 0.35, gain = 0.9 } = {}) {
  const near = (d, r) => 1 - Math.max(0, 1 - d / r) ** 2;
  return (x, y, z, nx, ny, nz) => {
    const edge = near(y - at.y, 1.1) * near(at.y + h - y, 1.3) * near(w / 2 - Math.abs(x - at.x), 1.1) * near(z - at.z, 1.1);
    const wallish = Math.abs(ny) > 0.5 ? near(w / 2 - Math.abs(x - at.x), 1.1) * near(z - at.z, 1.1) : near(y - at.y, 1.1) * near(at.y + h - y, 1.3);
    const shade = base * (1 - corner * (1 - Math.min(1, Math.max(edge, wallish * 0.9))));
    const out = [shade, shade, shade];
    for (const l of lamps) {
      const dx = l.at.x - x, dy = l.at.y - y, dz = l.at.z - z, d = Math.hypot(dx, dy, dz) || 1;
      const face = 0.35 + 0.65 * Math.max(0, (dx * nx + dy * ny + dz * nz) / d);
      const g = gain * face * Math.max(0, 1 - d / l.reach) ** 1.5;
      const c = l.color ?? [1, 0.78, 0.48];
      for (let a = 0; a < 3; a++) out[a] += g * c[a];
    }
    return out;
  };
}

// ---- the tool in hand ---------------------------------------------------------------

const HAFT = 0x8a6440;
/** Seconds a swing takes: down on the target in the first part, back in the rest. */
export const SWING = 0.3;

/**
 * The tool the player has selected, as they see it in their hand, beside what
 * it is about to hit. Every tool game shows it in the same place: right of the
 * target and nearer the camera, its head swinging onto it on each hit.
 */
export class HeldTool {
  constructor(group, camera, scale = 1.15) {
    this.camera = camera;
    this.scale = scale;
    this.root = new THREE.Group();
    this.arm = new THREE.Group();
    this.root.add(this.arm);
    this.root.visible = false;
    this.id = null;
    this.mesh = null;
    this.t = SWING;
    this.target = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.x = new THREE.Vector3(); this.y = new THREE.Vector3(); this.z = new THREE.Vector3();
    group.add(this.root);
  }

  /** Shows item `id` (null hides the tool). */
  set(id) {
    if (id === this.id) return;
    this.id = id;
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; }
    if (!id) return;
    const wood = look(345, 0x9a6d45);
    this.mesh = new Kit().boxes(heldBoxes({ itemId: id }), [0, 0, 0], { tex: (c) => (c === HAFT ? wood : null) }).mesh();
    this.arm.add(this.mesh);
  }

  swing() {
    this.t = 0;
  }

  /** `at` is the point it hits (null puts the tool away). */
  update(dt, at) {
    if (!at) this.placed = false;
    this.root.visible = !!at && !!this.mesh;
    if (!this.root.visible) return;
    this.t = Math.min(SWING, this.t + dt);
    // It glides to a new target instead of jumping.
    if (this.placed) this.target.lerp(at, Math.min(1, dt * 14)); else this.target.copy(at);
    this.placed = true;
    this.camera.matrixWorld.extractBasis(this.x, this.y, this.z);
    const s = this.scale;
    // From the right, or from the left for a target near the right edge, so the tool is never off the screen.
    const side = this.at.copy(this.target).project(this.camera).x > 0.3 ? -1 : 1;
    this.arm.scale.x = side;
    this.at.copy(this.target).addScaledVector(this.x, 0.8 * s * side).addScaledVector(this.y, -0.68 * s).addScaledVector(this.z, 0.5 * s);
    this.root.position.copy(this.at);
    this.root.quaternion.copy(this.camera.quaternion);
    this.root.scale.setScalar(s);
    const k = this.t / SWING, hit = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
    const ease = hit * hit * (3 - 2 * hit);
    this.arm.rotation.set(0.1 - ease * 0.35, (0.5 - ease * 0.3) * side, (-0.5 + ease * 1.05) * side);
  }
}
