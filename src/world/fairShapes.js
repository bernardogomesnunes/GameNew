/**
 * AGE-6: the fair's prizes, built of small boxes in the cell. Facing 0 looks
 * toward +z, the side you stand on when you put it down.
 */
const b = (minX, minY, minZ, maxX, maxY, maxZ, color, more) => ({ minX, minY, minZ, maxX, maxY, maxZ, color, ...more });
const RED = 0xc8443a, CREAM = 0xf3e6c8, BLUE = 0x3f78b8, YELLOW = 0xeab83c, GREEN = 0x4f9a58, WOOD = 0x8a5c38, DARK = 0x3a2c2c, BRASS = 0xd6a544, BRASS_D = 0xa87a2c;
const FLAGS = [RED, YELLOW, BLUE, GREEN];

/** A string of flags along x, sagging in the middle, so one runs into the next. */
const bunting = [];
for (let i = 0; i < 8; i++) {
  const x = i / 8, y = 0.92 - 0.12 * Math.sin(Math.PI * (x + 1 / 16));
  bunting.push(b(x, y, 0.485, x + 1 / 8, y + 0.03, 0.515, 0xd8c8a0));
}
FLAGS.forEach((c, i) => {
  const x = 0.03 + i * 0.25, y = 0.92 - 0.12 * Math.sin(Math.PI * (x + 0.095));
  [[0, 0.19, 0.1], [0.03, 0.16, 0.08], [0.06, 0.13, 0.07], [0.08, 0.11, 0.05]].reduce((top, [a, z, h]) => { bunting.push(b(x + a, top - h, 0.49, x + z, top, 0.51, c)); return top - h; }, y + 0.01);
});

/** A balloon on a string tied to a peg: round out of four layers, with a light spot. */
const balloon = (c, light) => [
  b(0.44, 0, 0.44, 0.56, 0.05, 0.56, WOOD), b(0.492, 0.05, 0.492, 0.508, 0.62, 0.508, 0xefe6d0),
  b(0.47, 0.6, 0.47, 0.53, 0.65, 0.53, c), b(0.4, 0.65, 0.4, 0.6, 0.72, 0.6, c), b(0.33, 0.72, 0.33, 0.67, 0.8, 0.67, c), b(0.29, 0.8, 0.29, 0.71, 1.06, 0.71, c),
  b(0.33, 1.06, 0.33, 0.67, 1.14, 0.67, c), b(0.4, 1.14, 0.4, 0.6, 1.19, 0.6, c), b(0.36, 0.96, 0.705, 0.44, 1.05, 0.72, light),
];

/** Paper sails on a stick, one colour to each. */
const windmill = [
  b(0.47, 0, 0.47, 0.53, 0.72, 0.53, CREAM), b(0.45, 0.62, 0.52, 0.55, 0.72, 0.62, BRASS),
  ...[[RED, 1, 1], [YELLOW, 1, -1], [BLUE, -1, -1], [GREEN, -1, 1]].flatMap(([c, x, y]) => {
    // Each sail is a corner of three steps, turned one on from the last.
    const steps = x * y > 0 ? [[0.02, 0.34, 0.02, 0.1], [0.02, 0.26, 0.1, 0.18], [0.02, 0.16, 0.18, 0.28]] : [[0.02, 0.1, 0.02, 0.34], [0.1, 0.18, 0.02, 0.26], [0.18, 0.28, 0.02, 0.16]];
    return steps.map(([x0, x1, y0, y1]) => b(0.5 + (x > 0 ? x0 : -x1), 0.67 + (y > 0 ? y0 : -y1), 0.55, 0.5 + (x > 0 ? x1 : -x0), 0.67 + (y > 0 ? y1 : -y0), 0.58, c));
  }),
];

