import { formCrown, grove, treeKind, treeLine, wildRock, woodsOf } from '../world/wildGen.js';
import * as THREE from 'three';
import { withHeightFog } from './atmosphere.js';
import { biomeCssColours, waterCssColour } from './biomePalette.js';
import { BIOMES, surfaceFor } from '../config/biomes.js';
import { BLOCKS_BY_ID } from '../config/blocks.js';
import { hash01, FAR_BEACH_PROBES } from '../world/ChunkGen.js';
import { skyGroupsNear, skyRockAt } from '../world/skyPlains.js';
import { skylineAt, kingdomFor } from '../world/kingdom.js';
import { BLOCK_LOOK } from '../world/ChunkMesher.js';

/**
 * The country past where the blocks stop.
 *
 * Real chunks cost memory and meshing time, so only a few hundred blocks of
 * them can be alive at once. Past them stands this: a coarse, terraced
 * heightfield of the ground, sampled straight from the generator, out to the
 * horizon.
 *
 * It used to be one big ring rebuilt around you every 96 blocks, with a hole
 * in the middle whose size depended on how many chunks were still waiting to
 * be meshed. Reported directly: "the terrain moves with me... blocks
 * flicker", worst when flying. Three things were wrong with that. The hole
 * flipped between two sizes as the queue crossed a threshold, so a whole
 * band of fake ground popped in and out on top of the real one. Where the
 * two overlapped they fought over the same pixels. And each rebuild sampled
 * tens of thousands of points in one frame.
 *
 * Now it's tiles fixed in the world, made a few at a time as you travel and
 * never moved or remade once they exist — the ground stays where it is and
 * only your view of it changes. It never overlaps a real chunk, either: the
 * shader discards itself over any chunk that is drawn, from a small mask
 * Game keeps up to date (see setChunkMask), so it only ever fills in where
 * the blocks aren't — past render distance, or a chunk not meshed yet.
 *
 * Three bands, coarser further out, each a ring round the player.
 *
 * The nearest is made of blocks. Reported directly: "I still dont like the
 * render distance fake shapes. They should be blocky." Every cell is a
 * column: flat on top at the real ground height, square-sided down to its
 * lower neighbours, the colour of the block that's really on top there, with
 * the generator's own trees standing in it. The other two are smooth, since
 * the next report was that the distance is "too blocky": see LAYERS.
 */

/**
 * Three bands, finer nearer you.
 *
 * The first, just past the real chunks, is in 4-block steps like the land it
 * carries on from, with the real trees standing where they really stand
 * (`trees: 'real'`, asked of the generator), so a wood does not change shape
 * as you walk up to it.
 *
 * Past 256 blocks the ground is smooth (`smooth`). Reported directly: the
 * distance is "too blocky". A real block is two pixels wide out there, so a
 * real hillside looks smooth, and it was the 12 and 24-block squares that
 * looked like blocks. Sloping faces between shared corners are also far fewer
 * triangles than columns with walls. The woods are soft clumps of crowns,
 * and in the last band only a colour and a swell of the ground.
 */
const LAYERS = [
  // Right from under your feet: it's hidden under every real chunk that's
  // drawn, and it's what fills in for one that hasn't been yet.
  { step: 4, tile: 64, from: 0, to: 256, canopy: 3, trees: 'real', rocks: 4 },
  { step: 8, tile: 192, from: 256, to: 640, canopy: 2, trees: 'clumps', smooth: true, rocks: 4 },
  { step: 24, tile: 384, from: 640, to: 1536, canopy: 0, smooth: true, rocks: 8 },
];
/** Bands hand over in a scatter of pixels this many blocks wide, so no ring shows. */
const BLEND = 16;
/** How far the last band's ground swells under a wood, in blocks. */
const WOOD_SWELL = 7;
/** Where the fine bands hand over to the coarse one, in blocks from you. */
export const SPLIT = 640;
/** How far out the coarse layer reaches — past the fog's far end. */
export const REACH = 1536;
/**
 * How far below the sampled height the fake ground sits. Its terraces are
 * interpolated between samples 8 blocks apart, so right at the edge of the
 * real chunks it can come out a little above the real ground — which would
 * leave a sliver of sky under its edge. Sinking it keeps that edge below.
 */
export const SINK = 1;
/** How far above or below the land's own height a changed chunk is searched for what's on top. */
const BUILT_REACH = 40;
const DARK_STONE = 156, DARK_BRICK = 157, COBBLE = 8, WATER_ID = 11, GRASS_ID = 1, DIRT_ID = 2, STONE_ID = 3;
/** Milliseconds a frame may spend making tiles, once the first lot exist. */
const BUDGET_MS = 3;

export class FarTerrain {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.colours = biomeCssColours().map((css) => new THREE.Color(css));
    this.waterColour = new THREE.Color(waterCssColour());
    // Deep water is darker from near by (render/WaterLook.js), so a wide lake does not change colour halfway.
    this.deepColour = this.waterColour.clone().lerp(new THREE.Color(0x1f5fa8), 0.4);
    this.gen = null;

