import { AIR, isFluid, isSystemBlock, shapeOf, lightOf, BLOCKS_BY_ID, ID_COUNT } from '../config/blocks.js';
import { emergingState, installEmergingPlaces, validateEmergingDescriptors } from './emergingPlaceState.js';

export const CHUNK_SIZE = 16;

/**
 * How much of a block's cell is actually solid, in world-space Y — a full
 * cube everywhere, a slab or chair only up to its own half-height hitbox.
 * A stair fills its cell like a cube, but says it's a stair, so you walk
 * straight up a flight of them (see PlayerController.stepUp).
 */
const HALF_SHAPES = new Set(['slab', 'chair', 'lantern', 'firefly', 'bed_foot', 'bed_head', 'bedside_table']);
// An open gate is a gap in the fence anyone walks through; so is an open door.
// A chandelier hangs overhead; you walk under it.
const NO_COLLISION_SHAPES = new Set(['rug', 'rail', 'gate_open', 'door_open', 'door_open_top', 'chandelier', 'trapdoor_open', 'banner_white', 'banner_black', 'banner_fort', 'painting', 'sapling', 'campfire', 'chain',
  // Wall panels lie flat on a wall, a sixteenth thick, like a painting.
  'panel_plain', 'panel_pattern', 'panel_twotone',
  // An egg in the grass, as low as a rug.
  'egg',
  // The storybook look: what hangs from above, and a curl of trim on a roof.
  'vines', 'wisteria', 'fairy_lights', 'curl']);
// UNDER-6: the goblins' lamp hangs overhead, and their door opens like any other.
for (const s of ['chain_lamp', 'brass_door_open', 'brass_door_open_top']) NO_COLLISION_SHAPES.add(s);
for (const s of ['iron_bed', 'iron_bed_head']) HALF_SHAPES.add(s);
// UNDER-4: a lever is as small as a banner's pole.
for (const s of ['lever_floor', 'lever_wall']) NO_COLLISION_SHAPES.add(s);
// PLAY-14..21: wild mushrooms, which you walk through.
for (const s of ['mushroom_red', 'mushroom_lilac', 'mushroom_pale']) NO_COLLISION_SHAPES.add(s);
// Taller than its cell: a fence, or a shut gate, stops you at a block and a
// half — past jumping, and past anything an animal can step.
// LAND-2: wild plants.
NO_COLLISION_SHAPES.add('plant');
const FENCE_HEIGHT = 1.5;
/**
 * Blocks something keeps track of wherever they are: 1 casts light, 2 smokes
 * (a chimney), 4 is a light the land makes itself — lava, a glowing ore —
 * rather than one somebody set there. See scanLights.
 */
const MARKED = new Uint8Array(ID_COUNT);
for (const [id, b] of BLOCKS_BY_ID) {
  MARKED[id] = (b.light ? 1 : 0) | (b.smoke ? 2 : 0) | (b.light && (isFluid(id) || /Ore$/.test(b.en ?? b.name)) ? 4 : 0);
}

/** Where cell `i` of a chunk's data is (the inverse of Chunk.index). */
function cellOf(i) {
  const row = (i / CHUNK_SIZE) | 0;
  return { lx: i % CHUNK_SIZE, lz: row % CHUNK_SIZE, ly: (row / CHUNK_SIZE) | 0 };
}

export class Chunk {
  constructor(cx, cz, height) {
    this.cx = cx;
    this.cz = cz;
    this.height = height;
    this.data = new Uint8Array(CHUNK_SIZE * height * CHUNK_SIZE);
    // Per-chunk rather than one array across the map, because an endless map
    // has no across. Filled at generation and kept, since everything that asks
    // later — the site finder, the settlers, the border — asks long after.
    this.surface = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
    this.biomes = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this.dirty = true;
    this.mesh = null; // populated by ChunkMesher: Map<blockId, InstancedMesh>
    /**
     * Whether a person has changed anything in here.
     *
     * This is what makes an endless world saveable. Land that is exactly what
     * the seed says it is need not be written down at all — it can be made
     * again from the seed in a millisecond. Only the chunks somebody has dug
     * into or built on have to survive, and in a normal game that is a few
     * dozen out of however many thousand you walked across.
     */
    this.touched = false;
  }

