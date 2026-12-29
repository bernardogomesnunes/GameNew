/**
 * The goblins' furniture (UNDER-6): brick, soot-dark wood and brass, at a
 * height that suits somebody of 1.3 blocks. Boxes in a unit cell like the
 * rest of world/propShapes.js, which takes these in. Fronts are to -z, so a
 * piece faces whoever puts it down.
 */
const b = (minX, minY, minZ, maxX, maxY, maxZ, color, more) => ({ minX, minY, minZ, maxX, maxY, maxZ, color, ...more });
const lit = { glow: true };

const BRICK = [0xa8503a, 0xb85f44, 0x97452f], MORTAR = 0xc9b79c;
const WOOD = 0x6b4a32, WOOD_L = 0x83603f, WOOD_D = 0x4a3222;
const BRASS = 0xd9a93e, BRASS_D = 0x9c7424, GOLD = 0xf2c84b, GOLD_L = 0xffe08a, IRON = 0x4c5156, IRON_L = 0x767d82, IRON_D = 0x33373b;
const PAPER = 0xf1e6c4, INK = 0x4a3a30, HOLE = 0x2b1d12;
const WAX = 0xf6eedc, FLAME = 0xffd98f;
/** The cloth a goblin sews with: what was left over. */
const RAGS = [0xa8503a, 0x3f7f72, 0xd8b45a, 0x5b4a7a, 0x7a9a4a, 0xc98a5a, 0x47617f];

/** Bricks in courses, every other one stepped in a little, on a line of mortar. */
function courses(x0, z0, x1, z1, y0, y1, n, first = 0) {
  const h = (y1 - y0) / n;
  return Array.from({ length: n }, (_, i) => {
    const d = (i + first) % 2 ? 0.014 : 0;
    return b(x0 + d, y0 + i * h, z0 + d, x1 - d, y0 + (i + 1) * h, z1 - d, BRICK[(i + first) % 3]);
  });
}
const candle = (x, y, z, h) => [
  b(x - 0.03, y, z - 0.03, x + 0.03, y + h, z + 0.03, WAX),
  b(x - 0.014, y + h, z - 0.014, x + 0.014, y + h + 0.05, z + 0.014, FLAME, lit),
];

// The Counting Desk: a plank top on two brick piers, drawers in one of them,
// a rack of pigeon holes along the back, the ledger open and the coins in piles.
const desk = [
  ...courses(0.05, 0.16, 0.33, 0.9, 0, 0.62, 5),
  ...courses(0.67, 0.16, 0.95, 0.9, 0, 0.62, 5, 1),
  b(0.33, 0.08, 0.76, 0.67, 0.62, 0.84, WOOD_D),
  b(0.71, 0.36, 0.13, 0.91, 0.56, 0.17, WOOD_L), b(0.78, 0.44, 0.1, 0.84, 0.48, 0.13, BRASS),
  b(0.71, 0.1, 0.13, 0.91, 0.3, 0.17, WOOD_L), b(0.78, 0.18, 0.1, 0.84, 0.22, 0.13, BRASS),
  b(0, 0.62, 0.08, 1, 0.71, 0.98, WOOD), b(0.02, 0.645, 0.065, 0.98, 0.685, 0.08, BRASS),
  // The rack at the back.
  b(0.04, 0.71, 0.74, 0.96, 0.95, 0.96, WOOD_L), b(0.02, 0.95, 0.72, 0.98, 0.99, 0.98, WOOD),
  b(0.09, 0.76, 0.73, 0.33, 0.91, 0.745, HOLE), b(0.38, 0.76, 0.73, 0.62, 0.91, 0.745, HOLE), b(0.67, 0.76, 0.73, 0.91, 0.91, 0.745, HOLE),
  b(0.12, 0.76, 0.71, 0.24, 0.84, 0.735, PAPER), b(0.42, 0.76, 0.71, 0.5, 0.87, 0.735, BRICK[1]), b(0.51, 0.76, 0.71, 0.58, 0.84, 0.735, PAPER),
  // The ledger, its lines, and what has been counted.
  b(0.32, 0.71, 0.24, 0.7, 0.73, 0.56, BRICK[2]), b(0.34, 0.73, 0.26, 0.505, 0.755, 0.54, PAPER), b(0.515, 0.73, 0.26, 0.68, 0.755, 0.54, PAPER),
  b(0.37, 0.755, 0.32, 0.48, 0.758, 0.35, INK), b(0.37, 0.755, 0.4, 0.46, 0.758, 0.43, INK), b(0.545, 0.755, 0.36, 0.65, 0.758, 0.39, INK),
  b(0.1, 0.71, 0.3, 0.2, 0.8, 0.4, GOLD), b(0.21, 0.71, 0.42, 0.29, 0.76, 0.5, GOLD), b(0.08, 0.71, 0.46, 0.17, 0.74, 0.55, GOLD_L),
  ...candle(0.84, 0.71, 0.38, 0.13), b(0.77, 0.71, 0.31, 0.91, 0.73, 0.45, BRASS_D),
];

