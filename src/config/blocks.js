// Block type registry. Adding a new block = adding an entry here.
// id 0 is reserved for air (empty space) and must never be used below.
//
// `cost` is left over from Campaign mode, which is gone. Nothing reads it any
// more; it stays only because the economy it fed is still written into saves.
// `unlock` gates the block in Creative: a level or an achievement.
// `soil` is ground a tree will take root in. It used to be a hard-coded pair
// of ids in features.js, so the moment the world grew a third kind of soil the
// groves stopped planting on it — hence the flag, which a new block sets for
// itself.
// `system` blocks are world furniture — never sold, never breakable, hidden
// from the hotbar.
// `glyph` names the mark drawn over the colour wherever the block is shown —
// four browns and three greens are not told apart by colour at 26 pixels. The
// marks themselves live in config/glyphs.js.
// `material` is what a tool actually cuts, digs or mines — see
// TOOL_EFFECTIVENESS in config/items.js. Not every block has one: glass,
// snow and amethyst are worked materials, not something you'd point an axe
// or a shovel at, so they break at the same bare-handed pace no matter what
// is selected.
// Colours are a pastel palette rather than the saturated, mid-toned set the
// game shipped with — lighter and softer across the board, with two
// deliberate exceptions: Stone/Cobblestone/Gravel are pulled back toward
// neutral instead of the same lift everyone else gets (a low-saturation
// colour amplified by the general pastel treatment reads as an arbitrary
// tint, not a soft grey), and Obsidian keeps most of its depth so the
// palette still has one dark anchor rather than every block converging on
// the same pale middle.
import { CROPS, RIPE, cropBaseOf } from './crops.js';
import { GIANTS } from './fish.js';
import { WANTED, headOf } from './board.js';
import { blockColour } from './palette.js';
import { WILD_BLOCKS, WILD_PLANTS, isWildPlant } from './wildLand.js';
import { FRUIT_PLANTS_BY_KIND, PLANT_BLOCKS, LEGACY_PLANT_BLOCKS, POT_BLOCK } from './fruitPlants.js';

/** Flowing water of level L is block FLOW_BASE + L, for L in 1..7. */
const FLOW_BASE = 49;
/** Flowing lava of level L is block LAVA_FLOW_BASE + L, for L in 1..3. */
const LAVA_FLOW_BASE = 115;
export const LAVA = 45;

export const BLOCKS = [
  { id: 1, name: 'Turf', glyph: 'grass', color: 0x7fc254, soil: true, material: 'dirt', cost: { wood: 1 }, unlock: null },
  { id: 2, name: 'Dirt', glyph: 'dirt', color: 0x9c6e48, soil: true, material: 'dirt', cost: { wood: 1 }, unlock: null },
  // Lighter, nearer cobblestone (asked for directly: "Stone needs to be
  // lighter like cobble") — it was a dull mid grey.
  { id: 3, name: 'Stone', glyph: 'stone', color: 0xbab8b3, material: 'stone', cost: { stone: 1 }, unlock: null },
  { id: 4, name: 'Oak Log', glyph: 'log', color: 0x93704c, material: 'wood', cost: { wood: 2 }, unlock: null },
  // Opaque on purpose. At 0.9 the transparency was invisible, but it put every
  // tree in the game into the depth-write-disabled transparent pass, which the
  // renderer re-sorts on every camera move — the shimmer you saw walking
  // through a forest. Opaque leaves also merge into the single opaque draw call.
  { id: 5, name: 'Leaves', glyph: 'leaf', color: 0x5dab45, material: 'plant', cost: { wood: 1 }, unlock: null },
  { id: 6, name: 'Sand', glyph: 'sand', color: 0xe4cf92, material: 'dirt', cost: { wood: 1 }, unlock: null },
  { id: 7, name: 'Oak Planks', glyph: 'planks', color: 0xc49360, material: 'wood', cost: { wood: 1 }, unlock: null },
  { id: 8, name: 'Cobblestone', glyph: 'cobble', color: 0xc8c6c2, material: 'stone', cost: { stone: 1 }, unlock: null },
  { id: 9, name: 'Brick', glyph: 'brick', color: 0xb5583f, material: 'stone', cost: { brick: 1 }, unlock: null },
  { id: 10, name: 'Glass', glyph: 'pane', color: 0xc2e5f2, transparent: true, opacity: 0.35, cost: { glass: 1 }, unlock: null },
  // Thin enough to read as water over a sandy bed, but not so thin that the
  // sand shows through and turns the rivers grey, which is what 0.6 did.
  { id: 11, name: 'Water', glyph: 'water', color: 0x4f97d8, transparent: true, opacity: 0.78, cost: { wood: 3 }, unlock: null },
  // Requested directly: "Snow should be white." The old 0xceddec read as a
  // pale lavender-blue next to Glass and Water rather than snow.
  // No block waits on a level or an achievement any more: in a settlement
  // you place what you have, and what you have is gated by age and by what
  // you can make. A level gate was a soft lock once experience came only
  // from goals (asked for directly: "avoid soft blocking the game"), and
  // Marble and Obsidian waited on achievements that no longer exist.
  { id: 12, name: 'Snow', glyph: 'snow', color: 0xf4f8fb, cost: { wood: 1 }, unlock: null },
  { id: 13, name: 'Gold Block', glyph: 'gold', color: 0xf9d040, material: 'stone', cost: { gold: 1 }, unlock: null },
  { id: 14, name: 'Obsidian', glyph: 'obsidian', color: 0x2b163f, material: 'stone', cost: { stone: 4 }, unlock: null },
  { id: 15, name: 'Red Glass', glyph: 'pane', color: 0xe86a62, transparent: true, opacity: 0.45, cost: { glass: 2 }, unlock: null },
  { id: 16, name: 'Blue Glass', glyph: 'pane', color: 0x6a92e6, transparent: true, opacity: 0.45, cost: { glass: 2 }, unlock: null },
  { id: 17, name: 'Marble', glyph: 'marble', color: 0xece4d3, material: 'stone', cost: { stone: 3 }, unlock: null },
  { id: 18, name: 'Amethyst', glyph: 'crystal', color: 0xa77de2, transparent: true, opacity: 0.55, cost: { gold: 2 }, unlock: null },
  { id: 19, name: 'Ground', color: 0x7fc254, system: true },
  // Duilt blocks. Saplings grow into forests; farmland is soil that has been
  // turned, which is what a farm is actually made of.
  { id: 20, name: 'Sapling', glyph: 'sprout', color: 0x6fbf4a, shape: 'sapling', material: 'plant', cost: { wood: 1 }, unlock: null },
  // Dark, turned earth in furrows — requested directly: "Farm should be
  // dirt." It used to be a pale tan you could take for sand.
  { id: 21, name: 'Turned Soil', glyph: 'farmland', color: 0x6a4529, material: 'dirt', cost: { wood: 1 }, unlock: null },
  // Ground the biomes are made of. Six kinds of country used to share four
  // top blocks between them, so a meadow, a forest, the highlands and a
  // wetland were all the same green: you could walk from one to another and
  // the only thing that changed was how many trees there were. These are what
  // let each one have its own floor.
  { id: 22, name: 'Moss', glyph: 'moss', color: 0x6ea844, soil: true, material: 'dirt', unlock: null },
  { id: 23, name: 'Gravel', glyph: 'gravel', color: 0x98928a, material: 'stone', unlock: null },
  // Warm earthen clay, the kind bricks are fired from. It was a pale blue
  // (Minecraft's), which read as "weird blue blocks that I don't recognise".
  { id: 24, name: 'Clay', glyph: 'clay', color: 0xb39882, soil: true, material: 'dirt', unlock: null },
  // The ocean's own floor — everything else underwater already borrowed Sand
  // (see ChunkGen's RIVERBED), which is fine for a riverbed but wrong once a
  // whole biome is the seabed: Sand is the Sands biome's own top block, and
  // sharing it would be the exact "two biomes read as one" problem the rest
  // of this file exists to avoid.
  { id: 25, name: 'Silt', glyph: 'clay', color: 0x84927a, material: 'dirt', unlock: null },

  // Phase 4: real dynamic light, real half-height shapes, and furniture.
  //
  // `light` names a block that actually casts light — see LightManager, which
  // keeps a small pool of real THREE.PointLights on whichever placed lights
  // are nearest the player, rather than trying to light every one at once.
  //
  // `shape` marks a block that is not a full cube, for two systems at once:
  // ChunkMesher stops emitting the block's own cube face (its real geometry
  // comes from PropRenderer instead, as a small separate mesh) while the
  // block still occludes its neighbours' faces exactly like a solid cube —
  // a deliberate simplification, see ChunkMesher's own note — and World's
  // collisionBoxAt gives it a matching hitbox instead of the full cell.
  // Stairs are three steps with the back filled to the top, so a flight of
  // them has no gap between one block and the next; their hitbox is the
  // whole cell, flagged as a stair so you walk straight up it. They face the
  // way you placed them — see TURNS below.
  {
    id: 26, name: 'Lantern', glyph: 'lantern', color: 0xffd27a, material: 'wood',
    // Three's PointLight intensity is physically-based (candela): against the
    // scene's fixed daylight (Ambient 0.6 + Directional 0.85 + Hemisphere
    // 0.4, none of which use that scale), 1-2 was invisible and 40+ started
    // blowing out anything within a block of it. 24 read as a real warm
    // glow — visible, not garish — across several calibration renders.
    // Reported directly: "the lantern is super weird, we should follow the
    // same modelation that we have for other items, and light is coming from
    // the bottom of the block." It was a plain glowing cube with its light
    // buried inside it; now it's a real lantern (see propShapes), lit from
    // its glass. `y` is where in the cell the light sits.
    // Reported directly: the light "should not be such a circle in the
    // centre, it should be blurred and luminosity should reach a bit further
    // ... and should go from more light to less light." So it falls off with
    // distance rather than distance squared (`decay` 1), gently, over some
    // twenty blocks, and shines from just above the lantern (`y` over 1)
    // rather than from inside it on the floor — right under a light an inch
    // off the ground is where the white disc came from.
    light: { color: 0xffcf8c, intensity: 5, distance: 20, decay: 1, y: 1.1 },
    shape: 'lantern',
    cost: { wood: 2 }, unlock: null,
  },
  // `tex`: drawn in that block's texture, not a flat colour (asked for
  // directly: "Stone slabs are not looking like stone") — see ChunkMesher's
  // TEX_FROM.
  { id: 27, name: 'Stone Slab', glyph: 'slab', color: 0xbab8b3, shape: 'slab', material: 'stone', tex: 3, cost: { stone: 1 }, unlock: null },
  { id: 28, name: 'Plank Slab', glyph: 'slab', color: 0xc49360, shape: 'slab', material: 'wood', tex: 7, cost: { wood: 1 }, unlock: null },
  { id: 29, name: 'Stone Stairs', glyph: 'stair', color: 0xbab8b3, shape: 'stair', material: 'stone', tex: 3, cost: { stone: 1 }, unlock: null },
  { id: 30, name: 'Plank Stairs', glyph: 'stair', color: 0xc49360, shape: 'stair', material: 'wood', tex: 7, cost: { wood: 1 }, unlock: null },

  // Furniture: a shape shared across recoloured variants, the same pattern
  // Glass/Red Glass/Blue Glass above already uses — a distinct 3D prop shape
  // (see PropRenderer) that comes in more than one finish.
  { id: 31, name: 'Oak Table', glyph: 'table', color: 0xc49360, shape: 'table', material: 'wood', cost: { wood: 4 }, unlock: null },
  { id: 32, name: 'Marble Table', glyph: 'table', color: 0xece4d3, shape: 'table', material: 'stone', cost: { stone: 3 }, unlock: null },
  { id: 33, name: 'Oak Chair', glyph: 'chair', color: 0xc49360, shape: 'chair', material: 'wood', cost: { wood: 3 }, unlock: null },
  { id: 34, name: 'Red Chair', glyph: 'chair', color: 0xb5503c, shape: 'chair', material: 'wood', cost: { wood: 3 }, unlock: null },
  { id: 35, name: 'Red Rug', glyph: 'rug', color: 0xb8443a, shape: 'rug', material: 'plant', cost: { wood: 1 }, unlock: null },
  { id: 36, name: 'Blue Rug', glyph: 'rug', color: 0x4f74c4, shape: 'rug', material: 'plant', cost: { wood: 1 }, unlock: null },
  { id: 37, name: 'Green Rug', glyph: 'rug', color: 0x4f9a40, shape: 'rug', material: 'plant', cost: { wood: 1 }, unlock: null },

  // Ore. Embedded in the rock of the Summit biome only (see ChunkGen.oreAt) —
  // a vein you find, not a block anyone places, the same way Moss or Clay are
  // natural ground with an item behind them but no cost to place. `gravel`'s
  // speckled mark already reads as flecks in rock; gold ore borrows the
  // existing gold mark instead, so it reads as kin to Gold Block without
  // being the same colour — ore is duller, unrefined, still in the stone.
  { id: 38, name: 'Iron Ore', glyph: 'gravel', color: 0xa69a92, material: 'stone', unlock: null },
  { id: 39, name: 'Copper Ore', glyph: 'gravel', color: 0xa39684, material: 'stone', unlock: null },
  { id: 40, name: 'Gold Ore', glyph: 'gold', color: 0xaaa088, material: 'stone', unlock: null },

  // Two more trees, requested directly so the forest reads as more than one
  // kind of wood: a pale trunk and canopy for a birch-like grove, and a
  // deep, dark pairing for a denser one. Same `cost`/`unlock` shape as the
  // original Wood/Leaves so they behave identically once cut and carried.
  { id: 41, name: 'White Log', glyph: 'log', color: 0xe4dfd4, material: 'wood', cost: { wood: 2 }, unlock: null },
  { id: 42, name: 'White Leaves', glyph: 'leaf', color: 0xc6dc80, material: 'plant', cost: { wood: 1 }, unlock: null },
  { id: 43, name: 'Dark Log', glyph: 'log', color: 0x553826, material: 'wood', cost: { wood: 2 }, unlock: null },
  { id: 44, name: 'Dark Leaves', glyph: 'leaf', color: 0x2f6a3a, material: 'plant', cost: { wood: 1 }, unlock: null },

  // Found in the deep caverns under the tall mountains, never placed from a
  // recipe — the same natural-only shape the three ores above already use.
  // Lights itself the way a Lantern does (see LightManager) rather than
  // needing its own render special-case.
  {
    id: 45, name: 'Lava', glyph: 'water', color: 0xf26a18,
    light: { color: 0xff8040, intensity: 5, distance: 14, decay: 1 },
    material: 'stone', unlock: null,
  },

  // The Dark Forest's own floor — reusing Moss would leave two of the three
  // new forests reading as the exact same ground, in world and on the map
  // alike (caught by mapdraw.test.mjs's own "no two biomes share a colour"
  // check). A deeper, shadier green than ordinary Moss, the way a canopy
  // thick enough to earn "dark" in its name would actually shade its floor.
  { id: 46, name: 'Dark Moss', glyph: 'moss', color: 0x47683a, soil: true, material: 'dirt', unlock: null },
  // The Giant Grove's floor: a deep bed of fallen leaves under trees too big
  // to let much grass grow. Its own ground so the grove reads as somewhere
  // else underfoot and on the map (every biome has its own top block).
  { id: 147, name: 'Forest Floor', glyph: 'litter', color: 0x7a643a, soil: true, material: 'dirt', unlock: null },

  // Ranching. A fence stands a block and a half tall to anything walking
  // into it (see World.collisionBoxAt) — too high for you to jump or an
  // animal to step — and joins up with the fences and walls beside it. A
  // gate is a piece of fence you can open: pointed at, Place swings it open
  // (block 49, which anyone walks through) or shut again (see
  // Game.toggleGate). Shut is how a pen keeps its animals in.
  //
  // `stateOf` marks a block that is another block in a different state: it
  // has no item or recipe of its own, and breaking it gives back the item of
  // the block it's a state of.
  { id: 47, name: 'Fence', glyph: 'fence', color: 0xb3844f, shape: 'fence', material: 'wood', cost: { wood: 1 }, unlock: null },
  { id: 48, name: 'Gate', glyph: 'gate', color: 0x9a6c40, shape: 'gate', material: 'wood', cost: { wood: 2 }, unlock: null },
  { id: 49, name: 'Open Gate', glyph: 'gate', color: 0x9a6c40, shape: 'gate_open', material: 'wood', stateOf: 48, unlock: null },

  // Flowing water, one block per level: 7 right beside a source (or falling
  // straight down), 1 at the thin end of a spill. Water (11) is the still
  // source every river, lake and sea is made of; these are what runs off it
  // once something opens a way — see world/WaterFlow.js. Drawn lower the
  // weaker they are (ChunkMesher.emitFlowingWater), walked and swum through
  // like any water, and never placed or carried on their own.
  ...[1, 2, 3, 4, 5, 6, 7].map((level) => ({
    id: FLOW_BASE + level, name: 'Flowing Water', glyph: 'water', color: 0x4f97d8, transparent: true, opacity: 0.78,
    shape: 'water_flow', stateOf: 11, level, unlock: null,
  })),

  // A door: two blocks tall, placed as one. The bottom half is the item; the
  // top half comes with it, has no item of its own (`part: 'top'`), and goes
  // when the bottom does. Place, pointed at either half, swings both open or
  // shut (Game.toggleGate) — shut is solid, open anyone walks through. Every
  // part comes in four facings, generated below.
  // Flowing lava, the way flowing water runs off a pool — requested
  // directly: "lava is not fluid like water, it should." Thicker than water:
  // it only runs three blocks from its source, and slowly (see
  // world/WaterFlow.js). Level 3 beside the source or falling, 1 at the end.
  ...[1, 2, 3].map((level) => ({
    id: LAVA_FLOW_BASE + level, name: 'Flowing Lava', glyph: 'water', color: 0xf26a18,
    light: { color: 0xff8040, intensity: 3, distance: 9, decay: 1 },
    shape: 'lava_flow', stateOf: 45, level, material: 'stone', unlock: null,
  })),

  // Hung from the ceiling, not stood on the floor: an iron ring of four
  // candles on a chain, lighting the room from above.
  {
    id: 85, name: 'Chandelier', glyph: 'chandelier', color: 0x5d5552, shape: 'chandelier', material: 'stone',
    // Below its candles, not above them — a light just under the ceiling
    // burns a white patch into it.
    light: { color: 0xffd79a, intensity: 6, distance: 22, decay: 1, y: 0.3 }, cost: { wood: 2 }, unlock: null,
  },

  { id: 69, name: 'Door', glyph: 'door', color: 0xa5763f, shape: 'door', material: 'wood', cost: { wood: 3 }, facing: 0, unlock: null },
];

