/**
 * What the big countries are made of (LAND-2; owner, 30 December: "I think we
 * need to add natural blocks and plants, to make it more realistic"): their
 * ground and rock, their trees, and the plants on them.
 *
 * Plain data, read by blocks.js, items.js and biomes.js. A plant is drawn as two
 * crossed pictures (render/plantTiles.js), `w` blocks wide and `h` high, you walk
 * through it, and a block put down in its cell takes its place.
 */
export const GOLDEN_TURF = 739, RED_EARTH = 740, GRANITE = 741, MOSSY_GRANITE = 742, OCHRE = 743,
  CORK_TRUNK = 744, CORK_BARK = 745, CORK_LEAVES = 746, OLIVE_LEAVES = 747, PINE_LOG = 748, PINE_NEEDLES = 749,
  FERN = 750, TALL_GRASS = 751, GOLDEN_GRASS = 752, POPPIES = 753, LAVENDER = 754, DAISIES = 755, HEATHER = 756, BROOM = 757,
  HYDRANGEA = 758, REEDS = 759, AGAVE = 760, ROCKROSE = 761, SUNFLOWER = 762, VINE_ROW = 763,
  BLUEBELLS = 764, FOXGLOVE = 765, DAFFODILS = 766, YELLOW_IRIS = 767, WATER_LILY = 768, DRY_BUSH = 769, PRICKLY_PEAR = 770, ALOE = 771,
  BRAMBLE = 772, GENTIAN = 773, COTTON_GRASS = 774,
  PALM_LOG = 775, PALM_FRONDS = 776, WILLOW_LEAVES = 777, RUSSET_LEAVES = 778,
  // The wonders (LAND-3, world/wonders.js).
  SINTER = 779, GREEN_MAT = 780, YELLOW_MAT = 781, ORANGE_MAT = 782, RUST_MAT = 783, GLOW_GILLS = 784, GILL_LAMP = 785,
  RED_PUFF = 786, LILAC_PUFF = 787, PALE_PUFF = 788;

/** Ground, rock and trees. `drops` is the item it gives when that is not itself. */
export const WILD_BLOCKS = [
  { id: GOLDEN_TURF, item: 'golden_turf', name: 'Golden Turf', glyph: 'grass', color: 0xd8c17c, soil: true, material: 'dirt', from: 'Dug from the dry plains, where the grass has gone gold' },
  { id: RED_EARTH, item: 'red_earth', name: 'Red Earth', glyph: 'dirt', color: 0xb06a4c, soil: true, material: 'dirt', from: 'Dug from under the dry plains and the south coast' },
  { id: GRANITE, item: 'granite', name: 'Granite', glyph: 'stone', color: 0xb9b3b4, material: 'stone', from: 'Mined from boulders, field walls and mountains' },
  { id: MOSSY_GRANITE, item: 'mossy_granite', name: 'Mossy Granite', glyph: 'moss', color: 0x8ba872, material: 'stone', from: 'Mined from boulders in the misty woods' },
  { id: OCHRE, item: 'ochre_limestone', name: 'Ochre Limestone', glyph: 'stone', color: 0xe0a266, material: 'stone', from: 'Mined from the cliffs of the south coast' },
  { id: CORK_TRUNK, item: 'cork_trunk', name: 'Harvested Cork Oak', glyph: 'log', color: 0xa5583e, material: 'wood', drops: 'wood', from: 'The red foot of a cork oak, where its bark was taken. Cut down, it gives Oak Logs' },
  { id: CORK_BARK, item: 'cork_bark', name: 'Cork Bark', glyph: 'log', color: 0xa39382, material: 'wood', from: 'Cut from the upper trunk of a cork oak. A soft, warm block to build with' },
  { id: CORK_LEAVES, item: 'cork_leaves', name: 'Cork Oak Leaves', glyph: 'leaf', color: 0x7d9a68, material: 'plant', drops: 'leaves', from: 'The crown of a cork oak. Cut down, they give Leaves' },
  { id: OLIVE_LEAVES, item: 'olive_leaves', name: 'Olive Leaves', glyph: 'leaf', color: 0xa9b99a, material: 'plant', drops: 'leaves', from: 'The crown of an olive tree. Cut down, they give Leaves' },
  { id: PINE_LOG, item: 'pine_log', name: 'Pine Log', glyph: 'log', color: 0xa87a5c, material: 'wood', drops: 'wood', from: 'The trunk of a pine. Cut down, it gives Oak Logs' },
  { id: PINE_NEEDLES, item: 'pine_needles', name: 'Pine Needles', glyph: 'leaf', color: 0x66886a, material: 'plant', drops: 'leaves', from: 'The crown of a pine or a cypress. Cut down, they give Leaves' },
  { id: PALM_LOG, item: 'palm_log', name: 'Palm Log', glyph: 'log', color: 0x9c8060, material: 'wood', drops: 'wood', from: 'The trunk of a palm. Cut down, it gives Oak Logs' },
  { id: PALM_FRONDS, item: 'palm_fronds', name: 'Palm Fronds', glyph: 'leaf', color: 0x8ba66c, material: 'plant', drops: 'leaves', from: 'The crown of a palm. Cut down, they give Leaves' },
  { id: WILLOW_LEAVES, item: 'willow_leaves', name: 'Willow Leaves', glyph: 'leaf', color: 0xa5bd78, material: 'plant', drops: 'leaves', from: 'The hanging branches of a willow. Cut down, they give Leaves' },
  { id: RUSSET_LEAVES, item: 'russet_leaves', name: 'Russet Leaves', glyph: 'leaf', color: 0xc08e5c, material: 'plant', drops: 'leaves', from: 'The crown of an old oak that turned early. Cut down, they give Leaves' },
  { id: SINTER, item: 'spring_stone', name: 'Spring Stone', glyph: 'stone', color: 0xe6ddd2, material: 'stone', from: 'Mined round a Rainbow Spring, where the hot water left it' },
  { id: GREEN_MAT, item: 'green_spring_stone', name: 'Green Spring Stone', glyph: 'stone', color: 0x7fae8c, material: 'stone', from: 'Mined from the inner ring of a Rainbow Spring' },
  { id: YELLOW_MAT, item: 'yellow_spring_stone', name: 'Yellow Spring Stone', glyph: 'stone', color: 0xe3c267, material: 'stone', from: 'Mined from the second ring of a Rainbow Spring' },
  { id: ORANGE_MAT, item: 'orange_spring_stone', name: 'Orange Spring Stone', glyph: 'stone', color: 0xd99255, material: 'stone', from: 'Mined from the third ring of a Rainbow Spring' },
  { id: RUST_MAT, item: 'rust_spring_stone', name: 'Rust Spring Stone', glyph: 'stone', color: 0xad6248, material: 'stone', from: 'Mined from the outer ring of a Rainbow Spring' },
  { id: GLOW_GILLS, item: 'glow_gills', name: 'Glowing Gills', glyph: 'mushroom', color: 0xc4ecd2, material: 'plant', glows: true, from: 'Cut from under the caps of a Mushroom Wood. They glow in the dark' },
  // The same, with the light in it: one in the middle of each cap.
  { id: GILL_LAMP, item: null, name: 'Glowing Gills Heart', glyph: 'mushroom', color: 0xc4ecd2, material: 'plant', glows: true, drops: 'glow_gills', light: { color: 0xa8f0d0, intensity: 2.2, distance: 13, decay: 1, y: -1.2 } },
];

