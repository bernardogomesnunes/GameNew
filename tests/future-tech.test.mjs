import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { AIR, TELEPORT_PAD, BLOCKS_BY_ID } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { ITEM_MODELS } from '../src/config/itemModels.js';
import { RECIPES } from '../src/config/recipes.js';
import { POTIONS, FUTURE_POTIONS, POTIONS_BY_BOOST, SLOW_TIME, SHRUNK } from '../src/config/potions.js';
import { goodsFor, TRADERS, CITY_TRADERS, FUTURE_TRADER, TRADERS_BY_ID } from '../src/config/traders.js';
import { BOOSTS } from '../src/config/drinks.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { Pads } from '../src/duilt/Pads.js';
import { campSpot } from '../src/duilt/Camp.js';
import { futureArrival, FUTURE_GROUND, inFuture } from '../src/world/future.js';
import { inPast } from '../src/world/past.js';
import { PlayerController } from '../src/player/PlayerController.js';
import * as Future from '../src/game/GameFuture.js';
import * as SkyPath from '../src/game/GameSkyPath.js';

/**
 * PAST-2, things to bring home from the Future. Owner, 28 December: "in the
 * future would be nice to bring some cool tech to the present, like
 * teletransport, or potions both".
 */

const STONE = 3;
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
const body = new Set();
globalThis.document ??= { addEventListener() {}, body: { classList: { toggle: (c, on) => (on ? body.add(c) : body.delete(c)) } } };
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- pads, two by two --------------------------------------------------------------------------------

{
  const p = new Pads();
  ok('the first pad waits', p.add(1, 5, 1) === null && p.other(p.find(1, 5, 1)) === null);
  ok('the second joins it', p.add(90, 5, 1)?.x === 1 && p.other(p.find(1, 5, 1)).x === 90 && p.other(p.find(90, 5, 1)).x === 1);
  ok('a third waits for a fourth', p.add(7, 5, 7) === null && p.add(8, 5, 8)?.x === 7);
  p.remove(1, 5, 1);
  ok('one broken, the other waits again and takes the next', p.other(p.find(90, 5, 1)) === null && p.add(30, 5, 30)?.x === 90);
  const q = new Pads();
  q.loadJSON(JSON.parse(JSON.stringify(p.toJSON())));
  ok('they are saved joined as they were', JSON.stringify(q.list) === JSON.stringify(p.list) && q.list.length === 4);
  q.loadJSON([[1, 2, 3, 1], [1, 2, 3, 1], [4, 2, 3, 1], [5, 2, 3, 1], 'x', [1, 2], [1.5, 2, 3, 4]]);
  ok('a broken save gives no third pad to a pair', q.list.length === 2);
  q.loadJSON(undefined);
  ok('an old save has none', q.list.length === 0 && q.toJSON() === undefined);
}

// --- what Iris sells -----------------------------------------------------------------------------------

const gen = new ChunkGen({ seed: 77, height: WORLD_HEIGHT, homeX: 0, homeZ: 0 }), world = new World({ gen, height: WORLD_HEIGHT });
const d = new DuiltGame({ world, scene: new THREE.Scene() });
d.territory.setAge(12);
d.inventory.grow(400);
{
  ok('all she sells exists and shows in your hand', FUTURE_TRADER.goods.every(([id]) => ITEMS_BY_ID.has(id) && (ITEM_MODELS[id] || ITEMS_BY_ID.get(id).block)));
  ok('her amber prices stay out of the coin lists', ![...TRADERS, ...CITY_TRADERS].includes(FUTURE_TRADER) && TRADERS_BY_ID.get('iris') === FUTURE_TRADER);
  d.inventory.add('coin', 50); d.inventory.add('amber', 7);
  const buy = (id) => d.buyFrom('iris', goodsFor(FUTURE_TRADER, { day: d.days, age: d.age }).findIndex(([g]) => g === id));
  const r = buy('teleport_pad');
  ok('a pad costs 6 amber and no coin', r.ok && d.inventory.countOf('amber') === 1 && d.inventory.countOf('coin') === 50 && d.inventory.countOf('teleport_pad') === 1);
  ok('short of amber she says how much', /^Needs 1 more amber/.test(buy('potion_recall').reason));
  d.inventory.add('amber', 7);
  ok('the three potions too', ['recall', 'slow_time', 'shrink'].every((p) => buy(`potion_${p}`).ok));
  const rec = RECIPES.find((x) => x.id === 'teleport_pad');
  ok('or a pad is made at home once the Archive is read', rec.future && rec.station === 'engineering' && /Archive/.test(d.crafting.locked(rec) ?? ''));
}