// The Coin Scales: a brass balance on a wooden foot, gold in the one pan,
// weights in the other, and the gold the heavier.
const pan = (x, y) => [
  ...[[-0.11, -0.11], [0.1, -0.11], [-0.11, 0.1], [0.1, 0.1]].map(([dx, dz]) => b(x + dx, y + 0.03, 0.5 + dz, x + dx + 0.012, 0.72 + (y > 0.2 ? 0.03 : -0.03), 0.5 + dz + 0.012, BRASS_D)),
  b(x - 0.13, 0.72 + (y > 0.2 ? 0.01 : -0.05), 0.48, x + 0.13, 0.735 + (y > 0.2 ? 0.03 : -0.03), 0.52, BRASS_D),
  b(x - 0.12, y, 0.38, x + 0.12, y + 0.02, 0.62, BRASS_D), b(x - 0.17, y + 0.02, 0.33, x + 0.17, y + 0.05, 0.67, BRASS),
];
const scales = [
  b(0.16, 0, 0.3, 0.84, 0.06, 0.7, WOOD), b(0.2, 0.06, 0.34, 0.8, 0.09, 0.66, WOOD_L),
  b(0.4, 0.09, 0.4, 0.6, 0.13, 0.6, BRASS_D), b(0.46, 0.13, 0.46, 0.54, 0.84, 0.54, BRASS), b(0.44, 0.44, 0.44, 0.56, 0.48, 0.56, BRASS_D),
  b(0.43, 0.84, 0.43, 0.57, 0.9, 0.57, BRASS_D), b(0.47, 0.9, 0.47, 0.53, 0.96, 0.53, BRASS),
  // The beam, a step lower on the gold's side.
  b(0.16, 0.73, 0.475, 0.32, 0.77, 0.525, BRASS), b(0.32, 0.755, 0.47, 0.68, 0.805, 0.53, BRASS), b(0.68, 0.79, 0.475, 0.84, 0.83, 0.525, BRASS),
  ...pan(0.2, 0.16), ...pan(0.8, 0.28),
  b(0.1, 0.21, 0.42, 0.2, 0.31, 0.52, GOLD), b(0.21, 0.21, 0.5, 0.31, 0.27, 0.6, GOLD), b(0.2, 0.21, 0.39, 0.29, 0.24, 0.48, GOLD_L),
  b(0.74, 0.33, 0.46, 0.84, 0.44, 0.56, IRON), b(0.77, 0.44, 0.49, 0.81, 0.47, 0.53, IRON_L), b(0.85, 0.33, 0.4, 0.92, 0.4, 0.47, IRON_L),
  // Two coins on the foot, waiting their turn.
  b(0.24, 0.09, 0.36, 0.33, 0.11, 0.44, GOLD), b(0.64, 0.09, 0.55, 0.73, 0.11, 0.63, GOLD_L),
];