/** A round bowl of water with a gold fish in it, on a wooden foot. */
const bowl = [
  b(0.34, 0, 0.34, 0.66, 0.06, 0.66, WOOD), b(0.3, 0.06, 0.3, 0.7, 0.12, 0.7, 0x9fd0dc), b(0.24, 0.12, 0.24, 0.76, 0.42, 0.76, 0x86c4da, { pane: true }),
  // An open rim, so the fish shows from above.
  b(0.27, 0.42, 0.27, 0.73, 0.47, 0.32, 0xc4e6ee), b(0.27, 0.42, 0.68, 0.73, 0.47, 0.73, 0xc4e6ee), b(0.27, 0.42, 0.32, 0.32, 0.47, 0.68, 0xc4e6ee), b(0.68, 0.42, 0.32, 0.73, 0.47, 0.68, 0xc4e6ee), b(0.33, 0.12, 0.33, 0.67, 0.16, 0.67, 0xe2cf9a), b(0.36, 0.16, 0.38, 0.4, 0.3, 0.42, GREEN),
  b(0.42, 0.25, 0.44, 0.6, 0.35, 0.54, 0xf08a2c), b(0.6, 0.27, 0.45, 0.64, 0.33, 0.53, 0xf6a84a), b(0.34, 0.24, 0.47, 0.42, 0.36, 0.51, 0xf6b95a), b(0.56, 0.31, 0.535, 0.59, 0.335, 0.55, DARK),
];

/** A sitting bear: round ears, a pale muzzle and paws, a red bow. */
const FUR = 0xa8713f, PALE = 0xe2c08e;
const bear = [
  b(0.3, 0, 0.32, 0.7, 0.36, 0.66, FUR), b(0.38, 0.05, 0.655, 0.62, 0.3, 0.68, PALE),
  b(0.2, 0, 0.5, 0.36, 0.15, 0.86, FUR), b(0.64, 0, 0.5, 0.8, 0.15, 0.86, FUR), b(0.22, 0.03, 0.855, 0.34, 0.13, 0.875, PALE), b(0.66, 0.03, 0.855, 0.78, 0.13, 0.875, PALE),
  b(0.2, 0.16, 0.42, 0.3, 0.34, 0.66, FUR), b(0.7, 0.16, 0.42, 0.8, 0.34, 0.66, FUR),
  b(0.29, 0.36, 0.3, 0.71, 0.72, 0.66, FUR), b(0.25, 0.64, 0.42, 0.37, 0.78, 0.52, FUR), b(0.63, 0.64, 0.42, 0.75, 0.78, 0.52, FUR), b(0.28, 0.67, 0.515, 0.34, 0.75, 0.53, PALE), b(0.66, 0.67, 0.515, 0.72, 0.75, 0.53, PALE),
  b(0.41, 0.4, 0.655, 0.59, 0.54, 0.73, PALE), b(0.46, 0.5, 0.725, 0.54, 0.55, 0.75, DARK), b(0.37, 0.56, 0.655, 0.42, 0.62, 0.675, DARK), b(0.58, 0.56, 0.655, 0.63, 0.62, 0.675, DARK),
  b(0.36, 0.33, 0.66, 0.47, 0.41, 0.7, RED), b(0.53, 0.33, 0.66, 0.64, 0.41, 0.7, RED), b(0.46, 0.34, 0.66, 0.54, 0.4, 0.72, 0x9a2e28),
];

/** A white horse in the middle of a leap on a gold pole, side on. */
const HORSE = 0xf6efe2, SHADE = 0xd9cfc0;
const horse = [
  b(0.2, 0, 0.3, 0.8, 0.06, 0.7, RED), b(0.26, 0.06, 0.36, 0.74, 0.1, 0.64, BRASS), b(0.475, 0.1, 0.475, 0.525, 1.5, 0.525, BRASS), b(0.44, 1.5, 0.44, 0.56, 1.58, 0.56, BRASS),
  b(0.24, 0.62, 0.36, 0.78, 0.9, 0.64, HORSE), b(0.72, 0.8, 0.4, 0.92, 1.12, 0.6, HORSE), b(0.8, 1.02, 0.41, 1.1, 1.2, 0.59, HORSE), b(1.06, 1.04, 0.42, 1.12, 1.12, 0.58, SHADE), b(0.82, 1.2, 0.42, 0.88, 1.28, 0.47, HORSE), b(0.82, 1.2, 0.53, 0.88, 1.28, 0.58, HORSE),
  b(0.68, 0.86, 0.47, 0.76, 1.22, 0.53, YELLOW), b(0.74, 1.14, 0.47, 0.84, 1.24, 0.53, YELLOW), b(0.1, 0.62, 0.47, 0.24, 0.84, 0.53, YELLOW), b(0.06, 0.5, 0.47, 0.14, 0.7, 0.53, YELLOW),
  b(0.7, 0.44, 0.38, 0.86, 0.64, 0.46, HORSE), b(0.84, 0.4, 0.38, 0.96, 0.5, 0.46, SHADE), b(0.64, 0.36, 0.54, 0.74, 0.64, 0.62, HORSE), b(0.26, 0.36, 0.38, 0.36, 0.64, 0.46, HORSE), b(0.12, 0.42, 0.54, 0.32, 0.64, 0.62, HORSE), b(0.06, 0.36, 0.54, 0.16, 0.46, 0.62, SHADE),
  b(0.38, 0.9, 0.35, 0.64, 0.95, 0.65, RED), b(0.4, 0.68, 0.345, 0.62, 0.9, 0.36, RED), b(0.4, 0.68, 0.64, 0.62, 0.9, 0.655, RED), b(0.34, 0.95, 0.4, 0.4, 1.0, 0.6, BRASS), b(0.6, 0.95, 0.4, 0.66, 1.0, 0.6, BRASS), b(0.95, 1.1, 0.4, 0.98, 1.14, 0.6, DARK),
];

