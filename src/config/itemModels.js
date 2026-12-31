import { GIANTS } from './fish.js';
import { WANTED, headOf } from './board.js';
import { ITEMS } from './items.js';
import { CROPS } from './crops.js';
import { ALL_POTIONS } from './potions.js';
import { FRUIT_PLANTS, OLD_PLANTS, potBoxes } from './fruitPlants.js';
import { ARMOUR_PIECES, BACKPACKS, SHIELDS } from './armour.js';
import { UPGRADES, UPGRADABLE_SWORDS, upgradedId } from './upgrades.js';
import { TOOL_TIERS } from './tiers.js';
import { leverBoxes, boxesFor, turn } from '../world/propShapes.js';

/**
 * Little voxel models for the things you carry that aren't blocks — the
 * food, and the seeds you plant it from. Requested directly: "improve the
 * icons to the 3D version of each fruit and veggie, now they are cards,
 * weird, not matching the rest." Every block in the bag is a small
 * isometric cube; a flat line drawing on a coloured tile next to them read
 * as a different game.
 *
 * Each model is boxes in a unit cell, each with its own colour, drawn by
 * cubes.js the same way a chair or a lantern is. Rounded things are stacks
 * of layers, widest in the middle, all on one centre — which is also what
 * keeps the painter's order right without a depth buffer.
 */

const box = (x0, y0, z0, x1, y1, z1, color) => ({ minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1, color });

/** Layers stacked on the cell's centre: [halfWidthX, halfWidthZ, y0, y1, colour]. */
const stack = (layers, cx = 0.5, cz = 0.5) =>
  layers.map(([hx, hz, y0, y1, color]) => box(cx - hx, y0, cz - hz, cx + hx, y1, cz + hz, color));

const STEM = 0x7a5a3a, LEAF = 0x6ea653;

/** A seed packet: paper, a folded top, and a picture of what's inside. */
function packet(patches) {
  const PAPER = 0xeadcb4, FOLD = 0xc9b88f;
  return [
    box(0.2, 0, 0.36, 0.8, 0.72, 0.62, PAPER),
    box(0.2, 0.72, 0.38, 0.8, 0.86, 0.6, FOLD),
    // The picture, on the face towards you (+z).
    ...patches.map(([x0, y0, x1, y1, color]) => box(x0, y0, 0.62, x1, y1, 0.66, color)),
  ];
}

/** FISH-1: a fish on its side: back, flank, belly, a forked tail and an eye. */
const fishModel = ([back, side, belly]) => [
  box(0.24, 0.12, 0.42, 0.84, 0.3, 0.58, belly), box(0.2, 0.3, 0.38, 0.94, 0.48, 0.62, side), box(0.26, 0.48, 0.42, 0.8, 0.62, 0.58, back),
  box(0.4, 0.62, 0.47, 0.62, 0.72, 0.53, back), box(0.1, 0.32, 0.45, 0.2, 0.46, 0.55, back), box(0.02, 0.44, 0.46, 0.12, 0.62, 0.54, back), box(0.02, 0.16, 0.46, 0.12, 0.34, 0.54, back),
  box(0.8, 0.42, 0.36, 0.86, 0.48, 0.64, 0x1d1a16),
];

