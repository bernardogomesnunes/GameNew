import { plantMeshOf } from './plantMesh.js';
import { LEAF_IDS, TRUNK_IDS, PLANT_AT } from '../config/wildLand.js';
import * as THREE from 'three';
import { blockTextureArray, layerFor, topLayerFor, TILE_SIZE } from '../render/BlockTextures.js';
import { withHeightFog } from '../render/atmosphere.js';
import { DEPTHS_SHOWN, FALLS, LIES, RUNS, SHORE_E, SHORE_N, SHORE_S, SHORE_W, WATER_DIP, waterColor, waterMaterial } from '../render/WaterLook.js';
import {
  BLOCKS_BY_ID, AIR, isTransparent, shapeOf, facingOf, isWater, isFlowing, waterLevel, isLava, isLavaFlow, lavaLevel, LAVA,
  roofPart, roofStyle, doorPart, endAxisOf, pushOf, ID_COUNT,
} from '../config/blocks.js';
import { boxesFor, fenceBoxes, fenceStubs, rugBoxes, railBoxes, railCurve, wallBoxes, pillarBoxes, chimneyBoxes, pathBoxes, pathCornerGaps, windowBoxes, turn, boxColor } from './propShapes.js';
import { SLOPE_KIND, cornerOf, slopeGeometry, orient } from './slopes.js';
import { textureFor, blockTexture, TILE_SCALE } from '../config/textures.js';
import { CHUNK_SIZE } from './World.js';
import { floatingAt, floatingOver } from './skyPlains.js';

const SOLID_SENTINEL = -1; // below the world: never draw a face against it

// Directional shading baked into vertex colours. Flat-lit voxels read as mush
// without it, and it costs nothing at runtime.
const SHADE = { px: 0.86, nx: 0.86, py: 1.0, ny: 0.6, pz: 0.94, nz: 0.94 };
/**
 * Stairs' own, harder shade: reported directly, "the difference between
 * faces is very minimal" — with the ordinary shade a run of stairs read as
 * one smooth ramp. The treads catch the light, the risers fall into shade,
 * and each step down is a little darker than the one above it, so every
 * step stands out from the next.
 */
export const STAIR_SHADE = { py: 1.06, ny: 0.55, px: 0.66, pz: 0.74 };
export const STAIR_STEP_TONE = [0.86, 0.93, 1];

/*
 * Per-id lookups for the mesher's inner loop, which runs a few hundred
 * thousand times a chunk — a Map lookup per cell there was most of the cost
 * of building one. Sized to the ids in use (blocks.js ID_COUNT).
 */
const IDS = ID_COUNT;
const IS_CUBE = new Uint8Array(IDS);
const IS_TRANSPARENT = new Uint8Array(IDS);
for (let id = 0; id < IDS; id++) {
  IS_CUBE[id] = shapeOf(id) === 'cube' ? 1 : 0;
  IS_TRANSPARENT[id] = isTransparent(id) ? 1 : 0;
}
// The padded copy of a chunk the sweep reads: CHUNK_SIZE plus a one-block
// border each side, laid out x fastest, then z, then y.
const PAD = CHUNK_SIZE + 2;
// Cells light passes through, for skyFill: anything but a solid opaque cube.
const OPEN = new Uint8Array(IDS);
for (let id = 0; id < IDS; id++) OPEN[id] = !IS_CUBE[id] || IS_TRANSPARENT[id] || id === AIR ? 1 : 0;
// What a fence or gate joins up with: another fence or gate, or a solid wall.
const JOINS_FENCE = new Uint8Array(IDS);
for (let id = 1; id < IDS; id++) {
  const shape = shapeOf(id);
  JOINS_FENCE[id] = shape === 'fence' || shape === 'gate' || shape === 'gate_open' || shape === 'wall'
    || (IS_CUBE[id] && !IS_TRANSPARENT[id]) ? 1 : 0;
}
/**
 * Walls join walls (and solid blocks); a fence or gate beside a wall runs its
 * rails into the wall's post instead (backlog batch 2: the two reaching out
 * to each other "and it's ugly"). FENCE_RAILS is the shape of those rails.
 */
const IS_WALL = new Uint8Array(IDS);
const FENCE_RAILS = new Array(IDS).fill(null);
for (let id = 1; id < IDS; id++) {
  const shape = shapeOf(id);
  IS_WALL[id] = shape === 'wall' ? 1 : 0;
  if (shape === 'fence' || shape === 'gate') FENCE_RAILS[id] = shape;
}
const JOINS_WALL = new Uint8Array(IDS);
for (let id = 1; id < IDS; id++) JOINS_WALL[id] = JOINS_FENCE[id] && !FENCE_RAILS[id] && shapeOf(id) !== 'gate_open' ? 1 : 0;
/** Pillars, which stack into one column (see propShapes' pillarBoxes). */
const IS_PILLAR = new Uint8Array(IDS);
for (const id of BLOCKS_BY_ID.keys()) IS_PILLAR[id] = shapeOf(id) === 'pillar' ? 1 : 0;
/** Chimneys, which stack into one flue (see propShapes' chimneyBoxes). */
const IS_CHIMNEY = new Uint8Array(IDS);
for (const id of BLOCKS_BY_ID.keys()) IS_CHIMNEY[id] = shapeOf(id) === 'chimney' ? 1 : 0;
/**
 * Leaves, and anything else with holes in its texture: a face beside one is
 * drawn even though a solid block stands there, because you can see it
 * through the holes — the next leaf in, or the trunk inside the canopy.
 */
const CUTOUT = new Uint8Array(IDS);
for (const [id, b] of BLOCKS_BY_ID) {
  const t = textureFor(b.texture ?? b.glyph);
  CUTOUT[id] = IS_CUBE[id] && t && (t.gaps || t.bite) ? 1 : 0;
}
/**
 * Turf with something on top of it is drawn as the earth under its grass.
 * Reported with a picture: two turf blocks stacked, and the lower one's
 * sides still had the grass hanging over their top edge, under the block
 * sitting on it. Grass doesn't grow in the dark, so a grass-sided block
 * (one whose texture has a `fringe`) with a solid block over it draws
 * every face as its `under` block — dirt — and goes back to grass the
 * moment that block is taken off.
 */
const COVERED_AS = new Uint16Array(IDS);
for (const [id, b] of BLOCKS_BY_ID) {
  const t = blockTexture(b);
  if (IS_CUBE[id] && t?.fringe?.under) COVERED_AS[id] = t.fringe.under;
}
/** Whether a cell's contents stop grass growing under it: a whole, solid block. */
function covers(id) {
  return id === SOLID_SENTINEL || (id > 0 && IS_CUBE[id] && !IS_TRANSPARENT[id] && !CUTOUT[id]);
}

/** Rugs, which run into each other (see propShapes' rugBoxes). */
const IS_RUG = new Uint8Array(IDS);
for (const id of BLOCKS_BY_ID.keys()) IS_RUG[id] = shapeOf(id) === 'rug' ? 1 : 0;
/** Rail, which runs on into the rail beside it, level or a step up or down (see propShapes' railBoxes). */
const IS_RAIL = new Uint8Array(IDS);
for (const id of BLOCKS_BY_ID.keys()) IS_RAIL[id] = shapeOf(id) === 'rail' ? 1 : 0;
/** Which sides the rail at `idx` of a padded copy runs on into: rail beside it, level or a step up or down. */
function railJoins(vol, idx) {
  const P2 = PAD * PAD;
  const at = (o) => IS_RAIL[vol[idx + o]] | IS_RAIL[vol[idx + o + P2]] | IS_RAIL[vol[idx + o - P2]];
  const joins = { px: at(1), nx: at(-1), pz: at(PAD), nz: at(-PAD) };
  // A straight run with the next rail a step up is a ramp.
  if ((joins.px || joins.nx) && (joins.pz || joins.nz)) return joins;
  for (const [side, o] of RAIL_SIDES) if (!IS_RAIL[vol[idx + o]] && IS_RAIL[vol[idx + o + P2]]) return { ...joins, up: side };
  return joins;
}
const RAIL_SIDES = [['px', 1], ['nx', -1], ['pz', PAD], ['nz', -PAD]];
/**
 * Shaped blocks drawn in another block's texture rather than a flat colour:
 * a stone slab or stair in stone's, a plank one in planks' (blocks.js `tex`).
 */
const TEX_FROM = new Uint16Array(IDS);
for (const [id, b] of BLOCKS_BY_ID) if (b.tex) TEX_FROM[id] = b.tex;
/** Paths, which run into each other and round off where they stop (see propShapes' pathBoxes). */
const IS_PATH = new Uint8Array(IDS);
for (const id of BLOCKS_BY_ID.keys()) IS_PATH[id] = shapeOf(id) === 'path' ? 1 : 0;
/** Stairs and roof tiles, which turn corners with each other (see world/slopes.js). */
const SLOPE = new Uint8Array(IDS);
const SLOPED = new Uint8Array(IDS);
for (const id of BLOCKS_BY_ID.keys()) {
  const shape = shapeOf(id);
  SLOPE[id] = SLOPE_KIND[shape] ?? 0;
  SLOPED[id] = shape === 'stair' || shape.startsWith('roof') ? 1 : 0;
}
/** Quarter-turns a stair, chair or door is drawn at. */
const FACING = new Uint8Array(IDS);
for (const id of BLOCKS_BY_ID.keys()) FACING[id] = facingOf(id);
/** Doors, by part: 1 for a bottom half, 2 for a top — see doorMirrored. */
const DOOR_HALF = new Uint8Array(IDS);
for (let id = 0; id < IDS; id++) { const d = doorPart(id); if (d) DOOR_HALF[id] = d.top ? 2 : 1; }
/**
 * The way to a door's hinge side, by its facing: a shut door is drawn hinged
 * at x = 0, and `turn` takes a direction (dx, dz) to (-dz, dx) each quarter.
 */
const HINGE_STEP = [[-1, 0], [0, -1], [1, 0], [0, 1]];
/**
 * Whether a door is drawn the other way round: hinged on its far side.
 * Asked for directly: "When 2 doors are next to each other we should have
 * them open each from their side, leaving the middle open." A door whose
 * hinge side has another door beside it facing the same way is the right
 * half of a pair, so it hinges on its outer edge — and the two swing open
 * away from each other.
 */
export function doorMirrored(id, neighbourOnHingeSide) {
  if (!DOOR_HALF[id]) return false;
  const n = neighbourOnHingeSide;
  return n > 0 && DOOR_HALF[n] === DOOR_HALF[id] && FACING[n] === FACING[id];
}
/** A door's boxes mirrored across its own width (local x), before it is turned. */
function mirrorX(boxes) {
  return boxes.map((b) => ({ ...b, minX: 1 - b.maxX, maxX: 1 - b.minX }));
}
// Water of any kind, flowing water, and the still water flowing water is
// drawn with — see emitFlowingWater.
const IS_WATER = new Uint8Array(IDS);
const IS_FLOWING = new Uint8Array(IDS);
for (let id = 1; id < IDS; id++) {
  IS_WATER[id] = isWater(id) ? 1 : 0;
  IS_FLOWING[id] = isFlowing(id) ? 1 : 0;
}
const STILL_WATER = 11;
/** How high flowing water stands in its cell, by level 1..7. */
const flowHeight = (level) => 0.1 + level * 0.11;
/** The same for lava, which runs thicker and shorter: level 1..3. */
const IS_LAVA = new Uint8Array(IDS);
const IS_LAVA_FLOW = new Uint8Array(IDS);
for (let id = 1; id < IDS; id++) {
  IS_LAVA[id] = isLava(id) ? 1 : 0;
  IS_LAVA_FLOW[id] = isLavaFlow(id) ? 1 : 0;
}
/** Each fluid's cells, running cells, how high a running cell stands, and the source it's drawn as. */
const FLUIDS = [
  { any: IS_WATER, flow: IS_FLOWING, height: (id) => flowHeight(waterLevel(id)), still: STILL_WATER, rest: 1 - WATER_DIP },
  { any: IS_LAVA, flow: IS_LAVA_FLOW, height: (id) => 0.25 + lavaLevel(id) * 0.2, still: LAVA, rest: 1 },
];
// A face in the mask is its block id in the low ID_BITS bits, then flags.
const ID_BITS = 12;
const ID_MASK = (1 << ID_BITS) - 1;
/*
 * A water face has no shade in its corners; those eight bits say how it looks
 * (render/WaterLook.js): which sides of a top face are shore, how deep it is
 * there, and whether a side face ends at the surface.
 */
