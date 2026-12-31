/**
 * END-3: what the floors under the library leave for your house: a lamp with a
 * rune in it, the arms of a hollow on a stand, and the Keeper as a statue.
 * Facing 0 looks to +z.
 */
const b = (minX, minY, minZ, maxX, maxY, maxZ, color, glow) => ({ minX, minY, minZ, maxX, maxY, maxZ, color, ...(glow ? { glow } : {}) });
/** The same box on both sides of the middle. */
const two = (minX, minY, minZ, maxX, maxY, maxZ, color, glow) => [b(minX, minY, minZ, maxX, maxY, maxZ, color, glow), b(1 - maxX, minY, minZ, 1 - minX, maxY, maxZ, color, glow)];
const STONE = 0x747b85, STONE_L = 0x8f96a0, STONE_D = 0x4b515b, BRASS = 0xb98a3c, BRASS_L = 0xe6c06a, TEAL = 0x5fe0c4, PALE = 0xc6ffee, WOOD = 0x5d4330, WOOD_D = 0x3d2b20, STEEL = 0x6f8380, STEEL_D = 0x3b4a4c, CLOTH = 0x24464a, DARK = 0x12181a;

const rune_lamp = [
  b(0.24, 0, 0.24, 0.76, 0.08, 0.76, STONE_D), b(0.3, 0.08, 0.3, 0.7, 0.16, 0.7, STONE), b(0.4, 0.16, 0.4, 0.6, 0.62, 0.6, STONE_L), b(0.38, 0.32, 0.38, 0.62, 0.38, 0.62, BRASS),
  b(0.3, 0.62, 0.3, 0.7, 0.68, 0.7, BRASS), b(0.37, 0.68, 0.37, 0.63, 1.02, 0.63, TEAL, true), b(0.44, 0.76, 0.36, 0.56, 0.94, 0.64, PALE, true), b(0.36, 0.76, 0.44, 0.64, 0.94, 0.56, PALE, true),
  ...two(0.3, 0.68, 0.3, 0.36, 1.02, 0.36, BRASS), ...two(0.3, 0.68, 0.64, 0.36, 1.02, 0.7, BRASS),
  b(0.28, 1.02, 0.28, 0.72, 1.08, 0.72, BRASS), b(0.36, 1.08, 0.36, 0.64, 1.15, 0.64, STONE_D), b(0.45, 1.15, 0.45, 0.55, 1.24, 0.55, BRASS_L),
];

const hollow_stand = [
  b(0.2, 0, 0.24, 0.8, 0.07, 0.76, WOOD_D), b(0.45, 0.07, 0.45, 0.55, 1.0, 0.55, WOOD), b(0.22, 0.95, 0.46, 0.78, 1.02, 0.54, WOOD),
  // The breastplate, with its star, over a skirt of cloth.
  b(0.28, 0.6, 0.34, 0.72, 1.12, 0.66, STEEL), b(0.32, 0.66, 0.66, 0.68, 1.06, 0.7, STEEL_D), b(0.45, 0.78, 0.7, 0.55, 0.96, 0.72, TEAL, true), b(0.41, 0.83, 0.7, 0.59, 0.91, 0.72, TEAL, true),
  b(0.3, 0.52, 0.36, 0.7, 0.6, 0.64, WOOD_D), b(0.31, 0.22, 0.38, 0.69, 0.52, 0.62, CLOTH), b(0.46, 0.53, 0.64, 0.54, 0.6, 0.67, BRASS_L),
  ...two(0.14, 0.94, 0.36, 0.3, 1.14, 0.64, STEEL), ...two(0.12, 0.92, 0.38, 0.28, 0.96, 0.62, BRASS),
  // The helm, with nobody in it but the light.
  b(0.32, 1.14, 0.32, 0.68, 1.54, 0.66, STEEL), b(0.36, 1.54, 0.36, 0.64, 1.62, 0.62, STEEL), b(0.3, 1.38, 0.3, 0.7, 1.43, 0.7, BRASS), b(0.36, 1.24, 0.66, 0.64, 1.38, 0.68, DARK), ...two(0.39, 1.29, 0.68, 0.46, 1.35, 0.69, PALE, true),
  b(0.46, 1.6, 0.3, 0.54, 1.76, 0.66, TEAL),
  // His sword, leaning on the stand.
  b(0.84, 0.05, 0.5, 0.89, 0.8, 0.54, STEEL), b(0.78, 0.8, 0.49, 0.95, 0.84, 0.55, BRASS), b(0.845, 0.84, 0.5, 0.885, 1.0, 0.54, WOOD_D),
];