export const ITEM_MODELS = {
  // A wooden handheld terminal with a copper aerial and green glass screen.
  storage_remote: [
    box(0.24, 0.05, 0.34, 0.76, 0.74, 0.66, 0x896443),
    box(0.27, 0.1, 0.66, 0.73, 0.7, 0.7, 0xb87c50),
    box(0.31, 0.35, 0.7, 0.69, 0.64, 0.73, 0x91b9a1),
    box(0.35, 0.51, 0.73, 0.61, 0.55, 0.74, 0xd3ead0),
    box(0.35, 0.42, 0.73, 0.54, 0.46, 0.74, 0xd3ead0),
    box(0.34, 0.18, 0.7, 0.44, 0.26, 0.75, 0x554b42),
    box(0.56, 0.18, 0.7, 0.66, 0.26, 0.75, 0x91b9a1),
    box(0.59, 0.74, 0.43, 0.65, 0.96, 0.49, 0xb87c50),
  ],
  compost: [
    ...stack([[0.34, 0.3, 0, 0.12, 0x65442f], [0.28, 0.25, 0.12, 0.25, 0x795338], [0.18, 0.18, 0.25, 0.35, 0x8b6242]]),
    box(0.28, 0.22, 0.32, 0.44, 0.27, 0.42, 0x9b9560),
    box(0.54, 0.31, 0.43, 0.7, 0.36, 0.51, 0x75834d),
    box(0.43, 0.31, 0.5, 0.48, 0.38, 0.68, 0xb29a69),
  ],
  // FOOD-1: a slumped brown heap with green-grey mould on it.
  rotten_food: [
    ...stack([[0.34, 0.3, 0, 0.14, 0x4f4129], [0.28, 0.25, 0.14, 0.3, 0x6b5a3a], [0.18, 0.18, 0.3, 0.4, 0x5a4a30]]),
    box(0.3, 0.24, 0.3, 0.46, 0.3, 0.44, 0x7d8b5a),
    box(0.52, 0.3, 0.46, 0.68, 0.34, 0.56, 0x8a9b7a),
  ],
  // An apple.
  apple: [
    ...stack([
      [0.16, 0.16, 0, 0.08, 0xc24a44], [0.25, 0.25, 0.08, 0.24, 0xd4584f], [0.3, 0.3, 0.24, 0.6, 0xdc5f55],
      [0.26, 0.26, 0.6, 0.76, 0xe0746a], [0.16, 0.16, 0.76, 0.84, 0xe4857b],
    ]),
    box(0.47, 0.84, 0.47, 0.53, 1, 0.53, STEM),
    box(0.53, 0.92, 0.46, 0.72, 0.97, 0.54, LEAF),
  ],
  // FRUIT-1: a bunch of grapes, a raspberry, a passion fruit; an acorn.
  grape: [
    box(0.47, 0.8, 0.47, 0.53, 1, 0.53, STEM),
    box(0.53, 0.88, 0.44, 0.74, 0.95, 0.56, LEAF),
    ...stack([[0.2, 0.2, 0.52, 0.8, 0x7b4a9c], [0.14, 0.14, 0.3, 0.52, 0x6c3d8c], [0.07, 0.07, 0.12, 0.3, 0x5e3280]]),
    box(0.2, 0.46, 0.2, 0.34, 0.62, 0.34, 0x8a58ab), box(0.66, 0.44, 0.62, 0.8, 0.6, 0.76, 0x8a58ab),
    box(0.62, 0.5, 0.24, 0.76, 0.66, 0.38, 0x7b4a9c), box(0.24, 0.5, 0.64, 0.38, 0.66, 0.78, 0x7b4a9c),
  ],
  raspberry: [
    ...stack([[0.1, 0.1, 0, 0.1, 0xa8244a], [0.2, 0.2, 0.1, 0.34, 0xc2305a], [0.25, 0.25, 0.34, 0.62, 0xd0406a], [0.17, 0.17, 0.62, 0.78, 0xdc527a]]),
    box(0.22, 0.4, 0.4, 0.28, 0.46, 0.46, 0xe98aa4), box(0.7, 0.3, 0.52, 0.76, 0.36, 0.58, 0xe98aa4),
    box(0.44, 0.78, 0.44, 0.56, 0.84, 0.56, 0x4e8a3a), box(0.3, 0.84, 0.46, 0.7, 0.88, 0.54, 0x4e8a3a),
  ],
  passion_fruit: [
    ...stack([[0.18, 0.18, 0.04, 0.14, 0x6d3470], [0.28, 0.28, 0.14, 0.34, 0x7e3f80], [0.3, 0.3, 0.34, 0.64, 0x8a4a86], [0.22, 0.22, 0.64, 0.78, 0x965a92]]),
    box(0.45, 0.78, 0.45, 0.55, 0.9, 0.55, 0x5f8f3e),
    // Cut face: yellow pulp with dark seeds.
    box(0.36, 0.5, 0.58, 0.64, 0.62, 0.62, 0xf0c64a), box(0.44, 0.54, 0.62, 0.5, 0.58, 0.64, 0x3d2a1c), box(0.52, 0.52, 0.62, 0.58, 0.56, 0.64, 0x3d2a1c),
  ],
  acorn: [
    ...stack([[0.1, 0.1, 0, 0.1, 0xa87a45], [0.17, 0.17, 0.1, 0.4, 0xb98a50]]),
    ...stack([[0.24, 0.24, 0.4, 0.58, 0x6b4a2c], [0.2, 0.2, 0.58, 0.68, 0x7d5836]]),
    box(0.46, 0.68, 0.46, 0.54, 0.8, 0.54, STEM),
  ],
  // FRUIT-5: roots lie on their side, a pale body with thin hairs.
  broccoli_root: [
    box(0.28, 0.12, 0.4, 0.72, 0.34, 0.6, 0xb9a77c), box(0.18, 0.14, 0.44, 0.3, 0.2, 0.5, 0xa08e62),
    box(0.7, 0.2, 0.36, 0.84, 0.26, 0.42, 0xa08e62), box(0.4, 0.34, 0.44, 0.6, 0.44, 0.56, 0x7fa85e),
  ],
  carrot_root: [
    box(0.12, 0.12, 0.44, 0.3, 0.2, 0.56, 0xc27a30), box(0.3, 0.1, 0.42, 0.52, 0.28, 0.58, 0xd9a05a),
    box(0.52, 0.12, 0.4, 0.72, 0.3, 0.6, 0xe0aa66), box(0.72, 0.14, 0.4, 0.84, 0.26, 0.6, 0xc9ad7a),
  ],
  lettuce_root: [
    box(0.3, 0.1, 0.38, 0.7, 0.3, 0.62, 0xd8d2a4), box(0.2, 0.12, 0.44, 0.32, 0.2, 0.5, 0xc4bd8c),
    box(0.68, 0.16, 0.36, 0.8, 0.22, 0.44, 0xc4bd8c), box(0.42, 0.3, 0.44, 0.58, 0.4, 0.56, 0xb6de86),
  ],
  // Carrots lie along x, tip to the back, leaves at the front.
  // A carrot stood on its tip, leaves up.
  vegetables: [
    ...stack([
      [0.05, 0.05, 0, 0.12, 0xd9702a], [0.09, 0.09, 0.12, 0.3, 0xe07c30],
      [0.13, 0.13, 0.3, 0.48, 0xe8873a], [0.16, 0.16, 0.48, 0.64, 0xee9446],
    ]),
    box(0.36, 0.64, 0.46, 0.43, 0.86, 0.53, 0x5f9a48),
    box(0.46, 0.64, 0.46, 0.54, 1, 0.54, LEAF),
    box(0.57, 0.64, 0.47, 0.64, 0.9, 0.54, 0x7fb65e),
  ],
  potato: [
    ...stack([[0.2, 0.26, 0, 0.06, 0xae8a55], [0.28, 0.36, 0.06, 0.3, 0xc9a46c], [0.24, 0.3, 0.3, 0.42, 0xd0ac74], [0.14, 0.2, 0.42, 0.47, 0xd4b27c]]),
    box(0.78, 0.14, 0.34, 0.8, 0.2, 0.4, 0x8a6a40),
    box(0.78, 0.2, 0.58, 0.8, 0.26, 0.64, 0x8a6a40),
  ],
  cabbage: stack([
    [0.24, 0.24, 0, 0.08, 0x5f8f46],
    [0.38, 0.38, 0.08, 0.26, 0x6f9f52],
    [0.33, 0.33, 0.26, 0.58, 0xa9cf86],
    [0.26, 0.26, 0.58, 0.74, 0xb6d792],
    [0.14, 0.14, 0.74, 0.82, 0xcde7b2],
  ]),
  lettuce: stack([
    [0.44, 0.44, 0, 0.18, 0x7fbf55],
    [0.36, 0.36, 0.18, 0.38, 0x96cf68],
    [0.26, 0.26, 0.38, 0.56, 0xb6de86],
    [0.14, 0.14, 0.56, 0.64, 0xd2eca8],
  ]),
  pepper: [
    ...stack([[0.18, 0.18, 0, 0.12, 0xb93a2f], [0.28, 0.28, 0.12, 0.66, 0xd84a3c], [0.24, 0.24, 0.66, 0.76, 0xe2604f]]),
    box(0.36, 0.76, 0.36, 0.64, 0.8, 0.64, 0x4e8a3a),
    box(0.45, 0.8, 0.45, 0.55, 1, 0.55, 0x4e8a3a),
  ],
  // A zucchini lies along x, stalk at the front.
  zucchini: [
    box(0.06, 0.14, 0.38, 0.12, 0.34, 0.62, 0x356a2c),
    box(0.12, 0.1, 0.34, 0.82, 0.4, 0.66, 0x3f7a35),
    box(0.2, 0.4, 0.44, 0.74, 0.41, 0.48, 0x7fae5e),
    box(0.3, 0.4, 0.54, 0.7, 0.41, 0.58, 0x7fae5e),
    box(0.82, 0.18, 0.44, 0.94, 0.32, 0.56, 0x9cbf74),
  ],
  broccoli: [
    box(0.43, 0, 0.43, 0.57, 0.5, 0.57, 0xa6c98a),
    ...stack([[0.18, 0.18, 0.44, 0.54, 0x356f34], [0.3, 0.3, 0.54, 0.78, 0x3e7b3c], [0.22, 0.22, 0.78, 0.9, 0x4b8c46], [0.1, 0.1, 0.9, 0.96, 0x5a9b52]]),
  ],
  raw_meat: [
    box(0.12, 0, 0.18, 0.74, 0.2, 0.82, 0xd9716b),
    box(0.12, 0.2, 0.18, 0.74, 0.24, 0.82, 0xeab0a8),
    box(0.74, 0.06, 0.42, 0.96, 0.16, 0.58, 0xf1ead8),
  ],
  cooked_meat: [
    box(0.12, 0, 0.18, 0.74, 0.22, 0.82, 0x9c6a45),
    box(0.12, 0.22, 0.18, 0.74, 0.26, 0.82, 0xb7825c),
    box(0.74, 0.06, 0.42, 0.96, 0.16, 0.58, 0xf1ead8),
  ],
  // FISH-1: the bag's picture of the rod; render/heldModel.js has the long one for your hand.
  fishing_rod: [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => box(0.08 + i * 0.09, i * 0.115, 0.44, 0.2 + i * 0.085, i * 0.115 + 0.135, 0.54, i < 2 ? 0x5a3a24 : i % 2 ? 0x9a6c40 : 0x7d5230)),
    box(0.28, 0.1, 0.42, 0.42, 0.24, 0.58, 0x5a5f66),
    box(0.8, 0.44, 0.48, 0.83, 0.86, 0.51, 0xf4f0e2), box(0.75, 0.36, 0.43, 0.88, 0.44, 0.56, 0xf4f0e2), box(0.75, 0.28, 0.43, 0.88, 0.36, 0.56, 0xd2402c),
    box(0.8, 0.1, 0.48, 0.83, 0.28, 0.51, 0xb9bec6), box(0.72, 0.07, 0.48, 0.83, 0.1, 0.51, 0xb9bec6),
  ],
  long_rod: [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => box(0.04 + i * 0.105, i * 0.115, 0.44, 0.17 + i * 0.1, i * 0.115 + 0.135, 0.54, i < 2 ? 0x2f4a4a : i % 2 ? 0x5c4870 : 0x4a3a5a)),
    box(0.26, 0.08, 0.42, 0.4, 0.22, 0.58, 0x8fe3ee),
    box(0.83, 0.3, 0.48, 0.86, 0.88, 0.51, 0xf4f0e2), box(0.76, 0.04, 0.48, 0.86, 0.07, 0.51, 0xf0ead8), box(0.83, 0.04, 0.48, 0.86, 0.3, 0.51, 0xf0ead8), box(0.76, 0.07, 0.48, 0.79, 0.14, 0.51, 0xf0ead8),
  ],
  fish_bone: [
    box(0.2, 0.42, 0.46, 0.82, 0.5, 0.54, 0xf0ead8), box(0.78, 0.34, 0.42, 0.96, 0.58, 0.58, 0xf6f1e2), box(0.9, 0.46, 0.4, 0.93, 0.52, 0.6, 0x5a5448),
    ...[0.3, 0.44, 0.58, 0.7].map((x, i) => box(x, 0.28 - i * 0.03, 0.47, x + 0.05, 0.64 + i * 0.03, 0.53, 0xe2dac4)),
    box(0.08, 0.5, 0.46, 0.22, 0.62, 0.54, 0xe2dac4), box(0.08, 0.3, 0.46, 0.22, 0.42, 0.54, 0xe2dac4),
  ],
  fish_scale: [
    box(0.3, 0.06, 0.46, 0.7, 0.2, 0.54, 0x6aa8b8), box(0.2, 0.2, 0.45, 0.8, 0.5, 0.55, 0x9fd0d8), box(0.26, 0.5, 0.45, 0.74, 0.74, 0.55, 0xc4e8ea), box(0.36, 0.74, 0.46, 0.64, 0.86, 0.54, 0xe4f6f4),
    box(0.34, 0.3, 0.55, 0.42, 0.62, 0.57, 0xe4f6f4), box(0.58, 0.24, 0.55, 0.64, 0.5, 0.57, 0x6aa8b8),
  ],
  fish_glue: [
    ...stack([[0.24, 0.24, 0, 0.4, 0xd89c3a], [0.2, 0.2, 0.4, 0.52, 0xe8c070], [0.24, 0.24, 0.52, 0.6, 0x7a5232]]),
    box(0.46, 0.6, 0.46, 0.54, 0.98, 0.54, 0x8a6440), box(0.72, 0.18, 0.44, 0.78, 0.36, 0.56, 0xe8c070),
  ],
  bone_meal: [
    ...stack([[0.24, 0.24, 0, 0.36, 0x9a7a52], [0.2, 0.2, 0.36, 0.46, 0xc9b38a], [0.18, 0.18, 0.46, 0.56, 0xf4efe0], [0.1, 0.1, 0.56, 0.64, 0xffffff]]),
    box(0.78, 0, 0.6, 0.94, 0.05, 0.76, 0xf4efe0),
  ],
  pearl: [
    ...stack([[0.24, 0.2, 0, 0.12, 0x8f7f9a], [0.32, 0.26, 0.12, 0.2, 0xe6d8dc]]),
    box(0.38, 0.2, 0.42, 0.62, 0.44, 0.58, 0xf6f2ff), box(0.42, 0.24, 0.38, 0.58, 0.4, 0.62, 0xf6f2ff), box(0.42, 0.2, 0.42, 0.58, 0.48, 0.58, 0xffffff), box(0.4, 0.36, 0.4, 0.46, 0.43, 0.63, 0xe4d4f4),
  ],
  beast_claw: [
    box(0.3, 0.06, 0.4, 0.66, 0.26, 0.6, 0x4e4136), box(0.32, 0.26, 0.42, 0.62, 0.44, 0.58, 0xcbbd9c), box(0.36, 0.44, 0.43, 0.68, 0.62, 0.57, 0xe8dcc0), box(0.46, 0.62, 0.44, 0.76, 0.78, 0.56, 0xf2ead4), box(0.62, 0.78, 0.46, 0.84, 0.9, 0.54, 0xfbf6e6),
  ],
  climbing_claws: [
    box(0.26, 0.06, 0.34, 0.74, 0.44, 0.66, 0x8a5a36), box(0.22, 0.12, 0.3, 0.78, 0.2, 0.7, 0x5c3a22), box(0.28, 0.44, 0.36, 0.72, 0.56, 0.64, 0xb9bec6),
    ...[0.28, 0.44, 0.6].flatMap((x) => [box(x, 0.56, 0.46, x + 0.12, 0.76, 0.6, 0xe8dcc0), box(x, 0.76, 0.54, x + 0.12, 0.92, 0.7, 0xfbf6e6)]),
    box(0.46, 0.24, 0.66, 0.54, 0.34, 0.69, 0xe0b83a),
  ],
  deepwater_orb: [
    ...stack([[0.24, 0.24, 0, 0.08, 0xc08a3a], [0.16, 0.16, 0.08, 0.18, 0xe0b850]]),
    ...[[0.14, 0.18, 0x2f8aa0], [0.24, 0.24, 0x3aa2b6], [0.3, 0.32, 0x4cc0d2], [0.33, 0.52, 0x5fd0e0], [0.3, 0.72, 0x7adce8], [0.24, 0.8, 0x9aeaf2], [0.14, 0.88, 0xc4f6fa]].map(([w, y, c], i, all) => box(0.5 - w, y, 0.5 - w, 0.5 + w, all[i + 1]?.[1] ?? 0.94, 0.5 + w, c)),
    box(0.26, 0.6, 0.83, 0.4, 0.72, 0.845, 0xf4ffff), box(0.56, 0.42, 0.83, 0.66, 0.52, 0.85, 0xf6f2ff), box(0.83, 0.5, 0.42, 0.85, 0.62, 0.54, 0xf6f2ff), box(0.4, 0.935, 0.42, 0.5, 0.95, 0.52, 0xffffff),
  ],
  bone_hook: [
    box(0.56, 0.24, 0.45, 0.66, 0.86, 0.55, 0xf0ead8), box(0.34, 0.12, 0.45, 0.66, 0.24, 0.55, 0xf6f1e2), box(0.3, 0.2, 0.45, 0.4, 0.44, 0.55, 0xf0ead8), box(0.4, 0.34, 0.46, 0.48, 0.42, 0.54, 0xe2dac4),
    box(0.5, 0.82, 0.43, 0.72, 0.96, 0.57, 0xc9b38a), box(0.59, 0.96, 0.48, 0.63, 1, 0.52, 0xf4f0e2),
  ],
  raw_fish: fishModel([0x4a6a72, 0x9fb8b4, 0xe6ecdf]),
  cooked_fish: fishModel([0x6b3f22, 0xc98a4e, 0xe8c48a]),
  egg: stack([
    [0.13, 0.13, 0, 0.08, 0xe4d6bb],
    [0.21, 0.21, 0.08, 0.24, 0xece0c6],
    [0.25, 0.25, 0.24, 0.56, 0xf2e6cf],
    [0.21, 0.21, 0.56, 0.78, 0xf5ebd7],
    [0.15, 0.15, 0.78, 0.92, 0xf8f0e0],
    [0.07, 0.07, 0.92, 1, 0xfaf3e6],
  ]),
  milk: [
    ...stack([[0.24, 0.24, 0, 0.2, 0xf4f1ea], [0.24, 0.24, 0.2, 0.42, 0x7fa6d6], [0.24, 0.24, 0.42, 0.62, 0xf4f1ea]]),
    ...stack([[0.13, 0.13, 0.62, 0.8, 0xf4f1ea], [0.15, 0.15, 0.8, 0.88, 0x5b86c2]]),
  ],
};