// Stairs, chairs and doors face a way: the way you were looking when you put
// them down (see Game.placeBlock). Requested directly: "chairs are only
// placed on one direction, would be nice to have them placed in multiple
// directions, same for stairs and doors." The block a player holds is facing
// 0; the other three facings are states of it, each its own block id so a
// cell holds one number. `facing` counts quarter-turns — see
// propShapes' `turn`.
const TURNS = [29, 30, 33, 34];
/** Facing f (1..3) of TURNS[k] is block TURN_BASE + 3k + f. */
const TURN_BASE = 56;
for (const [k, baseId] of TURNS.entries()) {
  const base = BLOCKS.find((b) => b.id === baseId);
  base.facing = 0;
  for (let f = 1; f <= 3; f++) {
    BLOCKS.push({ ...base, id: TURN_BASE + 3 * k + f, stateOf: baseId, facing: f, cost: undefined });
  }
}

/** Door part (open?, top?, facing) is block base + 8·open + 4·top + facing; oak's base is DOOR_BASE. */
const DOOR_BASE = 69;
/** The first id of every wood's doors — see WOOD_SETS. */
const DOOR_BASES = [DOOR_BASE];
function doorParts(base) {
  const door = BLOCKS.find((b) => b.id === base);
  for (let i = 1; i < 16; i++) {
    const open = i >= 8, top = (i & 4) !== 0, facing = i & 3;
    BLOCKS.push({
      ...door, id: base + i, stateOf: base, facing, cost: undefined,
      name: open ? `Open ${door.name}` : door.name,
      shape: `${door.shape}${open ? '_open' : ''}${top ? '_top' : ''}`,
      ...(top ? { part: 'top' } : {}),
    });
  }
}
doorParts(DOOR_BASE);

// Roof tiles — telhas. Requested directly: "we should have something
// similar [to stairs] but with telhas. roofing can be done with bricks and
// stone." A real slope rather than steps, laid in rows of tiles, in fired
// brick or in slate. Placed by hand it faces the way you look, like a stair
// (and makes corners with its neighbours the same way — see world/slopes.js);
// laid by the Roof tool it also comes as the half-pitch pieces a shallow
// roof needs and the caps that go along a ridge and on a peak. Only the
// first is ever held: the rest are states of it.
//
// `wall` is what fills in under the slope where a roof needs solid courses —
// the ends of a gable — so a brick roof has brick gable ends.
//
// Then the storybook colours (asked for directly: buildings "need to fit more
// the mood and vibe of the mobs whimsical and mystical", after pictures of
// cottages roofed in teal and mint shingles, and a mushroom house in lilac):
// teal, mint and lilac shingles, laid like slate. Each material's fifteen
// pieces run from its own `base`; `style` is how its tiles are drawn
// (world/slopes.js) — curved telhas or flat shingles.
export const ROOF_MATERIALS = [
  { key: 'brick', name: 'Brick Roof Tiles', color: 0xb04c34, wall: 9, base: 86, style: 'clay' },
  { key: 'stone', name: 'Stone Roof Tiles', color: 0x5b6577, wall: 8, base: 101, style: 'slate' },
  { key: 'teal', name: 'Teal Roof Tiles', color: 0x3f9a92, wall: 7, base: 460, style: 'slate' },
  { key: 'mint', name: 'Mint Roof Tiles', color: 0x8fd1b0, wall: 7, base: 475, style: 'slate' },
  { key: 'lilac', name: 'Lilac Roof Tiles', color: 0x9f86d6, wall: 7, base: 490, style: 'slate' },
];
/** How a roof material's tiles are drawn: 'clay' (curved) or 'slate' (flat). */
export const roofStyle = (mat) => ROOF_MATERIALS[mat]?.style ?? 'clay';
/** The pieces of one roof material, in the order their ids run. */
const ROOF_KINDS = ['steep', 'steep', 'steep', 'steep', 'lo', 'lo', 'lo', 'lo', 'hi', 'hi', 'hi', 'hi', 'ridge_x', 'ridge_z', 'peak'];
const ROOF_SHAPE = { steep: 'roof', lo: 'roof_lo', hi: 'roof_hi', ridge_x: 'roof_ridge_x', ridge_z: 'roof_ridge_z', peak: 'roof_peak' };
/** Piece i of a roof material is block `base` + i. */
ROOF_MATERIALS.forEach((mat, m) => {
  const base = mat.base;
  ROOF_KINDS.forEach((kind, i) => {
    const turnsWay = i < 12;
    BLOCKS.push({
      id: base + i, name: mat.name, glyph: 'rooftile', color: mat.color, shape: ROOF_SHAPE[kind], material: 'stone',
      roof: { mat: m, kind }, ...(turnsWay ? { facing: i % 4 } : {}),
      ...(i === 0 ? { cost: { stone: 1 } } : { stateOf: base }), unlock: null,
    });
  });
});

// Crops on farmland, a block per stage of growth — see config/crops.js. The
// seed is what you hold; the plant is never placed by hand any other way.
CROPS.forEach((c) => {
  const base = cropBaseOf(c);
  for (let stage = 0; stage <= RIPE; stage++) {
    BLOCKS.push({
      id: base + stage, name: stage === RIPE ? `Ripe ${c.name}` : `${c.name} Plant`,
      glyph: 'sprout', color: c.leaf, shape: `crop_${c.kind}_${stage}`, material: 'plant',
      crop: { kind: c.kind, stage }, ...(stage ? { stateOf: base } : {}), unlock: null,
    });
  }
});

// A chest: slots you can open, in a wooden box with iron bands. Phase 6 —
// chosen directly: when you die, "we need to have a chest item, 3d
// modelled, that has slots; when we die the chest appears in place with my
// items". It's also something you make and put down yourself, for storage
// that isn't a whole storehouse. Like a chair it faces you when you put it
// down; its three other facings are states of it.
export const CHEST = 148;
BLOCKS.push({ id: CHEST, name: 'Chest', glyph: 'chest', color: 0x9a6b3f, shape: 'chest', material: 'wood', cost: { planks: 6 }, facing: 0, chest: true, unlock: null });
for (let f = 1; f <= 3; f++) {
  BLOCKS.push({ ...BLOCKS.find((b) => b.id === CHEST), id: CHEST + f, stateOf: CHEST, facing: f, cost: undefined });
}
/** Whether a block is a chest, whichever way it faces. */
export function isChest(id) {
  return (id >= CHEST && id <= CHEST + 3) || (id >= STRONGBOX && id <= STRONGBOX + 3);
}

// A catapult (Phase 6c): a small siege engine on wheels. Place mans it; you
// aim by looking where you want the stone to come down, and Break throws.
// It turns to face the way it's thrown; its other facings are states of it.
export const CATAPULT = 152;
BLOCKS.push({ id: CATAPULT, name: 'Catapult', glyph: 'catapult', color: 0x8a6440, shape: 'catapult', material: 'wood', cost: { planks: 10 }, facing: 0, catapult: true, unlock: null });
for (let f = 1; f <= 3; f++) {
  BLOCKS.push({ ...BLOCKS.find((b) => b.id === CATAPULT), id: CATAPULT + f, stateOf: CATAPULT, facing: f, cost: undefined });
}
/** Whether a block is a catapult, whichever way it faces. */
export function isCatapult(id) {
  return id >= CATAPULT && id <= CATAPULT + 3;
}

// ---- Phase 7a: the decorative pack ------------------------------------------
//
// What the two kingdoms are built from, and what makes a house more than a
// box: dark stone and dark brick for the Stone Kingdom; sky-marble, gold
// trim and firefly lanterns for the Sky Kingdom; and, for anyone, walls that
// join like fences, pillars that grow a base and a capital, trapdoors,
// framed windows, timber framing, vases, urns and banners.
export const DARK_STONE = 156;
export const DARK_BRICK = 157;
export const SKY_MARBLE = 158;
BLOCKS.push(
  { id: DARK_STONE, name: 'Dark Stone', glyph: 'stone', color: 0x4e5666, material: 'stone', unlock: null },
  { id: DARK_BRICK, name: 'Dark Brick', glyph: 'brick', color: 0x58322a, material: 'stone', unlock: null },
  { id: SKY_MARBLE, name: 'Sky Marble', glyph: 'marble', color: 0xeaf0fa, material: 'stone', unlock: null },
  { id: 159, name: 'Gold Trim', glyph: 'trim', color: 0xf7cf3c, material: 'stone', unlock: null },
  // Plaster between dark oak beams — the beams are painted into the
  // texture (see textures.js `timber`), so it lays like any block.
  { id: 160, name: 'Timber Frame', glyph: 'timber', color: 0xf2e8d2, material: 'wood', unlock: null },
);

