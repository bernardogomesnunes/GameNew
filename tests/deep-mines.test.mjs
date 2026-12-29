// UNDER-5: abandoned mines in the walls of the great caves.
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { DEPTHS, galleryAt } from '../src/world/theDeep.js';
import { mineOf, mineChest, MINES_DEPTHS } from '../src/world/deepMines.js';
import { overTown, townSite } from '../src/world/townSite.js';
import { World } from '../src/world/World.js';
import { LOOT, lootFor } from '../src/duilt/Loot.js';
import { isChest, isFluid, shapeOf } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';

let p = 0, f = 0;
const ok = (n, c, more = '') => { if (c) p++; else { f++; console.log('FAIL', n, more); } };
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// The goblins' town (UNDER-6) is not dug yet, but its place is kept: no mine stands in it.
for (let seed = 1; seed <= 24; seed++) {
  const gen = new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: DEPTHS }), t = townSite(gen, 0, 0), m = mineOf(gen, 0, 0);
  ok(`${seed}: there is a place for a town, 48 to 80 blocks out`, t && Math.max(Math.abs(t.x), Math.abs(t.z)) >= 46 && Math.max(Math.abs(t.x), Math.abs(t.z)) <= 80);
  ok(`${seed}: and the first mine is clear of it`, m && !overTown(t, m.x - 5, m.z - 5, m.x + 5, m.z + 5));
}

let found = 0;
for (const seed of [71823, 5, 99, 4242]) {
  const gen = new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: DEPTHS });
  const world = new World({ height: WORLD_HEIGHT, gen });
  const first = mineOf(gen, 0, 0);
  ok(`${seed}: the first is in the gallery under the start, 36 to 70 blocks out`, first && Math.hypot(first.x, first.z) >= 36 && Math.hypot(first.x, first.z) <= 70, first && Math.hypot(first.x, first.z));
  for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
    const m = mineOf(gen, gx, gz);
    if (!m) continue;
    found++;
    const name = `${seed} ${gx},${gz}`;
    const get = (a, h, s) => { const [fx, fz] = STEP[m.dir], [sx, sz] = STEP[(m.dir + 1) & 3]; return world.getBlock(m.x + fx * a + sx * s, m.y + h, m.z + fz * a + sz * s); };
    const soft = (id) => id === 0 || ['rug', 'rail', 'lantern'].includes(shapeOf(id));
    const stands = (a, h, s) => soft(get(a, h, s)) && soft(get(a, h + 1, s)) && (() => { const u = get(a, h - 1, s); return u !== 0 && !isFluid(u); })();
    // Along the drift from the jetty, up or down one at a time.
    const seen = new Set(['-3,0,0']), queue = [[-3, 0, 0]];
    while (queue.length) {
      const [a, h, s] = queue.pop();
      for (const [da, ds] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dh of [0, 1, -1]) {
        const n = [a + da, h + dh, s + ds], key = n.join();
        if (seen.has(key) || a + da < -6 || a + da > 44 || Math.abs(s + ds) > 16 || Math.abs(h + dh) > 4 || !stands(...n)) continue;
        seen.add(key); queue.push(n);
      }
    }
    const reached = [...seen].map((k) => k.split(',').map(Number));
    ok(`${name}: you walk from the jetty to the miners' room`, reached.some(([a]) => a >= 36), Math.max(...reached.map((r) => r[0])));
    ok(`${name}: and into every side drift`, reached.some(([, , s]) => s <= -6) && reached.some(([, , s]) => s >= 8));
    const chests = [];
    for (let a = 0; a <= 42; a++) for (let s = -14; s <= 14; s++) if (isChest(get(a, 0, s))) {
      const [fx, fz] = STEP[m.dir], [sx, sz] = STEP[(m.dir + 1) & 3];
      chests.push(mineChest(gen, m.x + fx * a + sx * s, m.y, m.z + fz * a + sz * s));
    }
    ok(`${name}: two chests, the ledger only in the first mine`, chests.length === 2 && chests.every(Boolean) && chests.includes('deep_mine_ledger') === !!m.home, chests.join());
    let ore = 0;
    for (let a = 5; a <= 30; a++) for (let s = -15; s <= 15; s++) for (let h = -1; h <= 3; h++) if ([379, 38, 39, 40, 254].includes(get(a, h, s))) ore++;
    ok(`${name}: ore at the ends of its drifts`, ore >= 20, ore);
  }
}
ok('about half the other galleries have one', found >= 10 && found <= 30, found);
{
  const before = new ChunkGen({ seed: 5, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: MINES_DEPTHS - 1 });
  ok('an older world has none until its deep is opened further', !mineOf(before, 0, 0) && galleryAt(before, 0, 0));
}
ok('what is in the chests is real', ['deep_mine', 'deep_mine_ledger'].every((k) => LOOT[k].items.every(([id]) => ITEMS_BY_ID.has(id))));
ok('the ledger is always there', lootFor('deep_mine_ledger', 3, 1, 4, 1).goblin_ledger === 1);

console.log(`${p} passed, ${f} failed`);
process.exit(f ? 1 : 0);