// A packet per crop, with the crop on the front and a leaf above it.
for (const c of CROPS) {
  ITEM_MODELS[`seeds_${c.kind}`] = packet([
    [0.46, 0.5, 0.54, 0.62, c.leaf],
    [0.34, 0.2, 0.66, 0.5, c.crop],
  ]);
}

// FRUIT-3: fruit seed packets (the fruit on the front) and the Plant Pot.
for (const p of FRUIT_PLANTS) {
  ITEM_MODELS[p.seed] = packet([
    [0.46, 0.5, 0.54, 0.62, p.leaf],
    [0.34, 0.2, 0.66, 0.5, p.crop],
  ]);
}
// UNDER-4: Old Seeds, a browned packet tied with string; and the Zing, a long plum with two leaves.
for (const p of OLD_PLANTS) {
  ITEM_MODELS[p.seed] = packet([
    [0.2, 0.62, 0.8, 0.68, 0x7a5a3a],
    [0.36, 0.52, 0.48, 0.58, p.leaf2], [0.52, 0.52, 0.64, 0.58, p.leaf2],
    [0.4, 0.14, 0.6, 0.5, p.crop], [0.36, 0.22, 0.64, 0.42, p.crop],
  ]).map((b) => ({ ...b, color: b.color === 0xeadcb4 ? 0xc3a877 : b.color === 0xc9b88f ? 0xa0855a : b.color }));
}
ITEM_MODELS.zing = [
  ...stack([
    [0.1, 0.1, 0, 0.07, 0x43258c], [0.16, 0.16, 0.07, 0.18, 0x4b2a9a], [0.2, 0.2, 0.18, 0.62, 0x5a35b0],
    [0.16, 0.16, 0.62, 0.75, 0x6440bc], [0.09, 0.09, 0.75, 0.82, 0x7450cc],
  ]),
  box(0.47, 0.82, 0.47, 0.53, 0.9, 0.53, 0x4a3b4f),
  box(0.22, 0.86, 0.43, 0.46, 0.92, 0.57, 0x4f9a52), box(0.54, 0.9, 0.43, 0.8, 0.96, 0.57, 0x63b05c),
];
// The Secret Lever is a bookcase like any other in a wall; in the bag its red book stands out.
ITEM_MODELS.secret_lever = [
  box(0.08, 0, 0.3, 0.92, 0.94, 0.7, 0x8a6238),
  box(0.08, 0, 0.7, 0.92, 0.08, 0.86, 0xa9794a), box(0.08, 0.43, 0.7, 0.92, 0.5, 0.86, 0xa9794a), box(0.08, 0.86, 0.3, 0.92, 0.94, 0.86, 0xb98a58),
  box(0.08, 0.08, 0.7, 0.15, 0.86, 0.86, 0xa9794a), box(0.85, 0.08, 0.7, 0.92, 0.86, 0.86, 0xa9794a),
  ...[[0.17, 0.3, 0x3f5f78], [0.27, 0.27, 0x4f6b45], [0.37, 0.3, 0x8a6a3c], [0.5, 0.26, 0x6a4a72], [0.62, 0.29, 0x44606a], [0.73, 0.26, 0x7a5236]].map(([x, h, c]) => box(x, 0.08, 0.7, x + 0.09, 0.08 + h, 0.82, c)),
  ...[[0.17, 0.26, 0x4f6b45], [0.28, 0.3, 0x6a4a72], [0.62, 0.3, 0x3f5f78], [0.73, 0.27, 0x9a7a52]].map(([x, h, c]) => box(x, 0.5, 0.7, x + 0.09, 0.5 + h, 0.82, c)),
  box(0.42, 0.5, 0.76, 0.56, 0.83, 1, 0xc8402f),
];
// UNDER-5: the goblins' ledger, a thick brown book with brass corners and a strap.
ITEM_MODELS.goblin_ledger = [
  box(0.16, 0.04, 0.34, 0.84, 0.96, 0.42, 0x7a4a34), box(0.2, 0.08, 0.42, 0.82, 0.92, 0.6, 0xe6d6b0), box(0.16, 0.04, 0.6, 0.84, 0.96, 0.68, 0x8a563c),
  box(0.12, 0.04, 0.34, 0.2, 0.96, 0.68, 0x5f3726), box(0.6, 0.02, 0.32, 0.7, 0.98, 0.7, 0x4a2b1e),
  ...[[0.74, 0.86], [0.74, 0.02]].map(([x, y]) => box(x, y, 0.67, x + 0.12, y + 0.12, 0.71, 0xd8a94a)),
  box(0.28, 0.62, 0.68, 0.54, 0.78, 0.7, 0xd8a94a), box(0.6, 0.42, 0.69, 0.7, 0.56, 0.74, 0xd8a94a),
];
// UNDER-7: a goblin key, brass, with a hat for a bow.
ITEM_MODELS.goblin_key = [
  box(0.46, 0.04, 0.46, 0.56, 0.62, 0.56, 0xd8a94a), box(0.56, 0.06, 0.47, 0.74, 0.14, 0.55, 0xd8a94a), box(0.56, 0.2, 0.47, 0.68, 0.28, 0.55, 0xd8a94a),
  box(0.24, 0.6, 0.44, 0.78, 0.68, 0.58, 0xf3d587), box(0.34, 0.68, 0.45, 0.68, 0.92, 0.57, 0xd8a94a), box(0.34, 0.7, 0.44, 0.68, 0.76, 0.58, 0x8a5f28), box(0.47, 0.78, 0.44, 0.55, 0.86, 0.58, 0x7ff0d2),
];
ITEM_MODELS.plant_pot = potBoxes();

/**
 * Boxes put in the order they are painted in, far to near: a box wholly
 * behind another on some side goes before it. cubes.js sorts by the middle of
 * each box, which is right for a handful of them, not for fifty with long
 * boards among them; it leaves a model marked `sorted` as it is.
 */
export function painted(boxes) {
  const AXES = [['minX', 'maxX'], ['minY', 'maxY'], ['minZ', 'maxZ']];
  const near = (a, b) => AXES.some(([lo, hi]) => a[lo] >= b[hi] - 1e-6);
  const left = boxes.map((b) => ({ b, mid: AXES.reduce((s, [lo, hi]) => s + b[lo] + b[hi], 0) })).sort((p, q) => p.mid - q.mid);
  const out = [];
  while (left.length) {
    const i = left.findIndex((p) => left.every((q) => p === q || !near(p.b, q.b) || near(q.b, p.b)));
    out.push(left.splice(Math.max(0, i), 1)[0].b);
  }
  return Object.assign(out, { sorted: true });
}
// UNDER-6: the goblins' furniture. Its fronts are to -z, away from you in the bag's picture, so there it is
// turned round; the bed and the door have both their halves in the one cell.
{
  const part = (id, k, lo, hi, by = 0.5) => boxesFor(id).map((b) => ({ ...b, [lo]: (k + b[lo]) * by, [hi]: (k + b[hi]) * by }));
  // What stands proud of the door on both faces is drawn on the near one only.
  const slim = (b) => ({ ...b, minX: 0.14 + b.minX * 0.72, maxX: 0.14 + b.maxX * 0.72, minZ: 0.2 + 0.6 * (b.minZ < 0.4 && b.maxZ > 0.6 ? 0.59375 : b.minZ), maxZ: 0.2 + 0.6 * b.maxZ });
  for (const id of ['counting_desk', 'gear_clock', 'ledger_shelf', 'strongbox']) ITEM_MODELS[id] = painted(turn(boxesFor(id), 2));
  for (const id of ['coin_scales', 'chain_lamp']) ITEM_MODELS[id] = painted(boxesFor(id));
  ITEM_MODELS.iron_bed = painted([...part('iron_bed_head', 0, 'minZ', 'maxZ'), ...part('iron_bed', 1, 'minZ', 'maxZ')]);
  ITEM_MODELS.brass_door = painted([...part('brass_door', 0, 'minY', 'maxY'), ...part('brass_door_top', 1, 'minY', 'maxY')].filter((b) => b.maxZ > 0.4).map(slim));
}

// FISH-2: a trophy is wider than its cell on the wall; in the bag it is drawn to fit, and turned to you.
for (const g of GIANTS) ITEM_MODELS[g.trophy] = painted(boxesFor(g.trophy).map((b) => ({ ...b, minX: 0.5 + (b.minX - 0.5) * 0.58, maxX: 0.5 + (b.maxX - 0.5) * 0.58, minY: 0.5 + (b.minY - 0.5) * 0.58, maxY: 0.5 + (b.maxY - 0.5) * 0.58, minZ: 0.4 + b.minZ, maxZ: 0.4 + b.maxZ })));

