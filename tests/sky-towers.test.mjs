import { ChunkGen } from '../src/world/ChunkGen.js';
import { LAND } from '../src/world/landform.js';
import { Chunk } from '../src/world/World.js';
import { skyFor } from '../src/world/skyKingdom.js';

/** PLAY-45: no tree grows into an anchor tower. In one world the top was full of leaves, and the way up to the Sky Kingdom shut. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

let blocked = 0, towers = 0;
for (const seed of [968323, 3, 11, 77, 4242, 90210]) {
  const gen = new ChunkGen({ seed, height: 200, land: LAND });
  gen.sky = true;
  const plan = skyFor(gen), chunks = new Map();
  const at = (x, y, z) => {
    const key = `${x >> 4},${z >> 4}`;
    if (!chunks.has(key)) { const c = new Chunk(x >> 4, z >> 4, 200); gen.fill({}, c); chunks.set(key, c); }
    return chunks.get(key).get(x & 15, y, z & 15);
  };
  for (const t of plan.towers) {
    towers++;
    const own = new Set();
    for (const list of plan.byChunk.values()) for (const [x, y, z] of list) if (Math.abs(x - t.x) < 5 && Math.abs(z - t.z) < 5) own.add(`${x},${y},${z}`);
    let n = 0;
    for (let x = t.x - 3; x <= t.x + 3; x++) for (let z = t.z - 3; z <= t.z + 3; z++) for (let y = t.y; y < t.y + 4; y++) if (!own.has(`${x},${y},${z}`) && at(x, y, z)) n++;
    if (n) { blocked++; console.log(`  seed ${seed}: ${n} blocks on the tower at ${t.x}, ${t.z}`); }
  }
}
ok(`${towers} towers, the top of each is clear (${blocked} are not)`, blocked === 0);
console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