// Walls: a thick, low stone fence. They join each other, fences, gates and
// solid blocks, with a post wherever the run turns, ends or meets another
// (see propShapes' wallBoxes); like a fence, nothing climbs over one.
export const WALLS = [
  { id: 161, name: 'Cobblestone Wall', color: 0xc8c6c2 },
  { id: 162, name: 'Stone Wall', color: 0xbab8b3 },
  { id: 163, name: 'Brick Wall', color: 0xb5583f },
  { id: 164, name: 'Dark Stone Wall', color: 0x4e5666 },
];
for (const w of WALLS) BLOCKS.push({ ...w, glyph: 'wall', shape: 'wall', material: 'stone', unlock: null });

// Pillars: stacked, they read as one column — a base at the bottom, a
// capital at the top and plain shaft between (see ChunkMesher, which looks
// above and below each one).
export const PILLARS = [
  { id: 165, name: 'Stone Pillar', color: 0xb8b4ac },
  { id: 166, name: 'Marble Pillar', color: 0xece4d3 },
  { id: 167, name: 'Dark Pillar', color: 0x4e5666 },
];
for (const c of PILLARS) BLOCKS.push({ ...c, glyph: 'pillar', shape: 'pillar', material: 'stone', unlock: null });

// The rest face a way, four ids each: the one you hold is facing 0, the
// others are states of it. `quad` is the first of the four, which is all
// `turned` needs.
function quad(base, spec) {
  BLOCKS.push({ ...spec, id: base, facing: 0, quad: base });
  for (let f = 1; f <= 3; f++) BLOCKS.push({ ...spec, id: base + f, facing: f, quad: base, stateOf: spec.stateOf ?? base, cost: undefined });
}
// A trapdoor: shut it's a floor you stand on, high in its cell; Place
// swings it up against the side its hinges are on (see Game.toggleGate).
export const TRAPDOOR = 168;
export const TRAPDOOR_OPEN = 172;
quad(TRAPDOOR, { name: 'Trapdoor', glyph: 'trapdoor', color: 0xa5763f, shape: 'trapdoor', material: 'wood', unlock: null });
quad(TRAPDOOR_OPEN, { name: 'Open Trapdoor', glyph: 'trapdoor', color: 0xa5763f, shape: 'trapdoor_open', material: 'wood', stateOf: TRAPDOOR, unlock: null });
// Shut on the floor of its cell, as one put down on top of a block lies
// (asked for directly: "Trapdoors should be placed on the face of the block
// not with space below on top facing always").
export const TRAPDOOR_LOW = 246;
quad(TRAPDOOR_LOW, { name: 'Trapdoor', glyph: 'trapdoor', color: 0xa5763f, shape: 'trapdoor_low', material: 'wood', stateOf: TRAPDOOR, unlock: null });
// A window in a wooden frame with crossbars, glazed — the glass is drawn
// see-through (ChunkMesher's pane material).
quad(176, { name: 'Framed Window', glyph: 'window', color: 0x9a7350, shape: 'window', unlock: null });
BLOCKS.push(
  { id: 180, name: 'Vase', glyph: 'vase', color: 0xc9825c, shape: 'vase', material: 'stone', unlock: null },
  { id: 181, name: 'Urn', glyph: 'urn', color: 0xb08d57, shape: 'urn', material: 'stone', unlock: null },
);
// Banners on a pole: white with a gold sun for the sky, black with a red
// tower for the stone.
quad(182, { name: 'White Banner', glyph: 'banner', color: 0xf4f1ea, shape: 'banner_white', material: 'plant', unlock: null });
quad(186, { name: 'Black Banner', glyph: 'banner', color: 0x2e2a33, shape: 'banner_black', material: 'plant', unlock: null });
// A glass lantern with fireflies in it, for the Sky Kingdom: a cooler,
// greener light than a candle's.
BLOCKS.push({
  id: 190, name: 'Firefly Lantern', glyph: 'lantern', color: 0xd9ec9a, shape: 'firefly', material: 'wood',
  light: { color: 0xd8ff8a, intensity: 4, distance: 16, decay: 1, y: 0.8 }, unlock: null,
});

// The ring ores (Phase 7c), decided with the user: each ring needs an ore
// of its own, "very rare", found "deep in the caves" or in a chest. Rock
// veined with crystal that sheds light, so one is seen in the dark of a cave
// before it's reached — only ever on a cave wall near the bottom of the
// world (see ChunkGen.ringOreAt). The rock is an ordinary cube with the
// crystal in its texture, and it lights the cave round it (`light`).
/**
 * Rock as it lies underground (asked for directly: "There should be different
 * rock types, like grey, white, dark grey, marbled, turquoise, and orangey.
 * Ordered by rarity to find naturally."). Grey is plain Stone and marbled
 * Marble; these are the other four. See ChunkGen's rock
 * layers for where each lies.
 */
export const WHITE_STONE = 235, TURQUOISE_STONE = 236, ORANGE_STONE = 237;
// Dark grey rock — its own natural block. The layer used to be the Stone
// Kingdom's Dark Stone, a slate-blue cut block with mortar lines, which read
// as "weird blue blocks" in the ground (reported directly) and handed out a
// crafted material for nothing.
export const GREY_STONE = 238;
BLOCKS.push(
  { id: WHITE_STONE, name: 'White Stone', glyph: 'stone', color: 0xe4e0d8, material: 'stone', unlock: null },
  { id: TURQUOISE_STONE, name: 'Turquoise Stone', glyph: 'stone', color: 0x63b5ab, material: 'stone', unlock: null },
  { id: ORANGE_STONE, name: 'Orange Stone', glyph: 'stone', color: 0xd38d57, material: 'stone', unlock: null },
  { id: GREY_STONE, name: 'Dark Grey Stone', glyph: 'stone', color: 0x6c6b6a, material: 'stone', unlock: null },
);

/**
 * The storage controller (asked for directly: "a block that can control all
 * storages ... can be placed anywhere which will list all the Items
 * available and allow search"). A banded cabinet; Place on it opens every
 * storehouse at once — see Game.openStores and DuiltUI.renderStores.
 */
export const STORAGE_CONTROLLER = 239;
BLOCKS.push({ id: STORAGE_CONTROLLER, name: 'Storage Controller', glyph: 'controller', color: 0xa5814f, shape: 'storage_controller', material: 'wood', unlock: null });
export const STORAGE_INTERFACE = 526;
BLOCKS.push({ id: STORAGE_INTERFACE, name: 'Storage Interface', glyph: 'controller', color: 0x91b9a1, material: 'wood', unlock: null });

// UNDER-1: rock with glowing lichen on it, in the walls of the deep (world/theDeep.js).
export const LICHEN_STONE = 668;
BLOCKS.push({
  id: LICHEN_STONE, name: 'Lichen Stone', glyph: 'moss', color: 0x6fd6bf, material: 'stone',
  light: { color: 0x7ff0d2, intensity: 3, distance: 14, decay: 1, y: 0.5 }, unlock: null,
});

// UNDER-3: a tablet (world/tablets.js), 669 to 672, a quarter turn each. Nothing breaks it, and Place on it reads it.
export const TABLET = 669;
for (let f = 0; f < 4; f++) {
  BLOCKS.push({
    id: TABLET + f, name: 'Tablet', glyph: 'stone', color: 0x6f7683, shape: 'tablet', material: 'stone', facing: f, quad: TABLET, system: true, ...(f ? { stateOf: TABLET } : {}),
    light: { color: 0xffd98a, intensity: 3.2, distance: 13, decay: 1, y: 0.8 }, unlock: null,
  });
}
export const isTablet = (id) => id >= TABLET && id < TABLET + 4;

// UNDER-7: a goblin vault (world/vault.js). Nothing breaks any of it. The door is drawn whole by its
// middle cell, 7 blocks across; the other cells of the round, and the groove it rolls in, are VAULT_RIM.
export const VAULT_PLATE = 725, VAULT_DOOR = 726, VAULT_DOOR_OPEN = 730, VAULT_RIM = 734;
BLOCKS.push({ id: VAULT_PLATE, name: 'Vault Plate', glyph: 'stone', color: 0x6d7684, material: 'stone', system: true, unlock: null });
for (let f = 0; f < 4; f++) BLOCKS.push({ id: VAULT_DOOR + f, name: 'Vault Door', glyph: 'gold', color: 0xc99a45, shape: 'vault_door', material: 'stone', facing: f, quad: VAULT_DOOR, system: true, unlock: null, ...(f ? { stateOf: VAULT_DOOR } : {}) });
for (let f = 0; f < 4; f++) BLOCKS.push({ id: VAULT_DOOR_OPEN + f, name: 'Vault Door', glyph: 'gold', color: 0xc99a45, shape: 'vault_door_open', material: 'stone', facing: f, quad: VAULT_DOOR_OPEN, system: true, unlock: null, stateOf: VAULT_DOOR });
BLOCKS.push({ id: VAULT_RIM, name: 'Vault Door', glyph: 'gold', color: 0xc99a45, shape: 'vault_rim', material: 'stone', system: true, unlock: null, stateOf: VAULT_DOOR });
/** Any cell of a vault's door while it is shut or open. */
export const isVaultDoor = (id) => id >= VAULT_DOOR && id <= VAULT_RIM;

// UNDER-6: what a goblin bunker keeps at the back, and what four diamonds make.
export const DIAMOND_BLOCK = 700;
BLOCKS.push({ id: DIAMOND_BLOCK, name: 'Diamond Block', glyph: 'crystal', color: 0x8fe3ee, material: 'stone', unlock: null });

export const SUNSTONE_ORE = 191;
export const NIGHTSTONE_ORE = 192;
BLOCKS.push(
  {
    id: SUNSTONE_ORE, name: 'Sunstone Ore', glyph: 'gravel', color: 0x9a9488, material: 'stone',
    light: { color: 0xffd98a, intensity: 2.5, distance: 9, decay: 1, y: 0.5 }, unlock: null,
  },
  {
    id: NIGHTSTONE_ORE, name: 'Nightstone Ore', glyph: 'gravel', color: 0x403a4c, material: 'stone',
    light: { color: 0xa77bff, intensity: 2.5, distance: 9, decay: 1, y: 0.5 }, unlock: null,
  },
);

// A bed (playtest, P1): two blocks long, put down the way you face — the
// foot where you aimed, the head beyond it. Like a door's two halves, the
// head is a state of the foot and goes with it (Game.withBedHalves).
export const BED = 193;
export const BED_HEAD = 197;
quad(BED, { name: 'Bed', glyph: 'bed', color: 0xb84a3e, shape: 'bed_foot', material: 'wood', unlock: null });
quad(BED_HEAD, { name: 'Bed', glyph: 'bed', color: 0xb84a3e, shape: 'bed_head', material: 'wood', stateOf: BED, part: 'head', unlock: null });
// UNDER-6: the goblins' furniture (world/goblinShapes.js), 673 to 698 and 701 to 716; 699 is free.
export const COUNTING_DESK = 673, COIN_SCALES = 677, CHAIN_LAMP = 678, GEAR_CLOCK = 679, IRON_BED = 683, IRON_BED_HEAD = 687,
  LEDGER_SHELF = 691, STRONGBOX = 695, BRASS_DOOR = 701;
/** { head, facing } for either half of a bed or an Iron Bed, or null. */
export function bedPart(id) {
  const foot = id >= IRON_BED ? IRON_BED : BED;
  if (id < foot || id > foot + 7) return null;
  return { head: id >= foot + 4, facing: (id - foot) & 3 };
}
/** Quarter-turn facing to a step: 0 is -z, 1 +x, 2 +z, 3 -x. */
export const FACING_STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// A painting (playtest, P1): hung flat on the wall you face. Place on it
// sets where you wake after you fall (Game.setSpawn).
export const PAINTING = 201;
quad(PAINTING, { name: 'Painting', glyph: 'painting', color: 0x8a6440, shape: 'painting', material: 'wood', unlock: null });
// Calçada portuguesa (playtest, P9): small setts of white and black stone,
// laid in waves. White, dark, and the classic wave of dark through white.
// Asked for directly: "a road block looking like calçada portuguesa".
export const CALCADA = 209, CALCADA_DARK = 210, CALCADA_WAVE = 211;
BLOCKS.push(
  { id: CALCADA, name: 'Calçada', glyph: 'calcada', color: 0xf2eee3, material: 'stone', unlock: null },
  { id: CALCADA_DARK, name: 'Dark Calçada', glyph: 'calcada', color: 0x1d1c20, material: 'stone', unlock: null },
  { id: CALCADA_WAVE, name: 'Calçada Wave', glyph: 'calcada_wave', color: 0xf2eee3, material: 'stone', unlock: null },
);

// The defence buildings' furnishings (Sky path): a rack of arms for a
// barracks wall, a straw dummy to beat in the yard, and a target to shoot
// at. Each faces you the way a chair does.
export const WEAPON_RACK = 212, TRAINING_DUMMY = 216, ARCHERY_TARGET = 220;
// A rack of digging tools (PLAY-7): pickaxe, shovel and hammer, for the hut at a quarry.
export const TOOL_RACK = 540;
quad(TOOL_RACK, { name: 'Tool Rack', glyph: 'rack', color: 0x7a5636, shape: 'tool_rack', material: 'wood', unlock: null });
quad(WEAPON_RACK, { name: 'Weapon Rack', glyph: 'rack', color: 0x7a5636, shape: 'weapon_rack', material: 'wood', unlock: null });
quad(TRAINING_DUMMY, { name: 'Training Dummy', glyph: 'dummy', color: 0xd9b866, shape: 'training_dummy', material: 'plant', unlock: null });
quad(ARCHERY_TARGET, { name: 'Archery Target', glyph: 'target', color: 0xe9e2cf, shape: 'archery_target', material: 'wood', unlock: null });

