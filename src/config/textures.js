/**
 * What each material looks like close up, as a recipe rather than a picture.
 *
 * No texture pack. Minecraft's are copyrighted, and a downloaded set would
 * arrive with its own palette and fight the one this game already has — every
 * block colour here is derived from the block registry, so a tile painted
 * somewhere else would be the one thing on screen that could not follow it.
 *
 * So: a recipe per material, painted at load (render/BlockTextures.js) into a
 * 32×32 tile that multiplies the block's colour. The recipes are drawn from
 * life, the way the cobblestone first was from a photo of a cobbled street:
 * what a brick wall, a plank floor or a birch trunk actually has in it — the
 * mortar, the seams, the grain, the warm and cool stones, the moss in the
 * cracks — written down as a few numbers each.
 *
 * Colour lives in the tile now, not only shading. Every recipe paints in
 * multipliers of the block's own colour, so a tint of [1.1, 1, 0.85] is "a
 * warmer fleck of this", and the tile is then evened out so that its average
 * *is* the registry colour (see BlockTextures' normalise). That is what keeps
 * one palette in charge: the far hills, the map, a slab and a bag icon all use
 * the plain registry colour and still match the textured block, because that
 * colour is what the texture averages to.
 *
 * How to read a recipe (all lengths in tile pixels, 32 to a block):
 *
 *   depth     how dark the darkest marks go, 0..1 off the block's colour
 *   mottle    broad, soft unevenness, 0..1 — the thing that stops a face reading as paint
 *   hue       broad patches swinging warmer and cooler, 0..1
 *   marks     scattered flecks, coloured from `flecks` (multipliers of the block colour)
 *   speck     a fine grain over everything
 *   cracks    short wandering cracks, a lit lip above each
 *   edge      a bevel round the block: dark outer line, lit top-left
 *   blades    grass: short upright blades, some sunlit, some in shade
 *   fringe    a grass side: dirt (`under`, a block id) with the turf hanging over the top
 *   pebbles   gravel: little stones packed edge to edge, N to a row
 *   furrows   tilled soil, a ridge every N pixels
 *   ripples   sand: wind ripples, N to a tile
 *   litter    fallen leaves and twigs, N of them
 *   clumps    moss: soft cushions, lit on top
 *   strata    clay: faint layers
 *   cobbles   round stones of mixed sizes in dark gaps, N across for the big ones
 *   lines     'ashlar' (big cut blocks), 'planks' (boards)
 *   bark      N furrows wandering up a trunk (with `knots`); `birch` for white bark
 *   rings     growth rings round the middle, every N pixels — a log's end
 *   heart     the colour of the wood inside the bark, as a multiplier
 *   top       a recipe of its own for the top and bottom faces
 *   leaves    a canopy: N pointed leaves, `long` and `wide`, hanging over one another;
 *             `blossom` flowers of `petals` over them, `deep` the dark behind, `open` how gappy
 *   plate     a metal block: bevelled plate with a brushed face and a sheen
 *   band      gold trim: rails top and bottom, a groove and studs between
 *   beams     timber framing: dark beams N pixels wide round the edge and across
 *   stripes   cloth in upright stripes this many pixels wide, `dye` and `plain` in turn
 *   setts     calçada: little stones about N pixels across, `joint` between them
 *   wave      a band of dark setts swinging across the tile, the calçada's wave
 *   facets    obsidian, amethyst: glassy fractured faces with a `sheen` on them
 *   ore       N of the clods turned to metal of the colour `gem`; with `nugget`
 *             (a multiplier) N round spots, for mushroom caps
 *   lump      one lump of this colour set in the face: amber in a trunk
 *   clods     chunks, the hand every rough block is drawn in (see BlockTextures.clods)
 *   laid      the same for courses of brick and cut stone
 *   crust     lava: dark crust plates with glowing cracks between
 *   frame     glass: a thin frame and streaks of reflection
 *   bump      how much depth it has, lit by the sun as it moves (0 = flat)
 *   lift      what the tile averages to; 1 unless it is a face that should
 *             not follow the block colour (a log's light cut end on dark bark)
 *   gaps, bite, holes   real holes, corners taken off, light through them (`leaves` makes its own holes: `open`)
 */

