import * as THREE from 'three';
import { Kit, LOOKS, look, hall, roomLight } from './gameKit.js';
import { hash } from './RockView.js';

/**
 * MINI-19: the chapel the temple's prayer is said in: a closed marble hall at
 * dusk with a carpet up to the altar, pillars, and a stained-glass window over
 * it. Built with the altar's foot at the origin, the camera toward +z. One mesh
 * for the stone, one for what shines by itself, one for the window's light.
 */
export const CHAPEL = { w: 6.2, h: 6, depth: 14, back: 1.9 };
const MARBLE = 17, GOLD = 13, DARK_TILE = 210, PALE_TILE = 209;

/** The panes of the window: a pointed arch of coloured glass with a gold sun in the middle. */
function glass(lit, k, z) {
  const cell = 0.24, cols = 9, rows = 13, y0 = 1.85, blues = [0x5a7cf0, 0x4a62d8, 0x7a9cff], reds = [0xf06a7a, 0xd84a6a], golds = [0xffd76a, 0xffc04a];
  const half = (j) => (j < 8 ? 4.4 : 4.4 * Math.sqrt(Math.max(0, 1 - ((j - 7.5) / 5.6) ** 2)));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i - (cols - 1) / 2;
    if (Math.abs(x) > half(j)) continue;
    const r = Math.hypot(x, j - 7), rayed = Math.abs(((Math.atan2(j - 7, x) / Math.PI) * 6) % 1) > 0.5;
    const set = r < 1.3 ? [0xfff2c0] : r < 2.4 ? golds : r < 3.4 ? reds : j < 3 ? (hash(i, j) > 0.5 ? [0x4fae7a] : [0x3f8f6a]) : rayed ? blues : [0x8a6ae0, 0x6a4ac8];
    lit.box(set[Math.floor(hash(i, j, 2) * set.length)], [cell - 0.03, cell - 0.03, 0.02], [x * cell, y0 + j * cell, z + 0.03], { ao: 0 });
  }
  // The stone round it: a sill, two sides and stepped blocks up the arch.
  const m = look(MARBLE, 0xe9dff0);
  k.box(m, [cols * cell + 0.5, 0.16, 0.24], [0, y0 - 0.2, z + 0.1]);
  for (const s of [-1, 1]) {
    k.box(m, [0.18, 8 * cell, 0.2], [s * (4.4 * cell + 0.2), y0 + 3.5 * cell, z + 0.08]);
    for (let j = 8; j < rows; j++) k.box(m, [0.3, cell + 0.02, 0.2], [s * (half(j) * cell + 0.24), y0 + j * cell, z + 0.08], { ao: 0.1 });
  }
  k.box(m, [0.9, 0.2, 0.22], [0, y0 + rows * cell + 0.02, z + 0.09]);
}

