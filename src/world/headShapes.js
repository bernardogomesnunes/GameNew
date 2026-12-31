import { WANTED, headOf } from '../config/board.js';

/**
 * AGE-8: the head of a wanted beast on an oak shield, and the tavern's
 * dartboard. Facing 0: flat against the wall on their -z side, looking to +z.
 */
const b = (minX, minY, minZ, maxX, maxY, maxZ, color) => ({ minX, minY, minZ, maxX, maxY, maxZ, color });
/** The same box on both sides of the middle. */
const two = (minX, minY, minZ, maxX, maxY, maxZ, color) => [b(minX, minY, minZ, maxX, maxY, maxZ, color), b(1 - maxX, minY, minZ, 1 - minX, maxY, maxZ, color)];
const OAK = 0x6b4a2e, EDGE = 0x8a6440, BRASS = 0xd6a544, BONE = 0xefe4cc, BONE_D = 0xcdbf9e, DARK = 0x1d1a16, SHINE = 0xf6f0e0;
const shield = [b(0.2, 0.06, 0, 0.8, 0.86, 0.06, OAK), b(0.27, 0, 0, 0.73, 0.06, 0.06, OAK), b(0.25, 0.12, 0.06, 0.75, 0.8, 0.09, EDGE), b(0.38, 0.03, 0.06, 0.62, 0.1, 0.1, BRASS)];
const eyes = (x, y, z, s = 0.06, colour = DARK) => [...two(x, y, z, x + s, y + s, z + 0.02, colour), ...two(x + s * 0.5, y + s * 0.5, z + 0.02, x + s, y + s, z + 0.03, SHINE)];

const HEADS = {
  boar: (F, D, P) => [
    b(0.3, 0.24, 0.09, 0.7, 0.68, 0.42, F), b(0.36, 0.2, 0.42, 0.64, 0.46, 0.66, F), b(0.38, 0.24, 0.66, 0.62, 0.42, 0.74, P), ...two(0.42, 0.29, 0.74, 0.47, 0.36, 0.75, DARK),
    b(0.42, 0.68, 0.09, 0.58, 0.8, 0.36, D), b(0.45, 0.8, 0.09, 0.55, 0.87, 0.22, D), ...two(0.22, 0.6, 0.16, 0.34, 0.8, 0.24, D), ...eyes(0.34, 0.5, 0.42),
    ...two(0.28, 0.24, 0.56, 0.36, 0.31, 0.64, BONE), ...two(0.22, 0.24, 0.58, 0.29, 0.46, 0.65, BONE), ...two(0.18, 0.42, 0.59, 0.24, 0.58, 0.64, BONE_D),
  ],
  deer: (F, D, P) => [
    b(0.38, 0.1, 0.09, 0.62, 0.46, 0.3, F), b(0.36, 0.36, 0.14, 0.64, 0.66, 0.46, F), b(0.41, 0.36, 0.46, 0.59, 0.52, 0.68, P), b(0.43, 0.44, 0.68, 0.57, 0.52, 0.71, DARK),
    ...two(0.2, 0.56, 0.2, 0.37, 0.65, 0.27, D), ...eyes(0.38, 0.55, 0.46, 0.055, 0x7a2a3a),
    ...two(0.36, 0.66, 0.24, 0.42, 0.86, 0.3, BONE), ...two(0.26, 0.82, 0.24, 0.4, 0.88, 0.3, BONE), ...two(0.2, 0.86, 0.24, 0.27, 1.16, 0.3, BONE), ...two(0.08, 1.02, 0.24, 0.21, 1.08, 0.3, BONE), ...two(0.04, 1.06, 0.24, 0.1, 1.24, 0.3, BONE_D), ...two(0.27, 1.0, 0.25, 0.36, 1.05, 0.3, BONE), ...two(0.33, 1.04, 0.25, 0.38, 1.18, 0.3, BONE_D), ...two(0.2, 1.16, 0.25, 0.25, 1.3, 0.29, BONE_D),
  ],
  goat: (F, D, P) => [
    b(0.34, 0.3, 0.09, 0.66, 0.68, 0.42, F), b(0.39, 0.26, 0.42, 0.61, 0.46, 0.62, P), b(0.45, 0.08, 0.42, 0.55, 0.28, 0.54, D), ...two(0.44, 0.36, 0.62, 0.48, 0.41, 0.63, DARK), ...eyes(0.36, 0.53, 0.42, 0.06, 0xd8a83a), ...two(0.22, 0.5, 0.2, 0.35, 0.58, 0.28, D),
    // Horns that come back round beside the cheeks, in steps.
    ...two(0.3, 0.66, 0.2, 0.46, 0.8, 0.4, BONE_D), ...two(0.16, 0.72, 0.18, 0.31, 0.88, 0.36, BONE), ...two(0.04, 0.56, 0.18, 0.18, 0.78, 0.36, BONE_D), ...two(0.03, 0.38, 0.24, 0.15, 0.57, 0.42, BONE), ...two(0.08, 0.3, 0.38, 0.2, 0.42, 0.54, BONE_D), ...two(0.15, 0.36, 0.5, 0.23, 0.46, 0.6, BONE),
  ],
  cow: (F, D, P) => [
    b(0.29, 0.28, 0.09, 0.71, 0.74, 0.46, F), b(0.33, 0.2, 0.46, 0.67, 0.44, 0.64, P), ...two(0.39, 0.3, 0.64, 0.45, 0.37, 0.65, DARK), b(0.42, 0.44, 0.46, 0.58, 0.74, 0.48, BONE), ...eyes(0.32, 0.54, 0.46), ...two(0.14, 0.56, 0.18, 0.3, 0.66, 0.26, D),
    ...two(0.18, 0.72, 0.2, 0.36, 0.82, 0.3, BONE_D), ...two(0.09, 0.76, 0.2, 0.2, 0.9, 0.3, BONE), ...two(0.08, 0.88, 0.21, 0.15, 1.02, 0.29, BONE), b(0.44, 0.13, 0.62, 0.56, 0.22, 0.66, BRASS),
  ],
  rabbit: (F, D, P) => [
    b(0.31, 0.2, 0.09, 0.69, 0.58, 0.44, F), b(0.38, 0.22, 0.44, 0.62, 0.38, 0.54, P), b(0.46, 0.34, 0.54, 0.54, 0.39, 0.56, 0xd88a8a), b(0.45, 0.15, 0.5, 0.55, 0.23, 0.53, SHINE), ...eyes(0.33, 0.42, 0.44),
    ...two(0.33, 0.58, 0.18, 0.45, 1.08, 0.28, F), ...two(0.36, 0.62, 0.28, 0.42, 1.02, 0.295, 0xd8a09a), b(0.55, 1.0, 0.17, 0.68, 1.1, 0.29, D),
    // The last cabbage leaf, still in its mouth.
    b(0.54, 0.16, 0.52, 0.74, 0.28, 0.56, 0x7ab04e), b(0.7, 0.2, 0.53, 0.8, 0.34, 0.57, 0x9cc86a),
  ],
  chicken: (F, D, P) => [
    b(0.34, 0.16, 0.09, 0.66, 0.66, 0.38, F), b(0.3, 0.1, 0.09, 0.7, 0.26, 0.42, D), b(0.42, 0.4, 0.38, 0.58, 0.5, 0.58, 0xe8a43a), b(0.42, 0.36, 0.38, 0.58, 0.4, 0.5, 0xc47c22), b(0.45, 0.2, 0.42, 0.55, 0.36, 0.5, 0xc8342c), ...eyes(0.36, 0.52, 0.38),
    b(0.44, 0.66, 0.3, 0.56, 0.78, 0.4, 0xc8342c), b(0.44, 0.66, 0.2, 0.56, 0.86, 0.3, 0xd8443a), b(0.44, 0.66, 0.1, 0.56, 0.8, 0.2, 0xc8342c), ...two(0.33, 0.6, 0.38, 0.45, 0.63, 0.4, D),
  ],
};
/** Each beast's own coat: fur, its dark parts, its muzzle. */
const COATS = {
  old_tusk: [0x4f3d34, 0x33271f, 0x8a6a5c], white_hart: [0xf0ede4, 0xd4cfc4, 0xfaf8f2], thunderhorn: [0x6f727c, 0x4c4f58, 0x9a9da6],
  red_marta: [0x9a3426, 0x6e2218, 0xd8a48e], cabbage_thief: [0x8c7558, 0x5e4c38, 0xc4b090], general_cluck: [0xd88a34, 0xa85a22, 0xe8b060],
};