// AGE-6: the fair: a ticket with its notched ends, an apple in red sugar on a stick, a rocket, and the prizes as they stand.
ITEM_MODELS.fair_ticket = [
  box(0.08, 0.24, 0.46, 0.92, 0.44, 0.54, 0xe8b84a), box(0.16, 0.44, 0.46, 0.84, 0.58, 0.54, 0xe8b84a), box(0.08, 0.58, 0.46, 0.92, 0.78, 0.54, 0xe8b84a),
  box(0.16, 0.3, 0.54, 0.84, 0.34, 0.56, 0xb9562f), box(0.16, 0.68, 0.54, 0.84, 0.72, 0.56, 0xb9562f),
  box(0.44, 0.38, 0.54, 0.56, 0.64, 0.57, 0xc8443a), box(0.36, 0.46, 0.54, 0.64, 0.56, 0.57, 0xc8443a),
];
ITEM_MODELS.candy_apple = [
  box(0.47, 0.6, 0.47, 0.53, 1.02, 0.53, 0xe6d2a4),
  ...stack([[0.14, 0.14, 0.02, 0.08, 0x8e1620], [0.24, 0.24, 0.08, 0.18, 0xb01c28], [0.29, 0.29, 0.18, 0.46, 0xc8202c], [0.25, 0.25, 0.46, 0.57, 0xd42c36], [0.15, 0.15, 0.57, 0.63, 0xb01c28]]),
  box(0.3, 0.36, 0.79, 0.4, 0.46, 0.81, 0xffd6d2),
];
ITEM_MODELS.sky_rocket = [
  box(0.6, 0, 0.42, 0.65, 0.6, 0.47, 0xc79a63),
  ...stack([[0.05, 0.05, 0.22, 0.28, 0x3a2c2c], [0.13, 0.13, 0.28, 0.4, 0xf3e6c8], [0.13, 0.13, 0.4, 0.52, 0xc8443a], [0.13, 0.13, 0.52, 0.64, 0xf3e6c8], [0.13, 0.13, 0.64, 0.76, 0xc8443a], [0.17, 0.17, 0.76, 0.81, 0x3f78b8], [0.11, 0.11, 0.81, 0.9, 0x3f78b8], [0.05, 0.05, 0.9, 0.98, 0xeab83c]]),
];
// Seen from in front, and the bowl by its rims and corners, so the fish shows.
for (const id of ['windmill_toy', 'plush_bear', 'fair_cup', 'carousel_horse', 'bunting', 'fair_lamps', 'rune_lamp', 'hollow_stand', 'keeper_statue']) ITEM_MODELS[id] = painted(boxesFor(id));
// AGE-8: heads and the dartboard a little smaller than they hang, so antlers fit.
for (const id of [...WANTED.map((w) => headOf(w.id)), 'dartboard']) ITEM_MODELS[id] = painted(boxesFor(id).map((o) => ({ ...o, minX: 0.5 + (o.minX - 0.5) * 0.8, maxX: 0.5 + (o.maxX - 0.5) * 0.8, minY: o.minY * 0.78 + 0.02, maxY: o.maxY * 0.78 + 0.02, minZ: 0.2 + o.minZ * 0.8, maxZ: 0.2 + o.maxZ * 0.8 })));
ITEM_MODELS.straw_captain = painted(boxesFor('straw_captain').map((o) => ({ ...o, minX: 0.5 + (o.minX - 0.5) * 0.62, maxX: 0.5 + (o.maxX - 0.5) * 0.62, minY: o.minY * 0.6, maxY: o.maxY * 0.6, minZ: 0.5 + (o.minZ - 0.5) * 0.62, maxZ: 0.5 + (o.maxZ - 0.5) * 0.62 })));
ITEM_MODELS.goldfish_bowl = painted(boxesFor('goldfish_bowl').filter((b) => !b.pane));

// WIZ-10: spore packets, a mushroom cap on the front in the kind's colour.
for (const [k, cap] of [['red', 0xd2484f], ['lilac', 0xa178d0], ['pale', 0xe6d6b8]]) {
  ITEM_MODELS[`spores_${k}`] = packet([
    [0.46, 0.5, 0.54, 0.6, STEM],
    [0.36, 0.6, 0.64, 0.7, cap],
  ]);
}

// Armour (Phase 7b): a helm, a cuirass and a pair of greaves, in each set's
// metal (or leather) with its trim.
const ARMOUR_MODEL = {
  head: (m, t) => [
    ...stack([[0.3, 0.3, 0.1, 0.42, m], [0.26, 0.26, 0.42, 0.6, m], [0.16, 0.16, 0.6, 0.7, m]]),
    box(0.18, 0.1, 0.78, 0.82, 0.2, 0.82, t),          // the rim
    box(0.3, 0.2, 0.79, 0.7, 0.34, 0.81, 0x2a2a2e),    // the eye slit
    box(0.46, 0.7, 0.46, 0.54, 0.8, 0.54, t),          // the crest
  ],
  body: (m, t) => [
    box(0.2, 0.06, 0.32, 0.8, 0.74, 0.68, m),
    box(0.06, 0.52, 0.34, 0.2, 0.74, 0.66, m), box(0.8, 0.52, 0.34, 0.94, 0.74, 0.66, m), // shoulders
    box(0.36, 0.74, 0.34, 0.64, 0.82, 0.66, t),        // the collar
    box(0.2, 0.3, 0.68, 0.8, 0.36, 0.7, t),            // a band across the front
    box(0.46, 0.36, 0.68, 0.54, 0.7, 0.7, t),
  ],
  legs: (m, t) => [
    box(0.22, 0.72, 0.34, 0.78, 0.86, 0.66, t),        // the belt
    box(0.22, 0.06, 0.36, 0.46, 0.72, 0.64, m), box(0.54, 0.06, 0.36, 0.78, 0.72, 0.64, m),
    box(0.22, 0.34, 0.64, 0.46, 0.42, 0.66, t), box(0.54, 0.34, 0.64, 0.78, 0.42, 0.66, t), // knee plates
  ],
  // A pair of boots (playtest, P6), side by side, toes towards you.
  feet: (m, t) => [
    box(0.16, 0, 0.3, 0.44, 0.12, 0.84, m), box(0.16, 0.12, 0.3, 0.44, 0.5, 0.56, m),
    box(0.56, 0, 0.3, 0.84, 0.12, 0.84, m), box(0.56, 0.12, 0.3, 0.84, 0.5, 0.56, m),
    box(0.16, 0.44, 0.3, 0.44, 0.52, 0.56, t), box(0.56, 0.44, 0.3, 0.84, 0.52, 0.56, t),
  ],
};
for (const p of ARMOUR_PIECES) ITEM_MODELS[p.id] = ARMOUR_MODEL[p.slot](p.main, p.trim);

// Backpacks (batch 3, #1): a pack with a rolled flap over its top, a pocket
// on the front, two straps down its back, and its trim on the buckles.
const backpackModel = (m, t) => [
  box(0.22, 0.04, 0.3, 0.78, 0.72, 0.7, m),
  box(0.2, 0.62, 0.28, 0.8, 0.8, 0.72, t),           // the flap
  box(0.3, 0.12, 0.7, 0.7, 0.42, 0.8, m),            // the pocket
  box(0.46, 0.4, 0.8, 0.54, 0.48, 0.82, t),          // its buckle
  box(0.28, 0.08, 0.24, 0.36, 0.76, 0.3, t), box(0.64, 0.08, 0.24, 0.72, 0.76, 0.3, t), // the straps
];
for (const b of BACKPACKS) ITEM_MODELS[b.id] = backpackModel(b.main, b.trim);

// Shields (IMP-23; owner, 9 November: "Shield should be 3d beautiful like
// other items"). A heater shield standing upright, its face towards you
// (+z): boards in two shades with a painted device, a rim proud of the face,
// a domed boss, the point stepped down to a tip, and the grip on its back.
const shieldModel = (face, trim, mark) => {
  const shade = (c, k) => {
    const r = Math.round(((c >> 16) & 255) * k), g = Math.round(((c >> 8) & 255) * k), bl = Math.round((c & 255) * k);
    return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, bl);
  };
  const dark = shade(face, 0.82), light = shade(face, 1.1);
  return [
    // The body: boards side by side, then the point stepping in.
    box(0.2, 0.34, 0.44, 0.35, 0.96, 0.56, face), box(0.35, 0.34, 0.44, 0.5, 0.96, 0.56, dark),
    box(0.5, 0.34, 0.44, 0.65, 0.96, 0.56, face), box(0.65, 0.34, 0.44, 0.8, 0.96, 0.56, dark),
    box(0.24, 0.2, 0.44, 0.76, 0.34, 0.56, light),
    box(0.32, 0.1, 0.44, 0.68, 0.2, 0.56, face),
    box(0.42, 0.02, 0.44, 0.58, 0.1, 0.56, dark),
    // The rim, a little proud of the face all round.
    box(0.17, 0.92, 0.42, 0.83, 1.0, 0.6, trim),
    box(0.17, 0.34, 0.42, 0.22, 0.92, 0.6, trim), box(0.78, 0.34, 0.42, 0.83, 0.92, 0.6, trim),
    box(0.21, 0.2, 0.42, 0.27, 0.36, 0.6, trim), box(0.73, 0.2, 0.42, 0.79, 0.36, 0.6, trim),
    box(0.29, 0.08, 0.42, 0.35, 0.22, 0.6, trim), box(0.65, 0.08, 0.42, 0.71, 0.22, 0.6, trim),
    box(0.39, 0, 0.42, 0.61, 0.08, 0.6, trim),
    // The device: a cross in the house colour, on the face.
    box(0.46, 0.2, 0.56, 0.54, 0.92, 0.585, mark),
    box(0.24, 0.6, 0.56, 0.76, 0.68, 0.585, mark),
    // The boss, domed: two steps out from the middle.
    box(0.4, 0.54, 0.56, 0.6, 0.74, 0.62, trim),
    box(0.45, 0.59, 0.62, 0.55, 0.69, 0.66, light === face ? trim : shade(trim, 1.15)),
    // The grip on the back.
    box(0.44, 0.48, 0.38, 0.56, 0.8, 0.44, 0x5e4128),
  ];
};
for (const s of SHIELDS) ITEM_MODELS[s.id] = shieldModel(s.main, s.trim, s.mark);

// Swords (the playtest list, P6/P7): a blade standing on its point's end,
// a crossguard and a wrapped grip with a pommel.
const swordModel = (blade, edge, guard, grip) => [
  box(0.44, 0, 0.44, 0.56, 0.2, 0.56, grip),
  box(0.42, -0.04, 0.42, 0.58, 0.02, 0.58, guard),
  box(0.26, 0.2, 0.42, 0.74, 0.27, 0.58, guard),
  box(0.42, 0.27, 0.46, 0.58, 0.92, 0.54, blade),
  box(0.47, 0.27, 0.45, 0.53, 0.98, 0.55, edge),
];
ITEM_MODELS.sword_wood = swordModel(0xcbaa8a, 0xdcc0a0, 0x8a6440, 0x5e4128);
ITEM_MODELS.sword_stone = swordModel(0x9a9aa2, 0xb9b9c1, 0x6b6b72, 0x5e4128);
ITEM_MODELS.sword_iron = swordModel(0xc9ced6, 0xeef1f5, 0xe2c26a, 0x3a2a20);
// The tiers past iron (config/tiers.js).
for (const t of TOOL_TIERS) if (t.key !== 'iron') ITEM_MODELS[`sword_${t.key}`] = swordModel(t.color, t.edge, t.guard, 0x3a2a20);

