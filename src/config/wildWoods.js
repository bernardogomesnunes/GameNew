/**
 * What the biomes the game had before grow in the new land (LAND-2; owner, 30
 * December: "You can keep the biomes we have, just make them more detailed and
 * beautiful"): richer woods, and plants under them. config/biomes.js keeps what
 * they grow in older worlds. Same shapes as there: trees have `kinds`, each with
 * its `share`; plants are { block, on, base, patch, dense }; `bush` is the leaves
 * of the bushes under the trees and how many of ten places have one.
 */
import {
  PINE_LOG, PINE_NEEDLES, PALM_LOG, PALM_FRONDS, WILLOW_LEAVES, RUSSET_LEAVES, OLIVE_LEAVES, CORK_LEAVES,
  FERN, TALL_GRASS, GOLDEN_GRASS, POPPIES, LAVENDER, DAISIES, HEATHER, BROOM, HYDRANGEA, REEDS,
  BLUEBELLS, FOXGLOVE, DAFFODILS, YELLOW_IRIS, DRY_BUSH, PRICKLY_PEAR, ALOE, BRAMBLE, GENTIAN, COTTON_GRASS,
} from './wildLand.js';

const GRASS = 1, WOOD = 4, LEAVES = 5, SAND = 6, MOSS = 22, CLAY = 24, WHITE_WOOD = 41, WHITE_LEAVES = 42, DARK_WOOD = 43, DARK_LEAVES = 44, DARK_MOSS = 46, FOREST_FLOOR = 147;

const OAK = { trunk: [5, 8], canopy: 3, wood: WOOD, leaves: LEAVES };
const BROAD_OAK = { form: 'oak', trunk: [6, 9], canopy: 5, wood: WOOD, leaves: LEAVES };
const RUSSET = { trunk: [5, 8], canopy: 3, wood: WOOD, leaves: RUSSET_LEAVES };
const BIRCH = { trunk: [5, 9], canopy: 2, wood: WHITE_WOOD, leaves: WHITE_LEAVES };
const DARK = { trunk: [7, 11], canopy: 3, wood: DARK_WOOD, leaves: DARK_LEAVES };
const FIR = { form: 'fir', trunk: [9, 15], canopy: 3, wood: PINE_LOG, leaves: PINE_NEEDLES };
const WILLOW = { form: 'willow', trunk: [5, 7], canopy: 3, wood: WOOD, leaves: WILLOW_LEAVES };
const PALM = { form: 'palm', trunk: [6, 10], canopy: 3, wood: PALM_LOG, leaves: PALM_FRONDS };