const WATER_DEEP = 4, WATER_TOP = 1 << 7;
/** Where a river steps down: how far a fall is looked for, how high the water stands on the edge, how far the fall leans out. */
const FALL_SEEN = 40, LIP = 0.1, LEAN = 0.08;
/** The eight cells round one, in the padded copy. */
const ROUND = [1, -1, PAD, -PAD, PAD + 1, PAD - 1, 1 - PAD, -1 - PAD];
// A mask bit marking a face that looks into a sealed cave.
const DEEP = 1 << ID_BITS;
/** Mask flag: a leaf face open to the air — drawn on its own (playtest, P2). */
const EXPOSED = DEEP << 1;
const PAD_STRIDE = [1, PAD * PAD, PAD];

/*
 * Shadow where blocks meet (ambient occlusion). Reported directly: the game
 * "looks dull and old", and nothing darkened where blocks meet — no shadow in
 * a corner, under the eaves, where a wall stands on the ground — so every
 * wall read as a flat painted card. The classic voxel answer, baked into the
 * vertex colours so it costs nothing to draw: each corner of a face looks at
 * the three cells round it on the open side (the two beside it and the one
 * diagonally between them) and darkens by how many are filled. Two sides
 * filled is a full inner corner however the diagonal stands.
 *
 * Stored as how *occluded* a corner is, 0 (open) .. 3 (an inner corner), two
 * bits a corner, so a face with nothing round it carries zeros and merges
 * exactly as before. Greedy meshing only merges faces whose four corners
 * match, so a field stays one quad and only the strip along a wall splits.
 */
const AO_SHIFT = ID_BITS + 2;
/** Brightness at a corner by how occluded it is: open, one, two, an inner corner. */
export const AO_LIGHT = [1, 0.8, 0.66, 0.54];
/**
 * What casts that shadow: solid opaque cubes, and the shaped blocks that fill
 * most of their cell — stairs, roof tiles (so a wall darkens under its
 * eaves), slabs, pillars and walls. Furniture, fences and lanterns don't; a
 * shadow pooled round a chair leg reads as dirt. Indexed by id + 1, so the
 * below-the-world sentinel (-1) reads as nothing.
 */
const OCCLUDES = new Uint8Array(IDS + 1);
for (let id = 1; id < IDS; id++) {
  const shape = shapeOf(id);
  OCCLUDES[id + 1] = !OPEN[id] || SLOPED[id] || shape === 'slab' || shape === 'slab_top' || shape === 'pillar' || shape === 'chimney' || shape === 'path' || shape === 'wall' ? 1 : 0;
}

/**
 * How occluded one corner is, from its two side cells and the diagonal
 * between them (each 0 or 1): 0 open .. 3 an inner corner.
 */
export function cornerOcclusion(side1, side2, corner) {
  return side1 && side2 ? 3 : side1 + side2 + corner;
}

/**
 * Whether a quad should be split along its other diagonal. A quad is two
 * triangles, and the colour is blended across each one, so the diagonal it is
 * cut along decides which way a dark corner bleeds. Cut through the dark
 * corner, its shadow runs as a streak to the middle; cut across it, the
 * shadow stays a soft wedge in its own corner. So the cut joins whichever
 * pair of opposite corners is *less* occluded. Corners in u/v order: c00, c10,
 * c11, c01; the default cut runs c00 to c11.
 */
export function aoFlip(c00, c10, c11, c01) {
  return c10 + c01 < c00 + c11;
}

const materialCache = new Map();
const colorCache = new Map();

// Every opaque block type shares one material, because the block's colour is
// already baked into its vertices. That lets a whole chunk's opaque geometry go
// out as a single draw call instead of one per block type.
const OPAQUE_KEY = 'opaque';
// Every world material also takes the low mist (render/atmosphere.js).
const opaqueMaterial = withHeightFog(withBlockTextures(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true })));

/**
 * What a non-cube block (slab, stair, table, chair, rug) actually draws with
 * — untextured, unlike the terrain material above, since a handful of small
 * boxes per chunk doesn't carry the same "a whole floor is one draw call"
 * pressure that made baking texture tiles into the block material worth it.
 */
const propMaterial = withHeightFog(new THREE.MeshLambertMaterial({ vertexColors: true }));
// The lit parts of a prop — a lantern's glass, a chandelier's candles — are
// drawn at their own colour whatever light is on them, so they still glow in
// the dark of night.
const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
// Glass in a prop — a framed window's pane, a firefly lantern's case: seen
// through, drawn after everything solid.
const paneMaterial = withHeightFog(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false }));
/** A box's own colour (an iron frame on a lantern), or the block's. */
const hexColor = new Map();
function colorOfHex(hex) {
  let c = hexColor.get(hex);
  if (!c) {
    const t = new THREE.Color(hex);
    c = { r: t.r, g: t.g, b: t.b };
    hexColor.set(hex, c);
  }
  return c;
}

const GLOWS = new Uint8Array(ID_COUNT);
for (const [id, b] of BLOCKS_BY_ID) if (b.glows) GLOWS[id] = 1;

function bufferKeyFor(blockId) {
  return isTransparent(blockId) ? blockId : GLOWS[blockId] ? GLOW_KEY : OPAQUE_KEY;
}

/**
 * Teaches a stock Lambert material to read the layered texture.
 *
 * Three's own materials take one flat texture, and a flat texture cannot hold
 * twenty-three tiles that each have to repeat across a merged quad. So the
 * shader is patched: a `layer` attribute rides through to the fragment stage
 * and picks the slice, and `fract` on the UV does the tiling within it.
 *
 * A patch rather than a material of our own, because everything else Lambert
 * does — the lighting, the fog that sells the distance — is wanted exactly as
 * it is. A layer of -1 means a material with no recipe, and it is left alone.
 */
/**
 * How strong the surface detail is drawn (owner, 23 December: "most textures
 * have a weird depth"). Uniforms, shared by every block material, so a tool
 * can turn them while the game runs.
 *
 *   bump    how far a texel's slope tilts the surface. It was 1.6, enough to
 *           turn a painted leaf edge into a chip of rock.
 *   detail  how much of a tile's light and dark is kept, up close and far off:
 *           a wall across the valley is a clean field of colour, not a grid.
 *   patch   how much broad patches of land, many blocks wide, lean lighter,
 *           darker, warmer and cooler. This is what joins one tile to the next.
 */
export const BLOCK_LOOK = {
  bump: { value: 0.75 },
  detail: { value: new THREE.Vector2(0.82, 0.4) },
  patchTone: { value: 0.075 },
};
/** Metal: how tight the highlight is, how bright, and the lift side-on. */
const SHINE_POWER = 14, SHINE_SPEC = 1.2, SHINE_LIFT = 0.32;

/**
 * The wind in the leaves (asked for: Hytale as inspiration, whose first art
 * pillar is a world in constant motion). Every leaf face sways a little, by
 * where it is in the world, so neighbouring leaves move together and the
 * canopy ripples rather than shivers. Game advances `value` each frame.
 */
export const WIND = { value: 0 };
/** How far a leaf sways, in blocks. */
const SWAY = 0.045;
/** How far a leaf block's corners are pushed about, in blocks, end to end. */
const RUFFLE = 0.5;