// The Chain Lamp: links from the ceiling, a hood with a wide brim like
// everything else a goblin wears, and a tall glass in a brass cage.
const chainLamp = [
  b(0.4, 0.96, 0.4, 0.6, 1, 0.6, IRON_D),
  b(0.44, 0.84, 0.48, 0.47, 0.96, 0.52, IRON_L), b(0.53, 0.84, 0.48, 0.56, 0.96, 0.52, IRON_L), b(0.44, 0.84, 0.485, 0.56, 0.865, 0.515, IRON_L),
  b(0.48, 0.74, 0.44, 0.52, 0.86, 0.47, IRON), b(0.48, 0.74, 0.53, 0.52, 0.86, 0.56, IRON), b(0.485, 0.835, 0.44, 0.515, 0.86, 0.56, IRON),
  b(0.44, 0.7, 0.44, 0.56, 0.76, 0.56, BRASS_D), b(0.36, 0.6, 0.36, 0.64, 0.7, 0.64, BRASS), b(0.35, 0.615, 0.35, 0.65, 0.64, 0.65, BRASS_D), b(0.22, 0.56, 0.22, 0.78, 0.6, 0.78, BRASS),
  b(0.38, 0.24, 0.38, 0.62, 0.56, 0.62, FLAME, lit),
  ...[[0.35, 0.35], [0.61, 0.35], [0.35, 0.61], [0.61, 0.61]].map(([x, z]) => b(x, 0.24, z, x + 0.04, 0.56, z + 0.04, BRASS_D)),
  b(0.34, 0.37, 0.34, 0.66, 0.4, 0.375, BRASS), b(0.34, 0.37, 0.625, 0.66, 0.4, 0.66, BRASS), b(0.34, 0.37, 0.375, 0.375, 0.4, 0.625, BRASS), b(0.625, 0.37, 0.375, 0.66, 0.4, 0.625, BRASS),
  b(0.32, 0.18, 0.32, 0.68, 0.24, 0.68, BRASS), b(0.4, 0.12, 0.4, 0.6, 0.18, 0.6, BRASS_D), b(0.46, 0.07, 0.46, 0.54, 0.12, 0.54, BRASS),
];

/** A toothed wheel facing -z round (x, y): three slabs for the round of it, eight teeth, a hub. */
const gear = (x, y, r, z, color, hub) => {
  const slab = (w, h, d) => b(x - w * r, y - h * r, z - d, x + w * r, y + h * r, z + 0.03, color);
  const tooth = (a, c) => b(x + a * r - 0.12 * r, y + c * r - 0.12 * r, z + 0.004, x + a * r + 0.12 * r, y + c * r + 0.12 * r, z + 0.026, color);
  return [
    slab(0.86, 0.42, 0), slab(0.42, 0.86, 0.001), slab(0.68, 0.68, 0.002), slab(1.02, 0.13, -0.003), slab(0.13, 1.02, -0.003),
    ...[[-0.72, -0.72], [0.72, -0.72], [-0.72, 0.72], [0.72, 0.72]].map(([a, c]) => tooth(a, c)),
    b(x - 0.4 * r, y - 0.09 * r, z - 0.006, x + 0.4 * r, y + 0.09 * r, z, hub), b(x - 0.09 * r, y - 0.4 * r, z - 0.007, x + 0.09 * r, y + 0.4 * r, z, hub),
    b(x - 0.18 * r, y - 0.18 * r, z - 0.02, x + 0.18 * r, y + 0.18 * r, z, IRON_L),
  ];
};
// The Gear Clock: a dial over an open case with its three wheels in plain
// sight, on a brick foot. Its back is flat, for a wall.
const clock = [
  ...courses(0.08, 0.4, 0.92, 1, 0, 0.12, 1),
  b(0.12, 0.12, 0.86, 0.88, 1.24, 0.98, WOOD_D), b(0.12, 0.12, 0.46, 0.2, 1.24, 0.86, WOOD), b(0.8, 0.12, 0.46, 0.88, 1.24, 0.86, WOOD),
  b(0.2, 0.12, 0.5, 0.8, 0.17, 0.86, WOOD_L), b(0.2, 0.68, 0.5, 0.8, 0.73, 0.86, WOOD_L),
  b(0.08, 1.24, 0.42, 0.92, 1.3, 1, WOOD_L), b(0.24, 1.3, 0.5, 0.76, 1.36, 0.94, WOOD), b(0.42, 1.36, 0.6, 0.58, 1.46, 0.76, BRASS), b(0.46, 1.46, 0.64, 0.54, 1.51, 0.72, BRASS_D),
  b(0.1, 0.12, 0.44, 0.21, 0.2, 0.47, BRASS), b(0.79, 0.12, 0.44, 0.9, 0.2, 0.47, BRASS), b(0.1, 1.16, 0.44, 0.21, 1.24, 0.47, BRASS), b(0.79, 1.16, 0.44, 0.9, 1.24, 0.47, BRASS),
  // The dial: brass rim, paper face, four marks and two hands.
  b(0.2, 0.73, 0.6, 0.8, 1.24, 0.86, WOOD_D),
  b(0.25, 0.86, 0.54, 0.75, 1.1, 0.6, BRASS), b(0.38, 0.73, 0.541, 0.62, 1.23, 0.6, BRASS), b(0.3, 0.79, 0.539, 0.7, 1.17, 0.6, BRASS),
  b(0.29, 0.88, 0.53, 0.71, 1.08, 0.54, PAPER), b(0.4, 0.77, 0.531, 0.6, 1.19, 0.54, PAPER), b(0.34, 0.82, 0.529, 0.66, 1.14, 0.54, PAPER),
  b(0.485, 1.13, 0.52, 0.515, 1.18, 0.531, INK), b(0.485, 0.78, 0.52, 0.515, 0.83, 0.531, INK), b(0.3, 0.965, 0.52, 0.35, 0.995, 0.53, INK), b(0.65, 0.965, 0.52, 0.7, 0.995, 0.53, INK),
  b(0.488, 0.96, 0.515, 0.512, 1.12, 0.529, IRON_D), b(0.5, 0.968, 0.514, 0.6, 0.992, 0.529, IRON_D), b(0.475, 0.955, 0.505, 0.525, 1.005, 0.529, BRICK[0]),
  // The wheels.
  ...gear(0.4, 0.45, 0.19, 0.62, BRASS, BRASS_D), ...gear(0.66, 0.31, 0.13, 0.58, 0xb9793f, 0x7d4a22), ...gear(0.665, 0.565, 0.1, 0.66, BRASS_D, BRASS),
  b(0.38, 0.43, 0.65, 0.42, 0.47, 0.86, IRON), b(0.64, 0.29, 0.61, 0.68, 0.33, 0.86, IRON), b(0.645, 0.545, 0.69, 0.685, 0.585, 0.86, IRON),
];