  index(lx, ly, lz) {
    return (ly * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
  }

  get(lx, ly, lz) {
    if (ly < 0 || ly >= this.height) return AIR;
    return this.data[this.index(lx, ly, lz)];
  }

  set(lx, ly, lz, value) {
    if (value > 0xff && this.data.BYTES_PER_ELEMENT === 1) this.widen();
    this.data[this.index(lx, ly, lz)] = value;
  }

  /**
   * Two bytes a cell from now on. A chunk starts at one, which holds every
   * block numbered up to 255 — all the land generation makes — and only
   * widens when a block past that is put in it. See blocks.js ID_LIMIT.
   */
  widen() {
    if (this.data.BYTES_PER_ELEMENT === 1) this.data = Uint16Array.from(this.data);
  }

  surfaceAt(lx, lz) {
    return this.surface[lz * CHUNK_SIZE + lx];
  }

  biomeAt(lx, lz) {
    return this.biomes[lz * CHUNK_SIZE + lx];
  }
}

/**
 * The world, which no longer ends.
 *
 * It used to be a fixed grid of chunks made in one pass and serialised whole,
 * which capped it at 256 blocks a side: 512 came to 4.2MB and would not
 * reliably survive a browser's storage. That cap was visible from inside the
 * game — standing in the middle you could see the edge of the map, because
 * there were only 128 blocks of land in any direction and the fog started
 * eating them at 95.
 *
 * Now chunks are made when something asks for one, from a generator that
 * needs only a position and the seed, and they are forgotten again when you
 * walk far enough away. What gets written down is the seed plus the handful of
 * chunks you actually changed. A world is a few kilobytes however far you walk
 * across it.
 *
 * Worlds saved under the old scheme still load. They carry their own blocks
 * and their own bounds and stay exactly the size they were — there is no seed
 * behind them to regrow the rest from.
 */
export class World {
  /**
   * @param gen    a ChunkGen. With one, the world is endless. Without, it is a
   *               fixed grid of the given size — which is what a save from
   *               before this change comes back as.
   * @param keep   how many chunks to hold in memory around the player before
   *               forgetting the far ones. Touched chunks are never forgotten.
   */
  constructor({ sizeX = null, sizeZ = null, height = 64, gen = null, keep = 1600 } = {}) {
    this.height = height;
    this.gen = gen;
    this.keep = keep;
    this.endless = !!gen;
    // A fixed world keeps its bounds; an endless one has none.
    this.sizeX = this.endless ? null : sizeX ?? 64;
    this.sizeZ = this.endless ? null : sizeZ ?? 64;
    this.chunks = new Map();
    // Where every placed light-emitting block is, keyed by position — kept
    // up to date by setBlock and scanned in from any chunk that arrives with
    // land already in it (generation never places one itself, so a freshly
    // made chunk needs no scan; a loaded save might already have one). See
    // LightManager, which reads this to light only whichever lanterns are
    // actually nearest the player rather than all of them at once.
    this.lights = new Map();
    // Every chimney, the same way — see render/SmokeView.js.
    this.smokes = new Map();

    if (this.endless) {
      // Wherever the settlement actually is — the same point the biome map's
      // own home bias is centred on (gen.biomes.centreX/centreZ), so this is
      // never a second copy that can drift from it. Used to be hardcoded to
      // the origin, on the reasoning that an endless world has no natural
      // middle so the origin may as well be it; StarterWorld.settleOrigin
      // now moves the settlement to wherever real water actually turned up
      // (see its own note — water is no longer carved to order), so this has
      // to follow rather than assume. A fresh world starts both at (0, 0)
      // until settleOrigin runs and updates both together; a reloaded one
      // picks the real spot straight back up, because gen is always built
      // with the persisted homeX/homeZ before World's own constructor runs.
      this.centreX = gen.biomes.centreX;
      this.centreZ = gen.biomes.centreZ;
    } else {
      this.chunksX = Math.ceil(this.sizeX / CHUNK_SIZE);
      this.chunksZ = Math.ceil(this.sizeZ / CHUNK_SIZE);
      this.centreX = Math.floor(this.sizeX / 2);
      this.centreZ = Math.floor(this.sizeZ / 2);
      // A fixed world keeps the flat maps it always had. It is the old thing,
      // unchanged — there is no seed behind it and nothing to gain by moving
      // its bookkeeping into the chunks.
      this.surfaceHeightMap = new Int16Array(this.sizeX * this.sizeZ);
      this.biomeMap = new Uint8Array(this.sizeX * this.sizeZ);
      for (let cx = 0; cx < this.chunksX; cx++) {
        for (let cz = 0; cz < this.chunksZ; cz++) {
          this.chunks.set(chunkKey(cx, cz), new Chunk(cx, cz, height));
        }
      }
    }
  }