// The bow and what it's made of (asked for directly). A bow stands curved,
// its string straight across its back; an arrow lies along it.
const WOODY = 0x9a6c40, DARKWOOD = 0x6b4a2e, TWINE = 0xe6dcc0;
// The wood bows out towards -x, the way a tool's head faces, with the
// string behind it on the hand's side (reported directly: the bow "should
// have the wood going for the opposite direction").
ITEM_MODELS.bow = [
  box(0.46, 0.02, 0.46, 0.56, 0.18, 0.54, DARKWOOD), box(0.4, 0.16, 0.46, 0.5, 0.34, 0.54, WOODY),
  box(0.34, 0.32, 0.46, 0.44, 0.68, 0.54, WOODY), box(0.4, 0.66, 0.46, 0.5, 0.84, 0.54, WOODY),
  box(0.46, 0.82, 0.46, 0.56, 0.98, 0.54, DARKWOOD), box(0.55, 0.06, 0.48, 0.58, 0.94, 0.52, TWINE),
];
ITEM_MODELS.arrow = [
  box(0.47, 0.04, 0.47, 0.53, 0.84, 0.53, 0xb08a5a), box(0.45, 0.82, 0.45, 0.55, 0.98, 0.55, 0x8c9096),
  box(0.4, 0.04, 0.48, 0.6, 0.22, 0.52, 0xe8e2d4), box(0.48, 0.04, 0.4, 0.52, 0.22, 0.6, 0xc94a3e),
];
ITEM_MODELS.string = stack([[0.26, 0.26, 0, 0.12, TWINE], [0.2, 0.2, 0.12, 0.24, 0xd8cdb0], [0.26, 0.26, 0.24, 0.34, TWINE], [0.06, 0.06, 0.34, 0.5, 0x8a6440]]);
ITEM_MODELS.hemp_fibre = [
  box(0.3, 0, 0.4, 0.38, 0.9, 0.48, 0xc9b98a), box(0.42, 0, 0.44, 0.5, 0.95, 0.52, 0xd6c79a),
  box(0.54, 0, 0.4, 0.62, 0.86, 0.48, 0xbcaa78), box(0.62, 0, 0.5, 0.7, 0.8, 0.58, 0xc9b98a),
  box(0.26, 0.4, 0.38, 0.74, 0.48, 0.6, 0x6b8a45),
];

// Tools, and the rest of what was still a flat drawing on a tile (backlog
// batch 2: "3D icons in the bag for weapons and other items — feathers,
// bucket, chalk line"). The same models are what the hand holds (see
// render/heldModel.js, which reads these first): a tool's head faces -x,
// the way the hand swings it.
const HAFT = 0x8a6440, GRIP = 0x5e4128;
// Reusable workshop tools share these small models between bag and hand.
ITEM_MODELS.carpentry_saw = [
  box(0.16, 0.18, 0.46, 0.27, 0.88, 0.54, 0xb7bdc2),
  box(0.16, 0.1, 0.44, 0.32, 0.2, 0.56, HAFT),
  box(0.5, 0.1, 0.44, 0.62, 0.2, 0.56, HAFT),
  box(0.28, 0.05, 0.44, 0.56, 0.13, 0.56, GRIP),
  ...Array.from({ length: 6 }, (_, i) => box(0.1, 0.24 + i * 0.1, 0.47, 0.16, 0.29 + i * 0.1, 0.53, 0xe0e4e5)),
];
ITEM_MODELS.carpentry_chisel = [
  box(0.42, 0.04, 0.42, 0.58, 0.42, 0.58, HAFT),
  box(0.4, 0.4, 0.4, 0.6, 0.48, 0.6, 0xb3a17a),
  box(0.45, 0.48, 0.45, 0.55, 0.88, 0.55, 0xaeb8bf),
  box(0.39, 0.86, 0.46, 0.61, 0.98, 0.54, 0xe0e4e5),
];
ITEM_MODELS.carpentry_plane = [
  box(0.12, 0.04, 0.26, 0.88, 0.28, 0.74, HAFT),
  box(0.1, 0, 0.24, 0.9, 0.06, 0.76, GRIP),
  box(0.42, 0.28, 0.38, 0.55, 0.58, 0.62, 0xb7bdc2),
  box(0.65, 0.28, 0.42, 0.78, 0.55, 0.58, GRIP),
  box(0.24, 0.28, 0.43, 0.34, 0.44, 0.57, GRIP),
];
ITEM_MODELS.carpentry_mallet = [
  box(0.45, 0.02, 0.45, 0.55, 0.78, 0.55, GRIP),
  box(0.18, 0.64, 0.32, 0.82, 0.94, 0.68, HAFT),
  box(0.16, 0.64, 0.32, 0.24, 0.94, 0.68, 0xc5a476),
];
ITEM_MODELS.weapon_mold = [
  box(0.12, 0, 0.24, 0.88, 0.12, 0.76, 0x775c49),
  box(0.12, 0.12, 0.24, 0.88, 0.28, 0.34, 0xb38965),
  box(0.12, 0.12, 0.66, 0.88, 0.28, 0.76, 0xb38965),
  box(0.12, 0.12, 0.34, 0.24, 0.28, 0.66, 0xb38965),
  box(0.76, 0.12, 0.34, 0.88, 0.28, 0.66, 0xb38965),
  box(0.32, 0.12, 0.46, 0.68, 0.14, 0.54, 0x493b35),
];
const axeModel = (metal, edge) => [
  box(0.45, 0, 0.45, 0.55, 0.9, 0.55, HAFT),
  box(0.22, 0.58, 0.42, 0.45, 0.88, 0.58, metal),
  box(0.15, 0.54, 0.43, 0.23, 0.92, 0.57, edge),
  box(0.44, 0, 0.44, 0.56, 0.1, 0.56, GRIP),
];
const pickaxeModel = (metal, edge) => [
  box(0.45, 0, 0.45, 0.55, 0.86, 0.55, HAFT),
  box(0.14, 0.78, 0.43, 0.86, 0.92, 0.57, metal),
  box(0.07, 0.68, 0.44, 0.15, 0.84, 0.56, edge),
  box(0.85, 0.68, 0.44, 0.93, 0.84, 0.56, edge),
  box(0.44, 0, 0.44, 0.56, 0.1, 0.56, GRIP),
];
// The blade up, like the axe's and the pick's heads: the hand holds the
// bottom of every model, so a blade at the bottom was held upside down
// (reported directly: "the shovel when in hand is wrong, it's turned down").
const shovelModel = (metal, edge) => [
  box(0.36, 0, 0.45, 0.64, 0.08, 0.55, GRIP),
  box(0.46, 0.06, 0.46, 0.54, 0.68, 0.54, HAFT),
  box(0.34, 0.64, 0.45, 0.66, 0.94, 0.55, metal),
  box(0.38, 0.94, 0.46, 0.62, 1, 0.54, edge),
];
const STONE_HEAD = 0x9a9aa2, STONE_EDGE = 0xc2c2c9;
// TOOL-1: a haft with a block head, the head up like the axe's.
const hammerModel = (metal, edge) => [
  box(0.45, 0, 0.45, 0.55, 0.9, 0.55, HAFT),
  box(0.3, 0.64, 0.4, 0.7, 0.9, 0.6, metal),
  box(0.26, 0.66, 0.41, 0.3, 0.88, 0.59, edge),
  box(0.44, 0, 0.44, 0.56, 0.1, 0.56, GRIP),
];
ITEM_MODELS.hammer_stone = hammerModel(STONE_HEAD, STONE_EDGE);
ITEM_MODELS.hammer_iron = hammerModel(0xc9ced6, 0xeef1f5);
// UNDER-4: a hoe, its blade across the top of the haft and turned down.
ITEM_MODELS.hoe = [
  box(0.45, 0, 0.45, 0.55, 0.92, 0.55, HAFT),
  box(0.42, 0.78, 0.42, 0.78, 0.9, 0.58, STONE_HEAD),
  box(0.68, 0.54, 0.4, 0.78, 0.78, 0.6, STONE_HEAD),
  box(0.68, 0.5, 0.4, 0.78, 0.54, 0.6, STONE_EDGE),
  box(0.44, 0, 0.44, 0.56, 0.1, 0.56, GRIP),
];
ITEM_MODELS.lever = leverBoxes({ wall: false, down: false });
ITEM_MODELS.axe = axeModel(STONE_HEAD, STONE_EDGE);
ITEM_MODELS.pickaxe = pickaxeModel(STONE_HEAD, STONE_EDGE);
ITEM_MODELS.shovel = shovelModel(STONE_HEAD, STONE_EDGE);
for (const t of TOOL_TIERS) {
  ITEM_MODELS[`axe_${t.key}`] = axeModel(t.color, t.edge);
  ITEM_MODELS[`pickaxe_${t.key}`] = pickaxeModel(t.color, t.edge);
  ITEM_MODELS[`shovel_${t.key}`] = shovelModel(t.color, t.edge);
}

// A pail: staves of metal, a rim, a wire handle — and with water in it, water.
const pail = (water) => [
  ...stack([[0.2, 0.2, 0, 0.08, 0x9aa3a8], [0.24, 0.24, 0.08, 0.52, 0xb5bec3], [0.26, 0.26, 0.52, 0.58, 0x8b9398]]),
  ...(water ? [box(0.26, 0.5, 0.26, 0.74, 0.56, 0.74, 0x5f8fc4)] : []),
  box(0.24, 0.58, 0.48, 0.28, 0.82, 0.52, 0x6b7378), box(0.72, 0.58, 0.48, 0.76, 0.82, 0.52, 0x6b7378),
  box(0.24, 0.8, 0.48, 0.76, 0.84, 0.52, 0x6b7378),
];
ITEM_MODELS.bucket = pail(false);
ITEM_MODELS.bucket_water = pail(true);

