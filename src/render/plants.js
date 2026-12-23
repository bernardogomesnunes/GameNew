import * as THREE from 'three';
import { CROPS_BY_KIND, cropBoxes } from '../config/crops.js';
import { Kit, roundedBox } from './gameKit.js';
import { hash } from './RockView.js';

/**
 * MINI-19: the farm game's plants, one shape for each crop at each of its 4
 * stages. A plant is two geometries, its leaves and its fruit, so the leaves
 * can take the crop's leaf colour and the fruit glow when ripe. Colours are
 * written against those two, so a stalk or a flower keeps its own.
 */
const lin = new THREE.Color(), base = new THREE.Color();
/** Repaints vertex colours of `geo` as multiples of `hex`, the colour its material will have. */
function against(geo, hex) {
  const c = geo.attributes.color;
  base.setHex(hex);
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) / Math.max(0.004, base.r), c.getY(i) / Math.max(0.004, base.g), c.getZ(i) / Math.max(0.004, base.b));
  return geo;
}
const tone = (hex, k) => lin.setHex(hex).multiplyScalar(k).getHex();

/** `n` leaves leaning out from the middle: each a stem half and a paler tip. */
function fan(k, n, h, lean, w, color, { y = 0, salt = 0, curl = 0.5, r = 0.03 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(i, salt) * 0.7, l = lean * (0.75 + 0.5 * hash(i, salt, 1)), hh = h * (0.8 + 0.35 * hash(i, salt, 2));
    const leaf = (len, ww, from, tilt, col) => {
      // Up its own length from `from`, tipped outward by `tilt`, then turned round the stalk.
      const e = new THREE.Euler(0, -a, 0).toArray().slice(0, 3), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0], e[1], e[2])).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -tilt)));
      const mid = new THREE.Vector3(0, len / 2, 0).applyQuaternion(q).add(from), out = new THREE.Euler().setFromQuaternion(q);
      k.box(col, [0.035, len, ww], mid.toArray(), { rot: [out.x, out.y, out.z], ao: 0.35 });
      return new THREE.Vector3(0, len * 0.95, 0).applyQuaternion(q).add(from);
    };
    const from = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const joint = leaf(hh * 0.62, w, from, l, tone(color, 0.82 + 0.2 * hash(i, salt, 3)));
    leaf(hh * 0.45, w * 0.72, joint, l + curl, tone(color, 1.12));
  }
}

