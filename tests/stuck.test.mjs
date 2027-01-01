/**
 * PLAY-38: nothing can be dug outside your border, so a crack in a lake's
 * bank held a player for good (playthrough of 1 January). The menu has a way
 * out of it, and only out of a place that has none.
 */
import { World } from '../src/world/World.js';
import { WATER, PINK_LEAVES as LEAVES } from '../src/config/blocks.js';
import { wayOut, setDown } from '../src/world/wayOut.js';
import { canBeStuck, climbOut, trapped } from '../src/game/GameStuck.js';

const STONE = 1, WOOD = 4;
let failed = 0;
const ok = (what, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${what}`); if (!cond) failed++; };

const SIZE = 128, LAND = 20;
function land() {
  const w = new World({ sizeX: SIZE, sizeZ: SIZE, height: 48 });
  for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) {
    for (let y = 0; y <= LAND; y++) w.setBlock(x, y, z, STONE);
    w.setSurfaceHeight(x, z, LAND);
  }
  return w;
}
const dig = (w, x0, x1, y0, y1, z0, z1, id = 0) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) w.setBlock(x, y, z, id); };
const at = (x, y, z) => ({ x: x + 0.5, y, z: z + 0.5 });

{
  const w = land();
  ok('on open ground there is a way', !!wayOut(w, at(48, LAND + 1, 48)).out);
  dig(w, 48, 48, LAND - 2, LAND, 48, 49);
  const pit = wayOut(w, at(48, LAND - 2, 48));
  ok('three blocks down a hole there is none', !pit.out && pit.seen.size === 2);
  const to = setDown(w, at(48, LAND - 2, 48), pit.seen);
  ok('and the grass beside it is where you are put', to && to.y === LAND + 1 && Math.hypot(to.x - 48.5, to.z - 48.5) < 3 && !!wayOut(w, to).out);
  w.setBlock(48, LAND - 2, 49, STONE); w.setBlock(48, LAND - 1, 49, STONE);
  dig(w, 48, 48, LAND, LAND, 50, 50);
  ok('one step of two is still a wall', !wayOut(w, at(48, LAND - 2, 48)).out);
  w.setBlock(48, LAND - 1, 49, 0);
  ok('with steps of one it is a stair, and says which way', wayOut(w, at(48, LAND - 2, 48)).out && wayOut(w, at(48, LAND - 2, 48)).first[2] >= 48);
}
{
  // A lake with walls of six all round: a swimmer's hands get out of it (PLAY-37).
  const w = land();
  dig(w, 30, 60, LAND - 9, LAND, 30, 60);
  dig(w, 30, 60, LAND - 9, LAND - 6, 30, 60, WATER);
  ok('out of a lake with high banks you climb', !!wayOut(w, at(45, LAND - 6, 45)).out);
  dig(w, 30, 60, LAND - 9, LAND - 6, 30, 60, STONE);
  const dry = wayOut(w, at(45, LAND - 5, 45));
  ok('out of the same hole without water you do not', !dry.out && dry.seen.size === 31 * 31);
  const to = setDown(w, at(45, LAND - 5, 45), dry.seen);
  ok('a wide hole puts you on its edge', to && to.y === LAND + 1 && (to.x < 30 || to.x > 61 || to.z < 30 || to.z > 61));
}
{
  // Under a tree is no place to be put.
  const w = land();
  dig(w, 48, 48, LAND - 3, LAND, 48, 48);
  dig(w, 44, 52, LAND + 4, LAND + 5, 44, 52, LEAVES); dig(w, 49, 49, LAND + 1, LAND + 3, 48, 48, WOOD);
  const to = setDown(w, at(48, LAND - 3, 48), wayOut(w, at(48, LAND - 3, 48)).seen);
  ok('put down under the open sky', to && Math.max(Math.abs(to.x - 48.5), Math.abs(to.z - 48.5)) > 4);
}
{
  const w = land(); w.endless = true; w.centreX = 48;
  w.hasChunk = () => true; // a small world standing in for an endless one
  w.surfaceHeight = () => LAND;
  w.getBlock = ((get) => (x, y, z) => (x < 0 || z < 0 || x >= SIZE || z >= SIZE ? STONE : get.call(w, x, y, z)))(Object.getPrototypeOf(w).getBlock);
  Object.defineProperty(w, 'endless', { value: false }); // blocks are read the plain way
  const told = [];
  const g = { duilt: { sandbox: false, territory: { contains: (x) => x < 20 } }, world: Object.create(w, { endless: { value: true }, getBlock: { value: (...a) => w.getBlock(...a) }, collisionBoxAt: { value: (...a) => w.collisionBoxAt(...a) } }),
    player: { position: at(48, LAND + 1, 48), teleport(x, y, z) { this.position = { x, y, z }; } }, ui: { toast: (t) => told.push(t.title) }, canBeStuck, climbOut, trapped };
  ok('off your land the menu offers it', g.canBeStuck());
  ok('where there is a way it only tells you', !g.climbOut() && told.at(-1) === 'There is a way out' && g.player.position.x === 48.5);
  dig(w, 48, 48, LAND - 2, LAND, 48, 48);
  g.player.position = at(48, LAND - 2, 48);
  ok('down the hole you are trapped', g.trapped(0) && g.trapped(10));
  ok('and it gets you out', g.climbOut() && told.at(-1) === 'You climbed out' && g.player.position.y > LAND);
  g.player.position = at(10, LAND + 1, 48);
  ok('on your own land you dig, so it is not offered', !g.canBeStuck());
  g.player.position = at(48, LAND + 1, 48); g.duilt.sandbox = true;
  ok('nor in a creative world', !g.canBeStuck());
}

process.exit(failed ? 1 : 0);