// A feather: a quill, and its vane — wider below, narrowing to the tip.
ITEM_MODELS.feather = [
  box(0.48, 0, 0.47, 0.52, 0.96, 0.53, 0xcfc6b4),
  box(0.34, 0.22, 0.48, 0.48, 0.62, 0.52, 0xf4f0e8), box(0.52, 0.26, 0.48, 0.64, 0.66, 0.52, 0xe9e4da),
  box(0.38, 0.62, 0.48, 0.48, 0.86, 0.52, 0xf4f0e8), box(0.52, 0.66, 0.48, 0.6, 0.88, 0.52, 0xe9e4da),
];
// A hide, laid flat: the skin and its four legs.
ITEM_MODELS.hide = [
  box(0.18, 0, 0.2, 0.82, 0.08, 0.8, 0xa07850),
  box(0.26, 0.08, 0.28, 0.74, 0.1, 0.72, 0xb88a5e),
  box(0.06, 0, 0.12, 0.2, 0.06, 0.26, 0xa07850), box(0.8, 0, 0.12, 0.94, 0.06, 0.26, 0xa07850),
  box(0.06, 0, 0.74, 0.2, 0.06, 0.88, 0xa07850), box(0.8, 0, 0.74, 0.94, 0.06, 0.88, 0xa07850),
];
// What a Sky Cow leaves (config/mobs.js): its milk in a bottle with a teal
// band, its hide, thick and curled like cloud, and its crystal.
ITEM_MODELS.sky_milk = [
  ...stack([[0.22, 0.22, 0, 0.2, 0xf6fbfb], [0.24, 0.24, 0.2, 0.4, 0x5fd3c8], [0.22, 0.22, 0.4, 0.6, 0xf6fbfb]]),
  ...stack([[0.12, 0.12, 0.6, 0.78, 0xdff3f2], [0.14, 0.14, 0.78, 0.88, 0x35a79e]]),
  box(0.44, 0.24, 0.73, 0.56, 0.36, 0.75, 0xb8f4ec),
];
ITEM_MODELS.cloud_hide = [
  box(0.16, 0, 0.2, 0.84, 0.1, 0.8, 0xe2e8f4),
  box(0.22, 0.1, 0.26, 0.5, 0.2, 0.52, 0xffffff), box(0.5, 0.1, 0.34, 0.78, 0.18, 0.6, 0xf4f7fd), box(0.3, 0.1, 0.52, 0.62, 0.19, 0.76, 0xffffff),
  box(0.04, 0, 0.12, 0.2, 0.08, 0.28, 0xd3dcec), box(0.8, 0, 0.12, 0.96, 0.08, 0.28, 0xd3dcec),
  box(0.04, 0, 0.72, 0.2, 0.08, 0.88, 0xd3dcec), box(0.8, 0, 0.72, 0.96, 0.08, 0.88, 0xd3dcec),
  box(0.46, 0.18, 0.44, 0.54, 0.21, 0.52, 0x5fd3c8),
];
ITEM_MODELS.sky_crystal = [
  box(0.22, 0, 0.22, 0.78, 0.08, 0.78, 0x8d949c),
  box(0.38, 0.08, 0.38, 0.62, 0.72, 0.62, 0x5fd3c8), box(0.43, 0.72, 0.43, 0.57, 0.9, 0.57, 0xb8f4ec),
  box(0.22, 0.08, 0.46, 0.38, 0.42, 0.62, 0x35a79e), box(0.62, 0.08, 0.3, 0.78, 0.32, 0.46, 0x35a79e),
];
// A ball of wool, and a loose end.
ITEM_MODELS.wool = [
  ...stack([[0.2, 0.2, 0, 0.1, 0xe8e2d6], [0.3, 0.3, 0.1, 0.4, 0xf2ede4], [0.22, 0.22, 0.4, 0.56, 0xe8e2d6]]),
  box(0.66, 0, 0.46, 0.86, 0.04, 0.52, 0xe8e2d6),
];
// PLAY-9: leather, a tanned sheet folded over on itself, tied with a strap.
ITEM_MODELS.leather = [
  box(0.16, 0, 0.22, 0.84, 0.08, 0.78, 0x8a5a36),
  box(0.16, 0.08, 0.22, 0.84, 0.14, 0.62, 0x9a6b45),
  box(0.44, 0, 0.2, 0.54, 0.16, 0.8, 0x5e4128),
];
// PLAY-10: a cotton boll, white fluff on its brown husk.
ITEM_MODELS.cotton = stack([
  [0.12, 0.12, 0, 0.08, 0x6b5a3a], [0.24, 0.24, 0.08, 0.2, 0xece6da],
  [0.3, 0.3, 0.2, 0.4, 0xf7f4ec], [0.2, 0.2, 0.4, 0.52, 0xece6da],
]);
// --- PLAY-14..21 (docs/design/play-14-21.md) ---
// PLAY-16: dried mushrooms, two flat shrivelled caps and a small stem.
const dried = (c) => [
  box(0.1, 0, 0.2, 0.4, 0.06, 0.44, c), box(0.17, 0.06, 0.25, 0.35, 0.1, 0.39, c),
  box(0.5, 0, 0.5, 0.8, 0.06, 0.74, c), box(0.57, 0.06, 0.55, 0.75, 0.1, 0.69, c),
  box(0.42, 0, 0.12, 0.5, 0.05, 0.2, 0xd8ccb4),
];
ITEM_MODELS.dried_red = dried(0x9a3a3a);
ITEM_MODELS.dried_lilac = dried(0x7a5c98);
ITEM_MODELS.dried_pale = dried(0xb8a27e);
// PLAY-17: mushroom flour, a sack with a heap of flour on top.
ITEM_MODELS.mushroom_flour = [
  ...stack([[0.22, 0.18, 0, 0.5, 0xd8ccb0], [0.16, 0.13, 0.5, 0.62, 0xc9b38a]]),
  box(0.3, 0.62, 0.36, 0.7, 0.66, 0.64, 0xe9dfcb),
];
// PLAY-19: a bowl of a meal: an oak bowl, what is in it, and up to two lumps on top.
const bowl = (color, lumps = []) => [
  box(0.2, 0, 0.2, 0.8, 0.22, 0.8, 0x8a6238),
  box(0.26, 0.2, 0.26, 0.74, 0.25, 0.74, color),
  ...lumps.slice(0, 2).map((c, i) => box(0.3 + i * 0.26, 0.25, 0.36 + i * 0.08, 0.4 + i * 0.26, 0.35, 0.46 + i * 0.08, c)),
];
ITEM_MODELS.hunters_stew = bowl(0x8a5a2a, [0xb7825c, 0xe8873a]);
ITEM_MODELS.forest_broth = bowl(0x9a7a3a, [0x3e7b3c, 0xb8a27e]);
ITEM_MODELS.mushroom_soup = bowl(0xb59ac0, [0x7a5c98]);
ITEM_MODELS.mushroom_dumplings = bowl(0xd8c39a, [0xe6d3a8, 0xe6d3a8]);
ITEM_MODELS.fishermans_stew = bowl(0xd07a3a, [0x9fb8b4, 0xd8c078]); // FISH-1
ITEM_MODELS.carrot_stew = bowl(0xc06a32, [0xb7825c]);
ITEM_MODELS.potato_stew = bowl(0xb08a56, [0xb7825c]);
ITEM_MODELS.cabbage_stew = bowl(0x8fb06c, [0xb7825c]);
ITEM_MODELS.pepper_stew = bowl(0xb8503a, [0xb7825c]);
ITEM_MODELS.zucchini_stew = bowl(0x4f7a3f, [0xb7825c]);
ITEM_MODELS.broccoli_stew = bowl(0x4e7b44, [0xb7825c]);
// --- end PLAY-14..21 ---
// A jar of fireflies: glass, a cork, and the lights inside.
ITEM_MODELS.fireflies = [
  ...stack([[0.22, 0.22, 0, 0.62, 0xcfe6d8]]),
  ...stack([[0.14, 0.14, 0.62, 0.74, 0xa98058]]),
  box(0.34, 0.2, 0.77, 0.4, 0.26, 0.79, 0xe8ff7a), box(0.56, 0.38, 0.77, 0.62, 0.44, 0.79, 0xe8ff7a), box(0.42, 0.48, 0.77, 0.48, 0.54, 0.79, 0xe8ff7a),
];
// An empty jar: the same glass and cork, nothing lit inside.
ITEM_MODELS.jar = [
  ...stack([[0.22, 0.22, 0, 0.62, 0xd6ebe0]]),
  ...stack([[0.14, 0.14, 0.62, 0.74, 0xa98058]]),
];
// Ingots: a bar with a narrower top.
const ingot = (main, top) => [box(0.16, 0, 0.3, 0.84, 0.14, 0.7, main), box(0.22, 0.14, 0.35, 0.78, 0.24, 0.65, top)];
ITEM_MODELS.iron_ingot = ingot(0xb3b8bf, 0xd6dae0);
ITEM_MODELS.gold = ingot(0xe9b82c, 0xf9d040);
// IMP-45: the Dragon Axe, a crimson head with a bone edge.
ITEM_MODELS.dragon_axe = axeModel(0x8a2a3a, 0xf0e8d4);
// The relic from a dragon's hoard: a gold cup with a red stone.
ITEM_MODELS.dragon_relic = [box(0.36, 0, 0.36, 0.64, 0.08, 0.64, 0xc8962e), box(0.45, 0.08, 0.45, 0.55, 0.3, 0.55, 0xe9b82c),
  box(0.3, 0.3, 0.3, 0.7, 0.62, 0.7, 0xf3cf6a), box(0.44, 0.44, 0.27, 0.56, 0.54, 0.3, 0xb8364a)];
ITEM_MODELS.copper_ingot = ingot(0xc27a4e, 0xdd9a6c);
// Coins: a short stack, and one more lying beside it.
ITEM_MODELS.coin = [
  ...stack([[0.2, 0.2, 0, 0.08, 0xd9a92e], [0.2, 0.2, 0.08, 0.16, 0xe8bf3a], [0.2, 0.2, 0.16, 0.24, 0xd9a92e], [0.2, 0.2, 0.24, 0.32, 0xf0cf55]], 0.42, 0.45),
  ...stack([[0.17, 0.17, 0, 0.07, 0xe8bf3a]], 0.74, 0.7),
];
// The pry bar and the chalk line, though nothing makes them any more.
ITEM_MODELS.pry_bar = [box(0.46, 0, 0.46, 0.54, 0.86, 0.54, 0x5a5f66), box(0.28, 0.8, 0.46, 0.54, 0.88, 0.54, 0x5a5f66)];
ITEM_MODELS.chalk_line = [box(0.3, 0.2, 0.4, 0.7, 0.6, 0.6, 0xc94a3e), box(0.46, 0.6, 0.48, 0.54, 0.95, 0.52, 0xf2ede2), box(0.36, 0.3, 0.6, 0.64, 0.5, 0.62, 0x8e2f27)];

// An upgraded piece looks like its plain self — the glint is drawn over
// it (see cubes.js itemIcon).
for (const [key, e] of Object.entries(UPGRADES)) {
  const bases = e.weapon ? UPGRADABLE_SWORDS : ARMOUR_PIECES.filter((p) => e.slots.includes(p.slot)).map((p) => p.id);
  for (const id of bases) ITEM_MODELS[upgradedId(id, key)] = ITEM_MODELS[id];
}