// (above) and UNDER-4's two:
//   rim       a metal rim `width` pixels wide in `color`; `plate` a square plate in the middle
//   books     a bookcase: the spines' colours, `wood` the case, `secret` one book of its own colour

/** Warm and cool flecks for grey stone: river-stone browns, slate blues, a little rust. */
const STONE_FLECKS = [[1.08, 1.0, 0.88], [0.9, 0.96, 1.08], [1.1, 1.04, 0.95], [0.82, 0.82, 0.86]];
const EARTH_FLECKS = [[0.72, 0.64, 0.58], [1.12, 1.04, 0.92], [0.9, 0.86, 0.95], [1.05, 0.92, 0.8]];

export const TEXTURES = {
  grass:     { marks: 20, flecks: [[1.1, 1.06, 0.86], [0.86, 1, 0.98]], depth: 0.3, mottle: 0.12, speck: 0.05,
               fringe: { under: 2, turf: 6 },
               // Softer, and scattered with tiny blooms (the storybook palette,
               // config/palette.js): pink, lilac and butter where the old
               // turf had acid yellow-green flecks.
               // Hytale's way (asked for directly, with a picture): clean
               // tufts in two or three tones, no grain, and a few tiny
               // flowers in pink, lilac, white and butter.
               top: { tufts: 54, flowers: 3, bloom: [[1.5, 1.05, 1.3], [1.25, 1.15, 1.55], [1.45, 1.42, 1.38], [1.5, 1.35, 0.85]], depth: 0.22 } },
  moss:      { clumps: 18, marks: 24, flecks: [[1.15, 1.12, 0.7], [0.82, 0.95, 0.9]], depth: 0.34, mottle: 0.14, speck: 0.06 },
  litter:    { litter: 70, marks: 30, flecks: EARTH_FLECKS, depth: 0.38, mottle: 0.14, speck: 0.08 },
  // Chunky clods with a lit upper edge and a few pebbles, in place of a
  // field of flecks (asked for directly: dirt is next after the grass).
  // The owner's favourite, and the pattern for every rough block below.
  dirt:      { clods: 8, stones: 3, depth: 0.24, mottle: 0.06, hue: 0.2, bump: 0.3, lean: 1 },
  farmland:  { furrows: 8, marks: 30, flecks: EARTH_FLECKS, depth: 0.42, mottle: 0.1, speck: 0.08 },
  // Low, soft lumps with hardly a crack, and a shell or two ("Sand texture
  // needs to have less noise").
  sand: { clods: 6, clodRows: 9, crack: 0.4, sealed: 0.85, stones: 2, pebble: [[0, 0, 1.08], [1, 0, 1.04], [0, -1, 0.93]], tints: 0.3, depth: 0.1, hue: 0.03, bump: 0.12, rampStep: 0.025 },
  gravel: { clods: 8, crack: 0.9, sealed: 0.05, lip: 2, tints: 0.4, depth: 0.32, bump: 0.35 },
  clay: { clods: 5, clodRows: 8, crack: 0.5, sealed: 0.7, tints: 0.4, depth: 0.14, bump: 0.2, rampStep: 0.03 },
  stone: { clods: 5, clodRows: 6, crack: 0.8, sealed: 0.62, lip: 2, tints: 0.2, depth: 0.19, bump: 0.3, rampStep: 0.035 },
  // Round stones in dark gaps. It was the very first cobblestone until the owner asked for the dirt's hand here too.
  cobble: { cobbles: 5, tints: 0.25, depth: 0.3, bump: 0.55 },
  brick: { laid: { course: 8, block: 16 }, tints: 0.6, depth: 0.34, bump: 0.4 },
  // Calm slabs. Veins repeated as a diagonal scratch on every block of a wall.
  marble:    { clods: 3, crack: 0.25, sealed: 0.92, tints: 0.12, edge: 0.05, depth: 0.09, rampStep: 0.02 },
  // Phase 7a. Gold trim: a framed band with a groove through it. Timber:
  // plaster between dark beams (`beams` wide), the beams tinted brown.
  // Backlog batch 2: gold "looks like wood" — so gold shines (`shine`, the
  // whole face; `glints`, bright flecks; see BlockTextures.finish).
  // Still read as wood after that (reported again): the band's rails and
  // groove are plank lines. It's cast in the dirt's hand now, like gold itself.
  trim: { clods: 4, crack: 0.5, sealed: 0.9, lip: 1.6, tints: 0.2, edge: 0.13, depth: 0.14, bump: 0.25, rampStep: 0.035, shine: 0.3 },
  timber:    { beams: 4, beamTint: [0.42, 0.3, 0.2], marks: 14, flecks: [[0.94, 0.92, 0.88]], depth: 0.12, mottle: 0.05, cracks: 1, bump: 0.5 },
  // Playtest, P9: calçada portuguesa — setts of limestone in mortar, and
  // the wave of dark basalt through it.
  calcada:      { setts: 5, joint: [0.62, 0.6, 0.57], depth: 0.3, speck: 0.03, bump: 0.6 },
  calcada_wave: { setts: 5, joint: [0.62, 0.6, 0.57], wave: true, depth: 0.3, speck: 0.03, bump: 0.6 },
  snow:      { mottle: 0.05, marks: 18, flecks: [[0.9, 0.94, 1.0], [1.04, 1.04, 1.04]], depth: 0.06, speck: 0.02 },
  planks:    { lines: 'planks', marks: 4, flecks: [[0.8, 0.7, 0.62]], depth: 0.3, bump: 0.35 },
  // Requested directly: "the wood trunk has similar texture as the planks,
  // we should change it to wooden logs texture." Bark up the sides —
  // wandering furrows, a crack or two, a knot — and growth rings on the cut
  // ends (`top`, painted as a layer of its own), pale wood inside dark bark.
  // No knots any more, and shallower furrows (asked for directly: "it has
  // round forms that look artificial, can be simpler but with the kind of
  // depth there's turf").
  // Bark in clean vertical strips with dashes running up them, the
  // stylised way (asked for directly: "woods textures could be improved").
  log:       { strips: 1, dashes: 16, marks: 6, flecks: [[0.9, 0.96, 0.84], [1.1, 1.02, 0.9]], depth: 0.36, bump: 0.45,
               top: { rings: 3, heart: [1.6, 1.52, 1.4], depth: 0.25, speck: 0.04, lift: 0 } },
  // Requested directly: "Leaves block could have small holes in it like
  // trees have and be somehow more rounded instead of sharp cubes." Then:
  // "they do not look like leaves now". So: whole pointed leaves hanging over
  // one another, real holes where none covers (`open`), and `bite` takes the
  // corners off each face so a canopy's edge reads soft.
  leaf: { leaves: 64, long: 8, wide: 2.3, flecks: [[1.1, 1.06, 0.82], [1, 1, 1], [0.92, 0.98, 1.0], [1.05, 1.03, 0.9]], deep: [0.8, 0.94, 0.95], depth: 0.27, rampStep: 0.04, open: 0.5, bite: 2 },
  water:     { ripples: 2, mottle: 0.08, depth: 0.08, speck: 0.02 },
  pane:      { frame: 2, depth: 0.22, speck: 0.01 },
  crystal:   { facets: 3, sheen: [1.3, 1.15, 1.4], depth: 0.3, speck: 0.02 },
  obsidian:  { facets: 3, sheen: [1.7, 1.25, 1.88], marks: 10, flecks: [[1.5, 1.2, 1.8]], depth: 0.4, speck: 0.03, bump: 0.3 },
  gold: { clods: 4, crack: 0.5, sealed: 0.85, lip: 1.6, tints: 0.2, edge: 0.09, depth: 0.16, bump: 0.25, rampStep: 0.035, shine: 0.3 },
  sprout:    { marks: 30, flecks: [[1.1, 1.08, 0.8]], depth: 0.3, mottle: 0.1 },
  seeds:     { marks: 30, depth: 0.28, mottle: 0.1 },
};