/** The leaves and the fruit of `kind` at `stage` (0 sprout to 3 ripe), standing on y = 0. Returns { leaf, fruit }; fruit null before stage 2. */
export function plantGeometry(kind, stage) {
  const c = CROPS_BY_KIND.get(kind), L = new Kit(), F = new Kit();
  if (stage === 0) {
    for (const s of [-1, 1]) {
      L.box(tone(c.leaf, 0.8), [0.03, 0.13, 0.03], [s * 0.05, 0.065, 0], { rot: [0, 0, -s * 0.3] });
      L.box(tone(c.leaf, 1.15), [0.13, 0.03, 0.09], [s * 0.12, 0.145, 0], { rot: [0, 0, s * 0.35] });
    }
    return { leaf: against(L.geometry(), c.leaf), fruit: null };
  }
  const g = [0, 0.5, 0.78, 1][stage], ripe = stage === 3;
  let own = true;
  switch (kind) {
    case 'carrot':
      fan(L, 5 + stage * 2, 0.62 * g, 0.42, 0.09, c.leaf, { salt: 1, curl: 0.35 });
      if (stage > 1) {
        F.shape(new THREE.CylinderGeometry(0.12 * g, 0.1 * g, 0.1, 9), c.crop, [0, 0.03, 0]);
        // The root is there under the soil, and comes out with the plant.
        F.shape(new THREE.ConeGeometry(0.115 * g, 0.42 * g, 9), tone(c.crop, 0.95), [0, -0.02 - 0.21 * g, 0], { rot: [Math.PI, 0, 0] });
        for (const y of [-0.06, -0.15]) F.shape(new THREE.TorusGeometry(0.1 * g + y * 0.2, 0.008, 4, 10), tone(c.crop, 0.7), [0, y, 0], { rot: [Math.PI / 2, 0, 0] });
      }
      break;
    case 'potato':
      fan(L, 7 + stage * 2, 0.5 * g, 0.6, 0.17, c.leaf, { salt: 2 });
      if (stage > 1) for (const [x, z, s] of [[0.27, 0.2, 0.17], [-0.26, 0.23, 0.15], [0.05, 0.33, 0.2], [-0.24, -0.2, 0.15]]) F.shape(roundedBox(s * 1.25 * g, s * g, s * g, 0.05, 2), tone(c.crop, 0.92 + x * 0.3), [x, s * 0.36, z], { rot: [0.2, x * 5, 0.1] });
      if (ripe) for (const [x, z] of [[0.1, 0.05], [-0.12, -0.04]]) { F.box(0xffffff, [0.1, 0.03, 0.1], [x, 0.52, z], { ao: 0 }); F.box(0xffd34a, [0.04, 0.04, 0.04], [x, 0.54, z], { ao: 0 }); }
      break;
    case 'cabbage':
    case 'lettuce': {
      const loose = kind === 'lettuce';
      fan(L, 8, 0.36 * g, 1.05, 0.26 * g, c.leaf, { salt: 3, curl: loose ? 0.2 : -0.9 });
      fan(L, 6, 0.34 * g, 0.62, 0.22 * g, tone(c.leaf, 1.12), { salt: 4, curl: loose ? 0.4 : -0.8 });
      if (stage > 1) {
        F.shape(new THREE.IcosahedronGeometry((loose ? 0.17 : 0.24) * g, 1), c.crop, [0, 0.21 * g, 0]);
        fan(F, loose ? 7 : 5, 0.33 * g, loose ? 0.3 : 0.55, 0.2 * g, tone(c.crop, 1.05), { salt: 5, curl: loose ? 0.5 : -1.1, r: 0.05 });
      }
      break;
    }
    case 'pepper':
      L.box(0x7a8a4a, [0.05, 0.5 * g, 0.05], [0, 0.25 * g, 0]);
      fan(L, 6 + stage, 0.34 * g, 0.85, 0.16, c.leaf, { salt: 6, y: 0.2 * g });
      fan(L, 5, 0.26 * g, 0.55, 0.14, tone(c.leaf, 1.1), { salt: 7, y: 0.42 * g });
      if (stage > 1) for (const [x, y, z] of [[0.2, 0.3, 0.17], [-0.2, 0.26, 0.16], [0.03, 0.4, 0.24], [-0.06, 0.24, 0.3], [0.24, 0.36, -0.1]]) {
        F.shape(roundedBox(0.12 * g, 0.16 * g, 0.12 * g, 0.04, 2), c.crop, [x, y, z]);
        F.box(0x5c8a3a, [0.03, 0.06, 0.03], [x, y + 0.1 * g, z], { ao: 0 });
      }
      break;
    case 'zucchini':
      fan(L, 5 + stage, 0.5 * g, 0.78, 0.28 * g, c.leaf, { salt: 8, curl: 0.7 });
      if (stage > 1) for (const [x, z, r] of [[0.16, 0.3, 0.35], [-0.2, 0.26, -0.5], [0.3, -0.05, 1.2]]) {
        F.shape(new THREE.CapsuleGeometry(0.06 * g, 0.26 * g, 3, 8), tone(c.crop, 1.25), [x, 0.08, z], { rot: [0, r, Math.PI / 2] });
        F.box(0xffc93a, [0.08, 0.08, 0.08], [x + Math.cos(r) * 0.2 * g, 0.09, z - Math.sin(r) * 0.2 * g], { ao: 0 });
      }
      break;
    case 'broccoli':
      fan(L, 6 + stage, 0.42 * g, 0.75, 0.2 * g, c.leaf, { salt: 9 });
      if (stage > 1) {
        F.box(0xa9cf86, [0.13 * g, 0.36 * g, 0.13 * g], [0, 0.18 * g, 0]);
        for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 0.13 * g : 0; F.shape(new THREE.IcosahedronGeometry((0.12 + 0.03 * hash(i, 3)) * g, 1), tone(c.crop, 1 + 0.35 * hash(i, 1)), [Math.cos(a) * r, (0.42 + (i ? 0 : 0.09)) * g + 0.04 * hash(i, 2), Math.sin(a) * r]); }
      }
      break;
    default: own = false;
  }
  if (!own) {
    // Coffee, hemp and cotton: the world's own plant, a little fuller.
    const parts = cropBoxes(kind, stage), isFruit = (b) => b.color === c.crop;
    L.boxes(parts.filter((b) => !isFruit(b)), [0, 0, 0], { scale: 0.95, ao: 0.3 });
    if (stage < 3) fan(L, 5 + stage, 0.4 * g, 0.5, 0.1, c.leaf, { salt: 10 });
    F.boxes(parts.filter(isFruit), [0, 0, 0], { scale: 0.95, ao: 0.15 });
    if (ripe) fan(L, 6, 0.3, 0.8, 0.09, c.leaf, { salt: 11 });
  }
  return { leaf: against(L.geometry(), c.leaf), fruit: F.idx.length ? against(F.geometry(), c.crop) : null };
}