// The Iron Bed: a black iron frame with brass knobs, short, because whoever
// it was made for is. A quilt of what cloth was left over.
const quilt = (z0, z1, rows, from) => Array.from({ length: rows }, (_, i) => i).flatMap((i) => [0, 1, 2].map((k) => {
  const d = (z1 - z0) / rows;
  return b(0.085 + k * 0.277, 0.4, z0 + i * d, 0.085 + (k + 1) * 0.277, 0.528 + ((i + k) % 2) * 0.012, z0 + (i + 1) * d, RAGS[(from + i * 3 + k * 2) % RAGS.length]);
}));
const knob = (x, y, z) => [b(x - 0.025, y, z - 0.025, x + 0.025, y + 0.02, z + 0.025, IRON_D), b(x - 0.045, y + 0.02, z - 0.045, x + 0.045, y + 0.11, z + 0.045, BRASS)];
const ironFoot = [
  b(0.03, 0, 0.7, 0.1, 0.68, 0.77, IRON), b(0.9, 0, 0.7, 0.97, 0.68, 0.77, IRON), ...knob(0.065, 0.68, 0.735), ...knob(0.935, 0.68, 0.735),
  b(0.1, 0.6, 0.715, 0.9, 0.65, 0.755, IRON), ...[0.24, 0.405, 0.57, 0.735].map((x) => b(x, 0.24, 0.72, x + 0.03, 0.6, 0.75, IRON_L)),
  b(0.485, 0.6, 0.705, 0.525, 0.66, 0.765, BRASS),
  b(0.04, 0.24, 0, 0.96, 0.3, 0.77, IRON), b(0.08, 0.3, 0, 0.92, 0.46, 0.7, 0xe6d6b0), ...quilt(0, 0.69, 2, 0),
];
const ironHead = [
  b(0.03, 0, 0.04, 0.1, 0.94, 0.11, IRON), b(0.9, 0, 0.04, 0.97, 0.94, 0.11, IRON), ...knob(0.065, 0.94, 0.075), ...knob(0.935, 0.94, 0.075),
  b(0.1, 0.84, 0.055, 0.9, 0.89, 0.095, IRON), b(0.26, 0.89, 0.055, 0.74, 0.96, 0.095, IRON), b(0.42, 0.96, 0.055, 0.58, 1.01, 0.095, IRON),
  ...[0.21, 0.34, 0.63, 0.76].map((x) => b(x, 0.24, 0.06, x + 0.03, 0.84, 0.09, IRON_L)),
  // A brass coin in the middle of the headboard.
  b(0.41, 0.62, 0.05, 0.59, 0.74, 0.1, BRASS), b(0.44, 0.59, 0.049, 0.56, 0.77, 0.101, BRASS), b(0.47, 0.65, 0.04, 0.53, 0.71, 0.11, BRASS_D),
  b(0.04, 0.24, 0.05, 0.96, 0.3, 1, IRON), b(0.08, 0.3, 0.11, 0.92, 0.46, 1, 0xe6d6b0), ...quilt(0.52, 1, 2, 4),
  b(0.085, 0.46, 0.45, 0.915, 0.55, 0.52, PAPER), b(0.2, 0.46, 0.15, 0.8, 0.6, 0.42, 0xf4ead0), b(0.22, 0.6, 0.18, 0.78, 0.62, 0.39, 0xf4ead0),
];