// The Temple's things (Phase 7c): a flask of holy water, and the two rings
// — a band with a stone set in it.
ITEM_MODELS.holy_water = [
  ...stack([[0.22, 0.22, 0, 0.42, 0xbfe3f5], [0.16, 0.16, 0.42, 0.52, 0xd6eef8], [0.08, 0.08, 0.52, 0.74, 0xd6eef8]]),
  ...stack([[0.1, 0.1, 0.74, 0.86, 0xa8835a]]),
];
// The drinks (playtest, P5): a mug of beer with its head, a bottle of
// kombucha, a cup of coffee on its saucer — and the beans it's made from.
ITEM_MODELS.beer = [
  ...stack([[0.2, 0.2, 0, 0.56, 0xe0a83a], [0.21, 0.21, 0.56, 0.7, 0xfaf3e0]], 0.44),
  box(0.64, 0.14, 0.44, 0.76, 0.5, 0.56, 0xc98f2a), box(0.6, 0.14, 0.44, 0.7, 0.2, 0.56, 0xc98f2a), box(0.6, 0.44, 0.44, 0.7, 0.5, 0.56, 0xc98f2a),
];
ITEM_MODELS.kombucha = [
  ...stack([[0.18, 0.18, 0, 0.5, 0xd0705a], [0.18, 0.18, 0.5, 0.56, 0xe7a184], [0.1, 0.1, 0.56, 0.72, 0xd8e8e4], [0.08, 0.08, 0.72, 0.84, 0x4a7a52]]),
];
ITEM_MODELS.coffee = [
  ...stack([[0.34, 0.34, 0, 0.06, 0xf2ede2], [0.2, 0.2, 0.06, 0.4, 0xfbfaf6], [0.18, 0.18, 0.4, 0.42, 0x4a2c1c]]),
  box(0.7, 0.14, 0.46, 0.8, 0.32, 0.54, 0xfbfaf6),
];
ITEM_MODELS.coffee_beans = [
  box(0.16, 0, 0.3, 0.42, 0.16, 0.5, 0x6b4630), box(0.5, 0, 0.18, 0.76, 0.16, 0.38, 0x7a5236),
  box(0.42, 0, 0.52, 0.68, 0.16, 0.72, 0x6b4630), box(0.3, 0.14, 0.36, 0.56, 0.3, 0.56, 0x8a5e3e),
  box(0.28, 0.16, 0.44, 0.3, 0.3, 0.48, 0x3a2418), box(0.62, 0.16, 0.26, 0.64, 0.17, 0.32, 0x3a2418),
];
const ringModel = (band, gem) => [
  box(0.2, 0.1, 0.44, 0.32, 0.6, 0.56, band), box(0.68, 0.1, 0.44, 0.8, 0.6, 0.56, band),
  box(0.2, 0.04, 0.44, 0.8, 0.14, 0.56, band), box(0.2, 0.56, 0.44, 0.8, 0.66, 0.56, band),
  box(0.38, 0.62, 0.38, 0.62, 0.84, 0.62, gem),
];
ITEM_MODELS.ring_white = ringModel(0xe6c45a, 0xffe08a);
ITEM_MODELS.ring_black = ringModel(0x2a2430, 0xb48cff);
ITEM_MODELS.devotion = [
  ...stack([[0.2, 0.2, 0, 0.1, 0xc9a44c], [0.12, 0.12, 0.1, 0.5, 0xf6eedc]]),
  ...stack([[0.08, 0.08, 0.5, 0.66, 0xffd98f], [0.04, 0.04, 0.66, 0.78, 0xffb347]]),
];
// The war horn (the Ten Rounds): a curved horn widening to its bell, bound in brass.
{
  const IVORY = 0xe8dcc0, BRASS = 0xc9a24a;
  ITEM_MODELS.war_horn = [
    box(0.08, 0.62, 0.46, 0.16, 0.7, 0.54, BRASS),
    box(0.16, 0.56, 0.44, 0.32, 0.68, 0.56, IVORY),
    box(0.3, 0.46, 0.42, 0.48, 0.62, 0.58, IVORY),
    box(0.46, 0.42, 0.4, 0.52, 0.64, 0.6, BRASS),
    box(0.5, 0.34, 0.38, 0.68, 0.6, 0.62, IVORY),
    box(0.66, 0.24, 0.34, 0.86, 0.62, 0.66, IVORY),
    box(0.86, 0.22, 0.32, 0.92, 0.64, 0.68, BRASS),
  ];
}

// AGE-8: a cow's horn on a leather strap, bound in brass.
ITEM_MODELS.herd_horn = [
  box(0.08, 0.68, 0.45, 0.16, 0.76, 0.55, 0xd6a544), box(0.15, 0.6, 0.44, 0.3, 0.73, 0.56, 0x4a3828), box(0.28, 0.5, 0.42, 0.45, 0.67, 0.58, 0x6e5238), box(0.43, 0.4, 0.4, 0.6, 0.6, 0.6, 0x9a7248),
  box(0.58, 0.32, 0.37, 0.74, 0.58, 0.63, 0xc49a68), box(0.72, 0.26, 0.34, 0.9, 0.62, 0.66, 0xe2c596), box(0.9, 0.24, 0.32, 0.95, 0.64, 0.68, 0xd6a544),
  box(0.3, 0.42, 0.47, 0.34, 0.5, 0.53, 0x7a3a2a), box(0.34, 0.26, 0.47, 0.38, 0.42, 0.53, 0x7a3a2a), box(0.38, 0.18, 0.47, 0.62, 0.24, 0.53, 0x7a3a2a), box(0.6, 0.22, 0.47, 0.64, 0.34, 0.53, 0x7a3a2a),
];

// The flying machine: a wooden keel, ribbed canvas wings either side, a tail.
ITEM_MODELS.flying_machine = [
  box(0.46, 0.38, 0.1, 0.54, 0.46, 0.9, 0x8a6440),
  box(0.04, 0.46, 0.3, 0.46, 0.5, 0.62, 0xefe6d2), box(0.54, 0.46, 0.3, 0.96, 0.5, 0.62, 0xefe6d2),
  box(0.04, 0.5, 0.3, 0.46, 0.53, 0.33, 0x8a6440), box(0.54, 0.5, 0.3, 0.96, 0.53, 0.33, 0x8a6440),
  box(0.36, 0.46, 0.82, 0.64, 0.49, 0.94, 0xefe6d2),
];

// The Helix: a red cabin, a glass front, a tail boom, two rotor blades
// crossed on top and the skids under it.
ITEM_MODELS.helix = [
  box(0.3, 0.2, 0.3, 0.7, 0.55, 0.7, 0xc8402e), box(0.32, 0.3, 0.2, 0.68, 0.52, 0.3, 0x9fd3ff),
  box(0.45, 0.38, 0.7, 0.55, 0.46, 0.98, 0xc8402e), box(0.47, 0.46, 0.9, 0.53, 0.6, 0.98, 0xc8402e),
  box(0.48, 0.55, 0.48, 0.52, 0.62, 0.52, 0x2e3036),
  box(0.02, 0.62, 0.46, 0.98, 0.65, 0.54, 0x2e3036), box(0.46, 0.62, 0.02, 0.54, 0.65, 0.98, 0x2e3036),
  box(0.28, 0.08, 0.25, 0.34, 0.12, 0.75, 0x2e3036), box(0.66, 0.08, 0.25, 0.72, 0.12, 0.75, 0x2e3036),
];

// UNDER-7: the Mining Drill: tracks, an iron body banded with brass, a stepped cone in front, its chest and hopper on top.
ITEM_MODELS.mining_drill = [
  box(0.2, 0, 0.06, 0.34, 0.2, 0.66, 0x35333f), box(0.66, 0, 0.06, 0.8, 0.2, 0.66, 0x35333f),
  box(0.26, 0.12, 0.08, 0.74, 0.5, 0.64, 0x8d8a99), box(0.25, 0.22, 0.6, 0.75, 0.54, 0.66, 0xd0a04a),
  box(0.3, 0.5, 0.08, 0.7, 0.72, 0.34, 0xa8724e), box(0.29, 0.6, 0.07, 0.71, 0.64, 0.35, 0xd0a04a),
  box(0.36, 0.5, 0.4, 0.64, 0.64, 0.58, 0x4a4754), box(0.39, 0.62, 0.43, 0.61, 0.66, 0.55, 0x23212a),
  box(0.32, 0.2, 0.66, 0.68, 0.52, 0.76, 0xb9b6c4), box(0.37, 0.25, 0.76, 0.63, 0.47, 0.86, 0xd0a04a),
  box(0.42, 0.3, 0.86, 0.58, 0.42, 0.94, 0xb9b6c4), box(0.46, 0.33, 0.94, 0.54, 0.39, 1, 0xe8e5f0),
];

// The time machine: a dark plinth, brass posts and ring, a glass drum with
// a bright core. The eggs: ovals, each its own colour, speckled.
ITEM_MODELS.time_machine = [
  box(0.08, 0, 0.08, 0.92, 0.14, 0.92, 0x3a3a42), box(0.12, 0.14, 0.12, 0.2, 0.86, 0.2, 0xc9a55a), box(0.8, 0.14, 0.12, 0.88, 0.86, 0.2, 0xc9a55a),
  box(0.12, 0.14, 0.8, 0.2, 0.86, 0.88, 0xc9a55a), box(0.8, 0.14, 0.8, 0.88, 0.86, 0.88, 0xc9a55a),
  box(0.26, 0.14, 0.26, 0.74, 0.78, 0.74, 0x9fe8ff), box(0.42, 0.3, 0.42, 0.58, 0.62, 0.58, 0xe8fbff), box(0.08, 0.78, 0.08, 0.92, 0.86, 0.92, 0xc9a55a),
];
// PAST-1: a coil of rope with its loose end, and a chunk of amber.
ITEM_MODELS.rope = [
  ...[0.08, 0.24, 0.4].flatMap((y, i) => {
    const c = i % 2 ? 0xb9966a : 0xd0ae7c;
    return [box(0.18, y, 0.18, 0.82, y + 0.15, 0.36, c), box(0.18, y, 0.64, 0.82, y + 0.15, 0.82, c), box(0.18, y, 0.36, 0.36, y + 0.15, 0.64, c), box(0.64, y, 0.36, 0.82, y + 0.15, 0.64, c)];
  }),
  box(0.3, 0.55, 0.62, 0.42, 0.8, 0.74, 0xd0ae7c), box(0.42, 0.68, 0.62, 0.66, 0.8, 0.74, 0xb9966a),
];
ITEM_MODELS.teleport_pad = [
  box(0.04, 0.3, 0.04, 0.96, 0.38, 0.96, 0x3d434d), box(0.08, 0.38, 0.08, 0.92, 0.46, 0.92, 0x9aa3ad),
  box(0.2, 0.46, 0.2, 0.8, 0.5, 0.3, 0x7fe9ff), box(0.2, 0.46, 0.7, 0.8, 0.5, 0.8, 0x7fe9ff), box(0.2, 0.46, 0.3, 0.3, 0.5, 0.7, 0x7fe9ff), box(0.7, 0.46, 0.3, 0.8, 0.5, 0.7, 0x7fe9ff),
  box(0.42, 0.46, 0.42, 0.58, 0.52, 0.58, 0xe8fbff),
];
ITEM_MODELS.amber = [
  box(0.24, 0.1, 0.28, 0.76, 0.3, 0.72, 0xb86a1c), box(0.18, 0.3, 0.24, 0.82, 0.56, 0.76, 0xe08a24),
  box(0.28, 0.56, 0.3, 0.74, 0.74, 0.7, 0xf2a83c), box(0.38, 0.74, 0.38, 0.62, 0.84, 0.62, 0xffcb6a),
  box(0.42, 0.38, 0.76, 0.56, 0.48, 0.78, 0x5a2e14),
];
ITEM_MODELS.dino_whistle = [box(0.2, 0.4, 0.42, 0.75, 0.56, 0.58, 0xd8c39a), box(0.2, 0.36, 0.38, 0.36, 0.6, 0.62, 0xb8a37a), box(0.5, 0.56, 0.46, 0.58, 0.6, 0.54, 0x3a3020)];
ITEM_MODELS.basilisk_scale = [box(0.25, 0.1, 0.3, 0.75, 0.2, 0.7, 0x3a5a32), box(0.3, 0.2, 0.36, 0.7, 0.28, 0.64, 0x4a6a3a), box(0.4, 0.28, 0.44, 0.6, 0.32, 0.56, 0xe0b440)];
for (const [id, colour] of [['egg_raptor', 0x8a9a6a], ['egg_trike', 0xd8c39a], ['egg_longneck', 0xb7c4cf]]) {
  ITEM_MODELS[id] = [
    box(0.32, 0.06, 0.32, 0.68, 0.24, 0.68, colour), box(0.26, 0.24, 0.26, 0.74, 0.62, 0.74, colour), box(0.34, 0.62, 0.34, 0.66, 0.82, 0.66, colour),
    box(0.4, 0.4, 0.25, 0.48, 0.46, 0.26, 0x5a5040), box(0.58, 0.52, 0.74, 0.64, 0.58, 0.75, 0x5a5040),
  ];
}