  /**
   * The chunk covering a chunk coordinate, made on the spot if it does not
   * exist yet and the world is endless.
   *
   * `create: false` asks without causing generation — what the mesher and the
   * cull pass want, since neither should drag a continent into being by
   * looking at it.
   */
  getChunk(cx, cz, create = true) {
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) return existing;
    if (!this.endless || !create) return undefined;
    const chunk = new Chunk(cx, cz, this.height);
    this.chunks.set(key, chunk);
    this.gen.fill(this, chunk);
    // A place the land comes with — a city's lanterns, a camp's fire — is
    // written straight into the chunk, never through setBlock, so it would
    // never light. Not lava or glowing ore: there's no end of those down
    // there, and they're not what anybody is looking for a glow from.
    this.scanLights(chunk, { placedOnly: true });
    return chunk;
  }

  /** Installs untouched worker terrain, preserving any intervening sync generation/edit. */
  acceptGeneratedChunk({ cx, cz, height, data, surface, biomes }) {
    if (!this.endless || height !== this.height || this.hasChunk(cx, cz)) return null;
    if (!(data instanceof Uint8Array || data instanceof Uint16Array)
      || data.length !== CHUNK_SIZE * this.height * CHUNK_SIZE
      || !(surface instanceof Int16Array) || surface.length !== CHUNK_SIZE * CHUNK_SIZE
      || !(biomes instanceof Uint8Array) || biomes.length !== CHUNK_SIZE * CHUNK_SIZE) return null;
    const chunk = new Chunk(cx, cz, this.height);
    chunk.data = data;
    chunk.surface = surface;
    chunk.biomes = biomes;
    this.chunks.set(chunkKey(cx, cz), chunk);
    this.scanLights(chunk, { placedOnly: true });
    return chunk;
  }

  /** Whether a chunk has been made yet. Never generates. */
  hasChunk(cx, cz) {
    return this.chunks.has(chunkKey(cx, cz));
  }

  inBounds(x, y, z) {
    if (y < 0 || y >= this.height) return false;
    if (this.endless) return true;
    return x >= 0 && x < this.sizeX && z >= 0 && z < this.sizeZ;
  }

  getBlock(x, y, z) {
    x |= 0; y |= 0; z |= 0;
    if (!this.inBounds(x, y, z)) return AIR;
    const cx = x >> 4, cz = z >> 4;
    const chunk = this.getChunk(cx, cz);
    if (!chunk) return AIR;
    return chunk.get(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE);
  }

  isCollidable(x, y, z) {
    return this.collisionBoxAt(x, y, z) != null;
  }

