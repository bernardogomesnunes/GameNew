import * as THREE from 'three';
import { Kit, look } from './gameKit.js';

/**
 * MINI-19: rock as the quarry and the mine draw it: the world's own textured
 * blocks, a crack that runs further with every hit, and the hole with its
 * rubble that a split block leaves.
 */

/** How far a crack can run: stage 0 is the hairline that marks the block, the last is ready to split. */
export const CRACK_STEPS = 5;
const N = 32;

/** 0 to 1 from two integers, the same every time. */
export function hash(a, b, salt = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(salt | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The crack's pixels in the order they open: 6 branches from the middle, forking on the way. */
function crackPixels() {
  const heads = Array.from({ length: 6 }, (_, b) => ({ x: 15.5, y: 15.5, a: (b / 6) * Math.PI * 2 + hash(b, 3) * 0.8, out: [] }));
  const all = [];
  for (let s = 0; s < 22; s++) {
    for (const [b, h] of [...heads].entries()) {
      h.a += (hash(b, s, 5) - 0.5) * 1.5;
      h.x += Math.cos(h.a); h.y += Math.sin(h.a);
      if (h.x < 1 || h.y < 1 || h.x > N - 2 || h.y > N - 2) continue;
      all.push([Math.round(h.x), Math.round(h.y), s]);
      if ((s === 7 || s === 12) && heads.length < 14 && hash(b, s, 9) > 0.35) heads.push({ x: h.x, y: h.y, a: h.a + (hash(b, s, 11) > 0.5 ? 0.9 : -0.9) });
    }
  }
  return all;
}

/** Every stage side by side in one texture: a dark cut 2 pixels wide with a lit lower edge. */
function crackAtlas() {
  const W = N * CRACK_STEPS, data = new Uint8Array(W * N * 4), px = crackPixels();
  const put = (k, x, y, c, a) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const o = (y * W + k * N + x) * 4;
    if (data[o + 3] > a) return;
    data.set([...c, a], o);
  };
  for (let k = 0; k < CRACK_STEPS; k++) {
    const reach = [5, 9, 13, 17, 22][k];
    for (const [x, y, s] of px) {
      if (s >= reach) continue;
      put(k, x, y, [22, 14, 12], 240);
      if (s < reach * 0.6) put(k, x + 1, y, [30, 20, 17], 235);
      if (s < reach * 0.3) put(k, x, y + 1, [30, 20, 17], 235);
      put(k, x, y - 1, [255, 240, 214], 110);
    }
  }
  const t = new THREE.DataTexture(data, W, N, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / CRACK_STEPS, 1);
  t.needsUpdate = true;
  return t;
}

/** The crack as a card for a block's front face, facing +z. `setCrack` picks its stage. */
export function crackCard() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: crackAtlas(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.renderOrder = 2;
  return m;
}

/** Shows how far the crack has run, `k` 0 to 1. */
export function setCrack(card, k) {
  const step = Math.max(0, Math.min(CRACK_STEPS - 1, Math.floor(k * CRACK_STEPS + 1e-6)));
  card.material.map.offset.x = step / CRACK_STEPS;
}

/** One block of the face in its own tile, `dark` (0 to 1) times its colour. */
export function rockMesh(id, dark = 1) {
  const l = look(id);
  l.color = new THREE.Color(l.color).multiplyScalar(dark).getHex();
  return new Kit().box(l, [1, 1, 1], [0, 0, 0], { ao: 0.16, shift: 0 }).mesh();
}

/** What a split block leaves, facing +z: a dark hollow in the rock and a heap of its own broken stone on the ledge. */
export function holeGeometry(id, dark = 1, salt = 1) {
  const l = look(id), k = new Kit();
  const tone = (f) => ({ ...l, color: new THREE.Color(l.color).multiplyScalar(dark * f).getHex() });
  k.box(tone(0.34), [1, 1, 0.1], [0, 0, -0.45], { ao: 0.5, shift: 0 });
  for (let i = 0; i < 4; i++) k.box(tone(0.42 + 0.08 * hash(i, salt)), [0.3 + 0.2 * hash(i, salt, 1), 0.3 + 0.2 * hash(i, salt, 2), 0.18], [(hash(i, salt, 3) - 0.5) * 0.6, (hash(i, salt, 4) - 0.3) * 0.6, -0.36], { ao: 0.3 });
  for (let i = 0; i < 8; i++) {
    const s = 0.13 + 0.16 * hash(i, salt, 5), back = i / 8;
    k.box(tone(0.95), [s * 1.2, s, s], [(hash(i, salt, 6) - 0.5) * 0.76, -0.5 + s * 0.45 + (i < 3 ? 0.13 : 0), 0.32 - back * 0.5], { rot: [hash(i, salt, 7) * 0.7, hash(i, salt, 8) * 3, hash(i, salt, 9) * 0.6], ao: 0.35 });
  }
  return k.geometry();
}
