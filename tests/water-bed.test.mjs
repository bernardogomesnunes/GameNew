import { World } from '../src/world/World.js';
import { castVoxelRay } from '../src/interaction/VoxelRaycast.js';
import { digRay, raycast } from '../src/game/GameBuild.js';

/** Playthrough of 1 January: all the sand near the start lay under a block of water, and standing in it nothing could be dug. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const SAND = 6, WATER = 11, STONE = 3;
const world = new World({ sizeX: 16, sizeZ: 16, height: 16 });
for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { world.setBlock(x, 1, z, SAND); world.setBlock(x, 2, z, x < 8 ? WATER : STONE); }
const look = (x) => ({ world, player: { eyePosition: () => ({ x, y: 3.6, z: 4.5 }), lookDirection: () => ({ x: 0, y: -1, z: 0 }) } });
const over = (x) => { const g = look(x); g.raycast = raycast.bind(g); return g; };
const wet = over(4.5), dry = over(10.5);
ok('the crosshair still stops at the water, for the bucket and for filling a pond', wet.raycast().block === WATER);
ok('Break goes through it to the bed', digRay.call(wet)?.block === SAND);
ok('and on dry ground it is the block you point at', digRay.call(dry)?.block === STONE && digRay.call(dry).y === 2);
ok('a block in front of the water is not looked through', castVoxelRay(world, { x: 10.5, y: 3.6, z: 4.5 }, { x: 0, y: -1, z: 0 }, 7, { wet: true }).block === STONE);
world.setBlock(4, 3, 4, STONE);
ok('nor one over it', digRay.call(wet)?.block === STONE);
for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) for (let z = 0; z < 16; z++) world.setBlock(x, y, z, WATER);
world.setBlock(4, 3, 4, 0);
ok('water with no bed in reach stays water', digRay.call(wet)?.block === WATER);
process.exit(f ? 1 : 0);