  /**
   * The solid hitbox at a block cell, in world-space Y, or null for nothing
   * there to stand on or walk into. Every ordinary block returns its own
   * full cell; a slab, stair or chair returns only its bottom half (see
   * HALF_SHAPES); a rug returns nothing at all, so it's just floor you walk
   * straight over. X/Z stay the full cell for every shape — only the height
   * is ever partial — which is what PlayerController's vertical collision
   * actually snaps to, rather than assuming every solid cell is a full block
   * tall the way the old binary isCollidable did.
   */
  collisionBoxAt(x, y, z) {
    x |= 0; y |= 0; z |= 0;
    if (y < 0) return { minY: y, maxY: y + 1 }; // treat below-world as solid floor
    if (!this.inBounds(x, y, z)) return null;
    const id = this.getBlock(x, y, z);
    // Water and lava are waded and swum through, not stood on.
    if (id === AIR || isFluid(id)) return null;
    const shape = shapeOf(id);
    // Nor crops: you walk through a field.
    if (NO_COLLISION_SHAPES.has(shape) || shape.startsWith('crop') || shape.startsWith('fplant_')) return null;
    if (HALF_SHAPES.has(shape)) return { minY: y, maxY: y + 0.5 };
    // A slab in the top half of its cell: a ceiling you walk under, or a
    // floor half a block up.
    if (shape === 'slab_top') return { minY: y + 0.5, maxY: y + 1 };
    // A wardrobe stands taller than you; nothing climbs it.
    if (shape === 'gear_clock') return { minY: y, maxY: y + 1.4 };
    if (shape === 'wardrobe' || shape === 'ledger_shelf') return { minY: y, maxY: y + 1.9 };
    // A path sits a sixteenth under the ground beside it.
    if (shape === 'path') return { minY: y, maxY: y + 0.9375 };
    if (shape === 'stair' || shape === 'roof' || shape === 'roof_hi') return { minY: y, maxY: y + 1, stair: true };
    // Half-pitch pieces and the caps on a ridge or a peak come up half way.
    if (shape.startsWith('roof')) return { minY: y, maxY: y + 0.5, stair: true };
    if (shape === 'fence' || shape === 'gate' || shape === 'wall') return { minY: y, maxY: y + FENCE_HEIGHT };
    // A shut trapdoor is a floor high in its cell: stood on, walked under.
    if (shape === 'trapdoor') return { minY: y + 0.8125, maxY: y + 1 };
    // And one shut on the floor is a low step, like a slab's thinner cousin.
    if (shape === 'trapdoor_low') return { minY: y, maxY: y + 0.1875 };
    if (shape === 'teleport_pad') return { minY: y, maxY: y + 0.125 };
    return { minY: y, maxY: y + 1 };
  }

  isSolid(x, y, z) {
    return this.getBlock(x, y, z) !== AIR;
  }

  /** World furniture such as bedrock: can't be broken or sold. */
  isIndestructible(x, y, z) {
    return isSystemBlock(this.getBlock(x, y, z));
  }

  surfaceHeight(x, z) {
    x |= 0; z |= 0;
    if (!this.endless) {
      if (x < 0 || x >= this.sizeX || z < 0 || z >= this.sizeZ) return 0;
      return this.surfaceHeightMap[x * this.sizeZ + z];
    }
    const cx = x >> 4, cz = z >> 4;
    return this.getChunk(cx, cz).surfaceAt(x - cx * CHUNK_SIZE, z - cz * CHUNK_SIZE);
  }

  /** Records a new ground height for a column, after something reshaped it. */
  setSurfaceHeight(x, z, h) {
    x |= 0; z |= 0;
    if (!this.endless) {
      if (x < 0 || x >= this.sizeX || z < 0 || z >= this.sizeZ) return;
      this.surfaceHeightMap[x * this.sizeZ + z] = h;
      return;
    }
    const cx = x >> 4, cz = z >> 4;
    const chunk = this.getChunk(cx, cz);
    chunk.surface[(z - cz * CHUNK_SIZE) * CHUNK_SIZE + (x - cx * CHUNK_SIZE)] = h;
  }

  /**
   * MINI-8: hides blocks for a close-up without changing the world a save
   * keeps. The cells are set to air for drawing and collision (not a player's
   * edit: `touched` is left alone) and remembered in `hidden`; every save
   * reads chunk data through `savedData`, which puts the originals back, so
   * no save, autosave or page-close save can store a hidden cell as air.
   */
  hideBlocks(cells) {
    this.hidden ??= new Map();
    for (const c of cells) {
      const key = `${c.x},${c.y},${c.z}`;
      if (this.hidden.has(key)) continue;
      this.hidden.set(key, { x: c.x, y: c.y, z: c.z, id: this.getBlock(c.x, c.y, c.z) });
      this.setBlock(c.x, c.y, c.z, AIR, { byHand: false });
    }
  }

  /** Puts every hidden block back as it was. */
  restoreHidden() {
    if (!this.hidden?.size) return;
    const cells = [...this.hidden.values()];
    this.hidden.clear();
    for (const c of cells) this.setBlock(c.x, c.y, c.z, c.id, { byHand: false });
  }

  /** `chunk`'s blocks as a save must store them: hidden cells hold their original block. */
  savedData(chunk) {
    if (!this.hidden?.size) return chunk.data;
    let out = null;
    for (const c of this.hidden.values()) {
      if ((c.x >> 4) !== chunk.cx || (c.z >> 4) !== chunk.cz) continue;
      out ??= chunk.data.slice();
      out[chunk.index(c.x - chunk.cx * CHUNK_SIZE, c.y, c.z - chunk.cz * CHUNK_SIZE)] = c.id;
    }
    return out ?? chunk.data;
  }