// The Stone path's camp: a war tent you pitch on the march — where you wake,
// and where the army rallies — and a campfire to cook their rations on.
export const WAR_TENT = 224, CAMPFIRE = 228;
quad(WAR_TENT, { name: 'War Tent', glyph: 'tent', color: 0x6b5a48, shape: 'war_tent', material: 'plant', unlock: null });
BLOCKS.push({
  id: CAMPFIRE, name: 'Campfire', glyph: 'campfire', color: 0x6b4a2e, shape: 'campfire', material: 'wood',
  // `flame`: real moving flames over it (render/FlameView.js); `flicker`:
  // its light wavers with them (asked for directly: "Campfire fire needs some
  // movement to show flames").
  light: { color: 0xffa04a, intensity: 4, distance: 14, decay: 1, y: 0.4, flame: true, flicker: true }, unlock: null,
});
// Two blocks long (backlog batch 2): the front, with its flap, where you
// aim, and the back behind it — a state of the front, like a bed's head.
export const WAR_TENT_BACK = 231;
quad(WAR_TENT_BACK, { name: 'War Tent', glyph: 'tent', color: 0x6b5a48, shape: 'war_tent_back', material: 'plant', stateOf: WAR_TENT, part: 'back', unlock: null });
export function isTent(id) {
  return (id >= WAR_TENT && id <= WAR_TENT + 3) || (id >= WAR_TENT_BACK && id <= WAR_TENT_BACK + 3);
}

/**
 * The things that are one thing in two blocks, side by side: a bed (its
 * head the way it faces from the foot) and a war tent (its back the other
 * way from the flap). `step` is which way the second half lies from the
 * first along the facing: +1 ahead, -1 behind.
 */
// FOOD-6: the Pantry Shelf (blocks 624 to 631) is a pair with `side`: its right half lies beside the
// left one, to the right as you face it, not ahead along the facing.
export const SHELF = 624, SHELF_RIGHT = 628;
export const PAIRS = [
  { base: BED, second: BED_HEAD, step: 1, name: 'bed' },
  { base: WAR_TENT, second: WAR_TENT_BACK, step: -1, name: 'tent' },
  { base: SHELF, second: SHELF_RIGHT, step: 1, side: true, name: 'shelf' },
  { base: IRON_BED, second: IRON_BED_HEAD, step: 1, name: 'bed' },
];
/** { pair, second, facing } for either half of a two-block thing, or null. */
export function pairPart(id) {
  for (const pair of PAIRS) {
    if (id >= pair.base && id <= pair.base + 3) return { pair, second: false, facing: (id - pair.base) & 3 };
    if (id >= pair.second && id <= pair.second + 3) return { pair, second: true, facing: (id - pair.second) & 3 };
  }
  return null;
}
/** Where the other half of a two-block thing is, from this half at (x, z). */
export function pairOther(part, x, z) {
  const [sx, sz] = FACING_STEP[part.facing];
  const k = part.pair.step * (part.second ? -1 : 1);
  // A `side` pair lies to the right of someone looking at its front (the front faces along the facing).
  return part.pair.side ? { x: x + sz * k, z: z - sx * k } : { x: x + sx * k, z: z + sz * k };
}

/** FOOD-6: whether a block id is either half of a Pantry Shelf. */
export function isShelf(id) {
  return id >= SHELF && id <= SHELF_RIGHT + 3;
}

// The Sky Kingdom's (the Stone path): the great chains it hangs on, running
// down to its anchor towers, and the lift at the top of each tower that
// winds you up a chain to the island — and back down.
export const CHAIN = 229, SKY_LIFT = 230;
BLOCKS.push(
  { id: CHAIN, name: 'Chain', glyph: 'chain', color: 0x5a5f66, shape: 'chain', material: 'stone', unlock: null },
  { id: SKY_LIFT, name: 'Sky Lift', glyph: 'lift', color: 0xe2c26a, shape: 'sky_lift', material: 'wood', unlock: null },
);

export function isPainting(id) {
  return id >= PAINTING && id <= PAINTING + 3;
}

/** The wood set a trapdoor belongs to, open or shut, or null. */
function trapSet(id) {
  for (const s of WOOD_SETS) {
    if ((id >= s.trapdoor && id <= s.trapdoor + 3) || (id >= s.trapdoorOpen && id <= s.trapdoorOpen + 3)
      || (id >= s.trapdoorLow && id <= s.trapdoorLow + 3)) return s;
  }
  return null;
}
/** Whether a block is a trapdoor, open or shut, whichever way it faces. */
export function isTrapdoor(id) {
  return trapSet(id) != null;
}
/** Whether a trapdoor is swung open (standing against its hinge side). */
export function isOpenTrapdoor(id) {
  const s = trapSet(id);
  return !!s && id >= s.trapdoorOpen && id <= s.trapdoorOpen + 3;
}
/**
 * The same trapdoor swung the other way. Shutting, it closes at the top of
 * its cell — or on the floor of it, `low`, when that's where it belongs.
 */
export function swungTrapdoor(id, { low = false } = {}) {
  const s = trapSet(id);
  if (!s) return id;
  if (isOpenTrapdoor(id)) return (low ? s.trapdoorLow : s.trapdoor) + (id - s.trapdoorOpen);
  if (id >= s.trapdoorLow && id <= s.trapdoorLow + 3) return s.trapdoorOpen + (id - s.trapdoorLow);
  return s.trapdoorOpen + (id - s.trapdoor);
}
/**
 * A trapdoor put on the face you point at: on top of a block it lies on the
 * floor; under one it shuts at the top; against a wall it stands against
 * that wall, hinged on it. `normal` is the face hit.
 */
export function trapdoorOnFace(id, normal) {
  const s = trapSet(id);
  if (!s || !normal) return id;
  const facing = facingOf(id);
  if (normal.y > 0) return s.trapdoorLow + facing;
  if (normal.y < 0) return s.trapdoor + facing;
  // Facing counts quarter-turns from -z (0 -z, 1 +x, 2 +z, 3 -x): the hinge
  // goes on the side the wall is, against the face's normal.
  const hinge = normal.z > 0 ? 0 : normal.x < 0 ? 1 : normal.z < 0 ? 2 : 3;
  return s.trapdoorOpen + hinge;
}

/** Whether a block is a gate, of any wood, open or shut. */
export function isGate(id) {
  return WOOD_SETS.some((s) => id === s.gate || id === s.gateOpen);
}
/** Whether a gate is open. */
export function isOpenGate(id) {
  return WOOD_SETS.some((s) => id === s.gateOpen);
}
/** A gate swung the other way: shut to open, open to shut. Anything else is as it was. */
export function swungGate(id) {
  for (const s of WOOD_SETS) {
    if (id === s.gate) return s.gateOpen;
    if (id === s.gateOpen) return s.gate;
  }
  return id;
}

// Logs lying down (asked for directly: "Logs should be placed in vertical
// and horizontal directions"): each wood along x and along z, as states of
// the upright log, so it drops, counts and costs as that wood. The ring
// texture goes on the ends, wherever they point (ChunkMesher's layer pick).
const LOGS = [4, 41, 43];
export const LOG_SIDE_BASE = 240; // log k along x is LOG_SIDE_BASE + 2k, along z + 2k + 1
for (const [k, baseId] of LOGS.entries()) {
  const base = BLOCKS.find((b) => b.id === baseId);
  BLOCKS.push({ ...base, id: LOG_SIDE_BASE + 2 * k, stateOf: baseId, axis: 0, cost: undefined });
  BLOCKS.push({ ...base, id: LOG_SIDE_BASE + 2 * k + 1, stateOf: baseId, axis: 2, cost: undefined });
}

// Every wood its own planks, fence, gate, door and trapdoor (backlog batch 3,
// #24–26: "Fences for every wood", "Trapdoors for every wood", "Doors for
// every wood"). Oak's are the ones the game always had; white (birch) and
// dark wood each get a run of 32 ids past 255 — see ID_LIMIT. Each counts,
// for a building's needs, as the oak piece it matches (`countsAs`), so a pen
// fenced in dark wood is still a pen.
export const WOOD_SETS = [
  { key: 'oak', log: 4, planks: 7, fence: 47, gate: 48, gateOpen: 49, trapdoor: TRAPDOOR, trapdoorOpen: TRAPDOOR_OPEN, trapdoorLow: TRAPDOOR_LOW, door: DOOR_BASE },
];
const WOOD_RUN = 32;
const OAK = WOOD_SETS[0];
[
  { key: 'white', name: 'White', log: 41, base: 256, planks: 0xe2d6bd, fence: 0xd8cbb0, gate: 0xcdbfa2, door: 0xd4c6a8 },
  { key: 'dark', name: 'Dark', log: 43, base: 256 + WOOD_RUN, planks: 0x6e4a33, fence: 0x654330, gate: 0x5c3d2b, door: 0x5a3b28 },
].forEach((w) => {
  const set = {
    key: w.key, log: w.log, planks: w.base, fence: w.base + 1, gate: w.base + 2, gateOpen: w.base + 3,
    trapdoor: w.base + 4, trapdoorOpen: w.base + 8, trapdoorLow: w.base + 12, door: w.base + 16,
  };
  WOOD_SETS.push(set);
  const from = BLOCKS.length;
  BLOCKS.push(
    { id: set.planks, name: `${w.name} Planks`, glyph: 'planks', color: w.planks, material: 'wood', unlock: null },
    { id: set.fence, name: `${w.name} Fence`, glyph: 'fence', color: w.fence, shape: 'fence', material: 'wood', unlock: null },
    { id: set.gate, name: `${w.name} Gate`, glyph: 'gate', color: w.gate, shape: 'gate', material: 'wood', unlock: null },
    { id: set.gateOpen, name: `Open ${w.name} Gate`, glyph: 'gate', color: w.gate, shape: 'gate_open', material: 'wood', stateOf: set.gate, unlock: null },
  );
  const trap = { name: `${w.name} Trapdoor`, glyph: 'trapdoor', color: w.door, material: 'wood', unlock: null };
  quad(set.trapdoor, { ...trap, shape: 'trapdoor' });
  quad(set.trapdoorOpen, { ...trap, name: `Open ${w.name} Trapdoor`, shape: 'trapdoor_open', stateOf: set.trapdoor });
  quad(set.trapdoorLow, { ...trap, shape: 'trapdoor_low', stateOf: set.trapdoor });
  BLOCKS.push({ id: set.door, name: `${w.name} Door`, glyph: 'door', color: w.door, shape: 'door', material: 'wood', facing: 0, unlock: null });
  doorParts(set.door);
  DOOR_BASES.push(set.door);
  // What each piece is in oak, state for state.
  const asOak = (id) => {
    for (const k of ['planks', 'fence', 'gate', 'gateOpen']) if (id === set[k]) return OAK[k];
    for (const k of ['trapdoor', 'trapdoorOpen', 'trapdoorLow']) if (id >= set[k] && id <= set[k] + 3) return OAK[k] + id - set[k];
    return OAK.door + id - set.door;
  };
  for (const b of BLOCKS.slice(from)) b.countsAs = asOak(b.id);
});

// More walls (#23, "Walls for every stone"): one for each stone you can lay
// that didn't have one. For a building's needs they count as stone wall.
const MORE_WALLS = [
  { id: 320, name: 'Dark Brick Wall', color: 0x58322a },
  { id: 321, name: 'Marble Wall', color: 0xece4d3 },
  { id: 322, name: 'Sky Marble Wall', color: 0xeaf0fa },
  { id: 323, name: 'White Stone Wall', color: 0xe4e0d8 },
  { id: 324, name: 'Dark Grey Stone Wall', color: 0x6c6b6a },
  { id: 325, name: 'Turquoise Stone Wall', color: 0x63b5ab },
  { id: 326, name: 'Orange Stone Wall', color: 0xd38d57 },
];
for (const w of MORE_WALLS) BLOCKS.push({ ...w, glyph: 'wall', shape: 'wall', material: 'stone', countsAs: 162, unlock: null });
WALLS.push(...MORE_WALLS);

// Slabs in the top half of a block as well as the bottom, by where you point
// (backlog batch 3, #6: "Place in the bottom or top half of a block, by where
// you point. A slab on a slab of the same kind becomes a full block."). The
// top half is a state of the slab you hold; two halves make `full`.
export const SLABS = [
  { id: 27, top: 327, full: 3 },
  { id: 28, top: 328, full: 7 },
];
for (const s of SLABS) {
  BLOCKS.push({ ...BLOCKS.find((b) => b.id === s.id), id: s.top, stateOf: s.id, shape: 'slab_top', cost: undefined });
}

// Stone brick, and chimneys of it and of brick (backlog batch 3, #19: "A
// chimney block in stone brick and in brick"). A chimney is a hollow flue;
// stacked, it reads as one stack, with a lip on the top one and smoke going
// up out of it (render/SmokeView.js, which finds them by `smoke`).
export const STONE_BRICK = 329;
export const CHIMNEYS = [330, 331];
BLOCKS.push(
  // Counts as stone for what a building needs: it's stone, cut.
  { id: STONE_BRICK, name: 'Stone Brick', glyph: 'brick', color: 0xb4b1ab, material: 'stone', countsAs: 3, unlock: null },
  { id: 330, name: 'Stone Brick Chimney', glyph: 'chimney', color: 0xb4b1ab, shape: 'chimney', material: 'stone', smoke: true, unlock: null },
  { id: 331, name: 'Brick Chimney', glyph: 'chimney', color: 0xb5583f, shape: 'chimney', material: 'stone', smoke: true, unlock: null },
  { id: 332, name: 'Stone Brick Wall', glyph: 'wall', color: 0xb4b1ab, shape: 'wall', material: 'stone', countsAs: 162, unlock: null },
);
WALLS.push({ id: 332, name: 'Stone Brick Wall', color: 0xb4b1ab });

