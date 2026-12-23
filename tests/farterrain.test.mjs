import { FarTerrain, SINK, SPLIT, REACH } from '../src/render/FarTerrain.js';
import { BLOCKS_BY_ID } from '../src/config/blocks.js';

/**
 * FarTerrain sampled the generator's raw ground height and coloured every
 * cell by its land biome — never asking whether that ground was actually
 * underwater. A lake or the sea is ground that dips below water level (see
 * ChunkGen.waterLevelAt), so past render distance, where the real chunks
 * stop and this coarse mesh takes over, every body of water just turned
 * back into wrongly-coloured dry land. Reported directly as blocks that
 * looked unrendered right where real water met the horizon.
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const fakeScene = { add() {}, remove() {} };

// A generator with a lake at z < 0 (waterLevelAt returns 40 there) and dry
// land everywhere else, so every sampled cell falls cleanly on one side.
const gen = {
  kingdomCache: null, // isolate lake/land sampling from procedural city roofs
  heightAt: (x, z) => (z < 0 ? 10 : 30),
  biomeIndexAt: () => 0,
  waterLevelAt: (x, z) => (z < 0 ? 40 : 0),
};

const far = new FarTerrain(fakeScene);
far.update(gen, 0, 0);

ok('tiles get built', far.meshes.length > 0);

const waterHex = BLOCKS_BY_ID.get(11)?.color;
const waterRgb = far.waterColour;
ok('the water colour actually is the water block\'s colour', waterRgb.getHex() === waterHex);

let sawWaterVertex = false, sawLandVertex = false, waterVertexIsFlat = true, anyLandAtWaterHeight = false;
for (const mesh of far.meshes) {
  const pos = mesh.geometry.attributes.position.array;
  const colours = mesh.geometry.attributes.color;
  for (let i = 0; i < pos.length / 3; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const r = colours.getX(i), g = colours.getY(i), b = colours.getZ(i);
    // In the smooth bands a corner under water says so in its fourth colour,
    // and the shader paints it; in the near one the face itself is blue.
    const isWaterColoured = colours.getW(i) === 0
      || (Math.abs(r - waterRgb.r) < 0.004 && Math.abs(g - waterRgb.g) < 0.004 && Math.abs(b - waterRgb.b) < 0.004);
    if (z < 0) {
      if (isWaterColoured) {
        sawWaterVertex = true;
        if (y !== 40 - SINK) waterVertexIsFlat = false;
      }
    } else if (!isWaterColoured && z > 0) {
      sawLandVertex = true;
      if (y === 40 - SINK) anyLandAtWaterHeight = true;
    }
  }
}

ok('cells over the lake are coloured like water, not the land biome', sawWaterVertex);
ok('cells on dry land keep their land colour', sawLandVertex);
ok('a water cell sits flat at the water surface, not the ground it is floating on', waterVertexIsFlat);
ok('dry land never gets pulled down to the water height it is not under', !anyLandAtWaterHeight);

// --- reported directly: "the terrain moves with me... blocks flicker" --------
//
// It was one ring rebuilt around you, with its inner edge jumping between two
// sizes as the chunk queue rose and fell, drawn over the real chunks. Now it
// is world-fixed tiles, made a few at a time, masked off wherever a real
// chunk is drawn.

{
  const t = new FarTerrain(fakeScene);
  t.update(gen, 0, 0);
  const firstTiles = new Map(t.layers.map((l, i) => [i, new Map(l.tiles)]));
  ok('the first update makes everything within reach at once', t.layers[0].tiles.size > 20 && t.layers[1].tiles.size > 20);

  // Walk 40 blocks: every tile that was there is the very same mesh, untouched.
  t.update(gen, 40, 0, { budgetMs: 1000 });
  let kept = 0, same = 0;
  for (const [i, before] of firstTiles) {
    for (const [key, mesh] of before) {
      if (!t.layers[i].tiles.has(key)) continue;
      kept++;
      if (t.layers[i].tiles.get(key) === mesh) same++;
    }
  }
  ok(`walking doesn't remake the ground you can already see (${same}/${kept} tiles untouched)`, kept > 0 && same === kept);

  let anyMoved = false;
  for (const mesh of t.meshes) {
    const p = mesh.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      if (p[i] % 4 !== 0 || p[i + 2] % 4 !== 0) { anyMoved = true; break; }
    }
  }
  ok('every vertex sits on the world grid, not offset to wherever you stood', !anyMoved);

  // Fly a long way: new tiles come a few at a time, not all in one frame.
  const before = t.meshes.length;
  t.update(gen, 3000, 0, { budgetMs: 0 });
  ok('far away, a frame with no time to spare makes at most one tile', t.meshes.length <= before + 1);
  for (let i = 0; i < 400; i++) t.update(gen, 3000, 0, { budgetMs: 1000 });
  const reach = t.meshes.every((m) => {
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox;
    const dx = Math.max(b.min.x - 3000, 0, 3000 - b.max.x), dz = Math.max(b.min.z, 0, -b.max.z);
    return Math.hypot(dx, dz) < REACH + 384;
  });
  ok('and the tiles left behind are let go', reach);

  // The mask: drawn chunks are marked, and an unchanged mask isn't re-sent.
  t.setChunkMask(-2, -2, 4, (cx, cz) => cx === 0 && cz === 0, 16);
  ok('a drawn chunk is marked in the mask', t.maskData[2 * 4 + 2] === 255 && t.maskData.reduce((a, b) => a + b, 0) === 255);
  t.maskTexture.needsUpdate = false;
  const version = t.maskTexture.version;
  t.setChunkMask(-2, -2, 4, (cx, cz) => cx === 0 && cz === 0, 16);
  ok('the same mask twice uploads nothing', t.maskTexture.version === version);
  ok('the split between fine and coarse sits past where real chunks reach', SPLIT > 300);
}

// --- near blocks in blocks, further out smooth --------------------------------------------
// Reported directly, first: "I still dont like the render distance fake shapes.
// They should be blocky", and later, once they were: "it's too blocky". So the
// band that touches the real blocks is in blocks, with the real trees standing
// in it, and past 256 blocks, where a real block is two pixels wide, the land
// is one smooth sheet.
{
  const { ChunkGen } = await import('../src/world/ChunkGen.js');
  const LEAF_BYTE = Math.round(0.7 * 255); // what marks a leaf for the shader
  const gen = new ChunkGen({ seed: 4242 });
  const t = new FarTerrain(fakeScene);
  t.gen = gen;
  const near = t.makeTile(t.layers[0], 6, 6).geometry, N = near.attributes.normal, C = near.attributes.color, idx = near.index.array;
  let slanted = 0, faces = 0;
  for (let q = 0; q < idx.length; q += 3) {
    if (C.array[idx[q] * 4 + 3] === LEAF_BYTE) continue; // a tree's crown is round
    faces++;
    const n = [0, 1, 2].map((k) => Math.abs(N.getY(idx[q + k])));
    if (n.some((ny) => ny > 0.02 && ny < 0.98)) slanted++;
  }
  ok(`next to the real blocks the ground is flat tops and upright sides (${faces} faces)`, faces > 50 && slanted === 0);

  // The generator's trees, where they really are.
  let real = 0;
  for (let z = 384; z < 448; z++) for (let x = 384; x < 448; x++) if (gen.treeAt(x, z)) real++;
  let tips = 0;
  for (let i = 0; i < N.count; i++) if (C.array[i * 4 + 3] === LEAF_BYTE && N.getY(i) > 0.99) tips++;
  ok(`and the real trees stand in it, one crown each (${tips} crowns, ${real} trees)`, real > 0 && tips === real);

  for (const [k, band] of t.layers.entries()) {
    if (!band.smooth) continue;
    const at = Math.round(500 * k / band.tile), a = t.makeTile(band, at, 0).geometry, b = t.makeTile(band, at + 1, 0).geometry;
    const cells = band.tile / band.step, edge = (at + 1) * band.tile;
    // The ground is the first (cells + 1) squared corners, one shared by every face round it.
    const row = (g) => { const out = new Map(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < (cells + 1) ** 2; i++) if (p.getX(i) === edge) out.set(p.getZ(i), [p.getY(i), n.array[i * 4], n.array[i * 4 + 1], n.array[i * 4 + 2]].join()); return out; };
    const ra = row(a), rb = row(b);
    ok(`the ${band.from}-block band is one sheet with no crack or seam in its light between tiles`, ra.size === cells + 1 && [...ra].every(([z, v]) => rb.get(z) === v));
  }
  ok('and it is far fewer triangles than columns with walls', t.layers[2].tiles.values().next().value.geometry.index.count / 3 < (384 / 24) ** 2 * 3);
}
{
  const { ChunkGen, FAR_BEACH_PROBES } = await import('../src/world/ChunkGen.js');
  const { BIOMES, surfaceFor } = await import('../src/config/biomes.js');
  const gen = new ChunkGen({ seed: 4242 });
  const t = new FarTerrain(fakeScene);
  t.gen = gen;
  // A column far out is the height and the colour of the real one.
  let checked = 0, right = 0, wooded = 0;
  for (let x = 900; x < 2900 && checked < 60; x += 97) {
    const col = t.column(x, 700, 4);
    if (col.water) continue;
    checked++;
    const h = gen.heightAt(x + 2, 702), b = BIOMES[gen.biomeIndexAt(x + 2, 702)];
    // Sand only on shore that's by the sea (ChunkGen.beachAt), looked for a
    // little less closely out here than up close.
    const top = gen.beachAt(x + 2, 702, h, undefined, FAR_BEACH_PROBES) ? 6 : surfaceFor(b, h);
    if (col.top === h - SINK && col.colour.getHex() === BLOCKS_BY_ID.get(top).color) right++;
    if (col.canopy) wooded++;
  }
  ok(`each far column stands at the real ground height, in the colour of the real top block (${right}/${checked})`, checked > 10 && right === checked);
  ok(`and the woods stand up as leaves (${wooded} wooded columns)`, wooded > 0);
}

process.exit(f ? 1 : 0);
