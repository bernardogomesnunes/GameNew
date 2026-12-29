// UNDER-8: tremors: a wall of the great caves splits on a rich seam for a few minutes.
import { readFileSync } from 'node:fs';
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { DEPTHS, galleryAt } from '../src/world/theDeep.js';
import { World } from '../src/world/World.js';
import { findWall, crackCells, closeCells, seamOf } from '../src/world/tremor.js';
import { tickTremor, openCrack, closeCrack, shakeNow, wayTo, OPEN_SECONDS } from '../src/game/GameTremor.js';

let p = 0, f = 0;
const ok = (n, c, more = '') => { if (c) p++; else { f++; console.log('FAIL', n, more); } };
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const DIAMOND = 250, LICHEN = 668, ORES = new Set([38, 39, 40, 250, 254]);

let most = 0;
for (let i = 1; i < 400; i++) { const s = seamOf(dice(i * 77)); if (s.filter((id) => id === DIAMOND).length > 1 || s.length < 9 || s.length > 13) most++; }
ok('a seam is 9 to 13 ores with one diamond at most', most === 0, most);

let found = 0, asked = 0;
for (const seed of [71823, 5, 4242]) {
  const gen = new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: DEPTHS });
  for (const [gx, gz] of [[0, 0], [1, 0], [0, -1]]) {
    const world = new World({ height: WORLD_HEIGHT, gen }), g = galleryAt(gen, gx, gz);
    for (const [i, j] of [[18, 26], [-20, 24], [8, -20]]) {
      const from = { x: g.x + i, y: g.floor + 3, z: g.z + j };
      if (world.getBlock(from.x, from.y + 1, from.z)) continue;
      asked++;
      const wall = findWall(world, from, dice(seed + i));
      if (!wall) continue;
      found++;
      const cells = crackCells(world, wall, dice(90 + i)), far = Math.hypot(wall.x - from.x, wall.z - from.z);
      for (const c of cells) world.setBlock(c.x, c.y, c.z, c.id);
      const air = cells.filter((c) => c.id === 0).length, ore = cells.filter((c) => ORES.has(c.id)).length;
      ok(`${seed} ${gx},${gz}: a crack you can walk into`, air >= 20 && world.getBlock(wall.x, wall.y, wall.z) === 0 && world.getBlock(wall.x, wall.y + 1, wall.z) === 0, air);
      ok(`${seed} ${gx},${gz}: with 8 to 13 ores and a glow in it`, ore >= 8 && ore <= 13 && cells.filter((c) => c.id === LICHEN).length === 1, ore);
      ok(`${seed} ${gx},${gz}: within 45 blocks of you`, far < 45, far);
      ok(`${seed} ${gx},${gz}: no block twice`, new Set(cells.map((c) => `${c.x},${c.y},${c.z}`)).size === cells.length);
      // Two ores dug and a torch put up: those stay as you left them, the rest closes.
      const dug = cells.filter((c) => ORES.has(c.id)).slice(0, 2), torch = cells.find((c) => c.id === 0);
      for (const c of dug) world.setBlock(c.x, c.y, c.z, 0);
      world.setBlock(torch.x, torch.y, torch.z, 533);
      for (const c of closeCells(world, cells)) world.setBlock(c.x, c.y, c.z, c.next);
      ok(`${seed} ${gx},${gz}: it closes round what you did`, dug.every((c) => world.getBlock(c.x, c.y, c.z) === 0) && world.getBlock(torch.x, torch.y, torch.z) === 533
        && cells.every((c) => dug.includes(c) || c === torch || world.getBlock(c.x, c.y, c.z) === c.was || c.was === 0));
      ok(`${seed} ${gx},${gz}: never where you may not dig`, findWall(world, from, dice(3), () => false) === null);
    }
  }
}
ok('most places have a wall to split', found >= asked * 0.6 && found >= 6, `${found} of ${asked}`);

// --- when ---
{
  const gen = new ChunkGen({ seed: 5, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: DEPTHS }), g = galleryAt(gen, 0, 0), world = new World({ height: WORLD_HEIGHT, gen });
  const said = [], d = { sandbox: false, tremor: { wait: null, cells: null, left: 0, warned: false }, territory: { contains: () => true } };
  const spot = [[18, 26], [-20, 24], [8, -20], [24, 0], [-24, 4]].map(([i, j]) => ({ x: g.x + i, y: g.floor + 3, z: g.z + j })).find((q) => !world.getBlock(q.x, q.y + 1, q.z) && findWall(world, q, dice(4)));
  const game = { duilt: d, world, deep: 1, player: { position: spot }, ui: { toast: (t) => said.push(t.title), isAnyPanelOpen: () => false }, afterMove: () => {}, tellMoment: () => {}, openCrack, closeCrack };
  const tick = (s) => { for (let i = 0; i < s * 2; i++) tickTremor.call(game, 0.5); };
  game.deep = 0; tick(4000);
  ok('nothing shakes while you are up on the grass', !said.length && d.tremor.wait === null);
  game.deep = 1; tick(140);
  ok('nor in your first two minutes down there', !said.length);
  tick(60);
  ok('then it does', said[0] === 'The ground shakes' && d.tremor.cells.length > 20);
  game.player.position = { x: spot.x, y: spot.y + 200, z: spot.z };
  tick(OPEN_SECONDS - 60);
  ok('it is open for four minutes', !!d.tremor.cells);
  tick(120);
  ok('and then it is rock', !d.tremor.cells && d.tremor.wait > 300);
  // Standing in it, it waits.
  game.player.position = spot; d.tremor.wait = 0; tick(1);
  if (d.tremor.cells) {
    const c = d.tremor.cells[0];
    game.player.position = { x: c.x + 0.5, y: c.y, z: c.z + 0.5 };
    tick(OPEN_SECONDS + 100);
    ok('it never closes on you', !!d.tremor.cells);
    game.player.position = { x: c.x + 30, y: c.y, z: c.z };
    tick(1);
    ok('it does once you have walked off', !d.tremor.cells);
  }
}
ok('the way is said right', wayTo(10, 0) === 'east' && wayTo(0, -10) === 'north' && wayTo(-10, 10) === 'south west');
ok('the camera is thrown a tenth of a block at most', shakeNow.call({ shake: 0 }) === null && shakeNow.call({ shake: 2 }).every((v) => Math.abs(v) <= 0.1));
const game = readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8');
ok('the game ticks it', /this\.tickTremor\(dt\);/.test(game));

console.log(`${p} passed, ${f} failed`);
process.exit(f ? 1 : 0);
