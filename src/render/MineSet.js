import * as THREE from 'three';
import { Kit, look, LOOKS, lantern, roomLight } from './gameKit.js';
import { hash } from './RockView.js';

/**
 * MINI-19: the gallery the mine's game is played in. A closed tunnel of rough
 * rock that ends at the real face, a timber frame round it, rails on the
 * floor, spoil at the foot and a lantern on the beam. Everything is one mesh
 * and the lantern's glass another. Built facing +z with the middle of the face
 * at the origin (its front at z 0.5); the mine turns and places it.
 */
/** Inside of the tunnel, in blocks from the middle of the face: half width, floor, ceiling, and how far it runs to the camera. */
export const TUNNEL = { half: 2.5, floor: -1.5, top: 2.5, length: 11 };

const STONE = 3, GRAVEL = 23, COBBLE = 8;

/** Returns { mesh, glass, lamp } (lamp: the middle of the lantern's glass). */
export function buildTunnel() {
  const { half, floor, top, length } = TUNNEL;
  const k = new Kit(), lit = new Kit();
  const rock = (i, j, s) => look(hash(i, j, s) > 0.72 ? COBBLE : STONE, [0xa79c94, 0x988d88, 0xb3a79c][Math.floor(hash(i, j, s + 1) * 3)]);
  // Each wall is blocks set in and out by a few pixels, so the lantern catches their edges.
  const step = (i, j, s) => Math.floor(hash(i, j, s) * 4) * 0.09;
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 3; j++) {
    if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue;
    k.box(rock(i, j, 1), [1, 1, 1], [i, j, step(i, j, 2) + 0.03], { ao: 0.2, shift: 0 });
  }
  for (let z = 1; z <= length; z++) {
    for (let j = -2; j <= 3; j++) for (const side of [-1, 1]) k.box(rock(z, j + side * 9, 3), [1, 1, 1], [side * (half + 0.5 - step(z, j + side * 9, 4)), j, z], { ao: 0.2, shift: 0 });
    for (let i = -2; i <= 2; i++) {
      k.box(rock(z, i, 5), [1, 1, 1], [i, top + 0.5 - step(z, i, 6) * 0.8, z], { ao: 0.1, shift: 0 });
      k.box(look(GRAVEL, 0x8d8078), [1, 1, 1], [i, floor - 0.5 + 0.02 + step(z, i, 7) * 0.12, z], { ao: 0.1, shift: 0 });
    }
  }
  // The frame: two posts, a cap beam with its brackets, bark on, set just in front of the face.
  const log = LOOKS.beam(), zf = 0.86;
  for (const s of [-1, 1]) {
    k.box(log, [0.26, top - floor, 0.3], [s * 1.68, (top + floor) / 2 - 0.2, zf], { ao: 0.25, turn: false });
    k.box(LOOKS.iron, [0.3, 0.07, 0.34], [s * 1.68, 1.35, zf]);
    k.box(log, [0.16, 0.62, 0.2], [s * 1.38, 1.62, zf], { rot: [0, 0, s * 0.8] });
  }
  k.box(log, [4.2, 0.34, 0.36], [0, 1.98, zf + 0.02], { ao: 0.3, turn: true });
  // Rails on sleepers, running back under the camera.
  for (let z = 1.6; z < length; z += 0.62) k.box(LOOKS.deepPlank(), [1.5, 0.08, 0.2], [0, floor + 0.09, z], { ao: 0.3 });
  for (const s of [-1, 1]) k.box(LOOKS.steel, [0.08, 0.1, length - 1.5], [s * 0.5, floor + 0.17, (length + 1.5) / 2], { ao: 0.4 });
  // Spoil at the foot of the frame.
  for (let i = 0; i < 16; i++) {
    const s = 0.14 + 0.22 * hash(i, 2, 8), side = i % 2 ? 1 : -1;
    k.box(rock(i, 3, 9), [s * 1.25, s, s], [side * (1.3 + 0.8 * hash(i, 4, 1)), floor + s * 0.4 + (i < 5 ? 0.16 : 0), 1.15 + 0.7 * hash(i, 5, 1)], { rot: [hash(i, 6) * 0.6, hash(i, 7) * 3, hash(i, 8) * 0.5], ao: 0.3 });
  }
  const lamp = lantern(k, lit, [-1.02, 1.82, zf + 0.34], 0.2, 1.05);
  k.bake(roomLight({ x: 0, y: floor, z: 0.4 }, { w: half * 2, h: top - floor }, [{ at: lamp, reach: 6.2, color: [1, 0.74, 0.42] }], { base: 0.42, corner: 0.5, gain: 1.15 }));
  return { mesh: k.mesh(), glass: lit.mesh({ lit: false }), lamp };
}

/** Ore as nuggets standing out of the block's front, facing +z: white, so the material's colour is the ore's. `gem` cuts them tall and pointed. */
export function nuggetGeometry(salt, gem = false) {
  const k = new Kit();
  const spots = [[-0.02, 0.03, 0.3], [-0.27, 0.2, 0.2], [0.25, 0.22, 0.22], [0.27, -0.16, 0.24], [-0.22, -0.23, 0.23], [0.02, -0.31, 0.16], [0.03, 0.33, 0.15]];
  spots.forEach(([x, y, s], i) => {
    const turn = [hash(i, salt, 1) * 0.6 - 0.3, hash(i, salt, 2) * 0.6 - 0.3, hash(i, salt, 3) * 1.5];
    const tone = [0xffffff, 0xe2e2e2, 0xf4f4f4][i % 3];
    k.box(tone, gem ? [s * 0.66, s * 1.25, s * 0.95] : [s, s * 0.85, s * 0.7], [x, y, 0.02], { rot: turn, ao: 0.35 });
    if (gem) k.box(0xffffff, [s * 0.3, s * 0.4, s * 0.5], [x, y + s * 0.1, 0.02 + s * 0.42], { rot: turn, ao: 0 });
    else k.box(tone, [s * 0.5, s * 0.45, s * 0.4], [x + s * 0.12, y + s * 0.1, 0.02 + s * 0.3], { rot: turn, ao: 0.2 });
  });
  return k.geometry();
}