/** Plants. The colour is the one a map or a bag shows. A `flat` one lies on water. */
export const WILD_PLANTS = [
  { id: FERN, item: 'fern', name: 'Fern', kind: 'fern', w: 1.35, h: 0.95, color: 0x5f9a55, from: 'Picked in shady woods' },
  { id: TALL_GRASS, item: 'tall_grass', name: 'Tall Grass', kind: 'grass', w: 1.1, h: 0.95, color: 0x8cc06a, from: 'Picked in green meadows' },
  { id: GOLDEN_GRASS, item: 'golden_grass', name: 'Golden Grass', kind: 'golden', w: 1.1, h: 1.05, color: 0xd9bc6c, from: 'Picked on the dry plains' },
  { id: POPPIES, item: 'poppies', name: 'Poppies', kind: 'poppies', w: 1.05, h: 0.85, color: 0xe0503e, from: 'Picked on plains, most of them in spring fields' },
  { id: LAVENDER, item: 'lavender', name: 'Lavender', kind: 'lavender', w: 1.05, h: 0.8, color: 0x9a7fd0, from: 'Picked on the dry plains and the south coast' },
  { id: DAISIES, item: 'daisies', name: 'Daisies', kind: 'daisies', w: 1, h: 0.6, color: 0xf4efdc, from: 'Picked in green meadows' },
  { id: HEATHER, item: 'heather', name: 'Heather', kind: 'heather', w: 1.15, h: 0.7, color: 0xb4689c, from: 'Picked on mountain slopes' },
  { id: BROOM, item: 'broom', name: 'Broom', kind: 'broom', w: 1.3, h: 1.15, color: 0xf0c93c, from: 'Picked on hills and mountain slopes' },
  { id: HYDRANGEA, item: 'hydrangea', name: 'Hydrangea', kind: 'hydrangea', w: 1.25, h: 1.05, color: 0x86a4e4, from: 'Picked in the misty woods' },
  { id: REEDS, item: 'reeds', name: 'Reeds', kind: 'reeds', w: 1, h: 1.75, color: 0x9cab66, from: 'Picked at the edge of rivers and lakes' },
  { id: AGAVE, item: 'agave', name: 'Agave', kind: 'agave', w: 1.45, h: 1, color: 0x86aa94, from: 'Picked on the south coast' },
  { id: ROCKROSE, item: 'rockrose', name: 'Rockrose', kind: 'rockrose', w: 1.15, h: 0.85, color: 0xf3ece2, from: 'Picked on the dry plains and the south coast' },
  { id: SUNFLOWER, item: 'sunflower', name: 'Sunflower', kind: 'sunflower', w: 1, h: 1.8, color: 0xf4bc34, from: 'Picked in fields near towns' },
  { id: VINE_ROW, item: 'vine_row', name: 'Grape Vine Row', kind: 'vine', w: 1.3, h: 1.35, color: 0x6d8f4c, from: 'Picked in vineyards near towns' },
  { id: BLUEBELLS, item: 'bluebells', name: 'Bluebells', kind: 'bluebells', w: 1.05, h: 0.75, color: 0x7384d8, from: 'Picked in oak woods' },
  { id: FOXGLOVE, item: 'foxglove', name: 'Foxglove', kind: 'foxglove', w: 0.95, h: 1.45, color: 0xc070a8, from: 'Picked at the edge of woods' },
  { id: DAFFODILS, item: 'daffodils', name: 'Daffodils', kind: 'daffodils', w: 1, h: 0.7, color: 0xf4d650, from: 'Picked in birch woods and green meadows' },
  { id: YELLOW_IRIS, item: 'yellow_iris', name: 'Yellow Iris', kind: 'iris', w: 1, h: 1.15, color: 0xecc83c, from: 'Picked in marshes and on river banks' },
  { id: WATER_LILY, item: 'water_lily', name: 'Water Lily', kind: 'lily', w: 1.15, h: 0.1, flat: true, color: 0x6ea363, from: 'Picked from still water' },
  { id: DRY_BUSH, item: 'dry_bush', name: 'Dry Bush', kind: 'drybush', w: 1.15, h: 0.8, color: 0xa88a5a, from: 'Picked in the desert' },
  { id: PRICKLY_PEAR, item: 'prickly_pear', name: 'Prickly Pear', kind: 'pear', w: 1.35, h: 1.4, color: 0x7da468, from: 'Picked in the desert and on the south coast' },
  { id: ALOE, item: 'aloe', name: 'Aloe', kind: 'aloe', w: 1.1, h: 1.3, color: 0xe0703c, from: 'Picked in the desert' },
  { id: BRAMBLE, item: 'bramble', name: 'Bramble', kind: 'bramble', w: 1.4, h: 0.9, color: 0x557a48, from: 'Picked in dark woods' },
  { id: GENTIAN, item: 'gentian', name: 'Mountain Gentian', kind: 'gentian', w: 0.95, h: 0.5, color: 0x3f62c8, from: 'Picked high on the mountains' },
  { id: COTTON_GRASS, item: 'cotton_grass', name: 'Cotton Grass', kind: 'cotton', w: 1, h: 0.95, color: 0xf1ede0, from: 'Picked in marshes and on wet slopes' },
  { id: RED_PUFF, item: 'red_puffball', name: 'Red Puffball', kind: 'redpuff', w: 0.95, h: 0.7, color: 0xd2606a, drops: 'spores_red', from: 'Grows in a Mushroom Wood. Broken, it gives Red Mushroom Spores' },
  { id: LILAC_PUFF, item: 'lilac_puffball', name: 'Lilac Puffball', kind: 'lilacpuff', w: 0.95, h: 0.7, color: 0xb490dc, drops: 'spores_lilac', from: 'Grows in a Mushroom Wood. Broken, it gives Lilac Mushroom Spores' },
  { id: PALE_PUFF, item: 'pale_puffball', name: 'Pale Puffball', kind: 'palepuff', w: 0.95, h: 0.7, color: 0xeadfc6, drops: 'spores_pale', from: 'Grows in a Mushroom Wood. Broken, it gives Pale Mushroom Spores' },
];

/** Every trunk and every kind of leaf, the old ones first. */
export const TRUNK_IDS = [4, 41, 43, 632, CORK_TRUNK, CORK_BARK, PINE_LOG, PALM_LOG];
export const LEAF_IDS = [5, 42, 44, 517, CORK_LEAVES, OLIVE_LEAVES, PINE_NEEDLES, PALM_FRONDS, WILLOW_LEAVES, RUSSET_LEAVES];
export const PLANT_AT = new Map(WILD_PLANTS.map((p) => [p.id, p]));
export const isWildPlant = (id) => (id >= FERN && id <= COTTON_GRASS) || (id >= RED_PUFF && id <= PALE_PUFF);
