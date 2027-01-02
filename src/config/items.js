import { GIANTS } from './fish.js';
import { WANTED, headOf } from './board.js';
import { WILD_BLOCKS, WILD_PLANTS } from './wildLand.js';
import { BLOCKS, BLOCKS_BY_ID, WOOD_FURNITURE } from './blocks.js';
import { CROPS, cropBaseOf } from './crops.js';
import { FRUIT_PLANTS, OLD_PLANTS, POT_BLOCK, plantBlock } from './fruitPlants.js';
import { ARMOUR_PIECES, BACKPACKS, SHIELDS } from './armour.js';
import { tieredItems } from './tiers.js';
import { UPGRADES, UPGRADABLE_SWORDS, upgradedId } from './upgrades.js';
import { POTIONS, FUTURE_POTIONS } from './potions.js';

/**
 * Item registry for Duilt.
 *
 * Everything a player can hold lives here — raw materials, tools, food. Adding
 * an item is adding an entry, the same way blocks and achievements work.
 *
 * `stackTo` belongs to the item, not the inventory: a uniform stack limit would
 * give you a slot holding five hundred axes. Bulk material stacks deep, finished
 * goods shallow, tools not at all.
 *
 * `block` links an item to the block it places, so "wood" in your bag and
 * "wood" in the world are the same substance. Items without one are things you
 * carry but cannot build with.
 *
 * `durability` marks a tool: it wears with use and can be repaired rather than
 * re-made, because re-crafting the same pickaxe for the ninth time is the
 * definition of tedious.
 */

export const STACK_BULK = 500;
export const STACK_GOODS = 100;
export const STACK_FOOD = 50;
export const STACK_TOOL = 1;