// The Ledger Shelf: taller than you and twice a goblin. Five boards of
// account books, standing and lying, with a jar of coins, rolled plans and a
// candle between them, and a ladder rail in brass.
const books = (x0, y, list) => {
  let x = x0;
  return list.map(([w, h, c, back = 0]) => {
    const box = b(x, y, 0.52 + back, x + w - 0.006, y + h, 0.88, c);
    x += w;
    return box;
  });
};
const [RED, GREEN, TAN, PLUM, BROWN] = [0xa8503a, 0x3f5a52, 0xb07a3a, 0x4b3a5a, 0x5b4331];
const shelf = [
  ...courses(0.02, 0.44, 0.98, 1, 0, 0.12, 1), b(0.06, 0.12, 0.9, 0.94, 1.795, 0.972, WOOD_D),
  b(0.02, 0.12, 0.48, 0.09, 1.8, 0.98, WOOD), b(0.91, 0.12, 0.48, 0.98, 1.8, 0.98, WOOD),
  ...[0.45, 0.78, 1.11, 1.44].map((y) => b(0.09, y, 0.49, 0.91, y + 0.04, 0.9, WOOD_L)),
  b(0, 1.8, 0.44, 1, 1.87, 1, WOOD_L), b(0.02, 1.74, 0.455, 0.98, 1.77, 0.48, BRASS),
  ...books(0.1, 0.12, [[0.13, 0.26, BROWN], [0.11, 0.23, GREEN], [0.13, 0.28, RED], [0.1, 0.24, BROWN, 0.02]]),
  b(0.61, 0.12, 0.54, 0.88, 0.2, 0.88, PLUM), b(0.63, 0.2, 0.52, 0.89, 0.28, 0.86, TAN), b(0.65, 0.28, 0.56, 0.86, 0.35, 0.86, GREEN),
  b(0.13, 0.49, 0.56, 0.32, 0.65, 0.76, BRASS), b(0.15, 0.65, 0.58, 0.3, 0.69, 0.74, GOLD),
  ...books(0.38, 0.49, [[0.12, 0.25, TAN], [0.13, 0.27, PLUM], [0.1, 0.22, RED], [0.13, 0.26, BROWN]]),
  ...books(0.1, 0.82, [[0.12, 0.24, RED], [0.13, 0.26, GREEN], [0.12, 0.22, TAN, 0.02], [0.11, 0.25, BROWN]]),
  ...[[0.62, 0.82, 0.54], [0.74, 0.82, 0.57], [0.68, 0.9, 0.56]].map(([x, y, z]) => b(x, y, z, x + 0.1, y + 0.08, 0.88, PAPER)),
  ...books(0.32, 1.15, [[0.1, 0.23, GREEN], [0.13, 0.27, BROWN], [0.12, 0.24, TAN], [0.11, 0.26, RED], [0.12, 0.22, PLUM, 0.02]]),
  b(0.13, 1.15, 0.56, 0.27, 1.17, 0.7, BRASS_D), ...candle(0.2, 1.17, 0.63, 0.1),
  ...books(0.1, 1.48, [[0.13, 0.24, PLUM], [0.12, 0.26, TAN], [0.13, 0.23, BROWN], [0.1, 0.25, RED]]), b(0.62, 1.48, 0.52, 0.88, 1.55, 0.88, GREEN), b(0.64, 1.55, 0.55, 0.86, 1.62, 0.86, RED),
  // Brass numbers on the backs of the books you use most.
  ...[[0.14, 0.2, 0.52], [0.37, 0.2, 0.52], [0.53, 0.57, 0.52], [0.26, 0.9, 0.52], [0.46, 1.23, 0.52], [0.13, 1.56, 0.52], [0.7, 0.225, 0.52], [0.7, 1.5, 0.52]].map(([x, y, z]) => b(x, y, z - 0.012, x + 0.05, y + 0.04, z, BRASS)),
];