  /** Marks every chunk overlapping a region as changed, so it gets saved. */
  keepRegion(minX, minZ, maxX, maxZ) {
    for (let cx = minX >> 4; cx <= maxX >> 4; cx++) {
      for (let cz = minZ >> 4; cz <= maxZ >> 4; cz++) {
        const chunk = this.getChunk(cx, cz);
        if (chunk) chunk.touched = true;
      }
    }
  }

  /** The biome index a column ended up in. */
  biomeIndex(x, z) {
    x |= 0; z |= 0;
    if (!this.endless) {
      if (x < 0 || x >= this.sizeX || z < 0 || z >= this.sizeZ) return 0;
      return this.biomeMap[x * this.sizeZ + z];
    }
    const cx = x >> 4, cz = z >> 4;
    return this.getChunk(cx, cz).biomeAt(x - cx * CHUNK_SIZE, z - cz * CHUNK_SIZE);
  }

  /** Sets a block, marks the owning chunk (and touching neighbors) dirty for remeshing. Returns previous value. */
  setBlock(x, y, z, value, { byHand = true } = {}) {
    x |= 0; y |= 0; z |= 0;
    if (!this.inBounds(x, y, z)) return AIR;
    const cx = x >> 4, cz = z >> 4;
    const chunk = this.getChunk(cx, cz);
    if (!chunk) return AIR;
    const lx = x - cx * CHUNK_SIZE, lz = z - cz * CHUNK_SIZE;
    const prev = chunk.get(lx, y, lz);
    chunk.set(lx, y, lz, value);
    chunk.dirty = true;
    // Generation writes with byHand: false. Everything else is somebody
    // changing the world, and a changed chunk has to be written down.
    if (byHand) chunk.touched = true;
    const edge = (ox, oz) => {
      const n = this.getChunk(cx + ox, cz + oz, false);
      if (n) n.dirty = true;
    };
    if (lx === 0) edge(-1, 0);
    if (lx === CHUNK_SIZE - 1) edge(1, 0);
    if (lz === 0) edge(0, -1);
    if (lz === CHUNK_SIZE - 1) edge(0, 1);
    if (prev !== value) this.trackLight(x, y, z, value);
    return prev;
  }

  /** Keeps `lights` in step with a single block change. */
  trackLight(x, y, z, value) {
    const key = `${x},${y},${z}`;
    const light = lightOf(value);
    if (light) this.lights.set(key, { x, y, z, light });
    else this.lights.delete(key);
    if (MARKED[value] & 2) this.smokes.set(key, { x, y, z });
    else this.smokes.delete(key);
  }

  /**
   * Finds every light-emitting block (and chimney) already in a chunk's data
   * — see `lights`. Anything that writes a chunk's data other than through
   * setBlock has to call this after: loading a save, from this device or
   * the account, and generation. `placedOnly` leaves out lava and glowing
   * ore (see MARKED).
   */
  scanLights(chunk, { placedOnly = false } = {}) {
    const baseX = chunk.cx * CHUNK_SIZE, baseZ = chunk.cz * CHUNK_SIZE;
    const data = chunk.data;
    // Half of a chunk is air: four cells of it are passed over at a time.
    const four = data.BYTES_PER_ELEMENT === 1 && !(data.byteOffset & 3) ? new Uint32Array(data.buffer, data.byteOffset, data.length >> 2) : null;
    for (let i = 0; i < data.length; i++) {
      if (four && !(i & 3) && four[i >> 2] === 0) { i += 3; continue; }
      const m = MARKED[data[i]];
      if (!m || (placedOnly && m & 4)) continue;
      const id = data[i];
      const { lx, ly, lz } = cellOf(i);
      const x = baseX + lx, z = baseZ + lz, key = `${x},${ly},${z}`;
      const light = lightOf(id);
      if (light) this.lights.set(key, { x, y: ly, z, light });
      if (m & 2) this.smokes.set(key, { x, y: ly, z });
    }
  }