// --- the game round it --------------------------------------------------------------------------------

const camera = new THREE.PerspectiveCamera();
const home = { x: 0.5, z: 0.5 };
home.y = gen.heightAt(0, 0) + 1;
const player = new PlayerController(world, camera, new THREE.Vector3(home.x, home.y, home.z));
player.teleport = undefined;
const toasts = [];
const game = {
  world, duilt: d, player, scene: new THREE.Scene(), ui: { toast: (t) => toasts.push(t.title) }, sound: null,
  wanderers: { list: [] }, bringPack(from, at) { this.brought = { ...at }; }, peopleTheFuture() { this.wanderers.list.push({ landmark: { kind: 'future' } }); },
  respawnPoint: ({ home: h }) => (h ? { ...home } : { x: 9e9, y: 0, z: 0 }), remeshDirty() {},
};
for (const [k, fn] of Object.entries(Future)) if (typeof fn === 'function') game[k] = fn;
const put = (x, y, z) => { world.setBlock(x, y, z, TELEPORT_PAD); return d.pads.add(x, y, z); };
const stand = (s) => { for (let t = 0; t < s; t += 0.05) game.tickPads(0.05); };
const on = (x, y, z) => player.position.set(x + 0.5, y + 0.125, z + 0.5);
const camp = campSpot(gen), arrive = futureArrival(gen.biomes.centreX, gen.biomes.centreZ);
const H = [4, gen.heightAt(4, 4), 4], C = [camp.x - 3, gen.heightAt(camp.x, camp.z), camp.z - 3], F = [arrive.x + 4, FUTURE_GROUND, arrive.z + 4];
for (const [x, y, z] of [H, C]) for (let k = 0; k < 4; k++) world.setBlock(x, y + k, z, AIR);
put(...H);
on(...H); stand(3);
ok('a pad alone takes you nowhere and says so once', player.position.x === 4.5 && toasts.filter((t) => t === 'This pad waits for another').length === 1);
put(...C);
game.tickPads(0.05); // still on it: step off first
player.position.set(8, H[1], 8); game.tickPads(0.05);
on(...H); stand(0.8);
ok('you stand on it for a second', player.position.x === 4.5);
stand(0.6);
ok('and come out on the other, at your camp in the Past', inPast(player.position.x, world.centreX) && Math.abs(player.position.x - C[0] - 0.5) < 0.01 && Math.abs(player.position.y - C[1] - 0.13) < 0.01);
ok('  your following animals with you', Math.abs(game.brought.x - C[0] - 0.5) < 0.01);
ok('  and the time machine there would bring you back to the first pad', d.time.back?.x === 4.5);
stand(4);
ok('  it does not throw you straight back', inPast(player.position.x, world.centreX));
player.position.x += 4; game.tickPads(0.05); on(...C); stand(1.3);
ok('step off and on again and you are home', player.position.x === 4.5 && d.time.back === null);

d.pads.remove(...C); world.setBlock(...C, AIR);
put(...F);
player.position.x += 4; game.tickPads(0.05); on(...H); stand(1.3);
ok('a pad in the Future works the same, and its people are about', inFuture(player.position.x, world.centreX) && game.wanderers.list.length === 1);
world.setBlock(...H, AIR);
player.position.x += 4; game.tickPads(0.05); on(...F); stand(1.3);
ok('the pad at home gone: you still get home, and this one waits', Math.abs(player.position.x - 4.5) < 0.01 && d.pads.other(d.pads.find(...F)) === null && game.wanderers.list.length === 0);
const back = new DuiltGame({ world, scene: new THREE.Scene() });
back.loadJSON(JSON.parse(JSON.stringify(d.toJSON())));
ok('pads are in the save', back.pads.list.length === d.pads.list.length && back.pads.list.length === 1);

// --- Recall -------------------------------------------------------------------------------------------

{
  on(...C); d.time.back = { x: 1, y: 2, z: 3 };
  ok('on the rope there is no Recall', ((game.tug = {}), !!game.recallRefuses()) && ((game.tug = null), game.recallRefuses() === null));
  const r = d.drink('potion_recall');
  if (r.recall) game.recallHome();
  ok('Recall takes you home from the Past, camp hut or not', r.ok && r.recall && player.position.x === home.x && d.time.back === null && d.inventory.countOf('potion_recall') === 0);
}

// --- Slow Time ----------------------------------------------------------------------------------------

