import { t } from '../lang.js';
import { ARMOUR_PIECES, BACKPACKS, SHIELDS } from './armour.js';
import { POTIONS } from './potions.js';
import { CONTROLLER_PARTS } from './structures.js';
import { tieredRecipes } from './tiers.js';
import { SKILLS, MAX_LEVEL } from './skills.js';
import { UPGRADES, UPGRADABLE_SWORDS, upgradedId } from './upgrades.js';
import { FURNITURE_ITEM, ITEMS_BY_ID } from './items.js';
import { CROPS } from './crops.js';

/**
 * What you can make, and where you can make it.
 *
 * `station` is the split from the notebook: `hand` recipes work anywhere from
 * the workbench menu, `workshop` ones need you to walk back to the building.
 * Age 1 is all hand work — the workshop itself isn't raised until Age 3, and
 * that walk is what will make where you put it matter.
 *
 * `needs` is a world condition rather than an ingredient: filling a bucket
 * requires standing by water, which is a place you have to be rather than a
 * thing you have to own.
 */

export const RECIPES = [
  { id: 'storage_interface', name: 'Storage Interface', station: 'hand', age: 3, inputs: { planks: 6, glass: 2, copper_ingot: 2 }, output: { id: 'storage_interface', count: 1 }, blurb: 'Place on top of a storage controller to browse each store.' },
  { id: 'storage_remote', name: 'Storage Remote', station: 'hand', age: 3, inputs: { planks: 4, glass: 1, copper_ingot: 2 }, output: { id: 'storage_remote', count: 1 }, blurb: 'Hold and use to open this world’s storage directory from anywhere. Reusable.' },
  {
    id: 'compost_bin', name: 'Compost Bin', station: 'hand', age: 2,
    inputs: { planks: 6, leaves: 4 }, output: { id: 'compost_bin', count: 1 },
    blurb: 'A small cabinet for turning fallen leaves and spare seeds into rich compost.',
  },
  {
    // Backlog batch 2: tools are named for what they're made of, and there
    // is no wooden axe — the first axe is stone. The ids stay, so the axe in
    // an old bag is this one.
    id: 'axe',
    name: 'Stone Axe',
    station: 'hand',
    age: 1,
    inputs: { wood: 2, stone: 3 },
    output: { id: 'axe', count: 1 },
    blurb: 'Cuts trees far faster than bare hands. Wears out; make a spare.',
  },
  {
    id: 'pickaxe',
    name: 'Stone Pickaxe',
    station: 'hand',
    age: 1,
    inputs: { wood: 3, stone: 4 },
    output: { id: 'pickaxe', count: 1 },
    blurb: 'Breaks stone far faster than bare hands. Wears out; make a spare.',
  },
  // TOOL-1: the forge and the joinery bench need one in the bag. The stone one
  // is made at the same station and Age as the stone axe, the iron one as the iron axe.
  { id: 'hammer_stone', name: 'Stone Hammer', station: 'hand', age: 1, inputs: { wood: 1, stone: 3 }, output: { id: 'hammer_stone', count: 1 },
    blurb: 'Needed at the forge and the joinery bench. Wears out; make a spare.' },
  { id: 'hammer_iron', name: 'Iron Hammer', station: 'hand', age: 5, inputs: { wood: 1, iron_ingot: 2 }, output: { id: 'hammer_iron', count: 1 },
    blurb: 'Needed at the forge and the joinery bench. Lasts longer than stone and shortens each stroke to 0.7.' },
  {
    id: 'shovel',
    name: 'Stone Shovel',
    station: 'hand',
    age: 1,
    inputs: { wood: 2, stone: 2 },
    output: { id: 'shovel', count: 1 },
    blurb: 'Digs dirt and sand far faster than bare hands. Wears out; make a spare.',
  },
  // Dug out of the ground, rock comes up as whatever layer it was — marble,
  // white stone, cobblestone — and only plain stone made the first tools
  // (played on: "I need rocks to make a pickaxe ... I like the rule but we
  // need some kind of gateway. Maybe make stone from cobble"). Each knocks
  // back down to stone by hand, never for more than it took to make.
  {
    id: 'stone_from_cobblestone',
    name: 'Stone from cobblestone',
    station: 'hand',
    age: 1,
    inputs: { cobblestone: 2 },
    output: { id: 'stone', count: 1 },
    batch: 8,
    blurb: 'Two rough blocks knocked into one cut one.',
  },
  {
    id: 'stone_from_white',
    name: 'Stone from white stone',
    station: 'hand',
    age: 1,
    inputs: { stone_white: 1 },
    output: { id: 'stone', count: 1 },
    batch: 8,
    blurb: 'The pale layers under the soil, trimmed square.',
  },
  {
    id: 'stone_from_marble',
    name: 'Stone from marble',
    station: 'hand',
    age: 1,
    inputs: { marble: 1 },
    output: { id: 'stone', count: 1 },
    batch: 8,
    blurb: 'Rough marble out of the ground, broken down for plain stone.',
  },
  // Turf came off the ground all the time and made nothing: a player with 37 of it was told there was no dirt for a field.
  {
    id: 'dirt_from_turf',
    name: 'Dirt from turf',
    station: 'hand',
    age: 1,
    inputs: { grass: 1 },
    output: { id: 'dirt', count: 1 },
    batch: 16,
    blurb: 'The grass shaken off it. Dirt is what fields and forests are laid on.',
  },
  {
    id: 'bucket',
    name: 'Bucket',
    station: 'hand',
    age: 1,
    inputs: { wood: 4 },
    output: { id: 'bucket', count: 1 },
    blurb: 'Carries water to wherever you need it.',
  },
  // The pry bar (Clear) and chalk line (Mirror) aren't made any more: tools
  // for building the game's own designs, not for playing it (backlog batch
  // 2). A Creative world still has one of everything, them included.
  {
    id: 'fill_bucket',
    name: 'Fill the bucket',
    station: 'hand',
    age: 1,
    inputs: { bucket: 1 },
    output: { id: 'bucket_water', count: 1 },
    needs: 'water',
    blurb: 'Stand by the river and scoop.',
  },
  {
    id: 'empty_bucket',
    name: 'Empty the bucket',
    station: 'hand',
    age: 1,
    inputs: { bucket_water: 1 },
    output: { id: 'bucket', count: 1 },
    blurb: 'Pour it out and get the bucket back.',
  },
  {
    id: 'farmland',
    name: 'Turn soil',
    station: 'hand',
    age: 1,
    inputs: { dirt: 1 },
    output: { id: 'farmland', count: 1 },
    batch: 4, // tilling one square at a time is exactly the tedium to avoid
    blurb: 'Breaks dirt into soil a crop will actually grow in.',
  },
  {
    id: 'sapling',
    name: 'Sapling',
    station: 'hand',
    age: 1,
    inputs: { leaves: 4 },
    output: { id: 'sapling', count: 1 },
    batch: 4,
    blurb: 'Plant these to grow the forest you will claim.',
  },
  {
    id: 'planks',
    name: 'Planks',
    station: 'hand',
    age: 1,
    inputs: { wood: 1 },
    output: { id: 'planks', count: 2 },
    batch: 8,
    blurb: 'Two planks from one log — more wall for the same tree.',
  },
  // White and dark trees grow as thick as oak, and no ready-made building takes their wood: a player with
  // 111 white logs was told there were no planks for a workshop. A wipe of sap makes them oak planks.
  { id: 'planks_from_white', name: 'Oak planks from white wood', station: 'hand', age: 1, inputs: { white_wood: 1 }, output: { id: 'planks', count: 2 }, batch: 8, blurb: 'White wood sawn and stained with sap, as brown as oak.' },
  { id: 'planks_from_dark', name: 'Oak planks from dark wood', station: 'hand', age: 1, inputs: { dark_wood: 1 }, output: { id: 'planks', count: 2 }, batch: 8, blurb: 'Dark wood sawn and scrubbed, as pale as oak.' },

  // --- Age 2: what stone is good for --------------------------------------
  {
    id: 'cobblestone',
    name: 'Cobblestone',
    station: 'hand',
    age: 3,
    inputs: { stone: 1 },
    output: { id: 'cobblestone', count: 2 },
    batch: 8,
    blurb: 'Two rough blocks from one cut one. Cheaper walls, uglier walls.',
  },

  // --- Age 3: the workshop, and the fire ----------------------------------
  //
  // These are the first recipes with a station. Making them at the bench in
  // your pocket would make the workshop a box you build once and never visit,
  // which is the opposite of the point of putting it somewhere.
  //
  // CRAFT-9 part 6: brick and glass left the workshop for the Kiln Oven (a
  // placed block, inside a kiln). They are loaded, fired and drawn in its
  // close-up (duilt/Crucible.js), never crafted from a list. `seconds` is
  // how long one batch fires. Brick was 3 dirt and 1 cobblestone at the
  // workshop; 1 clay is 3 dirt washed by a river, so the earth is the same
  // and the cobblestone is saved.
  {
    id: 'brick',
    name: 'Brick',
    station: 'kiln_oven',
    age: 4,
    inputs: { clay: 1 },
    output: { id: 'brick', count: 2 },
    seconds: 20,
    blurb: 'Clay, shaped and fired. Holds a wall up far better than it has any right to.',
  },
  {
    id: 'cart',
    name: 'Cart',
    station: 'hand',
    age: 3,
    inputs: { planks: 16, wood: 4 },
    output: { id: 'cart', count: 1 },
    blurb: 'Tame a horse (a fruit or carrots in your hand, then Place on it), then use this on it. Forty slots, and you can ride it.',
  },
  {
    id: 'flying_machine',
    name: 'Plainer',
    station: 'workshop',
    age: 4,
    inputs: { planks: 24, wool: 12 },
    output: { id: 'flying_machine', count: 1 },
    blurb: 'Wood and canvas wings, after Leonardo, strapped on like a breastplate. Wear it (Body), climb somewhere high and step off: its wings glide you down, faster than you run. For flying, build a Helix.',
  },
  {
    id: 'time_machine',
    name: 'Time Machine',
    station: 'engineering',
    age: 11,
    inputs: { iron_ingot: 24, gold: 8, glass: 10, diamond: 2, ruby: 2 },
    output: { id: 'time_machine', count: 1 },
    blurb: 'Set it down and Place on it: the Past, where the dinosaurs are. It sets you down by another, the way home.',
  },
  {
    id: 'dino_whistle',
    name: 'Dinosaur Whistle',
    station: 'hand',
    age: 11,
    inputs: { hide: 2, string: 2 },
    output: { id: 'dino_whistle', count: 1 },
    blurb: 'Place to call your tamed dinosaurs: they follow you and fight what comes at you. Place again and they stay where they are.',
  },
  // PAST-2
  {
    id: 'teleport_pad',
    name: 'Teleport Pad',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { steel_panel: 2, neon_cyan: 1, amber: 4 },
    output: { id: 'teleport_pad', count: 1 },
    blurb: 'Set down two and they join. Stand on one and you come out on the other, however far it is, the Past and the Future included.',
  },
  // UNDER-7: `held` keeps it shut until you have held one (DuiltGame's crafting.locked).
  {
    id: 'mining_drill',
    name: 'Mining Drill',
    station: 'engineering',
    age: 9,
    held: 'mining_drill',
    inputs: { iron_block: 6, copper_ingot: 12, chest: 1, diamond: 4 },
    output: { id: 'mining_drill', count: 1 },
    blurb: 'Set it down, put coal in and press Start: it digs a tunnel 5, 7 or 10 blocks wide and keeps what it digs. It stops at buildings, old places, water, lava and your border.',
  },
  // UNDER-4: a wall that slides, what switches it, and the bookcase to hide it behind.
  {
    id: 'mover',
    name: 'Mover',
    station: 'workbench',
    age: 5,
    inputs: { stone: 6, iron_ingot: 2, copper_ingot: 1 },
    output: { id: 'mover', count: 1 },
    blurb: 'Pushes the block you put it against, and up to 12 of the same kind joined to it, 1 to 4 blocks along. A lever within 6 blocks switches it.',
  },
  {
    id: 'lever',
    name: 'Lever',
    station: 'workbench',
    age: 5,
    inputs: { planks: 1, stone: 1, copper_ingot: 1 },
    output: { id: 'lever', count: 2 },
    blurb: 'Put it on a wall or a floor. A tap switches every Mover within 6 blocks.',
  },
  {
    id: 'secret_lever',
    name: 'Secret Lever',
    station: 'workbench',
    age: 5,
    inputs: { bookcase: 1, copper_ingot: 1 },
    output: { id: 'secret_lever', count: 1 },
    blurb: 'A bookcase whose red book is a lever. A tap on it switches every Mover within 6 blocks.',
  },
  {
    id: 'bookcase',
    name: 'Bookcase',
    station: 'workbench',
    age: 4,
    inputs: { planks: 4, leather: 1 },
    output: { id: 'bookcase', count: 2 },
    blurb: 'Two shelves of books, bound in leather. For a study, or a wall with something behind it.',
  },
  // UNDER-6: the goblins' furniture. `goblin`: locked until you have found one of their towns (DuiltGame.townsFound).
  ...[
    ['counting_desk', 'Counting Desk', { planks: 4, brick: 4, copper_ingot: 1 }, 'Brick piers, a plank top and a rack for papers. The ledger is open and the coins are in piles.'],
    ['coin_scales', 'Coin Scales', { copper_ingot: 2, planks: 1 }, 'A brass balance. The gold goes in one pan, the weights in the other.'],
    ['chain_lamp', 'Chain Lamp', { copper_ingot: 2, iron_ingot: 1, glass: 1 }, 'Hangs from a ceiling on its own chain and lights the room under it.'],
    ['gear_clock', 'Gear Clock', { planks: 4, brick: 1, copper_ingot: 2 }, 'A dial over three brass wheels, in an open case. Put it with its back to a wall.'],
    ['iron_bed', 'Iron Bed', { iron_ingot: 2, planks: 2, leaves: 4 }, 'A short bed on an iron frame, with a patchwork quilt. You sleep in it as in any bed.'],
    ['ledger_shelf', 'Ledger Shelf', { planks: 6, brick: 1, copper_ingot: 1 }, 'Five boards of account books, taller than you.'],
    ['strongbox', 'Strongbox', { iron_ingot: 3, brick: 1, gold: 1 }, 'An iron chest with a lock as big as a hand. It holds as much as a chest does.'],
    ['brass_door', 'Brass Door', { copper_ingot: 3, iron_ingot: 1, glass: 1 }, 'Two blocks tall, riveted, with a round window. Place opens and shuts it.'],
  ].map(([id, name, inputs, blurb]) => ({ id, name, station: 'workbench', age: 5, goblin: true, inputs, output: { id, count: 1 }, blurb })),
  {
    id: 'hoe', name: 'Stone Hoe', station: 'hand', age: 1, inputs: { wood: 2, stone: 2 }, output: { id: 'hoe', count: 1 },
    blurb: 'Tap turf or dirt with it to turn the soil, ready for seeds.',
  },
  // FISH-1
  { id: 'fishing_rod', name: 'Fishing Rod', station: 'workbench', age: 5, inputs: { planks: 3, string: 4, iron_ingot: 1 }, output: { id: 'fishing_rod', count: 1 },
    blurb: 'Tap water to cast. Tap when the float goes under, hold to reel, and let go when the fish runs.' },
  // FISH-2
  { id: 'bone_meal', name: 'Bone Meal', station: 'hand', age: 5, inputs: { fish_bone: 1 }, output: { id: 'bone_meal', count: 2 }, batch: 4, blurb: 'Place it on a crop and it grows a stage. On a sapling or a fruit plant it is a day.' },
  { id: 'bone_hook', name: 'Bone Hook', station: 'workbench', age: 5, inputs: { fish_bone: 6, string: 1 }, output: { id: 'bone_hook', count: 1 },
    blurb: 'Keep it in your bag. Fish bite sooner, and the giant of each country takes nothing else.' },
  { id: 'long_rod', name: 'Long Rod', station: 'workbench', age: 6, inputs: { planks: 4, string: 6, iron_ingot: 2, fish_glue: 2 }, output: { id: 'long_rod', count: 1 },
    blurb: 'Casts 19 blocks, and its line takes a third more pull before it snaps.' },
  { id: 'deepwater_orb', name: 'Deepwater Orb', station: 'cauldron', age: 6, inputs: { pearl: 3, fish_scale: 8, fish_glue: 3, glass: 4, amethyst: 1 }, output: { id: 'deepwater_orb', count: 1 }, seconds: 120,
    blurb: 'Keep it in your bag. Under water you never run out of breath, and it lights the dark. Something lies drowned under the old library.' },
  // AGE-7
  { id: 'climbing_claws', name: 'Climbing Claws', station: 'workbench', age: 7, inputs: { beast_claw: 4, leather: 2, iron_ingot: 2 }, output: { id: 'climbing_claws', count: 1 },
    blurb: 'Hold them or wear them on your left hand. Walk into a wall and you climb it. Hold Sneak to hang still, and pull back to let yourself down.' },
  // PAST-1
  {
    id: 'rope',
    name: 'Rope',
    station: 'workbench',
    age: 11,
    inputs: { string: 4, hide: 1 },
    output: { id: 'rope', count: 2 },
    blurb: 'Place it on a wild dinosaur in the Past. Hold to pull while it is calm and ease off while it bucks, then lead it to the pen at your camp.',
  },
  { id: 'amber_block', name: 'Amber Block', station: 'workbench', age: 11, inputs: { amber: 4 }, output: { id: 'amber_block', count: 1 }, blurb: 'Four amber, cast as one block that glows softly.' },
  { id: 'amber_from_block', name: 'Amber', station: 'workbench', age: 11, inputs: { amber_block: 1 }, output: { id: 'amber', count: 4 }, blurb: 'An amber block, back into its four amber.' },
  // The Future's materials (world/future.js): known only once you've read
  // the Archive in its university — see DuiltGame's `locked`.
  {
    id: 'pavement',
    name: 'Pavement',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { stone: 2 },
    output: { id: 'pavement', count: 4 },
    blurb: 'Paving slabs, cut true. The Future\'s streets — and your own.',
  },
  {
    id: 'asphalt',
    name: 'Asphalt',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { gravel: 3, coal: 1 },
    output: { id: 'asphalt', count: 4 },
    blurb: 'Gravel bound in tar: a road that stays a road.',
  },
  {
    id: 'tinted_glass',
    name: 'Tinted Glass',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { glass: 2, iron_ingot: 1 },
    output: { id: 'tinted_glass', count: 2 },
    blurb: 'Blue glass, the towers\' own. You see out; nobody sees in.',
  },
  {
    id: 'steel_panel',
    name: 'Steel Panel',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { iron_ingot: 2, coal: 1 },
    output: { id: 'steel_panel', count: 2 },
    blurb: 'Brushed steel, the bones of a tower.',
  },
  {
    id: 'neon_pink',
    name: 'Neon Pink',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { glass: 2, ruby: 1 },
    output: { id: 'neon_pink', count: 4 },
    blurb: 'Glowing glass. It shines all night, with no flame in it.',
  },
  {
    id: 'neon_cyan',
    name: 'Neon Cyan',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { glass: 2, diamond: 1 },
    output: { id: 'neon_cyan', count: 4 },
    blurb: 'Glowing glass. It shines all night, with no flame in it.',
  },
  {
    id: 'screen',
    name: 'Screen',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { glass: 2, copper_ingot: 2, gold: 1 },
    output: { id: 'screen', count: 2 },
    blurb: 'A pane that lights up. What it shows, you\'ll have to imagine.',
  },
  {
    id: 'maglev_rail',
    name: 'Maglev Rail',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { iron_ingot: 2, copper_ingot: 1 },
    output: { id: 'maglev_rail', count: 4 },
    blurb: 'The track the Future\'s trams float over.',
  },
  {
    id: 'lit_window',
    name: 'Lit Window',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { glass: 2, gold: 1 },
    output: { id: 'lit_window', count: 2 },
    blurb: 'A window with the lights on behind it, all night long.',
  },
  {
    id: 'future_lamp',
    name: 'Future Lamp',
    station: 'engineering',
    age: 11,
    future: true,
    inputs: { glass: 1, iron_ingot: 1, gold: 1 },
    output: { id: 'future_lamp', count: 2 },
    blurb: 'A cold bright street lamp: no oil, no flame.',
  },
  {
    id: 'helix',
    name: 'Helix',
    station: 'engineering',
    age: 8,
    inputs: { iron_ingot: 20, glass: 8, planks: 6 },
    output: { id: 'helix', count: 1 },
    blurb: 'A helicopter. Hold it and Place to set it down; Place on it to climb in. It flies as Creative does: hover, Jump to rise, Sneak to sink. Land and Sneak to get out.',
  },
  {
    id: 'glass',
    name: 'Glass',
    station: 'kiln_oven',
    age: 4,
    inputs: { sand: 2 },
    output: { id: 'glass', count: 1 },
    seconds: 25,
    blurb: 'Sand, taken hot enough to forget it was sand.',
  },

  // --- Age 4: the foundry ---------------------------------------------------
  //
  // Raw ore is not the same thing as what a recipe wants — see the foundry's
  // own note in structures.js. Gold ore smelts straight into the same `gold`
  // item the tavern's jar already fills, rather than a separate currency
  // nothing else in the game would ever ask for.
  {
    id: 'smelt_iron',
    name: 'Smelt iron',
    station: 'foundry',
    age: 5,
    inputs: { iron_ore: 2 },
    output: { id: 'iron_ingot', count: 1 },
    batch: 8,
    blurb: 'Ore, taken hot enough to run clean.',
  },
  {
    id: 'smelt_copper',
    name: 'Smelt copper',
    station: 'foundry',
    age: 5,
    inputs: { copper_ore: 2 },
    output: { id: 'copper_ingot', count: 1 },
    batch: 8,
    blurb: 'The same fire, a softer metal.',
  },
  {
    id: 'smelt_gold',
    name: 'Smelt gold',
    station: 'foundry',
    age: 5,
    inputs: { gold_ore: 3 },
    output: { id: 'gold', count: 1 },
    batch: 6,
    blurb: 'What the tavern jar has always meant by "brought up from a mine."',
  },
  // Asked for directly: a way to coal that isn't a seam in the high peaks or
  // a mine's slow trickle — wood, burned down slow in the foundry. Four logs
  // to one coal, so digging a seam is still the better way.
  {
    id: 'charcoal',
    name: 'Burn charcoal',
    station: 'foundry',
    age: 5,
    inputs: { wood: 4 },
    output: { id: 'coal', count: 1 },
    batch: 8,
    blurb: 'Logs burned down slow, with the air kept out. What a steam engine runs on, if there is no seam to dig.',
  },
  // Coins (batch: "made in the foundry"): gold or copper, struck small.
  {
    id: 'strike_coins',
    name: 'Strike coins',
    station: 'foundry',
    age: 5,
    inputs: { gold: 1 },
    output: { id: 'coin', count: 10 },
    batch: 10,
    blurb: 'One lump of gold, cut and stamped into ten.',
  },
  {
    id: 'strike_copper_coins',
    name: 'Strike copper coins',
    station: 'foundry',
    age: 5,
    inputs: { copper_ingot: 1 },
    output: { id: 'coin', count: 3 },
    batch: 10,
    blurb: 'Worth less than gold, but there is more of it.',
  },
  // Rubies (backlog batch 4): a gem worth a purse of coins.
  {
    id: 'strike_ruby_coins',
    name: 'Strike coins from a ruby',
    station: 'foundry',
    age: 10,
    inputs: { ruby: 1 },
    output: { id: 'coin', count: 25 },
    batch: 4,
    blurb: 'A ruby\'s worth, in coins — the market takes them.',
  },

  // --- Age 5: the expensive end -------------------------------------------
  {
    // Age 4, with the temple: its altar can be a Marble Table, and the
    // table is made from this (reported directly: "Marble table is needed
    // for the temple but I can't build it from the bench").
    id: 'marble',
    name: 'Marble',
    station: 'workshop',
    age: 4,
    inputs: { stone: 4 },
    output: { id: 'marble', count: 1 },
    batch: 4,
    blurb: 'Four rough blocks down to one good one. Nothing else looks like it.',
  },

  // --- Phase 4: half-steps and furniture ----------------------------------
  //
  // Slabs and stairs are hand recipes rather than workshop ones — they are
  // cut planks and cut stone, not a new material, and Age 1 already has both
  // in hand. Furniture waits for the workshop, the same as the rest of what
  // it takes to make a place look like it's lived in rather than just built.
  {
    id: 'slab_plank',
    name: 'Plank Slab',
    station: 'hand',
    age: 1,
    inputs: { planks: 1 },
    output: { id: 'slab_plank', count: 2 },
    batch: 8,
    blurb: 'One plank, cut thin, makes two — a slab is half a block either way.',
  },
  {
    id: 'stairs_plank',
    name: 'Plank Stairs',
    station: 'hand',
    age: 1,
    inputs: { planks: 1 },
    output: { id: 'stairs_plank', count: 1 },
    batch: 6,
    blurb: 'Cut into a step instead of a slab.',
  },
  {
    // Somewhere to keep things that isn't a whole storehouse — and the
    // same box you'll find your things in where you fell.
    id: 'chest',
    name: 'Chest',
    station: 'hand',
    age: 1,
    inputs: { planks: 6 },
    output: { id: 'chest', count: 1 },
    blurb: 'Twenty-seven slots in a box you can put anywhere. Place opens it.',
  },
  {
    // Asked for directly. A town hall comes with one; this makes more, for
    // anywhere else you want to reach your stores from.
    id: 'storage_controller',
    name: 'Storage Controller',
    station: 'hand',
    age: 5,
    inputs: CONTROLLER_PARTS,
    output: { id: 'storage_controller', count: 1 },
    blurb: 'Lists everything in every storehouse, with a search. Place on it to open.',
  },
  // Swords (Phase 6b): at the bench, each a step harder than the last.
  {
    id: 'sword_wood',
    name: 'Wooden Sword',
    station: 'hand',
    age: 1,
    inputs: { wood: 2, planks: 3 },
    output: { id: 'sword_wood', count: 1 },
    blurb: 'Better than fists. Not by as much as you would like.',
  },
  {
    id: 'sword_stone',
    name: 'Stone Sword',
    station: 'hand',
    age: 3,
    inputs: { wood: 2, stone: 5 },
    output: { id: 'sword_stone', count: 1 },
    blurb: 'A stone edge on a wooden grip. Two good blows see off a bandit.',
  },
  {
    id: 'sword_iron',
    name: 'Iron Sword',
    station: 'hand',
    age: 5,
    inputs: { wood: 2, iron_ingot: 3 },
    output: { id: 'sword_iron', count: 1 },
    blurb: 'Foundry iron. Hits hardest and lasts longest.',
  },
  // Homes (playtest, P1): a bed and a painting, both from the first age.
  {
    id: 'bed', name: 'Bed', station: 'hand', age: 1, inputs: { planks: 4, leaves: 3 }, output: { id: 'bed', count: 1 },
    blurb: 'A frame, a mattress stuffed with leaves, a blanket. Two blocks long.',
  },
  {
    id: 'shelf', name: 'Pantry Shelf', station: 'workbench', age: 4, inputs: { planks: 8 }, output: { id: 'shelf', count: 1 },
    blurb: 'Two blocks wide, two levels of six jars. Place a jar on it, or open it with anything else.',
  },
  {
    id: 'spyglass', name: 'Spyglass', station: 'workbench', age: 4, inputs: { planks: 4, glass: 2 }, output: { id: 'spyglass', count: 1 },
    blurb: 'See the places past your border. The higher you stand, the more you see.',
  },
  {
    id: 'painting', name: 'Painting', station: 'hand', age: 1, inputs: { planks: 2, dirt: 1, leaves: 1 }, output: { id: 'painting', count: 1 },
    blurb: 'Earth and leaves for paint. Hang it in your house — Place on it, and that is where you wake after a fall.',
  },
  // The catapult (Phase 6c): put it down, man it, throw stones that break
  // whatever they land on. Ammunition is stone from your bag.
  {
    id: 'catapult',
    name: 'Catapult',
    station: 'hand',
    age: 4,
    inputs: { planks: 10, wood: 4, stone: 6 },
    output: { id: 'catapult', count: 1 },
    blurb: 'A stone-thrower on wheels. Look where you want it to land; it does the rest.',
  },
  {
    id: 'fence',
    name: 'Fence',
    station: 'hand',
    age: 3,
    inputs: { planks: 1 },
    output: { id: 'fence', count: 2 },
    batch: 8,
    blurb: 'Too tall to hop and too tall for anything to climb. What a pen is made of.',
  },
  {
    id: 'gate',
    name: 'Gate',
    station: 'hand',
    age: 3,
    inputs: { planks: 3 },
    output: { id: 'gate', count: 1 },
    blurb: 'The way into a pen. You walk through it; the animals can\'t.',
  },
  {
    id: 'door',
    name: 'Door',
    station: 'hand',
    age: 1,
    inputs: { planks: 4 },
    output: { id: 'door', count: 1 },
    blurb: 'Two blocks tall and hung the way you face. Place opens and shuts it.',
  },
  // Every wood its own set (backlog batch 3, #24–26), made the way oak's is.
  {
    id: 'white_planks',
    name: 'White Planks',
    station: 'hand',
    age: 1,
    inputs: { white_wood: 1 },
    output: { id: 'white_planks', count: 2 },
    batch: 8,
    blurb: 'Two planks from one log of white wood.',
  },
  {
    id: 'fence_white',
    name: 'White Fence',
    station: 'hand',
    age: 3,
    inputs: { white_planks: 1 },
    output: { id: 'fence_white', count: 2 },
    batch: 8,
    blurb: 'Too tall to hop and too tall for anything to climb. What a pen is made of.',
  },
  {
    id: 'gate_white',
    name: 'White Gate',
    station: 'hand',
    age: 3,
    inputs: { white_planks: 3 },
    output: { id: 'gate_white', count: 1 },
    blurb: 'The way into a pen. You walk through it; the animals can\'t.',
  },
  {
    id: 'door_white',
    name: 'White Door',
    station: 'hand',
    age: 1,
    inputs: { white_planks: 4 },
    output: { id: 'door_white', count: 1 },
    blurb: 'Two blocks tall and hung the way you face. Place opens and shuts it.',
  },
  {
    id: 'trapdoor_white',
    name: 'White Trapdoor',
    station: 'hand',
    age: 1,
    inputs: { white_planks: 3 },
    output: { id: 'trapdoor_white', count: 2 },
    batch: 4,
    blurb: 'A door in the floor, or on a wall. Place opens and shuts it.',
  },
  {
    id: 'dark_planks',
    name: 'Dark Planks',
    station: 'hand',
    age: 1,
    inputs: { dark_wood: 1 },
    output: { id: 'dark_planks', count: 2 },
    batch: 8,
    blurb: 'Two planks from one log of dark wood.',
  },
  {
    id: 'fence_dark',
    name: 'Dark Fence',
    station: 'hand',
    age: 3,
    inputs: { dark_planks: 1 },
    output: { id: 'fence_dark', count: 2 },
    batch: 8,
    blurb: 'Too tall to hop and too tall for anything to climb. What a pen is made of.',
  },
  {
    id: 'gate_dark',
    name: 'Dark Gate',
    station: 'hand',
    age: 3,
    inputs: { dark_planks: 3 },
    output: { id: 'gate_dark', count: 1 },
    blurb: 'The way into a pen. You walk through it; the animals can\'t.',
  },
  {
    id: 'door_dark',
    name: 'Dark Door',
    station: 'hand',
    age: 1,
    inputs: { dark_planks: 4 },
    output: { id: 'door_dark', count: 1 },
    blurb: 'Two blocks tall and hung the way you face. Place opens and shuts it.',
  },
  {
    id: 'trapdoor_dark',
    name: 'Dark Trapdoor',
    station: 'hand',
    age: 1,
    inputs: { dark_planks: 3 },
    output: { id: 'trapdoor_dark', count: 2 },
    batch: 4,
    blurb: 'A door in the floor, or on a wall. Place opens and shuts it.',
  },
  // The bow and its arrows (asked for directly).
  {
    id: 'string',
    name: 'String',
    station: 'hand',
    age: 1,
    inputs: { hemp_fibre: 3 },
    output: { id: 'string', count: 1 },
    batch: 4,
    blurb: 'Hemp fibre twisted into string. Bows and arrows need it.',
  },
  {
    id: 'bow',
    name: 'Bow',
    station: 'hand',
    age: 1,
    inputs: { planks: 3, string: 3 },
    output: { id: 'bow', count: 1 },
    blurb: 'Hold it and press Break to shoot. It needs arrows.',
  },
  {
    id: 'arrow',
    name: 'Arrows',
    station: 'hand',
    age: 1,
    inputs: { planks: 1, string: 1 },
    output: { id: 'arrow', count: 4 },
    batch: 4,
    blurb: 'For the bow. They fly far and drop a little as they go.',
  },
  // The wood mill (#32): built at the bench; everything after it is made
  // standing by one, and wood goes further there than by hand.
  {
    id: 'wood_mill',
    name: 'Wood Mill',
    station: 'hand',
    age: 3,
    inputs: { planks: 8, cobblestone: 4 },
    output: { id: 'wood_mill', count: 1 },
    blurb: 'A saw bench. Stand by it and wood goes further. Place on it to use it.',
  },
  {
    id: 'mill_stairs_plank',
    name: 'Plank Stairs (mill)',
    station: 'wood_mill',
    age: 3,
    inputs: { planks: 2 },
    output: { id: 'stairs_plank', count: 3 },
    batch: 6,
    blurb: 'Three steps from two planks.',
  },
  {
    id: 'stripped_log',
    name: 'Stripped Oak Log',
    station: 'wood_mill',
    age: 3,
    inputs: { wood: 1 },
    output: { id: 'stripped_log', count: 1 },
    batch: 8,
    blurb: 'The bark off and the grain showing. Stands or lies like a log.',
  },
  {
    id: 'stripped_log_white',
    name: 'Stripped White Log',
    station: 'wood_mill',
    age: 3,
    inputs: { white_wood: 1 },
    output: { id: 'stripped_log_white', count: 1 },
    batch: 8,
    blurb: 'The bark off and the grain showing. Stands or lies like a log.',
  },
  {
    id: 'stripped_log_dark',
    name: 'Stripped Dark Log',
    station: 'wood_mill',
    age: 3,
    inputs: { dark_wood: 1 },
    output: { id: 'stripped_log_dark', count: 1 },
    batch: 8,
    blurb: 'The bark off and the grain showing. Stands or lies like a log.',
  },
  {
    id: 'cabinet',
    name: 'Cabinet',
    station: 'wood_mill',
    age: 3,
    inputs: { planks: 4 },
    output: { id: 'cabinet', count: 1 },
    blurb: 'Two doors and a top to set things on.',
  },
  {
    id: 'wardrobe',
    name: 'Wardrobe',
    station: 'wood_mill',
    age: 3,
    inputs: { planks: 7 },
    output: { id: 'wardrobe', count: 1 },
    blurb: 'Taller than you, for the bedroom.',
  },
  {
    id: 'bedside_table',
    name: 'Bedside Table',
    station: 'wood_mill',
    age: 3,
    inputs: { planks: 3 },
    output: { id: 'bedside_table', count: 1 },
    blurb: 'A drawer and a top, beside the bed.',
  },
  {
    id: 'panel_plain',
    name: 'Wood Panel',
    station: 'wood_mill',
    age: 3,
    inputs: { planks: 1 },
    output: { id: 'panel_plain', count: 4 },
    batch: 8,
    blurb: 'Boards for an inside wall. Goes flat on the face you point at.',
  },
  {
    id: 'panel_pattern',
    name: 'Patterned Panel',
    station: 'wood_mill',
    age: 3,
    inputs: { planks: 2 },
    output: { id: 'panel_pattern', count: 4 },
    batch: 8,
    blurb: 'Raised squares for an inside wall.',
  },
  {
    id: 'panel_twotone',
    name: 'Two-tone Panel',
    station: 'wood_mill',
    age: 3,
    inputs: { planks: 1, dark_planks: 1 },
    output: { id: 'panel_twotone', count: 4 },
    batch: 8,
    blurb: 'Dark below, light above, a rail between.',
  },
  // Trains (backlog batch 2: "Age 5: a train on a one-block rail ... built
  // from iron"), worked out at the engineering centre.
  {
    id: 'rail',
    name: 'Rail',
    station: 'workshop',
    age: 6,
    inputs: { iron_ingot: 1, planks: 2 },
    output: { id: 'rail', count: 8 },
    batch: 8,
    blurb: 'Two iron rails on wooden sleepers. Lay them in a line; they turn corners and climb a step on their own.',
  },
  // AGE-6: the fair's tents.
  { id: 'tent_red', name: 'Red Tent Cloth', station: 'workshop', age: 6, inputs: { wool: 1, brick: 1 }, output: { id: 'tent_red', count: 8 }, batch: 8, blurb: 'Red and cream stripes for the tents of a Fairground.' },
  { id: 'tent_blue', name: 'Blue Tent Cloth', station: 'workshop', age: 6, inputs: { wool: 1, glass: 1 }, output: { id: 'tent_blue', count: 8 }, batch: 8, blurb: 'Blue and cream stripes for the tents of a Fairground.' },
  {
    id: 'winch',
    name: 'Winch',
    station: 'workshop',
    age: 6,
    inputs: { iron_ingot: 6, planks: 12, string: 6 },
    output: { id: 'winch', count: 1 },
    blurb: 'Set it down, choose a way and put in rails and planks. It digs a shaft down to the caves by itself, then winds your carts up.',
  },
  {
    id: 'mine_cart',
    name: 'Mine Cart',
    station: 'workshop',
    age: 6,
    inputs: { iron_ingot: 5, planks: 6 },
    output: { id: 'mine_cart', count: 1 },
    blurb: 'Carries 27 slots. It rolls down by itself, with you in it if you like. Sent up a Winch\'s line, it empties into a chest beside the last rail.',
  },
  {
    id: 'locomotive',
    name: 'Steam Engine',
    station: 'engineering',
    age: 8,
    inputs: { iron_ingot: 24, brick: 8, planks: 8 },
    output: { id: 'locomotive', count: 1 },
    blurb: 'Eight long, three wide, four high. Set it on a rail, fire it with coal, and Place on it to drive: forward and back, Sneak to get down.',
  },
  {
    id: 'rail_car',
    name: 'Rail Car',
    station: 'engineering',
    age: 8,
    inputs: { iron_ingot: 12, planks: 12 },
    output: { id: 'rail_car', count: 1 },
    blurb: 'Place it on a train to couple it on behind. An engine pulls five.',
  },
  // The stone mill (asked for directly): built by hand, like the wood mill.
  {
    id: 'stone_mill',
    name: 'Stone Mill',
    station: 'hand',
    age: 3,
    inputs: { stone: 10, planks: 4 },
    output: { id: 'stone_mill', count: 1 },
    blurb: 'A grindstone on a block of stone. Stand by it and stone goes further, and it grinds gravel and mushroom flour. Place on it to use it.',
  },
  // What it grinds: gravel from rock, and sand from gravel.
  {
    id: 'mill_gravel',
    name: 'Grind gravel',
    station: 'stone_mill',
    age: 3,
    inputs: { cobblestone: 1 },
    output: { id: 'gravel', count: 2 },
    batch: 8,
    blurb: 'Cobblestone ground down to gravel, for paths and roads.',
  },
  {
    id: 'mill_gravel_stone',
    name: 'Grind gravel from stone',
    station: 'stone_mill',
    age: 3,
    inputs: { stone: 1 },
    output: { id: 'gravel', count: 2 },
    batch: 8,
    blurb: 'Cut stone, ground down to gravel.',
  },
  {
    id: 'mill_sand',
    name: 'Grind sand',
    station: 'stone_mill',
    age: 3,
    inputs: { gravel: 1 },
    output: { id: 'sand', count: 2 },
    batch: 8,
    blurb: 'Gravel ground finer still — sand, for glass and sandstone, far from any beach.',
  },
  // Desert blocks (#33).
  {
    id: 'sandstone',
    name: 'Sandstone',
    station: 'hand',
    age: 1,
    inputs: { sand: 4 },
    output: { id: 'sandstone', count: 1 },
    batch: 8,
    blurb: 'Sand pressed hard. There is plenty more under any desert.',
  },
  {
    id: 'sandstone_brick',
    name: 'Sandstone Brick',
    station: 'hand',
    age: 3,
    inputs: { sandstone: 4 },
    output: { id: 'sandstone_brick', count: 4 },
    batch: 8,
    blurb: 'Sandstone cut into bricks. Counts as stone for a building.',
  },
  {
    id: 'sand_path',
    name: 'Sand Path',
    station: 'hand',
    age: 1,
    inputs: { sand: 2 },
    output: { id: 'sand_path', count: 2 },
    batch: 8,
    blurb: 'A track to walk on. Its corners round off wherever it stops.',
  },
  {
    id: 'wall_sandstone',
    name: 'Sandstone Wall',
    station: 'hand',
    age: 3,
    inputs: { sandstone: 3 },
    output: { id: 'wall_sandstone', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  // Stone brick and chimneys (#19).
  {
    id: 'stone_brick',
    name: 'Stone Brick',
    station: 'hand',
    age: 3,
    inputs: { stone: 4 },
    output: { id: 'stone_brick', count: 4 },
    batch: 8,
    blurb: 'Stone cut into big square blocks. Counts as stone for a building.',
  },
  {
    id: 'wall_stone_brick',
    name: 'Stone Brick Wall',
    station: 'hand',
    age: 3,
    inputs: { stone_brick: 3 },
    output: { id: 'wall_stone_brick', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'chimney_stone_brick',
    name: 'Stone Brick Chimney',
    station: 'hand',
    age: 3,
    inputs: { stone_brick: 3 },
    output: { id: 'chimney_stone_brick', count: 2 },
    batch: 4,
    blurb: 'Stack them through the roof. The top one smokes.',
  },
  {
    id: 'chimney_brick',
    name: 'Brick Chimney',
    station: 'hand',
    age: 4,
    inputs: { brick: 3 },
    output: { id: 'chimney_brick', count: 2 },
    batch: 4,
    blurb: 'Stack them through the roof. The top one smokes.',
  },
  // A wall for every stone (#23).
  {
    id: 'wall_dark_brick',
    name: 'Dark Brick Wall',
    station: 'hand',
    age: 4,
    inputs: { dark_brick: 3 },
    output: { id: 'wall_dark_brick', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_marble',
    name: 'Marble Wall',
    station: 'hand',
    age: 8,
    inputs: { marble: 3 },
    output: { id: 'wall_marble', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_sky_marble',
    name: 'Sky Marble Wall',
    station: 'hand',
    age: 8,
    inputs: { sky_marble: 3 },
    output: { id: 'wall_sky_marble', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_white_stone',
    name: 'White Stone Wall',
    station: 'hand',
    age: 3,
    inputs: { stone_white: 3 },
    output: { id: 'wall_white_stone', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_grey_stone',
    name: 'Dark Grey Stone Wall',
    station: 'hand',
    age: 3,
    inputs: { stone_grey: 3 },
    output: { id: 'wall_grey_stone', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_turquoise',
    name: 'Turquoise Stone Wall',
    station: 'hand',
    age: 3,
    inputs: { stone_turquoise: 3 },
    output: { id: 'wall_turquoise', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_orange',
    name: 'Orange Stone Wall',
    station: 'hand',
    age: 3,
    inputs: { stone_orange: 3 },
    output: { id: 'wall_orange', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'roof_brick',
    name: 'Brick Roof Tiles',
    station: 'hand',
    age: 4,
    inputs: { brick: 1 },
    output: { id: 'roof_brick', count: 2 },
    batch: 8,
    blurb: 'Telhas: a real sloped roof in rows of tiles. Hold them and use the Roof tool.',
  },
  {
    id: 'roof_stone',
    name: 'Stone Roof Tiles',
    station: 'hand',
    age: 1,
    inputs: { stone: 1 },
    output: { id: 'roof_stone', count: 2 },
    batch: 8,
    blurb: 'Slates: the same sloped roof in grey stone.',
  },
  // The storybook look (asked for directly: buildings "need to fit more the
  // mood and vibe of the mobs whimsical and mystical"): coloured shingles,
  // mushroom caps, vines and wisteria, stained glass, fairy lights and a
  // curl of wood. Each opens by the age of the first ready-made design that
  // uses it (starterDesigns.js): the house at Age 1, the storehouse at 3,
  // the market at 5.
  {
    id: 'roof_teal', name: 'Teal Roof Tiles', station: 'hand', age: 1,
    inputs: { stone: 1, leaves: 1 }, output: { id: 'roof_teal', count: 2 }, batch: 8,
    blurb: 'Slates stained teal. Hold them and use the Roof tool.',
  },
  {
    id: 'roof_mint', name: 'Mint Roof Tiles', station: 'hand', age: 1,
    inputs: { stone: 1, leaves: 1, sand: 1 }, output: { id: 'roof_mint', count: 3 }, batch: 8,
    blurb: 'Paler than teal. Mixed in with it, a roof looks mossy.',
  },
  {
    id: 'roof_lilac', name: 'Lilac Roof Tiles', station: 'hand', age: 2,
    inputs: { stone: 1, white_leaves: 1 }, output: { id: 'roof_lilac', count: 2 }, batch: 8,
    blurb: 'Slates stained with blossom, for a roof like a mushroom\'s cap.',
  },
  {
    id: 'trim_curl', name: 'Curled Trim', station: 'hand', age: 1,
    inputs: { planks: 1 }, output: { id: 'trim_curl', count: 2 }, batch: 8,
    blurb: 'A curl of wood for a gable\'s tip or the end of an eave.',
  },
  {
    id: 'vines', name: 'Hanging Vines', station: 'hand', age: 1,
    inputs: { leaves: 2 }, output: { id: 'vines', count: 2 }, batch: 8,
    blurb: 'Hang them under eaves and windowsills.',
  },
  {
    id: 'wisteria', name: 'Wisteria', station: 'hand', age: 2,
    inputs: { white_leaves: 2 }, output: { id: 'wisteria', count: 2 }, batch: 8,
    blurb: 'Lilac flowers to hang from a roof\'s edge or a beam.',
  },
  {
    id: 'cap_red', name: 'Red Mushroom Cap', station: 'hand', age: 3,
    inputs: { dried_red: 1 }, output: { id: 'cap_red', count: 2 }, batch: 8,
    blurb: 'Red with pale spots. Put one on a stem, or let it grow out of a roof.',
  },
  {
    id: 'cap_lilac', name: 'Lilac Mushroom Cap', station: 'hand', age: 3,
    inputs: { dried_lilac: 1 }, output: { id: 'cap_lilac', count: 2 }, batch: 8,
    blurb: 'A lilac cap, spotted pale.',
  },
  {
    id: 'cap_pale', name: 'Pale Mushroom Cap', station: 'hand', age: 3,
    inputs: { dried_pale: 1 }, output: { id: 'cap_pale', count: 2 }, batch: 8,
    blurb: 'A pale cap, spotted cream.',
  },
  {
    id: 'mushroom_stem', name: 'Mushroom Stem', station: 'hand', age: 3,
    inputs: { mushroom_flour: 1 }, output: { id: 'mushroom_stem', count: 2 }, batch: 8,
    blurb: 'The pale stalk a cap sits on.',
  },
  {
    id: 'glass_stained', name: 'Stained Glass', station: 'workshop', age: 4,
    inputs: { glass: 2 }, output: { id: 'glass_stained', count: 2 }, batch: 8,
    blurb: 'Pieces of coloured glass in leading, for a window that glows at night.',
  },
  {
    id: 'fairy_lights', name: 'Fairy Lights', station: 'workshop', age: 4,
    inputs: { glass: 1, string: 1 }, output: { id: 'fairy_lights', count: 4 }, batch: 8,
    blurb: 'A string of little lights to hang along eaves and stalls.',
  },
  {
    id: 'stairs_stone',
    name: 'Stone Stairs',
    station: 'hand',
    age: 3,
    inputs: { stone: 1 },
    output: { id: 'stairs_stone', count: 1 },
    batch: 6,
    blurb: 'Cut into a step instead of a slab.',
  },
  // Owner, 15 November: gold and iron blocks, four ingots each way; torches.
  { id: 'gold_block', name: 'Gold Block', station: 'workbench', age: 5, inputs: { gold: 4 }, output: { id: 'gold_block', count: 1 }, blurb: 'Four ingots, cast as one block to build with.' },
  { id: 'gold_from_block', name: 'Gold Ingots', station: 'workbench', age: 5, inputs: { gold_block: 1 }, output: { id: 'gold', count: 4 }, blurb: 'A gold block, back into its four ingots.' },
  { id: 'diamond_block', name: 'Diamond Block', station: 'workbench', age: 10, inputs: { diamond: 4 }, output: { id: 'diamond_block', count: 1 }, blurb: 'Four diamonds, set as one block to build with.' },
  { id: 'diamond_from_block', name: 'Diamonds', station: 'workbench', age: 5, inputs: { diamond_block: 1 }, output: { id: 'diamond', count: 4 }, blurb: 'A diamond block, back into its four diamonds.' },
  { id: 'iron_block', name: 'Iron Block', station: 'workbench', age: 5, inputs: { iron_ingot: 4 }, output: { id: 'iron_block', count: 1 }, blurb: 'Four ingots, cast as one block to build with.' },
  { id: 'iron_from_block', name: 'Iron Ingots', station: 'workbench', age: 5, inputs: { iron_block: 1 }, output: { id: 'iron_ingot', count: 4 }, blurb: 'An iron block, back into its four ingots.' },
  { id: 'torch', name: 'Torch', station: 'hand', age: 3, inputs: { planks: 1, coal: 1 }, output: { id: 'torch', count: 4 }, blurb: 'A small light. A quarry digs the coal.' },
  // Owner, 12 November, Age 3: "I can't see the lantern in the workbench".
  // Every building's first level up wants a light, and lanterns, chandeliers
  // and firefly lanterns all came at Age 4 at the earliest. A plainer one,
  // stone-shaded with no glass, is made by hand from the start (so it shows
  // on the menu bench and at a placed Workbench, which lists the same).
  {
    id: 'lantern_workbench',
    name: 'Lantern',
    station: 'hand',
    age: 1,
    inputs: { planks: 2, stone: 2 },
    output: { id: 'lantern', count: 1 },
    blurb: 'A stone-shaded lantern, a light for your first buildings.',
  },
  {
    id: 'chandelier',
    name: 'Chandelier',
    station: 'workshop',
    age: 4,
    inputs: { iron_ingot: 1, planks: 1 },
    output: { id: 'chandelier', count: 1 },
    blurb: 'Hangs from a ceiling and lights the whole room from above.',
  },
  {
    id: 'table_oak',
    name: 'Oak Table',
    station: 'workshop',
    age: 4,
    inputs: { planks: 4 },
    output: { id: 'table_oak', count: 1 },
    blurb: 'A tabletop on four legs, not just a block that says table.',
  },
  {
    id: 'chair_oak',
    name: 'Oak Chair',
    station: 'workshop',
    age: 4,
    inputs: { planks: 3 },
    output: { id: 'chair_oak', count: 1 },
    blurb: 'A seat and a back — sit-height, and it actually collides that way.',
  },
  {
    id: 'chair_red',
    name: 'Red Chair',
    station: 'workshop',
    age: 4,
    inputs: { planks: 2, brick: 1 },
    output: { id: 'chair_red', count: 1 },
    blurb: 'The same chair, finished in brick red.',
  },
  {
    id: 'rug_green',
    name: 'Green Rug',
    station: 'workshop',
    age: 4,
    inputs: { leaves: 4 },
    output: { id: 'rug_green', count: 1 },
    blurb: 'Woven from stripped leaves. You walk straight over it — it never collides.',
  },
  {
    id: 'rug_red',
    name: 'Red Rug',
    station: 'workshop',
    age: 4,
    inputs: { leaves: 3, brick: 1 },
    output: { id: 'rug_red', count: 1 },
    blurb: 'The same weave, dyed with crushed brick.',
  },
  {
    id: 'rug_blue',
    name: 'Blue Rug',
    station: 'workshop',
    age: 4,
    inputs: { leaves: 3, glass: 1 },
    output: { id: 'rug_blue', count: 1 },
    blurb: 'The same weave, dyed with ground glass.',
  },
  {
    id: 'table_marble',
    name: 'Marble Table',
    station: 'workshop',
    // With the oak table and the temple it can be the altar of.
    age: 4,
    inputs: { marble: 3 },
    output: { id: 'table_marble', count: 1 },
    blurb: 'The same shape as the oak table, cut from marble instead.',
  },
  // Phase 7a: the decorative pack — all at the bench.
  {
    id: 'dark_stone',
    name: 'Dark Stone',
    station: 'hand',
    age: 4,
    inputs: { stone: 4, dark_wood: 1 },
    output: { id: 'dark_stone', count: 4 },
    batch: 8,
    blurb: 'Stone smoked black over a dark-wood fire. What the Stone Kingdom is built of.',
  },
  {
    id: 'dark_brick',
    name: 'Dark Brick',
    station: 'hand',
    age: 4,
    inputs: { brick: 4, dark_wood: 1 },
    output: { id: 'dark_brick', count: 4 },
    batch: 8,
    blurb: 'Brick fired the same way. Grim, and very hard to argue with.',
  },
  {
    id: 'sky_marble',
    name: 'Sky Marble',
    station: 'hand',
    age: 8,
    inputs: { marble: 2, glass: 1 },
    output: { id: 'sky_marble', count: 2 },
    batch: 4,
    blurb: 'Marble polished until it takes the colour of the sky.',
  },
  {
    id: 'gold_trim',
    name: 'Gold Trim',
    station: 'hand',
    age: 5,
    inputs: { gold: 1, stone: 2 },
    output: { id: 'gold_trim', count: 2 },
    batch: 4,
    blurb: 'A band of gold set into stone, for the edges of something grand.',
  },
  {
    id: 'timber_frame',
    name: 'Timber Frame',
    station: 'hand',
    age: 3,
    inputs: { planks: 2, clay: 1 },
    output: { id: 'timber_frame', count: 2 },
    batch: 8,
    blurb: 'Clay plaster between dark beams. A house that looks like a house.',
  },
  {
    id: 'wall_cobble',
    name: 'Cobblestone Wall',
    station: 'hand',
    age: 3,
    inputs: { cobblestone: 3 },
    output: { id: 'wall_cobble', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_stone',
    name: 'Stone Wall',
    station: 'hand',
    age: 3,
    inputs: { stone: 3 },
    output: { id: 'wall_stone', count: 4 },
    batch: 8,
    blurb: 'A low stone wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_brick',
    name: 'Brick Wall',
    station: 'hand',
    age: 4,
    inputs: { brick: 3 },
    output: { id: 'wall_brick', count: 4 },
    batch: 8,
    blurb: 'A low brick wall that joins its neighbours, with a post at every turn.',
  },
  {
    id: 'wall_dark',
    name: 'Dark Stone Wall',
    station: 'hand',
    age: 4,
    inputs: { dark_stone: 3 },
    output: { id: 'wall_dark', count: 4 },
    batch: 8,
    blurb: 'A low wall of dark stone, the way the Stone Kingdom builds them.',
  },
  {
    id: 'pillar_stone',
    name: 'Stone Pillar',
    station: 'hand',
    age: 4,
    inputs: { stone: 3 },
    output: { id: 'pillar_stone', count: 2 },
    batch: 6,
    blurb: 'Stack them: a base grows at the bottom and a capital at the top.',
  },
  {
    id: 'pillar_marble',
    name: 'Marble Pillar',
    station: 'hand',
    age: 8,
    inputs: { marble: 2 },
    output: { id: 'pillar_marble', count: 2 },
    batch: 6,
    blurb: 'Stack them: a base grows at the bottom and a capital at the top.',
  },
  {
    id: 'pillar_dark',
    name: 'Dark Pillar',
    station: 'hand',
    age: 4,
    inputs: { dark_stone: 2 },
    output: { id: 'pillar_dark', count: 2 },
    batch: 6,
    blurb: 'Stack them: a base grows at the bottom and a capital at the top.',
  },
  {
    id: 'trapdoor',
    name: 'Trapdoor',
    station: 'hand',
    age: 1,
    inputs: { planks: 3 },
    output: { id: 'trapdoor', count: 2 },
    batch: 4,
    blurb: 'A door in the floor. Place opens and shuts it.',
  },
  // Played on: "can't craft a framed window ... to build a house". It came
  // in at Age 3 and wanted glass, which only a workshop makes — so the whole
  // time you were building houses it wasn't on the bench at all. A rough
  // pane of fused sand in a plank frame, by hand, from the first age.
  {
    id: 'window',
    name: 'Framed Window',
    station: 'hand',
    age: 1,
    inputs: { planks: 2, sand: 2 },
    output: { id: 'window', count: 1 },
    batch: 6,
    blurb: 'A pane in a wooden frame, with a cross of glazing bars. For a house\'s walls.',
  },
  {
    id: 'vase',
    name: 'Vase',
    station: 'hand',
    age: 3,
    inputs: { clay: 2 },
    output: { id: 'vase', count: 1 },
    batch: 4,
    blurb: 'A painted vase, for a shelf or a doorstep.',
  },
  // CRAFT-9 part 6: the Kiln Oven fires a vase from half the clay the vase
  // above takes (owner, 16 November: "it should be less expensive in these
  // machines"). That one is a hand recipe of Age 3, so IMP-19 makes it at the
  // Workbench; it stays for Age 3, before the oven. The plan's table says 2
  // clay here; the owner's answer (a machine always costs less) wins.
  {
    id: 'kiln_vase',
    name: 'Vase',
    station: 'kiln_oven',
    age: 4,
    inputs: { clay: 1 },
    output: { id: 'vase', count: 1 },
    seconds: 30,
    blurb: 'A vase fired hard in the oven, for a shelf or a doorstep.',
  },
  {
    id: 'urn',
    name: 'Urn',
    station: 'hand',
    age: 5,
    inputs: { copper_ingot: 2 },
    output: { id: 'urn', count: 1 },
    batch: 4,
    blurb: 'A lidded bronze urn with handles.',
  },
  {
    id: 'banner_white',
    name: 'White Banner',
    station: 'hand',
    age: 4,
    inputs: { wool: 3, planks: 1 },
    output: { id: 'banner_white', count: 1 },
    batch: 2,
    blurb: 'White, with the gold sun of the Sky Kingdom.',
  },
  {
    id: 'banner_black',
    name: 'Black Banner',
    station: 'hand',
    age: 4,
    inputs: { wool: 3, planks: 1, dark_wood: 1 },
    output: { id: 'banner_black', count: 1 },
    batch: 2,
    blurb: 'Black, with the red tower of the Stone Kingdom.',
  },
  {
    id: 'jar',
    name: 'Glass jar',
    station: 'hand',
    age: 4,
    inputs: { glass: 1 },
    output: { id: 'jar', count: 1 },
    batch: 8,
    blurb: 'Empty, with a cork. Take it out at night, to where the fireflies are.',
  },
  {
    id: 'firefly_lantern',
    name: 'Firefly Lantern',
    station: 'hand',
    age: 4,
    inputs: { fireflies: 1, planks: 1 },
    output: { id: 'firefly_lantern', count: 1 },
    batch: 4,
    blurb: 'A jar of fireflies you caught, set in a frame. A soft green light, the way the Sky Kingdom lights its paths.',
  },
];

// Seeds are distinct inventory items, so each crop can be composted without
// inventing an ingredient-substitution rule for the recipe system.
for (const crop of CROPS) RECIPES.push({
  id: `compost_${crop.kind}`, name: `Compost — ${crop.name} Seeds`, station: 'compost', age: 2,
  inputs: { leaves: 4, [`seeds_${crop.kind}`]: 1 }, output: { id: 'compost', count: 1 },
  blurb: 'Mix four leaves with a spare seed. Place it on one growing crop, or add it to a farm to move all its growing crops ahead one stage.',
});

// Furniture in every wood (backlog batch 3): each oak piece's recipe again,
// where it's made and for as much, in white or dark planks.
for (const [key, id] of FURNITURE_ITEM) {
  const [wood, piece] = key.split(':');
  if (wood === 'oak') continue;
  const oak = RECIPES.find((r) => r.output.id === FURNITURE_ITEM.get(`oak:${piece}`) && !r.inputs.dark_planks);
  const planks = `${wood}_planks`;
  RECIPES.push({
    ...oak, id, name: oak.name.replace(/^(Oak |Wood )?/, `${wood[0].toUpperCase()}${wood.slice(1)} `),
    inputs: Object.fromEntries(Object.entries(oak.inputs).map(([k, n]) => [k === 'planks' ? planks : k, n])),
    output: { ...oak.output, id },
  });
}

// The Temple (Phase 7c). Offerings turn what you have into devotion; a
// chapel (tier 1) blesses water. PLAY-11: the rings are forged at a forge
// once a High Temple (tier 4) stands — the White or the Black, and once one
// is forged the other is closed to you for good (`ring`, Crafting's `locked`).
RECIPES.push(
  { id: 'offer_fruit', name: 'Offer apples', station: 'temple', age: 4, inputs: { apple: 6 }, output: { id: 'devotion', count: 1 }, batch: 6, blurb: 'Laid on the altar.' },
  { id: 'offer_harvest', name: 'Offer a harvest', station: 'temple', age: 4, inputs: { vegetables: 4 }, output: { id: 'devotion', count: 1 }, batch: 6, blurb: 'The first of what the farm gave.' },
  { id: 'offer_meat', name: 'Offer a meal', station: 'temple', age: 4, inputs: { cooked_meat: 2 }, output: { id: 'devotion', count: 1 }, batch: 6, blurb: 'A feast for the god, eaten by the priests.' },
  { id: 'offer_gold', name: 'Offer gold', station: 'temple', age: 4, inputs: { gold: 1 }, output: { id: 'devotion', count: 2 }, batch: 8, blurb: 'Gold buys devotion faster than anything.' },
  { id: 'offer_candle', name: 'Light a candle', station: 'temple', age: 4, inputs: { lantern: 1 }, output: { id: 'devotion', count: 1 }, batch: 4, blurb: 'A light left burning at the altar.' },
  // Calçada portuguesa (playtest, P9): knapped at the bench, white from
  // stone, dark from dark stone, and the wave from both.
  { id: 'calcada', name: 'Calçada', station: 'hand', age: 3, inputs: { stone: 2 }, output: { id: 'calcada', count: 4 }, batch: 8, blurb: 'Little white setts, for a road or a square.' },
  { id: 'calcada_dark', name: 'Dark Calçada', station: 'hand', age: 3, inputs: { stone: 1, dark_stone: 1 }, output: { id: 'calcada_dark', count: 4 }, batch: 8, blurb: 'Little dark setts, for a pattern in the white.' },
  { id: 'calcada_wave', name: 'Calçada Wave', station: 'hand', age: 3, inputs: { calcada: 2, calcada_dark: 1 }, output: { id: 'calcada_wave', count: 3 }, batch: 6, blurb: 'The wave of dark through white, as on a Lisbon square.' },
  // Drinks (playtest, P5): a few minutes better at something — see config/drinks.js.
  { id: 'beer', name: 'Beer', station: 'workshop', age: 4, inputs: { potato: 3 }, output: { id: 'beer', count: 2 }, batch: 4, blurb: 'Potatoes, mashed and left to work. Quicker blows for three minutes.' },
  { id: 'kombucha', name: 'Kombucha', station: 'workshop', age: 4, inputs: { apple: 2, leaves: 1 }, output: { id: 'kombucha', count: 2 }, batch: 4, blurb: 'Fruit and leaf tea, soured. +2 on every hit for three minutes.' },
  { id: 'coffee', name: 'Coffee', station: 'workshop', age: 4, inputs: { coffee_beans: 3 }, output: { id: 'coffee', count: 2 }, batch: 4, blurb: 'Roasted, ground and brewed. Faster on your feet for three minutes.' },
  { id: 'weapon_rack', name: 'Weapon Rack', station: 'hand', age: 8, inputs: { planks: 3, iron_ingot: 2 }, output: { id: 'weapon_rack', count: 1 }, batch: 4, blurb: 'Arms on a rack, ready to hand. A barracks needs one.' },
  { id: 'training_dummy', name: 'Training Dummy', station: 'hand', age: 8, inputs: { planks: 2, wool: 1, leaves: 2 }, output: { id: 'training_dummy', count: 1 }, batch: 4, blurb: 'Something to hit that doesn\'t hit back.' },
  { id: 'archery_target', name: 'Archery Target', station: 'hand', age: 8, inputs: { planks: 2, wool: 1 }, output: { id: 'archery_target', count: 1 }, batch: 4, blurb: 'Rings to aim at, white to gold.' },
  { id: 'war_tent', name: 'War Tent', station: 'hand', age: 8, inputs: { wool: 4, planks: 2 }, output: { id: 'war_tent', count: 1 }, batch: 2, blurb: 'Somewhere to sleep on the march. Place on it to make camp there.' },
  { id: 'campfire', name: 'Campfire', station: 'hand', age: 3, inputs: { planks: 2, stone: 2 }, output: { id: 'campfire', count: 1 }, batch: 4, blurb: 'A ring of stones and a fire in it.' },
  { id: 'sky_lift', name: 'Sky Lift', station: 'hand', age: 10, inputs: { gold: 2, chain: 2, planks: 2 }, output: { id: 'sky_lift', count: 1 }, batch: 1, blurb: 'A winch in gold, as the Sky Kingdom makes them. Only the ones at its anchor towers go anywhere.' },
  { id: 'chain', name: 'Chain', station: 'hand', age: 5, inputs: { iron_ingot: 1 }, output: { id: 'chain', count: 4 }, batch: 4, blurb: 'Iron links, a block of them at a time. Hang a lantern from it.' },
  { id: 'war_horn', name: 'War Horn', station: 'hand', age: 10, inputs: { hide: 2, gold: 1, planks: 1 }, output: { id: 'war_horn', count: 1 }, blurb: 'Sound it and the Stone Kingdom\'s next round comes now, not when it likes. After the war is won, it calls rounds past the tenth.' },
  { id: 'holy_water', name: 'Holy Water', station: 'temple', tier: 1, age: 4, inputs: { glass: 1, devotion: 1 }, output: { id: 'holy_water', count: 2 }, batch: 4, blurb: 'Blessed at a chapel or better. Drink it to heal four hearts.' },
  // CRAFT3D-5 (owner: "Crafting the dark and sky ring would be nice to have
  // this mechanic too in the forge"): the same rings hammered at a forge, once
  // a temple has been raised to its fourth level (DuiltGame's `locked`).
  {
    id: 'ring_white_forge', name: 'Forge the Sky Ring', station: 'forge', age: 4, ring: 'white', needsTemple: 4,
    inputs: { sunstone: 3, gold: 4, devotion: 12 }, output: { id: 'ring_white', count: 1 },
    blurb: 'Hammered on the anvil. Gold and Sunstone: you move faster and jump higher. The Stone Ring is closed to you after.',
  },
  {
    id: 'ring_black_forge', name: 'Forge the Stone Ring', station: 'forge', age: 4, ring: 'black', needsTemple: 4,
    inputs: { nightstone: 3, obsidian: 4, devotion: 12 }, output: { id: 'ring_black', count: 1 },
    blurb: 'Hammered on the anvil. Obsidian and Nightstone: a dark spark hurts whoever strikes you. The Sky Ring is closed to you after.',
  },
  // IMP-45: the best weapon in the game, from what dragons shed.
  { id: 'dragon_axe', name: 'Dragon Axe', station: 'forge', age: 8, inputs: { dragon_scale: 6, dragon_claw: 3, diamond: 2, wood: 2 }, output: { id: 'dragon_axe', count: 1 },
    tools: ['weapon_mold'], blurb: 'One blow fells any animal, dinosaur, dragon or person, but not a god. Held, you heal without eating.' },
  // CRAFT3D-2 (owner: "I'm seeing string, with a tool to treat hemp"): a
  // spinning wheel twists the fibre into more string than hands do.
  { id: 'string_spun', name: 'String', station: 'spinning_wheel', age: 1, inputs: { hemp_fibre: 3 }, output: { id: 'string', count: 2 }, batch: 4, blurb: 'Spun on the wheel: twice what your hands twist from the same fibre.' },
  { id: 'spinning_wheel', name: 'Spinning Wheel', station: 'hand', age: 1, inputs: { planks: 4, wood: 1 }, output: { id: 'spinning_wheel', count: 1 }, blurb: 'Place it, then spin hemp fibre, wool or cotton into string on it.' },
);

// Tools past stone (backlog batch 2), from config/tiers.js.
RECIPES.push(...tieredRecipes());

// Study at a university (backlog batch 2: "university research raises
// [the skills]"). One recipe a skill a level; only the next one for where
// you stand is ever offered (Crafting's `hidden`). It makes no item: the
// skill goes up a level (DuiltGame.study). Planks and stone to begin with,
// and gold as well past level 4, so the last levels wait on the mine.
for (const s of SKILLS) {
  for (let level = 1; level <= MAX_LEVEL; level++) {
    RECIPES.push({
      id: `study_${s.id}_${level}`, name: `Study ${s.name.toLowerCase()}`, station: 'university', age: 4,
      study: s.id, level,
      inputs: { planks: 3 * level, stone: 2 * level, ...(level > 4 ? { gold: level - 4 } : {}) },
      output: { id: null, count: 1 },
      result: `${s.name} level ${level}`,
      blurb: `Raises your ${s.name.toLowerCase()} to level ${level}: ${s.describe(level).replace(/^./, (c) => c.toLowerCase())}.`,
    });
  }
}
// And engineering, once: what an Engineering Centre needs before it can be raised.
RECIPES.push({
  id: 'study_engineering', name: 'Research engineering', station: 'university', age: 4,
  study: 'engineering', level: 1,
  inputs: { planks: 16, stone: 16 }, output: { id: null, count: 1 },
  result: 'Engineering',
  blurb: 'Wheels, axles and frames. Lets you raise an Engineering Centre.',
});

// Armour (Phase 7b): each piece at the bench, from config/armour.js.
for (const p of ARMOUR_PIECES) {
  if (!p.inputs) continue; // found, never made
  RECIPES.push({
    id: p.id, name: p.name, station: 'hand', age: p.age, inputs: p.inputs, output: { id: p.id, count: 1 },
    blurb: `${p.points} armour, worn on the ${p.slot === 'body' ? 'body' : p.slot}. ${p.madeBy}.`,
  });
}

// Shields (IMP-23): by hand, held in the left hand.
for (const s of SHIELDS) {
  RECIPES.push({
    id: s.id, name: s.name, station: 'hand', age: s.age, inputs: s.inputs, output: { id: s.id, count: 1 },
    blurb: `${s.points} armour in your left hand, and it turns aside ${Math.round(s.block * 100)}% of blows. ${s.madeBy}.`,
  });
}

// Backpacks (batch 3, #1): at the bench, worn on your back for more bag slots.
for (const b of BACKPACKS) {
  RECIPES.push({
    id: b.id, name: b.name, station: 'hand', age: b.age, inputs: b.inputs, output: { id: b.id, count: 1 },
    blurb: `Worn on your back: ${b.slots} more slots in your bag. ${b.madeBy}.`,
  });
}

// Upgrades (playtest, P6): laid on at a chapel or better — the piece,
// devotion and one thing that suits it. See config/upgrades.js.
for (const [key, e] of Object.entries(UPGRADES)) {
  const bases = e.weapon ? UPGRADABLE_SWORDS : ARMOUR_PIECES.filter((p) => e.slots.includes(p.slot)).map((p) => p.id);
  for (const base of bases) {
    const id = upgradedId(base, key);
    RECIPES.push({
      id, name: `Upgrade: ${e.name}`, station: 'temple', tier: 2, age: 4,
      inputs: { [base]: 1, devotion: e.devotion, ...e.inputs }, output: { id, count: 1 },
      blurb: `Lays ${e.name} on it — ${e.says}.`,
    });
  }
}

// At the stone mill (asked for directly: "make all the variations easier and
// cheaper"): stone cut into bricks and setts, half as much again for the same
// stone. Not the slab (two slabs make a whole stone block, and that breaks
// back into stone) nor anything that turns back into raw stone: no loop at
// the mill makes stone out of nothing.
const STONE_MILLED = ['stone_brick', 'sandstone_brick', 'calcada', 'calcada_dark'];
// CRAFT-9 part 4: the Mason's Bench shapes cut stone, at the mill's old
// yields (a wall: 3 stone into 6 at the bench, 4 at the old workbench copy).
// The 24 workbench copies go: these are made only at the bench, as the
// bricks and setts are only at the mill. The roof slate keeps its Age 1 hand
// recipe (1 stone into 2); the bench gives 3.
const MASON_SHAPED = [
  'stairs_stone', 'roof_stone', 'roof_brick',
  'wall_stone', 'wall_cobble', 'wall_brick', 'wall_dark', 'wall_stone_brick', 'wall_sandstone', 'wall_dark_brick',
  'wall_marble', 'wall_sky_marble', 'wall_white_stone', 'wall_grey_stone', 'wall_turquoise', 'wall_orange',
  'chimney_stone_brick', 'chimney_brick', 'pillar_stone', 'pillar_marble', 'pillar_dark', 'calcada_wave',
];
const MASON_STEPS = ['Chalk the marks', 'Chisel along them'];
for (const [ids, station, prefix] of [[STONE_MILLED, 'stone_mill', 'stone_mill_'], [MASON_SHAPED, 'masons_bench', 'mason_']]) {
  for (const id of ids) {
    const r = RECIPES.find((x) => x.id === id);
    RECIPES.push({
      ...r, id: `${prefix}${id}`, station, age: Math.max(3, r.age),
      output: { ...r.output, count: Math.ceil(r.output.count * 1.5) }, batch: r.batch ?? 8,
      ...(station === 'masons_bench' ? { steps: MASON_STEPS } : {}),
      blurb: `${r.blurb ?? ''} ${station === 'stone_mill' ? 'Half as much again at the stone mill.' : "Shaped at the Mason's Bench."}`.trim(),
    });
  }
}
// The workbench copies of what the mill cuts and the bench shapes (24, all
// from Age 3 on). A copy made by hand in Ages 1 and 2 (the roof slate) stays,
// and so does the stone brick: it is cut at the mill already.
const MASON_COPIES = new Set([...STONE_MILLED, ...MASON_SHAPED].filter((id) => id !== 'stone_brick'));
for (let i = RECIPES.length - 1; i >= 0; i--) {
  const r = RECIPES[i];
  if (MASON_COPIES.has(r.id) && r.station === 'hand' && r.age > 2) RECIPES.splice(i, 1);
}
RECIPES.push(
  { id: 'masons_bench', name: "Mason's Bench", station: 'hand', age: 3, inputs: { stone: 6, planks: 4 }, output: { id: 'masons_bench', count: 1 },
    blurb: 'A stone-topped bench with a chisel. Place it and tap the chalk marks: cut stone becomes walls, slabs, stairs, pillars, chimneys and roofs.' },
  // New at the bench: the stone slab. Two slabs, as at the workbench: a third would make stone from nothing.
  { id: 'mason_slab_stone', name: 'Stone Slab', station: 'masons_bench', age: 3, inputs: { stone: 1 }, output: { id: 'slab_stone', count: 2 }, batch: 8,
    steps: MASON_STEPS, blurb: "Stone split into two slabs at the Mason's Bench." },
);

// CRAFT-9 part 5: the plain stone brick recipe (4 stone for 4) goes. The mill's
// copy (4 stone for 6) is the one stone brick recipe. Its id stays
// `stone_mill_stone_brick`; StationWork.RENAMED_RECIPES maps the old id to it.
RECIPES.splice(RECIPES.findIndex((x) => x.id === 'stone_brick'), 1);

// Processing and reusable tools are applied to every recipe variant, including
// the mill alternatives, so a second recipe cannot bypass the work tools.
// IMP-10 step 3: the mallet is no longer a bag tool (the Joinery Bench is
// placed); the item stays so old bags keep it. The plane stays for bows.
const CARPENTRY_TOOLS = ['carpentry_saw', 'carpentry_chisel'];
RECIPES.push(
  { id: 'forge', name: 'Forge', station: 'hand', age: 3, inputs: { stone: 12, clay: 4 }, output: { id: 'forge', count: 1 }, blurb: 'Place a forge for darkening rock and shaping weapons over a fire.' },
  // IMP-6, phase 1: the plane is placed, and gives more planks. A log is two
  // planks by hand; at the bench it is three, from the second age on.
  { id: 'planing_bench', name: 'Planing Bench', station: 'hand', age: 1, inputs: { planks: 6, stone: 2 }, output: { id: 'planing_bench', count: 1 }, blurb: 'A bench with a plane set in it. Place it, stand by it and logs give three planks, not two.' },
  { id: 'bench_planks', name: 'Planks (planing bench)', station: 'planing_bench', age: 1, inputs: { wood: 1 }, output: { id: 'planks', count: 3 }, batch: 8, steps: ['Set the log on the bench', 'Plane it square'], blurb: 'Three planks to a log at the planing bench, not two.' },
  { id: 'bench_planks_white', name: 'White Planks (planing bench)', station: 'planing_bench', age: 1, inputs: { white_wood: 1 }, output: { id: 'white_planks', count: 3 }, batch: 8, steps: ['Set the log on the bench', 'Plane it square'], blurb: 'Three planks to a log of white wood at the planing bench, not two.' },
  { id: 'bench_planks_dark', name: 'Dark Planks (planing bench)', station: 'planing_bench', age: 1, inputs: { dark_wood: 1 }, output: { id: 'dark_planks', count: 3 }, batch: 8, steps: ['Set the log on the bench', 'Plane it square'], blurb: 'Three planks to a log of dark wood at the planing bench, not two.' },
  { id: 'joinery_bench', name: 'Joinery Bench', station: 'hand', age: 2, inputs: { planks: 6, wood: 2, stone: 2 }, output: { id: 'joinery_bench', count: 1 }, blurb: 'A bench with a mallet and pegs. Place it and stand by it: doors, trapdoors and chests take fewer planks, and fences and gates are made only here.' },
  // CRAFT-9 part 5: the bleach bucket is the Wash Tub. The id stays so old
  // worlds and bags keep it.
  { id: 'bleach_bucket', name: 'Wash Tub', station: 'hand', age: 3, inputs: { bucket_water: 1, wood: 2 }, output: { id: 'bleach_bucket', count: 1 }, blurb: 'Burn wood for ash and mix with water. Place the tub, then wash stone or wood in it.' },
  { id: 'stone_white', name: 'Wash White Stone', station: 'bleach_bucket', age: 3, inputs: { stone: 2 }, output: { id: 'stone_white', count: 2 }, batch: 8, steps: ['Place rock in the bath', 'Wash and lift out'], blurb: 'Wash rock in wood-ash bleach in the tub to bring out its pale surface.' },
  { id: 'stone_grey', name: 'Temper Grey Stone', station: 'forge', age: 3, inputs: { stone: 4, wood: 1 }, output: { id: 'stone_grey', count: 4 }, batch: 8, steps: ['Load the rock', 'Heat and cool'], blurb: 'A short firing darkens rock to grey.' },
  // Wood takes the same two treatments as rock: a wash in the bleach bucket to
  // bring out pale grain, a firing in the forge to char it dark. One unit in,
  // one unit out; the forge also burns one as fuel.
  { id: 'wood_white', name: 'Bleach White Log', station: 'bleach_bucket', age: 3, inputs: { wood: 2 }, output: { id: 'white_wood', count: 2 }, batch: 8, steps: ['Lay the logs in the bath', 'Wash and dry'], blurb: 'Wash logs in wood-ash bleach in the tub to bring out a pale grain.' },
  { id: 'wood_dark', name: 'Char Dark Log', station: 'forge', age: 3, inputs: { wood: 5 }, output: { id: 'dark_wood', count: 4 }, batch: 8, steps: ['Load the logs', 'Char and cool'], blurb: 'A slow firing chars logs dark. One log in five is burnt as fuel.' },
  // CRAFT-9 part 5: orange stone is washed at the Wash Tub, not ground at the mill.
  { id: 'stone_orange', name: 'Wash Orange Stone', station: 'bleach_bucket', age: 3, inputs: { stone: 4, clay: 1 }, output: { id: 'stone_orange', count: 4 }, batch: 8, steps: ['Mix the clay tint into the bath', 'Wash and lift out'], blurb: 'Wash rock in a warm clay bath to tint it orange.' },
  { id: 'wash_clay', name: 'Wash Clay', station: 'hand', age: 1, needs: 'water', inputs: { dirt: 3 }, output: { id: 'clay', count: 1 }, batch: 8, steps: ['Sift the earth', 'Wash out the clay'], blurb: 'Wash earth by the river to separate the clay. A source for your first forge.' },
  { id: 'weapon_mold', name: 'Weapon Mold', station: 'hand', age: 3, inputs: { clay: 3, stone: 1 }, output: { id: 'weapon_mold', count: 1 }, blurb: 'A reusable clay mold for casting weapon blanks.' },
  ...CARPENTRY_TOOLS.map((id) => ({ id, name: id.split('_').map(word => word[0].toUpperCase() + word.slice(1)).join(' '), station: 'hand', age: 1, inputs: { wood: 2, stone: 2 }, output: { id, count: 1 }, blurb: 'A reusable carpenter’s tool. Furniture, beds, paintings and bows need only the saw in your bag; the chisel is for wooden swords.' })),
);
const furniture = new Set([...FURNITURE_ITEM.values(), 'bed', 'painting', 'chair_red', 'panel_twotone']);
for (const r of RECIPES) {
  if (furniture.has(r.output.id)) {
    // One tool is enough: the saw. (It used to ask for all four of the kit at
    // once, which nobody could meet early in the game.)
    r.tools = ['carpentry_saw'];
    r.steps = ['Measure and saw', 'Fit the joints', 'Assemble'];
  }
  if (['cobblestone', 'stone_brick'].includes(r.output.id)) {
    r.station = 'stone_mill';
    r.steps = ['Load the rock', 'Cut and dress'];
  }
  // CRAFT-9 part 4: marble is dressed at the Mason's Bench (the recipe id stays).
  if (r.id === 'marble') {
    r.station = 'masons_bench';
    r.steps = MASON_STEPS;
  }
  if (r.id === 'marble') r.age = 3;
  if (r.output.id === 'sky_marble') r.steps = ['Grind the glass polish', 'Polish the marble'];
  if (['dark_stone', 'dark_brick'].includes(r.id)) {
    r.station = 'forge';
    r.steps = ['Load the hearth', 'Fire and cool'];
  }
  // CRAFT-9: the bow is made by hand again; the Planing Bench only planes planks.
  if (r.id === 'bow') r.tools = ['carpentry_saw'];
  if (/^sword_/.test(r.output.id) && !r.name.startsWith('Upgrade:')) {
    const metal = !['sword_wood', 'sword_stone'].includes(r.output.id);
    r.tools = metal ? ['weapon_mold'] : ['carpentry_chisel'];
    if (metal) r.station = 'forge';
    r.steps = metal ? ['Pack the mold', 'Forge the blank', 'Finish the edge'] : ['Shape the blank', 'Fit the grip'];
  }
}

// IMP-10 step 3, CRAFT-9 part 2: the Joinery Bench joins boards into one
// piece. Each row is [hand recipe id, planks, count]. Door, trapdoor and chest
// keep their hand recipe (Ages 1 and 2) and cost fewer planks here: door 3
// not 4, trapdoor 2 not 3, chest 4 not 6. Fences and gates have no hand
// recipe any more: the loop below copies them to the bench and then deletes
// the workbench copy.
const JOINED = [
  ['fence', 1, 3], ['fence_white', 1, 3], ['fence_dark', 1, 3],
  ['gate', 2, 1], ['gate_white', 2, 1], ['gate_dark', 2, 1],
  ['door', 3, 1], ['door_white', 3, 1], ['door_dark', 3, 1],
  ['trapdoor', 2, 2], ['trapdoor_white', 2, 2], ['trapdoor_dark', 2, 2],
  ['chest', 4, 1],
];
const BENCH_ONLY = /^(fence|gate)/;
for (const [id, planks, count] of JOINED) {
  const r = RECIPES.find((x) => x.id === id);
  if (!r) continue;
  const wood = Object.keys(r.inputs)[0];
  RECIPES.push({
    ...r, id: `joinery_${id}`, station: 'joinery_bench', age: Math.max(2, r.age),
    inputs: { [wood]: planks }, output: { ...r.output, count }, batch: r.batch ?? 8,
    steps: ['Cut the joints', 'Peg them with the mallet'],
    blurb: `${r.blurb ?? ''} ${BENCH_ONLY.test(id) ? 'Joined at the joinery bench.' : 'Fewer planks at the joinery bench.'}`.trim(),
  });
}
for (let i = RECIPES.length - 1; i >= 0; i--) if (BENCH_ONLY.test(RECIPES[i].id) && RECIPES[i].station !== 'joinery_bench') RECIPES.splice(i, 1);

// CRAFT-9 part 2: the wood mill saws plank slabs and trim, three to a plank
// (by hand: two). Pushed after the hand recipes so a lookup by output id finds
// the hand recipe, and its age, first.
RECIPES.push(
  { id: 'mill_slab_plank', name: 'Plank Slab (mill)', station: 'wood_mill', age: 3, inputs: { planks: 1 }, output: { id: 'slab_plank', count: 3 }, batch: 8, blurb: 'Three slabs from one plank at the mill, not two by hand.' },
  { id: 'mill_trim_curl', name: 'Curled Trim (mill)', station: 'wood_mill', age: 3, inputs: { planks: 1 }, output: { id: 'trim_curl', count: 3 }, batch: 8, blurb: 'Three curls from one plank at the mill, not two by hand.' },
);

// IMP-19: the bench from the menu keeps Ages 1 and 2 ("on the bench that I
// have from the menu I should only be able to craft the more simple stuff").
// Everything made by hand from Age 3 on moves to a placed Workbench, made by
// hand from Age 1 (owner, 12 November: "I prefer to have workbench from
// the start") or at a workshop.
export const MENU_MAX_AGE = 2;
for (const r of RECIPES) if (r.station === 'hand' && r.age > MENU_MAX_AGE) r.station = 'workbench';
RECIPES.push(
  { id: 'workbench', name: 'Workbench', station: 'hand', age: 1, inputs: { planks: 8, wood: 2, stone: 2 }, output: { id: 'workbench', count: 1 }, blurb: 'Place it anywhere: everything from the third age on is made at it.' },
);

// CRAFT3D-1: furniture is made only at a Carpenter's Table (owner, 31
// October: "Templates only"). Each piece keeps the planks it cost here, for
// the counter to charge; then every furniture recipe goes, wherever it was.
export const FURNITURE_COST = new Map();
for (const r of RECIPES) {
  if (!furniture.has(r.output.id)) continue;
  const was = FURNITURE_COST.get(r.output.id);
  if (!was || (was.station === 'wood_mill' && r.station !== 'wood_mill')) FURNITURE_COST.set(r.output.id, { station: r.station, inputs: { ...r.inputs } });
}
/** The age each piece was first made in (its old recipe's), for the counter to unlock it by. */
export const FURNITURE_AGE = new Map();
for (const r of RECIPES) if (furniture.has(r.output.id)) FURNITURE_AGE.set(r.output.id, Math.min(FURNITURE_AGE.get(r.output.id) ?? 99, r.age));
for (const [id, c] of FURNITURE_COST) FURNITURE_COST.set(id, c.inputs);
for (let i = RECIPES.length - 1; i >= 0; i--) if (furniture.has(RECIPES[i].output.id)) RECIPES.splice(i, 1);
// Made by hand from Age 1: the first house and the Work Hall are furnished from it.
RECIPES.push({ id: 'counter', name: "Carpenter's Table", station: 'hand', age: 1, inputs: { planks: 6, wood: 2 }, output: { id: 'counter', count: 1 },
  blurb: 'Place it and make furniture on it: one saw stroke cuts the parts, then tap each into place.' });

// CRAFT3D-3: the foundry's recipes are made in its crucible now (owner, 1
// November: "the foundry to melt stuff"), melted and poured by hand.
for (const r of RECIPES) if (r.station === 'foundry') r.station = 'crucible';
RECIPES.push({ id: 'crucible', name: 'Crucible', station: 'workbench', age: 5, inputs: { stone: 8, clay: 2 }, output: { id: 'crucible', count: 1 },
  blurb: 'Place it inside a foundry: melt ore and pour it into an ingot or coin mould.' });

// CRAFT-9 part 6: the Kiln Oven, from Age 4, the age of the kiln it stands in.
// A hand recipe of Age 4; IMP-19 makes every hand recipe past Age 2 at the
// Workbench (the menu keeps Ages 1 and 2), so it is made there, as the
// crucible is.
RECIPES.push({ id: 'kiln_oven', name: 'Kiln Oven', station: 'workbench', age: 4, inputs: { cobblestone: 8, clay: 2 }, output: { id: 'kiln_oven', count: 1 },
  blurb: 'Place it inside a kiln: load clay or sand, let it fire, then draw out brick, glass or a vase.' });

// PLAY-7: the quarry hut's tool rack.
RECIPES.push({ id: 'tool_rack', name: 'Tool Rack', station: 'workbench', age: 3, inputs: { planks: 3, stone: 2 }, output: { id: 'tool_rack', count: 1 },
  blurb: 'A pickaxe, a shovel and a hammer on a rack. A quarry hut keeps one.' });

// --- PLAY-9: leather (docs/design/play-9-10.md) -------------------------------
// The vat by hand from Age 1, as the spinning wheel is; leather only at the vat.
RECIPES.push(
  { id: 'tanning_vat', name: 'Tanning Vat', station: 'hand', age: 1, inputs: { planks: 6, stone: 2 }, output: { id: 'tanning_vat', count: 1 },
    blurb: 'Place it, then soak hides with oak bark into leather.' },
  { id: 'leather', name: 'Leather', station: 'tanning_vat', age: 1, inputs: { hide: 2, wood: 1 }, output: { id: 'leather', count: 2 }, batch: 4,
    blurb: 'Hides soaked with oak bark until they turn to leather. Armour, shields and backpacks need it.' },
);
// --- end PLAY-9 ---

// --- PLAY-10: string from wool and cotton (docs/design/play-9-10.md) ----------
RECIPES.push(
  { id: 'string_wool', name: 'String', station: 'spinning_wheel', age: 1, inputs: { wool: 1 }, output: { id: 'string', count: 1 }, batch: 4, blurb: 'Wool spun fine on the wheel.' },
  { id: 'string_cotton', name: 'String', station: 'spinning_wheel', age: 1, inputs: { cotton: 1 }, output: { id: 'string', count: 1 }, batch: 4, blurb: 'Cotton spun on the wheel: the finest string from a field.' },
);
// --- end PLAY-10 ---

// --- PLAY-12: the War Table (docs/design/play-12.md) --------------------------
RECIPES.push(
  { id: 'war_table', name: 'War Table', station: 'workbench', age: 9, inputs: { planks: 6, string: 2, gold: 1 }, output: { id: 'war_table', count: 1 },
    blurb: 'A map with figures on it. A War Hall needs one to plan its marches.' },
);

// The Armoury's research: one study recipe a piece (config/research.js), made
// at the Armoury, learnt after 1 + level game days (DuiltGame.startStudy).
import { RESEARCH } from './research.js';
for (const p of RESEARCH) {
  RECIPES.push({
    id: `study_${p.id}`, name: `Research ${p.name.toLowerCase()}`, station: 'armoury', age: p.age,
    study: p.id, level: p.level, inputs: p.cost, output: { id: null, count: 1 },
    result: p.name, blurb: p.effect,
    ...(p.after ? { after: p.after } : {}), ...(p.ring ? { armsRing: p.ring } : {}), ...(p.group ? { group: p.group } : {}),
  });
}
// --- end PLAY-12 ---

// FRUIT-3: the Plant Pot, from clay, at the workbench.
RECIPES.push(
  { id: 'plant_pot', name: 'Plant Pot', station: 'workbench', age: 3, inputs: { clay: 3 }, output: { id: 'plant_pot', count: 1 },
    blurb: 'A clay pot. Place it, then put a fruit seed in it.' },
);

// --- PLAY-14..21 (docs/design/play-14-21.md) ---
// PLAY-15: Mushy Logs.
RECIPES.push(
  { id: 'mushy_log_red', name: 'Red Mushy Log', station: 'hand', age: 2, inputs: { wood: 4, mushroom_red: 2 }, output: { id: 'mushy_log_red', count: 1 }, batch: 4,
    blurb: 'A pile of oak logs seeded with mushrooms. Place it; in ten days break it for 15 to 25.' },
  { id: 'mushy_log_lilac', name: 'Lilac Mushy Log', station: 'hand', age: 2, inputs: { wood: 4, mushroom_lilac: 2 }, output: { id: 'mushy_log_lilac', count: 1 }, batch: 4,
    blurb: 'A pile of oak logs seeded with mushrooms. Place it; in ten days break it for 15 to 25.' },
  { id: 'mushy_log_pale', name: 'Pale Mushy Log', station: 'hand', age: 2, inputs: { wood: 4, mushroom_pale: 2 }, output: { id: 'mushy_log_pale', count: 1 }, batch: 4,
    blurb: 'A pile of oak logs seeded with mushrooms. Place it; in ten days break it for 15 to 25.' },
  { id: 'mushy_log_red_spores', name: 'Red Mushy Log (spores)', station: 'hand', age: 2, inputs: { wood: 1, spores_red: 1 }, output: { id: 'mushy_log_red', count: 1 },
    blurb: 'A log seeded with spores from the wizard. Place it; in ten days break it for 15 to 25.' },
  { id: 'mushy_log_lilac_spores', name: 'Lilac Mushy Log (spores)', station: 'hand', age: 2, inputs: { wood: 1, spores_lilac: 1 }, output: { id: 'mushy_log_lilac', count: 1 },
    blurb: 'A log seeded with spores from the wizard. Place it; in ten days break it for 15 to 25.' },
  { id: 'mushy_log_pale_spores', name: 'Pale Mushy Log (spores)', station: 'hand', age: 2, inputs: { wood: 1, spores_pale: 1 }, output: { id: 'mushy_log_pale', count: 1 },
    blurb: 'A log seeded with spores from the wizard. Place it; in ten days break it for 15 to 25.' },
);
// PLAY-16: the Dehydrator by hand, and three dryings. 4 fresh make 2 dried, 30 s a batch.
RECIPES.push(
  { id: 'dehydrator', name: 'Dehydrator', station: 'hand', age: 2, inputs: { planks: 6, string: 2 }, output: { id: 'dehydrator', count: 1 },
    blurb: 'Place it, then dry mushrooms on its trays.' },
  { id: 'dry_red', name: 'Dried Red Mushroom', station: 'dehydrator', age: 2, inputs: { mushroom_red: 4 }, output: { id: 'dried_red', count: 2 }, seconds: 30,
    blurb: 'Red caps dried hard, for building.' },
  { id: 'dry_lilac', name: 'Dried Lilac Mushroom', station: 'dehydrator', age: 2, inputs: { mushroom_lilac: 4 }, output: { id: 'dried_lilac', count: 2 }, seconds: 30,
    blurb: 'Lilac caps dried for the pot or for building.' },
  { id: 'dry_pale', name: 'Dried Pale Mushroom', station: 'dehydrator', age: 2, inputs: { mushroom_pale: 4 }, output: { id: 'dried_pale', count: 2 }, seconds: 30,
    blurb: 'Pale mushrooms dried for the pot or the mill.' },
);
// PLAY-17: flour is grinding, so it is at the Stone Mill.
RECIPES.push(
  { id: 'mill_mushroom_flour', name: 'Mushroom Flour', station: 'stone_mill', age: 3, inputs: { dried_pale: 1 }, output: { id: 'mushroom_flour', count: 1 }, batch: 8,
    blurb: 'Dried pale mushroom ground to a fine flour.' },
);
// PLAY-18: Mushroom Plaster, a pale soft wall (Age 3: a hand recipe past Age 2 is a Workbench one, IMP-19; this block is after that rewrite).
RECIPES.push(
  { id: 'mushroom_plaster', name: 'Mushroom Plaster', station: 'workbench', age: 3, inputs: { mushroom_flour: 1, sand: 1, clay: 1 }, output: { id: 'mushroom_plaster', count: 4 }, batch: 8,
    blurb: 'Flour, sand and clay set into a pale, soft wall for the mushroom houses.' },
);
// PLAY-19: the Cauldron by hand, and four meals. 40 s a batch, 2 meals out.
RECIPES.push(
  { id: 'cauldron', name: 'Cauldron', station: 'hand', age: 2, inputs: { cobblestone: 6, clay: 2 }, output: { id: 'cauldron', count: 1 },
    blurb: 'Place it, then cook meals of dried mushroom, meat and vegetables.' },
  { id: 'hunters_stew', name: "Hunter's Stew", station: 'cauldron', age: 2, inputs: { raw_meat: 2, vegetables: 1, potato: 1, dried_pale: 1 }, output: { id: 'hunters_stew', count: 2 }, seconds: 300,
    blurb: 'Meat, carrot, potato and dried pale mushroom simmered together. The meal of a working day.' },
  { id: 'forest_broth', name: 'Forest Broth', station: 'cauldron', age: 2, inputs: { raw_meat: 1, broccoli: 1, zucchini: 1, dried_lilac: 1 }, output: { id: 'forest_broth', count: 2 }, seconds: 300,
    blurb: 'A thin broth of meat, greens and lilac mushroom.' },
  { id: 'mushroom_soup', name: 'Mushroom Soup', station: 'cauldron', age: 3, inputs: { dried_lilac: 2, milk: 1, cabbage: 1 }, output: { id: 'mushroom_soup', count: 2 }, seconds: 300,
    blurb: 'Lilac mushroom, milk and cabbage, creamy and warm.' },
  { id: 'mushroom_dumplings', name: 'Mushroom Dumplings', station: 'cauldron', age: 3, inputs: { mushroom_flour: 1, egg: 1, dried_pale: 1, pepper: 1 }, output: { id: 'mushroom_dumplings', count: 2 }, seconds: 300,
    blurb: 'Flour dumplings with pale mushroom and pepper.' },
  // Owner, 29 November: "Basic recipes with just meat and one vegetable of choice".
  { id: 'carrot_stew', name: 'Carrot Stew', station: 'cauldron', age: 2, inputs: { raw_meat: 1, vegetables: 1 }, output: { id: 'carrot_stew', count: 1 }, seconds: 120,
    blurb: 'A basic stew: meat and carrot.' },
  { id: 'potato_stew', name: 'Potato Stew', station: 'cauldron', age: 2, inputs: { raw_meat: 1, potato: 1 }, output: { id: 'potato_stew', count: 1 }, seconds: 120,
    blurb: 'A basic stew: meat and potato.' },
  { id: 'cabbage_stew', name: 'Cabbage Stew', station: 'cauldron', age: 2, inputs: { raw_meat: 1, cabbage: 1 }, output: { id: 'cabbage_stew', count: 1 }, seconds: 120,
    blurb: 'A basic stew: meat and cabbage.' },
  { id: 'pepper_stew', name: 'Pepper Stew', station: 'cauldron', age: 2, inputs: { raw_meat: 1, pepper: 1 }, output: { id: 'pepper_stew', count: 1 }, seconds: 120,
    blurb: 'A basic stew: meat and pepper.' },
  { id: 'zucchini_stew', name: 'Zucchini Stew', station: 'cauldron', age: 2, inputs: { raw_meat: 1, zucchini: 1 }, output: { id: 'zucchini_stew', count: 1 }, seconds: 120,
    blurb: 'A basic stew: meat and zucchini.' },
  { id: 'broccoli_stew', name: 'Broccoli Stew', station: 'cauldron', age: 2, inputs: { raw_meat: 1, broccoli: 1 }, output: { id: 'broccoli_stew', count: 1 }, seconds: 120,
    blurb: 'A basic stew: meat and broccoli.' },
  // Owner, 2 December: cooked meat on the bench made no sense. It moved from the hand recipe `cook_meat`
  // (Age 1) to the Cauldron, so it first exists in Age 2. 60 s, half a stew.
  { id: 'cauldron_cooked_meat', name: 'Cooked Meat', station: 'cauldron', age: 2, inputs: { raw_meat: 2 }, output: { id: 'cooked_meat', count: 2 }, seconds: 60,
    blurb: 'Raw meat cooked in the pot.' },
  // FISH-1
  { id: 'cooked_fish', name: 'Grilled Fish', station: 'cauldron', age: 5, inputs: { raw_fish: 2 }, output: { id: 'cooked_fish', count: 2 }, seconds: 60,
    blurb: 'Raw fish cooked in the pot.' },
  { id: 'fish_glue', name: 'Fish Glue', station: 'cauldron', age: 5, inputs: { fish_scale: 3, fish_bone: 1 }, output: { id: 'fish_glue', count: 2 }, seconds: 60,
    blurb: 'Scales and bones boiled down until they stick.' },
  { id: 'fishermans_stew', name: "Fisherman's Stew", station: 'cauldron', age: 5, inputs: { raw_fish: 2, potato: 1, pepper: 1, vegetables: 1 }, output: { id: 'fishermans_stew', count: 1 }, seconds: 180,
    blurb: 'Fish, potato, pepper and carrot in one pot, the way the coast makes it.' },
);
// --- end PLAY-14..21 ---

// WIZ-5: the Magic Cauldron's first brew. Potions follow (config/potions.js); a
// recipe with `potion` is brewed only once the wizard has taught it.
RECIPES.push(
  { id: 'moonwater', name: 'Moonwater', station: 'magic_cauldron', age: 3, inputs: { water: 1, mushroom_pale: 1, leaves: 2 }, output: { id: 'moonwater', count: 1 }, seconds: 30,
    blurb: 'The base of every potion.' },
  // POT-1..8: each potion, brewed once taught (`potion`), from Moonwater and what is in the game.
  ...POTIONS.map((p) => ({ id: `brew_${p.id}`, name: `${p.name} Potion`, station: 'magic_cauldron', age: 3, potion: p.id, inputs: p.inputs, output: { id: `potion_${p.id}`, count: 1 }, seconds: p.brew,
    blurb: `${p.says}.` })),
  // The wizard puts three by his hut; more can be made.
  { id: 'training_target', name: 'Training Target', station: 'workbench', age: 3, inputs: { planks: 4, string: 1 }, output: { id: 'training_target', count: 1 },
    blurb: 'A round target for the wand. Hits give Magic points.' },
  // WIZ-7: a spare wand, listed as soon as the Wizard's Hut stands (`needsWizard`). Age 3 like the hut.
  // WIZ-8: no amethyst in it (it is found only deep underground, and not at every home). Planks, string
  // and leaves are all Age 1 goods from the home biome: oak trees, and hemp or sheep for the string.
  { id: 'wizard_wand', name: "Wizard's Wand", station: 'workbench', age: 3, needsWizard: true, inputs: { planks: 2, string: 1, leaves: 2 }, output: { id: 'wizard_wand', count: 1 },
    blurb: 'A spare wand, if you lose yours. Cast it at mobs and targets for Magic points.' },
);
// --- end WIZ-5 ---

// TOOL-1: a hammer in the bag for the forge and the Joinery Bench, the chisel
// (made by hand at Age 1) for the Mason's Bench. 'hammer' is met by the iron or
// the stone one (config/toolNeeds.js). Stone hammer and chisel are Age 1; the
// earliest recipe at these stations is Age 2 (joinery) so all stay reachable.
const STATION_TOOL = { forge: 'hammer', joinery_bench: 'hammer', masons_bench: 'carpentry_chisel' };
for (const r of RECIPES) {
  const t = STATION_TOOL[r.station];
  if (t && !(r.tools ?? []).includes(t)) r.tools = [...(r.tools ?? []), t];
}

export const RECIPES_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

/** A station as it's written for people: wood_mill is "wood mill", masons_bench "mason's bench". */
export function stationWords(station) {
  return t(station === 'masons_bench' ? "mason's bench" : String(station).replace(/_/g, ' '));
}

/**
 * Where an item comes from, in one line a player can act on.
 *
 * "Needs 2 saplings" is only useful if you know what a sapling is made of.
 * This is checked against the recipe list rather than written out per item, so
 * a new recipe explains its own output the moment it exists.
 */
export function howToGet(itemId, blockName = null) {
  // The easiest way first: by hand, then the earliest age. Owner, 12 November:
  // "Roofs need workbench" — this said "at the workbench" for everything,
  // roof tiles made by hand from Age 1 included.
  const rank = (r) => (r.station === 'hand' ? 0 : 1) * 100 + r.age;
  const recipe = RECIPES.filter((r) => r.output.id === itemId).sort((a, b) => rank(a) - rank(b))[0];
  if (recipe) {
    const from = Object.entries(recipe.inputs)
      .map(([id, n]) => `${n} ${(ITEMS_BY_ID.get(id)?.name ?? id.replace(/_/g, ' ')).toLowerCase()}`).join(' and ');
    const where = recipe.station === 'hand' ? 'by hand' : `at a ${stationWords(recipe.station)}`;
    return recipe.needs === 'water'
      ? `make it ${where} by the river, from ${from}`
      : `make it ${where} from ${from}`;
  }
  if (FURNITURE_COST.has(itemId)) return "make it at a Carpenter's Table";
  if (blockName) return `break ${blockName.toLowerCase()} to collect it`;
  return null;
}

export function recipesFor(age, station = null) {
  return RECIPES.filter((r) => r.age <= age && (!station || r.station === station));
}