  /** Lets go of a chunk's lights and chimneys: it's leaving memory, or about to be written over. */
  forgetLights(chunk) {
    const baseX = chunk.cx * CHUNK_SIZE, baseZ = chunk.cz * CHUNK_SIZE;
    const data = chunk.data;
    for (let i = 0; i < data.length; i++) {
      if (!MARKED[data[i]]) continue;
      const { lx, ly, lz } = cellOf(i);
      const key = `${baseX + lx},${ly},${baseZ + lz}`;
      this.lights.delete(key);
      this.smokes.delete(key);
    }
  }

  dirtyChunks() {
    const list = [];
    for (const chunk of this.chunks.values()) if (chunk.dirty) list.push(chunk);
    return list;
  }

  *allChunks() {
    yield* this.chunks.values();
  }

  /**
   * Makes sure every chunk within `radius` blocks of a point exists.
   * Returns the ones it had to make, so the caller can queue them for meshing.
   */
  ensureAround(x, z, radius) {
    if (!this.endless) return [];
    const made = [];
    const c = Math.ceil(radius / CHUNK_SIZE);
    const px = Math.floor(x) >> 4, pz = Math.floor(z) >> 4;
    for (let dx = -c; dx <= c; dx++) {
      for (let dz = -c; dz <= c; dz++) {
        if (dx * dx + dz * dz > c * c) continue;
        if (this.hasChunk(px + dx, pz + dz)) continue;
        made.push(this.getChunk(px + dx, pz + dz));
      }
    }
    return made;
  }

  /**
   * Drops chunks further than `radius` from a point, so walking a long way
   * does not fill memory with country nobody is looking at.
   *
   * Never drops a chunk somebody has changed: that one is the only copy of
   * what they did until the next save, and the seed cannot make it again.
   */
  forgetBeyond(x, z, radius) {
    if (!this.endless) return [];
    const dropped = [];
    const c = radius / CHUNK_SIZE;
    const px = Math.floor(x) / CHUNK_SIZE, pz = Math.floor(z) / CHUNK_SIZE;
    for (const [key, chunk] of this.chunks) {
      if (chunk.touched) continue;
      const dx = chunk.cx - px, dz = chunk.cz - pz;
      if (dx * dx + dz * dz <= c * c) continue;
      this.chunks.delete(key);
      dropped.push(chunk);
    }
    // Light/smoke records are sparse. Sweeping them once avoids reading every
    // block in hundreds of departing chunks on the same streaming frame.
    if (dropped.length) {
      const forgotten = new Set(dropped.map(chunk => chunkKey(chunk.cx, chunk.cz)));
      for (const records of [this.lights, this.smokes]) for (const [key, at] of records) {
        if (forgotten.has(chunkKey(at.x >> 4, at.z >> 4))) records.delete(key);
      }
    }
    return dropped;
  }

  /**
   * `keepBounds` — a claimed-land rectangle, in block coordinates — asks for
   * every chunk touching it to come along too, touched or not.
   *
   * Untouched land regenerating from the seed is fine right up until the
   * generator itself changes between sessions: the code that reshapes a
   * chunk on demand is whatever is running *now*, not whatever was running
   * when the player last saw it, so ground they built next to could be
   * gone or a different height entirely the next time it comes back into
   * memory. That only matters where somebody has something at stake in the
   * ground staying put — their own claimed land — so this keeps the save
   * bounded to that rather than to everywhere anyone has ever walked.
   */
  serialize({ keepBounds = null } = {}) {
    if (this.endless) {
      // The seed is the world. Only what somebody changed has to come with it
      // — plus their own claimed land, in full, so it can never shift under them.
      const chunks = [];
      const included = new Set();
      const push = (chunk) => {
        if (included.has(chunk)) return;
        included.add(chunk);
        // The ground heights come along rather than being worked out again
        // from the blocks. Guessing got 96% of them right, and the 4% it
        // missed are the ones somebody had reshaped — which is the only
        // reason this chunk is being saved at all. It is 256 numbers, and
        // they run-length encode to almost nothing on level ground.
        chunks.push({
          cx: chunk.cx,
          cz: chunk.cz,
          rle: rleEncode(this.savedData(chunk)),
          surface: Array.from(chunk.surface),
        });
      };
      for (const chunk of this.chunks.values()) {
        if (chunk.touched) push(chunk);
      }
      if (keepBounds) {
        for (let cx = keepBounds.minX >> 4; cx <= keepBounds.maxX >> 4; cx++) {
          for (let cz = keepBounds.minZ >> 4; cz <= keepBounds.maxZ >> 4; cz++) {
            push(this.getChunk(cx, cz));
          }
        }
      }
      return {
        endless: true,
        height: this.height,
        seed: this.gen.seed,
        homeX: this.gen.biomes.centreX,
        homeZ: this.gen.biomes.centreZ,
        depths: this.gen.depths ?? 0,
        land: this.gen.land ?? 0,
        emergingPlaces: emergingState(this.gen.emergingPlaces).places,
        chunks,
      };
    }
    const chunks = [];
    for (const chunk of this.chunks.values()) {
      chunks.push({ cx: chunk.cx, cz: chunk.cz, rle: rleEncode(this.savedData(chunk)) });
    }
    return {
      sizeX: this.sizeX,
      sizeZ: this.sizeZ,
      height: this.height,
      surfaceHeightMap: Array.from(this.surfaceHeightMap),
      biomeMap: Array.from(this.biomeMap),
      chunks,
    };
  }