{
  ok('the world runs at its own pace', game.worldPace() === 1);
  const r = d.drink('potion_slow_time');
  game.tickSize(0.05);
  ok(`Slow Time: ${SLOW_TIME} of it for ${r.seconds} seconds`, r.ok && r.boost === 'p_slow' && game.worldPace() === SLOW_TIME && body.has('slow-time'));
  const src = readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8');
  ok('  animals and people both', /mobs\.tick\(dt \* this\.worldPace\(\)/.test(src) && /wanderers\.tick\(dt \* this\.worldPace\(\)/.test(src));
}

// --- Shrink -------------------------------------------------------------------------------------------

{
  const y = home.y + 20;
  // A stone tunnel one block high, open at one end.
  for (let x = 20; x < 30; x++) for (let z = 20; z < 23; z++) { world.setBlock(x, y - 1, z, STONE); world.setBlock(x, y + 1, z, x > 24 ? STONE : AIR); world.setBlock(x, y, z, AIR); world.setBlock(x, y + 2, z, AIR); }
  player.position.set(22.5, y, 21.5);
  ok('full size you do not fit a gap one block high', ((player.position.x = 27.5), !player.fitsAt(1)) && player.fitsAt(SHRUNK));
  player.position.x = 22.5;
  const r = d.drink('potion_shrink');
  for (let k = 0; k < 20; k++) game.tickSize(0.05);
  ok('Shrink makes you half your size', r.ok && player.size === SHRUNK);
  player.position.x = 27.5;
  d.boosts = {};
  const still = d.boosted('p_small');
  for (let k = 0; k < 40; k++) game.tickSize(0.05);
  ok('worn off in there, you stay small until there is room', !still && player.size < 0.56);
  player.position.x = 22.5;
  for (let k = 0; k < 40; k++) game.tickSize(0.05);
  ok('and stand up outside', player.size === 1);
}
ok('the two that run show on the screen like any drink', FUTURE_POTIONS.filter((p) => p.boost).every((p) => BOOSTS[p.boost]?.potion && POTIONS_BY_BOOST.has(p.boost)));
ok('the wizard teaches none of them', POTIONS.length === 7 && !RECIPES.some((r) => FUTURE_POTIONS.some((p) => r.output.id === `potion_${p.id}`)));

// --- her stall ----------------------------------------------------------------------------------------

{
  const at = game.futureStall(arrive, FUTURE_GROUND), x = Math.floor(at.x), z = Math.floor(at.z);
  ok('Iris has room to stand behind her counter', [0, 1].every((h) => world.getBlock(x, FUTURE_GROUND + h, z) === AIR) && world.getBlock(x, FUTURE_GROUND, z + 1) !== AIR);
  ok('  and you see her over it', world.getBlock(x, FUTURE_GROUND + 1, z + 1) === AIR);
  ok('a pad lies flat', BLOCKS_BY_ID.get(TELEPORT_PAD).shape === 'teleport_pad' && world.collisionBoxAt(...F).maxY - F[1] < 0.2);
}

// --- SKY-ARRIVE ---------------------------------------------------------------------------------------

{
  const person = (kind, x, y, z, more) => ({ kind, x, y, z, ...more });
  const g = { world: { getBlock: () => 0 }, scene: new THREE.Scene(), duilt: { skyPath: { later() {} }, days: 1 }, player: { position: new THREE.Vector3(0, 10, 0), yaw: 0 }, wanderers: { list: [], person }, ui: { toast() {} } };
  for (const [k, fn] of Object.entries(SkyPath)) g[k] = fn;
  const people = [0, -1.6, 1.6].map((x) => person('sky', x, 36, -7, { landsAt: 10 }));
  g.wanderers.list.push(...people);
  g.skyVisit = { people, king: people[0], stage: 'coming', of: g.duilt };
  g.moveSkyVisit(0.05);
  ok('the Sky King comes down in a beam of light, on a cloud', g.skyBeam.group.visible && g.skyCloud.mesh.visible && Math.abs(g.skyCloud.mesh.position.y - people[0].y) < 0.6);
  for (let k = 0; k < 160; k++) g.moveSkyVisit(0.05);
  ok('  both gone once he stands in front of you', g.skyVisit.stage === 'here' && !g.skyBeam.group.visible && !g.skyCloud.mesh.visible);
  g.skyVisit.stage = 'leaving'; for (let k = 0; k < 20; k++) g.moveSkyVisit(0.05);
  ok('  and back when he leaves', g.skyBeam.group.visible && g.skyCloud.mesh.visible);
  for (let k = 0; k < 160; k++) g.moveSkyVisit(0.05);
  ok('  nothing is left behind him', !g.skyVisit && !g.skyBeam.group.visible && !g.skyCloud.mesh.visible);
}

process.exit(f ? 1 : 0);