// Trains (Age 5): a lump of coal; the steam engine, boiler forward and cab
// behind on a black frame; a rail car, a wooden coach with its roof.
// The god's wand (world/godCube.js): a pale staff, a star at its tip.
ITEM_MODELS.god_wand = [
  box(0.46, 0, 0.46, 0.54, 0.7, 0.54, 0xd8cbb0), box(0.44, 0.1, 0.44, 0.56, 0.16, 0.56, 0xe8c04f),
  box(0.4, 0.7, 0.4, 0.6, 0.9, 0.6, 0xc8b0ff), box(0.46, 0.66, 0.34, 0.54, 0.94, 0.66, 0xe6dcff), box(0.34, 0.76, 0.46, 0.66, 0.84, 0.54, 0xe6dcff),
];

// POT-1: a flask in the potion's colour, its stopper and a bright surface.
for (const p of ALL_POTIONS) {
  ITEM_MODELS[`potion_${p.id}`] = [
    box(0.3, 0, 0.3, 0.7, 0.42, 0.7, p.color), box(0.4, 0.42, 0.4, 0.6, 0.64, 0.6, 0xe6f0ff), box(0.42, 0.64, 0.42, 0.58, 0.74, 0.58, 0x8a6a48),
    box(0.34, 0.34, 0.34, 0.66, 0.44, 0.66, 0xffffff),
  ];
}

// WAND-3: the Wizard Hat, a wide brim and a tall cone, a gold band.
ITEM_MODELS.wizard_hat = [
  box(0.1, 0.1, 0.1, 0.9, 0.18, 0.9, 0x3e2a6b), box(0.28, 0.18, 0.28, 0.72, 0.4, 0.72, 0x4a3578), box(0.28, 0.2, 0.28, 0.72, 0.26, 0.72, 0xe8c04f),
  box(0.36, 0.4, 0.36, 0.64, 0.62, 0.64, 0x4a3578), box(0.42, 0.62, 0.42, 0.58, 0.82, 0.58, 0x3e2a6b), box(0.46, 0.82, 0.42, 0.62, 0.94, 0.58, 0x3e2a6b),
];

// WIZ-5: the wizard's wand (a twisted wood stick with a violet crystal), his
// Magic Cauldron, the training target, and Moonwater in a flask.
ITEM_MODELS.wizard_wand = [
  box(0.46, 0, 0.46, 0.54, 0.7, 0.54, 0x6b4a2e), box(0.44, 0.12, 0.44, 0.56, 0.2, 0.56, 0x8a6a48),
  box(0.42, 0.7, 0.42, 0.58, 0.9, 0.58, 0xb48cff), box(0.48, 0.66, 0.38, 0.52, 0.94, 0.62, 0xe6dcff),
];
ITEM_MODELS.training_target = [
  box(0.46, 0, 0.3, 0.54, 0.5, 0.38, 0x6b4a2e), box(0.2, 0.3, 0.38, 0.8, 0.9, 0.46, 0xe9e2cf),
  box(0.3, 0.4, 0.46, 0.7, 0.8, 0.5, 0x6f8fd9), box(0.4, 0.5, 0.5, 0.6, 0.7, 0.54, 0xd8304a),
];
ITEM_MODELS.magic_cauldron = [
  box(0.16, 0, 0.16, 0.28, 0.2, 0.28, 0x2f2f33), box(0.72, 0, 0.16, 0.84, 0.2, 0.28, 0x2f2f33), box(0.44, 0, 0.78, 0.56, 0.2, 0.9, 0x2f2f33),
  box(0.12, 0.2, 0.12, 0.88, 0.7, 0.88, 0x5b3f8f), box(0.2, 0.7, 0.2, 0.8, 0.76, 0.8, 0x9fc8ff),
];
ITEM_MODELS.moonwater = [
  box(0.4, 0, 0.4, 0.6, 0.5, 0.6, 0x9fc8ff), box(0.44, 0.5, 0.44, 0.56, 0.7, 0.56, 0xe6f0ff), box(0.42, 0.7, 0.42, 0.58, 0.78, 0.58, 0x8a6a48),
];

// The Collector's Crown (duilt/Collection.js): a gold band with points.
ITEM_MODELS.collector_crown = [
  box(0.24, 0.1, 0.24, 0.76, 0.3, 0.76, 0xf2c94c), box(0.3, 0.12, 0.3, 0.7, 0.28, 0.7, 0x6b4a1e),
  ...[[0.24, 0.24], [0.68, 0.24], [0.24, 0.68], [0.68, 0.68], [0.46, 0.24], [0.46, 0.68]].map(([x, z]) => box(x, 0.3, z, x + 0.08, 0.46, z + 0.08, 0xf2c94c)),
  box(0.46, 0.18, 0.2, 0.54, 0.26, 0.24, 0xd8304a), box(0.46, 0.18, 0.76, 0.54, 0.26, 0.8, 0x9fe8f2),
];

// Gems: a cut stone, wide at the girdle and pointed below.
const gem = (c, hi, lo) => [
  box(0.36, 0.12, 0.36, 0.64, 0.2, 0.64, lo), box(0.3, 0.2, 0.3, 0.7, 0.34, 0.7, c),
  box(0.36, 0.34, 0.36, 0.64, 0.42, 0.64, hi), box(0.44, 0.04, 0.44, 0.56, 0.12, 0.56, lo),
];
ITEM_MODELS.diamond = gem(0x9fe8f2, 0xe6fbff, 0x6cc4d2);
ITEM_MODELS.ruby = gem(0xd8304a, 0xf2738a, 0x98182e);
ITEM_MODELS.coal = [
  box(0.28, 0, 0.3, 0.7, 0.3, 0.68, 0x2f2d31), box(0.36, 0.3, 0.38, 0.6, 0.42, 0.6, 0x3b393e),
  box(0.22, 0, 0.42, 0.3, 0.16, 0.58, 0x26252a),
];
ITEM_MODELS.locomotive = [
  box(0.3, 0.08, 0.04, 0.7, 0.2, 0.96, 0x2e3036),
  box(0.34, 0.2, 0.38, 0.66, 0.5, 0.96, 0x2f5a44), box(0.44, 0.5, 0.82, 0.56, 0.68, 0.92, 0x2e3036),
  box(0.3, 0.2, 0.04, 0.7, 0.66, 0.38, 0x2f5a44), box(0.28, 0.66, 0.02, 0.72, 0.7, 0.4, 0x4a4d55),
  box(0.26, 0, 0.12, 0.3, 0.14, 0.88, 0x3a3a3e), box(0.7, 0, 0.12, 0.74, 0.14, 0.88, 0x3a3a3e),
];
ITEM_MODELS.rail_car = [
  box(0.3, 0.08, 0.04, 0.7, 0.2, 0.96, 0x2e3036),
  box(0.3, 0.2, 0.06, 0.7, 0.58, 0.94, 0x7a5236), box(0.29, 0.36, 0.12, 0.71, 0.48, 0.88, 0x2a3440),
  box(0.28, 0.58, 0.04, 0.72, 0.64, 0.96, 0x4a4d55),
  box(0.26, 0, 0.14, 0.3, 0.12, 0.86, 0x3a3a3e), box(0.7, 0, 0.14, 0.74, 0.12, 0.86, 0x3a3a3e),
];

// AGE-6: a mine cart, a tub banded with iron and heaped with ore, and the Winch, a rope drum under a roof.
ITEM_MODELS.mine_cart = [
  ...[0.24, 0.62].flatMap((z) => [box(0.2, 0, z, 0.28, 0.2, z + 0.16, 0x35323f), box(0.72, 0, z, 0.8, 0.2, z + 0.16, 0x35323f)]),
  box(0.2, 0.14, 0.1, 0.8, 0.62, 0.9, 0x94694a), box(0.18, 0.3, 0.08, 0.82, 0.35, 0.92, 0x7a543c),
  ...[[0.17, 0.07], [0.75, 0.07], [0.17, 0.83], [0.75, 0.83]].map(([x, z]) => box(x, 0.14, z, x + 0.08, 0.64, z + 0.1, 0x7c7889)),
  box(0.16, 0.6, 0.06, 0.84, 0.68, 0.94, 0x9c98a9),
  box(0.26, 0.66, 0.18, 0.56, 0.8, 0.5, 0x86838f), box(0.42, 0.66, 0.44, 0.74, 0.84, 0.8, 0x9d9aa6), box(0.28, 0.66, 0.56, 0.44, 0.78, 0.74, 0x2d2a36), box(0.58, 0.66, 0.2, 0.74, 0.78, 0.38, 0xc9a86c),
];
ITEM_MODELS.winch = [
  box(0.04, 0, 0.14, 0.96, 0.07, 0.86, 0x7a543c),
  ...[0.1, 0.82].flatMap((x) => [box(x, 0.07, 0.2, x + 0.08, 0.72, 0.28, 0x94694a), box(x, 0.07, 0.72, x + 0.08, 0.72, 0.8, 0x94694a), box(x, 0.32, 0.2, x + 0.08, 0.4, 0.8, 0x7a543c)]),
  box(0.24, 0.24, 0.36, 0.76, 0.5, 0.64, 0xc4a06c), box(0.24, 0.3, 0.32, 0.76, 0.44, 0.68, 0xa98556),
  box(0.2, 0.18, 0.32, 0.26, 0.56, 0.68, 0x5a3b2c), box(0.74, 0.18, 0.32, 0.8, 0.56, 0.68, 0x5a3b2c), box(0.9, 0.34, 0.46, 0.97, 0.56, 0.54, 0x7c7889),
  box(0.02, 0.7, 0.1, 0.98, 0.78, 0.9, 0xa8724e), box(0.02, 0.78, 0.24, 0.98, 0.86, 0.76, 0x94654b), box(0.02, 0.86, 0.38, 0.98, 0.94, 0.62, 0x744b3a),
];

// The cart: a plank box on two wheels, shafts out the front.
ITEM_MODELS.cart = [
  box(0.18, 0.32, 0.22, 0.82, 0.62, 0.72, 0xa77b4f),
  box(0.06, 0.12, 0.38, 0.18, 0.5, 0.56, 0x5e4129), box(0.82, 0.12, 0.38, 0.94, 0.5, 0.56, 0x5e4129),
  box(0.3, 0.4, 0.72, 0.36, 0.46, 0.98, 0x8a6440), box(0.64, 0.4, 0.72, 0.7, 0.46, 0.98, 0x8a6440),
];

// FOOD-3: a filled jar, glass with the food's colour inside, topped with a cork.
for (const j of ITEMS.filter((i) => i.jarOf)) {
  ITEM_MODELS[j.id] = [
    box(0.28, 0, 0.28, 0.72, 0.52, 0.72, 0xcfe6d8), box(0.32, 0.04, 0.32, 0.68, 0.46, 0.68, j.color),
    box(0.36, 0.52, 0.36, 0.64, 0.62, 0.64, 0xcfe6d8), box(0.38, 0.62, 0.38, 0.62, 0.72, 0.62, 0x8a6a48),
  ];
}