/**
 * Blocks that share a glyph (the mark drawn in the bag) but not a look. Dark
 * Stone is "stone" to the bag but is cut into blocks for a castle; Dark Brick
 * is laid like red brick; the ores are stone with metal in it.
 * Keyed by block name; each is a whole recipe, not a patch on the glyph's.
 */
// UNDER-4: the spines on a bookcase's shelves.
const SPINES = [0x7d3f3a, 0x3f5f78, 0x4f6b45, 0x8a6a3c, 0x6a4a72, 0x9a7a52, 0x44606a, 0x7a5236];
const CASE_TOP = { lines: 'planks', depth: 0.22, mottle: 0.05, bump: 0.3 };

export const BLOCK_TEXTURES = {
  // UNDER-4: stone chunks in a copper rim. `top` is the face that pushes: a copper plate.
  'Mover': { clods: 5, clodRows: 6, crack: 0.8, sealed: 0.6, lip: 2, tints: 0.25, depth: 0.22, bump: 0.35, rampStep: 0.035, rim: { width: 3, color: 0xb87c50 }, lift: 0,
    top: { clods: 5, clodRows: 6, crack: 0.8, sealed: 0.6, lip: 2, tints: 0.25, depth: 0.22, bump: 0.35, rampStep: 0.035, rim: { width: 3, color: 0xb87c50, plate: 8 }, lift: 0 } },
  'Bookcase': { books: SPINES, wood: 0xa9794a, bump: 0.4, rampStep: 0.04, lift: 0, top: CASE_TOP },
  'Secret Lever': { books: SPINES, wood: 0xa9794a, secret: 0xb8392f, bump: 0.4, rampStep: 0.04, lift: 0, top: CASE_TOP },
  'Storage Interface': { lines: 'planks', band: 4, marks: 4, depth: 0.26, bump: 0.35, shine: 0.2 },
  'Wash Tub': { lines: 'planks', band: 3, depth: 0.2, bump: 0.25,
    top: { ripples: 3, mottle: 0.04, depth: 0.12 } },
  // Keep the approved pale stone's quieter surface independent of rough rock.
  'White Stone': { clods: 5, clodRows: 6, crack: 0.8, sealed: 0.65, lip: 2, tints: 0.15, depth: 0.12, bump: 0.25, rampStep: 0.025 },
  // The Stone Kingdom. Four dark materials that used to read as one grey:
  // big cut blocks; small warm bricks;
  // glassy purple-black with a sheen; and black basalt setts.
  // Big cut stones, squared and coursed (#19) — the dark stone's ashlar in
  // pale grey, quieter.
  'Stone Brick': { laid: { course: 16, block: 32 }, tints: 0.25, depth: 0.24, bump: 0.35, rampStep: 0.035 },
  // Desert (#33): sandstone in thin wind-laid beds; its bricks in courses
  // with darker joints.
  'Sandstone': { clods: 4, clodRows: 7, crack: 0.6, sealed: 0.6, lip: 1.9, tints: 0.3, depth: 0.16, bump: 0.3, rampStep: 0.03 },
  'Sandstone Brick': { laid: { course: 8, block: 16 }, tints: 0.35, depth: 0.22, bump: 0.35, rampStep: 0.035 },
  // Stripped logs (#32): the bark off, the pale wood showing its grain —
  // faint furrows down the sides — and the rings on the ends.
  'Stripped Oak Log':   { bark: 3, marks: 8, flecks: [[1.06, 1.02, 0.94]], depth: 0.14, mottle: 0.05, speck: 0.02, bump: 0.25,
                          top: { rings: 3, heart: [1.16, 1.1, 1.02], depth: 0.22, speck: 0.03, lift: 0 } },
  'Stripped White Log': { bark: 3, marks: 6, flecks: [[0.96, 0.95, 0.92]], depth: 0.1, mottle: 0.04, speck: 0.02, bump: 0.2,
                          top: { rings: 3, heart: [0.96, 0.92, 0.84], depth: 0.18, speck: 0.03, lift: 0 } },
  'Stripped Dark Log':  { bark: 3, marks: 8, flecks: [[1.1, 1.04, 0.96]], depth: 0.18, mottle: 0.06, speck: 0.03, bump: 0.3,
                          top: { rings: 2.5, heart: [1.3, 1.22, 1.12], depth: 0.24, speck: 0.03, lift: 0 } },
  'Dark Stone': { laid: { course: 16, block: 32 }, tints: 0.2, depth: 0.32, bump: 0.4, rampStep: 0.05 },
  'Dark Brick': { laid: { course: 8, block: 16 }, tints: 0.5, depth: 0.36, bump: 0.45 },
  'Dark Calçada':  { setts: 5, joint: [1.85, 1.8, 1.72], depth: 0.3, speck: 0.03, bump: 0.6 },
  'Sky Marble':    { clods: 3, crack: 0.25, sealed: 0.92, tints: 0.2, edge: 0.05, depth: 0.09, rampStep: 0.02 },
  // Birch: white bark with dark dashes. Dark oak: deeper furrows.
  'White Log':     { bark: 4, birch: true, marks: 10, flecks: [[0.6, 0.6, 0.62]], depth: 0.5, speck: 0.03, bump: 0.3,
                     top: { rings: 3, heart: [1.04, 0.98, 0.86], depth: 0.2, speck: 0.03, lift: 0 } },
  'Dark Log':      { strips: 1, dashes: 20, marks: 6, flecks: [[0.86, 0.95, 0.82]], depth: 0.5, bump: 0.7,
                     top: { rings: 2.5, heart: [1.85, 1.7, 1.55], depth: 0.25, speck: 0.04, lift: 0 } },
  // PAST-1: the dark trunk with a lump of amber grown into it, in square chunks.
  'Amber Log':     { strips: 1, dashes: 20, marks: 6, flecks: [[0.86, 0.95, 0.82]], depth: 0.5, bump: 0.7, hide: 0x4e3646,
                     lump: [0xa8541c, 0xd07a22, 0xf09a2c, 0xffbc4a, 0xffe08c], lift: 0,
                     top: { rings: 2.5, heart: [1.85, 1.7, 1.55], depth: 0.25, speck: 0.04, hide: 0x4e3646, lift: 0 } },
  'Vault Plate':   { plate: 1, depth: 0.34, speck: 0.03, bump: 0.5, shine: 0.4, rim: { width: 3, color: 0x565e6b, plate: 0 } },
  'Diamond Block': { clods: 5, crack: 0.42, sealed: 0.8, lip: 2, tints: 0.4, depth: 0.22, bump: 0.3, rampStep: 0.045, shine: 0.3 },
  'Amber Block':   { clods: 5, crack: 0.4, sealed: 0.8, lip: 1.8, tints: 0.35, depth: 0.2, bump: 0.25, rampStep: 0.035, shine: 0.2 },
  'White Leaves': { leaves: 74, long: 7, wide: 2.1, flecks: [[1.02, 1.01, 0.98], [1, 1, 1], [0.97, 0.98, 1.0], [1.01, 1.02, 0.96]], deep: [0.95, 0.97, 0.97], depth: 0.12, rampStep: 0.03, open: 0.5, bite: 2 },
  'Pink Leaves': { leaves: 40, long: 7, wide: 2.3, flecks: [[1, 0.94, 0.97], [0.99, 0.9, 0.94], [1, 0.97, 0.98]], deep: [0.95, 0.82, 0.88], blossom: 40, petals: [[1.01, 1.07, 1.05], [1.01, 1.03, 1.02], [1, 0.98, 0.99]], heart: [1, 0.8, 0.82], depth: 0.13, rampStep: 0.03, open: 0.5, bite: 2 },
  'Dark Leaves': { leaves: 90, long: 8, wide: 1.6, flecks: [[1.1, 1.1, 0.85], [1, 1, 1], [0.92, 0.98, 1.02]], deep: [0.8, 0.94, 0.95], depth: 0.32, rampStep: 0.05, open: 0.45, bite: 2 },
  'Gold Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 14, gem: 0xcfa13e },
  'Iron Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 16, gem: 0xbd8f74 },
  'Diamond Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 12, gem: 0x62b4be },
  'Ruby Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 12, gem: 0xb0485c },
  'Amethyst Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 14, gem: 0x8560b4 },
  'Coal Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 17, gem: 0x4a4750 },
  'Copper Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 16, gem: 0xbd7348 },
  'Sunstone Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 12, gem: 0xdba844 },
  'Nightstone Ore': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 12, gem: 0x8a68d0 },
  'Lichen Stone': { clods: 8, sealed: 0.5, tints: 0.2, depth: 0.2, bump: 0.3, rampStep: 0.035, ore: 26, gem: 0x74f0cf },
  // A cabinet: boards between brass bands.
  'Storage Controller': { lines: 'planks', band: 4, marks: 6, flecks: [[0.8, 0.7, 0.62]], depth: 0.4, speck: 0.03, bump: 0.6, shine: 0.25 },
  // The Future (world/future.js): pale paving slabs, black tarmac with grit
  // in it, brushed steel, framed glass, and a screen's fine grid.
  'Pavement':      { lines: 'ashlar', mottle: 0.05, marks: 12, flecks: STONE_FLECKS, depth: 0.2, speck: 0.03, bump: 0.3 },
  'Asphalt':       { mottle: 0.08, marks: 70, flecks: [[1.5, 1.5, 1.5], [0.75, 0.75, 0.78]], depth: 0.2, speck: 0.08 },
  'Steel Panel':   { plate: 2, depth: 0.3, speck: 0.02, bump: 0.4, shine: 0.5, glints: 2 },
  'Maglev Rail':   { plate: 1, depth: 0.4, speck: 0.02, bump: 0.5, shine: 0.6, glints: 2 },
  'Lit Window':    { frame: 2, depth: 0.16, speck: 0.01 },
  // A rival's standard (world/rivals.js): gold cloth in a dark frame.
  'War Standard':  { frame: 3, mottle: 0.1, depth: 0.3, speck: 0.02, shine: 0.4, glints: 4 },
  // Neon: a glass tube's bright core in a thin frame; the lamp, frosted.
  'Neon Pink':     { frame: 1, mottle: 0.06, depth: 0.12, speck: 0.01 },
  'Neon Cyan':     { frame: 1, mottle: 0.06, depth: 0.12, speck: 0.01 },
  'Future Lamp':   { frame: 2, mottle: 0.04, depth: 0.14, speck: 0.02 },
  'Screen':        { frame: 1, mottle: 0.12, depth: 0.2, speck: 0.03 },
  'Lava':          { crust: 5, glow: [1.08, 1.75, 1.85], depth: 0.5, speck: 0.03 },
  'Flowing Lava':  { crust: 5, glow: [1.08, 1.75, 1.85], depth: 0.5, speck: 0.03 },
  // The storybook look (blocks.js, CAP_RED and on): mushroom caps in the dirt's hand, with pale
  // spots on them, a soft stem, and glass in pieces of colour in leading.
  'Red Mushroom Cap': { clods: 8, marks: 9, flecks: [[1.16, 2.5, 2.4]], mottle: 0.06, hue: 0.1, depth: 0.16, bump: 0.25, lean: 1 },
  'Pale Mushroom Cap': { clods: 8, marks: 9, flecks: [[1.09, 1.12, 1.16]], mottle: 0.06, hue: 0.1, depth: 0.16, bump: 0.25, lean: 1 },
  'Lilac Mushroom Cap': { clods: 8, marks: 9, flecks: [[1.4, 1.7, 1.16]], mottle: 0.06, hue: 0.1, depth: 0.16, bump: 0.25, lean: 1 },
  // PLAY-18: the caps' pale speckle on cream, no red.
  'Mushroom Plaster':   { ore: 5, nugget: [1.1, 1.14, 1.2], mottle: 0.07, depth: 0.14, speck: 0.02, bump: 0.2 },
  'Mushroom Stem':      { strata: 3, marks: 10, flecks: [[0.94, 0.9, 0.86]], depth: 0.1, mottle: 0.05, speck: 0.02, bump: 0.2 },
  'Stained Glass':      { frame: 2, marks: 40, flecks: [[1.3, 0.62, 0.7], [0.6, 0.9, 1.45], [1.2, 1.2, 0.5], [0.7, 1.3, 0.8]], mottle: 0.25, depth: 0.3, speck: 0.01 },
  // LAND-2, the big countries (config/wildLand.js): the turf's hand on dry grass, the dirt's on red earth,
  // and granite speckled dark, pale and pink.
  'Golden Turf':   { marks: 20, flecks: [[1.08, 1.04, 0.9], [0.92, 0.98, 0.94]], depth: 0.3, mottle: 0.12, speck: 0.05, fringe: { under: 740, turf: 11 },
    top: { tufts: 58, flowers: 2, bloom: [[1.14, 1.16, 1.3], [1.1, 1.04, 0.8]], depth: 0.24 } },
  'Red Earth':     { clods: 8, stones: 4, depth: 0.24, mottle: 0.06, hue: 0.16, bump: 0.3, lean: 1 },
  'Granite':       { clods: 4, clodRows: 5, crack: 0.7, sealed: 0.7, lip: 2, tints: 0.2, marks: 46, flecks: [[0.7, 0.7, 0.74], [1.12, 1.12, 1.1], [1.08, 0.97, 0.94], [0.84, 0.84, 0.88]], depth: 0.18, bump: 0.3, rampStep: 0.035 },
  'Mossy Granite': { marks: 24, flecks: [[1.15, 1.12, 0.7], [0.82, 0.95, 0.9]], depth: 0.34, mottle: 0.14, speck: 0.06, clumps: 18, fringe: { under: 741, turf: 11 },
    top: { clumps: 18, marks: 24, flecks: [[1.15, 1.12, 0.7], [0.82, 0.95, 0.9]], depth: 0.34, mottle: 0.14, speck: 0.06 } },
  'Ochre Limestone': { clods: 4, clodRows: 8, crack: 0.65, sealed: 0.55, lip: 2, tints: 0.3, depth: 0.17, hue: 0.08, bump: 0.3, rampStep: 0.03 },
  // The bark is cut away as high as a person reaches, and what is under it is smooth and red.
  'Harvested Cork Oak': { bark: 3, marks: 8, flecks: [[1.1, 0.94, 0.88], [0.86, 0.9, 0.94]], depth: 0.16, mottle: 0.07, speck: 0.02, bump: 0.25,
    top: { rings: 3, heart: [1.45, 1.75, 1.9], depth: 0.22, speck: 0.03, lift: 0 } },
  'Cork Bark':     { strips: 1, dashes: 34, marks: 14, flecks: [[0.86, 0.9, 0.92], [1.12, 1.06, 0.96]], depth: 0.46, bump: 0.7,
    top: { rings: 3, heart: [1.3, 1.2, 1.05], depth: 0.25, speck: 0.04, lift: 0 } },
  'Pine Log':      { strips: 1, dashes: 26, marks: 14, flecks: [[1.16, 0.98, 0.84], [0.84, 0.86, 0.9]], depth: 0.4, bump: 0.6,
    top: { rings: 3, heart: [1.5, 1.6, 1.6], depth: 0.25, speck: 0.04, lift: 0 } },
  'Cork Oak Leaves': { leaves: 84, long: 6, wide: 2.1, flecks: [[1.08, 1.05, 0.86], [1, 1, 1], [0.94, 0.98, 1]], deep: [0.8, 0.92, 0.95], depth: 0.3, rampStep: 0.045, open: 0.5, bite: 2 },
  'Olive Leaves':  { leaves: 80, long: 8, wide: 1.4, flecks: [[1.06, 1.06, 1.02], [1, 1, 1], [0.9, 0.96, 0.9]], deep: [0.76, 0.86, 0.82], depth: 0.26, rampStep: 0.04, open: 0.62, bite: 2 },
  'Pine Needles':  { leaves: 120, long: 9, wide: 1.1, flecks: [[1.05, 1.04, 0.92], [1, 1, 1], [0.9, 0.97, 1.02]], deep: [0.78, 0.92, 0.95], depth: 0.32, rampStep: 0.05, open: 0.5, bite: 2 },
  'Palm Log':      { strata: 7, marks: 20, flecks: [[0.84, 0.86, 0.9], [1.12, 1.06, 0.96]], depth: 0.17, mottle: 0.08, speck: 0.04, bump: 0.5,
    top: { rings: 2, heart: [1.25, 1.2, 1.1], depth: 0.22, speck: 0.05, lift: 0 } },
  'Palm Fronds':   { leaves: 70, long: 12, wide: 1.5, flecks: [[1.1, 1.06, 0.82], [1, 1, 1], [0.92, 0.98, 0.94]], deep: [0.76, 0.9, 0.86], depth: 0.32, rampStep: 0.05, open: 0.6, bite: 2 },
  'Willow Leaves': { leaves: 96, long: 10, wide: 1.2, flecks: [[1.08, 1.05, 0.86], [1, 1, 1], [0.93, 0.98, 0.92]], deep: [0.78, 0.9, 0.84], depth: 0.28, rampStep: 0.045, open: 0.62, bite: 2 },
  'Russet Leaves': { leaves: 84, long: 6, wide: 2.1, flecks: [[1.12, 1.1, 0.8], [1, 1, 1], [1.02, 0.84, 0.82]], deep: [0.82, 0.78, 0.8], depth: 0.3, rampStep: 0.045, open: 0.5, bite: 2 },
  // LAND-3, the wonders: the dirt's hand again, in the spring's own colours, and gills in fine folds.
  'Spring Stone':  { clods: 8, stones: 2, depth: 0.12, mottle: 0.05, hue: 0.1, bump: 0.25, lean: 1 },
  'Green Spring Stone':  { clods: 8, stones: 3, depth: 0.2, mottle: 0.07, hue: 0.2, bump: 0.25, lean: 1 },
  'Yellow Spring Stone': { clods: 8, stones: 3, depth: 0.2, mottle: 0.07, hue: 0.2, bump: 0.25, lean: 1 },
  'Orange Spring Stone': { clods: 8, stones: 3, depth: 0.22, mottle: 0.07, hue: 0.2, bump: 0.25, lean: 1 },
  'Rust Spring Stone':   { clods: 8, stones: 3, depth: 0.24, mottle: 0.07, hue: 0.2, bump: 0.25, lean: 1 },
  'Glowing Gills':       { strips: 1, dashes: 30, marks: 10, flecks: [[1.08, 1.04, 1], [0.86, 0.94, 0.95]], depth: 0.3, bump: 0.3 },
  'Glowing Gills Heart': { strips: 1, dashes: 30, marks: 10, flecks: [[1.08, 1.04, 1], [0.86, 0.94, 0.95]], depth: 0.3, bump: 0.3 },
  // AGE-6: the fair's tents: woven stripes, eight pixels each, a darker thread at each seam.
  'Red Tent Cloth':  { stripes: 8, dye: [0.93, 0.44, 0.4], plain: [1.1, 1.6, 1.62], depth: 0.1, speck: 0.03, bump: 0.12 },
  'Blue Tent Cloth': { stripes: 8, dye: [0.42, 0.72, 1.0], plain: [1.58, 1.32, 1.06], depth: 0.1, speck: 0.03, bump: 0.12 },
  'Dark Moss':     { clumps: 18, marks: 24, flecks: [[1.12, 1.1, 0.8], [0.8, 0.92, 0.9]], depth: 0.36, mottle: 0.14, speck: 0.06 },
};

/**
 * The recipe for a material, or null when it should stay perfectly flat. Keyed
 * by the block's glyph, or its own `texture` when its icon and its surface
 * differ (Gold Ore: the gold icon, but rock with flecks in it).
 */
export function textureFor(glyph) {
  return TEXTURES[glyph] ?? null;
}

/** The recipe a particular block is painted with: its own if it has one, else its glyph's. */
export function blockTexture(spec) {
  if (!spec) return null;
  return BLOCK_TEXTURES[spec.en ?? spec.name] ?? textureFor(spec.glyph);
}

/**
 * How far past the block's colour a tile can reach, as a multiple.
 *
 * Tiles are bytes, so a tile that could only darken would top out at the
 * block's colour — and then light mortar on red brick, pale wood inside dark
 * bark or a glowing crack in lava could not be painted at all. So a byte of
 * 255 means four times the colour, 64 means the colour itself, and the block
 * shader multiplies by this to undo it.
 */
export const TILE_SCALE = 4;