const RED = 0xb8402f, CREAM = 0xeadcb8, BLACK = 0x2a2422, GREEN = 0x4a7a4a;
/** Rings of squares, a wire of numbers left out, and three darts still in it. */
const ring = (r, z, c) => [b(0.5 - r, 0.5 - r * 0.62, 0.06, 0.5 + r, 0.5 + r * 0.62, z, c), b(0.5 - r * 0.62, 0.5 - r, 0.06, 0.5 + r * 0.62, 0.5 + r, z, c), b(0.5 - r * 0.84, 0.5 - r * 0.84, 0.06, 0.5 + r * 0.84, 0.5 + r * 0.84, z, c)];
const dart = (x, y, c) => [b(x, y, 0.13, x + 0.02, y + 0.02, 0.24, 0xc8c8c8), b(x - 0.01, y - 0.01, 0.24, x + 0.03, y + 0.03, 0.34, BRASS), b(x - 0.03, y, 0.34, x + 0.05, y + 0.02, 0.44, c), b(x, y - 0.03, 0.34, x + 0.02, y + 0.05, 0.44, c)];
const dartboard = [b(0.02, 0.02, 0, 0.98, 0.98, 0.05, OAK), b(0.05, 0.05, 0.05, 0.95, 0.95, 0.06, EDGE), ...ring(0.43, 0.08, BLACK), ...ring(0.36, 0.09, RED), ...ring(0.31, 0.1, CREAM), ...ring(0.22, 0.11, GREEN), ...ring(0.17, 0.12, CREAM), ...ring(0.08, 0.13, GREEN), b(0.46, 0.46, 0.06, 0.54, 0.54, 0.14, RED),
  ...dart(0.5, 0.5, RED), ...dart(0.38, 0.6, 0x3f78b8), ...dart(0.6, 0.34, 0xeab83c)];

export const HEAD_SHAPES = { dartboard, ...Object.fromEntries(WANTED.map((w) => [headOf(w.id), [...shield, ...HEADS[w.like](...COATS[w.id])]])) };