function withBlockTextures(mat) {
  const { texture, bumps } = blockTextureArray();
  if (!texture) return mat;
  const leafLayers = [...new Set(LEAF_IDS.flatMap((id) => [layerFor(id), topLayerFor(id)]))].filter((l) => l != null && l >= 0);
  const isLeaf = leafLayers.length ? leafLayers.map((l) => `abs( layer - ${l.toFixed(1)} ) < 0.5`).join(' || ') : 'false';
  // Ground with no direction to it: each block's tile is turned over by where
  // it lies, so a meadow is not one tile stamped in rows (the grid the owner saw).
  const STREWN = new Set(['Turf', 'Ground', 'Fern Turf', 'Moss', 'Dark Moss', 'Golden Turf', 'Red Earth', 'Mossy Granite', 'Forest Floor', 'Jungle Floor', 'Snow', 'Silt']);
  const strewn = [...new Set([...BLOCKS_BY_ID.values()].filter((b) => STREWN.has(b.en ?? b.name)).map((b) => topLayerFor(b.id) ?? layerFor(b.id)))].filter((l) => l != null && l >= 0);
  const isStrewn = strewn.length ? strewn.map((l) => `abs( vLayer - ${l.toFixed(1)} ) < 0.5`).join(' || ') : 'false';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.blockTiles = { value: texture };
    shader.uniforms.blockBumps = { value: bumps };
    shader.uniforms.wind = WIND;
    shader.uniforms.lookBump = BLOCK_LOOK.bump;
    shader.uniforms.lookDetail = BLOCK_LOOK.detail;
    shader.uniforms.lookPatch = BLOCK_LOOK.patchTone;
    // Our own attribute names and our own varyings. Three only declares `uv`
    // and `vMapUv` for a material that has a `map`, and this one deliberately
    // does not have one — the tiles are an array, which `map` cannot hold. The
    // first attempt leaned on those and the shader would not compile at all.
    shader.vertexShader = `
      attribute vec2 tileUv;
      attribute float layer;
      uniform float wind;
      varying vec2 vTileUv;
      varying float vLayer;
      ${shader.vertexShader}
    `.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vTileUv = tileUv;
      vLayer = layer;
      if ( ${isLeaf} ) {
        vec3 wp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
        // Every corner of the leaves is pushed out of its square by where it is
        // in the world, so blocks still meet but a crown has no straight
        // edges. No triangle is added for it.
        vec3 cn = mod( floor( wp + 0.5 ), 61.0 );
        vec3 push = fract( sin( vec3( dot( cn, vec3( 12.99, 78.23, 37.72 ) ), dot( cn, vec3( 39.35, 11.14, 83.16 ) ), dot( cn, vec3( 73.16, 52.24, 9.15 ) ) ) ) * 43758.5453 ) - 0.5;
        transformed += push * vec3( ${RUFFLE.toFixed(2)}, ${(RUFFLE * 0.8).toFixed(2)}, ${RUFFLE.toFixed(2)} );
        float t = wind * 1.3 + wp.x * 0.35 + wp.z * 0.27;
        transformed.x += ${SWAY.toFixed(3)} * sin( t ) + ${(SWAY * 0.4).toFixed(3)} * sin( t * 2.3 + wp.y );
        transformed.z += ${(SWAY * 0.7).toFixed(3)} * cos( t * 0.8 + wp.y * 0.5 );
      }
    `);
    // Injected after the vertex colour has been folded in, so the tile shades
    // the colour the block actually ended up — variation and all — rather than
    // the flat registry colour.
    shader.fragmentShader = `
      precision highp sampler2DArray;
      uniform sampler2DArray blockTiles;
      uniform sampler2DArray blockBumps;
      uniform float lookBump, lookPatch;
      uniform vec2 lookDetail;
      varying vec2 vTileUv;
      varying float vLayer;
      float landHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float landNoise( vec3 x ) {
        vec3 i = floor( x ), f = fract( x );
        f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( mix( landHash( i ), landHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( landHash( i + vec3( 0, 1, 0 ) ), landHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                    mix( mix( landHash( i + vec3( 0, 0, 1 ) ), landHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( landHash( i + vec3( 0, 1, 1 ) ), landHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
      }
      ${shader.fragmentShader}
    `.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float blockShine = 0.0;
      // A leaf lets light through and faces every way: lit half by the sky above it, whichever side of its block it is on.
      if (${isLeaf.replaceAll('layer', 'vLayer')}) normal = normalize(normal + 0.85 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      // Depth. Requested directly: cobblestone "can you give it some depth
      // or 3d texture like the tiles?" Real stones in the mesh would be
      // thousands of triangles on every cobbled wall and mountainside, so
      // the depth is in the light instead: each texel has a height (see
      // BlockTextures.packBumps) and the surface is tilted by its slope, so
      // a stone catches the sun on one side and falls into shade on the
      // other, and moves with the sun through the day. The slope is taken
      // texel to texel, not per screen pixel, so it is blocky like
      // everything else and doesn't crawl as you move.
      {
        // The face's own directions for the tile's across and up, from how
        // the position and the tile coordinates change over the screen.
        vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition);
        vec2 duv1 = dFdx(vTileUv), duv2 = dFdy(vTileUv);
        if (vLayer > -0.5) {
          vec2 uvT = tileAt;
          vec4 here = textureLod(blockBumps, vec3(uvT, vLayer), 0.0);
          blockShine = here.g;
          if (here.a > 0.5 && !strewn) {
            const float TEXEL = 1.0 / ${TILE_SIZE.toFixed(1)};
            // Fades out once a texel is smaller than a pixel, where per-texel
            // slopes would only sparkle.
            float fade = clamp(2.0 - max(length(duv1), length(duv2)) * ${TILE_SIZE.toFixed(1)}, 0.0, 1.0);
            float hx = (textureLod(blockBumps, vec3(uvT + vec2(TEXEL, 0.0), vLayer), 0.0).r
                     - textureLod(blockBumps, vec3(uvT - vec2(TEXEL, 0.0), vLayer), 0.0).r) * fade;
            float hy = (textureLod(blockBumps, vec3(uvT + vec2(0.0, TEXEL), vLayer), 0.0).r
                     - textureLod(blockBumps, vec3(uvT - vec2(0.0, TEXEL), vLayer), 0.0).r) * fade;
            vec3 N = normal;
            vec3 dp2perp = cross(dp2, N), dp1perp = cross(N, dp1);
            vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
            vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
            float invmax = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
            normal = normalize(N - (T * hx + B * hy) * invmax * lookBump);
          }
        }
      }
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 tileAt = fract(vTileUv);
      bool strewn = ${isStrewn}, leafy = ${isLeaf.replaceAll('layer', 'vLayer')};
      if (strewn) {
        vec2 cell = floor(vMistWorld.xz);
        float pick = landHash(vec3(cell.x * 1.7, 3.0, cell.y * 2.3)) * 8.0;
        if (mod(pick, 2.0) >= 1.0) tileAt.x = 1.0 - tileAt.x;
        if (mod(pick, 4.0) >= 2.0) tileAt.y = 1.0 - tileAt.y;
        if (pick >= 4.0) tileAt = tileAt.yx;
      }
      // The mip from the quad's own gradients: fract's jump would blur each seam.
      vec2 tileDx = dFdx(vTileUv), tileDy = dFdy(vTileUv);
      if (vLayer > -0.5) {
        vec4 tile = textureGrad(blockTiles, vec3(tileAt, vLayer), tileDx, tileDy);
        // A leaf's holes: nothing drawn there, so you see through.
        if (tile.a < 0.5) discard;
        // The last mip is the tile's average: draw nearer to it with distance.
        vec3 plain = textureLod(blockTiles, vec3(0.5, 0.5, vLayer), 9.0).rgb;
        float away = smoothstep(14.0, 80.0, length(vViewPosition));
        diffuseColor.rgb *= mix(plain, tile.rgb, leafy ? mix(1.0, 0.7, away) : mix(lookDetail.x, lookDetail.y, away)) * ${TILE_SCALE.toFixed(1)};
      }
      {
        // Broad patches over the land (vMistWorld is the low mist's world position).
        float broad = landNoise(vMistWorld * 0.031) - 0.5, small = landNoise(vMistWorld * (leafy ? 0.62 : 0.13) + 7.0) - 0.5;
        // On leaves the small patches are clumps of a crown, lit and shaded across its blocks.
        diffuseColor.rgb *= 1.0 + lookPatch * (1.3 * broad + (leafy ? 7.0 : 0.8) * small);
        diffuseColor.rgb *= vec3(1.0 + lookPatch * 0.55 * broad, 1.0, 1.0 - lookPatch * 0.7 * broad);
      }
    `).replace('#include <opaque_fragment>', `
      // Metal (gold): a highlight off each light — strongest where the
      // light bounces straight into your eye, so it slides across a wall
      // as you walk past — plus a little lift, so it reads bright even
      // side-on. Scaled by the light's own colour, so it is gone at night.
      #if NUM_DIR_LIGHTS > 0
      if (blockShine > 0.0) {
        vec3 V = normalize(vViewPosition);
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          vec3 L = directionalLights[i].direction;
          float lit = max(dot(normal, L), 0.0);
          float spec = pow(max(dot(normal, normalize(L + V)), 0.0), ${SHINE_POWER.toFixed(1)});
          outgoingLight += directionalLights[i].color * blockShine
            * (spec * ${SHINE_SPEC.toFixed(2)} * mix(vec3(1.0), diffuseColor.rgb, 0.5) + lit * ${SHINE_LIFT.toFixed(2)} * diffuseColor.rgb);
        }
      }
      #endif
      #include <opaque_fragment>
    `);
  };
  // Changing the shader invalidates anything already compiled for it.
  mat.customProgramCacheKey = () => 'block-tiles-v6';
  mat.needsUpdate = true;
  return mat;
}

/**
 * A material of its own that draws the block tiles as the world does, for the
 * close-up games' pieces (render/gameKit.js): the geometry carries `tileUv`,
 * `layer` and `color` like a chunk's. The caller disposes it.
 */
export function gameMaterial(opts = {}) {
  return withHeightFog(withBlockTextures(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, ...opts })));
}

/**
 * Whole blocks that shine by their own light (the Future's neon, screens and
 * lit windows): the terrain material, textured and lit like any block, with
 * its own colour added back on top — so at night, when the sun's gone, the
 * block still shows its colour rather than falling dark with everything else.
 */
const GLOW_KEY = 'glow';
const GLOW_SELF = 0.75;
let glowCubeMaterial = null;
function glowCubes() {
  if (glowCubeMaterial) return glowCubeMaterial;
  const mat = withBlockTextures(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }));
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (shader, renderer) => {
    before?.call(mat, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n      totalEmissiveRadiance += diffuseColor.rgb * ${GLOW_SELF.toFixed(2)} * smoothstep(0.1, 0.3, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));`);
  };
  mat.customProgramCacheKey = function () { return `${key.call(this)}|glow2`; };
  glowCubeMaterial = withHeightFog(mat);
  return glowCubeMaterial;
}

function getMaterial(key) {
  if (key === OPAQUE_KEY) return opaqueMaterial;
  if (key === GLOW_KEY) return glowCubes();
  if (materialCache.has(key)) return materialCache.get(key);
  const cfg = BLOCKS_BY_ID.get(key);
  const mat = isWater(key) ? waterMaterial(WIND) : withHeightFog(withBlockTextures(new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: cfg?.opacity ?? 1,
    depthWrite: false,
  })));
  materialCache.set(key, mat);
  return mat;
}

/*
 * Leaves (playtest, P2). Reported directly: "When looking at a forest, I
 * think the leaves lack shadows and light because they look like a mesh of
 * green. Maybe some different tones of green and more contrast between
 * surfaces." So a leaf block is never merged with its neighbours into one
 * big flat quad — each is drawn on its own, with a tone of its own (lighter,
 * darker, warmer, cooler), a lean of hue shared by the leaves of one tree,
 * harder shade on its undersides and sides, and darker the deeper it sits
 * in the canopy.
 */
const LEAFY = new Uint8Array(IDS);
for (const id of LEAF_IDS) LEAFY[id] = 1;
/**
 * Face shade for leaves. It used to be harder than stone's, to give a tree a
 * shape; the sun's own shadow does that now, and white and pink blossom came
 * out as grey and plum rock.
 */
const LEAF_SHADE = { side: 0.94, under: 0.66 };
/** How much each solid neighbour darkens a leaf, and leaves two above it. */
const LEAF_BURIED = 0.035, LEAF_UNDER_CANOPY = 0.05;
/** The faces inside a canopy, between leaf and leaf. */
const LEAF_INNER = 0.72;
/** The six cells round one, as steps through the padded volume. */
const NEIGHBOURS = [1, -1, PAD * PAD, -(PAD * PAD), PAD, -PAD];

/**
 * How much each material's colour is allowed to wander, as a fraction.
 *
 * Ground gets the most: grass and moss are the blocks you see by the thousand,
 * and a field of exactly one green is the thing that makes a voxel world look
 * printed. Worked stone and glass get none — a brick wall with mottled bricks
 * looks damaged rather than natural.
 */
const VARIATION = new Float32Array(IDS);
for (const [id, amount] of Object.entries({
  1: 0.26, 22: 0.26,           // grass, moss — the big open surfaces
  2: 0.18, 21: 0.15,           // dirt, farmland
  739: 0.24, 740: 0.18, 741: 0.17, 742: 0.24, 743: 0.16, // golden turf, red earth, granite, ochre
  6: 0.16, 23: 0.20, 24: 0.15, // sand, gravel, clay
  3: 0.17, 8: 0.19,            // stone, cobblestone
  5: 0.28, 42: 0.28, 44: 0.28, 746: 0.28, 747: 0.24, 749: 0.28, // leaves vary most of all — every kind of them
  ...Object.fromEntries(TRUNK_IDS.map((id) => [id, 0.13])), // wood a little
  12: 0.07,                    // snow, barely — it is meant to read as clean
})) VARIATION[id] = amount;


/**
 * A repeatable wobble from a block's position, in 0..1.
 *
 * Two scales added together: a broad one that makes patches of a field lighter
 * or darker than their neighbours, and a fine one so no two adjacent blocks
 * are identical. Cheap integer hashing — this runs once per quad on every
 * chunk build and cannot afford to be interesting.
 */
function patchNoise(x, z) {
  const fine = hashInt(x, z);
  const broad = hashInt(x >> 3, z >> 3);
  return fine * 0.4 + broad * 0.6;
}

function hash3(x, y, z) {
  return hashInt(x * 3 + Math.imul(y | 0, 0x2f), z - Math.imul(y | 0, 0x61));
}

function hashInt(x, z) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

function baseColor(blockId) {
  let c = colorCache.get(blockId);
  if (!c) {
    const srgb = new THREE.Color(BLOCKS_BY_ID.get(blockId)?.color ?? 0xffffff);
    c = { r: srgb.r, g: srgb.g, b: srgb.b };
    colorCache.set(blockId, c);
  }
  return c;
}

/**
 * One material's worth of quads for a chunk, in typed arrays that double when
 * full — pushing into plain JS arrays and converting at the end was a third
 * of the time it took to build a chunk, most of it in the conversion and the
 * garbage it left.
 */
class QuadBuffer {
  constructor() {
    this.quads = 0;
    this.cap = 0;
    this.grow(64);
  }

  grow(cap) {
    const copy = (Type, old, per) => {
      const next = new Type(cap * per);
      if (old) next.set(old.subarray(0, this.quads * per));
      return next;
    };
    this.position = copy(Float32Array, this.position, 12);
    this.normal = copy(Float32Array, this.normal, 12);
    this.color = copy(Float32Array, this.color, 12);
    this.uv = copy(Float32Array, this.uv, 8);
    this.layer = copy(Float32Array, this.layer, 4);
    this.cap = cap;
  }

  /** The quads as geometry: four vertices each, two triangles each. */
  toGeometry() {
    const q = this.quads;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.position.slice(0, q * 12), 3));
    // Normals in a byte each, not a float: a quarter of the memory, and a
    // face's direction needs no more than 1/127 to light right. The layer is
    // a tile number under 256 — a byte too. Graphics memory is what a phone
    // runs out of first (reported directly: a white screen after a while).
    const nf = this.normal, normal = new Int8Array(q * 12);
    for (let k = 0; k < normal.length; k++) normal[k] = Math.round(nf[k] * 127);
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
    geo.setAttribute('color', new THREE.BufferAttribute(this.color.slice(0, q * 12), 3));
    geo.setAttribute('tileUv', new THREE.BufferAttribute(this.uv.slice(0, q * 8), 2));
    geo.setAttribute('layer', new THREE.BufferAttribute(Uint8Array.from(this.layer.subarray(0, q * 4)), 1));
    // Winding is already baked into the vertex order (see emitQuad), so the
    // index is the same 0-1-2 0-2-3 pattern for every quad.
    const index = q * 4 > 65535 ? new Uint32Array(q * 6) : new Uint16Array(q * 6);
    for (let k = 0, b = 0, o = 0; k < q; k++, b += 4, o += 6) {
      index[o] = b; index[o + 1] = b + 1; index[o + 2] = b + 2;
      index[o + 3] = b; index[o + 4] = b + 2; index[o + 5] = b + 3;
    }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeBoundingSphere();
    return freeAfterUpload(geo);
  }
}

/**
 * Drops a chunk geometry's vertex arrays once they're on the GPU.
 *
 * three.js keeps a copy of every array in JavaScript after uploading it, in
 * case it has to upload again. A chunk mesh never does — a changed chunk is
 * meshed into new geometry, and nothing reads a mesh back (blocks are found
 * by the world's own ray, not the mesh's) — so the copies were dead weight:
 * hundreds of megabytes of them a few minutes in, which is what a phone's
 * browser ran out of (reported directly: "the game is breaking after a
 * while ... our game seems to have become too big for the browser"). The
 * bounding sphere, needed for culling, is worked out before this.
 */
function dropArray() { this.array = null; }
export function freeAfterUpload(geo) {
  for (const attr of Object.values(geo.attributes)) attr.onUpload(dropArray);
  geo.index?.onUpload(dropArray);
  return geo;
}

/** Which axis each block's end faces (its `top` texture) point along — see blocks.js endAxisOf. */
const END_AXIS = new Uint8Array(IDS).map((_, id) => endAxisOf(id));

/** LAND-2: a wild plant, drawn as two crossed pictures (world/plantMesh.js). */
const IS_PLANT = new Uint8Array(IDS).map((_, id) => (PLANT_AT.has(id) ? 1 : 0));
const IS_LEVER = new Uint8Array(IDS).map((_, id) => (shapeOf(id).startsWith('lever') ? 1 : 0));
/** UNDER-4: which end of a Mover has its plate, +1 or -1; 0 for a block whose two ends are alike. */
const END_SIGN = new Int8Array(IDS).map((_, id) => pushOf(id)?.reduce((a, b) => a + b, 0) ?? 0);

let LAYER = null; // block id -> texture layer, filled on first use
function layerTable() {
  if (LAYER) return LAYER;
  LAYER = new Float32Array(IDS);
  for (let id = 0; id < IDS; id++) LAYER[id] = layerFor(id);
  return LAYER;
}
let TOP_LAYER = null; // the same for top and bottom faces (a log's rings)
function topLayerTable() {
  if (TOP_LAYER) return TOP_LAYER;
  TOP_LAYER = new Float32Array(IDS);
  for (let id = 0; id < IDS; id++) TOP_LAYER[id] = topLayerFor(id);
  return TOP_LAYER;
}

export class ChunkMesher {
  constructor(scene) {
    this.scene = scene;
    this.tone = [0, 0, 0]; // leafTone's answer, reused rather than allocated per face
    this.activeMeshes = new Set();
    /**
     * Whether a chunk gets its deep mesh (the sealed caves — see skyFill).
     * Game says yes only near the player: the deep meshes of every chunk to
     * the horizon were two thirds of all the geometry, never drawn, and the
     * graphics memory they took is what ran a phone out (a white screen
     * after a while). Null builds them everywhere.
     */
    this.deepNear = null;
    /** UNDER-4: whether the lever at (x, y, z) is drawn thrown (duilt/Movers.js); null: none is. */
    this.leverDown = null;
    this.origin = [0, 0, 0];
    /** Counts the chunks near you built again, so the sun's shadow knows when to be taken anew (`shadesNear` says which are near). */
    this.shadeChanges = 0;
    this.shadesNear = null;
    /** Shadow where blocks meet — the graphics setting; see AO_LIGHT. */
    this.ao = true;
    this.aoTone = new Float32Array(4);
  }

  /**
   * Drops every mesh this mesher has added. Replacing the World creates fresh
   * Chunk objects with no mesh references, so without this the previous world's
   * geometry stays in the scene forever.
   */
  clearAll() {
    for (const mesh of this.activeMeshes) this.disposeMesh(mesh);
    this.activeMeshes.clear();
  }

  disposeMesh(mesh) {
    this.scene.remove(mesh);
    mesh.geometry.dispose(); // geometry is rebuilt per chunk, so it must be freed
  }

  /**
   * Greedy meshing: sweeps each axis, builds a per-slice mask of visible faces,
   * then merges runs of the same block type into the largest rectangles it can.
   * A flat 16x16 floor collapses from 256 quads to 1, which is what makes large
   * worlds affordable — naive per-face meshing would drown a phone.
   */
  /**
   * Throws away a chunk's meshes without building new ones.
   *
   * What an endless world needs when you walk far enough that a chunk is
   * forgotten: the blocks go, and the geometry on the GPU has to go with them
   * or the memory grows for as long as you keep walking.
   */
  remove(chunk) {
    if (chunk?.mesh) {
      for (const mesh of chunk.mesh.values()) {
        this.disposeMesh(mesh);
        this.activeMeshes.delete(mesh);
      }
      chunk.mesh = null;
    }
    this.dropDeepProps(chunk);
    if (chunk?.propMesh) {
      this.disposeMesh(chunk.propMesh);
      this.activeMeshes.delete(chunk.propMesh);
      chunk.propMesh = null;
    }
    if (chunk?.plantMesh) {
      this.disposeMesh(chunk.plantMesh);
      this.activeMeshes.delete(chunk.plantMesh);
      chunk.plantMesh = null;
    }
  }

  dropDeepProps(chunk) {
    if (!chunk?.deepProps) return;
    this.disposeMesh(chunk.deepProps);
    this.activeMeshes.delete(chunk.deepProps);
    chunk.deepProps = null;
  }

  /** Lets go of a chunk's deep mesh; Game has it rebuilt when you come near again. */
  dropDeep(chunk) {
    chunk.deepSkipped = true;
    this.dropDeepProps(chunk);
    if (!chunk.mesh) return;
    for (const [key, mesh] of chunk.mesh) {
      if (!mesh.userData.deep) continue;
      this.disposeMesh(mesh);
      this.activeMeshes.delete(mesh);
      chunk.mesh.delete(key);
    }
  }

  rebuild(world, chunk) {
    if (chunk.mesh || chunk.propMesh || chunk.deepProps || chunk.plantMesh) this.remove(chunk);

    const baseX = chunk.cx * CHUNK_SIZE;
    const baseZ = chunk.cz * CHUNK_SIZE;
    const byType = new Map();
    const deepByType = new Map();

    // Nothing above the chunk's own highest block can have a face of this
    // chunk's, and with the world 200 tall that's routinely half the column
    // — so the sweep stops there.
    const top = this.fillPadded(world, chunk);
    this.top = top;
    const lo = this.bottom;
    const dims = [CHUNK_SIZE, top - lo + 1, CHUNK_SIZE];
    const vol = this.padded;
    const S = PAD_STRIDE;
    const sky = this.skyFill(top, world.gen, baseX, baseZ);
    const yBase = lo * S[1];
    this.yBase = yBase;
    this.baseX = baseX;
    this.baseZ = baseZ;
    this.yOffset = lo;
    this.releaseBuffers();

    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3;
      const v = (d + 2) % 3;
      const du = dims[u], dv = dims[v];
      const mask = this.maskFor(du * dv);
      const Su = S[u], Sv = S[v];
      const ao = this.ao;

      for (const sign of [1, -1]) {
        const step = sign * S[d];
        for (let slice = 0; slice < dims[d]; slice++) {
          // --- build the visible-face mask for this slice ---
          let n = 0;
          for (let j = 0; j < dv; j++) {
            let idx = yBase + (slice + 1) * S[d] + (j + 1) * S[v] + S[u];
            for (let i = 0; i < du; i++, n++, idx += S[u]) {
              let self = vol[idx];
              // A shaped block (slab, stair, furniture) never emits its own
              // cube face — its real geometry comes from buildProps below —
              // and it doesn't hide a neighbour's face either: it only fills
              // part of its cell, so the rest of that face is on show.
              if (self <= 0 || !IS_CUBE[self]) { mask[n] = 0; continue; }
              // Turf under a block is drawn as dirt (see COVERED_AS).
              if (COVERED_AS[self] && covers(vol[idx + S[1]])) self = COVERED_AS[self];
              const other = vol[idx + step];
              let face;
              if (other === AIR) face = self;
              else if (other === SOLID_SENTINEL) face = 0;
              else if (IS_TRANSPARENT[self]) face = other !== self ? self : 0;
              else face = IS_TRANSPARENT[other] || !IS_CUBE[other] || CUTOUT[other] ? self : 0;
              // A face is only ever seen from the cell it faces. If that cell
              // can't be reached from open sky, the face belongs to a sealed
              // cave and goes in the deep mesh — see skyFill.
              // A leaf's outside face — open air beyond it — is drawn on its
              // own, with its own tone (see leafTone); one facing another
              // leaf, seen only through the gaps, still merges.
              if (face && LEAFY[self] && other === AIR) face |= EXPOSED;
              const wet = IS_WATER[self];
              // Water against water, or against its own bed and banks, is never seen.
              if (wet && face && (IS_WATER[other] || (other > 0 && IS_CUBE[other] && !IS_TRANSPARENT[other]))) face = 0;
              if (!face || (wet && d !== 1 && this.isBrink(idx)) || (wet && d === 1 && sign > 0 && this.isBrink(idx))) { mask[n] = 0; continue; }
              const f = idx + step;
              if (wet) { mask[n] = face | (sky[f] !== 1 ? DEEP : 0) | (d === 1 && sign < 0 ? 0 : this.waterBits(idx, d === 1)) << AO_SHIFT; continue; }
              if (sky[f] !== 1) face |= DEEP;
              // Sealed caves go without: they are most of a chunk's faces,
              // seen only from inside them, and splitting them for shadow
              // would cost more than everything on the surface. So do faces
              // seen only through something — leaves, glass, water — which
              // are in their shade already and should go on merging.
              else if (ao && (other === AIR || !IS_CUBE[other]) && !IS_TRANSPARENT[self]) {
                const a = OCCLUDES[vol[f - Su] + 1], b = OCCLUDES[vol[f + Su] + 1];
                const c = OCCLUDES[vol[f - Sv] + 1], e = OCCLUDES[vol[f + Sv] + 1];
                if (a | b | c | e | OCCLUDES[vol[f - Su - Sv] + 1] | OCCLUDES[vol[f + Su - Sv] + 1]
                  | OCCLUDES[vol[f + Su + Sv] + 1] | OCCLUDES[vol[f - Su + Sv] + 1]) {
                  face |= (cornerOcclusion(a, c, OCCLUDES[vol[f - Su - Sv] + 1])
                    | cornerOcclusion(b, c, OCCLUDES[vol[f + Su - Sv] + 1]) << 2
                    | cornerOcclusion(b, e, OCCLUDES[vol[f + Su + Sv] + 1]) << 4
                    | cornerOcclusion(a, e, OCCLUDES[vol[f - Su + Sv] + 1]) << 6) << AO_SHIFT;
                }
              }
              mask[n] = face;
            }
          }

          // --- merge the mask into maximal rectangles ---
          n = 0;
          for (let j = 0; j < dv; j++) {
            for (let i = 0; i < du;) {
              const id = mask[n];
              if (id === 0) { i++; n++; continue; }

              let w = 1;
              const single = id & EXPOSED;
              while (!single && i + w < du && mask[n + w] === id) w++;

              let h = 1;
              grow: while (!single && j + h < dv) {
                for (let k = 0; k < w; k++) {
                  if (mask[n + k + h * du] !== id) break grow;
                }
                h++;
              }

              this.emitQuad(id & DEEP ? deepByType : byType, id & ID_MASK, d, u, v, sign, slice, i, j, w, h, id & EXPOSED, (id >> AO_SHIFT) & 0xff);

              for (let l = 0; l < h; l++) {
                for (let k = 0; k < w; k++) mask[n + k + l * du] = 0;
              }
              i += w; n += w;
            }
          }
        }
      }
    }

    for (const fluid of FLUIDS) this.emitFlowing(byType, lo, top, fluid);
    this.emitBrinks(byType, deepByType, lo, top);
    this.emitRoofSides(byType, deepByType, lo, top);

    const meshes = new Map();
    const wantDeep = !this.deepNear || this.deepNear(chunk);
    chunk.deepSkipped = !wantDeep;
    for (const [deep, types] of [[false, byType], [true, deepByType]]) {
      if (deep && !wantDeep) continue;
      for (const [key, buf] of types) {
        // The surface detail rides along as tileUv (where on its tile each
        // corner sits) and layer (which material's tile). A quad that greedy
        // meshing merged across ten blocks gets a UV running 0..10, so the
        // tile repeats rather than being stretched over the whole floor.
        const geo = buf.toGeometry();
        const mesh = new THREE.Mesh(geo, getMaterial(key));
        // Greedy quads are emitted in chunk-local space, so the mesh carries
        // the chunk's world offset. Without this every chunk draws at the
        // origin and the whole map piles up in one column.
        mesh.position.set(baseX, 0, baseZ);
        mesh.frustumCulled = true;
        mesh.userData.chunk = chunk;
        mesh.userData.deep = deep;
        // The sun's shadow (render/SunShadows.js): solid blocks throw it, everything takes it.
        mesh.castShadow = !deep && !isTransparent(key);
        mesh.receiveShadow = !deep;
        this.scene.add(mesh);
        this.activeMeshes.add(mesh);
        meshes.set(deep ? `deep:${key}` : key, mesh);
      }
    }

    chunk.mesh = meshes;
    chunk.dirty = false;
    this.buildProps(chunk);
    if (this.shadesNear?.(chunk)) this.shadeChanges++;
  }

  /**
   * Copies the chunk plus a one-block border from its neighbours into one
   * flat array, so the sweep reads plain indexed memory instead of calling
   * through chunk.get / world.getBlock twice per cell. Row y = -1 is the
   * below-the-world sentinel. Returns the highest y with anything in it.
   */
  fillPadded(world, chunk) {
    const H = chunk.height;
    const P2 = PAD * PAD;
    const size = P2 * (H + 2);
    if (!this.padded || this.padded.length < size) this.padded = new Int16Array(size);
    const vol = this.padded;
    const data = chunk.data;
    const C = CHUNK_SIZE, last = C - 1;
    // The four neighbours whose edge columns border this chunk. getChunk
    // makes one that doesn't exist yet in an endless world, same as the
    // world.getBlock this replaced; a fixed world's edge has none, and reads
    // as air there, also the same.
    const west = world.getChunk(chunk.cx - 1, chunk.cz)?.data;
    const east = world.getChunk(chunk.cx + 1, chunk.cz)?.data;
    const north = world.getChunk(chunk.cx, chunk.cz - 1)?.data;
    const south = world.getChunk(chunk.cx, chunk.cz + 1)?.data;
    let top = -1;
    let lowestOpen = -1;
    vol.fill(SOLID_SENTINEL, 0, P2);
    for (let y = 0; y < H; y++) {
      const row = (y + 1) * P2;
      const src = y * C * C;
      vol.fill(AIR, row, row + P2);
      let any = false, open = false;
      for (let lz = 0; lz < C; lz++) {
        const at = row + (lz + 1) * PAD + 1;
        const from = src + lz * C;
        for (let lx = 0; lx < C; lx++) {
          const id = data[from + lx];
          vol[at + lx] = id;
          if (id) any = true;
          if (OPEN[id]) open = true;
        }
        const w = west ? west[from + last] : AIR, e = east ? east[from] : AIR;
        vol[at - 1] = w;
        vol[at + C] = e;
        if (OPEN[w] || OPEN[e]) open = true;
      }
      for (let lx = 0; lx < C; lx++) {
        const n = north ? north[src + last * C + lx] : AIR, so = south ? south[src + lx] : AIR;
        vol[row + lx + 1] = n;
        vol[row + (C + 1) * PAD + lx + 1] = so;
        if (OPEN[n] || OPEN[so]) open = true;
      }
      if (any) top = y;
      if (open && lowestOpen < 0) lowestOpen = y;
    }
    // UNDER-4: cells a Mover is sliding blocks into, drawn by MoverView until they are there.
    for (const c of world.veil ?? []) {
      const lx = c.x - chunk.cx * C + 1, lz = c.z - chunk.cz * C + 1;
      if (lx < 0 || lx > C + 1 || lz < 0 || lz > C + 1 || c.y >= H) continue;
      vol[(c.y + 1) * P2 + lz * PAD + lx] = AIR;
      if (lowestOpen < 0 || c.y < lowestOpen) lowestOpen = c.y;
    }
    // Below the lowest open cell (this chunk's or the neighbours' edge) is
    // solid rock through and through, with no face in it — the sweep starts
    // just under it rather than at bedrock.
    this.bottom = Math.max(0, Math.min(lowestOpen < 0 ? top : lowestOpen, top) - 1);
    // The row just above the top is read as the neighbour of the topmost
    // faces; when the top is the world's ceiling that row is past the data.
    if (top + 1 >= H) vol.fill(AIR, (H + 1) * P2, (H + 2) * P2);
    return Math.max(top, 0);
  }

  /**
   * Which cells of the padded copy can be reached from open sky, moving
   * through anything that isn't a solid opaque cube.
   *
   * Nearly nine in ten of a chunk's faces are the walls of caves sealed
   * inside the rock, which nobody on the surface can ever see — and they
   * were drawn for every chunk out to the horizon. Faces that look into air
   * this can't reach go in a separate deep mesh, which Game only draws
   * near the player (see DEEP_RANGE there). A cave that opens to the
   * surface is reached, so its walls stay in the ordinary mesh.
   *
   * Leaves let the sky through (2, where open cells are 1): under a wood
   * whose crowns meet, the ground counted as a sealed cave, and from more
   * than DEEP_RANGE away there was a hole to the sky between the trunks. The
   * faces inside a crown, leaf against leaf, are still deep.
   *
   * Under a floating rock as wide as the chunk the sky never comes in from
   * above, and the ground there was a cave too: the open cell under each
   * column of the rock is where the light starts as well (skyPlains.js).
   */
  skyFill(top, gen = null, baseX = 0, baseZ = 0) {
    const P2 = PAD * PAD;
    if (!this.sky || this.sky.length < this.padded.length) {
      this.sky = new Uint8Array(this.padded.length);
      this.stack = new Int32Array(this.padded.length);
    }
    const sky = this.sky, stack = this.stack, vol = this.padded;
    sky.fill(0, 0, P2 * (top + 3)); // rows y = -1 .. top + 1
    let sp = 0;
    const seedRow = (top + 2) * P2;
    for (let idx = seedRow; idx < seedRow + P2; idx++) {
      const id = vol[idx];
      if (id >= 0 && (OPEN[id] || CUTOUT[id])) { sky[idx] = OPEN[id] ? 1 : 2; stack[sp++] = idx; }
    }
    if (gen && floatingOver(gen, baseX, baseZ, CHUNK_SIZE)) {
      for (let pz = 0; pz < PAD; pz++) for (let px = 0; px < PAD; px++) {
        if ((px === 0 || px === PAD - 1) && (pz === 0 || pz === PAD - 1)) continue;
        const land = floatingAt(gen, baseX + px - 1, baseZ + pz - 1);
        if (!land || land.bottom > top) continue;
        const idx = land.bottom * P2 + pz * PAD + px, id = vol[idx]; // row y + 1, so the cell under it
        if (id >= 0 && !sky[idx] && (OPEN[id] || CUTOUT[id])) { sky[idx] = OPEN[id] ? 1 : 2; stack[sp++] = idx; }
      }
    }
    while (sp) {
      const idx = stack[--sp];
      const px = idx % PAD;
      const pz = ((idx / PAD) | 0) % PAD;
      const row = (idx / P2) | 0;
      if (px > 0) sp = visit(idx - 1, sp);
      if (px < PAD - 1) sp = visit(idx + 1, sp);
      if (pz > 0) sp = visit(idx - PAD, sp);
      if (pz < PAD - 1) sp = visit(idx + PAD, sp);
      if (row > 1) sp = visit(idx - P2, sp);
      if (row < top + 2) sp = visit(idx + P2, sp);
    }
    return sky;

    function visit(n, at) {
      if (sky[n]) return at;
      const id = vol[n];
      if (id < 0 || !(OPEN[id] || CUTOUT[id])) return at;
      // fillPadded copies edge neighbours, but not the four corner columns.
      // Their empty padding must not connect sealed caves to the sky.
      const cx = n % PAD, cz = ((n / PAD) | 0) % PAD;
      if ((cx === 0 || cx === PAD - 1) && (cz === 0 || cz === PAD - 1)) return at;
      sky[n] = OPEN[id] ? 1 : 2;
      stack[at] = n;
      return at + 1;
    }
  }

  /**
   * How far down the water is that a still cell's edge looks over, `off` away:
   * the river's next step (owner, 29 December: "like it downs one block the
   * water should be flowing"). 0 for none within FALL_SEEN blocks, or no edge.
   */
  dropAt(idx, off) {
    const vol = this.padded, P2 = PAD * PAD;
    let i = idx + off;
    for (let down = 0; down <= FALL_SEEN && i >= P2; down++, i -= P2) {
      const id = vol[i];
      if (IS_WATER[id]) return down;
      if (id < 0 || (id > 0 && IS_CUBE[id])) return 0;
    }
    return 0;
  }

  /** Whether still water's surface in cell `idx` runs over an edge to water below. */
  isBrink(idx) {
    const vol = this.padded;
    if (vol[idx] !== STILL_WATER || vol[idx + PAD * PAD] !== AIR) return false;
    // Nearly all water has water round it, so that is asked first.
    for (const off of ROUND) if (vol[idx + off] === AIR && this.dropAt(idx, off)) return true;
    return false;
  }

  /**
   * The cells isBrink finds: the surface slopes down to the edge and runs, and
   * past the edge it falls in front of the bed to the water below.
   */
  emitBrinks(byType, deepByType, lo, top) {
    const vol = this.padded, P2 = PAD * PAD, rest = 1 - WATER_DIP, layer = layerTable()[STILL_WATER], key = bufferKeyFor(STILL_WATER);
    for (let y = lo; y <= top; y++) for (let lz = 0; lz < CHUNK_SIZE; lz++) for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const idx = (y + 1) * P2 + (lz + 1) * PAD + lx + 1;
      if (vol[idx] !== STILL_WATER || !this.isBrink(idx)) continue;
      const types = this.sky[idx + P2] === 1 ? byType : deepByType;
      let buf = types.get(key);
      if (!buf) { buf = this.takeBuffer(); types.set(key, buf); }
      // A corner is down where any of the cells round it is over the edge, so the cells beside agree.
      const lip = (sx, sz) => ([sx, sz, sx + sz].some((o) => vol[idx + o] === AIR && this.dropAt(idx, o)) ? LIP : rest);
      const nw = lip(-1, -PAD), ne = lip(1, -PAD), se = lip(1, PAD), sw = lip(-1, PAD);
      const x0 = lx, x1 = lx + 1, z0 = lz, z1 = lz + 1;
      const bits = this.waterBits(idx, true);
      // Looking over the edge is no shore.
      let shore = bits & 15;
      for (const [off, bit] of [[1, SHORE_E], [-1, SHORE_W], [PAD, SHORE_S], [-PAD, SHORE_N]]) if (vol[idx + off] === AIR && this.dropAt(idx, off)) shore &= ~bit;
      const n = [(nw + sw - ne - se) / 2, 1, (nw + ne - sw - se) / 2], long = Math.hypot(...n);
      this.pushQuad(buf, [x0, y + nw, z0, x0, y + sw, z1, x1, y + se, z1, x1, y + ne, z0], n.map((v) => v / long), waterColor((bits >> WATER_DEEP & 7) + 1, shore, RUNS), layer, 1, 1);
      // [step, outward, the side's two top corners in outward winding order]
      for (const [off, ox, oz, a, b] of [
        [1, 1, 0, [x1, ne, z0], [x1, se, z1]], [-1, -1, 0, [x0, sw, z1], [x0, nw, z0]],
        [PAD, 0, 1, [x1, se, z1], [x0, sw, z1]], [-PAD, 0, -1, [x0, nw, z0], [x1, ne, z0]],
      ]) {
        const id = vol[idx + off];
        if (IS_WATER[id] || (id > 0 && IS_CUBE[id] && !IS_TRANSPARENT[id])) continue;
        const down = id === AIR ? this.dropAt(idx, off) : 0;
        // Down to the water below, leaning out so it never lies in the bed's own face; in two, the foot white.
        const end = down ? y - down + rest : y, foot = down > 1 ? end + 1 : Infinity;
        const side = (top0, top1, bottom, outTop, outEnd, white) => this.pushQuad(buf,
          [a[0] + ox * outEnd, bottom, a[2] + oz * outEnd, a[0] + ox * outTop, top0, a[2] + oz * outTop, b[0] + ox * outTop, top1, b[2] + oz * outTop, b[0] + ox * outEnd, bottom, b[2] + oz * outEnd],
          [ox, 0, oz], waterColor(white ? DEPTHS_SHOWN : 0, 0, FALLS), layer, 1, 1);
        const lean = down ? LEAN : 0;
        if (foot < y + LIP) {
          side(y + a[1], y + b[1], foot, 0, lean, false);
          side(foot, foot, end, lean, lean, true);
        } else side(y + a[1], y + b[1], end, 0, lean, !!down);
      }
    }
  }

  /** What a water face in cell `idx` carries (see WATER_TOP): a top face its shores and depth, a side whether the surface is at its top. */
  waterBits(idx, up) {
    const vol = this.padded, P2 = PAD * PAD;
    const over = vol[idx + P2];
    if (!up) return IS_WATER[over] || (over > 0 && IS_CUBE[over] && !IS_TRANSPARENT[over]) ? 0 : WATER_TOP;
    let deep = 1;
    while (deep < DEPTHS_SHOWN && IS_WATER[vol[idx - deep * P2]]) deep++;
    return (IS_WATER[vol[idx + 1]] ? 0 : SHORE_E) | (IS_WATER[vol[idx - 1]] ? 0 : SHORE_W)
      | (IS_WATER[vol[idx + PAD]] ? 0 : SHORE_S) | (IS_WATER[vol[idx - PAD]] ? 0 : SHORE_N) | (deep - 1) << WATER_DEEP | WATER_TOP;
  }

  /**
   * Flowing water (and lava), drawn as low as it is weak and full height
   * where it's falling, into the same mesh and material as the still source
   * it runs from. Only the faces that show: none against solid ground or
   * against the same fluid standing at least as high.
   */
  emitFlowing(byType, lo, top, { any, flow, height, still, rest }) {
    const vol = this.padded, P2 = PAD * PAD, wet = still === STILL_WATER;
    // Covered, a cell is full to the top; uncovered, its surface slopes to meet its neighbours'.
    const covered = (i) => any[vol[i + P2]];
    /** The surface at a corner, from the up to four cells round it. */
    const cornerAt = (i, sx, sz) => {
      let sum = 0, n = 0;
      for (const j of [i, i + sx, i + sz, i + sx + sz]) {
        const id = vol[j];
        if (!any[id] || covered(j)) continue;
        if (!flow[id]) return rest;
        sum += height(id); n++;
      }
      return n ? sum / n : height(vol[i]);
    };
    const solid = (id) => id > 0 && IS_CUBE[id] && !IS_TRANSPARENT[id];
    const col = baseColor(still);
    const layer = layerTable()[still];
    const key = bufferKeyFor(still);
    let buf = null;
    for (let y = lo; y <= top; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const idx = (y + 1) * P2 + (lz + 1) * PAD + lx + 1;
          if (!flow[vol[idx]]) continue;
          if (!buf) {
            buf = byType.get(key);
            if (!buf) { buf = this.takeBuffer(); byType.set(key, buf); }
          }
          const full = covered(idx), x0 = lx, x1 = lx + 1, y0 = y, z0 = lz, z1 = lz + 1;
          // The corners: north-west, north-east, south-east, south-west.
          const nw = full ? 1 : cornerAt(idx, -1, -PAD), ne = full ? 1 : cornerAt(idx, 1, -PAD), se = full ? 1 : cornerAt(idx, 1, PAD), sw = full ? 1 : cornerAt(idx, -1, PAD);
          const under = vol[idx - P2];
          const tone = !wet ? null : (how) => waterColor(how === FALLS ? (solid(under) || (any[under] && !flow[under]) ? DEPTHS_SHOWN : 0) : 1, how === FALLS ? 0 : this.waterBits(idx, true) & 15, how);
          const face = (pts, n, shade, w, hh, how) => this.pushQuad(buf, pts, n, tone ? tone(how) : [col.r * shade, col.g * shade, col.b * shade], layer, w, hh);
          if (!full) {
            const n = [(nw + sw - ne - se) / 2, 1, (nw + ne - sw - se) / 2], long = Math.hypot(...n);
            face([x0, y + nw, z0, x0, y + sw, z1, x1, y + se, z1, x1, y + ne, z0], n.map((v) => v / long), SHADE.py, 1, 1, RUNS);
          }
          if (under === AIR) face([x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1], [0, -1, 0], SHADE.ny, 1, 1, RUNS);
          // A side shows against anything but rock; against the same fluid only over its surface, where this one falls into it.
          const from = (off) => {
            const id = vol[idx + off];
            if (solid(id)) return -1;
            if (!any[id]) return y0;
            return full && !covered(idx + off) ? y0 + (flow[id] ? height(id) * 0.8 : rest) : -1;
          };
          let b;
          if ((b = from(1)) >= 0) face([x1, b, z0, x1, y + ne, z0, x1, y + se, z1, x1, b, z1], [1, 0, 0], SHADE.px, 1, se, FALLS);
          if ((b = from(-1)) >= 0) face([x0, b, z0, x0, b, z1, x0, y + sw, z1, x0, y + nw, z0], [-1, 0, 0], SHADE.nx, 1, sw, FALLS);
          if ((b = from(PAD)) >= 0) face([x0, b, z1, x1, b, z1, x1, y + se, z1, x0, y + sw, z1], [0, 0, 1], SHADE.pz, 1, se, FALLS);
          if ((b = from(-PAD)) >= 0) face([x0, b, z0, x0, y + nw, z0, x1, y + ne, z0, x1, b, z0], [0, 0, -1], SHADE.nz, 1, ne, FALLS);
        }
      }
    }
  }

  /** One quad, its corners already in outward-facing order, into a buffer. */
  pushQuad(buf, pts, [nx, ny, nz], [r, g, b], layer, w, h) {
    if (buf.quads === buf.cap) buf.grow(buf.cap * 2);
    const q = buf.quads, p = q * 12;
    buf.position.set(pts, p);
    for (let k = 0; k < 12; k += 3) {
      buf.normal[p + k] = nx; buf.normal[p + k + 1] = ny; buf.normal[p + k + 2] = nz;
      buf.color[p + k] = r; buf.color[p + k + 1] = g; buf.color[p + k + 2] = b;
    }
    buf.uv.set([0, 0, w, 0, w, h, 0, h], q * 8);
    buf.layer.fill(layer, q * 4, q * 4 + 4);
    buf.quads = q + 1;
  }

  /**
   * The sides of a roof tile laid on a wall — the triangles a gable end shows
   * under its slope — in the wall's own texture. Reported with a picture: a
   * log house's gable was filled with logs, but every slope tile's side was a
   * flat brown wedge over them, because props are drawn in plain colour. So
   * these are drawn here, with the blocks, on the layer of the block the tile
   * sits on; buildProps leaves them out. A side against a solid neighbour is
   * never seen, and is skipped.
   */
  emitRoofSides(byType, deepByType, lo, top) {
    const vol = this.padded, P2 = PAD * PAD;
    const layers = layerTable();
    const solid = (id) => id > 0 && IS_CUBE[id] && !IS_TRANSPARENT[id];
    for (let y = lo; y <= top; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const idx = (y + 1) * P2 + (lz + 1) * PAD + lx + 1;
          const id = vol[idx];
          if (!(id > 0) || !SLOPED[id] || !roofPart(id)) continue;
          const below = vol[idx - P2];
          if (!solid(below)) continue;
          const g = slopeGeometry(shapeOf(id), FACING[id], this.slopeCorner(idx, id), { filled: true, style: roofStyle(roofPart(id).mat) });
          const key = bufferKeyFor(below);
          const into = this.sky[idx] ? byType : deepByType;
          let buf = into.get(key);
          if (!buf) { buf = this.takeBuffer(); into.set(key, buf); }
          const col = baseColor(below), layer = layers[below];
          for (const f of g.faces) {
            if (f.color !== 'below') continue;
            if (solid(vol[idx + f.out[0] + f.out[2] * PAD])) continue;
            const { pts, n } = orient(f.pts, f.out);
            const shade = f.out[0] ? SHADE.px : SHADE.pz;
            // Across the wall and up it, the same way a whole block's tile lies.
            const uv = pts.map(([px, py, pz]) => [f.out[0] ? pz : px, py]);
            const at = pts.map(([px, py, pz]) => [lx + px, y + py, lz + pz]);
            for (let i = 1; i < pts.length - 1; i++) {
              this.pushPoly(buf, [at[0], at[i], at[i + 1], at[i + 1]], n, col, shade, layer, [uv[0], uv[i], uv[i + 1], uv[i + 1]]);
            }
          }
        }
      }
    }
  }

  /** A roof tile's corner with its neighbours (world/slopes.js), read off the padded copy. */
  slopeCorner(idx, id) {
    if (!SLOPE[id]) return null;
    const vol = this.padded;
    const at = (dx, dz) => {
      const n = vol[idx + dx + dz * PAD];
      return n > 0 && SLOPE[n] ? { kind: SLOPE[n], facing: FACING[n] } : null;
    };
    return cornerOf(SLOPE[id], FACING[id], at);
  }

  /** One textured quad from four corners, each with its own place on the tile. A triangle repeats its last. */
  pushPoly(buf, corners, [nx, ny, nz], col, shade, layer, uvs) {
    if (buf.quads === buf.cap) buf.grow(buf.cap * 2);
    const q = buf.quads, p = q * 12;
    const r = col.r * shade, g = col.g * shade, b = col.b * shade;
    for (let k = 0; k < 4; k++) {
      const [x, y, z] = corners[k], o = p + k * 3;
      buf.position[o] = x; buf.position[o + 1] = y; buf.position[o + 2] = z;
      buf.normal[o] = nx; buf.normal[o + 1] = ny; buf.normal[o + 2] = nz;
      buf.color[o] = r; buf.color[o + 1] = g; buf.color[o + 2] = b;
      buf.uv[q * 8 + k * 2] = uvs[k][0]; buf.uv[q * 8 + k * 2 + 1] = uvs[k][1];
    }
    buf.layer.fill(layer, q * 4, q * 4 + 4);
    buf.quads = q + 1;
  }

  /**
   * Quad buffers are kept between rebuilds rather than grown from nothing
   * every time: toGeometry copies out exactly what it needs, so the same
   * big arrays serve every chunk.
   */
  takeBuffer() {
    const buf = this.spare?.pop() ?? new QuadBuffer();
    buf.quads = 0;
    (this.inUse ??= []).push(buf);
    return buf;
  }

  releaseBuffers() {
    if (!this.inUse?.length) return;
    (this.spare ??= []).push(...this.inUse);
    this.inUse.length = 0;
  }

  maskFor(n) {
    if (!this.mask || this.mask.length < n) this.mask = new Int32Array(n);
    return this.mask;
  }

  /**
   * The non-cube half of a chunk's geometry: every slab, stair and piece of
   * furniture, as a handful of small boxes each rather than the greedy cube
   * pass above — there's no run of ten identical chairs to merge the way a
   * floor of stone merges, so plain per-block boxes cost nothing extra.
   */
  buildProps(chunk) {
    const baseX = chunk.cx * CHUNK_SIZE;
    const baseZ = chunk.cz * CHUNK_SIZE;
    const part = () => ({ position: [], normal: [], color: [], index: [] });
    // Textured like the blocks (`tex`): where in its tile each corner sits, and which tile.
    const parts = () => ({ buf: part(), glow: part(), pane: part(), tex: { ...part(), uv: [], layer: [] } });
    // What stands in a sealed cave (UNDER-2: a whole library) goes with the cave's walls, in a mesh drawn only near you.
    const open = parts(), sealed = parts(), sky = this.sky, wantDeep = !chunk.deepSkipped;
    // Reads the padded copy rebuild just made, so a fence at a chunk's edge
    // sees the fence in the next chunk and joins up with it.
    const vol = this.padded, P2 = PAD * PAD;
    const plants = [];
    for (let ly = this.bottom; ly <= this.top; ly++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const idx = (ly + 1) * P2 + (lz + 1) * PAD + lx + 1;
          const id = vol[idx];
          if (IS_PLANT[id]) { plants.push(id, lx, ly, lz); continue; }
          // Running water and lava are drawn with their sources (emitFlowing).
          if (id <= 0 || IS_CUBE[id] || IS_FLOWING[id] || IS_LAVA_FLOW[id]) continue;
          if (!sky[idx] && !wantDeep) continue;
          const { buf, glow, pane, tex } = sky[idx] ? open : sealed;
          const shape = shapeOf(id);
          if (SLOPED[id]) {
            const at = (dx, dz) => {
              const n = vol[idx + dx + dz * PAD];
              return n > 0 && SLOPE[n] ? { kind: SLOPE[n], facing: FACING[n] } : null;
            };
            const corner = SLOPE[id] ? cornerOf(SLOPE[id], FACING[id], at) : null;
            // A roof piece over a solid wall fills in down to it, in the
            // wall's colour; anywhere else it's a shell with timber under it.
            const below = vol[idx - P2];
            const filled = below > 0 && IS_CUBE[below] && !IS_TRANSPARENT[below];
            const style = roofStyle(roofPart(id)?.mat);
            const g = slopeGeometry(shape, FACING[id], corner, { filled, style });
            const col = baseColor(id), belowCol = filled ? baseColor(below) : col;
            const stair = shape === 'stair';
            for (const b of g.boxes) {
              // A stair's step: its tone by how high it is, its faces by STAIR_SHADE.
              const tone = stair ? STAIR_STEP_TONE[Math.max(0, Math.min(2, Math.round(b.maxY * 3) - 1))] : 1;
              if (TEX_FROM[id]) this.emitTexBox(tex, TEX_FROM[id], lx + b.minX, ly + b.minY, lz + b.minZ, lx + b.maxX, ly + b.maxY, lz + b.maxZ, stair ? STAIR_SHADE : null, tone);
              else this.emitPropBox(buf, lx + b.minX, ly + b.minY, lz + b.minZ, lx + b.maxX, ly + b.maxY, lz + b.maxZ, col, false, stair ? STAIR_SHADE : null, tone);
            }
            for (const f of g.faces) {
              // A roof tile's sides over a wall are drawn with the blocks,
              // in the wall's texture (see emitRoofSides).
              if (f.color === 'below' && roofPart(id)) continue;
              // Its edge over the wall (slopes.js bandedSides) is hidden
              // against a solid block, as the wall under it is.
              if (f.rim) {
                const n = vol[idx + f.out[0] + f.out[2] * PAD];
                if (n > 0 && IS_CUBE[n] && !IS_TRANSPARENT[n]) continue;
              }
              const c = f.color === 'below' ? belowCol : f.color != null ? colorOfHex(f.color) : col;
              this.emitFace(buf, lx, ly, lz, f, c);
            }
            continue;
          }
          if (shape === 'wall') {
            const col = baseColor(id);
            const sides = { px: vol[idx + 1], nx: vol[idx - 1], pz: vol[idx + PAD], nz: vol[idx - PAD] };
            const fenced = Object.values(sides).some((n) => n > 0 && FENCE_RAILS[n]);
            const boxes = wallBoxes({
              px: JOINS_WALL[sides.px], nx: JOINS_WALL[sides.nx], pz: JOINS_WALL[sides.pz], nz: JOINS_WALL[sides.nz],
              up: IS_WALL[vol[idx + P2]], post: fenced,
            });
            for (const b of boxes) this.emitPropBox(buf, lx + b.minX, ly + b.minY, lz + b.minZ, lx + b.maxX, ly + b.maxY, lz + b.maxZ, col);
            for (const [side, n] of Object.entries(sides)) {
              if (!(n > 0) || !FENCE_RAILS[n]) continue;
              const fc = baseColor(n);
              for (const b of fenceStubs(side, FENCE_RAILS[n])) {
                this.emitPropBox(buf, lx + b.minX, ly + b.minY, lz + b.minZ, lx + b.maxX, ly + b.maxY, lz + b.maxZ, fc);
              }
            }
            continue;
          }
          // Rail round a corner is bent round it (propShapes' railCurve).
          const bend = IS_RAIL[id] ? railCurve(railJoins(vol, idx)) : null;
          if (bend) {
            const base = BLOCKS_BY_ID.get(id).color;
            for (const p of bend) this.emitPrism(buf, lx, ly, lz, p, colorOfHex(boxColor(p, base)));
            continue;
          }
          const boxes = shape === 'window'
            ? turn(windowBoxes({ below: vol[idx - P2] === id, above: vol[idx + P2] === id }), FACING[id])
            : shape === 'pillar'
              ? pillarBoxes({ base: !IS_PILLAR[vol[idx - P2]], capital: !IS_PILLAR[vol[idx + P2]] })
            : shape === 'chimney'
              ? chimneyBoxes({ top: !IS_CHIMNEY[vol[idx + P2]] })
            : IS_PATH[id]
              ? pathBoxes({
                px: IS_PATH[vol[idx + 1]], nx: IS_PATH[vol[idx - 1]],
                pz: IS_PATH[vol[idx + PAD]], nz: IS_PATH[vol[idx - PAD]],
              })
            : shape === 'fence' || shape === 'gate' || shape === 'gate_open'
            ? fenceBoxes(shape, {
              px: JOINS_FENCE[vol[idx + 1]], nx: JOINS_FENCE[vol[idx - 1]],
              pz: JOINS_FENCE[vol[idx + PAD]], nz: JOINS_FENCE[vol[idx - PAD]],
            })
            : IS_RAIL[id]
              ? railBoxes(railJoins(vol, idx))
            : IS_RUG[id]
              ? rugBoxes({
                px: IS_RUG[vol[idx + 1]], nx: IS_RUG[vol[idx - 1]],
                pz: IS_RUG[vol[idx + PAD]], nz: IS_RUG[vol[idx - PAD]],
              })
              : DOOR_HALF[id]
                ? (() => {
                  const [hx, hz] = HINGE_STEP[FACING[id] & 3];
                  const local = boxesFor(shape);
                  return turn(doorMirrored(id, vol[idx + hx + hz * PAD]) ? mirrorX(local) : local, FACING[id]);
                })()
                : turn(boxesFor(IS_LEVER[id] && this.leverDown?.(baseX + lx, ly, baseZ + lz) ? `${shape}_down` : shape), FACING[id]);
          // A path's rounded corners are filled with the ground beside them —
          // grass, sand, whatever it's cut into — in that ground's own
          // texture, so the rounding reads as the path's edge, not a notch.
          if (IS_PATH[id]) {
            const joins = { px: IS_PATH[vol[idx + 1]], nx: IS_PATH[vol[idx - 1]], pz: IS_PATH[vol[idx + PAD]], nz: IS_PATH[vol[idx - PAD]] };
            for (const gap of pathCornerGaps(joins)) {
              const ground = gap.sides.map(([dx, dz]) => vol[idx + dx + dz * PAD])
                .find((n) => n > 0 && IS_CUBE[n] && !IS_TRANSPARENT[n] && !IS_PATH[n]);
              if (!ground) continue;
              for (const b of gap.boxes) this.emitTexBox(tex, ground, lx + b.minX, ly + b.minY, lz + b.minZ, lx + b.maxX, ly + b.maxY, lz + b.maxZ);
            }
          }
          const col = baseColor(id);
          if (TEX_FROM[id]) {
            for (const b of boxes) this.emitTexBox(tex, TEX_FROM[id], lx + b.minX, ly + b.minY, lz + b.minZ, lx + b.maxX, ly + b.maxY, lz + b.maxZ);
            continue;
          }
          for (const b of boxes) {
            this.emitPropBox(b.glow ? glow : b.pane ? pane : buf, lx + b.minX, ly + b.minY, lz + b.minZ, lx + b.maxX, ly + b.maxY, lz + b.maxZ,
              b.color != null || b.tone ? colorOfHex(boxColor(b, BLOCKS_BY_ID.get(id).color)) : col, b.glow);
          }
        }
      }
    }
    chunk.propMesh = this.propMeshOf(chunk, open, false);
    chunk.deepProps = this.propMeshOf(chunk, sealed, true);
    if (plants.length) {
      const mesh = plantMeshOf(chunk, plants);
      this.scene.add(mesh);
      this.activeMeshes.add(mesh);
      chunk.plantMesh = mesh;
    }
  }

  /** The props' parts as one mesh in the scene, or null when there are none. */
  propMeshOf(chunk, { buf, glow, pane, tex }, deep) {
    if (!buf.position.length && !glow.position.length && !pane.position.length && !tex.position.length) return null;

    // One mesh, four materials: the ordinary lit props, the glowing parts,
    // the glass, then the textured ones (slabs and stairs).
    const litIndices = buf.index.length;
    const plain = buf.position.length / 3;
    for (const part of [glow, pane, tex]) {
      const offset = buf.position.length / 3;
      for (const k of ['position', 'normal', 'color']) for (const v of part[k]) buf[k].push(v);
      for (const i of part.index) buf.index.push(i + offset);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.position, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normal, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.color, 3));
    geo.setIndex(buf.index);
    geo.addGroup(0, litIndices, 0);
    geo.addGroup(litIndices, glow.index.length, 1);
    if (pane.index.length) geo.addGroup(litIndices + glow.index.length, pane.index.length, 2);
    if (tex.index.length) {
      // Only the textured faces read these; the rest carry zeros.
      const n = buf.position.length / 3, before = plain + (glow.position.length + pane.position.length) / 3;
      const uv = new Float32Array(n * 2), layer = new Float32Array(n);
      uv.set(tex.uv, before * 2);
      layer.set(tex.layer, before);
      geo.setAttribute('tileUv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('layer', new THREE.BufferAttribute(layer, 1));
      geo.addGroup(litIndices + glow.index.length + pane.index.length, tex.index.length, 3);
    }
    geo.computeBoundingSphere();
    freeAfterUpload(geo);

    const mesh = new THREE.Mesh(geo, [propMaterial, glowMaterial, paneMaterial, opaqueMaterial]);
    mesh.position.set(chunk.cx * CHUNK_SIZE, 0, chunk.cz * CHUNK_SIZE);
    mesh.frustumCulled = true;
    mesh.userData.chunk = chunk;
    mesh.userData.deep = deep;
    this.scene.add(mesh);
    this.activeMeshes.add(mesh);
    mesh.castShadow = mesh.receiveShadow = !deep;
    return mesh;
  }

  /**
   * One flat polygon of a sloped piece (see world/slopes.js), shaded by which
   * way it faces the same way a box's faces are.
   */
  emitFace(buf, ox, oy, oz, face, col) {
    const { pts, n } = orient(face.pts, face.out);
    const [nx, ny, nz] = n;
    const shade = (nx * nx * SHADE.px + ny * ny * (ny > 0 ? SHADE.py : SHADE.ny) + nz * nz * SHADE.pz) * (face.tone ?? 1);
    const r = col.r * shade, g = col.g * shade, b = col.b * shade;
    const base = buf.position.length / 3;
    for (const [x, y, z] of pts) {
      buf.position.push(ox + x, oy + y, oz + z);
      buf.normal.push(nx, ny, nz);
      buf.color.push(r, g, b);
    }
    for (let i = 1; i < pts.length - 1; i++) buf.index.push(base, base + i, base + i + 1);
  }

  /**
   * One axis-aligned box, all six faces, in chunk-local space — the same
   * origin/du/dv-and-winding math emitQuad above uses for a full block face,
   * just run over continuous bounds instead of a grid slice, so the winding
   * is proven correct rather than hand-guessed per face.
   */
  emitPropBox(buf, x0, y0, z0, x1, y1, z1, col, flat = false, shades = null, tone = 1) {
    const S = shades ?? SHADE;
    const min = [x0, y0, z0], max = [x1, y1, z1];
    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3, v = (d + 2) % 3;
      for (const sign of [1, -1]) {
        const origin = [0, 0, 0];
        origin[d] = sign > 0 ? max[d] : min[d];
        origin[u] = min[u];
        origin[v] = min[v];
        const du = [0, 0, 0]; du[u] = max[u] - min[u];
        const dv = [0, 0, 0]; dv[v] = max[v] - min[v];

        const nx = d === 0 ? sign : 0, ny = d === 1 ? sign : 0, nz = d === 2 ? sign : 0;
        // Something glowing is lit from inside: barely shaded at all.
        const shade = tone * (flat ? (d === 1 && sign < 0 ? 0.9 : 1)
          : d === 1 ? (sign > 0 ? S.py : S.ny) : d === 0 ? S.px : S.pz);
        const r = col.r * shade, g = col.g * shade, b = col.b * shade;

        const base = buf.position.length / 3;
        buf.position.push(
          origin[0], origin[1], origin[2],
          origin[0] + du[0], origin[1] + du[1], origin[2] + du[2],
          origin[0] + du[0] + dv[0], origin[1] + du[1] + dv[1], origin[2] + du[2] + dv[2],
          origin[0] + dv[0], origin[1] + dv[1], origin[2] + dv[2],
        );
        for (let k = 0; k < 4; k++) {
          buf.normal.push(nx, ny, nz);
          buf.color.push(r, g, b);
        }
        if (sign > 0) buf.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else buf.index.push(base, base + 3, base + 2, base, base + 2, base + 1);
      }
    }
  }

  /**
   * An upright prism at cell (ox, oy, oz): `p.pts`, four corners [x, z]
   * round its floor (either way round), stood from `p.minY` to `p.maxY`.
   * For what can't be an upright box — the pieces of a rail's bend. Its
   * top and its four sides; it sits on something, so no underside.
   */
  emitPrism(buf, ox, oy, oz, p, col) {
    const S = SHADE;
    const pts = p.pts;
    const mx = pts.reduce((t, q) => t + q[0], 0) / pts.length, mz = pts.reduce((t, q) => t + q[1], 0) / pts.length;
    const quad = (v, n, shade) => {
      // Wound to face along n.
      const [a, b, c] = v;
      const cx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
      const cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      const cz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      const vs = cx * n[0] + cy * n[1] + cz * n[2] < 0 ? [v[0], v[3], v[2], v[1]] : v;
      const base = buf.position.length / 3;
      for (const q of vs) {
        buf.position.push(ox + q[0], oy + q[1], oz + q[2]);
        buf.normal.push(n[0], n[1], n[2]);
        buf.color.push(col.r * shade, col.g * shade, col.b * shade);
      }
      buf.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    quad(pts.map(([x, z]) => [x, p.maxY, z]), [0, 1, 0], S.py);
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
      let nx = z1 - z0, nz = -(x1 - x0);
      const len = Math.hypot(nx, nz);
      if (!len) continue;
      nx /= len; nz /= len;
      // Outward: away from the middle.
      if (nx * ((x0 + x1) / 2 - mx) + nz * ((z0 + z1) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
      quad([[x0, p.minY, z0], [x1, p.minY, z1], [x1, p.maxY, z1], [x0, p.maxY, z0]], [nx, 0, nz], Math.abs(nx) * S.px + Math.abs(nz) * S.pz);
    }
  }

  /**
   * A box drawn in a block's texture (`texId`'s): emitPropBox's faces, each
   * carrying where in the tile its corners sit — laid the way a full block's
   * are (see emitQuad: across a wall runs across, up runs up) — and which
   * tile, so a stone slab is stone cut in half, not a grey box.
   */
  emitTexBox(part, texId, x0, y0, z0, x1, y1, z1, shades = null, tone = 1) {
    const before = part.position.length;
    this.emitPropBox(part, x0, y0, z0, x1, y1, z1, baseColor(texId), false, shades, tone);
    const side = layerTable()[texId], end = topLayerTable()[texId];
    for (let p = before; p < part.position.length; p += 3) {
      const x = part.position[p], y = part.position[p + 1], z = part.position[p + 2];
      const n = p / 3;
      const nx = part.normal[n * 3], ny = part.normal[n * 3 + 1];
      if (nx) part.uv.push(z, y);
      else if (ny) part.uv.push(z, x);
      else part.uv.push(x, y);
      part.layer.push(ny ? end : side);
    }
  }

  /**
   * The colour of one leaf face: its block's own tone, its tree's lean of
   * hue, harder face shade than stone gets, and darker the more of it is
   * buried — leaves or wood packed round it, and canopy over its head.
   */
  leafTone(col, d, u, v, sign, slice, i, j) {
    const S = PAD_STRIDE, vol = this.padded;
    const idx = this.yBase + (slice + 1) * S[d] + (j + 1) * S[v] + (i + 1) * S[u];
    const at = (axis) => (axis === d ? slice : axis === u ? i : j);
    const x = this.baseX + at(0), y = at(1) + this.yOffset, z = this.baseZ + at(2);

    const face = d === 1 ? (sign > 0 ? 1 : LEAF_SHADE.under) : LEAF_SHADE.side;
    let buried = 0;
    for (let k = 0; k < 6; k++) if (vol[idx + NEIGHBOURS[k]] > 0) buried++;
    const canopy = vol[idx + 2 * S[1]] > 0 ? LEAF_UNDER_CANOPY : 0;
    const light = face * (1 - LEAF_BURIED * buried - canopy) * (1.02 + 0.08 * hash3(x, y, z));
    // A lean of hue per tree (near enough: per few blocks), and a little
    // per leaf — warmer here, cooler there.
    const lean = (hashInt(x >> 2, z >> 2) - 0.5) * 0.13 + (hash3(z, x, y) - 0.5) * 0.05;
    const t = this.tone;
    t[0] = col.r * light * (1 + lean); t[1] = col.g * light * (1 + lean * 0.25); t[2] = col.b * light * (1 - lean);
    return t;
  }

  emitQuad(byType, id, d, u, v, sign, slice, i, j, w, h, exposed = 0, occl = 0) {
    const key = bufferKeyFor(id);
    let buf = byType.get(key);
    if (!buf) {
      buf = this.takeBuffer();
      byType.set(key, buf);
    }
    if (buf.quads === buf.cap) buf.grow(buf.cap * 2);

    const o = this.origin;
    o[d] = slice + (sign > 0 ? 1 : 0); // the face sits on the far side for +d
    o[u] = i;
    o[v] = j;
    o[1] += this.yOffset;
    const ox = o[0], oy = o[1], oz = o[2];
    const ux = u === 0 ? w : 0, uy = u === 1 ? w : 0, uz = u === 2 ? w : 0;
    const vx = v === 0 ? h : 0, vy = v === 1 ? h : 0, vz = v === 2 ? h : 0;

    // Reverse the winding for negative faces so both stay counter-clockwise
    // seen from outside and back-face culling keeps working. Baked into the
    // vertex order rather than the index, so every quad shares one index
    // pattern: a positive face runs origin, +u, +u+v, +v; a negative one
    // runs origin, +v, +u+v, +u.
    let ax, ay, az, bx, by, bz;
    if (sign > 0) { ax = ux; ay = uy; az = uz; bx = vx; by = vy; bz = vz; }
    else { ax = vx; ay = vy; az = vz; bx = ux; by = uy; bz = uz; }

    const q = buf.quads;
    const P = buf.position, p = q * 12;
    P[p] = ox; P[p + 1] = oy; P[p + 2] = oz;
    P[p + 3] = ox + ax; P[p + 4] = oy + ay; P[p + 5] = oz + az;
    P[p + 6] = ox + ux + vx; P[p + 7] = oy + uy + vy; P[p + 8] = oz + uz + vz;
    P[p + 9] = ox + bx; P[p + 10] = oy + by; P[p + 11] = oz + bz;

    const nx = d === 0 ? sign : 0, ny = d === 1 ? sign : 0, nz = d === 2 ? sign : 0;
    const shade = d === 1 ? (sign > 0 ? SHADE.py : SHADE.ny) : d === 0 ? SHADE.px : SHADE.pz;
    const col = baseColor(id);
    // A patch of ground was one flat colour over hundreds of blocks, which is
    // what made a meadow read as a painted plane rather than a field.
    //
    // Two wobbles, both fixed to the block's position so nothing shimmers as
    // you walk. One moves the lightness; the other pulls the channels apart a
    // little, which is what turns "the same green, dimmer" into "a different
    // green". Brightness alone left a field looking like one colour under
    // patchy cloud — the hue has to move as well, or it is still one colour.
    const vary = VARIATION[id];
    let r = col.r * shade, g = col.g * shade, b = col.b * shade;
    if (IS_WATER[id]) {
      // The surface stands a little under its bank; the colour says how it looks (WaterLook.js).
      if (occl & WATER_TOP) for (let k = 1; k < 12; k += 3) if (d === 1 || P[p + k] > oy) P[p + k] -= WATER_DIP;
      [r, g, b] = d === 1 ? waterColor((occl >> WATER_DEEP & 7) + 1, occl & 15, LIES) : waterColor(0, 0, FALLS);
      occl = 0;
    } else if (LEAFY[id] && exposed) {
      [r, g, b] = this.leafTone(col, d, u, v, sign, slice, i, j);
    } else if (LEAFY[id]) {
      // Inside the canopy, glimpsed through its gaps: in its shade.
      r *= LEAF_INNER; g *= LEAF_INNER; b *= LEAF_INNER;
    } else if (vary) {
      const light = 1 + vary * (patchNoise(ox, oz) - 0.5);
      const skew = vary * 0.55 * (patchNoise(oz + 8191, ox - 3137) - 0.5);
      r *= light - skew;
      g *= light + skew * 0.7;
      b *= light - skew * 0.35;
    }

    const N = buf.normal, C = buf.color;
    for (let k = 0; k < 12; k += 3) {
      N[p + k] = nx; N[p + k + 1] = ny; N[p + k + 2] = nz;
      C[p + k] = r; C[p + k + 1] = g; C[p + k + 2] = b;
    }
    let flip = false;
    if (occl) {
      // The corners in u/v order, then into vertex order, which runs
      // c00 c10 c11 c01 for a positive face and c00 c01 c11 c10 for a
      // negative one (see the winding note above).
      const c00 = occl & 3, c10 = (occl >> 2) & 3, c11 = (occl >> 4) & 3, c01 = (occl >> 6) & 3;
      const tone = this.aoTone;
      tone[0] = AO_LIGHT[c00]; tone[2] = AO_LIGHT[c11];
      if (sign > 0) { tone[1] = AO_LIGHT[c10]; tone[3] = AO_LIGHT[c01]; } else { tone[1] = AO_LIGHT[c01]; tone[3] = AO_LIGHT[c10]; }
      for (let k = 0; k < 4; k++) {
        const at = p + k * 3, m = tone[k];
        C[at] *= m; C[at + 1] *= m; C[at + 2] *= m;
      }
      flip = aoFlip(c00, c10, c11, c01);
    }
    // A log's rings go on its ends: up and down for one standing, along x
    // or z for one lying down.
    const layer = ((!END_SIGN[id] || END_SIGN[id] === sign) && d === END_AXIS[id] ? topLayerTable() : layerTable())[id];
    const L = buf.layer, l = q * 4;
    L[l] = layer; L[l + 1] = layer; L[l + 2] = layer; L[l + 3] = layer;
    // Corners of the quad in tile space: 0,0 to w,h along u and v, so one
    // tile covers one block however many blocks the quad ended up spanning.
    // They follow the vertex order above, which swaps u and v for a
    // negative face.
    //
    // A face across x has u running up the world (y) and v along it, so
    // there the tile is laid the other way round: its across always runs
    // across the wall and its up always up. Without the swap, bark ran
    // sideways and brick courses stood on end on every east and west face
    // — a log looked like planks.
    const U = buf.uv, t = q * 8;
    const swap = d === 0;
    const put = (k, a, b) => { U[t + k] = swap ? b : a; U[t + k + 1] = swap ? a : b; };
    if (sign > 0) {
      put(0, 0, 0); put(2, w, 0); put(4, w, h); put(6, 0, h);
    } else {
      put(0, 0, 0); put(2, 0, h); put(4, w, h); put(6, w, 0);
    }
    // Every quad shares one index pattern, cut from vertex 0 to vertex 2; to
    // cut it the other way, start the quad one vertex round instead. Same
    // corners, same winding, the other diagonal.
    if (flip) {
      rotateOne(P, p, 3); rotateOne(C, p, 3); rotateOne(U, t, 2);
    }
    buf.quads = q + 1;
  }
}

/** Moves a quad's four vertices one place round: 1 2 3 0. */
function rotateOne(arr, at, per) {
  for (let c = 0; c < per; c++) {
    const first = arr[at + c];
    arr[at + c] = arr[at + per + c];
    arr[at + per + c] = arr[at + 2 * per + c];
    arr[at + 2 * per + c] = arr[at + 3 * per + c];
    arr[at + 3 * per + c] = first;
  }
}
