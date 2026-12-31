/**
 * Building definitions for Duilt.
 *
 * A structure is a region of the world the game has agreed to call something.
 * Each entry says what has to be inside that region for the claim to stand, and
 * what the building gives back once it does.
 *
 * The rules are deliberately small. A farm is four dirt and four seeds, not a
 * fenced enterprise — cheap buildings mean you make many of them, and the
 * interest lives in chaining them rather than in one monumental barn.
 *
 * `requires` entries are checked in order and the first failure is what the
 * player is told, so put the most obvious one first. Every entry must be able
 * to explain itself: "needs 2 more dirt" teaches, "invalid" infuriates.
 */

import { CORK_TRUNK, CORK_BARK, PINE_LOG, CORK_LEAVES, OLIVE_LEAVES, PINE_NEEDLES } from './wildLand.js';
import { knownText, t } from '../lang.js';
import { stationOf, BED, BED_HEAD } from './blocks.js'; // PLAY-11

const GRASS = 1, DIRT = 2, STONE = 3, WOOD = 4, LEAVES = 5, SAND = 6, PLANKS = 7,
      COBBLE = 8, BRICK = 9, GLASS = 10, WATER = 11, GOLD = 13, MARBLE = 17,
      SAPLING = 20, FARMLAND = 21, FENCE = 47, GATE = 48, GATE_OPEN = 49;

// The Temple's materials (Phase 7c) — see blocks.js for the ids.
/** How deep a mine's floor has to be: y 12, some ninety blocks under the land. */
export const MINE_FLOOR = 12;
const PILLARS = [165, 166, 167];
const STONEWORK = [STONE, COBBLE, BRICK, MARBLE, 156, 157, 158, 159, ...PILLARS];
const ALTARS = [32, GOLD, 180, 181];
const LIGHTS = [26, 85, 190, 533];
// The tavern's furnishings (MINI-16): oak and marble tables (the white and dark
// ones count as oak), chests for barrels, a hearth, chimney or campfire.
const TABLES = [31, 32];
const BARRELS = [148, 149, 150, 151];
const FIREPLACES = [228, 330, 331];
const WINDOWS = [GLASS, 15, 16, 176, 177, 178, 179];
const GILDING = [159, GOLD];
/** A forest's trees, in any of the three woods (IMP-33). */
const FOREST_LOGS = [WOOD, 41, 43, CORK_TRUNK, CORK_BARK, PINE_LOG], FOREST_LEAVES = [LEAVES, 42, 44, CORK_LEAVES, OLIVE_LEAVES, PINE_NEEDLES];
/** The woods a forest can grow, from what age, and what each yields in place of oak. */
export const FOREST_WOODS = {
  oak: { name: 'Oak', age: 1, swap: {} },
  white: { name: 'White wood', age: 3, swap: { wood: 'white_wood', leaves: 'white_leaves' } },
  dark: { name: 'Dark wood', age: 3, swap: { wood: 'dark_wood', leaves: 'dark_leaves' } },
};
/** What a forest set to `wood` yields in place of `produces`. */
export function forestYield(produces, wood) {
  const swap = FOREST_WOODS[wood]?.swap ?? {};
  return Object.fromEntries(Object.entries(produces).map(([id, n]) => [swap[id] ?? id, n]));
}
const BANNERS = [182, 183, 184, 185, 186, 187, 188, 189, 879, 880, 881, 882];
// The Sanctuaries' (Phase 7d).
const WHITE_STONE = [MARBLE, 158, 159, 166];
const BLACK_STONE = [14, 156, 157, 167];

// The defence buildings' (Sky path).
const WALLING = [STONE, COBBLE, BRICK, 156, 157, 161, 162, 163, 164, 165, 167];
const DOORS = Array.from({ length: 16 }, (_, i) => 69 + i);
const DESKS = [31, 32]; // oak and marble tables
const STAIRS = [29, 30, 57, 58, 59, 60, 61, 62]; // stone and plank stairs, every facing
const RAILS = [FENCE, 257, 289, 161, 162, 163, 164]; // fences and low walls, in every colour
const SPYGLASSES = [735, 736, 737, 738];
const TENTS = [817, 818]; // AGE-6
const RACKS = [212, 213, 214, 215];
const TRAINING = [216, 217, 218, 219, 220, 221, 222, 223];
const CALCADAS = [209, 210, 211];
/**
 * A storage controller's parts (asked for directly). The recipe that makes
 * one and the Town Hall that comes with one both read this, so the hall
 * always costs exactly what the block would.
 */
export const CONTROLLER_PARTS = { planks: 8, glass: 2, brick: 4 };
const tall = (ctx) => ctx.region.maxY - ctx.region.minY + 1;
const longSide = (ctx) => Math.max(ctx.region.maxX - ctx.region.minX, ctx.region.maxZ - ctx.region.minZ) + 1;
const shortSide = (ctx) => Math.min(ctx.region.maxX - ctx.region.minX, ctx.region.maxZ - ctx.region.minZ) + 1;
/**
 * Battlements: along the top of the thing, stones with gaps between them.
 * Read along each edge of the region, in the top few layers that have
 * anything at the edge: a merlon is a stone there, a crenel a gap with a
 * stone either side of it along the edge and one under it. A plain
 * parapet with a walk behind it has neither, so it isn't battlements.
 */
export function battlementsOf(ctx) {
  const { region: r, world } = ctx;
  const solid = (x, y, z) => world.getBlock(x, y, z) !== 0;
  const rows = [];
  for (const z of [r.minZ, r.maxZ]) rows.push(Array.from({ length: r.maxX - r.minX + 1 }, (_, i) => [r.minX + i, z]));
  for (const x of [r.minX, r.maxX]) rows.push(Array.from({ length: r.maxZ - r.minZ + 1 }, (_, i) => [x, r.minZ + i]));
  let looked = 0;
  for (let y = r.maxY; y >= r.minY && looked < 3; y--) {
    let merlons = 0, crenels = 0;
    for (const row of rows) {
      row.forEach(([x, z], i) => {
        if (solid(x, y, z)) { merlons++; return; }
        const a = row[i - 1], b = row[i + 1];
        if (a && b && solid(a[0], y, a[1]) && solid(b[0], y, b[1]) && solid(x, y - 1, z)) crenels++;
      });
    }
    if (!merlons) continue;
    looked++;
    if (merlons >= 3 && crenels >= 2) return { merlons, crenels, ok: true };
  }
  return { merlons: 0, crenels: 0, ok: false };
}

/** "1 more window", "3 more windows". */
const plural = (n, word) => (knownText(`{0} more ${word}`) ? t(`{0} more ${word}`, n) : `${n} more ${word}${n === 1 ? '' : 's'}`);

/**
 * A level's need for so many of something in the building, with what it
 * is as an item — so a panel can draw it as a pill with its icon and how
 * many are still wanted (asked for directly: "let's use the same pattern
 * for needed items with icons and the pill too").
 *
 *   blocks  the block ids that count
 *   n       how many it wants
 *   item    the item the pill shows
 *   fit     the items Evolve may take from your bag and put in the building
 *           itself (lights, chests: asked for directly — "can't seem to
 *           evolve any building even with the items in inventory"). A
 *           claimed building is locked, so nothing put down by hand could
 *           ever reach it without unlocking it first. Anything that's part
 *           of the walls has no `fit`, and is built in with Change it.
 */
function want(blocks, n, item, word, { fit = null, say = null, floor = false } = {}) {
  return work((ctx) => count(ctx, blocks), n, { item, key: item, fit, floor, say: say ?? ((k) => plural(k, word)), blocks });
}

/**
 * Any need a level has that you meet by building — so many of something,
 * so much room, so much rock dug out — with what Evolve takes from your bag
 * instead (asked for directly: "There should be both options, if I edit
 * the building and increase the blocks needed it should evolve, or else I
 * can just click evolve and it will use them from my inventory").
 *
 *   measure  how much of it the building has now
 *   n        how much the level wants
 *   item     what Evolve takes from your bag instead: `per` of what's
 *            missing for each one (a block for a block, by default)
 *   key      what it's counted under once paid for (`ctx.credit`, from
 *            the structure's own `credit` — see StructureRegistry.evolve):
 *            the level is yours from then on, blocks or no blocks
 */
function work(measure, n, { item, per = 1, key = item, fit = null, floor = false, say, blocks = null }) {
  const short = (ctx) => Math.max(0, n - measure(ctx) - (ctx.credit?.[key] ?? 0));
  return {
    test: (ctx) => short(ctx) === 0,
    say: (ctx) => say(short(ctx)),
    short, item, key, per, blocks, ...(fit ? { fit } : {}), ...(floor ? { floor } : {}),
  };
}
/** The quarry's stone machines: a mason's bench, and a stone mill in any of its four facings. */
const QUARRY_BENCH = [538], QUARRY_MILL = [380, 381, 382, 383];
const LIGHT_ITEMS = ['lantern', 'firefly_lantern', 'chandelier', 'torch'];


/** Counts matching blocks in the region. */
const count = (ctx, ids) => ctx.countOf(ids);

/** One quarry cycle: plain rock, every coloured stone, and coal for torches. */
const QUARRY_YIELD = { stone: 4, stone_white: 1, stone_grey: 1, stone_orange: 1, stone_turquoise: 1, coal: 2 };

// PLAY-11: the Factory's machines — the station blocks a line can run.
// Order is the order the panel lists them in.
export const FACTORY_STATIONS = ['workbench', 'planing_bench', 'wood_mill', 'joinery_bench', 'stone_mill', 'masons_bench',
  'bleach_bucket', 'forge', 'spinning_wheel', 'tanning_vat', 'kiln_oven', 'crucible', 'compost'];
/** The machine kinds standing in a region (from an inspect() ctx's tally), in FACTORY_STATIONS order. */
export function factoryMachines(ctx) {
  const found = new Set();
  for (const [id, n] of ctx.tally ?? []) { const st = n > 0 ? stationOf(id) : null; if (st) found.add(st); }
  return FACTORY_STATIONS.filter((st) => found.has(st));
}
// PLAY-11 end