/** Paper lamps in three colours on one string along x. */
const lamps = [];
for (let i = 0; i < 6; i++) { const x = i / 6, y = 0.94 - 0.1 * Math.sin(Math.PI * (x + 1 / 12)); lamps.push(b(x, y, 0.49, x + 1 / 6, y + 0.025, 0.51, DARK)); }
[[0.17, 0xff8a66, 0.6], [0.5, 0xffd76a, 0.52], [0.83, 0x86d8e8, 0.6]].forEach(([x, c, y]) => lamps.push(
  b(x - 0.012, y + 0.24, 0.488, x + 0.012, 0.9, 0.512, DARK), b(x - 0.06, y + 0.2, 0.44, x + 0.06, y + 0.24, 0.56, DARK), b(x - 0.1, y, 0.4, x + 0.1, y + 0.2, 0.6, c, { glow: true }), b(x - 0.06, y - 0.035, 0.44, x + 0.06, y, 0.56, DARK)));

/** The cup, with two handles, on a dark foot with a gold plate. */
const cup = [
  b(0.3, 0, 0.32, 0.7, 0.16, 0.68, 0x4a3030), b(0.4, 0.05, 0.675, 0.6, 0.12, 0.69, BRASS), b(0.38, 0.16, 0.38, 0.62, 0.21, 0.62, BRASS_D), b(0.46, 0.21, 0.46, 0.54, 0.36, 0.54, BRASS), b(0.42, 0.27, 0.42, 0.58, 0.3, 0.58, BRASS_D),
  b(0.36, 0.36, 0.36, 0.64, 0.44, 0.64, BRASS), b(0.3, 0.44, 0.3, 0.7, 0.72, 0.7, 0xeabf55), b(0.27, 0.72, 0.27, 0.73, 0.78, 0.73, BRASS), b(0.33, 0.775, 0.33, 0.67, 0.785, 0.67, DARK),
  b(0.18, 0.62, 0.47, 0.3, 0.67, 0.53, BRASS), b(0.18, 0.47, 0.47, 0.23, 0.62, 0.53, BRASS), b(0.18, 0.44, 0.47, 0.3, 0.49, 0.53, BRASS), b(0.7, 0.62, 0.47, 0.82, 0.67, 0.53, BRASS), b(0.77, 0.47, 0.47, 0.82, 0.62, 0.53, BRASS), b(0.7, 0.44, 0.47, 0.82, 0.49, 0.53, BRASS),
  b(0.47, 0.5, 0.695, 0.53, 0.66, 0.715, RED), b(0.42, 0.55, 0.695, 0.58, 0.61, 0.715, RED),
];

export const FAIR_SHAPES = {
  bunting, balloon_red: balloon(0xd8483e, 0xffc4b8), balloon_blue: balloon(0x3f86cc, 0xc4e4ff), balloon_yellow: balloon(0xf0bd3a, 0xfff2c4),
  windmill_toy: windmill, goldfish_bowl: bowl, plush_bear: bear, carousel_horse: horse, fair_lamps: lamps, fair_cup: cup,
};