export const WILD_WOODS = {
  plains: {
    trees: { chance: 0.0045, kinds: [{ share: 0.55, ...BROAD_OAK }, { share: 0.45, ...OAK }] },
    bush: [LEAVES, 0.5],
    plants: [
      { block: TALL_GRASS, on: [GRASS], base: 0.06, patch: 0.1, dense: 0.34 },
      { block: DAISIES, on: [GRASS], base: 0.008, patch: 0.3, dense: 0.34 },
      { block: POPPIES, on: [GRASS], base: 0.004, patch: 0.45, dense: 0.36 },
      { block: LAVENDER, on: [GRASS], base: 0, patch: 0.62, dense: 0.45 },
      { block: DAFFODILS, on: [GRASS], base: 0.003, patch: 0.5, dense: 0.3 },
    ],
  },
  forestOak: {
    trees: { chance: 0.075, giants: 0.03, kinds: [{ share: 0.5, ...OAK }, { share: 0.28, ...BROAD_OAK }, { share: 0.12, ...RUSSET }, { share: 0.1, ...BIRCH }] },
    bush: [LEAVES, 3],
    plants: [
      { block: BLUEBELLS, on: [MOSS], base: 0.01, patch: 0.15, dense: 0.62 },
      { block: FERN, on: [MOSS], base: 0.05, patch: 0.2, dense: 0.26 },
      { block: FOXGLOVE, on: [MOSS], base: 0.004, patch: 0.45, dense: 0.1 },
      { block: TALL_GRASS, on: [MOSS], base: 0.04, patch: 0.3, dense: 0.2 },
    ],
  },
  forestBirch: {
    trees: { chance: 0.07, giants: 0, kinds: [{ share: 0.9, ...BIRCH }, { share: 0.1, ...OAK }] },
    bush: [LEAVES, 1.2],
    plants: [
      { block: DAFFODILS, on: [GRASS], base: 0.008, patch: 0.2, dense: 0.42 },
      { block: TALL_GRASS, on: [GRASS], base: 0.06, patch: 0.1, dense: 0.3 },
      { block: FOXGLOVE, on: [GRASS], base: 0.004, patch: 0.4, dense: 0.12 },
      { block: DAISIES, on: [GRASS], base: 0.01, patch: 0.4, dense: 0.25 },
    ],
  },
  forestDark: {
    trees: { chance: 0.085, giants: 0.04, kinds: [{ share: 0.66, ...DARK }, { share: 0.34, ...FIR }] },
    bush: [DARK_LEAVES, 3],
    plants: [
      { block: FERN, on: [DARK_MOSS, MOSS], base: 0.08, patch: 0.05, dense: 0.36 },
      { block: BRAMBLE, on: [DARK_MOSS, MOSS], base: 0.012, patch: 0.25, dense: 0.28 },
      { block: FOXGLOVE, on: [DARK_MOSS, MOSS], base: 0.002, patch: 0.5, dense: 0.12 },
    ],
  },
  giantGrove: {
    bush: [LEAVES, 1.5],
    plants: [
      { block: FERN, on: [FOREST_FLOOR, MOSS], base: 0.09, patch: 0.02, dense: 0.4 },
      { block: BLUEBELLS, on: [MOSS], base: 0.01, patch: 0.3, dense: 0.4 },
      { block: HYDRANGEA, on: [MOSS], base: 0.004, patch: 0.5, dense: 0.12 },
    ],
  },
  desert: {
    // Only where there is grass: by the water (world/wildGen.js).
    trees: { chance: 0.045, kinds: [{ share: 1, ...PALM }] },
    bush: [OLIVE_LEAVES, 0.25],
    plants: [
      { block: DRY_BUSH, on: [SAND], base: 0.004, patch: 0.25, dense: 0.035 },
      { block: PRICKLY_PEAR, on: [SAND], base: 0.0015, patch: 0.4, dense: 0.03 },
      { block: ALOE, on: [SAND], base: 0.0008, patch: 0.5, dense: 0.03 },
      { block: GOLDEN_GRASS, on: [SAND, GRASS], base: 0.004, patch: 0.45, dense: 0.12 },
      { block: TALL_GRASS, on: [GRASS], base: 0.18, patch: 0, dense: 0.4 },
    ],
  },
  wetland: {
    trees: { chance: 0.014, kinds: [{ share: 0.8, ...WILLOW }, { share: 0.2, ...BIRCH }] },
    bush: [WILLOW_LEAVES, 0.8],
    plants: [
      { block: REEDS, on: [CLAY], base: 0.12, patch: 0, dense: 0.4 },
      { block: YELLOW_IRIS, on: [GRASS, MOSS, CLAY], base: 0.015, patch: 0.2, dense: 0.3 },
      { block: COTTON_GRASS, on: [GRASS, MOSS], base: 0.015, patch: 0.15, dense: 0.4 },
      { block: TALL_GRASS, on: [GRASS, MOSS], base: 0.12, patch: 0.1, dense: 0.34 },
    ],
  },
  mountains1: {
    trees: { chance: 0.05, kinds: [{ share: 0.86, ...FIR }, { share: 0.14, ...BIRCH }] }, treeMaxHeight: 146,
    plants: MOUNTAIN(),
  },
  mountains2: {
    trees: { chance: 0.02, kinds: [{ share: 1, ...FIR }] }, treeMaxHeight: 146,
    plants: MOUNTAIN(),
  },
  // The four themselves: only what is not in config/biomes.js.
  alentejo: { bush: [OLIVE_LEAVES, 0.5] },
  sintra: { bush: [DARK_LEAVES, 3] },
  minho: { bush: [LEAVES, 1.2] },
  algarve: { bush: [CORK_LEAVES, 1] },
};
function MOUNTAIN() {
  return [
    { block: HEATHER, on: [GRASS, MOSS], base: 0.05, patch: 0.1, dense: 0.38 },
    { block: BROOM, on: [GRASS, MOSS], base: 0.012, patch: 0.35, dense: 0.14 },
    { block: GENTIAN, on: [MOSS], base: 0.01, patch: 0.3, dense: 0.3 },
    { block: COTTON_GRASS, on: [GRASS, MOSS], base: 0.004, patch: 0.5, dense: 0.18 },
    { block: TALL_GRASS, on: [GRASS], base: 0.05, patch: 0.2, dense: 0.2 },
  ];
}