// The Strongbox: an iron box on brick feet, brass at every corner, straps
// over the lid, a lock as big as a hand and a slot for coins.
const corners = (y, h) => [[0.05, 0.11], [0.85, 0.11], [0.05, 0.79], [0.85, 0.79]].map(([x, z]) => b(x, y, z, x + 0.1, y + h, z + 0.1, BRASS));
const strongbox = [
  ...[[0.1, 0.16], [0.7, 0.16], [0.1, 0.68], [0.7, 0.68]].map(([x, z], i) => b(x, 0, z, x + 0.2, 0.1, z + 0.16, BRICK[i % 3])),
  b(0.07, 0.1, 0.13, 0.93, 0.56, 0.87, IRON), b(0.05, 0.56, 0.11, 0.95, 0.6, 0.89, IRON_D), b(0.06, 0.6, 0.12, 0.94, 0.78, 0.88, IRON_L),
  ...corners(0.09, 0.1), ...corners(0.7, 0.1),
  ...[0.24, 0.66].flatMap((x) => [b(x, 0.78, 0.1, x + 0.1, 0.805, 0.9, IRON_D), b(x, 0.12, 0.1, x + 0.1, 0.78, 0.13, IRON_D), b(x, 0.12, 0.87, x + 0.1, 0.78, 0.9, IRON_D)]),
  // Rivets, the lock, its keyhole and the slot.
  ...[[0.27, 0.2], [0.27, 0.44], [0.69, 0.2], [0.69, 0.44]].map(([x, y]) => b(x, y, 0.085, x + 0.04, y + 0.04, 0.1, BRASS)),
  b(0.38, 0.32, 0.07, 0.62, 0.66, 0.13, BRASS), b(0.41, 0.35, 0.06, 0.59, 0.54, 0.07, BRASS_D), b(0.475, 0.44, 0.05, 0.525, 0.5, 0.06, HOLE), b(0.488, 0.38, 0.05, 0.512, 0.44, 0.06, HOLE),
  b(0.4, 0.78, 0.46, 0.6, 0.795, 0.54, BRASS), b(0.43, 0.795, 0.485, 0.57, 0.8, 0.515, HOLE),
];

