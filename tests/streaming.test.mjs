import { landmarksNear } from '../src/world/wildPlaces.js';
import { roadAt } from '../src/world/roads.js';
import { generateEndlessWorld } from '../src/world/StarterWorld.js';
import { townSite, EVERY } from '../src/world/townSite.js';
import { vaultOf } from '../src/world/vault.js';
import { ChunkMesher } from '../src/world/ChunkMesher.js';

/**
 * Reported directly: "By moving my avatar, I feel that the terrain moves with
 * me, continuous re-rendering and loading... when I'm flying it's especially
 * noticed."
 *
 * Crossing a chunk line used to generate the whole missing ring at once —
 * thirty-odd chunks in one frame — and flying crosses one about every
 * second. Now streamChunks only lists what's missing, nearest first, and
 * generateQueued works through it a few milliseconds a frame. Driven here
 * through the real Game methods on a game-shaped `this`.
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
const { Game } = await import('../src/Game.js');
const G = Game.prototype;

const { world } = generateEndlessWorld({ seed: 99 });
const mesher = new ChunkMesher({ add() {}, remove() {} });
const game = {
  world, mesher,
  renderDistance: 160,
  remeshQueue: new Set(),
  player: { position: { x: world.centreX, y: 100, z: world.centreZ } },
  chunkDistSq: G.chunkDistSq,
  floorChunk: G.floorChunk,
};

// Fly a long way east in one step: a whole new stretch of country is missing.
game.player.position.x += 2000;
let t0 = performance.now();
G.streamChunks.call(game);
const listMs = performance.now() - t0;
const pcx = Math.floor(game.player.position.x) >> 4, pcz = Math.floor(game.player.position.z) >> 4;
const listed = [...game.genQueue];
ok(`crossing into new country makes nothing on the spot (${listMs.toFixed(1)}ms)`,
  !world.hasChunk(pcx, pcz) && listed.every((c) => !world.hasChunk(c.cx, c.cz)));
ok(`it lists what's missing instead (${game.genQueue.length})`, game.genQueue.length > 100);
ok('nearest first', game.genQueue.every((c, i, a) => i === 0 || a[i - 1].d2 <= c.d2));

// UNDER-6, UNDER-7: where a goblin town and its vault stand is looked for once in every 512 blocks, by the first chunk that asks.
{
  const { centreX, centreZ } = world.gen.biomes, w = 128 * EVERY, at = [(pcx * 16 + 8 - centreX) / w, (pcz * 16 + 8 - centreZ) / w].map((v) => Math.round(v) * EVERY);
  t0 = performance.now();
  townSite(world.gen, ...at); vaultOf(world.gen, ...at);
  const lookMs = performance.now() - t0;
  ok(`looking for a town and its vault takes under 40ms, once (${lookMs.toFixed(1)}ms)`, lookMs < 40);
  t0 = performance.now();
  townSite(world.gen, ...at); vaultOf(world.gen, ...at);
  ok('  and is kept', performance.now() - t0 < 1);
}
// LAND-7: so are the places, the springs and the roads of a new part of the map. Roads are laid by parts of 64 blocks,
// and a chunk asks for those its trees at the edge reach into as well.
{
  const x = pcx * 16 + 8, z = pcz * 16 + 8, look = () => { landmarksNear(world.gen, x, z, 60); for (const a of [-11, 0, 11]) for (const b of [-11, 0, 11]) roadAt(world.gen, x + a, z + b); world.gen.heightAt(x, z); };
  t0 = performance.now();
  look();
  const lookMs = performance.now() - t0;
  ok(`looking for the places and roads there takes under 25ms, once (${lookMs.toFixed(1)}ms)`, lookMs < 25);
  t0 = performance.now();
  look();
  ok('  and is kept', performance.now() - t0 < 1);
}

t0 = performance.now();
G.generateQueued.call(game, 4);
const frameMs = performance.now() - t0;
const madeNow = listed.filter((c) => world.hasChunk(c.cx, c.cz));
// A chunk takes 10 to 15ms here, and one pause of the machine put a single frame over 20. So the same frame is timed
// five times, each in a fresh copy of this world with the places round it looked up as above, and the middle one counts.
const timed = [frameMs];
for (let i = 0; i < 4; i++) {
  const again = generateEndlessWorld({ seed: 99 }).world, { centreX, centreZ } = again.gen.biomes, w = 128 * EVERY;
  const g = { ...game, world: again, genQueue: undefined, streamedAt: null, remeshQueue: new Set() };
  G.streamChunks.call(g);
  const x = pcx * 16 + 8, z = pcz * 16 + 8, at = [(x - centreX) / w, (z - centreZ) / w].map((v) => Math.round(v) * EVERY);
  townSite(again.gen, ...at); vaultOf(again.gen, ...at);
  landmarksNear(again.gen, x, z, 60); for (const a of [-11, 0, 11]) for (const b of [-11, 0, 11]) roadAt(again.gen, x + a, z + b); again.gen.heightAt(x, z);
  t0 = performance.now();
  G.generateQueued.call(g, 4);
  timed.push(performance.now() - t0);
}
const middle = [...timed].sort((a, b) => a - b)[2];
ok(`one frame makes only what fits in its budget (${madeNow.length} chunks, ${timed.map((v) => v.toFixed(1)).join(', ')}ms)`,
  madeNow.length >= 1 && madeNow.length < 12 && middle < 20);
ok('nearest first — the chunk you are over comes first', world.hasChunk(pcx, pcz));
ok('and what it made is queued for a mesh', madeNow.every((c) => game.remeshQueue.has(world.getChunk(c.cx, c.cz))));

// The edge chunk made first has no neighbours yet: it isn't meshed until they exist.
const lonely = [...game.remeshQueue][0];
G.drainRemeshQueue.call(game, 1000);
const hasAll = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => world.hasChunk(c.cx + dx, c.cz + dz));
ok('a chunk waits for its neighbours before it is meshed — no hidden generation inside the mesh budget',
  hasAll(lonely) ? !game.remeshQueue.has(lonely) : game.remeshQueue.has(lonely));

let frames = 0;
while (game.genQueue.length && frames < 2000) { G.generateQueued.call(game, 4); G.drainRemeshQueue.call(game, 6); frames++; }
ok(`the whole ring arrives over a few hundred frames, not one (${frames})`, frames > 5 && !game.genQueue.length);

process.exit(f ? 1 : 0);