/** Returns { mesh, lit, rays }: `rays` is the light falling from the window, whose opacity the prayer turns up. `altarId` is the temple's altar block. */
export function buildChapel(altarId, candles) {
  const { w, h, depth, back } = CHAPEL, k = new Kit(), lit = new Kit(), at = { x: 0, y: 0, z: -back };
  hall(k, at, { w, h, depth }, { floor: look(PALE_TILE, 0xd8cfe0), wall: look(MARBLE, 0xd9cfe2), ceiling: look(MARBLE, 0x9a90b0) });
  // Floor tiles, pale and dark in turn, and the carpet with its gold edges.
  for (let z = 0; z < depth; z++) for (let x = -3; x < 3; x++) if ((x + z) % 2 === 0) k.box(look(DARK_TILE, 0x5a4d72), [1, 0.02, 1], [x + 0.5, 0.005, -back + z + 0.5], { ao: 0 });
  k.box(look(7, 0x8c2438), [1.7, 0.03, depth - back], [0, 0.02, (depth - back) / 2 + 0.6], { ao: 0, turn: true, rep: 3 });
  for (const s of [-1, 1]) k.box(0xe2b04a, [0.07, 0.035, depth - back], [s * 0.8, 0.021, (depth - back) / 2 + 0.6], { ao: 0 });
  // Pillars with a base and a capital, two by the altar and pairs down the hall, and a beam over each pair.
  for (const z of [-back + 0.42, 2.6, 6.4]) for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.5);
    k.box(look(MARBLE), [0.72, 0.24, 0.72], [x, 0.12, z], { ao: 0.35 });
    k.shape(new THREE.CylinderGeometry(0.22, 0.27, h - 0.7, 12), look(MARBLE), [x, h / 2, z], { rep: [2, 4] });
    for (const y of [0.3, h - 0.5]) k.shape(new THREE.TorusGeometry(y < 1 ? 0.28 : 0.25, 0.045, 6, 16), LOOKS.brass, [x, y, z], { rot: [Math.PI / 2, 0, 0] });
    k.box(look(MARBLE), [0.7, 0.3, 0.7], [x, h - 0.15, z]);
  }
  glass(lit, k, -back);
  // The altar: two steps, a carved body with gold corners, a slab, a cloth, and a chalice between two books.
  const altar = look(altarId === GOLD ? GOLD : MARBLE);
  k.box(look(MARBLE), [3.1, 0.14, 1.7], [0, 0.07, -0.15], { ao: 0.25 });
  k.box(look(MARBLE, 0xe6dcec), [2.3, 0.14, 1.25], [0, 0.21, -0.2], { ao: 0.25 });
  k.box(altar, [1.5, 0.62, 0.72], [0, 0.59, -0.25], { ao: 0.35 });
  for (const s of [-1, 1]) k.box(LOOKS.brass, [0.09, 0.62, 0.76], [s * 0.73, 0.59, -0.25], { ao: 0.3 });
  for (const s of [-1, 0, 1]) k.box(look(MARBLE, 0xcabfd4), [0.34, 0.4, 0.03], [s * 0.45, 0.58, 0.115], { ao: 0.35 });
  k.box(altar, [1.74, 0.13, 0.94], [0, 0.96, -0.25], { ao: 0.1 });
  k.box(0x9c2a44, [0.62, 0.015, 0.96], [0, 1.032, -0.25], { ao: 0 });
  k.box(0x9c2a44, [0.62, 0.42, 0.015], [0, 0.83, 0.235], { ao: 0.25 });
  k.box(0xf0c860, [0.62, 0.05, 0.02], [0, 0.64, 0.237], { ao: 0 });
  // The sun of the window again, sewn on the cloth.
  k.box(0xf0c860, [0.12, 0.12, 0.02], [0, 0.85, 0.24], { ao: 0 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(0xf0c860, [0.07, 0.022, 0.02], [Math.cos(a) * 0.125, 0.85 + Math.sin(a) * 0.125, 0.24], { rot: [0, 0, a], ao: 0 }); }
  k.shape(new THREE.LatheGeometry([[0.0001, 0], [0.11, 0], [0.1, 0.03], [0.03, 0.06], [0.03, 0.16], [0.11, 0.22], [0.125, 0.36], [0.105, 0.36], [0.0001, 0.24]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0xf2c14a, [0, 1.04, -0.25]);
  for (const s of [-1, 1]) {
    k.box(s < 0 ? 0x3a5a8c : 0x7a3a5a, [0.3, 0.08, 0.22], [s * 0.6, 1.065, -0.25], { rot: [0, s * 0.3, 0] });
    k.box(0xf6ecd2, [0.28, 0.05, 0.205], [s * 0.6, 1.07, -0.242], { rot: [0, s * 0.3, 0], ao: 0 });
  }
  const lamps = candles.map((c) => ({ at: c, reach: 2.6, color: [1, 0.72, 0.4] }));
  k.bake(roomLight(at, { w, h }, [{ at: { x: 0, y: 3.4, z: -back + 1.6 }, reach: 6.5, color: [0.72, 0.66, 1] }, ...lamps], { base: 0.62, corner: 0.5, gain: 0.5 }));
  // Light from the window: slanting sheets, bright at the glass and gone at the floor.
  const pos = [], col = [];
  for (const [x, wd] of [[-0.7, 0.34], [-0.18, 0.5], [0.42, 0.3], [0.82, 0.22]]) {
    const top = [x, 4.6 - Math.abs(x) * 0.6, -back + 0.1], foot = [x * 1.9, 0.1, 1.5];
    const P = [[top[0] - wd / 2, top[1], top[2]], [top[0] + wd / 2, top[1], top[2]], [foot[0] + wd, foot[1], foot[2]], [foot[0] - wd, foot[1], foot[2]]], C = [0.55, 0.55, 0, 0];
    for (const i of [0, 3, 2, 0, 2, 1]) { pos.push(...P[i]); col.push(C[i], C[i] * 0.86, C[i] * 0.62); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const rays = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  rays.renderOrder = 3;
  return { mesh: k.mesh(), lit: lit.mesh({ lit: false }), rays };
}

/** A pillar candle on a brass stand `up` high, standing on y = 0; its wick is at `up` + 0.42. */
export function candleGeometry(up, salt = 1) {
  const k = new Kit(), brass = LOOKS.brass, wax = 0xf8eed6, h = 0.36;
  k.shape(new THREE.CylinderGeometry(0.1, 0.17, 0.07, 14), brass, [0, 0.035, 0]);
  if (up > 0.2) {
    k.shape(new THREE.CylinderGeometry(0.03, 0.035, up - 0.1, 8), brass, [0, up / 2, 0]);
    k.shape(new THREE.SphereGeometry(0.055, 10, 7), brass, [0, up * 0.55, 0]);
  }
  k.shape(new THREE.CylinderGeometry(0.18, 0.09, 0.05, 14), brass, [0, up, 0]);
  k.shape(new THREE.CylinderGeometry(0.115, 0.125, h, 12), wax, [0, up + 0.025 + h / 2, 0]);
  k.shape(new THREE.TorusGeometry(0.095, 0.028, 6, 14), 0xfff8e6, [0, up + 0.02 + h, 0], { rot: [Math.PI / 2, 0, 0] });
  // Wax that has run down the side.
  for (let i = 0; i < 6; i++) { const a = i * 1.1 + hash(i, salt), l = 0.08 + 0.16 * hash(i, salt, 1); k.box(0xfff6e0, [0.04, l, 0.04], [Math.cos(a) * 0.112, up + 0.03 + h - l / 2, Math.sin(a) * 0.112], { rot: [0, -a, 0], ao: 0 }); }
  k.box(0x2a1f1a, [0.016, 0.06, 0.016], [0, up + h + 0.045, 0], { ao: 0 });
  return k.geometry();
}