// Desert blocks (backlog batch 3, #33): sandstone, which lies under the
// desert's sand and breaks through it in outcrops (ChunkGen), its bricks and
// wall, and a sand path that rounds its corners off wherever it doesn't run
// on into more path (propShapes' pathBoxes).
export const SANDSTONE = 333, SANDSTONE_BRICK = 334, SAND_PATH = 335;
BLOCKS.push(
  { id: SANDSTONE, name: 'Sandstone', glyph: 'sandstone', color: 0xd2b27a, material: 'stone', unlock: null },
  { id: SANDSTONE_BRICK, name: 'Sandstone Brick', glyph: 'brick', color: 0xd8bf86, material: 'stone', countsAs: 3, unlock: null },
  { id: SAND_PATH, name: 'Sand Path', glyph: 'path', color: 0xd2b77c, shape: 'path', material: 'dirt', unlock: null },
  { id: 336, name: 'Sandstone Wall', glyph: 'wall', color: 0xd2b27a, shape: 'wall', material: 'stone', countsAs: 162, unlock: null },
);
WALLS.push({ id: 336, name: 'Sandstone Wall', color: 0xd2b27a });

// The wood mill (backlog batch 3, #32): the first machine — a block you put
// down and use. Within reach of one (DuiltGame.stationsNear, `station`), wood
// goes further: more planks to a log, doors, trapdoors and stairs for less,
// stripped logs, furniture and wall panels. It faces you like a chest.
export const WOOD_MILL = 341;
quad(WOOD_MILL, { name: 'Wood Mill', glyph: 'mill', color: 0x9a7350, shape: 'wood_mill', material: 'wood', station: 'wood_mill', facesYou: true, unlock: null });

// Stripped logs: the bark taken off at the mill, pale wood with the grain
// showing, in each wood. They stand or lie like logs (logOnFace) and count as
// the log they were for a building's needs.
export const STRIPPED_LOGS = [345, 346, 347];
const STRIPPED_SIDE_BASE = 348; // stripped log k along x is base + 2k, along z + 2k + 1
[
  { name: 'Stripped Oak Log', color: 0xc9a072, log: 4 },
  { name: 'Stripped White Log', color: 0xeee6d6, log: 41 },
  { name: 'Stripped Dark Log', color: 0x8a5e3e, log: 43 },
].forEach((w, k) => {
  const base = { id: STRIPPED_LOGS[k], name: w.name, glyph: 'log', color: w.color, material: 'wood', countsAs: w.log, unlock: null };
  BLOCKS.push(base);
  BLOCKS.push({ ...base, id: STRIPPED_SIDE_BASE + 2 * k, stateOf: base.id, axis: 0 });
  BLOCKS.push({ ...base, id: STRIPPED_SIDE_BASE + 2 * k + 1, stateOf: base.id, axis: 2 });
});

// Furniture from the mill: a cabinet, a wardrobe (taller than you), a
// bedside table. Each faces you when you put it down.
export const CABINET = 354, WARDROBE = 358, BEDSIDE_TABLE = 362;
quad(CABINET, { name: 'Cabinet', glyph: 'cabinet', color: 0xb08458, shape: 'cabinet', material: 'wood', facesYou: true, unlock: null });
quad(WARDROBE, { name: 'Wardrobe', glyph: 'wardrobe', color: 0x9a6c46, shape: 'wardrobe', material: 'wood', facesYou: true, unlock: null });
quad(BEDSIDE_TABLE, { name: 'Bedside Table', glyph: 'cabinet', color: 0xb98d60, shape: 'bedside_table', material: 'wood', facesYou: true, unlock: null });

// Wooden wall panels for indoors, flat against the face of the block you
// point at (panelOnFace): plain boards, raised squares, or two-tone.
export const PANELS = [366, 370, 374];
quad(366, { name: 'Wood Panel', glyph: 'panel', color: 0xc49360, shape: 'panel_plain', material: 'wood', panel: true, unlock: null });
quad(370, { name: 'Patterned Panel', glyph: 'panel', color: 0xc49360, shape: 'panel_pattern', material: 'wood', panel: true, unlock: null });
quad(374, { name: 'Two-tone Panel', glyph: 'panel', color: 0xd8b98c, shape: 'panel_twotone', material: 'wood', panel: true, unlock: null });