    // One mask texel per chunk: 255 where a real chunk is drawn.
    this.maskSize = 0;
    this.maskData = null;
    this.maskTexture = null;
    this.uniforms = {
      uCentre: { value: new THREE.Vector2() },
      uMask: { value: null },
      uMaskOrigin: { value: new THREE.Vector2() },
      uMaskBlocks: { value: 1 },
      uWater: { value: this.waterColour },
      uPatch: BLOCK_LOOK.patchTone,
    };
    this.ensureMask(40);
    this.layers = LAYERS.map((spec, i) => ({
      ...spec,
      tiles: new Map(),
      material: this.material(spec, i),
    }));
  }

  /** A band's material: Lambert, drawn only inside its own ring, and never over a real chunk. */
  material(band, i) {
    const mat = withHeightFog(new THREE.MeshLambertMaterial({ vertexColors: true, fog: true }));
    // On top of the mist's own patch. This used to replace it, so the far land
    // stood clear and hard behind misty near land.
    const mist = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      mist.call(mat, shader, renderer);
      Object.assign(shader.uniforms, this.uniforms, {
        uFrom: { value: band.from }, uTo: { value: band.to },
      });
      shader.vertexShader = `varying vec2 vFarXZ;\n${shader.vertexShader}`
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFarXZ = position.xz;');
      shader.fragmentShader = `
        varying vec2 vFarXZ;
        uniform vec2 uCentre;
        uniform float uFrom;
        uniform float uTo;
        uniform sampler2D uMask;
        uniform vec2 uMaskOrigin;
        uniform float uMaskBlocks;
        uniform vec3 uWater;
        uniform float uPatch;
        float farHash( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1137 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.y ); }
        float farNoise( vec2 x ) {
          vec2 i = floor( x ), f = fract( x );
          f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( farHash( i ), farHash( i + vec2( 1, 0 ) ), f.x ), mix( farHash( i + vec2( 0, 1 ) ), farHash( i + vec2( 1, 1 ) ), f.x ), f.y );
        }
        ${shader.fragmentShader}`
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        {
          vec2 d = vFarXZ - uCentre;
          // The same scatter for both bands at a hand-over: a pixel is one or the other.
          // A tree is not scattered: dots in the air are worse than a clean cut.
          float r = length(d) + (vColor.a > 0.5 && vColor.a < 0.85 ? 0.0 : (farHash(floor(gl_FragCoord.xy)) - 0.5) * BLEND_BLOCKS);
          if (r < uFrom || r >= uTo) discard;
          vec2 m = (vFarXZ - uMaskOrigin) / uMaskBlocks;
          if (m.x >= 0.0 && m.x < 1.0 && m.y >= 0.0 && m.y < 1.0 && texture2D(uMask, m).r > 0.5) discard;
        }`)
        // A vertex's fourth colour is how dry it is, so a shore is a clean line
        // through a square and never a smear the width of it. Then the land's
        // broad light and dark patches, as on the real blocks.
        .replace('#include <color_fragment>', `
        {
          float broad = farNoise(vFarXZ * 0.031) - 0.5, small = farNoise(vFarXZ * 0.13 + 7.0) - 0.5;
          if (vColor.a < 0.35 + small * 0.4) diffuseColor.rgb = uWater;
          else {
            // Block by block, a little lighter or darker, the leaves (0.7) more
            // than the ground (1.0), until a block is smaller than a pixel.
            float leafy = step(vColor.a, 0.85);
            vec3 cell = floor(vMistWorld * mix(1.0, 0.6, leafy) + 0.01);
            float size = length(fwidth(vMistWorld));
            float speck = farHash(cell.xz + cell.y * vec2(17.3, 9.7)) - 0.5;
            diffuseColor.rgb *= 1.0 + speck * mix(0.07, 0.62, leafy) * clamp(1.6 - size * 0.7, 0.0, 1.0);
          }
          if (vColor.a >= 0.35 + small * 0.4) diffuseColor.rgb *= vColor.rgb * (1.0 + uPatch * (1.6 * broad + 1.2 * small)) * vec3(1.0 + uPatch * 0.55 * broad, 1.0, 1.0 - uPatch * 0.7 * broad);
        }`)
        .replaceAll('BLEND_BLOCKS', `min(${BLEND.toFixed(1)}, uFrom + uTo)`);
    };
    mat.customProgramCacheKey = () => `far-band-${i}-v5`;
    return mat;
  }

  /**
   * Keeps the tiles around (x, z): makes the missing ones nearest first,
   * forgets the ones left far behind. Everything within reach is made at
   * once the first time unless initialBudgetMs is supplied (normal play);
   * after that only a few milliseconds' worth a frame.
   */
  update(gen, x, z, { budgetMs = BUDGET_MS, initialBudgetMs = Infinity, world = null } = {}) {
    if (!gen) return;
    this.world = world;
    if (gen !== this.gen) {
      this.clear();
      this.gen = gen;
    }
    this.uniforms.uCentre.value.set(x, z);
    const first = this.layers.every((l) => !l.tiles.size);
    const deadline = performance.now() + (first ? initialBudgetMs : budgetMs);
    let made = 0;
    this.layers.forEach((layer) => {
      const { from, to } = layer;
      this.forgetFar(layer, x, z, from, to);
      for (const [tx, tz] of this.wanted(layer, x, z, from, to)) {
        const key = `${tx},${tz}`;
        if (!layer.tiles.has(key)) {
          // One non-interruptible tile is minimum progress, just like a chunk
          // in the other queues; later tiles must fit the shared allowance.
          if (made && performance.now() > deadline) return;
          this.makeTile(layer, tx, tz);
          made++;
        }
      }
    });
  }

  /** Tiles overlapping the band between `from` and `to` around (x, z), nearest first. */
  wanted(layer, x, z, from, to) {
    const t = layer.tile;
    const out = [];
    for (let tx = Math.floor((x - to) / t); tx <= Math.floor((x + to) / t); tx++) {
      for (let tz = Math.floor((z - to) / t); tz <= Math.floor((z + to) / t); tz++) {
        const near = distToTile(x, z, tx * t, tz * t, t);
        const far = farToTile(x, z, tx * t, tz * t, t);
        if (near < to && far > from) out.push([tx, tz, near]);
      }
    }
    return out.sort((a, b) => a[2] - b[2]);
  }

  forgetFar(layer, x, z, from, to) {
    const t = layer.tile;
    for (const [key, mesh] of layer.tiles) {
      const [tx, tz] = key.split(',').map(Number);
      // A tile's worth of slack either way, so wandering back and forth
      // over a line doesn't make and forget the same tile over and over.
      if (distToTile(x, z, tx * t, tz * t, t) > to + t || farToTile(x, z, tx * t, tz * t, t) < from - t) {
        this.group.remove(mesh);
        mesh.geometry.dispose();
        layer.tiles.delete(key);
      }
    }
  }

  /**
   * One square of the world on a fixed grid, in columns of `step` blocks
   * (`steps`) or as one smooth sheet (`slopes`), with its woods on it.
   */
  makeTile(layer, tx, tz) {
    const out = new Shape();
    if (layer.smooth) this.slopes(out, layer, tx, tz);
    else this.steps(out, layer, tx, tz);
    this.skyRocks(out, layer, tx * layer.tile, tz * layer.tile);
    const mesh = new THREE.Mesh(out.geometry(), layer.material);
    mesh.userData.far = true;
    mesh.userData.tileX = tx;
    mesh.userData.tileZ = tz;
    mesh.visible = !this.tileCovered(layer, tx, tz);
    this.group.add(mesh);
    layer.tiles.set(`${tx},${tz}`, mesh);
    return mesh;
  }

  /** The near band's ground: flat columns and the walls between them. */
  steps(out, layer, tx, tz) {
    const { step, tile } = layer;
    const cells = tile / step;
    const x0 = tx * tile, z0 = tz * tile;
    const gen = this.gen;

    // One ring beyond the tile, so a wall on its edge knows what's next door.
    const n = cells + 2;
    const cols = new Array(n * n);
    for (let gz = 0; gz < n; gz++) {
      for (let gx = 0; gx < n; gx++) {
        cols[gz * n + gx] = this.column(x0 + (gx - 1) * step, z0 + (gz - 1) * step, step, layer.canopy);
      }
    }
    const at = (gx, gz) => cols[(gz + 1) * n + gx + 1];

    // Tops first, a run of level ground in one colour as one face — most of
    // the country is flat, and this is most of the saving.
    for (let gz = 0; gz < cells; gz++) {
      for (let gx = 0; gx < cells;) {
        const c = at(gx, gz);
        if (c.detail) { gx++; continue; }
        let run = 1;
        while (gx + run < cells && !at(gx + run, gz).detail && at(gx + run, gz).top === c.top && at(gx + run, gz).colour.equals(c.colour)) run++;
        const xa = x0 + gx * step, xb = xa + run * step, za = z0 + gz * step, zb = za + step;
        quad(out, [xa, c.top, za], [xa, c.top, zb], [xb, c.top, zb], [xb, c.top, za], [0, 1, 0], c.colour);
        gx += run;
      }
    }
    for (let gz = 0; gz < cells; gz++) {
      for (let gx = 0; gx < cells; gx++) {
        const c = at(gx, gz);
        const xa = x0 + gx * step, xb = xa + step, za = z0 + gz * step, zb = za + step;
        if (c.detail) {
          this.detail(out, xa, za, step, c, (dx, dz) => at(gx + dx, gz + dz));
          continue;
        }
        // Water is a flat sheet: the ground under it shows through nowhere.
        if (c.water) continue;
        for (const [dx, dz, nx, nz] of [[1, 0, 1, 0], [-1, 0, -1, 0], [0, 1, 0, 1], [0, -1, 0, -1]]) {
          const o = at(gx + dx, gz + dz);
          const x = dx > 0 ? xb : xa, z = dz > 0 ? zb : za;
          const strips = o.detail ? Math.round(step / o.detail[0].size) : 1;
          for (let k = 0; k < strips; k++) {
            const edge = o.detail?.[dx ? k * strips + (dx > 0 ? 0 : strips - 1) : (dz > 0 ? 0 : strips - 1) * strips + k];
            const low = edge?.top ?? o.top;
            if (low >= c.top) continue;
            const a = (dx ? za : xa) + k * step / strips, b = a + step / strips;
            const face = (lo, hi, colour) => {
              if (dx) quad(out, [x, lo, a], [x, hi, a], [x, hi, b], [x, lo, b], [nx, 0, nz], colour);
              else quad(out, [a, lo, z], [b, lo, z], [b, hi, z], [a, hi, z], [nx, 0, nz], colour);
            };
            // A cliff or a sea stack is rock under its turf.
            if (c.wall && c.top - low > 5) { face(c.top - 2, c.top, c.side); face(low, c.top - 2, c.wall); }
            else face(low, c.top, c.side);
          }
        }
        if (c.canopy && layer.trees !== 'real') this.clump(out, xa, za, step, c.top, c.canopy);
      }
    }
    if (layer.trees === 'real') this.trees(out, x0, z0, tile);
  }

  /**
   * The far bands' ground: one sloping sheet through the real heights at
   * every `step`, shaded by its slope, with whatever has been built standing
   * on it in blocks.
   */
  slopes(out, layer, tx, tz) {
    const { step, tile } = layer, cells = tile / step, n = cells + 3;
    const x0 = tx * tile, z0 = tz * tile, half = step >> 1;
    const pts = new Array(n * n);
    // One ring beyond the tile: a corner on its edge takes its slope, and so
    // its light, from both sides, the same as the next tile's copy of it.
    for (let gz = 0; gz < n; gz++) {
      for (let gx = 0; gx < n; gx++) {
        const c = pts[gz * n + gx] = this.column(x0 + (gx - 1) * step - half, z0 + (gz - 1) * step - half, step, layer.canopy, false);
        if (c.swell) c.top += c.swell;
      }
    }
    const at = (gx, gz) => pts[(gz + 1) * n + gx + 1];
    // A stream crossing one corner is a blue spot on a hillside: water is
    // water only beside other water.
    for (let gz = 0; gz <= cells; gz++) {
      for (let gx = 0; gx <= cells; gx++) {
        const c = at(gx, gz);
        if (!c.water) continue;
        const round = [at(gx - 1, gz), at(gx + 1, gz), at(gx, gz - 1), at(gx, gz + 1)];
        c.puddle = round.filter((o) => o.water).length < 2 && round.find((o) => !o.water);
      }
    }
    const base = out.count, mixed = new THREE.Color();
    for (let gz = 0; gz <= cells; gz++) {
      for (let gx = 0; gx <= cells; gx++) {
        const c = at(gx, gz), wet = c.water && !c.puddle, land = c.puddle || c;
        const sx = (at(gx - 1, gz).top - at(gx + 1, gz).top) / (2 * step), sz = (at(gx, gz - 1).top - at(gx, gz + 1).top) / (2 * step);
        const l = 1 / Math.hypot(sx, 1, sz);
        // Steps seen from far off: the steeper, the more of their sides.
        if (!wet) mixed.copy(land.colour).lerp(land.side, Math.min(0.6, Math.max(0, Math.hypot(sx, sz) - 0.2) * 0.9));
        else mixed.copy(colourOf(SAND)); // what shows on the dry half of a shore
        const tone = wet ? 1 : 0.95 + 0.1 * hash01(x0 + gx * step, z0 + gz * step, 0x51a7);
        out.vertex(x0 + gx * step, c.top, z0 + gz * step, wet ? 0 : sx * l, wet ? 1 : l, wet ? 0 : sz * l, mixed, tone, wet ? 0 : 1);
      }
    }
    const w = cells + 1;
    for (let gz = 0; gz < cells; gz++) {
      for (let gx = 0; gx < cells; gx++) {
        const a = base + gz * w + gx, b = a + 1, c = a + w, d = c + 1;
        // Split along the flatter diagonal, so a ridge is a ridge.
        if (Math.abs(at(gx, gz).top - at(gx + 1, gz + 1).top) <= Math.abs(at(gx + 1, gz).top - at(gx, gz + 1).top)) out.index.push(a, c, d, a, d, b);
        else out.index.push(a, c, b, b, c, d);
      }
    }
    const ground = (gx, gz) => Math.min(at(gx, gz).top, at(gx + 1, gz).top, at(gx, gz + 1).top, at(gx + 1, gz + 1).top);
    const built = new Map();
    const builtCell = (gx, gz) => {
      const key = gz * 1024 + gx;
      if (!built.has(key)) built.set(key, this.builtAt(x0 + gx * step, z0 + gz * step, step) ? this.column(x0 + gx * step, z0 + gz * step, step, 0) : null);
      return built.get(key);
    };
    for (let gz = 0; gz < cells; gz++) {
      for (let gx = 0; gx < cells; gx++) {
        const xa = x0 + gx * step, za = z0 + gz * step, here = builtCell(gx, gz);
        if (here?.detail) {
          const low = ground(gx, gz);
          this.detail(out, xa, za, step, { detail: here.detail }, (dx, dz) => (inTile(gx + dx, gz + dz, cells) && builtCell(gx + dx, gz + dz)) || { top: low }, low);
          continue;
        }
        const c = at(gx, gz);
        if (c.canopy && layer.trees === 'clumps') this.clump(out, xa, za, step, c.top, c.canopy);
      }
    }
  }

  /**
   * The Sky Plains' rocks over a tile (world/skyPlains.js): their real shape
   * in columns of `rocks` blocks, grass on top and stone under, with their
   * trees. In the tile's own mesh, so a group in the sky costs no draw call,
   * and the mask hides each part as its real chunk is drawn.
   */
  skyRocks(out, layer, x0, z0) {
    const { tile, rocks: step } = layer, gen = this.gen, half = step >> 1;
    if (!gen?.biomes || !gen.treeAt) return;
    for (const g of skyGroupsNear(gen, x0 + tile / 2, z0 + tile / 2, tile * 0.71)) {
      const grass = colourOf(GRASS_ID), earth = colourOf(DIRT_ID), stone = colourOf(STONE_ID);
      const turf = grass.clone().lerp(earth, 0.3); // green hanging over the rim
      const cols = new Map();
      const at = (x, z) => {
        const key = `${x},${z}`;
        if (!cols.has(key)) cols.set(key, skyRockAt(gen, x + half, z + half));
        return cols.get(key);
      };
      const from = (v, lo) => Math.max(lo, Math.floor(v / step) * step);
      for (const r of g.rocks) {
        for (let x = from(r.x - r.r, x0); x <= r.x + r.r && x < x0 + tile; x += step) for (let z = from(r.z - r.r, z0); z <= r.z + r.r && z < z0 + tile; z += step) {
          const c = at(x, z);
          if (c?.rock !== r) continue;
          const xb = x + step, zb = z + step, y0 = c.bottom, y1 = c.top;
          quad(out, [x, y1, z], [x, y1, zb], [xb, y1, zb], [xb, y1, z], [0, 1, 0], grass);
          quad(out, [x, y0, z], [xb, y0, z], [xb, y0, zb], [x, y0, zb], [0, -1, 0], stone);
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const o = at(x + dx * step, z + dz * step), px = dx > 0 ? xb : x, pz = dz > 0 ? zb : z;
            const face = (lo, hi, colour) => {
              if (hi <= lo) return;
              if (dx) quad(out, [px, lo, z], [px, hi, z], [px, hi, zb], [px, lo, zb], [dx, 0, 0], colour);
              else quad(out, [x, lo, pz], [xb, lo, pz], [xb, hi, pz], [x, hi, pz], [0, 0, dz], colour);
            };
            if (!o) {
              face(Math.max(y0, y1 - 1), y1, turf);
              face(Math.max(y0, y1 - 3), y1 - 1, earth);
              face(y0, y1 - 3, stone);
            } else face(y0, Math.min(o.bottom, y1), stone);
          }
        }
      }
      if (layer.canopy === 0) continue;
      for (const t of g.trees) {
        if (t.x < x0 || t.z < z0 || t.x >= x0 + tile || t.z >= z0 + tile) continue;
        const { r, below, above } = crownSize(t.tree), top = t.tree.ground + t.tree.trunk;
        post(out, t.x + 0.5, t.z + 0.5, 0.5, t.tree.ground, top - below * 0.5, colourOf(t.tree.style.wood));
        crown(out, t.x + 0.5, top, t.z + 0.5, r, below, above, colourOf(t.tree.style.leaves), hash01(t.x, t.z, 0x33c1), 6, CROWN_RINGS);
      }
    }
  }

  /** Whether the chunk at (x, z) is loaded and has been changed: its trees may be felled. */
  changed(x, z) {
    const world = this.world;
    return !!world?.hasChunk?.(x >> 4, z >> 4) && !!world.getChunk(x >> 4, z >> 4)?.touched;
  }

  /** The real trees of a tile, one rounded crown and a trunk each. */
  trees(out, x0, z0, tile) {
    const gen = this.gen;
    if (!gen.treeAt) return;
    for (let z = z0; z < z0 + tile; z++) {
      for (let x = x0; x < x0 + tile; x++) {
        const tree = gen.treeAt(x, z);
        if (!tree || this.changed(x, z)) continue;
        const big = tree.giant, foot = tree.ground - SINK, top = foot + tree.trunk;
        const { r, below, above } = crownSize(tree);
        const at = big ? 1 : 0.5;
        post(out, x + at, z + at, big ? 1 : 0.5, foot, top - below * 0.5, colourOf(tree.style.wood));
        crown(out, x + at, top, z + at, r, below, above, colourOf(tree.style.leaves), hash01(x, z, 0x33c1), 6, CROWN_RINGS);
      }
    }
  }

  /**
   * What stands on one column of the world, asked of the generator the same
   * way ChunkGen.fill builds the real thing: how high the ground is, whether
   * it's under water, the block on top and the one showing down its sides,
   * and how wooded it is.
   */
  column(x, z, step, canopyHeight = 3, sampleBuilt = true) {
    const gen = this.gen;
    const cx = x + (step >> 1), cz = z + (step >> 1);
    // What's been built (#130): the Stone Kingdom's walls and towers stand
    // up on the horizon (Phase 7e), and anything you've built or dug in a
    // chunk you've changed shows as it really is.
    const built = sampleBuilt && this.builtAt(x, z, step);
    if (built) {
      if (step <= 4) return built;
      // Only occupied cells need extra samples. A roof edge or narrow tower
      // must not raise a whole 12/24-metre square to its tallest point.
      const count = Math.ceil(step / 4), size = step / count;
      built.detail = [];
      for (let dz = 0; dz < count; dz++) for (let dx = 0; dx < count; dx++) {
        built.detail.push({ ...this.column(x + dx * size, z + dz * size, size, canopyHeight, true), dx, dz, size });
      }
      return built;
    }
    const water = gen.waterLevelAt(cx, cz);
    const h = gen.heightAt(cx, cz);
    const index = gen.biomeIndexAt(cx, cz);
    const biome = BIOMES[index];
    if (water) { const colour = water - h >= 4 ? this.deepColour : this.waterColour; return { top: water - SINK, water: true, colour, side: colour }; }
    // The same shore as the real ground (ChunkGen.beachAt): low, and by the sea.
    const beach = gen.beachAt ? gen.beachAt(cx, cz, h, undefined, FAR_BEACH_PROBES) : h <= SEA_LEVEL + BEACH_BAND;
    // A cliff shows its rock from afar too.
    const wild = !!biome && !!gen.wildAt?.(cx);
    const bare = !beach && step <= 12 && !!gen.shaped && (wild || biome?.surface.rock === STONE) && gen.bareAt(cx, cz);
    const rock = wild && bare ? wildRock(gen, cx, h, cz, index) : STONE;
    const topId = biome ? (beach ? SAND : bare ? rock : wild ? gen.topAt(cx, cz, index, h) : surfaceFor(biome, h)) : null;
    const colour = topId != null ? colourOf(topId) : (this.colours[index] ?? this.colours[0]);
    // Half the earth's colour down the sides: a real grass block has turf
    // hanging over it, and dark brown walls drew a line round every step.
    const side = biome ? colour.clone().lerp(colourOf(beach ? SAND : bare ? rock : wild ? gen.surfaceOf(cx, index).under : biome.surface.under), 0.45) : colour;
    const col = { top: h - SINK, water: false, colour, side, wall: wild && step <= 12 ? colourOf(wildRock(gen, cx, h - 5, cz, index)) : null, canopy: null };
    // Woods: each column is wooded as often as its biome grows trees, so a
    // forest is a solid roof of leaves and a meadow has a lone clump here
    // and there — seen from far off, which is all this is for.
    // LAND-2: which of a country's trees stand here, and how thick its groves are.
    const kind = wild ? treeKind(woodsOf(index), cx, cz, gen.seed) : biome?.trees, trees = wild && kind?.chance ? { ...kind, chance: kind.chance * grove(gen, cx, cz, biome) } : kind;
    if (gen.treeAt && trees?.chance && !beach && !bare && ((wild ? treeLine(index) : biome.treeMaxHeight) ?? 999) >= h && !(wild && topId === SAND)) {
      const density = Math.min(1, trees.chance * 28);
      const leaves = colourOf(trees.leaves);
      if (canopyHeight > 0) {
        col.canopy = { density, height: canopyHeight, colour: leaves, pink: trees.leaves === WHITE_LEAVES, seed: gen.seed ?? 0 };
        // The floor of a dense wood, glimpsed between the crowns, is in their shade.
        if (step > 4) col.colour = col.colour.clone().lerp(leaves, density * 0.5).multiplyScalar(1 - density * 0.25);
      } else {
        // Out at the horizon the woods are only the colour of the ground.
        col.colour = col.colour.clone().lerp(leaves, density * 0.85).multiplyScalar(1 - density * 0.12);
        col.swell = density * WOOD_SWELL;
      }
    }
    return col;
  }

  /**
   * A column that something has been built on, or null: the city's
   * skyline where it stands, or the real top of a chunk you've changed —
   * a few points across the column, the tallest of them.
   */
  builtAt(x, z, step) {
    const city = skylineAt(this.gen, x, z, step);
    if (city != null) {
      const k = kingdomFor(this.gen);
      const raised = city > k.y + 1;
      return { top: city, water: false, colour: colourOf(raised ? DARK_STONE : COBBLE), side: colourOf(DARK_BRICK), canopy: null };
    }
    const world = this.world;
    if (!world?.hasChunk) return null;
    let best = null;
    const quarter = Math.max(1, step >> 2);
    for (const [sx, sz] of [[1, 1], [3, 1], [1, 3], [3, 3]]) {
      const px = x + sx * quarter, pz = z + sz * quarter;
      if (!world.hasChunk(px >> 4, pz >> 4)) continue;
      const chunk = world.getChunk(px >> 4, pz >> 4);
      if (!chunk?.touched) continue;
      const ground = this.gen.heightAt(px, pz);
      for (let y = Math.min(world.height - 1, ground + BUILT_REACH); y >= Math.max(0, ground - BUILT_REACH); y--) {
        const id = world.getBlock(px, y, pz);
        if (id === 0) continue;
        if (!best || y + 1 > best.top) best = { top: y + 1, id };
        break;
      }
    }
    if (!best) return null;
    return { top: best.top - SINK, water: best.id === WATER_ID, colour: colourOf(best.id), side: colourOf(best.id), canopy: null };
  }

  /**
   * Forgets the tiles over (x, z) in every band, so they're made again from
   * how the world is now — called when you change a chunk (#130).
   */
  invalidateAt(x, z) {
    for (const layer of this.layers) {
      const key = `${Math.floor(x / layer.tile)},${Math.floor(z / layer.tile)}`;
      const mesh = layer.tiles.get(key);
      if (!mesh) continue;
      this.group.remove(mesh);
      mesh.geometry.dispose();
      layer.tiles.delete(key);
    }
  }

  /** Fine columns only within a built coarse cell, sharing the same tile/mask. */
  detail(out, x, z, step, c, neighbour, floor = -Infinity) {
    const n = Math.round(step / c.detail[0].size);
    for (const d of c.detail) {
      if (d.top <= floor + 1.5) continue; // the smooth ground already stands here
      const xa = x + d.dx * d.size, za = z + d.dz * d.size, xb = xa + d.size, zb = za + d.size;
      quad(out, [xa,d.top,za], [xa,d.top,zb], [xb,d.top,zb], [xb,d.top,za], [0,1,0], d.colour);
      if (d.water) continue;
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const gx = d.dx + dx, gz = d.dz + dz;
        let other;
        if (gx >= 0 && gx < n && gz >= 0 && gz < n) other = c.detail[gz*n+gx];
        else {
          const across = neighbour(gx < 0 ? -1 : gx >= n ? 1 : 0, gz < 0 ? -1 : gz >= n ? 1 : 0);
          // The neighbouring coarse cell may carry its own detail grid.
          other = across.detail?.[((gz+n)%n)*n + ((gx+n)%n)] ?? across;
        }
        if (other.top >= d.top) continue;
        const low = Math.max(other.top, floor);
        if (dx) {
          const xx = dx > 0 ? xb : xa;
          quad(out,[xx,low,za],[xx,d.top,za],[xx,d.top,zb],[xx,low,zb],[dx,0,0],d.side);
        } else {
          const zz = dz > 0 ? zb : za;
          quad(out,[xa,low,zz],[xb,low,zz],[xb,d.top,zz],[xa,d.top,zz],[0,0,dz],d.side);
        }
      }
      if (d.canopy) this.clump(out, xa, za, d.size, d.top, d.canopy);
    }
  }

  /** A square's woods: one soft clump of crowns, or none, as often as the biome grows trees. */
  clump(out, x, z, step, top, wood) {
    const roll = hash01(x, z, wood.seed ^ 0x7ee5);
    if (roll >= wood.density) return;
    const a = hash01(x, z, wood.seed ^ 0x19f3), b = hash01(x, z, wood.seed ^ 0x2b11), size = step / 8;
    const colour = wood.pink && hash01(x >> 3, z >> 3, wood.seed ^ 0x4b10) < 0.4 ? colourOf(PINK_LEAVES) : wood.colour;
    const tall = (2.4 + 2.2 * a + wood.height * 0.5) * (0.5 + size * 0.5);
    crown(out, x + step * (0.3 + 0.4 * b), top + 1.5 + tall, z + step * (0.3 + 0.4 * a), step * (0.56 + 0.14 * b), tall, tall * 1.15, colour, roll / wood.density, 5, CLUMP_RINGS);
  }

  /** A square mask of `size` chunks a side; remade only if the size changes. */
  ensureMask(size) {
    if (this.maskSize === size) return;
    this.maskTexture?.dispose();
    this.maskSize = size;
    this.maskData = new Uint8Array(size * size);
    this.maskTexture = new THREE.DataTexture(this.maskData, size, size, THREE.RedFormat, THREE.UnsignedByteType);
    this.maskTexture.magFilter = THREE.NearestFilter;
    this.maskTexture.minFilter = THREE.NearestFilter;
    this.maskTexture.needsUpdate = true;
    this.uniforms.uMask.value = this.maskTexture;
  }

  /**
   * Which chunks are drawn for real, so nothing is drawn over them: a square
   * of `size` chunks starting at chunk (cx0, cz0), and `drawn(cx, cz)`.
   * Only uploads when something actually changed.
   */
  setChunkMask(cx0, cz0, size, drawn, chunkSize) {
    const resized = this.maskSize !== size;
    this.ensureMask(size);
    const data = this.maskData;
    let changed = resized || this.maskChunkSize !== chunkSize
      || this.uniforms.uMaskOrigin.value.x !== cx0 * chunkSize
      || this.uniforms.uMaskOrigin.value.y !== cz0 * chunkSize;
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const v = drawn(cx0 + i, cz0 + j) ? 255 : 0;
        if (data[j * size + i] !== v) { data[j * size + i] = v; changed = true; }
      }
    }
    if (!changed) return;
    this.maskChunkSize = chunkSize;
    this.uniforms.uMaskOrigin.value.set(cx0 * chunkSize, cz0 * chunkSize);
    this.uniforms.uMaskBlocks.value = size * chunkSize;
    this.maskTexture.needsUpdate = true;
    // A fully masked tile cannot contribute a pixel. Skip its draw call and
    // vertex work instead of submitting it just to discard every fragment.
    for (const layer of this.layers) for (const mesh of layer.tiles.values()) {
      mesh.visible = !this.tileCovered(layer, mesh.userData.tileX, mesh.userData.tileZ);
    }
  }

  /** Conservative coverage includes the maximum-edge walls' neighbouring chunk. */
  tileCovered(layer, tx, tz) {
    const chunkSize = this.maskChunkSize;
    if (!(chunkSize > 0)) return false;
    const origin = this.uniforms.uMaskOrigin.value;
    const x0 = Math.floor((tx * layer.tile - origin.x) / chunkSize);
    const z0 = Math.floor((tz * layer.tile - origin.y) / chunkSize);
    const x1 = Math.floor(((tx + 1) * layer.tile - origin.x) / chunkSize);
    const z1 = Math.floor(((tz + 1) * layer.tile - origin.y) / chunkSize);
    if (x0 < 0 || z0 < 0 || x1 >= this.maskSize || z1 >= this.maskSize) return false;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (!this.maskData[z * this.maskSize + x]) return false;
    }
    return true;
  }

  /** Every tile mesh standing, across both layers. */
  get meshes() {
    return this.layers.flatMap((l) => [...l.tiles.values()]);
  }

  /** How many triangles are standing in for the distance. */
  get triangles() {
    return this.meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0);
  }

  setVisible(on) {
    this.group.visible = on;
  }

  clear() {
    for (const layer of this.layers) {
      for (const mesh of layer.tiles.values()) {
        this.group.remove(mesh);
        mesh.geometry.dispose();
      }
      layer.tiles.clear();
    }
  }

  dispose() {
    this.clear();
    this.scene.remove(this.group);
    for (const layer of this.layers) layer.material.dispose();
    this.maskTexture?.dispose();
  }
}

/** Distance from (x, z) to the nearest point of a square tile. */
function distToTile(x, z, tx, tz, size) {
  const dx = Math.max(tx - x, 0, x - (tx + size));
  const dz = Math.max(tz - z, 0, z - (tz + size));
  return Math.hypot(dx, dz);
}

/** Distance from (x, z) to the furthest corner of a square tile. */
function farToTile(x, z, tx, tz, size) {
  const dx = Math.max(Math.abs(tx - x), Math.abs(tx + size - x));
  const dz = Math.max(Math.abs(tz - z), Math.abs(tz + size - z));
  return Math.hypot(dx, dz);
}

const SAND = 6, STONE = 3, WHITE_LEAVES = 42, PINK_LEAVES = 517;
/** The same shoreline ChunkGen draws: dry ground this close to the sea is sand. */
const SEA_LEVEL = 100, BEACH_BAND = 4;
const blockColours = new Map();
function colourOf(id) {
  let c = blockColours.get(id);
  if (!c) {
    c = new THREE.Color(BLOCKS_BY_ID.get(id)?.color ?? 0x888888);
    blockColours.set(id, c);
  }
  return c;
}

const inTile = (gx, gz, cells) => gx >= 0 && gz >= 0 && gx < cells && gz < cells;

/** Geometry being gathered: corners, their normals and colours (the fourth: 1 dry, 0 water), and faces. */
class Shape {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.index = [];
  }

  get count() {
    return this.position.length / 3;
  }

  vertex(x, y, z, nx, ny, nz, colour, tone = 1, dry = 1) {
    this.position.push(x, y, z);
    this.normal.push(nx, ny, nz, 0);
    this.color.push(colour.r * tone, colour.g * tone, colour.b * tone, dry);
  }

  /** Normals and colours in bytes: 20 bytes a corner where it was 36. */
  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.normal, (v) => Math.round(v * 127)), 4, true));
    geo.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.color, (v) => Math.round(Math.min(1, v) * 255)), 4, true));
    geo.setIndex(this.index);
    geo.computeBoundingSphere();
    return geo;
  }
}

/** One flat face, its corners in any order round it; wound to face `n`. */
function quad(out, a, b, c, d, n, colour) {
  const base = out.count;
  for (const p of [a, b, c, d]) out.vertex(p[0], p[1], p[2], n[0], n[1], n[2], colour);
  // Which way round the corners go decides which side is the front.
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const dot = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
  if (dot >= 0) out.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  else out.index.push(base, base + 2, base + 1, base, base + 3, base + 2);
}

/** A crown's fourth colour: dry, and marked as leaves for the shader. */
const LEAFY = 0.7;
/** Where a crown's rings lie from its bottom (-1) to its top (1). */
const CROWN_RINGS = [-0.8, -0.05, 0.62], CLUMP_RINGS = [-0.62, 0.42];

/**
 * A crown of leaves as a rounded lump: rings of `sides` corners and a point
 * on top, no two the same, the light running round it. Open underneath,
 * which is never seen from out here. A box of leaves cost 10 faces of its
 * own; this is 15 to 30 triangles for a whole tree.
 */
function crown(out, x, y, z, r, below, above, colour, salt, sides, rings) {
  const base = out.count, turn = salt * 6.283, tone = 0.78 + ((salt * 7.3) % 1) * 0.2;
  rings.forEach((t, k) => {
    const wide = r * Math.sqrt(1 - t * t), h = y + t * (t < 0 ? below : above);
    for (let i = 0; i < sides; i++) {
      const a = turn + ((i + k * 0.5) / sides) * 6.283, bump = 0.8 + ((salt * 53 + i * 0.37 + k * 0.61) % 1) * 0.42;
      const nx = Math.cos(a), nz = Math.sin(a), ny = t + 0.45, l = 1 / Math.hypot(nx, ny, nz);
      out.vertex(x + nx * wide * bump, h, z + nz * wide * bump, nx * l, ny * l, nz * l, colour, tone * (0.8 + 0.2 * (t + 1) * 0.75), LEAFY);
    }
  });
  out.vertex(x, y + above * 0.88, z, 0, 1, 0, colour, tone * 1.06, LEAFY);
  const tip = base + rings.length * sides;
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    for (let k = 0; k < rings.length - 1; k++) {
      const a = base + k * sides + i, b = base + k * sides + j, c = a + sides, d = b + sides;
      out.index.push(a, c, b, b, c, d);
    }
    const last = base + (rings.length - 1) * sides;
    out.index.push(last + i, tip, last + j);
  }
}

/** A trunk, three-sided. */
function post(out, x, z, half, bottom, top, colour) {
  const base = out.count;
  for (let i = 0; i < 3; i++) {
    const nx = Math.cos(i * 2.094), nz = Math.sin(i * 2.094);
    out.vertex(x + nx * half, bottom, z + nz * half, nx, 0, nz, colour, 0.85);
    out.vertex(x + nx * half, top, z + nz * half, nx, 0, nz, colour, 0.7);
  }
  for (let i = 0; i < 3; i++) {
    const a = base + i * 2, b = base + ((i + 1) % 3) * 2;
    out.index.push(a, a + 1, b, b, a + 1, b + 1);
  }
}

/** How wide and deep the real tree's leaves are round the top of its trunk (ChunkGen's treeShape and plantGiant). */
function crownSize(tree) {
  if (tree.form && !tree.giant) return formCrown(tree);
  if (tree.giant) {
    if (tree.form === 'spire') return { r: tree.crown * 0.85, below: tree.trunk * 0.5, above: 6 };
    if (tree.form === 'tiered') return { r: tree.crown, below: tree.trunk * 0.4, above: 5 };
    return { r: tree.crown + 1, below: 5, above: 5 };
  }
  const canopy = tree.canopy ?? 2;
  if (tree.size === 'tall' || tree.size === 'towering') return { r: canopy + 0.9, below: canopy, above: canopy * 0.8 + 1.6 };
  return { r: canopy + 0.8, below: 1.2, above: 3 };
}