// Colours here mirror the block registry's pastel set exactly where an item
// places or comes from a block — a bag full of dirt should look like the
// ground it came from — with the same tool-only items (below) pastelised on
// their own since they have no block to match.
export const ITEMS = [
  { id: 'bleach_bucket', name: 'Wash Tub', kind: 'refined', stackTo: 1, color: 0xdde8d7, glyph: 'bucket', block: 524, madeBy: 'Water and wood ash mixed in a bucket — place it to wash stone pale or tint it orange, and to bleach logs' },
  { id: 'planing_bench', name: 'Planing Bench', kind: 'refined', stackTo: 10, color: 0xb98a5a, glyph: 'planks', block: 527, madeBy: 'Build from planks and stone — place it and plane logs into more planks' },
  { id: 'joinery_bench', name: 'Joinery Bench', kind: 'refined', stackTo: 10, color: 0xa77b52, glyph: 'planks', block: 528, madeBy: 'Build from planks, logs and stone. Place it and join doors, trapdoors, fences, gates and chests' },
  { id: 'masons_bench', name: "Mason's Bench", kind: 'refined', stackTo: 10, color: 0x8f8a82, glyph: 'stone', block: 538, madeBy: 'Made at a Workbench from stone and planks. Place it and chisel stone into walls, slabs, stairs, pillars, chimneys and roofs' },
  { id: 'crucible', name: 'Crucible', kind: 'refined', stackTo: 10, color: 0x7a4a3a, glyph: 'stone', block: 531, madeBy: 'Made at a Workbench. Place it inside a foundry to melt ore and pour it into a mould' },
  { id: 'kiln_oven', name: 'Kiln Oven', kind: 'refined', stackTo: 10, color: 0x9a4e36, glyph: 'brick', block: 539, madeBy: 'Made at a Workbench. Place it inside a kiln to fire clay into brick and vases, and sand into glass' },
  { id: 'counter', name: "Carpenter's Table", kind: 'refined', stackTo: 10, color: 0xa87a4c, glyph: 'planks', block: 530, madeBy: 'Made by hand. Place it and make furniture on it: one saw stroke cuts the parts, then tap each into place' },
  { id: 'workbench', name: 'Workbench', kind: 'refined', stackTo: 10, color: 0x9c7348, glyph: 'planks', block: 529, madeBy: 'Made by hand. Place it anywhere and make everything from the third age on there' },
  { id: 'forge', name: 'Forge', kind: 'refined', stackTo: 10, color: 0x655367, glyph: 'stone', block: 525, madeBy: 'Build from stone and clay — place it to darken rock and forge weapons' },
  ...[
    ['carpentry_saw', 'Carpentry Saw', 'Cuts planks to length'],
    ['carpentry_chisel', 'Chisel', 'Held, Break carves stone into bricks and bricks into pillars'],
    ['carpentry_plane', 'Carpentry Plane', 'An old loose plane. Bows are planed at a placed Planing Bench now'],
    ['carpentry_mallet', 'Carpentry Mallet', 'An old loose mallet. Joints are made at a placed Joinery Bench now'],
    ['weapon_mold', 'Weapon Mold', 'Shapes a weapon before forging'],
  ].map(([id, name, madeBy]) => ({ id, name, madeBy: madeBy + ' — reusable; keep it in your bag', kind: 'tool', stackTo: 1, color: 0xb99673, glyph: 'axe', durability: null,
    // IMP-10 step 3: no longer made, so not one to collect; old bags keep it.
    // IMP-18: the plane too.
    ...(id === 'carpentry_mallet' || id === 'carpentry_plane' ? { noBook: true } : {}) })),
  // --- raw materials, gathered from the world -----------------------------
  { id: 'dirt', name: 'Dirt', kind: 'raw', stackTo: STACK_BULK, color: 0xc69972, glyph: 'dirt', block: 2, madeBy: 'Foraged from the ground' },
  { id: 'wood', name: 'Oak Log', kind: 'raw', stackTo: STACK_BULK, color: 0xcc9e72, glyph: 'log', block: 4, madeBy: 'Cut from trees' },
  { id: 'leaves', name: 'Leaves', kind: 'raw', stackTo: STACK_BULK, color: 0x82c675, glyph: 'leaf', block: 5, madeBy: 'Stripped from trees' },
  { id: 'stone', name: 'Stone', kind: 'raw', stackTo: STACK_BULK, color: 0xafafb6, glyph: 'stone', block: 3, madeBy: 'Break rock blocks, or collect Stone from a quarry' },
  // The rarer rocks underground (world/ChunkGen.js's rock layers).
  { id: 'stone_white', name: 'White Stone', kind: 'raw', stackTo: STACK_BULK, color: 0xe4e0d8, glyph: 'stone', block: 235, madeBy: 'Washed pale in a placed Wash Tub, or mined from pale rock' },
  { id: 'stone_turquoise', name: 'Turquoise Stone', kind: 'raw', stackTo: STACK_BULK, color: 0x63b5ab, glyph: 'stone', block: 236, madeBy: 'Mined from a rare blue-green seam' },
  { id: 'stone_grey', name: 'Dark Grey Stone', kind: 'raw', stackTo: STACK_BULK, color: 0x6c6b6a, glyph: 'stone', block: 238, madeBy: 'Darkened over a forge, or mined from dark rock' },
  { id: 'stone_orange', name: 'Orange Stone', kind: 'raw', stackTo: STACK_BULK, color: 0xd38d57, glyph: 'stone', block: 237, madeBy: 'Stone and clay washed in a placed Wash Tub, or mined from an orange seam' },
  { id: 'sand', name: 'Sand', kind: 'raw', stackTo: STACK_BULK, color: 0xded09f, glyph: 'sand', block: 6, madeBy: 'Dug from the riverbank' },
  { id: 'grass', name: 'Turf', kind: 'raw', stackTo: STACK_BULK, color: 0x97cc81, glyph: 'grass', block: 1, madeBy: 'Cut from the plains' },
  // What the other kinds of country are made of. Without these, digging up a
  // forest floor or a river bank would hand you nothing at all.
  { id: 'moss', name: 'Moss', kind: 'raw', stackTo: STACK_BULK, color: 0x81c271, glyph: 'moss', block: 22, madeBy: 'Lifted from a forest floor' },
  { id: 'gravel', name: 'Gravel', kind: 'raw', stackTo: STACK_BULK, color: 0xbbb6ae, glyph: 'gravel', block: 23, madeBy: 'Dig gravel deposits, or grind stone at a stone mill' },
  { id: 'clay', name: 'Clay', kind: 'raw', stackTo: STACK_BULK, color: 0xb39882, glyph: 'clay', block: 24, madeBy: 'Dug from wetland ground, or washed from dirt by a river' },
  // The two extra forests' own wood, and the tall mountain's own hazards —
  // added alongside the terrain overhaul. Same shape as Wood/Leaves above:
  // gathered, not crafted, which is why they carry no recipe (see
  // shapes.test.mjs's NATURAL set).
  { id: 'white_wood', name: 'White Log', kind: 'raw', stackTo: STACK_BULK, color: 0xe8e0d0, glyph: 'log', block: 41, madeBy: 'Cut from birch trees' },
  { id: 'white_leaves', name: 'White Leaves', kind: 'raw', stackTo: STACK_BULK, color: 0xd7e3ab, glyph: 'leaf', block: 42, madeBy: 'Stripped from birch trees' },
  { id: 'pink_leaves', name: 'Pink Leaves', kind: 'raw', stackTo: STACK_BULK, color: 0xf7cddc, glyph: 'leaf', block: 517, madeBy: 'Gathered from pink-blossomed birch trees' },
  { id: 'dark_wood', name: 'Dark Log', kind: 'raw', stackTo: STACK_BULK, color: 0x6b4a3a, glyph: 'log', block: 43, madeBy: 'Cut from the dark forest' },
  { id: 'dark_leaves', name: 'Dark Leaves', kind: 'raw', stackTo: STACK_BULK, color: 0x4a7a52, glyph: 'leaf', block: 44, madeBy: 'Stripped from the dark forest' },
  { id: 'lava', name: 'Lava', kind: 'raw', stackTo: STACK_GOODS, color: 0xe8672c, glyph: 'water', block: 45, madeBy: 'Scooped from a cavern' },
  { id: 'dark_moss', name: 'Dark Moss', kind: 'raw', stackTo: STACK_BULK, color: 0x4a6045, glyph: 'moss', block: 46, madeBy: 'Lifted from the dark forest floor' },
  { id: 'forest_floor', name: 'Forest Floor', kind: 'raw', stackTo: STACK_BULK, color: 0x8a7a48, glyph: 'moss', block: 147, madeBy: 'Raked up in a giant grove' },

  // --- worked materials ----------------------------------------------------
  { id: 'planks', name: 'Oak Planks', kind: 'refined', stackTo: STACK_BULK, color: 0xd1b38c, glyph: 'planks', block: 7, madeBy: 'Sawn from oak logs' },
  { id: 'farmland', name: 'Turned Soil', kind: 'refined', stackTo: STACK_BULK, color: 0xc4986c, glyph: 'farmland', block: 21, madeBy: 'Dirt broken up for planting' },
  { id: 'compost_bin', name: 'Compost Bin', kind: 'refined', stackTo: STACK_GOODS, color: 0x76523b, glyph: 'moss', block: 520, madeBy: 'Built from planks and leaves' },
  { id: 'compost', name: 'Compost', kind: 'refined', stackTo: STACK_GOODS, color: 0x5c4030, glyph: 'moss', madeBy: 'Leaves and seeds mixed at a compost bin — use on a crop or add to a farm to move growing crops ahead one stage' },

  // --- what the quarry, kiln and mine give back ----------------------------
  { id: 'cobblestone', name: 'Cobblestone', kind: 'raw', stackTo: STACK_BULK, color: 0xc8c6c2, glyph: 'cobble', block: 8, madeBy: 'Split Stone into Cobblestone at a stone mill' },
  { id: 'brick', name: 'Brick', kind: 'refined', stackTo: STACK_BULK, color: 0xd1887a, glyph: 'brick', block: 9, madeBy: 'Fired from clay in a Kiln Oven. A kiln also gives one every 4 hours' },
  { id: 'glass', name: 'Glass', kind: 'refined', stackTo: STACK_BULK, color: 0xb9dce8, glyph: 'pane', block: 10, madeBy: 'Fired from sand in a Kiln Oven. A kiln also gives one every 4 hours' },
  { id: 'marble', name: 'Marble', kind: 'refined', stackTo: STACK_BULK, color: 0xe3dbc8, glyph: 'marble', block: 17, madeBy: "Dress Stone into Marble at a Mason's Bench" },
  // Owner, 15 November: "There should be a gold ingot ... Tools and armour
  // should be made with gold ingots. We should have iron blocks too." The
  // item every recipe, chest and trader calls `gold` is the ingot; the block
  // is made from four of them, and gives them back.
  { id: 'gold', name: 'Gold Ingot', kind: 'refined', stackTo: STACK_GOODS, color: 0xf9d040, glyph: 'gold', madeBy: 'Smelted from gold ore at a foundry. A mine brings the ore up from its third level' },
  { id: 'gold_block', name: 'Gold Block', kind: 'refined', stackTo: STACK_BULK, color: 0xf9d040, glyph: 'gold', block: 13, madeBy: 'Four gold ingots at a Workbench' },
  { id: 'diamond_block', name: 'Diamond Block', kind: 'refined', stackTo: STACK_BULK, color: 0x8fe3ee, glyph: 'crystal', block: 700, madeBy: 'Four diamonds at a Workbench, or out of a goblin town\'s bunker, if you dare' },
  { id: 'iron_block', name: 'Iron Block', kind: 'refined', stackTo: STACK_BULK, color: 0xc7c7cd, glyph: 'gold', block: 532, madeBy: 'Four iron ingots at a Workbench' },
  { id: 'torch', name: 'Torch', kind: 'refined', stackTo: STACK_GOODS, color: 0xffb347, glyph: 'lantern', block: 533, madeBy: 'A stick of oak with coal at its head. A quarry digs coal' },

  // --- growing things ------------------------------------------------------
  // Each crop's own seeds come up as that crop — see config/crops.js. There
  // were Mixed Seeds too, which came up as anything; backlog batch 2: no
  // mixed seeds. Old bags' come back as carrot seeds (LEGACY_ITEMS).
  ...CROPS.map((c) => ({
    id: `seeds_${c.kind}`, name: `${c.name} Seeds`, kind: 'raw', stackTo: STACK_GOODS, color: c.crop, glyph: 'seeds',
    block: cropBaseOf(c), madeBy: `Saved from a ripe ${c.name.toLowerCase()}`,
  })),
  // FRUIT-3: fruit seeds go in a Plant Pot, never in the ground (duilt/FruitPlants.js).
  { id: 'plant_pot', name: 'Plant Pot', kind: 'refined', stackTo: 20, color: 0xb85f3c, glyph: 'bucket', block: POT_BLOCK, madeBy: 'Made at a Workbench from clay. Place it, then put a fruit seed in it' },
  ...FRUIT_PLANTS.map((p) => ({
    id: p.seed, name: `${p.name.replace(/ (Tree|Vine|Bush)$/, '')} Seeds`, kind: 'raw', stackTo: STACK_GOODS, color: p.crop, glyph: 'seeds',
    block: plantBlock(p.kind, 'sprout'), madeBy: `Plant it in a Plant Pot: ${/^[AEIOU]/.test(p.name) ? 'an' : 'a'} ${p.name.toLowerCase()} in 6 stages over ${p.days} days, with fruit to pick from stage 2`,
  })),
  // UNDER-4: only in old chests under the ground, so not in the collection book until there are some.
  ...OLD_PLANTS.map((p) => ({
    id: p.seed, name: p.seedName, kind: 'raw', stackTo: STACK_GOODS, color: p.crop, glyph: 'seeds', noBook: true,
    block: plantBlock(p.kind, 'sprout'), madeBy: 'Found in old chests deep under the ground, and now and then in a Zing you pick. Plant it in a Plant Pot',
  })),
  { id: 'sapling', name: 'Sapling', kind: 'raw', stackTo: STACK_GOODS, color: 0x9fcd8b, glyph: 'sprout', block: 20, madeBy: 'Craft from Leaves, or find when breaking leaves — place on soil to grow a tree' },

  // --- food. All of it goes bad in 3 to 7 game days (config/food.js) ------
  // FOOD-1: what food becomes when its time is up. Not food: nobody eats it. It composts a farm.
  { id: 'rotten_food', name: 'Rotten Food', kind: 'raw', stackTo: STACK_GOODS, color: 0x6b5a3a, glyph: 'moss', noBook: true, madeBy: 'Food left too long. Not to be eaten. Two make one compost on a farm' },
  // FRUIT-1: four fruits. The generic Fruit became the apple (LEGACY_ITEMS).
  { id: 'apple', name: 'Apple', kind: 'food', stackTo: STACK_FOOD, color: 0xd4584f, glyph: 'fruit', feeds: 8, madeBy: 'Picked from a forest, or grown on an apple tree in a pot' },
  { id: 'grape', name: 'Grapes', kind: 'food', stackTo: STACK_FOOD, color: 0x7b4a9c, glyph: 'grape', feeds: 8, madeBy: 'Picked from a grape vine in a pot' },
  { id: 'raspberry', name: 'Raspberries', kind: 'food', stackTo: STACK_FOOD, color: 0xc2305a, glyph: 'berry', feeds: 8, madeBy: 'Picked from a raspberry bush in a pot' },
  { id: 'zing', name: 'Zing', kind: 'food', stackTo: STACK_FOOD, color: 0x5a35b0, glyph: 'fruit', feeds: 6, seesDark: 120, noBook: true,
    madeBy: 'Picked from a Zing bush in a pot, grown from Old Seeds. Eat one and you see in the dark for 2 minutes' },
  { id: 'passion_fruit', name: 'Passion Fruit', kind: 'food', stackTo: STACK_FOOD, color: 0x8a4a86, glyph: 'passion', feeds: 8, madeBy: 'Picked from a passion fruit vine in a pot' },
  // FRUIT-2: oak leaves drop these. Barely a snack.
  { id: 'acorn', name: 'Acorn', kind: 'food', lastResort: true, stackTo: STACK_FOOD, color: 0xa87a45, glyph: 'acorn', feeds: 1, madeBy: 'Dropped by oak leaves' },
  // FRUIT-5: roots, a second harvest from three crops. Potion ingredients to come.
  { id: 'broccoli_root', name: 'Broccoli Root', kind: 'raw', stackTo: STACK_GOODS, color: 0xb9a77c, glyph: 'root', madeBy: 'Dug up with a broccoli harvest. A potion ingredient' },
  { id: 'carrot_root', name: 'Carrot Root', kind: 'raw', stackTo: STACK_GOODS, color: 0xd9a05a, glyph: 'root', madeBy: 'Dug up with a carrot harvest. A potion ingredient' },
  { id: 'lettuce_root', name: 'Lettuce Root', kind: 'raw', stackTo: STACK_GOODS, color: 0xd8d2a4, glyph: 'root', madeBy: 'Dug up with a lettuce harvest. A potion ingredient' },
  // The farm's crops. Carrots are the vegetables the game always had — the
  // id stays so everything that already made or used them still does.
  { id: 'vegetables', name: 'Carrots', kind: 'food', stackTo: STACK_FOOD, color: 0xe8873a, glyph: 'vegetable', feeds: 10, madeBy: 'Harvested from a farm' },
  { id: 'coffee_beans', name: 'Coffee Beans', kind: 'raw', stackTo: STACK_GOODS, color: 0xb8362e, glyph: 'seeds', madeBy: 'Picked from a coffee plant. Brew them into coffee at a workshop' },
  { id: 'potato', name: 'Potatoes', kind: 'food', stackTo: STACK_FOOD, color: 0xc9a46c, glyph: 'vegetable', feeds: 6, madeBy: 'Dug from a farm' },
  { id: 'cabbage', name: 'Cabbage', kind: 'food', stackTo: STACK_FOOD, color: 0xa9cf86, glyph: 'vegetable', feeds: 7, madeBy: 'Cut from a farm' },
  { id: 'lettuce', name: 'Lettuce', kind: 'food', stackTo: STACK_FOOD, color: 0xb6de86, glyph: 'vegetable', feeds: 5, madeBy: 'Picked from a farm' },
  { id: 'pepper', name: 'Peppers', kind: 'food', stackTo: STACK_FOOD, color: 0xd84a3c, glyph: 'vegetable', feeds: 6, madeBy: 'Picked from a farm' },
  { id: 'zucchini', name: 'Zucchini', kind: 'food', stackTo: STACK_FOOD, color: 0x3f7a35, glyph: 'vegetable', feeds: 6, madeBy: 'Cut from a farm' },
  { id: 'broccoli', name: 'Broccoli', kind: 'food', stackTo: STACK_FOOD, color: 0x3e7b3c, glyph: 'vegetable', feeds: 7, madeBy: 'Cut from a farm' },
  // Hunted. Raw is barely worth eating on purpose: the fire is what makes
  // meat worth the chase — see the cauldron_cooked_meat recipe.
  { id: 'raw_meat', name: 'Raw Meat', kind: 'food', stackTo: STACK_FOOD, color: 0xd98b85, glyph: 'meat', feeds: 4, madeBy: 'Dropped by hunted animals and produced by occupied pens — cook it with Wood for a better meal' },
  { id: 'cooked_meat', name: 'Cooked Meat', kind: 'food', stackTo: STACK_FOOD, color: 0xb7825c, glyph: 'meat', feeds: 28, madeBy: 'Raw meat cooked in a Cauldron' },

  // --- what animals leave behind -------------------------------------------
  { id: 'hide', name: 'Hide', kind: 'raw', stackTo: STACK_GOODS, color: 0xb99372, glyph: 'hide', madeBy: 'Hunted from deer, boar, goats and cows. Tan it into leather at a Tanning Vat' },
  { id: 'wool', name: 'Wool', kind: 'raw', stackTo: STACK_GOODS, color: 0xefebe2, glyph: 'wool', madeBy: 'Hunted from sheep' },
  { id: 'egg', name: 'Egg', kind: 'food', stackTo: STACK_FOOD, color: 0xf2e6cf, glyph: 'egg', feeds: 4, madeBy: 'Laid by hens in a pen' },
  { id: 'milk', name: 'Milk', kind: 'food', stackTo: STACK_FOOD, color: 0xf4f1ea, glyph: 'milk', feeds: 8, madeBy: 'From cows in a pen' },
  // From Sky Cows alone (config/mobs.js): each has one use.
  { id: 'sky_milk', name: 'Sky Milk', kind: 'drink', stackTo: 10, color: 0xe4f6f6, glyph: 'milk', boost: 'sky_milk', madeBy: 'From Sky Cows, on the Sky Plains and in the Sky Kingdom. Drink it and no fall hurts you for two minutes' },
  { id: 'cloud_hide', name: 'Cloud Hide', kind: 'raw', stackTo: STACK_GOODS, color: 0xeef2fb, glyph: 'hide', madeBy: 'From Sky Cows, on the Sky Plains and in the Sky Kingdom. For Cloud Boots' },
  { id: 'sky_crystal', name: 'Sky Crystal', kind: 'raw', stackTo: STACK_GOODS, color: 0x5fd3c8, glyph: 'crystal', block: 636, madeBy: 'Left by about one Sky Cow in four. Set it down and it glows a soft teal' },
  { id: 'feather', name: 'Feather', kind: 'raw', stackTo: STACK_GOODS, color: 0xe9e4da, glyph: 'feather', madeBy: 'Hunted from chickens' },

  // --- tools. One per slot, and they wear ---------------------------------
  //
  // `effectiveness` is what a tool is actually for: keyed by the material a
  // block declares in config/blocks.js, each entry is 'fast', 'slow' or
  // 'impossible'. A material a tool doesn't mention is 'normal' — the same
  // pace as bare hands, neither helped nor hurt. Bare hands themselves are
  // never in this table at all, because they're never gated: hold nothing
  // and everything breaks at the one baseline pace, an axe or a pickaxe only
  // ever making some of it faster, never anything impossible. See
  // TOOL_EFFECTIVENESS and Game.js's breakDelayFor.
  {
    id: 'axe', name: 'Stone Axe', kind: 'tool', stackTo: STACK_TOOL, color: 0xafafb7, glyph: 'axe',
    durability: 120, madeBy: 'Crafted from wood and stone', unlocks: 'Cutting trees quickly',
    damage: 3, // how hard it hits an animal; bare hands are 1 — see Game.hitMob
    effectiveness: { wood: 'fast', plant: 'fast', dirt: 'slow', stone: 'impossible' },
  },
  {
    id: 'hoe', name: 'Stone Hoe', kind: 'tool', stackTo: STACK_TOOL, color: 0xafafb7, glyph: 'hoe',
    durability: 120, madeBy: 'Crafted from wood and stone', unlocks: 'Tap turf or dirt to turn the soil for seeds',
    damage: 2,
    effectiveness: { dirt: 'slow', wood: 'slow', plant: 'slow', stone: 'slow' },
  },
  {
    id: 'pickaxe', name: 'Stone Pickaxe', kind: 'tool', stackTo: STACK_TOOL, color: 0xafafb7, glyph: 'pickaxe',
    durability: 120, madeBy: 'Crafted from wood and stone', unlocks: 'Mining stone quickly',
    damage: 2,
    effectiveness: { stone: 'fast', wood: 'slow', plant: 'slow', dirt: 'slow' },
  },
  {
    id: 'shovel', name: 'Stone Shovel', kind: 'tool', stackTo: STACK_TOOL, color: 0xb5b5bd, glyph: 'shovel',
    durability: 120, madeBy: 'Crafted from wood and stone', unlocks: 'Digging dirt and sand quickly',
    damage: 2,
    effectiveness: { dirt: 'fast', wood: 'slow', plant: 'slow', stone: 'slow' },
  },
  // TOOL-1: the hammer the forge and the Joinery Bench ask for. Stone like the
  // stone axe (120 uses); iron lasts 300 like the iron axe and shortens a stroke
  // to 0.7. One use is spent for each batch made (duilt/BenchWork.js).
  {
    id: 'hammer_stone', name: 'Stone Hammer', kind: 'tool', stackTo: STACK_TOOL, color: 0xafafb7, glyph: 'hammer',
    durability: 120, madeBy: 'Crafted from wood and stone', unlocks: 'Working at the forge and the joinery bench',
    damage: 2,
  },
  {
    id: 'hammer_iron', name: 'Iron Hammer', kind: 'tool', stackTo: STACK_TOOL, color: 0xc9ced6, glyph: 'hammer',
    durability: 300, madeBy: 'Crafted at the bench from iron', unlocks: 'Working the forge and the joinery bench faster',
    damage: 3,
  },
  {
    id: 'bucket', name: 'Bucket', kind: 'tool', stackTo: STACK_TOOL, color: 0xb5bec3, glyph: 'bucket',
    durability: null, madeBy: 'Crafted from wood', unlocks: 'Carrying water',
    holds: 'water',
  },
  {
    id: 'bucket_water', name: 'Bucket of Water', kind: 'tool', stackTo: STACK_TOOL, color: 0x7fa5d5, glyph: 'bucketFull',
    durability: null, madeBy: 'Filled at a river', unlocks: 'Pouring water where you need it. On lava it makes Obsidian',
  },

  // --- swords (Phase 6b) -----------------------------------------------------
  //
  // Chosen directly: wood, stone and iron, made at the bench, each hitting
  // harder than the last. Any tool hits; these are the ones made for it.
  // A bandit has 12 points: four blows of wood, two of stone or iron.
  {
    id: 'sword_wood', name: 'Wooden Sword', kind: 'tool', stackTo: STACK_TOOL, color: 0xcbaa8a, glyph: 'sword',
    durability: 100, madeBy: 'Crafted at the bench', unlocks: 'Fighting bandits',
    damage: 4, weapon: true,
    effectiveness: { plant: 'fast' },
  },
  {
    id: 'sword_stone', name: 'Stone Sword', kind: 'tool', stackTo: STACK_TOOL, color: 0xafafb7, glyph: 'sword',
    durability: 160, madeBy: 'Crafted at the bench', unlocks: 'Fighting bandits',
    damage: 6, weapon: true,
    effectiveness: { plant: 'fast' },
  },
  {
    id: 'sword_iron', name: 'Iron Sword', kind: 'tool', stackTo: STACK_TOOL, color: 0xc9ced6, glyph: 'sword',
    durability: 300, madeBy: 'Crafted at the bench from iron', unlocks: 'Fighting bandits',
    damage: 9, weapon: true,
    effectiveness: { plant: 'fast' },
  },

  // --- the bow (asked for directly) ------------------------------------------
  //
  // "Arrow is made from string, which should come from fiber from hemp that
  // is planted in the wild. Traders will allow to trade for this." Hemp
  // fibre spun into string; string and planks into a bow and its arrows.
  // With the bow in hand, Break looses an arrow (Game.shootBow).
  { id: 'hemp_fibre', name: 'Hemp Fibre', kind: 'raw', stackTo: STACK_BULK, color: 0xc9b98a, glyph: 'fibre', madeBy: 'Picked from ripe hemp' },
  { id: 'spinning_wheel', name: 'Spinning Wheel', kind: 'refined', stackTo: 10, color: 0xa87a4c, glyph: 'string', block: 534, madeBy: 'Made by hand from oak planks and a log. Place it and spin hemp, wool or cotton into string' },
  { id: 'dragon_scale', name: 'Dragon Scale', kind: 'raw', stackTo: STACK_GOODS, color: 0x8a2a3a, glyph: 'crystal', block: 535, madeBy: 'Shed by a dragon. Break it where it lies to pick it up' },
  { id: 'dragon_claw', name: 'Dragon Claw', kind: 'raw', stackTo: STACK_GOODS, color: 0xe6dcc0, glyph: 'crystal', block: 536, madeBy: 'Shed by a dragon. Break it where it lies to pick it up' },
  { id: 'egg_dragon', name: 'Dragon Egg', kind: 'raw', stackTo: STACK_GOODS, color: 0x8a2a3a, glyph: 'egg', block: 537,
    madeBy: 'Lying in a dragon\'s nest. Set it down and it hatches in two days: a young dragon, yours, that flies with you and burns what comes for you' },
  { id: 'dragon_relic', name: 'Dragon Relic', kind: 'raw', stackTo: STACK_GOODS, color: 0xf3cf6a, glyph: 'gold', madeBy: 'Kept in a dragon\'s hoard. Its story is in the Lore book' },
  { id: 'dragon_axe', name: 'Dragon Axe', kind: 'tool', stackTo: 1, color: 0x8a2a3a, glyph: 'axe', durability: 4000, damage: 9,
    effectiveness: { wood: 'fast', plant: 'fast', dirt: 'normal', stone: 'normal' },
    madeBy: 'Dragon scales and claws on a diamond edge. One blow fells anything but a god; held, you heal without eating' },
  { id: 'string', name: 'String', kind: 'refined', stackTo: STACK_BULK, color: 0xe6dcc0, glyph: 'string', madeBy: 'Hemp, wool or cotton, spun at a Spinning Wheel' },
  { id: 'arrow', name: 'Arrow', kind: 'refined', stackTo: STACK_BULK, color: 0xb08a5a, glyph: 'arrow', madeBy: 'Planks and string, at the bench — the bow shoots them' },
  {
    id: 'bow', name: 'Bow', kind: 'tool', stackTo: STACK_TOOL, color: 0x9a6c40, glyph: 'bow',
    durability: 200, madeBy: 'Planks and string, at the bench', unlocks: 'Hunting and fighting from a distance',
    weapon: true, ranged: true,
  },

  // --- building tools -------------------------------------------------------
  //
  // Clearing a hillside and mirroring a wall were buttons that were simply
  // there, in a game whose whole shape is that you make the thing before you
  // can use it. They are made now, like the axe, and the button appears when
  // you own one.
  {
    id: 'pry_bar', name: 'Pry bar', kind: 'tool', stackTo: STACK_TOOL, color: 0xc6a984, glyph: 'clear',
    durability: null, madeBy: 'Crafted at the bench', unlocks: 'Clearing a lot of blocks at once',
    grants: 'clear', noBook: true, // Creative's bag only (backlog batch 2) — not one to collect
  },
  {
    id: 'chalk_line', name: 'Chalk line', kind: 'tool', stackTo: STACK_TOOL, color: 0xddd3bd, glyph: 'symmetry',
    durability: null, madeBy: 'Crafted at the bench', unlocks: 'Mirroring what you place',
    grants: 'mirror', noBook: true,
  },

  // --- the cart: use it on a horse you've tamed, and it pulls it — forty
  // slots on wheels, and something to ride (see Game.hitchCart) ----------
  {
    id: 'cart', name: 'Cart', kind: 'tool', stackTo: STACK_TOOL, color: 0xa77b4f, glyph: 'cart',
    durability: null, madeBy: 'Built from planks and wood', unlocks: 'Carrying forty slots on a horse',
  },

  // --- the flying machine (asked for directly: "a flying machine that
  // should fly with front and space to go up, left and right to move, this
  // is a wooden plane da Vinci style") -----------------------------------
  //
  // Renamed the Plainer, and worn on the body like a breastplate rather
  // than set down (asked for directly: "the one we have now should be
  // called plainer ... Plainer should be held as chest plate instead of
  // placed"). Its id stays, so a save keeps it. It glides, and only glides
  // (asked for directly: "Flying machine should be a plainer and should not
  // fly with fly button, that's for the helix"): step off somewhere high and
  // its wings bring you down, faster across than you run — see
  // Game.wireFlight.
  {
    id: 'flying_machine', name: 'Plainer', kind: 'gear', stackTo: STACK_TOOL, color: 0xc49360, glyph: 'glider',
    wears: 'body', madeBy: 'Built at a workshop from planks and wool', unlocks: 'Wear it to glide down from somewhere high',
    flies: true,
  },
  // The Helix (asked for directly: "a diff flying machine called helix ...
  // similar to fly mode in creative"): a helicopter you set down and climb
  // into, and fly as Creative flies — hover, up, down, any way you look.
  {
    id: 'helix', name: 'Helix', kind: 'tool', stackTo: STACK_TOOL, color: 0xc8402e, glyph: 'helix',
    durability: null, madeBy: 'Built at an engineering centre from iron, glass and planks', unlocks: 'Set it down and fly it',
  },
  // UNDER-7: digs a tunnel by itself (duilt/Drills.js). The first one lies in a goblin vault.
  {
    id: 'mining_drill', name: 'Mining Drill', kind: 'tool', stackTo: STACK_TOOL, color: 0xc9a04a, glyph: 'drill',
    durability: null, madeBy: 'The first lies in a goblin vault. After that, built at an engineering centre', unlocks: 'Set it down, feed it coal, and it digs a tunnel by itself',
  },

  // --- Phase 4: light, half-height shapes, furniture -----------------------
  { id: 'roof_brick', name: 'Brick Roof Tiles', kind: 'refined', stackTo: STACK_BULK, color: 0xc9765c, glyph: 'rooftile', block: 86, madeBy: 'Fired from brick into curved tiles' },
  { id: 'roof_stone', name: 'Stone Roof Tiles', kind: 'refined', stackTo: STACK_BULK, color: 0x8e93a0, glyph: 'rooftile', block: 101, madeBy: 'Split from stone into slates' },
  // The storybook look (blocks.js, ROOF_MATERIALS and CAP_RED on).
  { id: 'roof_teal', name: 'Teal Roof Tiles', kind: 'refined', stackTo: STACK_BULK, color: 0x3f9a92, glyph: 'rooftile', block: 460, madeBy: 'Slates stained teal with crushed leaves' },
  { id: 'roof_mint', name: 'Mint Roof Tiles', kind: 'refined', stackTo: STACK_BULK, color: 0x8fd1b0, glyph: 'rooftile', block: 475, madeBy: 'Slates stained mint: leaves, and sand to pale them' },
  { id: 'roof_lilac', name: 'Lilac Roof Tiles', kind: 'refined', stackTo: STACK_BULK, color: 0x9f86d6, glyph: 'rooftile', block: 490, madeBy: 'Slates stained lilac with blossom' },
  { id: 'cap_red', name: 'Red Mushroom Cap', kind: 'refined', stackTo: STACK_BULK, color: 0xd2484f, glyph: 'mushroom', block: 505, madeBy: 'Pressed from dried red mushrooms at the workbench' },
  { id: 'cap_lilac', name: 'Lilac Mushroom Cap', kind: 'refined', stackTo: STACK_BULK, color: 0xa178d0, glyph: 'mushroom', block: 506, madeBy: 'Pressed from dried lilac mushrooms at the workbench' },
  { id: 'cap_pale', name: 'Pale Mushroom Cap', kind: 'refined', stackTo: STACK_BULK, color: 0xe6d6b8, glyph: 'mushroom', block: 516, madeBy: 'Pressed from dried pale mushrooms at the workbench' },
  { id: 'mushroom_stem', name: 'Mushroom Stem', kind: 'refined', stackTo: STACK_BULK, color: 0xefe4cf, glyph: 'log', block: 507, madeBy: 'Mushroom flour pressed into a pale stalk' },
  { id: 'glass_stained', name: 'Stained Glass', kind: 'refined', stackTo: STACK_BULK, color: 0xd99a6a, glyph: 'pane', block: 508, madeBy: 'Glass in pieces of colour, leaded together at a workshop' },
  { id: 'vines', name: 'Hanging Vines', kind: 'refined', stackTo: STACK_BULK, color: 0x5e9a5a, glyph: 'leaf', block: 509, madeBy: 'Twisted from leaves. Hangs from whatever is above it' },
  { id: 'wisteria', name: 'Wisteria', kind: 'refined', stackTo: STACK_BULK, color: 0xb48ae0, glyph: 'leaf', block: 510, madeBy: 'Gathered from blossom. Hangs from whatever is above it' },
  { id: 'fairy_lights', name: 'Fairy Lights', kind: 'refined', stackTo: STACK_BULK, color: 0xffe2a8, glyph: 'lantern', block: 511, madeBy: 'Little glass bulbs on a string, made at a workshop' },
  { id: 'trim_curl', name: 'Curled Trim', kind: 'refined', stackTo: STACK_BULK, color: 0xa0784e, glyph: 'planks', block: 512, madeBy: 'A plank steamed into a curl, for a gable\'s tip or the end of an eave' },
  { id: 'chandelier', name: 'Chandelier', kind: 'refined', stackTo: STACK_GOODS, color: 0x5d5552, glyph: 'chandelier', block: 85, madeBy: 'Wrought from iron and hung with candles' },
  { id: 'lantern', name: 'Lantern', kind: 'refined', stackTo: STACK_GOODS, color: 0xffd27a, glyph: 'lantern', block: 26, madeBy: 'Planks with a stone shade, made by hand' },
  { id: 'slab_stone', name: 'Stone Slab', kind: 'refined', stackTo: STACK_BULK, color: 0xafafb6, glyph: 'slab', block: 27, madeBy: 'Split from cut stone' },
  { id: 'slab_plank', name: 'Plank Slab', kind: 'refined', stackTo: STACK_BULK, color: 0xd1b38c, glyph: 'slab', block: 28, madeBy: 'Sawn thin from planks' },
  { id: 'stairs_stone', name: 'Stone Stairs', kind: 'refined', stackTo: STACK_BULK, color: 0xafafb6, glyph: 'stair', block: 29, madeBy: 'Cut into steps from stone' },
  { id: 'fence', name: 'Fence', kind: 'refined', stackTo: STACK_BULK, color: 0xc9a67c, glyph: 'fence', block: 47, madeBy: 'Knocked together from planks' },
  { id: 'gate', name: 'Gate', kind: 'refined', stackTo: STACK_GOODS, color: 0xa9825a, glyph: 'gate', block: 48, madeBy: 'Hung from planks — you pass, animals don\'t' },
  // --- Phase 7a: the decorative pack ----------------------------------------
  { id: 'dark_stone', name: 'Dark Stone', kind: 'refined', stackTo: STACK_BULK, color: 0x4f4b57, glyph: 'stone', block: 156, madeBy: 'Stone darkened over a dark-wood fire' },
  { id: 'dark_brick', name: 'Dark Brick', kind: 'refined', stackTo: STACK_BULK, color: 0x5c4b52, glyph: 'brick', block: 157, madeBy: 'Brick darkened over a dark-wood fire' },
  { id: 'sky_marble', name: 'Sky Marble', kind: 'refined', stackTo: STACK_BULK, color: 0xe8eef8, glyph: 'marble', block: 158, madeBy: 'Marble polished with powdered glass' },
  { id: 'gold_trim', name: 'Gold Trim', kind: 'refined', stackTo: STACK_BULK, color: 0xf7cf3c, glyph: 'trim', block: 159, madeBy: 'Stone banded with gold' },
  // Calçada portuguesa (playtest, P9).
  { id: 'calcada', name: 'Calçada', kind: 'refined', stackTo: STACK_BULK, color: 0xf1ede2, glyph: 'calcada', block: 209, madeBy: 'Limestone knapped into little setts' },
  { id: 'calcada_dark', name: 'Dark Calçada', kind: 'refined', stackTo: STACK_BULK, color: 0x45434a, glyph: 'calcada', block: 210, madeBy: 'Dark stone knapped into little setts' },
  { id: 'calcada_wave', name: 'Calçada Wave', kind: 'refined', stackTo: STACK_BULK, color: 0xf1ede2, glyph: 'calcada_wave', block: 211, madeBy: 'White and dark setts, laid in a wave' },
  { id: 'timber_frame', name: 'Timber Frame', kind: 'refined', stackTo: STACK_BULK, color: 0xf0e6cf, glyph: 'timber', block: 160, madeBy: 'Clay plaster set between planks' },
  { id: 'wall_cobble', name: 'Cobblestone Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xc8c6c2, glyph: 'wall', block: 161, madeBy: 'Laid from cobblestone — joins up like a fence' },
  { id: 'wall_stone', name: 'Stone Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xafafb6, glyph: 'wall', block: 162, madeBy: 'Laid from stone — joins up like a fence' },
  { id: 'wall_brick', name: 'Brick Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xd1887a, glyph: 'wall', block: 163, madeBy: 'Laid from brick — joins up like a fence' },
  { id: 'wall_dark', name: 'Dark Stone Wall', kind: 'refined', stackTo: STACK_BULK, color: 0x4f4b57, glyph: 'wall', block: 164, madeBy: 'Laid from dark stone — joins up like a fence' },
  { id: 'pillar_stone', name: 'Stone Pillar', kind: 'refined', stackTo: STACK_BULK, color: 0xc4c4ca, glyph: 'pillar', block: 165, madeBy: 'Turned from stone — stack them into a column' },
  { id: 'pillar_marble', name: 'Marble Pillar', kind: 'refined', stackTo: STACK_BULK, color: 0xe3dbc8, glyph: 'pillar', block: 166, madeBy: 'Turned from marble — stack them into a column' },
  { id: 'pillar_dark', name: 'Dark Pillar', kind: 'refined', stackTo: STACK_BULK, color: 0x4f4b57, glyph: 'pillar', block: 167, madeBy: 'Turned from dark stone — stack them into a column' },
  { id: 'trapdoor', name: 'Trapdoor', kind: 'refined', stackTo: STACK_GOODS, color: 0xb08a60, glyph: 'trapdoor', block: 168, madeBy: 'Knocked together from planks — Place opens and shuts it' },
  { id: 'window', name: 'Framed Window', kind: 'refined', stackTo: STACK_GOODS, color: 0x9a7350, glyph: 'window', block: 176, madeBy: 'Planks and sand, framed at the bench' },
  { id: 'vase', name: 'Vase', kind: 'refined', stackTo: STACK_GOODS, color: 0xc9825c, glyph: 'vase', block: 180, madeBy: 'Thrown from 2 clay at a Workbench, or fired from 1 clay in a Kiln Oven' },
  { id: 'urn', name: 'Urn', kind: 'refined', stackTo: STACK_GOODS, color: 0xb08d57, glyph: 'urn', block: 181, madeBy: 'Beaten from copper' },
  { id: 'banner_white', name: 'White Banner', kind: 'refined', stackTo: STACK_GOODS, color: 0xf4f1ea, glyph: 'banner', block: 182, madeBy: 'Woven white, with the gold sun of the sky' },
  { id: 'banner_fort', name: 'Fort Banner', kind: 'refined', stackTo: STACK_GOODS, color: 0x3f86c0, glyph: 'banner', block: 879, noBook: true, madeBy: 'Given when a Stone fort falls to you' }, // END-2
  { id: 'rune_lamp', name: 'Rune Lamp', kind: 'refined', stackTo: STACK_GOODS, color: 0x5fe0c4, glyph: 'lantern', block: 883, noBook: true, madeBy: 'Left by the guardian of floor 3 under the library' }, // END-3
  { id: 'hollow_stand', name: 'Hollow Armour', kind: 'refined', stackTo: STACK_GOODS, color: 0x6f8380, glyph: 'helm', block: 887, noBook: true, madeBy: 'Left by the guardian of floor 6 under the library' },
  { id: 'keeper_statue', name: 'Keeper Statue', kind: 'refined', stackTo: STACK_GOODS, color: 0x747b85, glyph: 'helm', block: 891, noBook: true, madeBy: 'Left by the guardian of floor 10 under the library' },
  { id: 'banner_black', name: 'Black Banner', kind: 'refined', stackTo: STACK_GOODS, color: 0x2e2a33, glyph: 'banner', block: 186, madeBy: 'Woven black, with the red tower of the stone' },
  { id: 'firefly_lantern', name: 'Firefly Lantern', kind: 'refined', stackTo: STACK_GOODS, color: 0xd9ec9a, glyph: 'lantern', block: 190, madeBy: 'Glass, with fireflies you caught in it' },
  // Batch: "catching fireflies should be done with a jar that needs to be
  // crafted with glass, a jar of fireflies can then craft a firefly lantern".
  { id: 'fireflies', name: 'Jar of Fireflies', kind: 'raw', stackTo: STACK_GOODS, color: 0xc8ff5a, glyph: 'firefly', madeBy: 'Caught at night — an empty jar, and Break on a swarm' },
  { id: 'jar', name: 'Glass Jar', kind: 'refined', stackTo: STACK_GOODS, color: 0xcfe6d8, glyph: 'vase', madeBy: 'Blown from glass, at the bench' },
  // Homes (playtest, P1).
  { id: 'bed', name: 'Bed', kind: 'refined', stackTo: STACK_GOODS, color: 0xb84a3e, glyph: 'bed', block: 193, madeBy: 'Planks, stuffed with leaves — two blocks long, put down the way you face' },
  { id: 'shelf', name: 'Pantry Shelf', kind: 'refined', stackTo: 10, color: 0x9a7350, glyph: 'rack', block: 624, madeBy: 'Planks at the workbench, 2 blocks wide. Place a jar on it: 12 jars, 2 levels of 6' },
  { id: 'painting', name: 'Painting', kind: 'refined', stackTo: STACK_GOODS, color: 0x8a6440, glyph: 'painting', block: 201, madeBy: 'A little landscape in a frame — Place on it to wake there when you fall' },
  { id: 'catapult', name: 'Catapult', kind: 'refined', stackTo: STACK_GOODS, color: 0x8a6440, glyph: 'catapult', block: 152, madeBy: 'Built at the bench — Place mans it, Break throws a stone' },
  { id: 'storage_controller', name: 'Storage Controller', kind: 'refined', stackTo: STACK_GOODS, color: 0xa5814f, glyph: 'controller', block: 239, madeBy: 'Built at the bench, or comes with a town hall — Place on it to reach every storehouse' },
  { id: 'storage_interface', name: 'Storage Interface', kind: 'refined', stackTo: STACK_GOODS, color: 0x91b9a1, glyph: 'controller', block: 526, madeBy: 'Place above a storage controller to browse individual stores and open their shelves' },
  { id: 'storage_remote', name: 'Storage Remote', kind: 'tool', stackTo: 1, color: 0x91b9a1, glyph: 'controller', durability: null, madeBy: 'Hold and tap or right click to browse this world’s stores from anywhere — reusable' },
  { id: 'chest', name: 'Chest', kind: 'refined', stackTo: STACK_GOODS, color: 0x9a6b3f, glyph: 'chest', block: 148, madeBy: 'Knocked together from planks — Place opens it' },
  { id: 'door', name: 'Door', kind: 'refined', stackTo: STACK_GOODS, color: 0xb08a60, glyph: 'door', block: 69, madeBy: 'Hung from planks — Place opens and shuts it' },
  // Every wood its own planks, fence, gate, door and trapdoor (backlog batch 3,
  // #24–26) — see blocks.js WOOD_SETS.
  { id: 'white_planks', name: 'White Planks', kind: 'refined', stackTo: STACK_BULK, color: 0xe2d6bd, glyph: 'planks', block: 256, madeBy: 'Sawn from white wood' },
  { id: 'fence_white', name: 'White Fence', kind: 'refined', stackTo: STACK_BULK, color: 0xd8cbb0, glyph: 'fence', block: 257, madeBy: 'Knocked together from white planks' },
  { id: 'gate_white', name: 'White Gate', kind: 'refined', stackTo: STACK_GOODS, color: 0xcdbfa2, glyph: 'gate', block: 258, madeBy: 'Hung from white planks — you pass, animals don\'t' },
  { id: 'trapdoor_white', name: 'White Trapdoor', kind: 'refined', stackTo: STACK_GOODS, color: 0xd4c6a8, glyph: 'trapdoor', block: 260, madeBy: 'Knocked together from white planks — Place opens and shuts it' },
  { id: 'door_white', name: 'White Door', kind: 'refined', stackTo: STACK_GOODS, color: 0xd4c6a8, glyph: 'door', block: 272, madeBy: 'Hung from white planks — Place opens and shuts it' },
  { id: 'dark_planks', name: 'Dark Planks', kind: 'refined', stackTo: STACK_BULK, color: 0x6e4a33, glyph: 'planks', block: 288, madeBy: 'Sawn from dark wood' },
  { id: 'fence_dark', name: 'Dark Fence', kind: 'refined', stackTo: STACK_BULK, color: 0x654330, glyph: 'fence', block: 289, madeBy: 'Knocked together from dark planks' },
  { id: 'gate_dark', name: 'Dark Gate', kind: 'refined', stackTo: STACK_GOODS, color: 0x5c3d2b, glyph: 'gate', block: 290, madeBy: 'Hung from dark planks — you pass, animals don\'t' },
  { id: 'trapdoor_dark', name: 'Dark Trapdoor', kind: 'refined', stackTo: STACK_GOODS, color: 0x5a3b28, glyph: 'trapdoor', block: 292, madeBy: 'Knocked together from dark planks — Place opens and shuts it' },
  { id: 'door_dark', name: 'Dark Door', kind: 'refined', stackTo: STACK_GOODS, color: 0x5a3b28, glyph: 'door', block: 304, madeBy: 'Hung from dark planks — Place opens and shuts it' },
  // And a wall for every stone (#23).
  { id: 'wall_dark_brick', name: 'Dark Brick Wall', kind: 'refined', stackTo: STACK_BULK, color: 0x5c4b52, glyph: 'wall', block: 320, madeBy: 'Laid from dark brick — joins up like a fence' },
  { id: 'wall_marble', name: 'Marble Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xe3dbc8, glyph: 'wall', block: 321, madeBy: 'Laid from marble — joins up like a fence' },
  { id: 'wall_sky_marble', name: 'Sky Marble Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xe8eef8, glyph: 'wall', block: 322, madeBy: 'Laid from sky marble — joins up like a fence' },
  { id: 'wall_white_stone', name: 'White Stone Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xe4e0d8, glyph: 'wall', block: 323, madeBy: 'Laid from white stone — joins up like a fence' },
  { id: 'wall_grey_stone', name: 'Dark Grey Stone Wall', kind: 'refined', stackTo: STACK_BULK, color: 0x6c6b6a, glyph: 'wall', block: 324, madeBy: 'Laid from dark grey stone — joins up like a fence' },
  { id: 'wall_turquoise', name: 'Turquoise Stone Wall', kind: 'refined', stackTo: STACK_BULK, color: 0x63b5ab, glyph: 'wall', block: 325, madeBy: 'Laid from turquoise stone — joins up like a fence' },
  { id: 'wall_orange', name: 'Orange Stone Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xd38d57, glyph: 'wall', block: 326, madeBy: 'Laid from orange stone — joins up like a fence' },
  // The wood mill and what it makes (#32).
  { id: 'wood_mill', name: 'Wood Mill', kind: 'refined', stackTo: STACK_GOODS, color: 0x9a7350, glyph: 'mill', block: 341, madeBy: 'Built at the bench — stand by it and wood goes further; Place on it to use it' },
  { id: 'stripped_log', name: 'Stripped Oak Log', kind: 'refined', stackTo: STACK_BULK, color: 0xc9a072, glyph: 'log', block: 345, madeBy: 'An oak log with its bark taken off, at the wood mill' },
  { id: 'stripped_log_white', name: 'Stripped White Log', kind: 'refined', stackTo: STACK_BULK, color: 0xeee6d6, glyph: 'log', block: 346, madeBy: 'A white log with its bark taken off, at the wood mill' },
  { id: 'stripped_log_dark', name: 'Stripped Dark Log', kind: 'refined', stackTo: STACK_BULK, color: 0x8a5e3e, glyph: 'log', block: 347, madeBy: 'A dark log with its bark taken off, at the wood mill' },
  { id: 'cabinet', name: 'Cabinet', kind: 'refined', stackTo: STACK_GOODS, color: 0xb08458, glyph: 'cabinet', block: 354, madeBy: 'Made at the wood mill' },
  { id: 'wardrobe', name: 'Wardrobe', kind: 'refined', stackTo: STACK_GOODS, color: 0x9a6c46, glyph: 'wardrobe', block: 358, madeBy: 'Made at the wood mill — taller than you' },
  { id: 'bedside_table', name: 'Bedside Table', kind: 'refined', stackTo: STACK_GOODS, color: 0xb98d60, glyph: 'cabinet', block: 362, madeBy: 'Made at the wood mill' },
  { id: 'panel_plain', name: 'Wood Panel', kind: 'refined', stackTo: STACK_BULK, color: 0xc49360, glyph: 'panel', block: 366, madeBy: 'Boards for a wall, at the wood mill — goes flat on the face you point at' },
  { id: 'panel_pattern', name: 'Patterned Panel', kind: 'refined', stackTo: STACK_BULK, color: 0xc49360, glyph: 'panel', block: 370, madeBy: 'Raised squares for a wall, at the wood mill' },
  { id: 'panel_twotone', name: 'Two-tone Panel', kind: 'refined', stackTo: STACK_BULK, color: 0xd8b98c, glyph: 'panel', block: 374, madeBy: 'Dark below, light above, a rail between — at the wood mill' },
  { id: 'stone_mill', name: 'Stone Mill', kind: 'refined', stackTo: STACK_GOODS, color: 0x9a968f, glyph: 'stonemill', block: 380, madeBy: 'Built at the bench — stand by it and stone goes further, and it grinds gravel and mushroom flour; Place on it to use it' },
  // Trains (backlog batch 2, Age 5) — see world/Trains.js.
  { id: 'rail', name: 'Rail', kind: 'refined', stackTo: STACK_BULK, color: 0x8d8f96, glyph: 'rail', block: 378, madeBy: 'Iron on wooden sleepers, at a workshop — lay it in a line, and it joins up round corners and up a step' },
  // AGE-6: the way down and what runs on it (duilt/Winch.js, world/Carts.js).
  { id: 'winch', name: 'Winch', kind: 'tool', stackTo: STACK_TOOL, color: 0xb99762, glyph: 'winch', durability: null, madeBy: 'Built at a workshop', unlocks: 'Digs a sloped shaft down to the caves, lays its rails and winds carts back up' },
  { id: 'mine_cart', name: 'Mine Cart', kind: 'refined', stackTo: STACK_GOODS, color: 0x94694a, glyph: 'minecart', madeBy: 'Built at a workshop. Set it on a rail to load it, ride it or send it up a Winch\'s line' },
  { id: 'diamond', name: 'Diamond', kind: 'raw', stackTo: STACK_GOODS, color: 0x9fe8f2, glyph: 'crystal', madeBy: 'Dug from the deepest rock, near the bottom of the world — rare. A mine at its fifth level brings some up' },
  { id: 'ruby', name: 'Ruby', kind: 'raw', stackTo: STACK_GOODS, color: 0xd8304a, glyph: 'crystal', madeBy: 'Found in the rock of the high peaks; a foundry strikes coins from it' },
  { id: 'diamond_ore', name: 'Diamond Ore', kind: 'raw', stackTo: STACK_GOODS, color: 0x9aa6ab, glyph: 'crystal', block: 250, madeBy: 'Diamonds in the deepest rock — break it for the diamond' },
  { id: 'ruby_ore', name: 'Ruby Ore', kind: 'raw', stackTo: STACK_GOODS, color: 0xa08a8c, glyph: 'crystal', block: 251, madeBy: 'Rubies in the rock of the high peaks — break it for the ruby' },
  { id: 'amethyst_ore', name: 'Amethyst Ore', kind: 'raw', stackTo: STACK_GOODS, color: 0x988ba2, glyph: 'crystal', block: 254, madeBy: 'Amethyst in deep rock, 32 to 59 blocks up from the bottom of the world: break it for the amethyst' },
  { id: 'coal_ore', name: 'Coal Ore', kind: 'raw', stackTo: STACK_BULK, color: 0x8f8a86, glyph: 'coal', block: 379, madeBy: 'A seam of coal in the rock of the high peaks — break it for the coal' },
  { id: 'coal', name: 'Coal', kind: 'raw', stackTo: STACK_BULK, color: 0x2f2d31, glyph: 'coal', madeBy: 'Dug from seams in the high peaks, brought up by a mine, or burned from wood at a foundry' },
  { id: 'locomotive', name: 'Steam Engine', kind: 'refined', stackTo: STACK_GOODS, color: 0x3d4148, glyph: 'engine', madeBy: 'Built at an engineering centre — Place it on a rail; Place on it to drive; coal in your hand and Place to fire it' },
  { id: 'rail_car', name: 'Rail Car', kind: 'refined', stackTo: STACK_GOODS, color: 0x7a5236, glyph: 'railcar', madeBy: 'Built at an engineering centre — Place it on a train to couple it on the back, five at most' },
  // Desert blocks (#33).
  { id: 'sandstone', name: 'Sandstone', kind: 'raw', stackTo: STACK_BULK, color: 0xd2b27a, glyph: 'sandstone', block: 333, madeBy: 'Dug from under the desert sand, or pressed from sand' },
  { id: 'sandstone_brick', name: 'Sandstone Brick', kind: 'refined', stackTo: STACK_BULK, color: 0xd8bf86, glyph: 'brick', block: 334, madeBy: 'Sandstone cut into bricks' },
  { id: 'sand_path', name: 'Sand Path', kind: 'refined', stackTo: STACK_BULK, color: 0xd2b77c, glyph: 'path', block: 335, madeBy: 'Sand tamped flat — its corners round off where it stops' },
  { id: 'wall_sandstone', name: 'Sandstone Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xd2b27a, glyph: 'wall', block: 336, madeBy: 'Laid from sandstone — joins up like a fence' },
  // Stone brick, its wall, and chimneys (#19).
  { id: 'stone_brick', name: 'Stone Brick', kind: 'refined', stackTo: STACK_BULK, color: 0xb4b1ab, glyph: 'brick', block: 329, madeBy: 'Stone cut square at the bench' },
  { id: 'wall_stone_brick', name: 'Stone Brick Wall', kind: 'refined', stackTo: STACK_BULK, color: 0xb4b1ab, glyph: 'wall', block: 332, madeBy: 'Laid from stone brick — joins up like a fence' },
  { id: 'chimney_stone_brick', name: 'Stone Brick Chimney', kind: 'refined', stackTo: STACK_BULK, color: 0xb4b1ab, glyph: 'chimney', block: 330, madeBy: 'Stone brick round a flue — stack them, and the top one smokes' },
  { id: 'chimney_brick', name: 'Brick Chimney', kind: 'refined', stackTo: STACK_BULK, color: 0xd1887a, glyph: 'chimney', block: 331, madeBy: 'Brick round a flue — stack them, and the top one smokes' },
  { id: 'stairs_plank', name: 'Plank Stairs', kind: 'refined', stackTo: STACK_BULK, color: 0xd1b38c, glyph: 'stair', block: 30, madeBy: 'Cut into steps from planks' },
  { id: 'table_oak', name: 'Oak Table', kind: 'refined', stackTo: STACK_GOODS, color: 0xd1b38c, glyph: 'table', block: 31, madeBy: 'Built at the workshop' },
  { id: 'table_marble', name: 'Marble Table', kind: 'refined', stackTo: STACK_GOODS, color: 0xe3dbc8, glyph: 'table', block: 32, madeBy: 'Cut and dressed at the workshop' },
  { id: 'chair_oak', name: 'Oak Chair', kind: 'refined', stackTo: STACK_GOODS, color: 0xd1b38c, glyph: 'chair', block: 33, madeBy: 'Built at the workshop' },
  { id: 'chair_red', name: 'Red Chair', kind: 'refined', stackTo: STACK_GOODS, color: 0xd1887a, glyph: 'chair', block: 34, madeBy: 'Built at the workshop, finished in brick red' },
  { id: 'rug_red', name: 'Red Rug', kind: 'refined', stackTo: STACK_GOODS, color: 0xd1887a, glyph: 'rug', block: 35, madeBy: 'Woven at the workshop, dyed with brick' },
  { id: 'rug_blue', name: 'Blue Rug', kind: 'refined', stackTo: STACK_GOODS, color: 0x90aade, glyph: 'rug', block: 36, madeBy: 'Woven at the workshop, dyed with glass' },
  { id: 'rug_green', name: 'Green Rug', kind: 'refined', stackTo: STACK_GOODS, color: 0x82c675, glyph: 'rug', block: 37, madeBy: 'Woven at the workshop, left undyed' },

  // --- blocks that only ever had a place() unlock, never an item ----------
  //
  // Creative used to hand these out by iterating the block registry directly
  // rather than going through an item at all, so nobody had ever given them
  // one. A real Inventory can only hold items, so a sandbox kit needs every
  // placeable block to have one — see Game.js's grantCreativeKit.
  { id: 'water', name: 'Water', kind: 'raw', stackTo: STACK_BULK, color: 0x83add7, glyph: 'water', block: 11, madeBy: 'Scooped from a river' },
  // "Gathered from a snowfield" dated back to a Snowfield biome the terrain
  // overhaul retired — nothing generates this block in the world any more,
  // only the level unlock does, so the flavour text no longer claims a place
  // to find it that doesn't exist.
  { id: 'snow', name: 'Snow', kind: 'raw', stackTo: STACK_BULK, color: 0xf5f7f8, glyph: 'snow', block: 12, madeBy: 'Found on the highest peaks' },
  { id: 'obsidian', name: 'Obsidian', kind: 'raw', stackTo: STACK_BULK, color: 0x372648, glyph: 'obsidian', block: 14, madeBy: 'Pour a bucket of water on lava, deep in the caves, and dig what sets. Some traders sell it' },
  { id: 'glass_red', name: 'Red Glass', kind: 'refined', stackTo: STACK_BULK, color: 0xde9390, glyph: 'pane', block: 15, madeBy: 'Fired from sand, tinted red' },
  { id: 'glass_blue', name: 'Blue Glass', kind: 'refined', stackTo: STACK_BULK, color: 0x90aade, glyph: 'pane', block: 16, madeBy: 'Fired from sand, tinted blue' },
  { id: 'amethyst', name: 'Amethyst', kind: 'raw', stackTo: STACK_GOODS, color: 0xb895dc, glyph: 'crystal', block: 18, madeBy: 'Mined from small clusters in deep rock, 32 to 59 blocks up from the bottom of the world. Also traded, and in ruined city chests' },
  { id: 'silt', name: 'Silt', kind: 'raw', stackTo: STACK_BULK, color: 0x8b9a8a, glyph: 'clay', block: 25, madeBy: 'Dug from the ocean floor' },

  // --- ore, from the one mountain that has any --------------------------
  //
  // Raw ore mines the same way anything else does — break it, it's in your
  // bag — but it is only ever found on the Summit biome, and even there at
  // under 5% of the rock (see biomes.js's `ores` and ChunkGen.oreAt). A
  // foundry (config/structures.js) is what turns the raw ore into something
  // a recipe actually asks for.
  { id: 'iron_ore', name: 'Iron Ore', kind: 'raw', stackTo: STACK_GOODS, color: 0xa9948d, glyph: 'gravel', block: 38, madeBy: 'Mined from the Summit, or brought up by a mine from its second level' },
  { id: 'copper_ore', name: 'Copper Ore', kind: 'raw', stackTo: STACK_GOODS, color: 0xbb8a67, glyph: 'gravel', block: 39, madeBy: 'Mined from the Summit, or brought up by any mine' },
  { id: 'gold_ore', name: 'Gold Ore', kind: 'raw', stackTo: STACK_GOODS, color: 0xaaa088, glyph: 'gold', block: 40, madeBy: 'Mined from the Summit, or brought up by a mine from its third level' },
  // The ring ores (Phase 7c) — see blocks.js. Each ring needs its own.
  { id: 'goblin_key', name: 'Goblin Key', kind: 'refined', stackTo: STACK_TOOL, color: 0xd8a94a, glyph: 'key', noBook: true,
    madeBy: 'Given by the keeper of the book in a goblin town, for their lost ledger and five Zing. It opens one vault' },
  { id: 'goblin_ledger', name: 'Lost Ledger', kind: 'refined', stackTo: STACK_TOOL, color: 0x7a4a34, glyph: 'ledger', noBook: true,
    madeBy: 'In the last chest of the old mine nearest your land, down in the great caves. A goblin family\'s name is on the cover, with 212 years of sums inside' },
  { id: 'lichen_stone', name: 'Lichen Stone', kind: 'raw', stackTo: STACK_BULK, color: 0x6fd6bf, glyph: 'moss', block: 668, madeBy: 'Mined from the walls of the deep caves, where the lichen glows' },
  { id: 'sunstone', name: 'Sunstone', kind: 'raw', stackTo: STACK_GOODS, color: 0xffd76a, glyph: 'crystal', block: 191, madeBy: 'Under a sleeping Sunback in the great caves, in a rare chest, or brought up by a mine at its fifth level. For the Sky Ring' },
  { id: 'nightstone', name: 'Nightstone', kind: 'raw', stackTo: STACK_GOODS, color: 0x5a4a7a, glyph: 'crystal', block: 192, madeBy: 'Under a sleeping Nightback in the great caves, in a rare chest, or brought up by a mine at its fifth level. For the Stone Ring' },
  { id: 'iron_ingot', name: 'Iron Ingot', kind: 'refined', stackTo: STACK_GOODS, color: 0xc7c7cd, glyph: 'gold', madeBy: 'Smelted at a foundry' },
  { id: 'copper_ingot', name: 'Copper Ingot', kind: 'refined', stackTo: STACK_GOODS, color: 0xd69264, glyph: 'gold', madeBy: 'Smelted at a foundry' },
  // Coins (batch: "coins as an item, that can be found in chests randomly or
  // made in the foundry") — what a market's traders take for their goods.
  { id: 'coin', name: 'Coins', kind: 'refined', stackTo: STACK_BULK, color: 0xe8bf3a, glyph: 'coin', madeBy: 'Struck at a foundry, or found in old chests' },

  // --- the Temple (Phase 7c) ------------------------------------------------
  //
  // Devotion is what a temple gathers — from worshippers and offerings —
  // and spends: on its own levels, on holy water, on a ring. Holy water
  // heals when you drink it. The rings are worn in the ring slot; you can
  // only ever forge one of the two.
  { id: 'devotion', name: 'Devotion', kind: 'raw', stackTo: STACK_GOODS, color: 0xffe3a0, glyph: 'devotion', madeBy: 'Gathered at a temple — from worshippers and offerings' },
  // Drinks that make you better for a while (playtest, P5) — see
  // config/drinks.js. Each gives its `boost` for a few minutes.
  { id: 'beer', name: 'Beer', kind: 'drink', stackTo: 10, color: 0xe0a83a, glyph: 'flask', boost: 'haste', madeBy: 'Brewed at a workshop from potatoes — quicker blows for three minutes' },
  { id: 'kombucha', name: 'Kombucha', kind: 'drink', stackTo: 10, color: 0xd0705a, glyph: 'flask', boost: 'strength', madeBy: 'Brewed at a workshop from fruit and leaves — +2 on every hit for three minutes' },
  { id: 'coffee', name: 'Coffee', kind: 'drink', stackTo: 10, color: 0x6b4630, glyph: 'flask', boost: 'speed', madeBy: 'Brewed at a workshop from coffee beans — faster on your feet for three minutes' },
  // The defence buildings' furnishings (Sky path).
  { id: 'tool_rack', name: 'Tool Rack', kind: 'refined', stackTo: STACK_GOODS, color: 0x7a5636, glyph: 'rack', block: 540, madeBy: 'Planks and stone knocked into a rack for a pickaxe, a shovel and a hammer — a quarry hut keeps one' },
  { id: 'weapon_rack', name: 'Weapon Rack', kind: 'refined', stackTo: STACK_GOODS, color: 0x7a5636, glyph: 'rack', block: 212, madeBy: 'A sword, a spear, an axe and a shield on a rack — a barracks needs one' },
  { id: 'training_dummy', name: 'Training Dummy', kind: 'refined', stackTo: STACK_GOODS, color: 0xd9b866, glyph: 'dummy', block: 216, madeBy: 'Straw on a post, for soldiers to practise on' },
  { id: 'archery_target', name: 'Archery Target', kind: 'refined', stackTo: STACK_GOODS, color: 0xe9e2cf, glyph: 'target', block: 220, madeBy: 'Painted rings on a straw boss, for archers to practise on' },
  // The Stone path's camp.
  { id: 'war_tent', name: 'War Tent', kind: 'refined', stackTo: STACK_GOODS, color: 0x6b5a48, glyph: 'tent', block: 224, madeBy: 'Canvas on a pole — pitch it on the march, and Place on it to make camp' },
  { id: 'campfire', name: 'Campfire', kind: 'refined', stackTo: STACK_GOODS, color: 0x6b4a2e, glyph: 'campfire', block: 228, madeBy: 'Stones and crossed logs, burning — light for a camp' },
  { id: 'chain', name: 'Chain', kind: 'refined', stackTo: STACK_GOODS, color: 0x5a5f66, glyph: 'chain', block: 229, madeBy: 'Iron links — hang a lamp from it, or a kingdom' },
  // Time travel (world/past.js): the machine, and the dinosaurs' eggs from
  // the Past — set one down and in a couple of days it hatches, tame.
  { id: 'spyglass', name: 'Spyglass', kind: 'refined', stackTo: STACK_TOOL, color: 0xc79a45, glyph: 'spyglass', block: 735,
    madeBy: 'Made at the workbench. Set it down up high and Place on it to look through' },
  { id: 'time_machine', name: 'Time Machine', kind: 'refined', stackTo: STACK_TOOL, color: 0xc9a55a, glyph: 'hourglass', block: 441,
    madeBy: 'Built at an engineering centre — set it down and Place on it to travel' },
  { id: 'jungle_floor', name: 'Jungle Floor', kind: 'raw', stackTo: STACK_BULK, color: 0x3f5a2a, glyph: 'moss', block: 445, madeBy: 'Dug in the jungles of the Past' },
  { id: 'fern_turf', name: 'Fern Turf', kind: 'raw', stackTo: STACK_BULK, color: 0x8fb848, glyph: 'moss', block: 446, madeBy: 'Dug in the fern plains of the Past' },
  { id: 'egg_raptor', name: 'Raptor Egg', kind: 'raw', stackTo: STACK_GOODS, color: 0x8a9a6a, glyph: 'egg', block: 442,
    madeBy: 'Lying in the jungles of the Past — set it down and it hatches, tame, in two days' },
  { id: 'egg_trike', name: 'Triceratops Egg', kind: 'raw', stackTo: STACK_GOODS, color: 0xd8c39a, glyph: 'egg', block: 443,
    madeBy: 'Lying in the Past\'s jungles and fern plains — set it down and it hatches, tame, in two days' },
  { id: 'egg_longneck', name: 'Long-neck Egg', kind: 'raw', stackTo: STACK_GOODS, color: 0xb7c4cf, glyph: 'egg', block: 444,
    madeBy: 'Lying in the Past\'s fern plains — set it down and it hatches, tame, in two days' },
  { id: 'basilisk_scale', name: 'Basilisk Scale', kind: 'raw', stackTo: STACK_GOODS, color: 0x3a5a32, glyph: 'crystal',
    madeBy: 'From the Basilisk, a crowned beast out of legend deep in the Past\'s jungle — if you can bring it down' },
  // PAST-1: amber, the rope a dinosaur is caught with, and the block amber casts.
  { id: 'amber', name: 'Amber', kind: 'raw', stackTo: STACK_GOODS, color: 0xe89a30, glyph: 'crystal',
    madeBy: 'Cut with an axe from the glowing lumps in the Past\'s jungle trunks. The dinosaurs in your camp\'s pen dig it up too' },
  { id: 'amber_log', name: 'Amber Log', kind: 'raw', stackTo: STACK_GOODS, color: 0x6b4a3a, glyph: 'log', block: 632, madeBy: 'A trunk in the Past\'s jungle with amber grown into it. An axe frees the amber' },
  { id: 'amber_block', name: 'Amber Block', kind: 'refined', stackTo: STACK_BULK, color: 0xe09a3c, glyph: 'crystal', block: 633, madeBy: 'Four amber at a Workbench. It glows softly' },
  { id: 'rope', name: 'Rope', kind: 'tool', stackTo: STACK_GOODS, color: 0xc9a878, glyph: 'rope', durability: null,
    madeBy: 'String and hide, twisted at a Workbench', unlocks: 'Place on a wild dinosaur to rope it' },
  // FISH-1
  { id: 'fishing_rod', name: 'Fishing Rod', kind: 'tool', stackTo: STACK_TOOL, color: 0x9a6c40, glyph: 'fishingRod', durability: null,
    madeBy: 'Planks, string and an iron hook, made at a Workbench', unlocks: 'Tap water to cast. Tap when the float goes under, then hold to reel' },
  { id: 'raw_fish', name: 'Raw Fish', kind: 'food', stackTo: STACK_FOOD, color: 0x9fb8b4, glyph: 'fish', feeds: 4, madeBy: 'Caught with a Fishing Rod in any pond, river, lake or sea' },
  { id: 'cooked_fish', name: 'Grilled Fish', kind: 'food', stackTo: STACK_FOOD, color: 0xc98a4e, glyph: 'fish', feeds: 30, madeBy: 'Raw fish cooked in a Cauldron' },
  { id: 'fishermans_stew', name: "Fisherman's Stew", kind: 'food', stackTo: STACK_FOOD, color: 0xd07a3a, glyph: 'bowl', feeds: 92, madeBy: 'Raw fish, potato, pepper and carrot, simmered in a Cauldron' },
  // FISH-2
  { id: 'fish_bone', name: 'Fish Bone', kind: 'raw', stackTo: STACK_GOODS, color: 0xf0ead8, glyph: 'fish', madeBy: 'From every fish you land, more from a heavy one' },
  { id: 'fish_scale', name: 'Fish Scale', kind: 'raw', stackTo: STACK_GOODS, color: 0x9fd0d8, glyph: 'crystal', madeBy: 'From every fish you land, more from a heavy one' },
  { id: 'fish_glue', name: 'Fish Glue', kind: 'refined', stackTo: STACK_GOODS, color: 0xe0b050, glyph: 'flask', madeBy: 'Fish scales and bones boiled down in a Cauldron' },
  { id: 'bone_meal', name: 'Bone Meal', kind: 'refined', stackTo: STACK_GOODS, color: 0xece6d4, glyph: 'sand', madeBy: 'Fish bones ground by hand', unlocks: 'Place on a crop, a sapling or a fruit plant and it grows on' },
  // FISH-3: what a diver brings up, and what lets them stay down.
  { id: 'pearl', name: 'Pearl', kind: 'refined', stackTo: STACK_GOODS, color: 0xf2ecff, glyph: 'crystal', madeBy: 'In clams on the bed of deep water. One that has a pearl lets bubbles up' },
  { id: 'deepwater_orb', name: 'Deepwater Orb', kind: 'tool', stackTo: STACK_TOOL, color: 0x5fd0e0, glyph: 'crystal', durability: null,
    madeBy: 'Pearls, scales and glass set in fish glue, in a Cauldron. With it in your bag you breathe under water' },
  // AGE-7: from the beasts of the great caves.
  { id: 'beast_claw', name: 'Beast Claw', kind: 'raw', stackTo: STACK_GOODS, color: 0xe8dcc0, glyph: 'claw', madeBy: 'From a Sunback or a Nightback, the beasts that sleep on crystals in the great caves' },
  { id: 'climbing_claws', name: 'Climbing Claws', kind: 'gear', stackTo: 1, color: 0x8a5a36, glyph: 'claw', wears: 'offhand',
    madeBy: 'Four beast claws bound in leather and iron at a Workbench', unlocks: 'Hold them or wear them on your left hand, and walk into a wall to climb it. Sneak to hang still' },
  { id: 'bone_hook', name: 'Bone Hook', kind: 'tool', stackTo: STACK_TOOL, color: 0xf0ead8, glyph: 'fishingRod', durability: null,
    madeBy: 'Fish bones and string, carved at a Workbench', unlocks: 'Keep it in your bag: fish bite sooner, and a giant takes nothing else' },
  { id: 'long_rod', name: 'Long Rod', kind: 'tool', stackTo: STACK_TOOL, color: 0x5c4870, glyph: 'fishingRod', durability: null,
    madeBy: 'Planks and string laid up with fish glue at a Workbench', unlocks: 'Casts 19 blocks, and its line takes a third more' },
  ...GIANTS.map((g, i) => ({ id: g.trophy, name: `${g.name}, mounted`, kind: 'refined', stackTo: STACK_GOODS, color: g.colours.B, glyph: 'fish', block: 789 + i * 4, noBook: true,
    madeBy: 'A giant fish, landed on a Bone Hook. Hang it on a wall' })),
  // AGE-6: the fair (config/fair.js). The cloth is yours to make; the rest is won there.
  { id: 'tent_red', name: 'Red Tent Cloth', kind: 'refined', stackTo: STACK_BULK, color: 0xdc9080, glyph: 'rug', block: 817, madeBy: 'Wool woven at a workshop, dyed with brick' },
  { id: 'tent_blue', name: 'Blue Tent Cloth', kind: 'refined', stackTo: STACK_BULK, color: 0x98b0c4, glyph: 'rug', block: 818, madeBy: 'Wool woven at a workshop, dyed with glass' },
  { id: 'fair_ticket', name: 'Fair Ticket', kind: 'raw', stackTo: STACK_BULK, color: 0xe8b84a, glyph: 'ticket', madeBy: 'Won at the games of a Fairground', unlocks: 'Swap them at its prize stall' },
  { id: 'candy_apple', name: 'Candy Apple', kind: 'food', stackTo: STACK_FOOD, color: 0xc8202c, glyph: 'fruit', feeds: 22, madeBy: 'From the prize stall of a Fairground' },
  { id: 'sky_rocket', name: 'Sky Rocket', kind: 'refined', stackTo: STACK_GOODS, color: 0xc8443a, glyph: 'rocket', madeBy: 'From the prize stall of a Fairground', unlocks: 'Place to send it up. Best after dark' },
  { id: 'bunting', name: 'Bunting', kind: 'refined', stackTo: STACK_GOODS, color: 0xc8443a, glyph: 'banner', block: 827, madeBy: 'From the prize stall of a Fairground' },
  { id: 'balloon_red', name: 'Red Balloon', kind: 'refined', stackTo: STACK_GOODS, color: 0xd8483e, glyph: 'fruit', block: 819, madeBy: 'From the prize stall of a Fairground' },
  { id: 'balloon_blue', name: 'Blue Balloon', kind: 'refined', stackTo: STACK_GOODS, color: 0x3f86cc, glyph: 'fruit', block: 820, madeBy: 'From the prize stall of a Fairground' },
  { id: 'balloon_yellow', name: 'Yellow Balloon', kind: 'refined', stackTo: STACK_GOODS, color: 0xf0bd3a, glyph: 'fruit', block: 821, madeBy: 'From the prize stall of a Fairground' },
  { id: 'windmill_toy', name: 'Paper Windmill', kind: 'refined', stackTo: STACK_GOODS, color: 0xeab83c, glyph: 'crystal', block: 831, madeBy: 'From the prize stall of a Fairground' },
  { id: 'goldfish_bowl', name: 'Goldfish Bowl', kind: 'refined', stackTo: STACK_GOODS, color: 0x86c4da, glyph: 'fish', block: 822, madeBy: 'From the prize stall of a Fairground' },
  { id: 'plush_bear', name: 'Toy Bear', kind: 'refined', stackTo: STACK_GOODS, color: 0xa8713f, glyph: 'wool', block: 835, madeBy: 'From the prize stall of a Fairground' },
  { id: 'fair_lamps', name: 'Paper Lamps', kind: 'refined', stackTo: STACK_GOODS, color: 0xffd76a, glyph: 'lantern', block: 823, madeBy: 'From the prize stall, on a fair day only' },
  { id: 'carousel_horse', name: 'Carousel Horse', kind: 'refined', stackTo: STACK_GOODS, color: 0xf6efe2, glyph: 'horse', block: 839, madeBy: 'From the prize stall, on a fair day only' },
  { id: 'fair_cup', name: "Fair Champion's Cup", kind: 'refined', stackTo: STACK_GOODS, color: 0xeabf55, glyph: 'vase', block: 843, noBook: true, madeBy: 'Given once, for a round of 3 tickets at each of the three fair games' },
  // AGE-8: what the tavern's board gives (config/board.js).
  ...WANTED.map((w, i) => ({ id: headOf(w.id), name: `${w.name}, mounted`, kind: 'refined', stackTo: STACK_GOODS, color: 0x8a6440, glyph: 'horn', block: 847 + i * 4, noBook: true,
    madeBy: 'A wanted beast from the tavern board, brought down. Hang it on a wall' })),
  { id: 'dartboard', name: 'Dartboard', kind: 'refined', stackTo: STACK_GOODS, color: 0xb8402f, glyph: 'horn', block: 871, noBook: true, madeBy: 'Given for 5 jobs from the tavern board. Hang it on a wall' },
  { id: 'herd_horn', name: 'Herd Horn', kind: 'refined', stackTo: 1, color: 0x9a7248, glyph: 'horn', noBook: true, madeBy: 'Given for 12 jobs from the tavern board', unlocks: 'Break with it in hand and a herd comes to you. Once a game day' },
  { id: 'straw_captain', name: 'Straw Captain', kind: 'refined', stackTo: STACK_GOODS, color: 0xe2c777, glyph: 'helm', block: 875, noBook: true, madeBy: 'Given once, for all three marks of the practice raid' }, // AGE-9
  // The whistle your tamed dinosaurs answer to (Game.blowWhistle): follow,
  // or stay.
  { id: 'dino_whistle', name: 'Dinosaur Whistle', kind: 'tool', stackTo: STACK_TOOL, color: 0xd8c39a, glyph: 'whistle', durability: null,
    madeBy: 'Carved from hide and string', unlocks: 'Place to call your dinosaurs to follow — or to stay' },
  // The Future's city (world/future.js): learnt at its university's Archive
  // and made at an engineering centre once you're home (config/recipes.js
  // `future`). Neon, screens, lit windows and lamps shine on their own at night.
  { id: 'pavement', name: 'Pavement', kind: 'refined', stackTo: STACK_BULK, color: 0xc4c8cc, glyph: 'stone', block: 447, madeBy: 'Paving slabs from the Future — cut at an engineering centre' },
  { id: 'asphalt', name: 'Asphalt', kind: 'refined', stackTo: STACK_BULK, color: 0x3a3c41, glyph: 'stone', block: 448, madeBy: 'The Future\'s roads: gravel bound in coal tar' },
  { id: 'tinted_glass', name: 'Tinted Glass', kind: 'refined', stackTo: STACK_BULK, color: 0x4f8fb0, glyph: 'pane', block: 449, madeBy: 'The towers\' blue glass, from the Future' },
  { id: 'steel_panel', name: 'Steel Panel', kind: 'refined', stackTo: STACK_BULK, color: 0x9aa3ad, glyph: 'stone', block: 450, madeBy: 'Brushed steel from the Future\'s towers' },
  { id: 'neon_pink', name: 'Neon Pink', kind: 'refined', stackTo: STACK_BULK, color: 0xff4fb8, glyph: 'lantern', block: 451, madeBy: 'Glowing glass from the Future — it shines all night' },
  { id: 'neon_cyan', name: 'Neon Cyan', kind: 'refined', stackTo: STACK_BULK, color: 0x3fe6ff, glyph: 'lantern', block: 452, madeBy: 'Glowing glass from the Future — it shines all night' },
  { id: 'screen', name: 'Screen', kind: 'refined', stackTo: STACK_BULK, color: 0x3c7cff, glyph: 'pane', block: 453, madeBy: 'A lit screen from the Future' },
  { id: 'maglev_rail', name: 'Maglev Rail', kind: 'refined', stackTo: STACK_BULK, color: 0x6f7884, glyph: 'rail', block: 454, madeBy: 'The trams\' track, from the Future' },
  { id: 'lit_window', name: 'Lit Window', kind: 'refined', stackTo: STACK_BULK, color: 0xffe2a0, glyph: 'pane', block: 455, madeBy: 'A window with the lights on behind it — it glows at night' },
  { id: 'future_lamp', name: 'Future Lamp', kind: 'refined', stackTo: STACK_GOODS, color: 0xe6fbff, glyph: 'lantern', block: 456, madeBy: 'The Future\'s street lamp: a cold bright light' },
  { id: 'sky_lift', name: 'Sky Lift', kind: 'refined', stackTo: STACK_GOODS, color: 0xe2c26a, glyph: 'lift', block: 230, madeBy: 'The Sky Kingdom\'s own — at its anchor towers, Place on one to ride the chain' },
  // The war horn (the Ten Rounds): Break with it in hand calls the next round now.
  { id: 'war_horn', name: 'War Horn', kind: 'refined', stackTo: 1, color: 0xc9a46a, glyph: 'horn', madeBy: 'Made at the bench — Break with it in hand calls the Stone Kingdom\'s next round now, and rounds past the tenth once the war is won. At a Stone fort it brings your soldiers' },
  { id: 'holy_water', name: 'Holy Water', kind: 'drink', stackTo: 10, color: 0xbfe3f5, glyph: 'flask', heals: 8, madeBy: 'Blessed at a chapel — drink it to heal four hearts' },
  {
    id: 'ring_white', name: 'Sky Ring', kind: 'ring', stackTo: STACK_TOOL, color: 0xf2e2a4, glyph: 'ring', wears: 'ring', ring: 'white',
    madeBy: 'Gold and Sunstone, forged at a forge, once a temple is a High Temple — you move faster and jump higher',
  },
  {
    id: 'ring_black', name: 'Stone Ring', kind: 'ring', stackTo: STACK_TOOL, color: 0x3a3045, glyph: 'ring', wears: 'ring', ring: 'black',
    madeBy: 'Obsidian and Nightstone, forged at a forge, once a temple is a High Temple — a dark spark hurts whoever strikes you',
  },
  // The god's stash (world/godCube.js): the wand. Break picks the block you
  // point at to copy, or, at anything further off, looses a beam; Place
  // puts down a copy of the picked block, for a coin.
  {
    id: 'god_wand', name: 'The God\'s Wand', kind: 'tool', stackTo: STACK_TOOL, color: 0xc8b0ff, glyph: 'wand',
    durability: null, madeBy: 'Taken from a god\'s stash, in his cube',
  },
  // The collection book's last reward (duilt/Collection.js): worn, as good
  // as a diamond helm, and it never wears out.
  {
    id: 'collector_crown', name: 'Collector\'s Crown', kind: 'armour', stackTo: STACK_TOOL, color: 0xf2c94c, glyph: 'helm',
    wears: 'head', armour: 5, durability: Infinity, noBook: true,
    madeBy: 'Given for collecting every item there is',
  },

  // --- armour (Phase 7b) — see config/armour.js ---------------------------
  //
  // Worn, not held: `wears` is the slot it goes in, `armour` how many
  // points it adds. It wears with every blow it takes, like a tool with use.
  ...ARMOUR_PIECES.map((p) => ({
    id: p.id, name: p.name, kind: 'armour', stackTo: STACK_TOOL, color: p.main,
    glyph: { head: 'helm', body: 'cuirass', legs: 'greaves', feet: 'boots' }[p.slot],
    wears: p.slot, armour: p.points, set: p.set, durability: p.durability, madeBy: p.madeBy,
    ...(p.disguise ? { disguise: p.disguise } : {}),
  })),

  // --- shields (IMP-23) — see config/armour.js -----------------------------
  // Held in the left hand: armour like a piece, and `block`, the share of
  // blows turned aside whole.
  ...SHIELDS.map((s) => ({
    id: s.id, name: s.name, kind: 'armour', stackTo: STACK_TOOL, color: s.main, glyph: 'shield',
    wears: 'offhand', armour: s.points, block: s.block, durability: s.durability,
    madeBy: `${s.madeBy}. Turns aside ${Math.round(s.block * 100)}% of blows`,
  })),

  // --- backpacks (batch 3, #1) — see config/armour.js ----------------------
  // Worn on your back: `bagSlots` more slots in the bag while it's on.
  ...BACKPACKS.map((b) => ({
    id: b.id, name: b.name, kind: 'gear', stackTo: 1, color: b.main, glyph: 'backpack',
    wears: 'back', bagSlots: b.slots, madeBy: `${b.madeBy} — wear it for ${b.slots} more bag slots`,
  })),

  // --- PLAY-9: leather (docs/design/play-9-10.md) ----------------------------
  // Owner, 22 November: "add a mechanic to do leather, instead of using the
  // animal skins". Hides soak with oak bark in a placed Tanning Vat.
  { id: 'leather', name: 'Leather', kind: 'refined', stackTo: STACK_GOODS, color: 0x9a6b45, glyph: 'hide', madeBy: 'Hides soaked with oak bark in a placed Tanning Vat' },
  { id: 'tanning_vat', name: 'Tanning Vat', kind: 'refined', stackTo: 10, color: 0x8a6440, glyph: 'bucket', block: 544, madeBy: 'Made by hand from oak planks and stone. Place it and tan hides into leather' },
  // --- end PLAY-9 ---

  // --- PLAY-10: cotton (docs/design/play-9-10.md) ----------------------------
  // Its seeds are made from CROPS above (seeds_cotton, block 548); this is
  // what a ripe plant gives. Spun into string at the Spinning Wheel.
  { id: 'cotton', name: 'Cotton', kind: 'raw', stackTo: STACK_BULK, color: 0xf4f1ea, glyph: 'wool', madeBy: 'Picked from ripe cotton. Spin it into string at a Spinning Wheel' },
  // --- end PLAY-10 ---

  // --- PLAY-12: the War Table (docs/design/play-12.md) -----------------------
  { id: 'war_table', name: 'War Table', kind: 'refined', stackTo: 10, color: 0x8a6440, glyph: 'rack', block: 571, madeBy: 'Made by hand from planks, string and gold. A War Hall plans its marches on one' },
  // --- end PLAY-12 ---

  // --- PLAY-14..21 (docs/design/play-14-21.md) ---
  // PLAY-14: wild and logged mushrooms. Raw, not food: the red one is a fly
  // agaric, and an edible fresh one would be eaten out of a storehouse first.
  { id: 'mushroom_red', name: 'Red Mushroom', kind: 'raw', stackTo: STACK_GOODS, color: 0xd2484f, glyph: 'mushroom', block: 565, madeBy: 'Picked in oak and dark forests, or grown on a Red Mushy Log. Not to be eaten: dry it for building' },
  { id: 'mushroom_lilac', name: 'Lilac Mushroom', kind: 'raw', stackTo: STACK_GOODS, color: 0xa178d0, glyph: 'mushroom', block: 566, madeBy: 'Picked in dark forests, or grown on a Lilac Mushy Log. Dry it at a Dehydrator' },
  { id: 'mushroom_pale', name: 'Pale Mushroom', kind: 'raw', stackTo: STACK_GOODS, color: 0xe6d6b8, glyph: 'mushroom', block: 567, madeBy: 'Picked in oak and birch forests, or grown on a Pale Mushy Log. Dry it at a Dehydrator' },
  { id: 'spores_red', name: 'Red Mushroom Spores', kind: 'raw', stackTo: STACK_GOODS, color: 0xd2484f, glyph: 'mushroom', madeBy: 'Sold by the wizard, or picked from puffballs in a Mushroom Wood. Craft with a log into a mushy log' },
  { id: 'spores_lilac', name: 'Lilac Mushroom Spores', kind: 'raw', stackTo: STACK_GOODS, color: 0xa178d0, glyph: 'mushroom', madeBy: 'Sold by the wizard, or picked from puffballs in a Mushroom Wood. Craft with a log into a mushy log' },
  { id: 'spores_pale', name: 'Pale Mushroom Spores', kind: 'raw', stackTo: STACK_GOODS, color: 0xe6d6b8, glyph: 'mushroom', madeBy: 'Sold by the wizard, or picked from puffballs in a Mushroom Wood. Craft with a log into a mushy log' },
  // PLAY-15: logs seeded with mushrooms (duilt/MushyLogs.js).
  { id: 'mushy_log_red', name: 'Red Mushy Log', kind: 'refined', stackTo: 10, color: 0x6b4a2e, glyph: 'log', block: 556, madeBy: 'Logs seeded with red mushrooms. Place it: in ten days it is covered in them' },
  { id: 'mushy_log_lilac', name: 'Lilac Mushy Log', kind: 'refined', stackTo: 10, color: 0x6b4a2e, glyph: 'log', block: 559, madeBy: 'Logs seeded with lilac mushrooms. Place it: in ten days it is covered in them' },
  { id: 'mushy_log_pale', name: 'Pale Mushy Log', kind: 'refined', stackTo: 10, color: 0x6b4a2e, glyph: 'log', block: 562, madeBy: 'Logs seeded with pale mushrooms. Place it: in ten days it is covered in them' },
  // PLAY-16: the Dehydrator and what comes out of it.
  { id: 'dehydrator', name: 'Dehydrator', kind: 'refined', stackTo: 10, color: 0x9c7348, glyph: 'cabinet', block: 568, madeBy: 'Made by hand from planks and string. Place it and dry mushrooms on its trays' },
  { id: 'dried_red', name: 'Dried Red Mushroom', kind: 'refined', stackTo: STACK_GOODS, color: 0x9a3a3a, glyph: 'mushroom', madeBy: 'Red mushrooms dried at a Dehydrator. Pressed into Red Mushroom Caps at the workbench' },
  { id: 'dried_lilac', name: 'Dried Lilac Mushroom', kind: 'refined', stackTo: STACK_GOODS, color: 0x7a5c98, glyph: 'mushroom', madeBy: 'Lilac mushrooms dried at a Dehydrator. For Lilac Mushroom Caps and the Cauldron' },
  { id: 'dried_pale', name: 'Dried Pale Mushroom', kind: 'refined', stackTo: STACK_GOODS, color: 0xb8a27e, glyph: 'mushroom', madeBy: 'Pale mushrooms dried at a Dehydrator. Grind it into flour at a Stone Mill, or cook it in a Cauldron' },
  // PLAY-17: ground at the Stone Mill from dried pale mushroom.
  { id: 'mushroom_flour', name: 'Mushroom Flour', kind: 'refined', stackTo: STACK_GOODS, color: 0xe9dfcb, glyph: 'sand', madeBy: 'Dried pale mushroom ground at a Stone Mill' },
  // PLAY-18: the one new building item.
  { id: 'mushroom_plaster', name: 'Mushroom Plaster', kind: 'refined', stackTo: STACK_BULK, color: 0xe9dcc2, glyph: 'wall', block: 570, madeBy: 'Mushroom flour, sand and clay, set into a pale wall' },
  // PLAY-19: the Cauldron and its meals. Owner, 29 November: the full meals "should fill almost all
  // energy bar" (85 to 95 of 100), and basic stews of meat and one vegetable feed 40, over Cooked Meat's 28.
  { id: 'cauldron', name: 'Cauldron', kind: 'refined', stackTo: 10, color: 0x2f2f33, glyph: 'bucket', block: 569, madeBy: 'Made by hand from cobblestone and clay. Place it and cook meals of dried mushroom, meat and vegetables' },
  // WIZ-5: the wizard's gifts and the base of his potions (config/wizardQuests.js).
  { id: 'wizard_wand', name: "Wizard's Wand", kind: 'tool', stackTo: STACK_TOOL, color: 0xb48cff, glyph: 'wand', durability: null,
    noBook: true, madeBy: 'Given by the wizard on your first talk, or made at a workbench once his hut stands. Hold it and break to cast a bolt; it hits harder at higher Magic levels' },
  { id: 'magic_cauldron', name: 'Magic Cauldron', kind: 'refined', stackTo: 10, color: 0x5b3f8f, glyph: 'bucket', block: 621, noBook: true,
    madeBy: 'Given by the wizard for his fourth quest. Place it and brew the potions he teaches' },
  { id: 'moonwater', name: 'Moonwater', kind: 'refined', stackTo: STACK_GOODS, color: 0x9fc8ff, glyph: 'flask',
    madeBy: 'Water, a pale mushroom and leaves, brewed in a Magic Cauldron. The base of the wizard\'s potions' },
  // POT-1: the potions, one drink each, lasting `boostSeconds` at Magic level 1.
  ...POTIONS.map((p) => ({ id: `potion_${p.id}`, name: `${p.name} Potion`, kind: 'drink', stackTo: 10, color: p.color, glyph: 'flask', boost: p.boost, boostSeconds: p.seconds,
    madeBy: `Brewed in a Magic Cauldron once the wizard has taught it. ${p.says}, for ${Math.round(p.seconds / 60 * 10) / 10} minutes (longer at higher Magic levels)` })),
  // PAST-2: the Future's, for amber.
  ...FUTURE_POTIONS.map((p) => ({ id: `potion_${p.id}`, name: `${p.name} Potion`, kind: 'drink', stackTo: 10, color: p.color, glyph: 'flask', boost: p.boost, boostSeconds: p.seconds, recall: p.instant,
    madeBy: `Iris sells it for amber, at her stall on the Future's plaza. ${p.says}` })),
  // UNDER-4
  { id: 'mover', name: 'Mover', kind: 'refined', stackTo: 20, color: 0x9c958b, glyph: 'mover', block: 646,
    madeBy: 'Made at a workbench from stone, iron and copper', unlocks: 'Slides the blocks in front of it: a wall that opens' },
  { id: 'lever', name: 'Lever', kind: 'refined', stackTo: 20, color: 0xa9794a, glyph: 'lever', block: 652,
    madeBy: 'Made at a workbench from a plank, a stone and copper', unlocks: 'Switches every Mover within 6 blocks' },
  { id: 'bookcase', name: 'Bookcase', kind: 'refined', stackTo: STACK_BULK, color: 0xa9794a, glyph: 'bookcase', block: 657, madeBy: 'Made at a workbench from planks and leather' },
  { id: 'secret_lever', name: 'Secret Lever', kind: 'refined', stackTo: 20, color: 0xa9794a, glyph: 'bookcase', block: 658,
    madeBy: 'Made at a workbench from a bookcase and copper', unlocks: 'A bookcase whose red book is a lever' },
  { id: 'teleport_pad', name: 'Teleport Pad', kind: 'refined', stackTo: 10, color: 0x9aa3ad, glyph: 'crystal', block: 634,
    madeBy: 'Iris sells it for amber in the Future, or make it at an engineering centre once you have read the Archive', unlocks: 'Set down two and step from one to the other' },
  // UNDER-6: the goblins' furniture. Made at home, once you have found one of their towns.
  { id: 'counting_desk', name: 'Counting Desk', kind: 'refined', stackTo: STACK_GOODS, color: 0x6b4a32, glyph: 'table', block: 673, madeBy: 'Made at a workbench once you have found a goblin town' },
  { id: 'coin_scales', name: 'Coin Scales', kind: 'refined', stackTo: STACK_GOODS, color: 0xd9a93e, glyph: 'scales', block: 677, madeBy: 'Made at a workbench once you have found a goblin town' },
  { id: 'chain_lamp', name: 'Chain Lamp', kind: 'refined', stackTo: STACK_GOODS, color: 0xd9a93e, glyph: 'chandelier', block: 678, madeBy: 'Made at a workbench once you have found a goblin town' },
  { id: 'gear_clock', name: 'Gear Clock', kind: 'refined', stackTo: STACK_GOODS, color: 0x6b4a32, glyph: 'clock', block: 679, madeBy: 'Made at a workbench once you have found a goblin town' },
  { id: 'iron_bed', name: 'Iron Bed', kind: 'refined', stackTo: STACK_GOODS, color: 0x4c5156, glyph: 'bed', block: 683, madeBy: 'Made at a workbench once you have found a goblin town' },
  { id: 'ledger_shelf', name: 'Ledger Shelf', kind: 'refined', stackTo: STACK_GOODS, color: 0x6b4a32, glyph: 'bookcase', block: 691, madeBy: 'Made at a workbench once you have found a goblin town' },
  { id: 'strongbox', name: 'Strongbox', kind: 'refined', stackTo: STACK_GOODS, color: 0x767d82, glyph: 'chest', block: 695, madeBy: 'Made at a workbench once you have found a goblin town' },
  { id: 'brass_door', name: 'Brass Door', kind: 'refined', stackTo: STACK_GOODS, color: 0xd9a93e, glyph: 'door', block: 701, madeBy: 'Made at a workbench once you have found a goblin town' },
  // WAND-3: the last quest's reward. Not in the book, not upgradable: only the wizard gives it.
  { id: 'wizard_hat', name: 'Wizard Hat', kind: 'armour', stackTo: STACK_TOOL, color: 0x3e2a6b, glyph: 'helm', wears: 'head', armour: 3, durability: 800, noBook: true,
    madeBy: 'Given by the wizard for his last quest. Defence 3, +2 wand damage, and a mob that hits you takes 2 back' },
  { id: 'training_target', name: 'Training Target', kind: 'refined', stackTo: 10, color: 0x6f8fd9, glyph: 'target', block: 620,
    madeBy: 'Made at a workbench from planks and string. Hit it with the wand for Magic points; the wizard puts three by his hut' },
  { id: 'hunters_stew', name: "Hunter's Stew", kind: 'food', stackTo: STACK_FOOD, color: 0x8a5a2a, glyph: 'bowl', feeds: 95, madeBy: 'Meat, carrot, potato and dried pale mushroom, simmered in a Cauldron' },
  { id: 'forest_broth', name: 'Forest Broth', kind: 'food', stackTo: STACK_FOOD, color: 0x9a7a3a, glyph: 'bowl', feeds: 90, madeBy: 'Meat, broccoli, zucchini and dried lilac mushroom, simmered in a Cauldron' },
  { id: 'mushroom_soup', name: 'Mushroom Soup', kind: 'food', stackTo: STACK_FOOD, color: 0xb59ac0, glyph: 'bowl', feeds: 85, madeBy: 'Dried lilac mushroom, milk and cabbage, simmered in a Cauldron' },
  { id: 'mushroom_dumplings', name: 'Mushroom Dumplings', kind: 'food', stackTo: STACK_FOOD, color: 0xe6d3a8, glyph: 'bowl', feeds: 90, madeBy: 'Mushroom flour, egg, dried pale mushroom and pepper, cooked in a Cauldron' },
  { id: 'carrot_stew', name: 'Carrot Stew', kind: 'food', stackTo: STACK_FOOD, color: 0xc06a32, glyph: 'bowl', feeds: 40, madeBy: 'Meat and carrot, simmered in a Cauldron' },
  { id: 'potato_stew', name: 'Potato Stew', kind: 'food', stackTo: STACK_FOOD, color: 0xb08a56, glyph: 'bowl', feeds: 40, madeBy: 'Meat and potato, simmered in a Cauldron' },
  { id: 'cabbage_stew', name: 'Cabbage Stew', kind: 'food', stackTo: STACK_FOOD, color: 0x8fb06c, glyph: 'bowl', feeds: 40, madeBy: 'Meat and cabbage, simmered in a Cauldron' },
  { id: 'pepper_stew', name: 'Pepper Stew', kind: 'food', stackTo: STACK_FOOD, color: 0xb8503a, glyph: 'bowl', feeds: 40, madeBy: 'Meat and pepper, simmered in a Cauldron' },
  { id: 'zucchini_stew', name: 'Zucchini Stew', kind: 'food', stackTo: STACK_FOOD, color: 0x4f7a3f, glyph: 'bowl', feeds: 40, madeBy: 'Meat and zucchini, simmered in a Cauldron' },
  { id: 'broccoli_stew', name: 'Broccoli Stew', kind: 'food', stackTo: STACK_FOOD, color: 0x4e7b44, glyph: 'bowl', feeds: 40, madeBy: 'Meat and broccoli, simmered in a Cauldron' },
  // --- end PLAY-14..21 ---
];

// Furniture in every wood (backlog batch 3) — see blocks.js WOOD_FURNITURE.
// Each white or dark piece is its oak item again, in that wood: `table_white`,
// `cabinet_dark`.
export const FURNITURE_ITEM = new Map(); // `${wood}:${key}` -> item id
for (const f of WOOD_FURNITURE) {
  const oak = ITEMS.find((i) => i.block === WOOD_FURNITURE.find((o) => o.wood === 'oak' && o.key === f.key).id);
  if (f.wood === 'oak') { FURNITURE_ITEM.set(`oak:${f.key}`, oak.id); continue; }
  const b = BLOCKS_BY_ID.get(f.id), id = `${oak.id.replace(/_oak$/, '')}_${f.wood}`;
  FURNITURE_ITEM.set(`${f.wood}:${f.key}`, id);
  ITEMS.push({ ...oak, id, name: b.name, color: b.color, block: f.id, madeBy: `${oak.madeBy} — in ${f.wood} wood` });
}

// Furniture needs the reusable carpenter's kit as well as its materials.
for (const id of FURNITURE_ITEM.values()) {
  const item = ITEMS.find(i => i.id === id);
  if (item) item.madeBy += ' — keep a Carpentry Saw in your bag';
}

// Tools past stone: iron, gold, sky and dark (backlog batch 2) — see config/tiers.js.
ITEMS.push(...tieredItems(new Map(ITEMS.map((i) => [i.id, i]))));

for (const item of ITEMS) {
  if (/^sword_/.test(item.id) && !['sword_wood', 'sword_stone'].includes(item.id)) {
    item.madeBy = 'Forge from its listed materials at a Forge or Foundry — keep a Weapon Mold in your bag';
  }
  if (item.id === 'sword_wood' || item.id === 'sword_stone') item.madeBy += ' — keep a Carpentry Chisel in your bag';
  if (item.id === 'bow') item.madeBy += ' — keep a Carpentry Saw and Plane in your bag';
}

// Upgraded pieces (playtest, P6) — see config/upgrades.js. Each is its
// piece with the upgrade's name in front and its power added.
for (const [key, e] of Object.entries(UPGRADES)) {
  const bases = e.weapon ? UPGRADABLE_SWORDS.map((id) => ITEMS.find((i) => i.id === id))
    : ITEMS.filter((i) => i.kind === 'armour' && e.slots.includes(i.wears) && !i.noBook);
  for (const base of bases) {
    ITEMS.push({
      ...base, id: upgradedId(base.id, key), name: `${e.name} ${base.name}`, upgrade: key,
      ...(e.armour ? { armour: base.armour + e.armour } : {}),
      ...(e.element ? { element: e.element } : {}),
      madeBy: `${base.name} upgraded at a temple — ${e.says}`,
    });
  }
}

// FOOD-3: a filled Glass Jar for every food (docs/design/food-keeping.md section 3). One item per food,
// one jar per slot, the slot count the portions left (1 to 4). The placed jar (block 623, FOOD-5) is not set as `block` here: one item cannot stand for a block that holds 27 different jars, so Game.placeJar puts it down and DuiltGame.jars keeps what is inside.
export const JAR_PORTIONS = 4;
ITEMS.push(...ITEMS.filter((i) => i.kind === 'food').map((f) => ({
  id: `jar_${f.id}`, name: `Jar of ${f.name}`, kind: 'food', stackTo: JAR_PORTIONS, color: f.color, glyph: 'vase',
  feeds: f.feeds, jarOf: f.id, noBook: true, ...(f.lastResort ? { lastResort: true } : {}), ...(f.seesDark ? { seesDark: f.seesDark } : {}),
  madeBy: `${f.name} kept in a Glass Jar: ${JAR_PORTIONS} portions, and it keeps 3 times longer. Eating a portion leaves the jar for you to refill`,
})));

/** Whether an item is something you wear, and where: 'head', 'body', 'legs' or 'ring', or null. */
export function wornOn(id) {
  return ITEMS_BY_ID.get(id)?.wears ?? null;
}

/** What a tool lets you do, if it lets you do anything: 'clear' -> 'pry_bar'. */
export const TOOL_FOR = new Map(
  ITEMS.filter((i) => i.grants).map((i) => [i.grants, i.id]),
);

// LAND-2: the big countries' ground, rock, trees and plants (config/wildLand.js).
for (const b of [...WILD_BLOCKS, ...WILD_PLANTS]) {
  if (!b.item) continue; // a state of another block (Glowing Gills with its light)
  ITEMS.push({ id: b.item, name: b.name, kind: 'raw', stackTo: b.kind ? STACK_GOODS : STACK_BULK, color: b.color, glyph: b.glyph ?? 'sprout', block: b.id, madeBy: b.from,
    noBook: true }); // a world made before them has none, and its book must still fill
}

// An item made of a block takes the block's storybook colour (config/palette.js),
// kept as much lighter or darker than the block as it was before.
for (const it of ITEMS) {
  const b = it.block != null ? BLOCKS_BY_ID.get(it.block) : null;
  if (!b || it.color == null || b.formerColor == null || b.formerColor === b.color) continue;
  const ch = (h, s) => (h >> s) & 255;
  const at = (s) => Math.max(0, Math.min(255, ch(b.color, s) + ch(it.color, s) - ch(b.formerColor, s)));
  it.color = (at(16) << 16) | (at(8) << 8) | at(0);
}

export const ITEMS_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

/** Items that place a block, keyed by block id — the reverse lookup for mining. */
export const ITEM_FOR_BLOCK = new Map(
  ITEMS.filter((i) => i.block != null).map((i) => [i.block, i.id]),
);
// A block that's another block in a different state (an open gate) gives
// back that block's item. See blocks.js's `stateOf`. The top half of a door
// gives nothing: the door is its bottom half, and the two go together.
for (const b of BLOCKS) {
  if (b.stateOf != null && b.part == null && ITEM_FOR_BLOCK.has(b.stateOf)) ITEM_FOR_BLOCK.set(b.id, ITEM_FOR_BLOCK.get(b.stateOf));
}

export function itemName(id) {
  return ITEMS_BY_ID.get(id)?.name ?? id;
}

export function stackLimit(id) {
  return ITEMS_BY_ID.get(id)?.stackTo ?? STACK_BULK;
}

export function isTool(id) {
  return ITEMS_BY_ID.get(id)?.kind === 'tool';
}

/** The food a filled jar holds, or null when the item is not a filled jar. */
export function jarOf(id) {
  return ITEMS_BY_ID.get(id)?.jarOf ?? null;
}

/** A filled jar never merges with another: its count is portions, not a pile. */
export function isJar(id) {
  return ITEMS_BY_ID.get(id)?.jarOf != null;
}

export function isFood(id) {
  return ITEMS_BY_ID.get(id)?.kind === 'food';
}

/**
 * How well a tool works on a material: 'fast', 'slow' or 'impossible', and
 * 'normal' — bare-hand pace — for a tool that has nothing to say about it,
 * or for no tool at all. See the effectiveness tables above.
 */
export function toolEffectiveness(toolId, material) {
  if (!material) return 'normal';
  return ITEMS_BY_ID.get(toolId)?.effectiveness?.[material] ?? 'normal';
}

/**
 * Items that are gone, and what a bag holding one gets instead when it is
 * loaded (items/Inventory.loadJSON).
 */
export const LEGACY_ITEMS = { seeds: 'seeds_carrot', fruit: 'apple' };

/** The four fruits (FRUIT-1). A drop table entry ANY_FRUIT gives one of these, picked at random. */
export const FRUITS = ['apple', 'grape', 'raspberry', 'passion_fruit'];
export const ANY_FRUIT = 'any_fruit';

/**
 * Item ids renamed since saves were written. migrateSavedItems rewrites them
 * wherever a save holds item ids (storehouses, stations, jobs), as keys or values.
 */
export const RENAMED_ITEMS = { fruit: 'apple' };

/** Walks a parsed save and renames old item ids in place. Counts under both names are added. */
export function migrateSavedItems(node) {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      if (typeof node[i] === 'string') node[i] = RENAMED_ITEMS[node[i]] ?? node[i];
      else migrateSavedItems(node[i]);
    }
  } else if (node && typeof node === 'object') {
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (typeof v === 'string') { if (RENAMED_ITEMS[v] && k !== 'name') node[k] = RENAMED_ITEMS[v]; }
      else migrateSavedItems(v);
      const to = RENAMED_ITEMS[k];
      if (to) {
        node[to] = typeof node[to] === 'number' && typeof node[k] === 'number' ? node[to] + node[k] : node[k];
        delete node[k];
      }
    }
  }
  return node;
}

/**
 * What an empty hotbar slot holds: nothing. Selecting one (backlog batch 2:
 * "an empty slot should be bare hands") puts this in `selectedItemId`, which
 * no table knows — so it digs at bare-hand pace and Place builds nothing.
 */
export const BARE_HANDS = 'hands';

/**
 * Order villagers and soldiers eat in: plainest first, but a `lastResort`
 * food (the acorn) only when nothing else is left.
 */
export const foodOrder = (a, b) => (a.lastResort ? 1 : 0) - (b.lastResort ? 1 : 0) || (a.feeds ?? 0) - (b.feeds ?? 0);

/** How much hunger one unit of this item restores, or 0 if it isn't food. */
export function feedValue(id) {
  return ITEMS_BY_ID.get(id)?.feeds ?? 0;
}