// Furniture in every wood (backlog batch 3, asked for directly): the oak
// pieces again in white and in dark wood — table, chair, cabinet, wardrobe,
// bedside table and the plain and patterned panels (the two-tone panel is two
// woods already). Each is its wood's planks, lighter or darker the way the
// oak piece is to oak planks, and counts as the oak piece for a building's
// needs: a university studies at a dark table as well as an oak one.
const OAK_PLANKS = 0xc49360;
const FURNITURE = [
  { key: 'table', name: 'Table', shape: 'table', glyph: 'table', oak: 31, color: 0xc49360, at: 0, turns: false },
  { key: 'chair', name: 'Chair', shape: 'chair', glyph: 'chair', oak: 33, color: 0xc49360, at: 1 },
  { key: 'cabinet', name: 'Cabinet', shape: 'cabinet', glyph: 'cabinet', oak: CABINET, color: 0xb08458, at: 5, facesYou: true },
  { key: 'wardrobe', name: 'Wardrobe', shape: 'wardrobe', glyph: 'wardrobe', oak: WARDROBE, color: 0x9a6c46, at: 9, facesYou: true },
  { key: 'bedside_table', name: 'Bedside Table', shape: 'bedside_table', glyph: 'cabinet', oak: BEDSIDE_TABLE, color: 0xb98d60, at: 13, facesYou: true },
  { key: 'panel_plain', name: 'Panel', shape: 'panel_plain', glyph: 'panel', oak: 366, color: 0xc49360, at: 17, panel: true },
  { key: 'panel_pattern', name: 'Patterned Panel', shape: 'panel_pattern', glyph: 'panel', oak: 370, color: 0xc49360, at: 21, panel: true },
];
/** `hex` with each channel scaled by `k`, as far as white or black. */
export function toneHex(hex, k) {
  const ch = (s) => Math.max(0, Math.min(255, Math.round(((hex >> s) & 255) * k)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
/** `hex` as `oak` is to oak planks, but from `planks`: each channel by the same share. */
const asWood = (oak, planks) => {
  const ch = (h, s) => (h >> s) & 255;
  const c = (s) => Math.max(0, Math.min(255, Math.round(ch(planks, s) * ch(oak, s) / ch(OAK_PLANKS, s))));
  return (c(16) << 16) | (c(8) << 8) | c(0);
};
/** Every wood's furniture: { wood, key, id } — oak's are the pieces above. */
export const WOOD_FURNITURE = FURNITURE.map((f) => ({ wood: 'oak', key: f.key, id: f.oak }));
[
  { key: 'white', name: 'White', base: 384, planks: 0xe2d6bd },
  { key: 'dark', name: 'Dark', base: 416, planks: 0x6e4a33 },
].forEach((w) => {
  for (const f of FURNITURE) {
    const id = w.base + f.at;
    const spec = {
      name: `${w.name} ${f.name}`, glyph: f.glyph, color: asWood(f.color, w.planks), shape: f.shape, material: 'wood',
      countsAs: f.oak, ...(f.facesYou ? { facesYou: true } : {}), ...(f.panel ? { panel: true } : {}), unlock: null,
    };
    if (f.turns === false) BLOCKS.push({ id, ...spec });
    else quad(id, spec);
    WOOD_FURNITURE.push({ wood: w.key, key: f.key, id });
  }
});

// The stone mill (asked for directly: "a machine like wood mill to treat
// stone and make all the variations easier and cheaper and mill it for
// gravel too"). A grindstone on a stone base; within reach of one, stone
// goes further — see recipes.js's stone mill recipes. It faces you.
export const STONE_MILL = 380;
quad(STONE_MILL, { name: 'Stone Mill', glyph: 'stonemill', color: 0x9a968f, shape: 'stone_mill', material: 'stone', station: 'stone_mill', facesYou: true, unlock: null });

// Trains (backlog batch 2, Age 5 — see world/Trains.js): rail, a flat run of
// sleepers and two iron rails that join up with the rail beside them, and
// coal, in seams in the high peaks, that the engine burns.
export const RAIL = 378, COAL_ORE = 379;
BLOCKS.push(
  { id: RAIL, name: 'Rail', glyph: 'rail', color: 0x8d8f96, shape: 'rail', material: 'stone', unlock: null },
  { id: COAL_ORE, name: 'Coal Ore', glyph: 'coal', color: 0x8f8a86, material: 'stone', drops: 'coal', unlock: null },
);

// Gems (backlog batch 4, D1: "precious rocks like diamonds and different new
// armour that leads you to a stronger stats"): diamond deep in the rock
// anywhere, ruby in the high peaks. Under 256, so a chunk with one in it
// stays a byte a cell.
export const DIAMOND_ORE = 250, RUBY_ORE = 251;
// WIZ-8: amethyst in the rock. An opaque ore, so the crystal needs no transparent mesh
// (block 18 stays the clear block you place). Breaking it drops the amethyst item.
export const AMETHYST_ORE = 254;
BLOCKS.push(
  { id: AMETHYST_ORE, name: 'Amethyst Ore', glyph: 'crystal', color: 0x988ba2, material: 'stone', drops: 'amethyst', unlock: null },
  { id: DIAMOND_ORE, name: 'Diamond Ore', glyph: 'crystal', color: 0x9aa6ab, material: 'stone', drops: 'diamond', unlock: null },
  { id: RUBY_ORE, name: 'Ruby Ore', glyph: 'crystal', color: 0xa08a8c, material: 'stone', drops: 'ruby', unlock: null },
);

// The god's cube (world/godCube.js): Godstone, that nothing breaks — a
// system block, like bedrock — and the way out, a glowing gate in its wall.
BLOCKS.push(
  { id: 252, name: 'Godstone', glyph: 'stone', color: 0x766b8f, material: 'stone', system: true, unlock: null },
  { id: 253, name: 'Way Out', glyph: 'stone', color: 0xbfa6ff, material: 'stone', system: true, unlock: null,
    light: { color: 0xc8b0ff, intensity: 4, distance: 16, decay: 1 } },
);

// Time travel (world/past.js): the machine you sit in, and the eggs the
// dinosaurs lay in the Past — take one home, set it down, and it hatches.
export const TIME_MACHINE = 441, EGG_RAPTOR = 442, EGG_TRIKE = 443, EGG_LONGNECK = 444;
/** The Past's own ground (config/biomes.js): deep jungle moss, and the fern plains' turf. */
export const JUNGLE_FLOOR = 445, FERN_TURF = 446;
BLOCKS.push(
  { id: JUNGLE_FLOOR, name: 'Jungle Floor', glyph: 'moss', color: 0x3f5a2a, soil: true, material: 'dirt', unlock: null },
  { id: FERN_TURF, name: 'Fern Turf', glyph: 'moss', color: 0x8fb848, soil: true, material: 'dirt', unlock: null },
  { id: TIME_MACHINE, name: 'Time Machine', glyph: 'hourglass', color: 0xc9a55a, shape: 'time_machine', material: 'stone', unlock: null,
    light: { color: 0x9fe8ff, intensity: 3, distance: 10, decay: 1, y: 0.9 } },
  { id: EGG_RAPTOR, name: 'Raptor Egg', glyph: 'egg', color: 0x8a9a6a, shape: 'egg', material: 'wood', unlock: null },
  { id: EGG_TRIKE, name: 'Triceratops Egg', glyph: 'egg', color: 0xd8c39a, shape: 'egg', material: 'wood', unlock: null },
  { id: EGG_LONGNECK, name: 'Long-neck Egg', glyph: 'egg', color: 0xb7c4cf, shape: 'egg', material: 'wood', unlock: null },
);

// PAST-1: a lump of amber in an old jungle trunk (world/ChunkGen.js), freed
// with an axe, and the block cast from what you bring home.
export const AMBER_LOG = 632, AMBER_BLOCK = 633;
BLOCKS.push(
  { id: AMBER_LOG, name: 'Amber Log', glyph: 'log', color: 0x553826, material: 'wood', drops: 'amber', glows: true, unlock: null },
  { id: AMBER_BLOCK, name: 'Amber Block', glyph: 'crystal', color: 0xe09a3c, material: 'stone', unlock: null,
    light: { color: 0xffb04a, intensity: 2.4, distance: 9, decay: 1 } },
);

// The Future (world/future.js): a city of glass towers. Its streets and
// walls, and the lights that keep it bright all night — `glows` blocks are
// drawn shining by their own light (see ChunkMesher's glow material). The
// Archive, in its university, is where its knowledge is kept: nothing
// breaks it, and Place on it learns how all this is made.
export const PAVEMENT = 447, ASPHALT = 448, TINTED_GLASS = 449, STEEL_PANEL = 450, NEON_PINK = 451, NEON_CYAN = 452,
  SCREEN = 453, MAGLEV_RAIL = 454, LIT_WINDOW = 455, FUTURE_LAMP = 456, ARCHIVE = 457;
BLOCKS.push(
  { id: PAVEMENT, name: 'Pavement', glyph: 'stone', color: 0xc4c8cc, material: 'stone', unlock: null },
  { id: ASPHALT, name: 'Asphalt', glyph: 'stone', color: 0x3a3c41, material: 'stone', unlock: null },
  { id: TINTED_GLASS, name: 'Tinted Glass', glyph: 'pane', color: 0x4f8fb0, transparent: true, opacity: 0.55, material: 'stone', unlock: null },
  { id: STEEL_PANEL, name: 'Steel Panel', glyph: 'stone', color: 0x9aa3ad, material: 'stone', unlock: null },
  { id: NEON_PINK, name: 'Neon Pink', glyph: 'lantern', color: 0xff4fb8, glows: true, material: 'stone', unlock: null },
  { id: NEON_CYAN, name: 'Neon Cyan', glyph: 'lantern', color: 0x3fe6ff, glows: true, material: 'stone', unlock: null },
  { id: SCREEN, name: 'Screen', glyph: 'pane', color: 0x3c7cff, glows: true, material: 'stone', unlock: null },
  { id: MAGLEV_RAIL, name: 'Maglev Rail', glyph: 'rail', color: 0x6f7884, material: 'stone', unlock: null },
  { id: LIT_WINDOW, name: 'Lit Window', glyph: 'pane', color: 0xffe2a0, glows: true, material: 'stone', unlock: null },
  { id: FUTURE_LAMP, name: 'Future Lamp', glyph: 'lantern', color: 0xe6fbff, glows: true, material: 'stone', unlock: null,
    light: { color: 0xd8f6ff, intensity: 3, distance: 14, decay: 1 } },
  { id: ARCHIVE, name: 'Archive', glyph: 'crystal', color: 0x5fd0ff, glows: true, material: 'stone', system: true, unlock: null,
    light: { color: 0x8fe0ff, intensity: 4, distance: 14, decay: 1 } },
);

// PAST-2: the pads you step between (duilt/Pads.js).
export const TELEPORT_PAD = 634;
BLOCKS.push(
  { id: TELEPORT_PAD, name: 'Teleport Pad', glyph: 'crystal', color: 0x9aa3ad, shape: 'teleport_pad', material: 'stone', unlock: null },
);

// A Sky Cow's crystal (config/mobs.js), set down: it gives a soft teal light.
export const SKY_CRYSTAL = 636;
BLOCKS.push(
  { id: SKY_CRYSTAL, name: 'Sky Crystal', glyph: 'crystal', color: 0x5fd3c8, shape: 'sky_crystal', material: 'stone', unlock: null,
    light: { color: 0x7fe8dc, intensity: 2.4, distance: 10, decay: 1, y: 0.5 } },
);

// Battle (world/rivals.js): a rival city's standard, on its plinth in the
// plaza. Nothing breaks it; Place on it, once its garrison is beaten, and
// the city is yours until they win it back.
export const WAR_STANDARD = 458;
BLOCKS.push(
  { id: WAR_STANDARD, name: 'War Standard', glyph: 'banner', color: 0xc8a040, shape: 'war_standard', glows: true, material: 'wood', system: true, unlock: null,
    light: { color: 0xffd27a, intensity: 3, distance: 10, decay: 1 } },
);

// Placeable processing stations; IDs preserve all existing saved blocks.
export const BLEACH_BUCKET = 524, FORGE = 525;
BLOCKS.push(
  { id: BLEACH_BUCKET, name: 'Wash Tub', glyph: 'bucket', color: 0xdde8d7, material: 'wood', station: 'bleach_bucket', unlock: null },
  { id: FORGE, name: 'Forge', glyph: 'stone', color: 0x655367, material: 'stone', station: 'forge', unlock: null },
);

// IMP-6, phase 1: "carpenter planer should be placed and give more planks".
export const PLANING_BENCH = 527;
BLOCKS.push(
  { id: PLANING_BENCH, name: 'Planing Bench', glyph: 'planks', color: 0xb98a5a, shape: 'planing_bench', material: 'wood', station: 'planing_bench', unlock: null },
);

// IMP-10, step 3: "plane mallet should be placed". The mallet fits joints, so
// its bench makes the jointed wood pieces (fences, gates, chests) for less.
export const JOINERY_BENCH = 528;
BLOCKS.push(
  { id: JOINERY_BENCH, name: 'Joinery Bench', glyph: 'planks', color: 0xa77b52, material: 'wood', station: 'joinery_bench', unlock: null },
);

// IMP-19: "workshop should have an item (new one) called workbench. That
// should allow to do all the crafting". Placed anywhere, it is where every
// recipe from Age 3 on is made; the bench from the menu keeps Ages 1 and 2.
export const WORKBENCH = 529;
// Owner, 27 November: "The workbench should always be placed with the
// shelves facing me ... It should face all directions." It turns like the
// Wood Mill (`facesYou`): its drawers face whoever puts it down. Ids 530 to
// 532 were already taken, so its other three facings are 552 to 554.
export const WORKBENCH_TURNS = [WORKBENCH, 552, 553, 554];
BLOCKS.push(
  { id: WORKBENCH, name: 'Workbench', glyph: 'planks', color: 0x9c7348, shape: 'workbench', material: 'wood', station: 'workbench', facing: 0, facesYou: true, turnIds: WORKBENCH_TURNS, unlock: null },
);
const workbench = BLOCKS[BLOCKS.length - 1];
for (let f = 1; f <= 3; f++) BLOCKS.push({ ...workbench, id: WORKBENCH_TURNS[f], stateOf: WORKBENCH, facing: f, cost: undefined });

// CRAFT3D-1: the Carpenter's Table, where furniture is sawn and fitted
// together in a close-up (render/CounterView.js). CRAFT-9: it was the
// Counter, a plain cube. The id, the station and the item id `counter` stay,
// so a table placed in an old world is still one, drawn as a table.
export const COUNTER = 530;
BLOCKS.push(
  { id: COUNTER, name: "Carpenter's Table", glyph: 'planks', color: 0xa87a4c, shape: 'carpenters_table', material: 'wood', station: 'counter', unlock: null },
);

// CRAFT3D-2: the spinning wheel, where hemp fibre, wool and cotton are spun into string.
export const SPINNING_WHEEL = 534;
BLOCKS.push(
  { id: SPINNING_WHEEL, name: 'Spinning Wheel', glyph: 'string', color: 0xa87a4c, material: 'wood', shape: 'spinning_wheel', station: 'spinning_wheel', unlock: null },
);

// IMP-45: what a dragon sheds, lying on the ground to be picked up.
export const DRAGON_SCALE = 535, DRAGON_CLAW = 536, EGG_DRAGON = 537;
BLOCKS.push(
  { id: DRAGON_SCALE, name: 'Dragon Scale', glyph: 'crystal', color: 0x8a2a3a, material: 'stone', shape: 'dragon_scale', unlock: null },
  { id: DRAGON_CLAW, name: 'Dragon Claw', glyph: 'crystal', color: 0xe6dcc0, material: 'stone', shape: 'dragon_claw', unlock: null },
  // Owner, 16 November: "pick a dragon egg and hatch it, and it would be my pet and defend me".
  { id: EGG_DRAGON, name: 'Dragon Egg', glyph: 'egg', color: 0x8a2a3a, shape: 'egg', material: 'stone', unlock: null },
);

// CRAFT-9 part 4: the Mason's Bench, where cut stone is shaped into walls,
// slabs, stairs, pillars, chimneys and roofs with chisel taps
// (render/BenchView.js).
export const MASONS_BENCH = 538;
BLOCKS.push(
  { id: MASONS_BENCH, name: "Mason's Bench", glyph: 'stone', color: 0x8f8a82, shape: 'masons_bench', material: 'stone', station: 'masons_bench', unlock: null },
);

// CRAFT3D-3: the foundry's crucible, where ore is melted and poured into a
// mould in a close-up (render/CrucibleView.js). Works inside a foundry.
export const CRUCIBLE = 531;
BLOCKS.push(
  { id: CRUCIBLE, name: 'Crucible', glyph: 'stone', color: 0x7a4a3a, material: 'stone', station: 'crucible', unlock: null },
);

// CRAFT-9 part 6: the Kiln Oven, where clay is fired into brick and vases and
// sand into glass, then drawn out by hand in a close-up (render/CrucibleView.js,
// kind 'kiln'). Works inside a kiln. Its door faces -z, as the mills do.
export const KILN_OVEN = 539;
BLOCKS.push(
  { id: KILN_OVEN, name: 'Kiln Oven', glyph: 'brick', color: 0x9a4e36, shape: 'kiln_oven', material: 'stone', station: 'kiln_oven', unlock: null },
);

// PLAY-9 (docs/design/play-9-10.md): the Tanning Vat, where hides soak with
// oak bark into leather. A bench machine, dipped as the Wash Tub is. Ids
// 545-547 are kept for PLAY-9; 548-551 are cotton's crop (config/crops.js)
// and 552-555 are kept for PLAY-10.
export const TANNING_VAT = 544;
BLOCKS.push(
  { id: TANNING_VAT, name: 'Tanning Vat', glyph: 'bucket', color: 0x8a6440, shape: 'tanning_vat', material: 'wood', station: 'tanning_vat', unlock: null },
);

// --- PLAY-14..21 (docs/design/play-14-21.md) ---
// PLAY-14: the wild mushrooms, which are also what their items place.
// Ids 556-570 are PLAY-14..21's (docs/design/play-14-21.md); 571-575 are spare.
export const MUSHROOM_RED = 565, MUSHROOM_LILAC = 566, MUSHROOM_PALE = 567;
BLOCKS.push(
  { id: MUSHROOM_RED, name: 'Red Mushroom', glyph: 'mushroom', color: 0xd2484f, shape: 'mushroom_red', material: 'plant', unlock: null },
  { id: MUSHROOM_LILAC, name: 'Lilac Mushroom', glyph: 'mushroom', color: 0xa178d0, shape: 'mushroom_lilac', material: 'plant', unlock: null },
  { id: MUSHROOM_PALE, name: 'Pale Mushroom', glyph: 'mushroom', color: 0xe6d6b8, shape: 'mushroom_pale', material: 'plant', unlock: null },
);
// PLAY-15: Mushy Logs, three stages each (bare, pinheads, ready). Later stages
// are states of stage 0, as crop stages are.
export const MUSHY_LOG_BLOCKS = [['red', 'Red', 556], ['lilac', 'Lilac', 559], ['pale', 'Pale', 562]];
for (const [kind, name, base] of MUSHY_LOG_BLOCKS) {
  for (let stage = 0; stage < 3; stage++) {
    BLOCKS.push({ id: base + stage, name: `${name} Mushy Log`, glyph: 'log', color: 0x6b4a2e, shape: `mushy_${kind}_${stage}`, material: 'wood', ...(stage ? { stateOf: base } : {}), unlock: null });
  }
}
// PLAY-16: the Dehydrator, dried mushrooms by waiting (Crucible.js, station 'dehydrator').
export const DEHYDRATOR = 568;
BLOCKS.push(
  { id: DEHYDRATOR, name: 'Dehydrator', glyph: 'cabinet', color: 0x9c7348, shape: 'dehydrator', material: 'wood', station: 'dehydrator', unlock: null },
);
// PLAY-18: Mushroom Plaster, a full cube, pale and soft, for the mushroom houses.
export const MUSHROOM_PLASTER = 570;
BLOCKS.push(
  { id: MUSHROOM_PLASTER, name: 'Mushroom Plaster', glyph: 'wall', color: 0xe9dcc2, material: 'stone', unlock: null },
);
// PLAY-19: the Cauldron, meals by simmering (Crucible.js, station 'cauldron').
export const CAULDRON = 569;
BLOCKS.push(
  { id: CAULDRON, name: 'Cauldron', glyph: 'bucket', color: 0x2f2f33, shape: 'cauldron', material: 'stone', station: 'cauldron', unlock: null },
);
// --- end PLAY-14..21 ---

// The storybook look for buildings (asked for directly: they "need to fit
// more the mood and vibe of the mobs whimsical and mystical ... this might
// require new blocks and lights", with four pictures — a mossy cottage in
// mint and teal shingles with curled eaves, a teal-roofed tower house, a
// mushroom house hung with wisteria and fairy lights, a hut with red
// spotted mushrooms growing out of its roof; see docs/history/claude-tasks.md).
// Mushroom caps and their stem, stained glass, vines and wisteria hanging
// from what's above them, a string of fairy lights, and a curl of wood for
// a gable's tip. The roof tiles are with the others, above.
export const CAP_PALE = 516;
export const CAP_RED = 505, CAP_LILAC = 506, MUSHROOM_STEM = 507, STAINED_GLASS = 508,
  HANGING_VINES = 509, WISTERIA = 510, FAIRY_LIGHTS = 511, CURL = 512;
BLOCKS.push(
  { id: CAP_RED, name: 'Red Mushroom Cap', glyph: 'mushroom', color: 0xd2484f, material: 'plant', unlock: null },
  { id: CAP_LILAC, name: 'Lilac Mushroom Cap', glyph: 'mushroom', color: 0xa178d0, material: 'plant', unlock: null },
  { id: CAP_PALE, name: 'Pale Mushroom Cap', glyph: 'mushroom', color: 0xe6d6b8, material: 'plant', unlock: null },
  { id: MUSHROOM_STEM, name: 'Mushroom Stem', glyph: 'log', color: 0xefe4cf, material: 'plant', unlock: null },
  { id: STAINED_GLASS, name: 'Stained Glass', glyph: 'pane', color: 0xd99a6a, transparent: true, opacity: 0.6, material: 'stone', unlock: null },
  { id: HANGING_VINES, name: 'Hanging Vines', glyph: 'leaf', color: 0x5e9a5a, shape: 'vines', material: 'plant', unlock: null },
  { id: WISTERIA, name: 'Wisteria', glyph: 'leaf', color: 0xb48ae0, shape: 'wisteria', material: 'plant', unlock: null },
  { id: FAIRY_LIGHTS, name: 'Fairy Lights', glyph: 'lantern', color: 0xffe2a8, shape: 'fairy_lights', material: 'wood', unlock: null,
    light: { color: 0xffd7b0, intensity: 2, distance: 8, decay: 1, y: 0.8 } },
);
// LAUNCH-40: a brass spyglass on three legs. Place looks through it (game/GameGlass.js). It points the way you face when you put it down.
export const SPYGLASS = 735;
quad(SPYGLASS, { name: 'Spyglass', glyph: 'spyglass', color: 0xc79a45, shape: 'spyglass', material: 'wood', unlock: null });
export const isSpyglass = (id) => id >= SPYGLASS && id < SPYGLASS + 4;
// FISH-2: the giants on the wall (world/trophyShapes.js), 789 to 816.
export const TROPHY = 789;
GIANTS.forEach((g, i) => quad(TROPHY + i * 4, { name: `${g.name}, mounted`, glyph: 'fish', color: g.colours.B, shape: g.trophy, material: 'wood', panel: true, unlock: null }));
// AGE-6: the cloth of the fair's tents, and the prizes of its stall (world/fairShapes.js), 817 to 846.
export const TENT_RED = 817, TENT_BLUE = 818, FAIR_LAMPS = 823, BUNTING = 827;
BLOCKS.push(
  { id: TENT_RED, name: 'Red Tent Cloth', glyph: 'rug', color: 0xdc9080, material: 'plant', unlock: null },
  { id: TENT_BLUE, name: 'Blue Tent Cloth', glyph: 'rug', color: 0x98b0c4, material: 'plant', unlock: null },
  { id: 819, name: 'Red Balloon', glyph: 'fruit', color: 0xd8483e, shape: 'balloon_red', material: 'plant', unlock: null },
  { id: 820, name: 'Blue Balloon', glyph: 'fruit', color: 0x3f86cc, shape: 'balloon_blue', material: 'plant', unlock: null },
  { id: 821, name: 'Yellow Balloon', glyph: 'fruit', color: 0xf0bd3a, shape: 'balloon_yellow', material: 'plant', unlock: null },
  { id: 822, name: 'Goldfish Bowl', glyph: 'fish', color: 0x86c4da, shape: 'goldfish_bowl', material: 'stone', unlock: null },
);
quad(FAIR_LAMPS, { name: 'Paper Lamps', glyph: 'lantern', color: 0xffd76a, shape: 'fair_lamps', material: 'plant', unlock: null, light: { color: 0xffcf90, intensity: 2.4, distance: 9, decay: 1, y: 0.6 } });
quad(BUNTING, { name: 'Bunting', glyph: 'banner', color: 0xc8443a, shape: 'bunting', material: 'plant', unlock: null });
quad(831, { name: 'Paper Windmill', glyph: 'crystal', color: 0xeab83c, shape: 'windmill_toy', material: 'plant', unlock: null });
quad(835, { name: 'Toy Bear', glyph: 'wool', color: 0xa8713f, shape: 'plush_bear', material: 'plant', unlock: null });
quad(839, { name: 'Carousel Horse', glyph: 'horse', color: 0xf6efe2, shape: 'carousel_horse', material: 'wood', unlock: null });
quad(843, { name: "Fair Champion's Cup", glyph: 'vase', color: 0xeabf55, shape: 'fair_cup', material: 'stone', unlock: null });
// AGE-8: the heads of the wanted beasts and the tavern's dartboard (world/headShapes.js), 847 to 874.
export const HEAD = 847;
WANTED.forEach((w, i) => quad(HEAD + i * 4, { name: `${w.name}, mounted`, glyph: 'horn', color: 0x8a6440, shape: headOf(w.id), material: 'wood', panel: true, unlock: null }));
quad(871, { name: 'Dartboard', glyph: 'horn', color: 0xb8402f, shape: 'dartboard', material: 'wood', panel: true, unlock: null });
quad(875, { name: 'Straw Captain', glyph: 'helm', color: 0xe2c777, shape: 'straw_captain', material: 'plant', unlock: null }); // AGE-9, 875 to 878
export const FORT_BANNER = 879; // END-2: yours, over a fort you took. 879 to 882
quad(FORT_BANNER, { name: 'Fort Banner', glyph: 'banner', color: 0x3f86c0, shape: 'banner_fort', material: 'plant', unlock: null });
// END-3: what the floors under the library leave for your house (world/floorShapes.js), 883 to 894.
quad(883, { name: 'Rune Lamp', glyph: 'lantern', color: 0x5fe0c4, shape: 'rune_lamp', material: 'stone', unlock: null, light: { color: 0x8ff0da, intensity: 3.6, distance: 13, decay: 1, y: 0.9 } });
quad(887, { name: 'Hollow Armour', glyph: 'helm', color: 0x6f8380, shape: 'hollow_stand', material: 'wood', unlock: null });
quad(891, { name: 'Keeper Statue', glyph: 'helm', color: 0x747b85, shape: 'keeper_statue', material: 'stone', unlock: null });
quad(CURL, { name: 'Curled Trim', glyph: 'planks', color: 0xa0784e, shape: 'curl', material: 'wood', facesYou: true, unlock: null });

// The compost bin is a small crafting station for turning spare leaves and
// seeds into compost (config/recipes.js). Its cabinet form keeps it legible
// beside the farm without introducing a new renderer shape.
export const COMPOST_BIN = 520;
quad(COMPOST_BIN, { name: 'Compost Bin', glyph: 'moss', color: 0x76523b, shape: 'cabinet', material: 'wood', station: 'compost', facesYou: true, unlock: null });

// Separate blossom from white foliage without renumbering saved blocks.
export const PINK_LEAVES = 517;
BLOCKS.push({ id: PINK_LEAVES, name: 'Pink Leaves', glyph: 'leaf', color: 0xf7cddc, material: 'plant', cost: { wood: 1 }, unlock: null });

// Owner, 15 November: iron blocks, and torches. A torch is a small light: it
// counts where a building wants one, and reaches less far than a lantern.
export const IRON_BLOCK = 532, TORCH = 533;
BLOCKS.push(
  { id: IRON_BLOCK, name: 'Iron Block', glyph: 'gold', color: 0xc7c7cd, material: 'stone', unlock: null },
  {
    id: TORCH, name: 'Torch', glyph: 'lantern', color: 0xffb347, material: 'wood', shape: 'torch',
    light: { color: 0xffb870, intensity: 4, distance: 12, decay: 1, y: 0.9 }, unlock: null,
  },
);

// PLAY-12 (docs/design/play-12.md): the War Table the War Hall plans on.
// 571 (556-570 are the mushroom work's).
export const WAR_TABLE = 571;
BLOCKS.push(
  { id: WAR_TABLE, name: 'War Table', glyph: 'rack', color: 0x8a6440, shape: 'war_table', material: 'wood', unlock: null },
);
// --- end PLAY-12 ---

// WIZ-5: the training targets by the Wizard's Hut, and the Magic Cauldron he gives.
// 620 and 621: 572 to 615 are the Plant Pot and fruit plants (config/fruitPlants.js).
export const MAGIC_TARGET = 620, MAGIC_CAULDRON = 621;
BLOCKS.push(
  { id: MAGIC_TARGET, name: 'Training Target', glyph: 'target', color: 0x6f8fd9, shape: 'archery_target', material: 'wood', unlock: null },
  { id: MAGIC_CAULDRON, name: 'Magic Cauldron', glyph: 'bucket', color: 0x5b3f8f, shape: 'cauldron', material: 'stone', station: 'magic_cauldron', unlock: null },
);
// POT-8: the thin layer of snow a Frost potion leaves where you walk. Not placed by hand.
export const FROST_LAYER = 622;
BLOCKS.push(
  { id: FROST_LAYER, name: 'Frost Layer', glyph: 'snow', color: 0xf4f8fb, shape: 'rug', material: 'stone', system: true, unlock: null },
);
// --- end WIZ-5 ---

// FOOD-5: the placed Glass Jar. What it holds is in DuiltGame.jars (duilt/Jars.js), not in the block id.
// 623: 620 to 622 are WIZ-5 and POT-8 above; 624 to 631 are the Pantry Shelf (FOOD-6).
export const JAR_BLOCK = 623;
BLOCKS.push(
  { id: JAR_BLOCK, name: 'Glass Jar', glyph: 'vase', color: 0xcfe6d8, shape: 'jar', drops: 'jar', unlock: null },
);
// FOOD-6: the Pantry Shelf, 2 blocks wide. 624 to 627 the left half in 4 facings, 628 to 631 the right.
// What stands on it is in DuiltGame.shelves (duilt/Shelves.js).
quad(SHELF, { name: 'Pantry Shelf', glyph: 'rack', color: 0x9a7350, shape: 'shelf_left', material: 'wood', facesYou: true, unlock: null });
quad(SHELF_RIGHT, { name: 'Pantry Shelf', glyph: 'rack', color: 0x9a7350, shape: 'shelf_right', material: 'wood', stateOf: SHELF, part: 'right', unlock: null });

// UNDER-4: the Mover, the levers and the bookcase (duilt/Movers.js).
// 646 to 651: the Mover, one id for each way it pushes (PUSH_STEP).
export const MOVER = 646;
/** The way a Mover pushes, by its `push`: the four FACING_STEP ways, then up and down. */
export const PUSH_STEP = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
for (let push = 0; push < 6; push++) {
  BLOCKS.push({ id: MOVER + push, name: 'Mover', glyph: 'mover', color: 0x9c958b, material: 'stone', push, unlock: null, ...(push ? { stateOf: MOVER } : {}) });
}
// 652 the lever on a floor, 653 to 656 on a wall: facing f has the wall on its FACING_STEP[f] side.
export const LEVER = 652, LEVER_WALL = 653;
BLOCKS.push({ id: LEVER, name: 'Lever', glyph: 'lever', color: 0xa9794a, shape: 'lever_floor', material: 'wood', unlock: null });
for (let f = 0; f < 4; f++) {
  BLOCKS.push({ id: LEVER_WALL + f, name: 'Lever', glyph: 'lever', color: 0xa9794a, shape: 'lever_wall', material: 'wood', facing: f, quad: LEVER_WALL, stateOf: LEVER, unlock: null });
}
// The bookcase, and one whose red book is a lever.
export const BOOKCASE = 657, SECRET_LEVER = 658;
BLOCKS.push(
  { id: BOOKCASE, name: 'Bookcase', glyph: 'bookcase', color: 0xa9794a, material: 'wood', unlock: null },
  { id: SECRET_LEVER, name: 'Secret Lever', glyph: 'bookcase', color: 0xa9794a, material: 'wood', unlock: null },
);
// UNDER-6: the goblins' furniture. For a building's needs too, the Iron Bed counts as a bed, the Strongbox as a chest, the Chain Lamp as a chandelier and the Brass Door as a door.
quad(COUNTING_DESK, { name: 'Counting Desk', glyph: 'table', color: 0x6b4a32, shape: 'counting_desk', material: 'wood', facesYou: true, unlock: null });
BLOCKS.push(
  { id: COIN_SCALES, name: 'Coin Scales', glyph: 'scales', color: 0xd9a93e, shape: 'coin_scales', material: 'stone', unlock: null },
  {
    id: CHAIN_LAMP, name: 'Chain Lamp', glyph: 'chandelier', color: 0xd9a93e, shape: 'chain_lamp', material: 'stone', countsAs: 85,
    light: { color: 0xffd08a, intensity: 6, distance: 20, decay: 1, y: 0.2 }, unlock: null,
  },
);
quad(GEAR_CLOCK, { name: 'Gear Clock', glyph: 'clock', color: 0x6b4a32, shape: 'gear_clock', material: 'wood', facesYou: true, unlock: null });
quad(IRON_BED, { name: 'Iron Bed', glyph: 'bed', color: 0x4c5156, shape: 'iron_bed', material: 'stone', countsAs: BED, unlock: null });
quad(IRON_BED_HEAD, { name: 'Iron Bed', glyph: 'bed', color: 0x4c5156, shape: 'iron_bed_head', material: 'stone', stateOf: IRON_BED, part: 'head', countsAs: BED_HEAD, unlock: null });
quad(LEDGER_SHELF, { name: 'Ledger Shelf', glyph: 'bookcase', color: 0x6b4a32, shape: 'ledger_shelf', material: 'wood', facesYou: true, unlock: null });
quad(STRONGBOX, { name: 'Strongbox', glyph: 'chest', color: 0x767d82, shape: 'strongbox', material: 'stone', facesYou: true, chest: true, countsAs: CHEST, unlock: null });
BLOCKS.push({ id: BRASS_DOOR, name: 'Brass Door', glyph: 'door', color: 0xd9a93e, shape: 'brass_door', material: 'stone', facing: 0, countsAs: DOOR_BASE, unlock: null });
doorParts(BRASS_DOOR);
for (const b of BLOCKS.slice(-15)) b.countsAs = DOOR_BASE + b.id - BRASS_DOOR;
DOOR_BASES.push(BRASS_DOOR);
export const isMover = (id) => id >= MOVER && id < MOVER + 6;
/** Any lever: on a floor, on a wall, or the book in a bookcase. */
export const isLever = (id) => (id >= LEVER && id < LEVER_WALL + 4) || id === SECRET_LEVER;
/** The way the Mover pushes: [dx, dy, dz], or null for another block. */
export const pushOf = (id) => (isMover(id) ? PUSH_STEP[id - MOVER] : null);
/** The Mover for a way to push: an index into PUSH_STEP. */
export const moverFor = (push) => MOVER + push;
/** The lever that sits against the face pointed at; null under a ceiling. */
export function leverOnFace(normal) {
  if (!normal || normal.y > 0) return LEVER;
  if (normal.y < 0) return null;
  return LEVER_WALL + (normal.z > 0 ? 0 : normal.x < 0 ? 1 : normal.z < 0 ? 2 : 3);
}

// The storybook palette (config/palette.js) paints every block it names; the
// colour each was written with above is kept as `formerColor`, which an item
// made of the block reads to stay as much lighter or darker than it as it was.
for (const b of BLOCKS) {
  const c = blockColour(b.name);
  b.formerColor = b.color;
  if (c != null) b.color = c;
}

// FRUIT-3, FRUIT-4: the Plant Pot, and a fruit plant's block per kind and
// segment (config/fruitPlants.js). Plants are never placed by hand except as
// a seed on a pot; they have no item of their own, so breaking one drops
// nothing here (DuiltGame.onBlocksBroken gives the seed back).
BLOCKS.push({ id: POT_BLOCK, name: 'Plant Pot', glyph: 'bucket', color: 0xb85f3c, shape: 'plant_pot', material: 'stone', unlock: null });
// POT-10: one block per stage, cell and fruit (PLANT_BLOCKS, 900 on); FRUIT-4's
// 580 to 615 stay so old worlds still draw, as the stage they map to.
for (const b of [...LEGACY_PLANT_BLOCKS, ...PLANT_BLOCKS]) {
  const p = FRUIT_PLANTS_BY_KIND.get(b.kind);
  BLOCKS.push({ id: b.id, name: b.fruit ? `Ripe ${p.name}` : p.name, glyph: 'sprout', color: p.leaf, shape: b.shape, material: 'plant', unlock: null });
}

// LAND-2: what the big countries are made of (config/wildLand.js).
for (const { id, name, glyph, color, soil, material, drops, glows, light, stateOf } of WILD_BLOCKS) BLOCKS.push({ id, name, glyph, color, ...(soil ? { soil } : {}), material, ...(drops ? { drops } : {}), ...(glows ? { glows } : {}), ...(light ? { light } : {}), ...(stateOf ? { stateOf } : {}), unlock: null });
for (const { id, name, color, drops } of WILD_PLANTS) BLOCKS.push({ id, name, glyph: 'sprout', color, shape: 'plant', material: 'plant', ...(drops ? { drops } : {}), unlock: null });
/** A wild plant: walked through, and a block put in its cell takes its place. */
export const isPlant = isWildPlant;
/** Nothing there that stops anything: air, or a wild plant. */
export const isClear = (id) => id === 0 || isWildPlant(id);

export const BLOCKS_BY_ID = new Map(BLOCKS.map((b) => [b.id, b]));

/**
 * How many ids there are room for, and one past the highest in use: what the
 * mesher's per-id tables are sized to.
 *
 * Ids used to be one byte, and by backlog batch 3 only six were left — not
 * enough for a fence, door and trapdoor in every wood. A chunk is still a
 * byte a cell until a block numbered past 255 goes into it, and then just
 * that chunk widens to two (see Chunk.set), so ordinary land costs a phone
 * no more memory than before.
 */
export const ID_LIMIT = 4096;
export const ID_COUNT = Math.max(...BLOCKS_BY_ID.keys()) + 1;
if (ID_COUNT > ID_LIMIT) throw new Error(`Block id ${ID_COUNT - 1} is past ${ID_LIMIT - 1}`);

/**
 * A log turned to lie along the face it was placed against: `normal` is the
 * face hit (x, y or z set). An upright face, or anything not a log, is as it
 * was.
 */
export function logOnFace(id, normal) {
  if (!normal) return id;
  for (const [list, sideBase] of [[LOGS, LOG_SIDE_BASE], [STRIPPED_LOGS, STRIPPED_SIDE_BASE]]) {
    const k = list.indexOf(id);
    if (k === -1) continue;
    if (normal.x) return sideBase + 2 * k;
    if (normal.z) return sideBase + 2 * k + 1;
    return id;
  }
  return id;
}

/**
 * A wall panel turned to lie flat against the face pointed at: facing f
 * has its back to the side FACING_STEP[f] points at, so the wall is behind
 * it. On a floor or a ceiling it keeps the way you placed it.
 */
export function panelOnFace(id, normal) {
  const b = BLOCKS_BY_ID.get(id);
  if (!b?.panel || !normal || normal.y) return id;
  const f = normal.z > 0 ? 0 : normal.x < 0 ? 1 : normal.z < 0 ? 2 : 3;
  return turned(id, f);
}

/** The station a block is, if you can work at it (the wood mill), or null. */
export function stationOf(id) {
  return BLOCKS_BY_ID.get(id)?.station ?? null;
}

/**
 * A block turned a quarter-turn clockwise seen from above, as a building is
 * when you turn it while moving it: stairs, doors and roofs face the next
 * way round, and a log lying along x lies along z (and back).
 */
export function quarterTurned(id) {
  const b = BLOCKS_BY_ID.get(id);
  if (!b) return id;
  if (b.axis === 0) return id + 1;
  if (b.axis === 2) return id - 1;
  if (b.push < 4) return MOVER + ((b.push + 1) & 3);
  if (b.facing != null) return turned(id, (b.facing + 1) & 3);
  return id;
}

/** Which axis a block's ends point along: 0 x, 1 y (upright, and anything not a lying log), 2 z. A Mover's run the way it pushes. */
export function endAxisOf(id) {
  const b = BLOCKS_BY_ID.get(id);
  if (b?.push != null) return PUSH_STEP[b.push].findIndex((v) => v !== 0);
  return b?.axis ?? 1;
}

/**
 * What a block counts as when a building's needs are tallied: a log lying
 * down as the log it is, a white or dark wood piece as the oak one it
 * matches, a newer wall as stone wall. Anything else is itself.
 */
export function countsAs(id) {
  const b = BLOCKS_BY_ID.get(id);
  if (!b) return id;
  if (b.countsAs != null) return b.countsAs;
  return b.axis != null ? b.stateOf : id;
}

/** { slab, top } for either half of a slab, or null. */
export function slabPart(id) {
  for (const slab of SLABS) {
    if (id === slab.id) return { slab, top: false };
    if (id === slab.top) return { slab, top: true };
  }
  return null;
}

/**
 * Which half a slab goes in, from the face pointed at: on top of a block it
 * lies at the bottom of the cell above; under one it hangs at the top of the
 * cell below; on a side, the half of the side you pointed at. `y` is how far
 * up that side, 0..1. Anything not a slab is as it was.
 */
export function slabOnFace(id, normal, y = 0) {
  const p = slabPart(id);
  if (!p || !normal) return id;
  const top = normal.y < 0 || (!normal.y && y >= 0.5);
  return top ? p.slab.top : p.slab.id;
}

/**
 * The full block a slab makes put on the open half of one of its own kind,
 * or null. Pointed at a bottom slab's top (or the upper half of its side),
 * or a top slab's underside (or the lower half of its side).
 */
export function slabMerge(held, hitBlock, normal, y = 0) {
  const h = slabPart(held), p = slabPart(hitBlock);
  if (!h || !p || h.slab !== p.slab || !normal) return null;
  const open = p.top ? normal.y < 0 || (!normal.y && y < 0.5) : normal.y > 0 || (!normal.y && y >= 0.5);
  return open ? p.slab.full : null;
}

/** Ground a tree will take root in. */
export const SOIL_IDS = BLOCKS.filter((b) => b.soil).map((b) => b.id);
export const SOIL_NAMES = BLOCKS.filter((b) => b.soil).map((b) => b.name.toLowerCase());
export function isSoil(id) {
  return !!BLOCKS_BY_ID.get(id)?.soil;
}
export const AIR = 0;
export const GROUND = 19;
export const WATER = 11;

/** Blocks a player can hold and place — everything except world furniture. */
// A state of another block (an open gate) isn't placed on its own: you place
// the gate, then open it.
// A crop is planted from its seeds, not picked from the blocks.
export const PLACEABLE_BLOCKS = BLOCKS.filter((b) => !b.system && b.stateOf == null && !b.crop);

/** Any water at all: a still source, or flowing. */
export function isWater(id) {
  return id === 11 || (id > FLOW_BASE && id <= FLOW_BASE + 7);
}

/** Flowing water only — not the still source it runs from. */
export function isFlowing(id) {
  return id > FLOW_BASE && id <= FLOW_BASE + 7;
}

/** How strong a cell of water is: 8 for a source, 1..7 flowing, 0 if it isn't water. */
export function waterLevel(id) {
  if (id === 11) return 8;
  return isFlowing(id) ? id - FLOW_BASE : 0;
}

/** The block for flowing water of a level, 1..7. */
export function flowingWater(level) {
  return FLOW_BASE + level;
}

/** Any lava: a source, or flowing. */
export function isLava(id) {
  return id === LAVA || (id > LAVA_FLOW_BASE && id <= LAVA_FLOW_BASE + 3);
}

/** Flowing lava only. */
export function isLavaFlow(id) {
  return id > LAVA_FLOW_BASE && id <= LAVA_FLOW_BASE + 3;
}

/** How strong a cell of lava is: 4 for a source, 1..3 flowing, 0 if it isn't lava. */
export function lavaLevel(id) {
  if (id === LAVA) return 4;
  return isLavaFlow(id) ? id - LAVA_FLOW_BASE : 0;
}

/** The block for flowing lava of a level, 1..3. */
export function flowingLava(level) {
  return LAVA_FLOW_BASE + level;
}

/** Anything you wade or swim through rather than stand on: water or lava. */
export function isFluid(id) {
  return isWater(id) || isLava(id);
}

/** Quarter-turns a block is placed at: 0..3, 0 for anything that doesn't turn. */
export function facingOf(id) {
  return BLOCKS_BY_ID.get(id)?.facing ?? 0;
}

/** Whether a block is put down facing the way you look. */
export function turns(id) {
  return BLOCKS_BY_ID.get(id)?.facing != null;
}

/** A turning block at another facing: the same block (or door part), turned. */
export function turned(id, facing) {
  const b = BLOCKS_BY_ID.get(id);
  if (!b || b.facing == null) return id;
  facing &= 3;
  const roof = roofPart(id);
  if (roof) return roofBlock({ ...roof, facing });
  const door = doorPart(id);
  if (door) return doorBlock({ ...door, facing });
  if (isChest(id)) return (id >= STRONGBOX ? STRONGBOX : CHEST) + facing;
  if (isCatapult(id)) return CATAPULT + facing;
  if (b.turnIds) return b.turnIds[facing];
  if (b.quad != null) return b.quad + facing;
  const baseId = b.stateOf ?? id;
  const k = TURNS.indexOf(baseId);
  return facing === 0 ? baseId : TURN_BASE + 3 * k + facing;
}

/**
 * A block as it looks in a mirror. Requested directly: the symmetry tool
 * copied stairs, doors and roofs without turning them, so the mirrored half
 * of a building had its stairs climbing and its roofs sloping the wrong way.
 * Facing counts quarter-turns from -z (0, +x 1, +z 2, -x 3): a mirror
 * across x swaps +x and -x, one across z swaps -z and +z. Anything that
 * doesn't face a way is its own reflection.
 */
export function mirrored(id, { flipX = false, flipZ = false } = {}) {
  if (isMover(id)) {
    const push = id - MOVER;
    return push < 4 && (push & 1 ? flipX : flipZ) ? MOVER + (push ^ 2) : id;
  }
  if (!turns(id) || (!flipX && !flipZ)) return id;
  let f = facingOf(id);
  if (flipX && (f & 1)) f ^= 2;
  if (flipZ && !(f & 1)) f ^= 2;
  return turned(id, f);
}

/** { mat, kind, facing } for any roof tile, or null. `kind` is steep, lo, hi, ridge_x, ridge_z or peak. */
export function roofPart(id) {
  const r = BLOCKS_BY_ID.get(id)?.roof;
  return r ? { mat: r.mat, kind: r.kind, facing: BLOCKS_BY_ID.get(id).facing ?? 0 } : null;
}

/** The block for a roof piece. */
export function roofBlock({ mat = 0, kind = 'steep', facing = 0 }) {
  const base = ROOF_MATERIALS[mat].base;
  if (kind === 'ridge_x') return base + 12;
  if (kind === 'ridge_z') return base + 13;
  if (kind === 'peak') return base + 14;
  return base + { steep: 0, lo: 4, hi: 8 }[kind] + (facing & 3);
}

/** { open, top, facing, base } for any half of a door of any wood, or null. `base` is which wood's. */
export function doorPart(id) {
  for (const base of DOOR_BASES) {
    if (id < base || id > base + 15) continue;
    const i = id - base;
    return { open: i >= 8, top: (i & 4) !== 0, facing: i & 3, base };
  }
  return null;
}

/** The block for a door part — oak unless `base` says which wood. */
export function doorBlock({ open = false, top = false, facing = 0, base = DOOR_BASE }) {
  return base + (open ? 8 : 0) + (top ? 4 : 0) + (facing & 3);
}

export function isTransparent(id) {
  const b = BLOCKS_BY_ID.get(id);
  return !!(b && b.transparent);
}

export function isSystemBlock(id) {
  return !!BLOCKS_BY_ID.get(id)?.system;
}

/** 'cube' unless the block registered a real shape (slab, stair, table, chair, rug, door...). */
export function shapeOf(id) {
  return BLOCKS_BY_ID.get(id)?.shape ?? 'cube';
}

/** { color, intensity, distance } for a block that casts real light, or null. */
export function lightOf(id) {
  return BLOCKS_BY_ID.get(id)?.light ?? null;
}

export function blockName(id) {
  const b = BLOCKS_BY_ID.get(id);
  return b ? b.name : 'Air';
}

/** What a tool actually cuts, digs or mines here — or null for a worked material no tool specialises in. */
export function materialOf(id) {
  return BLOCKS_BY_ID.get(id)?.material ?? null;
}

/** The resource a block is bought and refunded in, or null for system blocks. */
export function costResourceOf(id) {
  const cost = BLOCKS_BY_ID.get(id)?.cost;
  return cost ? Object.keys(cost)[0] : null;
}

// IMP-10 step 4: "chisel can break blocks and turn them into decorative
// blocks". Held, Break with the Carpentry Chisel turns the block you point at
// into the next one here. Nothing is spent or gathered.
export const CHISELLED = new Map([
  [3, 329],     // Stone -> Stone Brick
  [8, 329],     // Cobblestone -> Stone Brick
  [329, 165],   // Stone Brick -> Stone Pillar
  [333, 334],   // Sandstone -> Sandstone Brick
  [156, 157],   // Dark Stone -> Dark Brick
  [157, 167],   // Dark Brick -> Dark Pillar
  [17, 166],    // Marble -> Marble Pillar
]);