// The Brass Door: riveted plates in a heavy frame, a round window you can look
// both ways through, and a wheel to open it by. Both faces are alike.
const Z0 = 0.40625, Z1 = 0.59375;
const frame = [b(0, 0, Z0, 0.13, 1, Z1, BRASS_D), b(0.87, 0, Z0, 1, 1, Z1, BRASS_D)];
const rivets = (list) => list.map(([x, y]) => b(x, y, Z0 - 0.018, x + 0.05, y + 0.05, Z1 + 0.018, GOLD_L));
const door = [
  ...frame, b(0.13, 0, Z0, 0.87, 0.12, Z1, BRASS_D), b(0.13, 0.12, Z0 + 0.04, 0.87, 0.52, Z1 - 0.04, BRASS), b(0.13, 0.52, Z0, 0.87, 0.6, Z1, BRASS_D), b(0.13, 0.6, Z0 + 0.04, 0.87, 1, Z1 - 0.04, BRASS),
  ...rivets([[0.04, 0.06], [0.04, 0.34], [0.04, 0.62], [0.04, 0.88], [0.91, 0.06], [0.91, 0.34], [0.91, 0.62], [0.91, 0.88], [0.3, 0.035], [0.65, 0.035], [0.3, 0.535], [0.65, 0.535]]),
  b(0.003, 0.17, Z0 - 0.022, 0.32, 0.25, Z1 + 0.022, IRON),
  // The wheel.
  b(0.7, 0.8, Z0 - 0.05, 0.76, 0.86, Z1 + 0.05, IRON_D), b(0.63, 0.92, Z0 - 0.07, 0.83, 0.96, Z0 - 0.03, IRON), b(0.63, 0.7, Z0 - 0.07, 0.83, 0.74, Z0 - 0.03, IRON), b(0.61, 0.73, Z0 - 0.07, 0.65, 0.93, Z0 - 0.031, IRON), b(0.81, 0.73, Z0 - 0.07, 0.85, 0.93, Z0 - 0.031, IRON),
  b(0.63, 0.92, Z1 + 0.03, 0.83, 0.96, Z1 + 0.07, IRON), b(0.63, 0.7, Z1 + 0.03, 0.83, 0.74, Z1 + 0.07, IRON), b(0.61, 0.73, Z1 + 0.031, 0.65, 0.93, Z1 + 0.07, IRON), b(0.81, 0.73, Z1 + 0.031, 0.85, 0.93, Z1 + 0.07, IRON),
  b(0.65, 0.815, Z0 - 0.06, 0.81, 0.845, Z0 - 0.04, IRON_L), b(0.65, 0.815, Z1 + 0.04, 0.81, 0.845, Z1 + 0.06, IRON_L),
];
const doorTop = [
  ...frame, b(0.13, 0.88, Z0, 0.87, 1, Z1, BRASS_D),
  b(0.13, 0, Z0 + 0.04, 0.87, 0.17, Z1 - 0.04, BRASS), b(0.13, 0.77, Z0 + 0.04, 0.87, 0.88, Z1 - 0.04, BRASS),
  // The round window in five bands: plate, rim and glass in each.
  ...[[0.17, 0.25, 0.14], [0.25, 0.33, 0.23], [0.33, 0.61, 0.28], [0.61, 0.69, 0.23], [0.69, 0.77, 0.14]].flatMap(([y0, y1, w]) => [
    b(0.13, y0, Z0 + 0.04, 0.5 - w, y1, Z1 - 0.04, BRASS), b(0.5 + w, y0, Z0 + 0.04, 0.87, y1, Z1 - 0.04, BRASS),
    b(0.5 - w, y0, Z0 + 0.08, 0.5 + w, y1, Z1 - 0.08, 0xffe2a0, { pane: true }),
  ]),
  // The rim, standing proud of the plate and a hair into the round of it.
  b(0.36, 0.11, Z0 - 0.01, 0.64, 0.175, Z1 + 0.01, BRASS_D), b(0.36, 0.765, Z0 - 0.01, 0.64, 0.83, Z1 + 0.01, BRASS_D),
  b(0.16, 0.33, Z0 - 0.01, 0.225, 0.61, Z1 + 0.01, BRASS_D), b(0.775, 0.33, Z0 - 0.01, 0.84, 0.61, Z1 + 0.01, BRASS_D),
  ...[0.17, 0.69].flatMap((y) => [b(0.27, y - 0.005, Z0 - 0.01, 0.365, y + 0.085, Z1 + 0.01, BRASS_D), b(0.635, y - 0.005, Z0 - 0.01, 0.73, y + 0.085, Z1 + 0.01, BRASS_D)]),
  ...[0.25, 0.61].flatMap((y) => [b(0.19, y - 0.005, Z0 - 0.01, 0.275, y + 0.085, Z1 + 0.01, BRASS_D), b(0.725, y - 0.005, Z0 - 0.01, 0.81, y + 0.085, Z1 + 0.01, BRASS_D)]),
  ...rivets([[0.04, 0.12], [0.04, 0.4], [0.04, 0.66], [0.04, 0.92], [0.91, 0.12], [0.91, 0.4], [0.91, 0.66], [0.91, 0.92], [0.3, 0.92], [0.65, 0.92]]),
  b(0.003, 0.02, Z0 - 0.022, 0.32, 0.09, Z1 + 0.022, IRON),
];

export const GOBLIN_SHAPES = {
  counting_desk: desk, coin_scales: scales, chain_lamp: chainLamp, gear_clock: clock, iron_bed: ironFoot, iron_bed_head: ironHead,
  ledger_shelf: shelf, strongbox, brass_door: door, brass_door_top: doorTop,
};