/** The weed that sprouts in the bed: spiky dark leaves and two thistle heads. In its own colours. */
export function weedKit() {
  const k = new Kit();
  fan(k, 9, 0.34, 0.8, 0.09, 0x4f7a2c, { salt: 12, curl: 0.6 });
  fan(k, 5, 0.42, 0.35, 0.07, 0x5f8f34, { salt: 13, curl: 0.4 });
  for (const [x, z, h] of [[0.05, 0.02, 0.52], [-0.1, 0.07, 0.4]]) {
    k.box(0x5a8030, [0.035, h, 0.035], [x, h / 2, z]);
    k.shape(new THREE.IcosahedronGeometry(0.06, 0), 0x4c6e2c, [x, h, z]);
    for (let i = 0; i < 6; i++) k.box(i % 2 ? 0xb45ac8 : 0xd07ae0, [0.02, 0.09, 0.02], [x + Math.cos(i) * 0.03, h + 0.07, z + Math.sin(i) * 0.03], { rot: [Math.sin(i) * 0.4, 0, -Math.cos(i) * 0.4], ao: 0 });
  }
  return k;
}

/** A paper seed packet facing +z, its middle at the origin: a folded top, a coloured band, and the crop itself on the front. */
export function packetKit(kind) {
  const c = CROPS_BY_KIND.get(kind), k = new Kit();
  k.box(0xf4e6c4, [0.74, 0.94, 0.07], [0, 0, 0], { ao: 0.12 });
  k.box(0xe2cf9f, [0.76, 0.14, 0.09], [0, 0.42, 0], { ao: 0.2 });
  k.box(c?.crop ?? 0xcccccc, [0.745, 0.1, 0.075], [0, 0.29, 0], { ao: 0 });
  k.box(c?.crop ?? 0xcccccc, [0.745, 0.06, 0.075], [0, -0.41, 0], { ao: 0 });
  k.box(0xfffaf0, [0.6, 0.56, 0.075], [0, -0.07, 0], { ao: 0 });
  if (!c) return k;
  const { leaf, fruit } = plantGeometry(kind, 3);
  for (const [g, hex] of [[leaf, c.leaf], [fruit, c.crop]]) {
    if (!g) continue;
    // The plant pressed flat, so it reads as a picture printed on the paper.
    const col = g.attributes.color, h = new THREE.Color(hex);
    g.scale(0.62, 0.62, 0.12);
    g.setAttribute('uv', g.attributes.tileUv);
    const from = k.col.length;
    k.shape(g, 0xffffff, [0, kind === 'carrot' ? -0.1 : -0.28, 0.06]);
    for (let i = 0; i < col.count; i++) { k.col[from + i * 3] = col.getX(i) * h.r; k.col[from + i * 3 + 1] = col.getY(i) * h.g; k.col[from + i * 3 + 2] = col.getZ(i) * h.b; }
  }
  return k;
}

/** A tin watering can with its spout to -x, its body's middle at the origin. */
export function canKit() {
  const k = new Kit(), tin = 0x8fb0c4, dark = 0x5f7f94;
  k.shape(new THREE.CylinderGeometry(0.17, 0.19, 0.3, 14), tin, [0, 0, 0]);
  for (const y of [-0.13, 0.14]) k.shape(new THREE.TorusGeometry(y > 0 ? 0.172 : 0.19, 0.016, 5, 16), dark, [0, y, 0], { rot: [Math.PI / 2, 0, 0] });
  k.shape(new THREE.CylinderGeometry(0.03, 0.045, 0.38, 8), tin, [-0.29, 0.06, 0], { rot: [0, 0, 0.95] });
  k.shape(new THREE.CylinderGeometry(0.085, 0.04, 0.08, 10), dark, [-0.46, 0.18, 0], { rot: [0, 0, 0.95] });
  k.shape(new THREE.TorusGeometry(0.15, 0.02, 6, 14, Math.PI), dark, [0.14, 0.02, 0], { rot: [0, 0, -Math.PI / 2] });
  k.shape(new THREE.TorusGeometry(0.13, 0.018, 6, 14, Math.PI), dark, [0, 0.15, 0]);
  k.shape(new THREE.CircleGeometry(0.15, 14), 0x4d9ad8, [0, 0.13, 0], { rot: [-Math.PI / 2, 0, 0] });
  return k;
}
