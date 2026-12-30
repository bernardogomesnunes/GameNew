// AGE-6: the Winch's way down and the mine carts on its rails.
import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { ARRIVED, LEVEL, OPEN_SECONDS, ROCK_SECONDS, STEP_PLANKS, WINCH_PLANKS, WINCH_RAILS, Winches, lineOf, planShaft, survey, winchBox, winchLine } from '../src/duilt/Winch.js';
import { CARTS_MAX, CART_SLOTS, Carts, FASTEST, WOUND } from '../src/world/Carts.js';
import * as GameCarts from '../src/game/GameCarts.js';
import { AIR, CHEST, FACING_STEP, LAVA, WATER } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { itemIcon } from '../src/config/cubes.js';
import { railBoxes } from '../src/world/propShapes.js';
import { ACTION_SOUNDS } from '../src/audio/soundscape.js';

let failed = 0;
const ok = (n, c, more = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ` ${more}`}`); if (!c) failed++; };

const STONE = 3, PLANKS = 7, RAIL = 378, LANTERN = 26, TOP = 80;
/** Rock up to TOP, the winch on it at (20, TOP, 48) with its line east. */
const land = () => {
  const w = new World({ sizeX: 128, sizeZ: 96, height: 128 });
  for (let x = 0; x < 128; x++) for (let z = 36; z < 60; z++) for (let y = 0; y < TOP; y++) w.setBlock(x, y, z, STONE);
  return w;
};
const hollow = (w, [x0, y0, z0], [x1, y1, z1], id = AIR) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) w.setBlock(x, y, z, id); };
/** Digs until it ends. */
function dig(world, { rails = WINCH_RAILS, planks = WINCH_PLANKS, winches = new Winches() } = {}) {
  const w = winches.place(20, TOP, 48, 1);
  w.rails = rails; w.planks = planks;
  const env = { world, duilt: null, endless: false, near: () => true, apply: (ch) => { for (const c of ch) world.setBlock(c.x, c.y, c.z, c.next); return true; } };
  let seconds = 0;
  winches.start(w, world, null);
  while (w.running && seconds < 4000) { winches.tick(0.5, env); seconds += 0.5; }
  return { w, seconds, winches, env };
}

// --- the way down ------------------------------------------------------------------------------------
{
  const world = land();
  // A cave 26 high, its floor 24 up from the bottom, with a wall at x = 100.
  hollow(world, [58, 24, 38], [99, 50, 58]);
  const before = survey(world, null, { x: 20, y: TOP, z: 48, facing: 1 });
  const { w, seconds, env, winches } = dig(world);
  ok('it goes down to the floor of a cave and stops there', w.why?.code === 'cave' && ARRIVED.has('cave') && Math.abs(w.s.y - 24) <= 3, JSON.stringify([w.why, w.s]));
  ok('the whole way was worked out before it started: rails, planks and seconds', before.rails === w.s.k && before.rails === WINCH_RAILS - w.rails && before.planks === WINCH_PLANKS - w.planks && Math.abs(before.seconds - seconds) < 2, JSON.stringify([before, w, seconds]));
  ok(`rock takes ${ROCK_SECONDS} s a step, the open ${OPEN_SECONDS} s and ${STEP_PLANKS} planks`, ROCK_SECONDS > OPEN_SECONDS && before.planks % STEP_PLANKS === 0 && before.planks > 0);
  const line = lineOf(world, w);
  ok(`its rails are one line from the winch to the end (${line.length})`, line.length === w.s.k && line.at(-1).x === w.s.x && line.at(-1).y === w.s.y);
  ok('the first three are level, then it drops one block a step', line.slice(0, LEVEL).every((c) => c.y === TOP) && line.slice(LEVEL).every((c, i, a) => !i || c.y === a[i - 1].y - 1));
  ok('a player can walk it: two blocks of air over the lane beside the rail, all the way', line.every((c) => [1, 2, 3].every((up) => world.getBlock(c.x, c.y + up, c.z - 1) === AIR)));
  let lamps = 0; for (const c of line) if (world.getBlock(c.x, c.y, c.z + 1) === LANTERN) lamps++;
  ok(`a lantern every 8 steps (${lamps})`, lamps >= Math.floor(line.length / 8) && lamps <= Math.ceil(line.length / 8) + 1);
  const open = line.filter((c) => world.getBlock(c.x, c.y - 1, c.z) === PLANKS);
  ok(`in the cave it stands on planks and posts (${open.length} steps)`, open.length > 8 && open.some((c) => world.getBlock(c.x, c.y - 3, c.z + 1) !== AIR));
  ok('once it has arrived it does not start again', !winches.start(w, world, null).ok && !w.running);
  ok('its save comes back the same', (() => { const back = new Winches(); back.loadJSON(JSON.parse(JSON.stringify(winches.toJSON()))); return JSON.stringify(back.toJSON()) === JSON.stringify(winches.toJSON()) && back.list[0].why.code === 'cave'; })());
  ok('a broken save gives nothing, and no error', (() => { const b = new Winches(); b.loadJSON([null, { x: 'a' }, 4, { x: 1, y: 2, z: 3, s: { x: 1 }, why: 7, rails: 1e9 }]); return b.list.length === 1 && b.list[0].rails === WINCH_RAILS && b.list[0].s === null; })());
  ok('someone in the way holds it, and nothing is cut', (() => {
    const w2 = land(), n = new Winches(), x = n.place(20, TOP, 48, 1); x.rails = 5; x.planks = 9; n.start(x, w2, null);
    for (let i = 0; i < 100; i++) n.tick(0.5, { ...env, world: w2, blocked: () => true });
    return x.held && x.running && !x.s && x.rails === 5;
  })());
}
{
  const out = (change, o) => { const w = land(); change(w); return dig(w, o).w; };
  const at = (n) => TOP - (n - LEVEL); // the rail's height at step n
  ok('out of rails: it says so and goes on when there are more', (() => {
    const world = land(), { w, winches, env } = dig(world, { rails: 10 });
    if (w.why?.code !== 'rails' || w.s.k !== 10) return false;
    w.rails = 5; const r = winches.start(w, world, null); for (let i = 0; i < 40; i++) winches.tick(0.5, env);
    return r.ok && w.s.k === 11;
  })());
  ok('out of planks in the open: it stops', out((w) => hollow(w, [45, 20, 38], [90, 60, 58]), { planks: 2 }).why?.code === 'planks');
  ok('lava beside the way stops it before it breaks through', (() => { const w = out((l) => l.setBlock(20 + 20, at(20), 50, LAVA)); return w.why?.code === 'lava' && w.s.k === 19; })(), );
  ok('water in the rock stops it', out((l) => hollow(l, [38, 60, 44], [44, 70, 52], WATER)).why?.code === 'water');
  ok('a cave lake is an end of its own', out((l) => { hollow(l, [50, 20, 38], [110, 55, 58]); hollow(l, [50, 20, 38], [110, 30, 58], WATER); }).why?.code === 'lake');
  ok('something you built stops it', out((l) => l.setBlock(20 + 15, at(15) + 1, 48, 9)).why?.code !== 'cave');
  const deep = out(() => {});
  ok('with no cave it goes as low as it can', deep.why?.code === 'bottom' && deep.s.y >= 6 && deep.s.y < 9, JSON.stringify([deep.why, deep.s]));
  ok('every end has its own line of words', new Set(['cave', 'lake', 'bottom', 'rails', 'planks', 'lava', 'water', 'border', 'built'].map((code) => winchLine({ code, of: 1 }))).size === 9);
  let turned = '';
  ok('a wall close by in a cave: the line turns along it', (() => {
    const w = land(); hollow(w, [40, 14, 38], [62, 75, 58]);
    const x = dig(w).w; turned = JSON.stringify([x.why, x.s]); return x.s.turns > 0 && x.s.y < 40 && x.why?.code === 'cave';
  })(), turned);
  ok('planning a step changes nothing', (() => { const w = land(); const n = JSON.stringify(planShaft(w, null, { x: 20, y: TOP, z: 48, f: 1, k: 0, open: 0, cave: false, flat: 3, turn: 0, turns: 0 }).cells.length); return n > 0 && w.getBlock(21, TOP, 48) === AIR; })());
}

// --- carts -------------------------------------------------------------------------------------------
{
  const world = land(), { w } = dig(world, { rails: 60 }), line = lineOf(world, w), carts = new Carts({ world }), top = line[0];
  ok('a cart needs a rail, and a place of its own', !carts.place({ x: 5, y: TOP, z: 48 }).ok && carts.place(top).ok && !carts.place(top).ok);
  const c = carts.list[0];
  const run = (s, env) => { const out = []; for (let t = 0; t < s; t += 1 / 60) out.push(...carts.tick(1 / 60, env)); return out; };
  run(2, { ridden: () => true });
  ok('on the level it stands still', carts.cellOf(c).x === top.x && !c.speed);
  let ends = run(1.6, { push: () => 1 });
  ends = ends.concat(run(20, {}));
  ok('pushed over the edge it rolls to the end by itself, no faster than it may', ends.length === 1 && ends[0].speed <= FASTEST && ends[0].speed > 9 && carts.cellOf(c).x === line.at(-1).x, JSON.stringify([ends, carts.cellOf(c)]));
  ok('it stays on the rails: its trail is short and its place is on the line', c.trail.length < 10 && Math.abs(carts.at(c).y - line.at(-1).y) < 0.6);
  run(6, { push: () => -1 });
  ok('nobody pushes a cart up the slope without a winch', carts.cellOf(c).x > line.at(-1).x - 4, carts.cellOf(c).x);
  run(6, { push: () => -1, wound: () => true });
  ok(`with a winch it goes up at ${WOUND} a second`, Math.abs(c.speed + WOUND) < 0.01, c.speed);
  run(3, { ridden: () => false });
  ok('left alone on the slope its brake holds it', c.speed === 0 && carts.cellOf(c).x < line.at(-1).x - 10);
  const saved = JSON.parse(JSON.stringify(carts.toJSON())), back = new Carts({ world }); back.loadJSON(saved);
  ok('it is where it was after loading', Math.hypot(back.at(back.list[0]).x - carts.at(c).x, back.at(back.list[0]).y - carts.at(c).y) < 0.02);
  ok('sent up it goes to the top alone', carts.send(c, w, true) && (() => { const e = run(40, { ridden: () => false }); return e.length === 1 && e[0].sent.up && carts.cellOf(c).x === top.x; })());
  ok('and not again when it is there', !carts.send(c, w, true));
  ok('sent down it goes to the far end', carts.send(c, w, false) && run(30, { ridden: () => false })[0]?.sent.up === false && carts.cellOf(c).x === line.at(-1).x);
  carts.send(c, w, true); run(2, { ridden: () => false });
  const mid = new Carts({ world }); mid.loadJSON(JSON.parse(JSON.stringify(carts.toJSON())));
  ok('one saved on its way remembers where it was going', mid.list[0].resume === true && mid.toJSON()[0].up === true);
  const m = mid.list[0]; mid.send(m, w, false); let t = 0; while (m.to && t++ < 60) mid.tick(1 / 60, {});
  world.setBlock(line[30].x, line[30].y, line[30].z, AIR);
  const g = new Carts({ world }); g.place(line[20]); const e = []; for (let i = 0; i < 600; i++) e.push(...g.tick(1 / 60, {}));
  ok('a rail taken up in front of it ends the line there', e.length >= 1 && g.cellOf(g.list[0]).x < line[30].x);
}

// --- in the game -------------------------------------------------------------------------------------
{
  const world = land();
  const duilt = new DuiltGame({ world, scene: new THREE.Scene(), bus: null, sandbox: false });
  duilt.territory.age = 12;
  const toasts = [], bag = duilt.inventory;
  const game = {
    world, duilt, editedAt: 0, renderDistance: 80, deep: 0, toasts,
    ui: { toast: (t) => toasts.push(t.title), openWinch: (id) => { game.opened = id; }, closePanel() {} }, sound: new Proxy({}, { get: () => () => {} }),
    player: { position: new THREE.Vector3(24, TOP, 48), velocity: new THREE.Vector3(), yaw: 0, pitch: 0, fallPeak: null, landing: 0, moveInput: () => ({ x: 0, z: game.stick ?? 0 }) },
    applyChanges: (ch) => { for (const c of ch) world.setBlock(c.x, c.y, c.z, c.next); return true; },
    syncBulks() {}, stopRide() {}, leaveMachine() {}, lookFacing: () => 1, raycast: () => ({ x: 20, y: TOP - 1, z: 48, normal: { x: 0, y: 1, z: 0 } }),
  };
  for (const [name, fn] of Object.entries(GameCarts)) if (typeof fn === 'function') game[name] = (...a) => fn.apply(game, a);
  bag.add('winch', 1); bag.add('mine_cart', 1); bag.add('rail', 60); bag.add('planks', 40);
  game.setDownWinch();
  const w = duilt.winches.list[0];
  ok('set down from the bag, its panel opens', !!w && bag.countOf('winch') === 0 && game.opened === w.id, JSON.stringify(toasts));
  for (let i = 0; i < 6; i++) game.winchState(w.id);
  ok('it looks down all four ways, one at a time', game.winchState(w.id).ways.filter(Boolean).length === 4);
  game.setWinch(w.id, 'rails'); game.setWinch(w.id, 'planks');
  ok('rails and planks go in from the bag', w.rails === 60 && w.planks > 0 && bag.countOf('rail') === 0);
  w.facing = 1; game.player.position.set(20, TOP, 52);
  game.setWinch(w.id, 'dig');
  for (let i = 0; i < 5000 && w.running; i++) game.tickCarts(0.5);
  ok(`it digs until its rails are used (${w.s?.k})`, w.s?.k === 60 && w.why?.code === 'rails' && toasts.includes('The Winch stopped'), JSON.stringify([w.why, w.s]));
  const first = lineOf(world, w)[0], cart = duilt.placeCart(first).cart;
  ok('the cart stands on the rails, out of the bag', !!cart && bag.countOf('mine_cart') === 0 && cart.load.size === CART_SLOTS);
  const box = winchBox(w); ok('the winch stands on 3 by 2 blocks', box.maxZ - box.minZ === 2 && box.maxX - box.minX === 1);
  // Riding down: 40 blocks without a scratch, the view leaning with the slope.
  game.rideCart(cart); game.stick = 1;
  let worst = 0, low = 9;
  for (let i = 0; i < 900; i++) { if (i > 90) game.stick = 0; game.player.fallPeak = 200; game.player.landing = 50; game.tickCarts(1 / 60); worst = Math.max(worst, game.player.landing); low = Math.min(low, game.player.pitch); }
  ok('you ride to the bottom and no fall is counted', game.player.position.y < TOP - 50 && worst === 0 && game.player.fallPeak == null, `${game.player.position.y} ${worst}`);
  ok('the view leans down the slope and comes back', low < -0.4 && low > -1.2, low);
  ok('the lamp is lit under the ground only', game.cartLight() === null && (game.deep = 1, !!game.cartLight()));
  game.leaveCart(); game.stick = 0;
  ok('you step out beside it, on something to stand on', !game.carting && world.isCollidable(Math.floor(game.player.position.x), Math.floor(game.player.position.y - 0.7), Math.floor(game.player.position.z)) , JSON.stringify(game.player.position));
  // Loaded, sent up, into the chest, back down.
  cart.load.add('iron_ore', 30); cart.load.add('cobblestone', 12);
  world.setBlock(first.x, first.y, first.z + 1, CHEST);
  const chest = duilt.chestAt(first.x, first.y, first.z + 1).inventory;
  ok('it goes up with its load', game.sendCart(cart, true) === true);
  // Saved on the way, loaded again: it goes on by itself.
  for (let i = 0; i < 60; i++) game.tickCarts(1 / 20);
  duilt.carts.loadJSON(JSON.parse(JSON.stringify(duilt.carts.toJSON())));
  for (let i = 0; i < 400 && !chest.countOf('iron_ore'); i++) game.tickCarts(1 / 20);
  const again = duilt.carts.list[0];
  ok('a save on the way does not stop it, and at the top all of it is in the chest', chest.countOf('iron_ore') === 30 && chest.countOf('cobblestone') === 12 && !again.load.slots.some(Boolean));
  for (let i = 0; i < 400; i++) game.tickCarts(1 / 20);
  ok('then it rolls back down for more', duilt.carts.cellOf(again).x === w.s.x);
  again.load.add('coal', 3);
  ok('a loaded cart is not picked up', duilt.pickUpCart(again).ok === false);
  again.load.slots.fill(null);
  ok('an empty one goes back in the bag, and the winch with its rails and planks', duilt.pickUpCart(again).ok && duilt.pickUpWinch(w).ok && bag.countOf('mine_cart') === 1 && bag.countOf('winch') === 1);
  game.peerSession = { role: 'guest' };
  ok('a visitor cannot send carts', game.sendCart(again, true) === false);
  ok(`no more than ${CARTS_MAX} carts`, (() => { bag.add('mine_cart', 20); const l = lineOf(world, w); let n = 0; for (let i = 0; i < 20; i++) if (duilt.placeCart(l[i * 2]).ok) n++; return n === CARTS_MAX; })());
}

// --- what it is made of ------------------------------------------------------------------------------
{
  const by = (id) => RECIPES.find((r) => r.id === id);
  ok('winch, cart and rail are made at the workshop in Age 6', ['winch', 'mine_cart', 'rail'].every((id) => by(id)?.station === 'workshop' && by(id).age === 6));
  ok('all have a name, a picture and words', ['winch', 'mine_cart'].every((id) => ITEMS_BY_ID.get(id)?.name && itemIcon(ITEMS_BY_ID.get(id))));
  ok('rail on a step has a shape of its own', JSON.stringify(railBoxes({ px: 1, nx: 1 })) !== JSON.stringify(railBoxes({ px: 1, nx: 1, up: 'px' })));
  ok('the cart has its two sounds', ['cartClack', 'cartStop'].every((s) => ACTION_SOUNDS[s]));
}
if (failed) { console.log(`${failed} failed`); process.exit(1); }