const BOOKS = [0x8a3a34, 0x33587a, 0x4a6b3c, 0xa8843c, 0x5a3f6b];
const keeper_statue = [
  b(0.12, 0, 0.16, 0.88, 0.1, 0.84, STONE_D), b(0.17, 0.1, 0.21, 0.83, 0.2, 0.79, STONE), b(0.36, 0.12, 0.79, 0.64, 0.18, 0.81, BRASS_L),
  ...two(0.29, 0.2, 0.36, 0.46, 0.28, 0.66, STONE), ...two(0.3, 0.28, 0.4, 0.45, 0.58, 0.6, STONE_L), ...two(0.31, 0.4, 0.58, 0.44, 0.48, 0.63, STONE),
  b(0.3, 0.58, 0.39, 0.7, 0.66, 0.61, STONE), b(0.29, 0.66, 0.38, 0.71, 0.7, 0.62, BRASS), b(0.45, 0.6, 0.61, 0.55, 0.69, 0.64, BRASS_L),
  // The bookcase of his chest.
  b(0.26, 0.7, 0.38, 0.74, 1.06, 0.6, WOOD_D), b(0.26, 1.06, 0.36, 0.74, 1.1, 0.64, WOOD), b(0.28, 0.87, 0.6, 0.72, 0.9, 0.62, WOOD),
  ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => [b(0.29 + i * 0.06, 0.9, 0.6, 0.34 + i * 0.06, 1.0 + (i % 3) * 0.02, 0.62, BOOKS[i % 5]), b(0.29 + i * 0.06, 0.72, 0.6, 0.34 + i * 0.06, 0.82 + ((i + 1) % 3) * 0.02, 0.62, BOOKS[(i + 2) % 5])]),
  ...two(0.24, 0.7, 0.59, 0.28, 1.06, 0.63, BRASS),
  // Arms of masonry, books on his shoulders.
  ...two(0.1, 0.9, 0.38, 0.27, 1.06, 0.62, STONE), ...two(0.12, 0.72, 0.41, 0.25, 0.9, 0.59, STONE_L), ...two(0.09, 0.48, 0.39, 0.26, 0.72, 0.61, STONE), ...two(0.08, 0.52, 0.38, 0.27, 0.56, 0.62, BRASS), ...two(0.11, 0.38, 0.42, 0.24, 0.48, 0.58, STONE_L),
  b(0.08, 1.06, 0.39, 0.28, 1.12, 0.61, BOOKS[2]), b(0.1, 1.12, 0.41, 0.26, 1.17, 0.59, BOOKS[3]), b(0.72, 1.06, 0.39, 0.92, 1.12, 0.61, BOOKS[1]), b(0.74, 1.12, 0.4, 0.9, 1.16, 0.6, BOOKS[4]),
  // The lantern that is his head.
  b(0.38, 1.1, 0.4, 0.62, 1.14, 0.64, BRASS), b(0.41, 1.14, 0.42, 0.59, 1.34, 0.62, TEAL, true), ...two(0.43, 1.23, 0.62, 0.48, 1.27, 0.63, DARK), ...two(0.38, 1.14, 0.61, 0.41, 1.34, 0.64, BRASS), b(0.37, 1.34, 0.39, 0.63, 1.38, 0.65, BRASS), b(0.42, 1.38, 0.44, 0.58, 1.44, 0.6, STONE_D), b(0.47, 1.44, 0.48, 0.53, 1.5, 0.56, BRASS_L),
  // The key, before him, both ends of it brass.
  b(0.79, 0.2, 0.62, 0.84, 1.02, 0.67, BRASS), b(0.73, 1.02, 0.62, 0.9, 1.07, 0.67, BRASS_L), b(0.73, 1.07, 0.62, 0.77, 1.18, 0.67, BRASS_L), b(0.86, 1.07, 0.62, 0.9, 1.18, 0.67, BRASS_L), b(0.73, 1.18, 0.62, 0.9, 1.22, 0.67, BRASS_L), b(0.67, 0.24, 0.62, 0.79, 0.28, 0.67, BRASS), b(0.7, 0.33, 0.62, 0.79, 0.37, 0.67, BRASS),
];

export const FLOOR_SHAPES = { rune_lamp, hollow_stand, keeper_statue };