  static deserialize(json, { makeGen } = {}) {
    if (json.endless) {
      validateEmergingDescriptors(json.emergingPlaces);
      const gen = makeGen({ seed: json.seed, height: json.height, homeX: json.homeX ?? 0, homeZ: json.homeZ ?? 0, depths: json.depths ?? 0, land: json.land ?? 0 });
      installEmergingPlaces(gen, json.emergingPlaces);
      const world = new World({
        height: json.height,
        gen,
      });
      for (const c of json.chunks) {
        // Generate the land first, then lay the player's changes over it, so a
        // chunk they half-dug keeps the ground around the hole.
        const chunk = world.getChunk(c.cx, c.cz);
        world.forgetLights(chunk);
        chunk.data = rleDecode(c.rle, chunk.data.length);
        chunk.touched = true;
        chunk.dirty = true;
        if (c.surface) chunk.surface.set(c.surface);
        else world.gen.resurface(chunk);   // saves from before the heights rode along
        world.scanLights(chunk);
      }
      return world;
    }
    const world = new World({ sizeX: json.sizeX, sizeZ: json.sizeZ, height: json.height });
    if (json.surfaceHeightMap) world.surfaceHeightMap = Int16Array.from(json.surfaceHeightMap);
    // Worlds saved before biomes existed have none; they are all meadow, which
    // is what index 0 is and what they actually look like.
    if (json.biomeMap) world.biomeMap = Uint8Array.from(json.biomeMap);
    for (const c of json.chunks) {
      const chunk = world.getChunk(c.cx, c.cz);
      if (!chunk) continue;
      world.forgetLights(chunk);
      chunk.data = rleDecode(c.rle, chunk.data.length);
      chunk.dirty = true;
      world.scanLights(chunk);
    }
    return world;
  }
}

/**
 * A key for a chunk coordinate that works for negative coordinates too.
 *
 * Numeric rather than a template string: getBlock is the hottest call in the
 * engine — meshing, raycasting and collision all go through it — and a string
 * key allocates on every single lookup. The offset keeps both halves positive
 * so the pair packs into one exact number.
 */
const KEY_OFFSET = 1 << 20;
function chunkKey(cx, cz) {
  return (cx + KEY_OFFSET) * (KEY_OFFSET * 2) + (cz + KEY_OFFSET);
}

export function rleEncode(data) {
  const out = [];
  let i = 0;
  while (i < data.length) {
    const value = data[i];
    let run = 1;
    while (i + run < data.length && data[i + run] === value && run < 65535) run++;
    out.push(value, run);
    i += run;
  }
  return out;
}

/** Back to cells: a byte each, or two if any block in it is numbered past 255. */
export function rleDecode(pairs, length) {
  let wide = false;
  for (let p = 0; p < pairs.length; p += 2) if (pairs[p] > 0xff) { wide = true; break; }
  const out = wide ? new Uint16Array(length) : new Uint8Array(length);
  let i = 0;
  for (let p = 0; p < pairs.length; p += 2) {
    const value = pairs[p], run = pairs[p + 1];
    out.fill(value, i, i + run);
    i += run;
  }
  return out;
}
