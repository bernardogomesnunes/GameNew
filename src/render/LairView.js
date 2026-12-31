import * as THREE from 'three';
import { BEAST } from '../config/lairs.js';
import { deathPose, hurtFlash } from '../world/mobDeath.js';

/**
 * AGE-7: the beasts of the great caves and the crystals they sleep on. Square
 * pieces with a pixel to every sixteenth of a block, like the blocks round
 * them. A beast is one Group of a dozen parts moved by hand; the crystals and
 * nests are three instanced meshes.
 */
const PUPPETS = 2, NESTS = 6;
const LOOKS = {
  sun: { fur: 0x7c5a3c, dark: 0x553a26, pale: 0xa98a62, gem: [0xc98a24, 0xf0b83c, 0xffe08a, 0xfff6cf], eye: 0xffd25a },
  night: { fur: 0x4c4a6c, dark: 0x33314e, pale: 0x74729a, gem: [0x3c2f78, 0x6a56bc, 0x9c88ea, 0xdcd0ff], eye: 0xb49cff },
};
const CLAW = 0xe8dcc0, NOSE = 0xc08a80, INK = 0x1c1714;

/** Fur in pixels: a grey tile the parts' own colours are multiplied by, in short strokes that hang down. */
function furTile() {
  const N = 16, data = new Uint8Array(N * N * 4), tone = [186, 206, 224, 238, 250];
  let seed = 11;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const v = new Uint8Array(N * N).fill(2);
  for (let i = 0; i < 110; i++) {
    const x = Math.floor(next() * N), y = Math.floor(next() * N), long = 1 + Math.floor(next() * 2), t = [0, 1, 1, 3, 3, 4][Math.floor(next() * 6)];
    for (let k = 0; k < long; k++) v[((y + k) % N) * N + x] = t;
  }
  v.forEach((t, i) => { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = tone[t]; data[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Boxes [x0, y0, z0, x1, y1, z1, colour] as one geometry, a texture tile to every block of their faces. */
function boxes(list) {
  const pos = [], nor = [], col = [], uv = [], index = [], c = new THREE.Color();
  for (const [x0, y0, z0, x1, y1, z1, hex] of list) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = new THREE.BoxGeometry(w, h, d).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const from = pos.length / 3, u = g.attributes.uv.array, sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    c.setHex(hex);
    for (let i = 0; i < 24; i++) { const [a, b] = sizes[i >> 2]; col.push(c.r, c.g, c.b); uv.push(u[i * 2] * a + x0, u[i * 2 + 1] * b + y0); }
    for (const i of g.index.array) index.push(from + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(index);
  return out;
}

/** One crystal standing at (x, z), leaning (lx, lz) at its tip: square steps, lighter towards the tip, with a bright edge. */
const shard = (x, z, w, h, [low, mid, high, tip], y = 0, lx = 0, lz = 0) => {
  const out = [], steps = [[0, 0.3, 1, low], [0.3, 0.62, 0.94, mid], [0.62, 0.84, 0.74, high], [0.84, 1, 0.4, tip]];
  for (const [a, b, k, hex] of steps) {
    const cx = x + lx * a, cz = z + lz * a, r = w * k;
    out.push([cx - r, y + h * a, cz - r, cx + r, y + h * b, cz + r, hex]);
    if (k > 0.5) out.push([cx + r * 0.45, y + h * a, cz - r * 1.03, cx + r * 1.03, y + h * b, cz + r * 1.03, k === 1 ? mid : k > 0.9 ? high : tip]);
  }
  return out;
};

const cluster = (gem) => [...shard(0, 0, 0.15, 1, gem, 0, 0.04, 0), ...shard(0.22, 0.1, 0.1, 0.6, gem, 0, 0.2, 0.06), ...shard(-0.2, 0.1, 0.11, 0.7, gem, 0, -0.18, 0.05), ...shard(0.05, -0.22, 0.09, 0.45, gem, 0, 0.05, -0.16), ...shard(-0.1, 0.26, 0.07, 0.32, gem, 0, -0.05, 0.12)];

/** What lies round a nest: flat stones pushed into a ring, and old bones. Each: { bone, x, z, turn, size }. */
export const LITTER = [
  ...Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2, r = 2.55 + (i * 7 % 5) * 0.09; return { bone: false, x: Math.sin(a) * r, z: Math.cos(a) * r, turn: i * 1.3, size: 0.75 + (i * 5 % 4) * 0.2 }; }),
  { bone: true, x: 1.3, z: 1.9, turn: 0.4, size: 1 }, { bone: true, x: -1.9, z: 0.5, turn: 1.9, size: 0.8 }, { bone: true, x: 0.4, z: -2, turn: 2.8, size: 0.9 },
];
const STONE = [[-0.3, 0, -0.27, 0.3, 0.16, 0.27, 0x57545a], [-0.24, 0.16, -0.2, 0.2, 0.22, 0.22, 0x66636a]];
const BONE = [[-0.25, 0, -0.05, 0.25, 0.09, 0.05, 0xd8ccb0], [-0.33, 0, -0.11, -0.21, 0.13, 0.11, 0xe6dcc4], [0.21, 0, -0.11, 0.33, 0.13, 0.11, 0xe6dcc4]];

/** The parts of a beast, each round its own joint. Its nose is towards +z. */
function partsOf({ fur, dark, pale, gem, eye }) {
  const leg = (front) => [[-0.27, -0.95, -0.27, 0.27, 0.15, 0.27, fur], [-0.29, -0.95, -0.24, 0.29, -0.72, 0.36, dark],
    ...[-0.21, -0.06, 0.09].map((x) => [x, -0.95, 0.36, x + 0.12, -0.8, front ? 0.68 : 0.48, CLAW])];
  return {
    body: [[-0.86, -0.62, 0, 0.86, 0.72, 1.22, fur], [-0.76, -0.62, -1.3, 0.76, 0.5, 0, fur], [-0.62, 0.72, 0.1, 0.62, 0.94, 1.02, dark], [-0.52, 0.5, -1.1, 0.52, 0.68, 0.1, dark],
      [-0.7, -0.74, -1.05, 0.7, -0.62, 1.05, pale], [-0.94, -0.3, 0.2, -0.86, 0.4, 1, dark], [0.86, -0.3, 0.2, 0.94, 0.4, 1, dark], [-0.83, -0.35, -1.1, -0.76, 0.2, -0.2, dark], [0.76, -0.35, -1.1, 0.83, 0.2, -0.2, dark],
      [-0.14, -0.1, -1.6, 0.14, 0.16, -1.3, dark]],
    gems: [...shard(0, 0.7, 0.16, 0.95, gem, 0.86, 0.03, -0.14), ...shard(0.33, 0.42, 0.12, 0.68, gem, 0.84, 0.22, -0.1), ...shard(-0.32, 0.5, 0.13, 0.74, gem, 0.84, -0.24, -0.1), ...shard(0.05, 0.12, 0.13, 0.7, gem, 0.6, 0.04, -0.16),
      ...shard(-0.24, -0.28, 0.11, 0.52, gem, 0.6, -0.14, -0.12), ...shard(0.24, -0.4, 0.1, 0.46, gem, 0.6, 0.13, -0.12), ...shard(0, -0.76, 0.09, 0.36, gem, 0.6, 0, -0.12)],
    head: [[-0.52, -0.42, 0, 0.52, 0.46, 0.78, fur], [-0.44, 0.46, 0.08, 0.44, 0.56, 0.62, dark], [-0.32, -0.36, 0.78, 0.32, 0.08, 1.16, pale], [-0.2, -0.12, 1.16, 0.2, 0.1, 1.25, NOSE],
      [-0.13, -0.05, 1.25, -0.05, 0.03, 1.26, INK], [0.05, -0.05, 1.25, 0.13, 0.03, 1.26, INK], [-0.24, -0.46, 1.0, -0.14, -0.3, 1.14, CLAW], [0.14, -0.46, 1.0, 0.24, -0.3, 1.14, CLAW]],
    ear: [[-0.2, 0, -0.08, 0.2, 0.46, 0.08, fur], [-0.12, 0.06, 0.08, 0.12, 0.38, 0.11, NOSE], [-0.13, 0.46, -0.08, 0.13, 0.54, 0.08, dark]],
    jaw: [[-0.28, -0.16, 0, 0.28, 0, 0.72, dark], [-0.24, 0, 0.5, -0.16, 0.12, 0.6, CLAW], [0.16, 0, 0.5, 0.24, 0.12, 0.6, CLAW], [-0.1, 0, 0.6, 0.1, 0.05, 0.7, CLAW]],
    lids: [[-0.44, 0.06, 0.78, -0.2, 0.1, 0.8, INK], [0.2, 0.06, 0.78, 0.44, 0.1, 0.8, INK]],
    eyes: [[-0.43, 0.02, 0.78, -0.21, 0.2, 0.81, eye], [0.21, 0.02, 0.78, 0.43, 0.2, 0.81, eye], [-0.34, 0.04, 0.81, -0.28, 0.18, 0.82, INK], [0.28, 0.04, 0.81, 0.34, 0.18, 0.82, INK]],
    front: leg(true), back: leg(false),
  };
}

class Puppet {
  constructor(shapes, fur) {
    this.skin = new THREE.MeshLambertMaterial({ vertexColors: true, map: fur, emissiveMap: fur });
    this.root = new THREE.Group(); this.root.visible = false; this.root.rotation.order = 'YXZ';
    this.pieces = {};
    const part = (name, parent, x = 0, y = 0, z = 0, glow = null) => {
      const m = new THREE.Mesh(shapes.sun.body, glow ?? this.skin);
      m.position.set(x, y, z); m.userData.shape = name.replace(/\d/, '');
      parent.add(m); this.pieces[name] = m;
      return m;
    };
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    const body = part('body', this.root, 0, 1.5, 0);
    part('gems', body, 0, 0, 0, this.glow);
    const head = part('head', body, 0, 0.12, 1.12);
    part('jaw', head, 0, -0.4, 0.34); part('lids', head); part('eyes', head, 0, 0, 0, this.glow);
    part('ear0', head, -0.4, 0.4, 0.16); part('ear1', head, 0.4, 0.4, 0.16);
    part('front0', body, -0.6, -0.55, 0.78); part('front1', body, 0.6, -0.55, 0.78);
    part('back0', body, -0.52, -0.55, -0.92); part('back1', body, 0.52, -0.55, -0.92);
    this.shapes = shapes;
    this.low = 1;
  }

  wear(kind) {
    if (this.kind === kind) return;
    this.kind = kind;
    for (const m of Object.values(this.pieces)) m.geometry = this.shapes[kind][m.userData.shape];
  }

  /** Its pose for this frame, from what it is at (world/CaveBeast.js). */
  pose(m, now, dt, stirs) {
    const { body, head, jaw, eyes, lids, front0, front1, back0, back1, ear0, ear1 } = this.pieces, mood = m.dying > 0 ? 'dying' : m.mood;
    const asleep = mood === 'sleep', want = asleep ? 1 : 0;
    this.low += (want - this.low) * (1 - Math.exp(-dt * (asleep ? 3 : 7)));
    const low = this.low, breath = Math.sin(now * 1.75), step = m.stride * (mood === 'run' ? 1.5 : 2.3), going = mood === 'run' ? 1 : Math.min(1, (m.pace ?? 0) / 3);
    const left = (of) => 1 - Math.max(0, Math.min(1, m.t / of)); // 0 at the start of a wind-up, 1 as the blow lands
    let pitch = 0, twist = 0, nod = 0.1, turn = 0, open = 0, lift = 0;
    const legs = [Math.sin(step) * 0.7 * going, -Math.sin(step) * 0.7 * going, -Math.sin(step) * 0.6 * going, Math.sin(step) * 0.6 * going];
    if (mood === 'run') { const g = Math.sin(step); legs[0] = legs[1] = g * 0.95; legs[2] = legs[3] = -g * 0.95; pitch = -g * 0.12; lift = Math.abs(Math.cos(step)) * 0.14; nod = 0.5; }
    else if (mood === 'rouse') { const k = Math.min(1, left(BEAST.rouse) * 2.5); pitch = -0.3 * k; nod = -0.45 * k; open = 0.55 * k; turn = Math.sin(now * 26) * 0.05 * k; legs[0] = -0.3 * k; legs[1] = -0.5 * k; }
    else if (mood === 'swipe') { const k = left(BEAST.swipe.wind), up = Math.min(1, k * 1.4); legs[1] = -2.1 * up; twist = -0.35 * up; pitch = -0.12 * up; open = 0.3 * up; }
    else if (mood === 'charge') { const k = left(BEAST.charge.wind); nod = 0.55 * Math.min(1, k * 3); pitch = 0.12; legs[0] = -0.2 + Math.max(0, Math.sin(now * 14)) * 0.8; lift = -0.06; open = 0.15; }
    else if (mood === 'stomp') { const k = Math.min(1, left(BEAST.stomp.wind) * 1.5); pitch = -0.75 * k; legs[0] = legs[1] = -1.1 * k; legs[2] = legs[3] = 0.7 * k; nod = 0.3 * k; open = 0.3 * k; }
    else if (mood === 'stun') { nod = 0.45; turn = Math.sin(now * 5) * 0.3; twist = Math.sin(now * 2.5) * 0.06; lift = -0.12; open = 0.22; }
    if (this.hit > 0) { this.hit -= dt; const k = Math.sin(Math.max(0, this.hit) / 0.28 * Math.PI); legs[1] = 0.9 * k; twist = 0.4 * k; }
    body.position.y = 1.5 - 0.72 * low + lift + breath * 0.03 * low;
    body.scale.set(1 + breath * 0.02 * low, 1 + breath * 0.035 * low, 1);
    // Up on its hind legs it turns about its hips.
    body.rotation.set(pitch, twist, 0);
    body.position.z = pitch < 0 ? pitch * 0.5 : 0;
    if (pitch < 0) body.position.y += -pitch * 0.85;
    head.rotation.set(nod * (1 - low) + 0.34 * low - (stirs ? 0.16 : 0), turn + 0.22 * low, 0.12 * low);
    head.position.y = 0.12 - 0.3 * low;
    jaw.rotation.x = open + (asleep ? Math.max(0, breath) * 0.12 : 0);
    // Folded under it asleep: out to the front and back, and short.
    [front0, front1, back0, back1].forEach((l, i) => { l.rotation.x = legs[i] * (1 - low) + (i < 2 ? -1.25 : 1.2) * low; l.position.y = -0.55 + 0.18 * low; });
    const prick = stirs ? 1 : 0, flick = asleep && Math.sin(now * 0.9 + 2) > 0.985 ? 0.3 : 0;
    ear0.rotation.set(-0.5 * low * (1 - prick), 0, 0.3 + 0.35 * low * (1 - prick) + flick); ear1.rotation.set(-0.5 * low * (1 - prick), 0, -0.3 - 0.35 * low * (1 - prick));
    eyes.visible = !asleep && mood !== 'dying'; lids.visible = !eyes.visible;
    // One eye open while it stirs.
    if (asleep && stirs) { eyes.visible = true; eyes.scale.set(1, 0.55, 1); eyes.position.y = 0.05; } else { eyes.scale.set(1, 1, 1); eyes.position.y = 0; }
    const shine = asleep ? 0.72 + 0.2 * breath : mood === 'stun' ? 0.6 : 1;
    this.glow.color.setScalar(shine);
  }
}

export class LairView {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    const fur = furTile(), shapes = {};
    for (const [k, look] of Object.entries(LOOKS)) shapes[k] = Object.fromEntries(Object.entries(partsOf(look)).map(([n, list]) => [n, boxes(list)]));
    this.puppets = Array.from({ length: PUPPETS }, () => new Puppet(shapes, fur));
    for (const p of this.puppets) this.group.add(p.root);
    const many = (list, n, material) => {
      const m = new THREE.InstancedMesh(boxes(list), material, n);
      m.count = 0; m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.shine = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.gems = { sun: many(cluster(LOOKS.sun.gem), NESTS * 3, this.shine), night: many(cluster(LOOKS.night.gem), NESTS * 3, this.shine) };
    const rough = new THREE.MeshLambertMaterial({ vertexColors: true, map: fur });
    this.stones = many(STONE, NESTS * 14, rough); this.bones = many(BONE, NESTS * 3, rough);
    // What goes round its head while it is stunned.
    this.stars = many([[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, 0xffe08a]], 5, new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }

  /**
   * The nests near you and the crystals left in each: [{ x, y, z, kind, crystals }].
   * Laid out when that changes. `ground(x, y, z)` is how high the floor is there, so nothing hangs over a step.
   */
  set(nests, ground = (x, y) => y) {
    const n = { sun: 0, night: 0, stone: 0, bone: 0 };
    const put = (mesh, i, x, y, z, turn, size) => mesh.setMatrixAt(i, this.m.compose(this.p.set(x, ground(x, y, z), z), this.q.setFromAxisAngle(this.up, turn), this.s.setScalar(size)));
    for (const nest of nests.slice(0, NESTS)) {
      for (const l of LITTER) put(l.bone ? this.bones : this.stones, l.bone ? n.bone++ : n.stone++, nest.x + l.x, nest.y, nest.z + l.z, l.turn, l.size);
      for (const c of nest.crystals) put(this.gems[nest.kind], n[nest.kind]++, c.x, c.y, c.z, c.turn, 1);
    }
    for (const [mesh, count] of [[this.stones, n.stone], [this.bones, n.bone], [this.gems.sun, n.sun], [this.gems.night, n.night]]) { mesh.count = count; mesh.instanceMatrix.needsUpdate = true; }
  }

  /** A swipe that has just come down, for the follow through. */
  swiped() { for (const p of this.puppets) if (p.of?.mood) p.hit = 0.28; }

  /** @param beasts  Mobs' own records of those near you; `stirring` the one with an eye open, or null */
  update(beasts, dt, stirring = null) {
    const now = performance.now() / 1000;
    let stars = 0;
    this.shine.color.setScalar(0.86 + 0.14 * Math.sin(now * 1.75));
    for (let i = 0; i < PUPPETS; i++) {
      const p = this.puppets[i], m = beasts[i];
      p.root.visible = !!m;
      if (!m) { p.of = null; continue; }
      if (p.of !== m) { p.of = m; p.low = m.mood === 'sleep' ? 1 : 0; p.hit = 0; }
      p.wear(m.type === 'nightback' ? 'night' : 'sun');
      const death = deathPose(m.dying);
      p.pose(m, now, dt, stirring === m);
      p.root.position.set(m.x, m.y - (death?.sink ?? 0), m.z);
      p.root.rotation.set(0, m.facing, death?.roll ?? 0);
      p.root.scale.setScalar(death ? Math.max(0.001, death.scale) : 1);
      const flash = Math.max(death?.flash ?? 0, hurtFlash(m.hurt)), ice = m.frozen > 0 ? 0.35 : 0, burn = m.burning > 0 ? 0.3 : 0;
      // A little light of its own, off its crystals, so it is never a black shape in the dark.
      p.skin.emissive.setHex(LOOKS[p.kind].fur).multiplyScalar(0.16);
      if (flash || ice || burn) { const e = p.skin.emissive; e.setRGB(e.r + flash * 0.7 + burn, e.g + flash * 0.08 + ice * 0.7 + burn * 0.4, e.b + flash * 0.06 + ice); }
      if (m.mood === 'stun' && m.t > 0.3 && !(m.dying > 0)) for (let k = 0; k < 4; k++) {
        const a = now * 4 + k * Math.PI / 2, hx = m.x + Math.sin(m.facing) * 1.5, hz = m.z + Math.cos(m.facing) * 1.5;
        this.m.compose(this.p.set(hx + Math.sin(a) * 0.75, m.y + 2.35 + Math.sin(now * 6 + k) * 0.06, hz + Math.cos(a) * 0.75), this.q.setFromAxisAngle(this.up, a), this.s.setScalar(0.13));
        if (stars < 5) this.stars.setMatrixAt(stars++, this.m);
      }
    }
    this.stars.count = stars;
    if (stars) this.stars.instanceMatrix.needsUpdate = true;
  }

  clear() { this.set([]); this.update([], 0); }
}