export const STRUCTURES = [
  {
    id: 'work_hall', name: 'Work Hall', icon: '🧰', age: 1, optional: true,
    blurb: 'Villagers work only once this stands: on the farm, in the mine, building and hauling.',
    minSize: 4, maxSize: 16, cost: {}, produces: {}, everySeconds: 0,
    requires: [
      { id: 'timber', test: ctx => count(ctx, [WOOD, PLANKS]) >= 20, say: () => 'Needs at least 20 logs or planks in the hall' },
      { id: 'desk', test: ctx => count(ctx, DESKS) >= 1, say: () => 'Needs a table where villagers can collect their jobs' },
      { id: 'room', test: ctx => ctx.shelteredVolume() >= 8, say: () => 'Needs a roofed room for the work desk and supplies' },
    ],
  },
  {
    id: 'forest',
    name: 'Forest',
    icon: '🌲',
    age: 1,
    blurb: 'Standing trees that keep giving, instead of a stump you cut once.',
    minSize: 4,
    maxSize: 16,
    // Cost is paid from the bag when you claim, on top of what's already placed.
    cost: {},
    requires: [
      {
        id: 'trunks',
        test: (ctx) => count(ctx, FOREST_LOGS) >= 12,
        say: (ctx) => `Needs ${12 - count(ctx, FOREST_LOGS)} more logs — grow or plant more trees`,
      },
      {
        id: 'canopy',
        test: (ctx) => count(ctx, FOREST_LEAVES) >= 20,
        say: (ctx) => `Needs ${20 - count(ctx, FOREST_LEAVES)} more leaves — the trees are too bare`,
      },
      {
        id: 'soil',
        test: (ctx) => count(ctx, [DIRT, GRASS, SAPLING]) >= 8,
        say: () => 'Needs more open soil between the trees',
      },
    ],
    // Requested directly: no building should hand over more than 10-15 of
    // anything in a day. An 8-hour cycle keeps wood — the one item here
    // worth staying near the ceiling, since building genuinely eats it —
    // at 12 a day; the foraged extras riding the same cycle fall out at a
    // real trickle instead, which is what a standing forest should feel
    // like next to a claimed farm.
    // Raised to 20 wood a day (backlog batch 2): every 6 hours, 5 wood. The
    // foraged extras ride the same cycle, 4 a day each. No seeds: those come
    // from farms and grass now, a crop at a time.
    // Owner, 15 November: "raise the production of wood a bit" (was 5).
    produces: { wood: 6, leaves: 1, apple: 1 },
    everySeconds: 21600,
    skill: 'foraging',
    // IMP-33 (owner, 8 November): "I should be able to build white leaves and
    // dark wood farms ... the card should have a way to select which one.
    // This should only be available after age 3." Any trees count; the card's
    // choice (structure.wood) picks what it yields. See forestYield.
    woods: true,
  },

  {
    id: 'farm',
    name: 'Farm',
    icon: '🌾',
    age: 1,
    blurb: 'Turned soil beside fresh water. Put a seed in for each crop you want, up to four at first, and it grows them.',
    minSize: 2,
    maxSize: 16,
    requires: [
      {
        id: 'tilled',
        test: (ctx) => count(ctx, [FARMLAND]) >= 4,
        say: (ctx) => `Needs ${4 - count(ctx, [FARMLAND])} more tilled soil — place farmland`,
      },
      {
        id: 'water',
        // The river is guaranteed in the starting plot precisely so this rule
        // is always satisfiable without a bucket run.
        test: (ctx) => ctx.hasWithin([WATER], 6),
        say: () => 'Needs fresh water within 6 blocks — build nearer the river',
      },
    ],
    // Backlog batch 2: a farm needs no seeds to build, and what it grows is
    // the seeds put into it from its own pop-up, one a crop, up to four —
    // see duilt/Crops.js's farmProduce. `produces` below is only what it's
    // known for.
    fromCrops: true,
    // Requested directly: no building should hand over more than 10-15 of
    // anything in a day. A 2-hour cycle at one of each kept a farm at a
    // dozen a day — still "wayyyy too much, seeds and all", reported
    // directly, with four crops in: four dozen of each. Halved, to a 4-hour
    // cycle: six of each crop a day, and six of its seed.
    produces: { vegetables: 1, seeds_carrot: 1 },
    everySeconds: 14400,
    skill: 'building',
  },

  {
    id: 'house',
    name: 'House',
    icon: '🏠',
    age: 1,
    blurb: 'Somewhere to sleep. Later, somewhere for a settler to sleep.',
    minSize: 4,
    maxSize: 16,
    cost: {},
    requires: [
      {
        id: 'walls',
        test: (ctx) => count(ctx, [WOOD]) >= 20,
        say: (ctx) => `Needs ${20 - count(ctx, [WOOD])} more wood in the walls`,
      },
      {
        // A doorway is expected, so this asks for a sheltered room rather than a
        // sealed box: walls on all sides and a roof over, with a way in.
        id: 'shelter',
        test: (ctx) => ctx.shelteredVolume() >= 8,
        say: (ctx) => ctx.shelteredVolume() === 0
          ? 'Needs a room inside — walls all round and a roof over the top'
          : 'The room is too small — make it at least 3 across inside',
      },
    ],
    produces: {},
    // One roof, one household. The first house you build is your own, so it is
    // the second that brings somebody — see duilt/Settlers.js.
    grantsCapacity: 1,
    everySeconds: 0,
    skill: 'building',
  },

  // ---- Age 2: stone -------------------------------------------------------

  {
    id: 'quarry',
    name: 'Quarry',
    icon: '⛏️',
    age: 3,
    blurb: 'A hole you dig into rock, open to the sky.',
    minSize: 4,
    maxSize: 16,
    cost: {},
    // Dug, not built: never locked against digging, and it takes in the rock
    // you open up as you go (StructureRegistry.growDug) — reported directly:
    // digging another layer "already tried it and it does not work".
    growsWhenDug: true,
    requires: [
      {
        id: 'rock',
        test: (ctx) => count(ctx, [STONE, COBBLE]) >= 24,
        say: (ctx) => `Dig down until ${24 - count(ctx, [STONE, COBBLE])} more stone blocks show inside it`,
      },
      {
        // A quarry is a hole in something. Without this, a flat patch of
        // untouched stone counts, and the building does no work to earn it.
        id: 'cut',
        test: (ctx) => ctx.countOf(0) >= 8,
        say: (ctx) => `Dig out ${8 - ctx.countOf(0)} more blocks from inside it`,
      },
      {
        id: 'sky',
        test: (ctx) => ctx.openSkyColumns() >= 4,
        say: () => 'Open it to the sky — it can’t be underground',
      },
    ],
    // Stone has fewer sinks than wood or food, so it stays under the 10-15 a
    // day ceiling asked for across every building: 13.3 a day at the first
    // rung, climbing to 15 at the last. Owner, 22 November: "Quarry generates
    // few stone, and should generate all variants of color." A cycle now
    // hands over four stone, and one of each coloured stone (white, dark grey,
    // orange and turquoise), so every variety the game has turns up without a trip
    // through the wash tub or forge. The tub and forge stay the way to make
    // more of white and grey (CRAFT-2); this is the small steady supply.
    // And coal (owner, 15 November: "coal that quarry gives"), for torches.
    produces: QUARRY_YIELD,
    everySeconds: 25920,
    skill: 'building',
    /**
     * How a quarry grows — the first building to use the same ladder a
     * storehouse already climbs. `tiers` gives any building levels; a tier
     * with `slots` makes it a storehouse, a tier with `produces` and/or
     * `everySeconds` makes it a faster, richer producer instead. Nothing
     * else about the mechanism changes — see isStore/producesAt/intervalAt
     * in this file and StructureRegistry.retier/collect.
     *
     * Climbed by building, exactly like a storehouse: cut the face back
     * further and the level follows, with nothing to press and nothing to
     * strip back down to once it has.
     */
    // Requested directly: no building should hand over more than 10-15 of
    // anything in a day. Each rung still climbs — both in what a cycle
    // pays and in how often one runs — but stone tops out at fifteen a
    // day even at the last rung, not the 480 the old flat 8-per-120s rate
    // worked out to.
    // Machines come with the rungs: a mason's bench at the third (a stone
    // cutter's table), a stone mill at the fourth, and a second of each at
    // the last. Evolve sets them down from the bag, as it does a light.
    tiers: [
      { id: 'seam', name: 'A Scrape', blurb: 'A scrape at the rock, and a tool hut beside it.', needs: [] },
      {
        id: 'face', name: 'A Working Face', blurb: 'Wide enough to work properly.',
        produces: QUARRY_YIELD, everySeconds: 25200,
        needs: [
          work((ctx) => count(ctx, [STONE, COBBLE]), 40, { item: 'planks', per: 2, key: 'rock', say: (k) => `Uncover ${k} more stone blocks in it` }),
          work((ctx) => ctx.countOf(0), 16, { item: 'planks', per: 2, key: 'dug', say: (k) => `Dig out ${k} more blocks from it` }),
        ],
      },
      {
        id: 'deepcut', name: 'A Deep Dig', blurb: 'Dug back far enough to keep two haulers busy, with a mason\'s bench to cut the stone.',
        produces: QUARRY_YIELD, everySeconds: 24480,
        needs: [
          work((ctx) => count(ctx, [STONE, COBBLE]), 60, { item: 'planks', per: 2, key: 'rock', say: (k) => `Uncover ${k} more stone blocks in it` }),
          work((ctx) => ctx.countOf(0), 28, { item: 'planks', per: 2, key: 'dug', say: (k) => `Dig out ${k} more blocks from it` }),
          want(QUARRY_BENCH, 1, 'masons_bench', "mason's bench", { fit: ['masons_bench'], floor: true }),
        ],
      },
      {
        id: 'quarryface', name: 'A Quarry Face', blurb: 'A proper face of rock, with a stone mill grinding beside it.',
        produces: QUARRY_YIELD, everySeconds: 23760,
        needs: [
          work((ctx) => count(ctx, [STONE, COBBLE]), 90, { item: 'planks', per: 2, key: 'rock', say: (k) => `Uncover ${k} more stone blocks in it` }),
          work((ctx) => ctx.countOf(0), 44, { item: 'planks', per: 2, key: 'dug', say: (k) => `Dig out ${k} more blocks from it` }),
          want(QUARRY_BENCH, 1, 'masons_bench', "mason's bench", { fit: ['masons_bench'], floor: true }),
          want(QUARRY_MILL, 1, 'stone_mill', 'stone mill', { fit: ['stone_mill'], floor: true }),
        ],
      },
      {
        id: 'openpit', name: 'An Open Pit', blurb: 'As much rock as a claim this size can show, worked by two benches and two mills.',
        produces: QUARRY_YIELD, everySeconds: 23040,
        needs: [
          work((ctx) => count(ctx, [STONE, COBBLE]), 130, { item: 'planks', per: 2, key: 'rock', say: (k) => `Uncover ${k} more stone blocks in it` }),
          work((ctx) => ctx.countOf(0), 64, { item: 'planks', per: 2, key: 'dug', say: (k) => `Dig out ${k} more blocks from it` }),
          want(QUARRY_BENCH, 2, 'masons_bench', "mason's bench", { fit: ['masons_bench'], floor: true }),
          want(QUARRY_MILL, 2, 'stone_mill', 'stone mill', { fit: ['stone_mill'], floor: true }),
        ],
      },
    ],
  },

  {
    id: 'pen',
    name: 'Pen',
    icon: '🐑',
    age: 3,
    blurb: 'A fence with a gate, and animals inside it. Lead them in with food in your hand, then shut the gate.',
    minSize: 3,
    maxSize: 16,
    cost: {},
    requires: [
      {
        id: 'fenced',
        test: (ctx) => count(ctx, [FENCE, GATE, GATE_OPEN]) >= 8,
        say: (ctx) => `Needs ${8 - count(ctx, [FENCE, GATE, GATE_OPEN])} more fence round it — it has to hold them`,
      },
      {
        id: 'gate',
        test: (ctx) => count(ctx, [GATE, GATE_OPEN]) >= 1,
        say: () => 'Needs a gate — a way in that you can shut behind them',
      },
    ],
    // What it gives is decided by what lives in it, not by a list here: see
    // duilt/Ranch.js — eggs from hens, wool from sheep, milk from cows, meat
    // from pigs, one per animal a cycle up to two of each. Six cycles a day
    // keeps any one of them at the 10-15/day ceiling every building keeps to.
    produces: {},
    fromAnimals: true,
    everySeconds: 14400,
    skill: 'foraging',
  },

  {
    id: 'storehouse',
    name: 'Storehouse',
    icon: '📦',
    age: 3,
    blurb: 'Shelves that are not your back. Build it bigger and it holds more.',
    minSize: 3,
    maxSize: 16,
    cost: {},
    requires: [
      {
        id: 'shell',
        test: (ctx) => count(ctx, [PLANKS, WOOD]) >= 20,
        say: (ctx) => `Needs ${20 - count(ctx, [PLANKS, WOOD])} more planks or wood — it has to keep the rain off`,
      },
      {
        id: 'room',
        test: (ctx) => ctx.shelteredVolume() >= 6,
        say: (ctx) => ctx.shelteredVolume() === 0
          ? 'Needs a room inside — walls all round and a roof over the top'
          : 'The room is too small to put anything in',
      },
    ],
    produces: {},
    everySeconds: 0,
    /**
     * How a storehouse grows.
     *
     * `tiers` is what makes a building hold things at all: the registry gives
     * anything with tiers a container, production delivers into it, and the
     * panel opens it. Give another building a `tiers` and it becomes a
     * storehouse too, without a line of code anywhere else.
     *
     * The rungs are climbed by building, not by pressing an upgrade button.
     * That is the whole point in a game where you place blocks: you want more
     * room, so you go and make the shed bigger, and the game notices. It is
     * re-read whenever the blocks change, which also means it cannot be
     * cheated by building a warehouse and then stripping it back to a shed —
     * the shelves come off again as soon as they are empty enough to.
     *
     * Tier 0 is the building as claimed and asks for nothing beyond the
     * `requires` above. Each rung after it adds its own tests, and they are a
     * ladder: failing one stops the climb rather than skipping it.
     */
    tiers: [
      {
        id: 'shelves',
        name: 'Shelves',
        // Requested directly: room for around 200 in the storehouse. Kept
        // as a ladder rather than the same number at every rung — the
        // point of building it bigger is still that it holds more — just
        // all three rungs now sit in that neighbourhood instead of a shed
        // that outgrew everything a building could actually pay out.
        slots: 200,
        blurb: 'A shed with a few shelves in it.',
        needs: [],
      },
      {
        id: 'loft',
        name: 'Loft',
        slots: 240,
        blurb: 'Room overhead as well as around, so more goes in.',
        needs: [
          want([PLANKS, WOOD], 60, 'planks', 'planks', { say: (n) => `${n} more planks or wood` }),
          work((ctx) => ctx.shelteredVolume(), 18, { item: 'planks', key: 'space', say: (k) => `Make the room inside bigger — ${k} more blocks of space under the roof` }),
        ],
      },
      {
        id: 'warehouse',
        name: 'Warehouse',
        slots: 280,
        blurb: 'A hard floor and a proper span. Everything you own fits in here.',
        needs: [
          want([PLANKS, WOOD, BRICK], 140, 'planks', 'planks', { say: (n) => `${n} more planks, wood or brick` }),
          want([STONE, COBBLE, BRICK], 25, 'stone', 'stone', { say: (n) => `${n} more cobblestone, stone or brick, for a floor that will take the weight` }),
          work((ctx) => ctx.shelteredVolume(), 40, { item: 'planks', key: 'space', say: (k) => `Make the room inside much bigger — ${k} more blocks of space under the roof` }),
        ],
      },
    ],
    skill: 'building',
  },

  // ---- Age 3: fire --------------------------------------------------------

  {
    id: 'workshop',
    name: 'Workshop',
    icon: '🛠️',
    age: 4,
    blurb: 'A room with a bench in it. Stand here and you can make what your hands cannot.',
    minSize: 4,
    maxSize: 16,
    cost: {},
    requires: [
      {
        id: 'frame',
        test: (ctx) => count(ctx, [PLANKS, WOOD]) >= 28,
        say: (ctx) => `Needs ${28 - count(ctx, [PLANKS, WOOD])} more planks or wood in it`,
      },
      {
        id: 'floor',
        test: (ctx) => count(ctx, [STONE, COBBLE]) >= 9,
        say: (ctx) => `Needs ${9 - count(ctx, [STONE, COBBLE])} more stone for a floor that will take a spark`,
      },
      {
        id: 'shelter',
        test: (ctx) => ctx.shelteredVolume() >= 12,
        say: () => 'Needs a proper room — walls all round and a roof over it',
      },
    ],
    produces: {},
    everySeconds: 0,
    // The one building that is not a producer: it unlocks the recipes that
    // need somewhere to work, which you get by standing near it.
    station: 'workshop',
    skill: 'building',
  },

  // Backlog batch 2: "the university and your stats — bring the skills back,
  // university research raises them, and research also unlocks the
  // engineering centre". Both are stations: standing at one is what lets you
  // study there (config/recipes.js, `study`).
  {
    id: 'university',
    name: 'University',
    icon: '🎓',
    // Age 3, with the workshop: the tables it asks for are made there
    // (asked for directly: "University move to age 3").
    age: 4,
    blurb: 'Desks under a roof. Study here to get better at what you do — and to learn engineering.',
    minSize: 4,
    maxSize: 16,
    cost: {},
    requires: [
      {
        id: 'frame',
        test: (ctx) => count(ctx, [PLANKS, WOOD]) >= 24,
        say: (ctx) => `Needs ${24 - count(ctx, [PLANKS, WOOD])} more planks or wood in it`,
      },
      {
        id: 'desks',
        test: (ctx) => count(ctx, DESKS) >= 2,
        say: (ctx) => `Needs ${2 - count(ctx, DESKS)} more table${2 - count(ctx, DESKS) === 1 ? '' : 's'} to study at`,
      },
      {
        id: 'shelter',
        test: (ctx) => ctx.shelteredVolume() >= 12,
        say: () => 'Needs a proper room — walls all round and a roof over it',
      },
    ],
    produces: {},
    everySeconds: 0,
    station: 'university',
    skill: 'politics',
  },
  {
    id: 'engineering',
    name: 'Engineering Centre',
    icon: '⚙️',
    // With the university it is studied for.
    age: 4,
    blurb: 'A long hall with a wide door. Where carts, flying machines and trains will be worked out.',
    minSize: 5,
    maxSize: 20,
    cost: {},
    // Not until engineering has been studied at a university (DuiltGame.researchRefuses).
    research: 'engineering',
    requires: [
      {
        id: 'frame',
        test: (ctx) => count(ctx, [PLANKS, WOOD]) >= 20,
        say: (ctx) => `Needs ${20 - count(ctx, [PLANKS, WOOD])} more planks or wood in it`,
      },
      {
        id: 'floor',
        test: (ctx) => count(ctx, [STONE, COBBLE]) >= 16,
        say: (ctx) => `Needs ${16 - count(ctx, [STONE, COBBLE])} more stone for a floor that takes the weight`,
      },
      {
        id: 'shelter',
        test: (ctx) => ctx.shelteredVolume() >= 16,
        say: () => 'Needs a hall — walls all round and a roof over it',
      },
    ],
    produces: {},
    everySeconds: 0,
    station: 'engineering',
    skill: 'building',
  },

  {
    id: 'kiln',
    name: 'Kiln',
    icon: '🔥',
    age: 4,
    blurb: 'Earth and sand go in. Brick and glass come out.',
    minSize: 3,
    maxSize: 8,
    cost: { cobblestone: 6 },
    requires: [
      {
        id: 'shell',
        test: (ctx) => count(ctx, [COBBLE, BRICK, STONE]) >= 18,
        // PLAY-6 (owner, 22 November): the hint read as if bricks were needed.
        say: (ctx) => `Needs ${18 - count(ctx, [COBBLE, BRICK, STONE])} more cobblestone or stone in the walls (brick works too)`,
      },
      {
        id: 'chamber',
        test: (ctx) => ctx.enclosedVolume() >= 2,
        say: () => 'Needs a sealed chamber inside to hold the heat',
      },
      {
        id: 'stock',
        test: (ctx) => ctx.hasWithin([SAND, DIRT], 6),
        say: () => 'Needs sand or earth within 6 blocks to feed it',
      },
    ],
    // Requested directly: no building should hand over more than 10-15 of
    // anything in a day. A 2-hour cycle keeps both at a dozen, not the
    // near-300 a 300-second cycle worked out to.
    // Reported directly: "Bricks production is way higher than stone." A
    // 4-hour cycle: six brick and six glass a day, under a first quarry's
    // twelve stone.
    produces: { brick: 1, glass: 1 },
    everySeconds: 14400,
    skill: 'building',
  },

  {
    id: 'lookout',
    name: 'Lookout',
    icon: '🔭',
    age: 4,
    optional: true,
    blurb: 'A tall tower with a spyglass on top. The first look at what is out past your border.',
    minSize: 4,
    maxSize: 10,
    cost: {},
    requires: [
      { id: 'height', test: (ctx) => tall(ctx) >= 14, say: (ctx) => `Needs to stand at least 14 blocks tall to see over the trees. Yours is ${tall(ctx)}` },
      { id: 'stairs', test: (ctx) => count(ctx, STAIRS) >= 6, say: (ctx) => `Needs a stair up it: ${plural(6 - count(ctx, STAIRS), 'stair')}` },
      { id: 'rail', test: (ctx) => count(ctx, RAILS) >= 8, say: (ctx) => `Needs ${8 - count(ctx, RAILS)} more fence round the top, so nobody falls` },
      { id: 'glass', test: (ctx) => count(ctx, SPYGLASSES) >= 1, say: () => 'Needs a Spyglass on top. Make one at the workbench from planks and glass' },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
  },

  // ---- Age 4: people ------------------------------------------------------

  {
    id: 'market',
    name: 'Market',
    icon: '🏛️',
    age: 5,
    blurb: 'Somewhere the things your buildings make change hands.',
    minSize: 6,
    maxSize: 20,
    cost: { planks: 10 },
    requires: [
      {
        id: 'floor',
        test: (ctx) => count(ctx, [PLANKS, BRICK, STONE, COBBLE, MARBLE]) >= 36,
        say: (ctx) => `Needs ${36 - count(ctx, [PLANKS, BRICK, STONE, COBBLE, MARBLE])} more laid floor`,
      },
      {
        id: 'cover',
        test: (ctx) => ctx.shelteredVolume() >= 10,
        say: () => 'Needs stalls with something over them — a roof on posts is enough',
      },
      {
        id: 'town',
        // A market with nothing around it is a shed. This is the first rule in
        // the game about where a building sits rather than what it is made of,
        // which is why it looks outside the region: with `hasWithin` a market
        // built of planks satisfied a plank rule by existing.
        test: (ctx) => ctx.hasNeighbour([PLANKS, BRICK, GLASS, WOOD], 12),
        say: () => 'Build it among your town, not out in a field',
      },
    ],
    // MINI-17, asked for directly: "market should not produce anything
    // since there are traders inside". No produces, no clock: it is not
    // makesGoods, so no villager is needed and none is asked for. Its
    // traders sell and buy (config/traders.js).
    skill: 'politics',
  },

  {
    // Asked for directly: "a block that can control all storages ... It can
    // be added to a town hall when you build it it comes out of the box.
    // Just by requiring the blocks that are needed to craft it not the
    // actual item as requirement." So the hall costs a storage controller's
    // parts (CONTROLLER_PARTS, the same object the recipe reads) and hands
    // one over, built, once it stands — see DuiltGame.payGifts. Its own
    // panel opens the stores too.
    id: 'townhall',
    name: 'Town Hall',
    icon: '🔔',
    age: 5,
    blurb: 'Where the town keeps its accounts. Comes with a storage controller that reaches every storehouse.',
    minSize: 7,
    maxSize: 20,
    cost: CONTROLLER_PARTS,
    gives: { storage_controller: 1 },
    stores: true,
    requires: [
      {
        id: 'floor',
        test: (ctx) => count(ctx, [STONE, COBBLE, BRICK, MARBLE, ...CALCADAS]) >= 30,
        say: (ctx) => `Needs ${30 - count(ctx, [STONE, COBBLE, BRICK, MARBLE, ...CALCADAS])} more stone, brick or calçada — a hall has a floor that takes boots`,
      },
      {
        id: 'hall',
        test: (ctx) => ctx.shelteredVolume() >= 30,
        say: (ctx) => ctx.shelteredVolume() === 0
          ? 'Needs a hall inside — walls all round and a roof over the top'
          : `Make the hall bigger — ${30 - ctx.shelteredVolume()} more blocks of space under the roof`,
      },
      {
        id: 'windows',
        test: (ctx) => count(ctx, WINDOWS) >= 4,
        say: (ctx) => `Needs ${plural(4 - count(ctx, WINDOWS), 'window')} — accounts are kept in daylight`,
      },
      {
        id: 'tower',
        test: (ctx) => tall(ctx) >= 8,
        say: (ctx) => `Needs to stand 8 blocks tall, for a bell tower — yours is ${tall(ctx)}`,
      },
      {
        id: 'town',
        test: (ctx) => ctx.hasNeighbour([PLANKS, BRICK, GLASS, WOOD], 12),
        say: () => 'Build it among your town, not out in a field',
      },
    ],
    // The town's dues (LAUNCH-33): 6 gold and 12 coins a day, under the
    // ceiling every building keeps to. Struck at a foundry that is 72 coins,
    // against 100 from a tavern, which needs its games played. At the last
    // levels it is 282 against 300. Before this a hall paid 12 coins.
    produces: { gold: 1, coin: 2 },
    everySeconds: 14400,
    skill: 'politics',
  },

  // Two buildings a town grows into rather than needs — nothing in Age 4's
  // goals asks for either of them, the way nothing ever asked for a second
  // kiln. They exist for what they give back once you want it.

  {
    id: 'townhouse',
    name: 'Townhouse',
    icon: '🏘️',
    age: 5,
    blurb: 'More roof than one family needs, so more than one family lives under it.',
    minSize: 6,
    maxSize: 16,
    cost: { planks: 16 },
    requires: [
      {
        id: 'walls',
        // Finished material rather than a house's raw wood — three households
        // expect better than the first roof you ever put up.
        test: (ctx) => count(ctx, [PLANKS, BRICK]) >= 44,
        say: (ctx) => `Needs ${44 - count(ctx, [PLANKS, BRICK])} more planks or brick in the walls`,
      },
      {
        id: 'floor',
        test: (ctx) => count(ctx, [STONE, COBBLE, BRICK]) >= 14,
        say: (ctx) => `Needs ${14 - count(ctx, [STONE, COBBLE, BRICK])} more stone, cobble or brick — more feet than one family's worth`,
      },
      {
        id: 'shelter',
        test: (ctx) => ctx.shelteredVolume() >= 20,
        say: (ctx) => ctx.shelteredVolume() === 0
          ? 'Needs rooms inside — walls all round and a roof over the top'
          : 'The rooms are too small — this has to hold three households, not one',
      },
    ],
    produces: {},
    // Three roofs folded into one building, so a townhouse is what you raise
    // once "build another house" stops being the interesting problem.
    grantsCapacity: 3,
    everySeconds: 0,
    skill: 'politics',
  },

  {
    id: 'tavern',
    name: 'Tavern',
    icon: '🍻',
    age: 5,
    blurb: 'Somewhere to eat, drink and hear the news. Small coin changes hands too.',
    minSize: 5,
    maxSize: 14,
    cost: { planks: 8, brick: 4 },
    requires: [
      {
        id: 'walls',
        test: (ctx) => count(ctx, [PLANKS, WOOD, BRICK]) >= 30,
        say: (ctx) => `Needs ${30 - count(ctx, [PLANKS, WOOD, BRICK])} more planks, wood or brick in it`,
      },
      {
        id: 'hearth',
        test: (ctx) => count(ctx, [BRICK, STONE, COBBLE]) >= 10,
        say: (ctx) => `Needs ${10 - count(ctx, [BRICK, STONE, COBBLE])} more stone, cobble or brick for a hearth`,
      },
      {
        id: 'shelter',
        test: (ctx) => ctx.shelteredVolume() >= 12,
        say: () => 'Needs a proper room — walls all round and a roof over it',
      },
      {
        id: 'town',
        test: (ctx) => ctx.hasNeighbour([PLANKS, BRICK, GLASS, WOOD], 12),
        say: () => 'Build it among your town, not out in a field',
      },
    ],
    // A trickle, not an income — a mine works a claim for it, this just
    // keeps a jar behind the counter. Requested directly: no building
    // should hand over more than 10-15 of anything in a day, gold
    // included — a 2h24m cycle keeps the jar at ten a day rather than the
    // 240 a 360-second cycle worked out to.
    produces: { gold: 1 },
    everySeconds: 8640,
    skill: 'politics',
    // MINI-16: a tavern climbs from a Taproom to a Great Hall, and each level
    // opens a game (config/tavern.js) and pays more gold a cycle: 1, 2 and 3.
    // Built, not bought: the rungs have no bill, like the temple's first.
    tiers: [
      { id: 'taproom', name: 'A Taproom', blurb: 'A counter, a hearth and a board on the wall. Darts are played here.', needs: [] },
      {
        id: 'inn', name: 'An Inn', blurb: 'Tables to sit at and barrels behind the bar. Skittles are played here.',
        produces: { gold: 2 },
        needs: [
          want(TABLES, 2, 'table_oak', 'table', { fit: ['table_oak', 'table_marble'], floor: true }),
          want(BARRELS, 2, 'chest', 'barrel', { fit: ['chest'], floor: true }),
          want(LIGHTS, 2, 'lantern', 'light', { fit: LIGHT_ITEMS }),
        ],
      },
      {
        id: 'great_hall', name: 'A Great Hall', blurb: 'A fireplace, long tables and lamps all round. Dice are played here.',
        produces: { gold: 3 },
        needs: [
          want(TABLES, 4, 'table_oak', 'table', { fit: ['table_oak', 'table_marble'], floor: true }),
          want(BARRELS, 4, 'chest', 'barrel', { fit: ['chest'], floor: true }),
          want(FIREPLACES, 1, 'campfire', 'fireplace', { fit: ['campfire'], floor: true, say: () => 'a fireplace: a chimney, or a campfire on the floor' }),
          want(LIGHTS, 4, 'lantern', 'light', { fit: LIGHT_ITEMS }),
        ],
      },
    ],
  },

  // AGE-6: the fair. Tents and a counter, nothing else: what you put round them is yours.
  {
    id: 'fairground',
    name: 'Fairground',
    icon: '🎪',
    age: 6,
    optional: true,
    blurb: 'Striped tents with three games in them, and a stall that swaps your tickets for prizes.',
    minSize: 6,
    maxSize: 18,
    cost: { planks: 6 },
    requires: [
      { id: 'tents', test: (ctx) => count(ctx, TENTS) >= 30, say: (ctx) => `Needs ${30 - count(ctx, TENTS)} more tent cloth. Weave it at the workshop from wool` },
      { id: 'colours', test: (ctx) => TENTS.every((id) => count(ctx, [id]) >= 6), say: (ctx) => `Needs 6 of each colour of tent cloth, red and blue` },
      { id: 'counters', test: (ctx) => count(ctx, [PLANKS, ...TABLES]) >= 6, say: (ctx) => `Needs ${plural(6 - count(ctx, [PLANKS, ...TABLES]), 'plank')} for the counters` },
      { id: 'lights', test: (ctx) => count(ctx, LIGHTS) >= 2, say: (ctx) => `Needs ${plural(2 - count(ctx, LIGHTS), 'light')} to play by after dark` },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
  },

  {
    id: 'foundry',
    name: 'Foundry',
    icon: '🔥',
    age: 5,
    blurb: 'A hotter fire than the kiln keeps — hot enough to run ore.',
    minSize: 4,
    maxSize: 12,
    cost: { cobblestone: 8 },
    requires: [
      {
        id: 'shell',
        test: (ctx) => count(ctx, [STONE, COBBLE, BRICK]) >= 26,
        // PLAY-6 (owner, 22 November): same fix as the kiln — cobblestone counts, brick is optional.
        say: (ctx) => `Needs ${26 - count(ctx, [STONE, COBBLE, BRICK])} more cobblestone or stone in the shell (brick works too) — the fire has to hold`,
      },
      {
        // A bigger, hotter chamber than the kiln's own two cells — this is
        // meant to be the building you raise once the kiln, not the one
        // you raise instead of it.
        id: 'chamber',
        test: (ctx) => ctx.enclosedVolume() >= 3,
        say: () => 'Needs a bigger sealed chamber than the kiln\'s — this fire runs hotter',
      },
      {
        id: 'town',
        test: (ctx) => ctx.hasNeighbour([PLANKS, BRICK, GLASS, WOOD], 12),
        say: () => 'Build it among your town, not out at the ore face',
      },
    ],
    // Nothing on a timer: what a foundry gives back is standing near it with
    // ore in your bag, at the workbench — see config/recipes.js's smelt_iron
    // and its neighbours. The same shape Workshop already is.
    produces: {},
    everySeconds: 0,
    station: 'foundry',
    skill: 'building',
  },

  // ---- Age 3: the cellar (FOOD-8) -------------------------------------------

  {
    id: 'cellar',
    name: 'Cellar',
    icon: '🫙',
    age: 3,
    optional: true, // no age goal asks for it; it is a way to keep food
    blurb: 'A closed stone room under the ground, where food keeps a year or two.',
    minSize: 7,
    maxSize: 12,
    cost: {},
    // Placed from a block like the mine: the room is dug under the block you
    // aim at (GameStructures.stampStarter). Food keeping is read from the
    // blocks, not from this claim (duilt/Cellar.js, FOOD-7).
    requires: [
      {
        id: 'walls',
        test: (ctx) => count(ctx, [STONE]) >= 100,
        say: (ctx) => `Needs ${100 - count(ctx, [STONE])} more stone or stone brick round the room`,
      },
      {
        id: 'room',
        test: (ctx) => ctx.enclosedVolume() >= 8,
        say: () => 'Needs a closed room inside: walls, floor and ceiling, with a door',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'building',
  },

  // ---- Age 5: depth -------------------------------------------------------

  {
    id: 'mine',
    name: 'Mine',
    icon: '⚒️',
    // Age 5, with the foundry that smelts what it brings up (asked for
    // directly: "We need buildings to produce ores, the one the smelts is
    // cool, but we need passive generation too").
    age: 5,
    blurb: 'Everything easy is above ground. This is not above ground.',
    minSize: 4,
    maxSize: 16,
    cost: { planks: 8 },
    // Dug like a quarry: never locked against digging, and it takes in the
    // rock you open up, so digging it out is how it climbs its levels.
    growsWhenDug: true,
    requires: [
      {
        id: 'depth',
        test: (ctx) => ctx.region.minY <= MINE_FLOOR,
        say: (ctx) => `Dig it ${ctx.region.minY - MINE_FLOOR} blocks deeper`,
      },
      {
        id: 'rock',
        test: (ctx) => count(ctx, [STONE, COBBLE]) >= 40,
        say: (ctx) => `Needs ${40 - count(ctx, [STONE, COBBLE])} more rock around the workings`,
      },
      {
        id: 'shaft',
        test: (ctx) => ctx.countOf(0) >= 16,
        say: () => 'Dig out more of the rock inside it',
      },
      {
        id: 'props',
        test: (ctx) => count(ctx, [PLANKS, WOOD]) >= 8,
        say: (ctx) => `Needs ${8 - count(ctx, [PLANKS, WOOD])} more timber to hold the roof up`,
      },
    ],
    // Requested directly: no building should hand over more than 10-15 of
    // anything in a day. At ten stone a day this also still sits under a
    // maxed quarry's own fifteen (see quarry's produces note) — a mine
    // going straight down was never meant to out-produce a quarry that
    // actually worked its way up to it.
    // And coal, for the trains (backlog batch 2: "Runs on coal, which comes
    // from the mine as passive output").
    // Then ore, by level (asked for directly: "a mine building, which
    // generates ores, with 5 levels and starts with copper and then iron and
    // goes to gold at 3 and diamonds at 5"). Gold comes up as ore now, for
    // the foundry, like copper and iron.
    produces: { copper_ore: 1, stone: 1, coal: 1 },
    everySeconds: 8640,
    skill: 'building',
    // Climbed by digging, as a quarry is: dig it out further, prop the roof,
    // and the level follows.
    tiers: [
      { id: 'shaft', name: 'A Shaft', blurb: 'A hole in the rock and a seam of copper.', needs: [] },
      {
        id: 'drift', name: 'A Drift', blurb: 'Driven along the seam far enough to strike iron.',
        produces: { copper_ore: 1, iron_ore: 1, stone: 1, coal: 1 }, everySeconds: 8640,
        needs: [
          work((ctx) => ctx.countOf(0), 24, { item: 'planks', per: 2, key: 'dug', say: (k) => `Dig out ${k} more blocks from it` }),
          work((ctx) => count(ctx, [PLANKS, WOOD]), 12, { item: 'planks', key: 'props', say: (k) => `Prop the roof with ${k} more planks or logs` }),
        ],
      },
      {
        id: 'gallery', name: 'A Gold Gallery', blurb: 'Deep enough for gold to show in the walls.',
        produces: { copper_ore: 1, iron_ore: 1, gold_ore: 1, stone: 1, coal: 1 }, everySeconds: 8640,
        needs: [
          work((ctx) => ctx.countOf(0), 36, { item: 'planks', per: 2, key: 'dug', say: (k) => `Dig out ${k} more blocks from it` }),
          work((ctx) => count(ctx, [STONE, COBBLE]), 60, { item: 'planks', per: 2, key: 'rock', say: (k) => `Uncover ${k} more stone blocks in it` }),
        ],
      },
      {
        id: 'workings', name: 'Deep Workings', blurb: 'Galleries off galleries, worked day and night.',
        produces: { copper_ore: 1, iron_ore: 1, gold_ore: 1, stone: 1, coal: 1 }, everySeconds: 7200,
        needs: [
          work((ctx) => ctx.countOf(0), 50, { item: 'planks', per: 2, key: 'dug', say: (k) => `Dig out ${k} more blocks from it` }),
          work((ctx) => count(ctx, [STONE, COBBLE]), 80, { item: 'planks', per: 2, key: 'rock', say: (k) => `Uncover ${k} more stone blocks in it` }),
          work((ctx) => count(ctx, [PLANKS, WOOD]), 16, { item: 'planks', key: 'props', say: (k) => `Prop the roof with ${k} more planks or logs` }),
        ],
      },
      {
        // And sunstone, the Sky Ring's ore (asked for directly: "Sun stone
        // should be last level of mining"), with nightstone for the Stone Ring
        // beside it (asked "Should the mine's last level also give nightstone?"
        // — "yes").
        id: 'diamonds', name: 'A Diamond Seam', blurb: 'As deep as anyone has dug. Something glitters, and something glows.',
        produces: { copper_ore: 1, iron_ore: 1, gold_ore: 1, diamond: 1, sunstone: 1, nightstone: 1, stone: 1, coal: 1 }, everySeconds: 7200,
        needs: [
          work((ctx) => ctx.countOf(0), 64, { item: 'planks', per: 2, key: 'dug', say: (k) => `Dig out ${k} more blocks from it` }),
          work((ctx) => count(ctx, [STONE, COBBLE]), 100, { item: 'planks', per: 2, key: 'rock', say: (k) => `Uncover ${k} more stone blocks in it` }),
        ],
      },
    ],
  },

  {
    id: 'granary',
    name: 'Granary',
    icon: '🌽',
    age: 7,
    blurb: 'A dry room full of what the farms grew, so a bad season is not a crisis.',
    minSize: 4,
    maxSize: 12,
    cost: { vegetables: 8 },
    requires: [
      {
        id: 'walls',
        test: (ctx) => count(ctx, [PLANKS, BRICK]) >= 30,
        say: (ctx) => `Needs ${30 - count(ctx, [PLANKS, BRICK])} more planks or brick — it has to stay dry`,
      },
      {
        id: 'store',
        test: (ctx) => ctx.shelteredVolume() >= 16,
        say: () => 'The room inside is too small to hold a season',
      },
      {
        id: 'fields',
        test: (ctx) => ctx.hasWithin([FARMLAND], 16),
        say: () => 'Build it near the fields it is meant to serve',
      },
    ],
    // A store, not a producer (asked for directly: "Granary should not
    // produce vegetables it should store them efficiently and free the
    // storage rooms ... It should be the place that villagers go for food").
    // It keeps all a farm grows, one slot a kind and no limit ("It should not
    // have a hard limit as these produce a lot"): see items/Granary.js.
    // Farm produce goes to it before any storehouse, what's already in the
    // storehouses is moved over, and villagers eat from it first
    // (StructureRegistry.stores).
    granary: true,
    produces: {},
    everySeconds: 0,
    skill: 'foraging',
  },

  {
    id: 'military',
    name: 'Garrison',
    icon: '🛡️',
    age: 8,
    blurb: 'Walls with people behind them. Nothing has tested them yet, and that is rather the point.',
    minSize: 6,
    maxSize: 18,
    cost: { stone: 20, planks: 10 },
    requires: [
      {
        id: 'walls',
        test: (ctx) => count(ctx, [STONE, COBBLE, BRICK]) >= 50,
        say: (ctx) => `Needs ${50 - count(ctx, [STONE, COBBLE, BRICK])} more stone, cobble or brick in the walls — this has to hold`,
      },
      {
        id: 'watch',
        test: (ctx) => ctx.region.maxY - ctx.region.minY + 1 >= 5,
        say: (ctx) => `Needs to stand at least 5 blocks tall to see anything coming — yours is ${ctx.region.maxY - ctx.region.minY + 1}`,
      },
      {
        id: 'barracks',
        test: (ctx) => ctx.shelteredVolume() >= 14,
        say: () => 'Needs a barracks inside — walls all round and a roof over it',
      },
      {
        id: 'sky',
        test: (ctx) => ctx.openSkyColumns() >= 4,
        say: () => 'The watch needs open sky above it — nothing built over the top',
      },
    ],
    // Soldiers are trained on request in the building panel; no passive
    // stone or plank production.
    produces: {},
    everySeconds: 0,
    // IMP-3 ("the same rule here, to update the building and allow to create
    // more too"): a Garrison trains and holds 10 spear guards, then 20, then
    // 40 (config/soldiers.js SOLDIER_CAPS). The walls grow with it.
    tiers: [
      { id: 'post', name: 'A Garrison', blurb: 'Room for ten spear guards.', needs: [] },
      {
        id: 'bastion', name: 'A Bastion', blurb: 'Thicker walls, and room for twenty.',
        cost: { stone: 40, planks: 20 },
        needs: [want([STONE, COBBLE, BRICK], 100, 'stone', 'stone, cobble or brick', { say: (n) => `${n} more stone, cobble or brick in the walls` })],
      },
      {
        id: 'citadel', name: 'A Citadel', blurb: 'Walls and lanterns for forty.',
        cost: { stone: 80, planks: 40, iron_ingot: 6 },
        needs: [
          want([STONE, COBBLE, BRICK], 160, 'stone', 'stone, cobble or brick', { say: (n) => `${n} more stone, cobble or brick in the walls` }),
          want(LIGHTS, 4, 'lantern', 'light', { fit: LIGHT_ITEMS }),
        ],
      },
    ],
  },

  // ---- Defence (Sky path): against the Stone Kingdom's Ten Rounds ----------
  //
  // From Age 5, so they can stand before the war comes at Age 6. Asked for
  // directly: "use this opportunity to make them detailed" — so each one
  // asks for the things that make it what it is (battlements on a wall, a
  // gate in a gatehouse, arms in a barracks), not just a heap of
  // stone. What they do is in Game/Defenders: claimed walls, gatehouses and
  // towers take three blows a block to break; a gatehouse shuts its gate
  // when a round is coming; a watchtower posts two archers on its top; a
  // barracks trains who you pay it to, up to its level's capacity (config/soldiers.js).
  {
    id: 'wall',
    name: 'Stone Wall',
    icon: '🧱',
    age: 8,
    blurb: 'A length of wall with a walk along the top and battlements to fight from. Claimed, it takes three blows a block to break.',
    minSize: 2,
    maxSize: 32,
    cost: {},
    defence: 'wall',
    requires: [
      {
        id: 'long',
        test: (ctx) => longSide(ctx) >= 8,
        say: (ctx) => `A wall needs to run at least 8 blocks — this one is ${longSide(ctx)}`,
      },
      {
        id: 'thin',
        test: (ctx) => shortSide(ctx) <= 4,
        say: () => 'A wall is long and narrow — no more than 4 blocks thick. Claim it along its length.',
      },
      {
        id: 'height',
        test: (ctx) => tall(ctx) >= 4,
        say: (ctx) => `Needs to stand at least 4 blocks tall — yours is ${tall(ctx)}`,
      },
      {
        id: 'stone',
        test: (ctx) => count(ctx, WALLING) >= longSide(ctx) * 5,
        say: (ctx) => `Needs ${longSide(ctx) * 5 - count(ctx, WALLING)} more stone, cobble, brick or dark stone — a wall has to be solid`,
      },
      {
        id: 'battlements',
        test: (ctx) => battlementsOf(ctx).ok,
        say: () => 'Needs battlements along the top — stones with gaps between them, to fight from behind',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
  },
  {
    id: 'gatehouse',
    name: 'Gatehouse',
    icon: '🏰',
    age: 8,
    blurb: 'Two towers and a gate between them, with a walk across the top. It shuts its gate when a round of the war is coming.',
    minSize: 7,
    maxSize: 16,
    cost: { iron_ingot: 2 },
    defence: 'gatehouse',
    requires: [
      {
        id: 'stone',
        test: (ctx) => count(ctx, WALLING) >= 120,
        say: (ctx) => `Needs ${120 - count(ctx, WALLING)} more stone, cobble, brick or dark stone — a gatehouse is the strongest part of a wall`,
      },
      {
        id: 'height',
        test: (ctx) => tall(ctx) >= 8,
        say: (ctx) => `Its towers need to stand at least 8 blocks tall — yours is ${tall(ctx)}`,
      },
      {
        id: 'gate',
        test: (ctx) => count(ctx, DOORS) >= 4,
        say: (ctx) => `Needs a gate — at least two doors side by side (${Math.floor(count(ctx, DOORS) / 2)} so far)`,
      },
      {
        id: 'guardrooms',
        test: (ctx) => ctx.shelteredVolume() >= 6,
        say: () => 'Needs a guardroom in its towers — walls all round and a floor over it',
      },
      {
        id: 'battlements',
        test: (ctx) => battlementsOf(ctx).ok,
        say: () => 'Needs battlements along the top, to fight from',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
  },
  {
    id: 'watchtower',
    name: 'Watchtower',
    icon: '🗼',
    age: 8,
    blurb: 'A tall tower with a lookout on top. Two archers keep watch from it and shoot at anything of the Stone Kingdom\'s that comes in range.',
    minSize: 5,
    maxSize: 9,
    cost: { planks: 6 },
    defence: 'watchtower',
    requires: [
      {
        id: 'height',
        test: (ctx) => tall(ctx) >= 11,
        say: (ctx) => `Needs to stand at least 11 blocks tall to see over the land — yours is ${tall(ctx)}`,
      },
      {
        id: 'stone',
        test: (ctx) => count(ctx, WALLING) >= 70,
        say: (ctx) => `Needs ${70 - count(ctx, WALLING)} more stone, cobble, brick or dark stone`,
      },
      {
        id: 'stairs',
        test: (ctx) => count(ctx, STAIRS) >= 6,
        say: (ctx) => `Needs a stair up inside it — ${plural(6 - count(ctx, STAIRS), 'stair')}`,
      },
      {
        id: 'signal',
        test: (ctx) => count(ctx, LIGHTS) >= 1,
        say: () => 'Needs a lantern on top — a signal light for the watch',
      },
      {
        id: 'battlements',
        test: (ctx) => battlementsOf(ctx).ok,
        say: () => 'Needs battlements round the top, for the archers to shoot from behind',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
  },
  {
    id: 'barracks',
    name: 'Barracks',
    icon: '⚔️',
    age: 8,
    blurb: 'A hall with arms on the walls and a yard to train in. Train warriors, swordsmen, archers and catapult crews here for food and gear — they go out to meet the Stone Kingdom\'s army. It holds 10 soldiers; evolve it for 20, then 40. Beds are only furniture.',
    minSize: 7,
    maxSize: 18,
    cost: { iron_ingot: 4, planks: 10 },
    requires: [
      {
        id: 'arms',
        test: (ctx) => count(ctx, RACKS) >= 2,
        say: (ctx) => `Needs arms on the walls — ${plural(2 - count(ctx, RACKS), 'weapon rack')}`,
      },
      {
        id: 'training',
        test: (ctx) => count(ctx, TRAINING) >= 2,
        say: (ctx) => `Needs something to train on — ${plural(2 - count(ctx, TRAINING), 'training dummy or archery target')}`,
      },
      {
        id: 'hall',
        test: (ctx) => ctx.shelteredVolume() >= 30,
        say: () => 'Needs a hall for them to sleep in — walls all round and a roof over it, bigger than a house',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
    // IMP-2 ("update the building and allow to create more, remove the number
    // of beds logic"): a barracks trains and holds 10 soldiers, then 20, then
    // 40 (config/soldiers.js SOLDIER_CAPS). Beds are only furniture now.
    tiers: [
      { id: 'barracks', name: 'A Barracks', blurb: 'Room for ten soldiers.', needs: [] },
      {
        id: 'drillhall', name: 'A Drill Hall', blurb: 'More racks and dummies, and room for twenty.',
        cost: { iron_ingot: 6, planks: 20 },
        needs: [
          want(RACKS, 4, 'weapon_rack', 'weapon rack', { fit: ['weapon_rack'] }),
          want(TRAINING, 4, 'training_dummy', 'training dummy or archery target', { fit: ['training_dummy', 'archery_target'] }),
        ],
      },
      {
        id: 'fortress', name: 'A Fortress Barracks', blurb: 'A full parade ground, and room for forty.',
        cost: { iron_ingot: 12, planks: 40 },
        needs: [
          want(RACKS, 8, 'weapon_rack', 'weapon rack', { fit: ['weapon_rack'] }),
          want(TRAINING, 8, 'training_dummy', 'training dummy or archery target', { fit: ['training_dummy', 'archery_target'] }),
        ],
      },
    ],
  },

  // ---- Age 6: the last thing ---------------------------------------------

  {
    id: 'village',
    name: 'Village',
    icon: '🏡',
    age: 10,
    blurb: 'A forest, a farm, housing and a shed, folded into one claim — everything a start needs, raised at once.',
    minSize: 14,
    maxSize: 28,
    cost: { wood: 20, seeds_carrot: 4, seeds_potato: 4 },
    // Asked for directly: the town hall "should come with the village too".
    // A village is a whole start raised at once, so it carries the hall's
    // storage controller as well, and its panel reaches every storehouse.
    gives: { storage_controller: 1 },
    stores: true,
    requires: [
      {
        id: 'trunks',
        test: (ctx) => count(ctx, [WOOD]) >= 24,
        say: (ctx) => `Needs ${24 - count(ctx, [WOOD])} more wood — a village needs a woodlot, not a tree`,
      },
      {
        id: 'canopy',
        test: (ctx) => count(ctx, [LEAVES]) >= 30,
        say: (ctx) => `Needs ${30 - count(ctx, [LEAVES])} more leaves in the canopy`,
      },
      {
        id: 'tilled',
        test: (ctx) => count(ctx, [FARMLAND]) >= 8,
        say: (ctx) => `Needs ${8 - count(ctx, [FARMLAND])} more tilled soil — the fields are too small`,
      },
      {
        id: 'water',
        test: (ctx) => ctx.hasWithin([WATER], 8),
        say: () => 'Needs fresh water within 8 blocks — build nearer the river',
      },
      {
        id: 'walls',
        test: (ctx) => count(ctx, [WOOD, PLANKS]) >= 60,
        say: (ctx) => `Needs ${60 - count(ctx, [WOOD, PLANKS])} more wood or planks — three households' worth of walls`,
      },
      {
        id: 'housing',
        test: (ctx) => ctx.shelteredVolume() >= 40,
        say: (ctx) => ctx.shelteredVolume() === 0
          ? 'Needs real rooms inside — walls all round and roofs over them'
          : 'Not enough room under roof yet — housing for three households and a shed, not one',
      },
      {
        id: 'soil',
        test: (ctx) => count(ctx, [DIRT, GRASS, SAPLING]) >= 12,
        say: () => 'Needs more open soil between the trees and the fields',
      },
    ],
    // The forest and the farm folded in, at a fraction of what either gives
    // alone — the point of a village is the housing, not out-earning the
    // buildings it is standing in for. Requested directly: no building
    // should hand over more than 10-15 of anything in a day, so wood — the
    // one item here worth staying near that ceiling — tops out at fifteen,
    // with the rest a real trickle alongside it.
    produces: { wood: 3, leaves: 1, vegetables: 1, seeds_carrot: 1 },
    grantsCapacity: 3,
    everySeconds: 17280,
    skill: 'building',
  },

  {
    id: 'monument',
    name: 'Monument',
    icon: '🗿',
    age: 10,
    blurb: 'Nothing useful. That is the point of it.',
    minSize: 7,
    maxSize: 24,
    cost: { gold: 4 },
    requires: [
      {
        id: 'stone',
        test: (ctx) => count(ctx, [MARBLE, GOLD, BRICK]) >= 60,
        say: (ctx) => `Needs ${60 - count(ctx, [MARBLE, GOLD, BRICK])} more marble, gold or brick — this one is meant to be expensive`,
      },
      {
        id: 'height',
        test: (ctx) => ctx.region.maxY - ctx.region.minY + 1 >= 8,
        say: (ctx) => `Needs to stand at least 8 blocks tall — yours is ${ctx.region.maxY - ctx.region.minY + 1}`,
      },
      {
        id: 'sky',
        test: (ctx) => ctx.openSkyColumns() >= 9,
        say: () => 'It has to be seen — nothing built over the top of it',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
  },

  // PLAY-11: the Factory (docs/design/play-11.md). Opens once a world has an
  // ending (DuiltGame.storyRefuses). The machine blocks inside are its lines:
  // one recipe per machine kind, inputs from the storehouses, all or none,
  // up to 12 of the output a building day (structures/Factory.js).
  {
    id: 'factory',
    name: 'Factory',
    icon: '🏭',
    age: 10,
    afterEnding: true,
    optional: true, // no age goal asks for it: it comes after the last one
    blurb: 'A big roofed hall of machines. Each kind of machine inside runs one recipe on its own, from your storehouses. Opens once the war is won or the Sky Kingdom falls.',
    minSize: 8,
    maxSize: 24,
    cost: { iron_ingot: 8, brick: 24, glass: 6 },
    requires: [
      {
        id: 'machines',
        test: (ctx) => factoryMachines(ctx).length >= 3,
        say: (ctx) => `Needs ${3 - factoryMachines(ctx).length} more kind${3 - factoryMachines(ctx).length === 1 ? '' : 's'} of machine inside (a Planing Bench, a Stone Mill, a Workbench...)`,
      },
      {
        id: 'hall',
        test: (ctx) => ctx.shelteredVolume() >= 60,
        say: (ctx) => ctx.shelteredVolume() === 0
          ? 'Needs a hall inside — walls all round and a roof over the top'
          : `Make the hall bigger — ${60 - ctx.shelteredVolume()} more blocks of space under the roof`,
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'building',
  },
  // PLAY-11 end

  // ---- Phase 7c: the Temple ------------------------------------------------
  //
  // A place of worship, from Age 3 (docs/history/plan-phase7-lore.md). It makes
  // devotion — slowly by itself, faster with settlers who worship there
  // (the same staffing every building has), and from offerings you bring it
  // (recipes at the temple: food, gold, a lantern). It climbs from a Shrine
  // to a High Temple by building it up, and each rung asks devotion too.
  // At the top a forge can forge a ring: the White or the Black — one, for good (PLAY-11).
  {
    id: 'temple',
    name: 'Temple',
    icon: '⛪',
    age: 4,
    blurb: 'Somewhere to pray. Offerings and worshippers turn into devotion, and devotion into blessings.',
    minSize: 4,
    maxSize: 20,
    cost: { gold: 1 },
    station: 'temple',
    requires: [
      {
        id: 'stone',
        test: (ctx) => count(ctx, STONEWORK) >= 16,
        say: (ctx) => `Needs ${16 - count(ctx, STONEWORK)} more stone, marble or brick — a temple is built to last`,
      },
      {
        id: 'altar',
        test: (ctx) => count(ctx, ALTARS) >= 1,
        say: () => 'Needs an altar — a marble table, a vase, an urn or a block of gold',
      },
      {
        id: 'light',
        test: (ctx) => count(ctx, LIGHTS) >= 1,
        say: () => 'Needs a light to keep — a lantern or a chandelier',
      },
      {
        id: 'roof',
        test: (ctx) => ctx.shelteredVolume() >= 2,
        say: () => 'Needs a covered room round the altar',
      },
    ],
    produces: { devotion: 1 },
    everySeconds: 21600,
    skill: 'building',
    // Each rung is built, then paid for in devotion (`cost`, spent from your
    // bag when you evolve it — see StructureRegistry.evolve). PLAY-11: a
    // High Temple opens the rings at a forge (recipes.js, `needsTemple: 4`).
    tiers: [
      { id: 'shrine', name: 'A Shrine', blurb: 'An altar, a light, and a roof over them.', needs: [] },
      {
        id: 'chapel', name: 'A Chapel', blurb: 'Light comes in through its windows now.',
        produces: { devotion: 1 }, everySeconds: 14400, cost: { devotion: 3 },
        needs: [
          want(WINDOWS, 2, 'window', 'window'),
          want(LIGHTS, 2, 'lantern', 'light', { fit: LIGHT_ITEMS }),
        ],
      },
      {
        id: 'temple', name: 'A Temple', blurb: 'Columns now, and room for a congregation.',
        produces: { devotion: 2 }, everySeconds: 21600, cost: { devotion: 8 },
        needs: [
          want(PILLARS, 4, 'pillar_stone', 'pillar'),
          want(STONEWORK, 60, 'stone', 'stonework', { say: (n) => `${n} more stonework` }),
        ],
      },
      {
        id: 'great', name: 'A Great Temple', blurb: 'Gold on the stone, and light enough to read by at night.',
        produces: { devotion: 2 }, everySeconds: 14400, cost: { devotion: 15 },
        needs: [
          want(PILLARS, 8, 'pillar_stone', 'pillar'),
          want(GILDING, 4, 'gold_trim', 'gold trim', { say: (n) => `${n} more gold trim or gold` }),
          want(LIGHTS, 4, 'lantern', 'light', { fit: LIGHT_ITEMS }),
        ],
      },
      {
        id: 'high', name: 'The High Temple', blurb: 'Banners hang in it. With it raised, a forge can forge a ring — the White, or the Black.' /* PLAY-11 */,
        // More than the Great Temple's three a cycle: it used to make exactly
        // the same, so the last level gave nothing for its 25 devotion.
        produces: { devotion: 4 }, everySeconds: 21600, cost: { devotion: 25 },
        needs: [
          want(BANNERS, 2, 'banner_white', 'banner'),
          want(GILDING, 8, 'gold_trim', 'gold trim', { say: (n) => `${n} more gold trim or gold` }),
          want(PILLARS, 12, 'pillar_stone', 'pillar'),
        ],
      },
    ],
  },

  // ---- Phase 7d: the Sanctuaries -------------------------------------------
  //
  // Only your god's can be raised — the one for the ring you forged at the
  // High Temple (`ring`; see DuiltGame.claim). Raising it summons the
  // guardian, tamed to you (world/Guardian.js).
  {
    id: 'sanctuary_white',
    name: 'Sky Sanctuary',
    icon: '🕊️',
    age: 4,
    ring: 'white',
    blurb: 'Open marble and light, under the sky. Raising it calls the sky guardian — a great stag of light.',
    minSize: 5,
    maxSize: 16,
    cost: { devotion: 10 },
    requires: [
      {
        id: 'marble',
        test: (ctx) => count(ctx, WHITE_STONE) >= 30,
        say: (ctx) => `Needs ${30 - count(ctx, WHITE_STONE)} more marble, sky marble or gold trim`,
      },
      {
        id: 'light',
        test: (ctx) => count(ctx, LIGHTS) >= 4,
        say: (ctx) => `Needs ${plural(4 - count(ctx, LIGHTS), 'light')} — it is a place of light`,
      },
      {
        id: 'sky',
        test: (ctx) => ctx.openSkyColumns() >= 9,
        say: () => 'It has to stand open to the sky — nothing built over it',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'building',
  },
  {
    id: 'sanctuary_black',
    name: 'Stone Sanctuary',
    icon: '🕳️',
    age: 4,
    ring: 'black',
    blurb: 'Obsidian round a pit. Raising it calls the stone guardian — a beast of shadow.',
    minSize: 5,
    maxSize: 16,
    cost: { devotion: 10 },
    requires: [
      {
        id: 'obsidian',
        test: (ctx) => count(ctx, BLACK_STONE) >= 30,
        say: (ctx) => `Needs ${30 - count(ctx, BLACK_STONE)} more obsidian, dark stone or dark brick`,
      },
      {
        id: 'pit',
        test: (ctx) => ctx.countOf(0) >= 9,
        say: () => 'Needs a pit at its heart — dig out at least nine blocks of it',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'building',
  },
];

// --- PLAY-12 (docs/design/play-12.md): the Armoury and the War Hall ----------
// Both are optional, like the Work Hall: no Age goal needs them.
const FORGE_BLOCK = 525, WAR_TABLE_BLOCK = 571;
const ARMOURY_WALLS = [STONE, COBBLE, BRICK];
STRUCTURES.push(
  {
    id: 'armoury', name: 'Armoury', icon: '🗡️', age: 8, optional: true,
    blurb: 'A stone hall with a forge and racks of arms. Research arms here, one piece at a time: better swords, arrows, guards and catapults for every soldier you have.',
    minSize: 6, maxSize: 14, cost: { iron_ingot: 4, planks: 12 },
    station: 'armoury',
    requires: [
      {
        id: 'shell',
        test: (ctx) => count(ctx, ARMOURY_WALLS) >= 60,
        say: (ctx) => `Needs ${60 - count(ctx, ARMOURY_WALLS)} more stone, cobble or brick: arms are kept behind stone`,
      },
      { id: 'forge', test: (ctx) => count(ctx, [FORGE_BLOCK]) >= 1, say: () => 'Needs a forge inside to try the arms' },
      {
        id: 'arms',
        test: (ctx) => count(ctx, RACKS) >= 2,
        say: (ctx) => `Needs ${plural(2 - count(ctx, RACKS), 'weapon rack')}`,
      },
      { id: 'plans', test: (ctx) => count(ctx, DESKS) >= 1, say: () => 'Needs a table to draw the plans on' },
      {
        id: 'room',
        test: (ctx) => ctx.shelteredVolume() >= 20,
        say: () => 'Needs a hall: walls all round and a roof over it',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
  },
  {
    id: 'war_hall', name: 'War Hall', icon: '🗺️', age: 9, optional: true,
    blurb: 'Every company of soldiers in one list. Give orders from here, and send a company to march on a rival city.',
    minSize: 6, maxSize: 14, cost: { gold: 4, planks: 12 },
    requires: [
      {
        id: 'shell',
        test: (ctx) => count(ctx, WALLING) >= 70,
        say: (ctx) => `Needs ${70 - count(ctx, WALLING)} more stone, cobble, brick or dark stone`,
      },
      { id: 'table', test: (ctx) => count(ctx, [WAR_TABLE_BLOCK]) >= 1, say: () => 'Needs a war table to plan on' },
      {
        id: 'banners',
        test: (ctx) => count(ctx, BANNERS) >= 2,
        say: (ctx) => `Needs ${plural(2 - count(ctx, BANNERS), 'banner')} on the walls`,
      },
      {
        id: 'lights',
        test: (ctx) => count(ctx, LIGHTS) >= 2,
        say: (ctx) => `Needs ${plural(2 - count(ctx, LIGHTS), 'light')} to read the maps by`,
      },
      {
        id: 'room',
        test: (ctx) => ctx.shelteredVolume() >= 24,
        say: () => 'Needs a hall: walls all round and a roof over it',
      },
    ],
    produces: {},
    everySeconds: 0,
    skill: 'politics',
  },
);
// --- end PLAY-12 ---

// --- WIZ-1: the Wizard's Hut. Optional, from Age 3: no Age goal asks for it. ---
// A small forest hut: logs, a roof and a lantern. Once it
// stands the wizard arrives (duilt/Magic.js, DuiltGame.checkWizard).
const HUT_LOGS = [WOOD, 41, 43];
STRUCTURES.push({
  id: 'wizard_hut', name: "Wizard's Hut", icon: '🧙', age: 3, optional: true,
  blurb: 'A small hut in the forest style, with a lantern lit. A wizard moves in once it stands.',
  minSize: 4, maxSize: 10, cost: {},
  requires: [
    {
      id: 'logs',
      test: (ctx) => count(ctx, HUT_LOGS) >= 12,
      say: (ctx) => `Needs ${plural(12 - count(ctx, HUT_LOGS), 'log')} in the walls`,
    },
    {
      id: 'lantern',
      test: (ctx) => count(ctx, LIGHTS) >= 1,
      say: () => 'Needs a lantern',
    },
    {
      id: 'room',
      test: (ctx) => ctx.shelteredVolume() >= 6,
      say: () => 'Needs a room: walls all round and a roof over it',
    },
  ],
  produces: {},
  everySeconds: 0,
  skill: 'building',
});
// --- end WIZ-1 ---

// --- PAST-1: the camp in the Past (duilt/Camp.js). `era` keeps them there. ---
// All three are cut from the jungle round you: dark logs, planks, leaves.
const BEDS = [...Array(4).keys()].flatMap((f) => [BED + f, BED_HEAD + f]);
STRUCTURES.push(
  {
    id: 'camp_hut', name: 'Camp Hut', icon: '🛖', age: 11, optional: true, era: 'past',
    blurb: 'A log hut with a bed and a light. Fall in the Past and you wake here, not at home.',
    minSize: 4, maxSize: 12, cost: {},
    requires: [
      { id: 'logs', test: (ctx) => count(ctx, HUT_LOGS) >= 8, say: (ctx) => `Needs ${plural(8 - count(ctx, HUT_LOGS), 'log')} in it` },
      { id: 'bed', test: (ctx) => count(ctx, BEDS) >= 2, say: () => 'Needs a bed to wake in' },
      { id: 'light', test: (ctx) => count(ctx, LIGHTS) >= 1, say: () => 'Needs a lantern' },
      { id: 'room', test: (ctx) => ctx.shelteredVolume() >= 6, say: () => 'Needs a room: walls all round and a roof over it' },
    ],
    produces: {}, everySeconds: 0, skill: 'building',
  },
  {
    id: 'dino_pen', name: 'Dinosaur Pen', icon: '🦕', age: 11, optional: true, era: 'past',
    blurb: 'A strong fence for the dinosaurs you rope. Each one digs for amber, for the first two in it.',
    minSize: 8, maxSize: 24, cost: {},
    requires: [
      { id: 'posts', test: (ctx) => count(ctx, HUT_LOGS) >= 8, say: (ctx) => `Needs ${plural(8 - count(ctx, HUT_LOGS), 'log')} for its posts` },
      { id: 'fenced', test: (ctx) => count(ctx, [FENCE, GATE, GATE_OPEN]) >= 24, say: (ctx) => `Needs ${24 - count(ctx, [FENCE, GATE, GATE_OPEN])} more fence round it. It has to hold them` },
      { id: 'gate', test: (ctx) => count(ctx, [GATE, GATE_OPEN]) >= 2, say: () => 'Needs two gates side by side: a dinosaur is wide' },
    ],
    // One amber a dinosaur, for two of them, every 20 minutes you play; 12 in a
    // real day at most (Camp.js AMBER_A_DAY). `selfKept`: no villager works here.
    produces: {}, fromAnimals: true, selfKept: true, flat: true, everySeconds: 23040, skill: 'foraging',
  },
  {
    id: 'camp_lookout', name: 'Camp Lookout', icon: '🗼', age: 11, optional: true, era: 'past',
    blurb: 'A log tower over the trees. Raptors keep out of the camp, and your map shows the amber near it.',
    minSize: 4, maxSize: 10, cost: {},
    requires: [
      { id: 'height', test: (ctx) => tall(ctx) >= 9, say: (ctx) => `Needs to stand at least 9 blocks tall. Yours is ${tall(ctx)}` },
      { id: 'logs', test: (ctx) => count(ctx, HUT_LOGS) >= 24, say: (ctx) => `Needs ${plural(24 - count(ctx, HUT_LOGS), 'log')}` },
      { id: 'stairs', test: (ctx) => count(ctx, STAIRS) >= 5, say: (ctx) => `Needs a stair up it: ${plural(5 - count(ctx, STAIRS), 'stair')}` },
      { id: 'light', test: (ctx) => count(ctx, LIGHTS) >= 1, say: () => 'Needs a lantern on top' },
    ],
    produces: {}, everySeconds: 0, skill: 'politics',
  },
);
// --- end PAST-1 ---

/**
 * Levels for every building that makes something. Asked for directly:
 * "Let's work on the level up farms and buildings as a whole please. Let's
 * build it." A quarry, a storehouse and a temple each had a ladder written
 * for them; everything else that produces — a forest, a farm, a pen, a
 * kiln, a market, a tavern, a mine... — climbs this one.
 *
 * Each rung is built and then paid for, like a temple's: lights so the work
 * goes on after dark, a chest for the takings, and a bill from your bag when
 * you press Evolve. In return the building makes more each cycle — half as
 * much again, then two and a half times, then three and a half — at the
 * same pace. A farm or a pen,
 * whose output is what is growing or living in it, gets the same factor on
 * whatever that is (`yield`, see yieldAt).
 */
const CHESTS = [148, 149, 150, 151];   // a chest, every way it faces
export const STANDARD_LEVELS = [
  { id: 'humble', label: 'Humble', mult: 1, blurb: 'Just started. It works, slowly.' },
  {
    id: 'tended', label: 'Tended', mult: 1.5, lights: 1, chests: 0, cost: { planks: 12, cobblestone: 8 },
    blurb: 'A light to work by, and someone keeping it.',
  },
  {
    id: 'thriving', label: 'Thriving', mult: 2.5, lights: 2, chests: 1, cost: { planks: 20, coin: 15 },
    blurb: 'A chest for what it makes, and lit both ends.',
  },
  {
    id: 'renowned', label: 'Renowned', mult: 3.5, lights: 4, chests: 2, cost: { iron_ingot: 4, coin: 40 },
    blurb: 'Known across the land. People walk out of their way to see it.',
  },
];

/** `produces` times `mult`, each count rounded up, so a single fruit still grows. */
export function scaleProduce(produces, mult) {
  if (!mult || mult === 1) return produces;
  const out = {};
  for (const [id, n] of Object.entries(produces ?? {})) out[id] = Math.ceil(n * mult);
  return out;
}

function standardTiers(spec) {
  const fromContents = spec.fromCrops || spec.fromAnimals;
  return STANDARD_LEVELS.map((l, i) => ({
    id: l.id,
    name: `${l.label} ${spec.name}`,
    blurb: l.blurb,
    standard: true,
    yield: l.mult,
    ...(i > 0 && !fromContents ? { produces: scaleProduce(spec.produces, l.mult) } : {}),
    ...(l.cost ? { cost: l.cost } : {}),
    needs: i === 0 ? [] : [
      want(LIGHTS, l.lights, 'lantern', 'light', { fit: LIGHT_ITEMS }),
      ...(l.chests ? [want(CHESTS, l.chests, 'chest', 'chest', { fit: ['chest'] })] : []),
    ],
  }));
}

for (const spec of STRUCTURES) {
  if (spec.tiers?.length || spec.flat) continue;
  const makes = Object.keys(spec.produces ?? {}).length || spec.fromCrops || spec.fromAnimals;
  if (makes && spec.everySeconds) spec.tiers = standardTiers(spec);
}

// PLAY-11: the Factory makes nothing by itself but climbs the standard ladder;
// each level's `yield` is its lines' daily cap over 12 (structures/Factory.js).
for (const spec of STRUCTURES) if (spec.id === 'factory' || spec.id === 'market') spec.tiers = standardTiers(spec);
// MINI-17: the Market makes nothing either; its levels bring traders and order slots (config/traders.js).

export const STRUCTURES_BY_ID = new Map(STRUCTURES.map((s) => [s.id, s]));

export function structuresForAge(age) {
  return STRUCTURES.filter((s) => s.age <= age && !s.era);
}

/** The camp's buildings (PAST-1): offered in the Past, and nothing else is. */
export const CAMP_STRUCTURES = STRUCTURES.filter((s) => s.era === 'past');

export function structureName(id) {
  return STRUCTURES_BY_ID.get(id)?.name ?? id;
}

/**
 * True for any building with a ladder of rungs to climb — a storehouse
 * growing its shelves, a quarry cutting a bigger face. `tiers` is the one
 * mechanism behind both; which kind a building is comes down to what its
 * rungs actually change, not to having rungs at all. See isStore below for
 * the narrower "does it hold things" question.
 */
export function hasLevels(spec) {
  return !!spec?.tiers?.length;
}

/** A tier index, clamped to the tiers a building actually has. */
function clampTier(spec, tier) {
  return Math.max(0, Math.min(tier, spec.tiers.length - 1));
}

/** True for a building that holds things — a tiers entry with `slots` on it. */
export function isStore(spec) {
  return !!spec?.granary || (hasLevels(spec) && spec.tiers.some((t) => t.slots != null));
}

/** How many slots a building has at a tier, clamped to the tiers it actually has. */
export function holdsAt(spec, tier = 0) {
  // A granary has no shelves to count: one slot a kind, no limit (items/Granary.js).
  if (!isStore(spec) || spec.granary) return 0;
  return spec.tiers[clampTier(spec, tier)].slots;
}

/**
 * What a building actually hands over at a given tier.
 *
 * A tier with no `produces` of its own falls back to the building's base
 * rate — tier 0 never needs to repeat it, the same way a storehouse's first
 * tier repeats no `needs` because the claim already asked for them.
 */
export function producesAt(spec, tier = 0) {
  if (!hasLevels(spec)) return spec?.produces ?? {};
  return spec.tiers[clampTier(spec, tier)].produces ?? spec.produces ?? {};
}

/**
 * WORK-1: whether a building of this kind makes goods on a clock, and so
 * needs a villager at it. Pens and farms make what is in them. A dinosaur
 * pen (`selfKept`) needs nobody: no villager can walk to the Past.
 */
export function makesGoods(spec) {
  return !!spec?.everySeconds && !spec.selfKept && !!(Object.keys(spec.produces ?? {}).length || spec.fromCrops || spec.fromAnimals);
}

/** How long a cycle takes at a given tier — see producesAt, same fallback. */
/**
 * How fast buildings work in a world against the rate written on them: a
 * fifth. Asked for directly, once a building's day became the game's
 * fifteen-minute day: "Items are producing way too much now. Let's change
 * this to 1st level like 3 to 4 items each max". The rates here are still
 * written as so much a day, and their ratios still hold; DuiltGame runs its
 * buildings on a day five game days long, so a forest's 20 wood is 4 a game
 * day. Anything showing a rate per game day multiplies by this.
 */
export const PRODUCTION_PACE = 0.2;

/**
 * How many times over a building makes what's in it at a tier — for a farm
 * or a pen, whose output isn't written on the spec. 1 for anything without
 * the standard ladder.
 */
export function yieldAt(spec, tier = 0) {
  if (!hasLevels(spec)) return 1;
  return spec.tiers[clampTier(spec, tier)].yield ?? 1;
}

export function intervalAt(spec, tier = 0) {
  if (!hasLevels(spec)) return spec?.everySeconds ?? 0;
  return spec.tiers[clampTier(spec, tier)].everySeconds ?? spec.everySeconds ?? 0;
}

/**
 * Every item id any building ever hands over, at any tier, in the order a
 * building that makes it first appears.
 *
 * This is what a storehouse's "won't take" list is built from — read off the
 * registry rather than written out a second time, so a new building's output
 * is routable the moment it is added here, with nothing else to remember.
 */
export const PRODUCIBLE_ITEMS = [...new Set(STRUCTURES.flatMap((s) => [
  ...Object.keys(s.produces ?? {}),
  ...(s.tiers ?? []).flatMap((t) => Object.keys(t.produces ?? {})),
]))];
