import { readFileSync } from 'node:fs';
import { World } from '../src/world/World.js';
import { quenched, QUENCH } from '../src/world/quench.js';
import { ITEMS_BY_ID } from '../src/config/items.js';

/** PLAY-41: water poured on lava sets it into Obsidian, the only Obsidian a player can dig. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const STONE = 3, LAVA = 45, OBSIDIAN = 14;

const world = new World({ sizeX: 32, sizeZ: 32, height: 24 });
for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) world.setBlock(x, 1, z, x >= 10 && x < 20 && z >= 10 && z < 20 ? LAVA : STONE);
const on = (x, y, z) => ({ x, y, z, placeX: x, placeY: y + 1, placeZ: z });

const one = quenched(world, on(15, 1, 15));
ok(`one bucket cools ${QUENCH} blocks of a pool`, one.length === QUENCH && one.every((c) => c.prev === LAVA && c.next === OBSIDIAN));
ok('the one you aim at is the first', one[0].x === 15 && one[0].z === 15);
ok('no block twice', new Set(one.map((c) => `${c.x},${c.z}`)).size === one.length);
ok('on stone it cools nothing, and the water is poured as before', quenched(world, on(2, 1, 2)).length === 0);
ok('aimed at the bank beside a pool, it runs onto the lava', quenched(world, { x: 9, y: 2, z: 15, placeX: 10, placeY: 2, placeZ: 15 }).length === QUENCH);
ok('poured on the ground beside a pool, it still runs in', quenched(world, on(9, 1, 15)).length === QUENCH);
world.setBlock(15, 2, 16, STONE);
ok('lava under a block stays', !quenched(world, on(15, 1, 15)).some((c) => c.x === 15 && c.z === 16));
const dug = new World({ sizeX: 32, sizeZ: 32, height: 24 });
for (let x = 8; x < 24; x++) for (let z = 8; z < 24; z++) { dug.setBlock(x, 1, z, LAVA); dug.setBlock(x, 2, z, x === 15 && z === 15 ? 0 : LAVA); }
ok('in a pool already dug into, the next bucket still cools nine', quenched(dug, on(15, 1, 15)).length === QUENCH);
const small = new World({ sizeX: 16, sizeZ: 16, height: 24 });
small.setBlock(8, 1, 8, LAVA);
ok('a pool of one gives one', quenched(small, on(8, 1, 8)).length === 1);

const game = readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8');
ok('the bucket is emptied by it', /quenched\(this\.world, hit\)[\s\S]{0,400}remove\('bucket_water', 1\)/.test(game));
ok('the book says how it is made', /water on lava/.test(ITEMS_BY_ID.get('obsidian').madeBy));
console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
