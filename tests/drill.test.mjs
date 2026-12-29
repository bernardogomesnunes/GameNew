// UNDER-7: the Mining Drill: its steps, everything that stops it, its store, its saves.
import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { DEPTHS } from '../src/world/theDeep.js';
import { LIBRARY_BOX, librarySite } from '../src/world/library.js';
import { mineBoxesNear, mineOf } from '../src/world/deepMines.js';
import { DEEP, HALF, HIGH, fromTown, townOf } from '../src/world/goblinTown.js';
import { landmarksFor } from '../src/world/landmarks.js';
import { oldPlaceIn, oldPlaceName } from '../src/world/oldPlaces.js';
import { tabletsIn } from '../src/world/tablets.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { AIR_SECONDS, COAL_BLOCKS, COAL_MAX, DRILL_SIZES, DRILL_SLOTS, Drills, FACE, FIRST, NATURAL, bodyBox, cellOf, drillLine, planStep, spread } from '../src/duilt/Drills.js';
import * as GameDrill from '../src/game/GameDrill.js';
import * as GameBuild from '../src/game/GameBuild.js';
import * as GameStructures from '../src/game/GameStructures.js';
import { PlayerController } from '../src/player/PlayerController.js';
import { AIR, BED, BLOCKS_BY_ID, CHEST, FACING_STEP, LAVA, WATER } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { itemIcon } from '../src/config/cubes.js';
import { ACTION_SOUNDS } from '../src/audio/soundscape.js';
import { RECIPES as SOUNDS } from '../src/audio/recipes.js';
import { drillFigures, wheelGrid } from '../src/render/DrillView.js';

let passed = 0, failed = 0;
const ok = (n, c, more = '') => { if (c) passed++; else { failed++; console.log('FAIL', n, more); } };

const SIZE = 96, HIGH_WORLD = 40, STONE = 3, COAL_ORE = 379;
/** A closed block of rock, with a room of 3 by 3 by 3 for the drill to stand in. */
const rock = () => {
  const world = new World({ sizeX: SIZE, sizeZ: SIZE, height: HIGH_WORLD });
  for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) for (let y = 0; y < HIGH_WORLD - 4; y++) world.setBlock(x, y, z, STONE);
  return world;
};
const room = (world, d) => { const b = bodyBox(d); for (let x = b.minX; x <= b.maxX; x++) for (let z = b.minZ; z <= b.maxZ; z++) for (let y = b.minY; y <= b.maxY + 1; y++) world.setBlock(x, y, z, AIR); };

/** A stand-in for Game: the real functions of GameDrill and GameBuild over a world and a DuiltGame. */
function rig(world, { sandbox = false } = {}) {
  const duilt = new DuiltGame({ world, scene: new THREE.Scene(), bus: null, sandbox });
  duilt.territory.age = 12;
  const toasts = [], heard = [], edits = [];
  const game = {
    world, duilt, toasts, heard, edits, editedAt: 0, remeshed: 0, selectedItemId: 'bare_hands', renderDistance: 80, bus: { emit() {} },
    ui: { toast: (t) => toasts.push(t), openDrill: (id) => { game.opened = id; } },
    sound: new Proxy({}, { get: (_, k) => () => heard.push(k) }),
    gamification: { onBlockBroken: () => { game.counted = (game.counted ?? 0) + 1; }, onBlockPlaced: () => { game.counted = (game.counted ?? 0) + 1; } },
    player: { position: { x: 0, y: 200, z: 0 }, yaw: 0 },
    remeshDirty() { this.remeshed++; for (const c of world.dirtyChunks()) c.dirty = false; },
    turfSkip: () => null, queueLeafDecay() {}, hollowBelow() { game.hollowed = true; },
  };
  for (const from of [GameStructures, GameBuild, GameDrill]) for (const [name, fn] of Object.entries(from)) if (typeof fn === 'function') game[name] = (...a) => fn.apply(game, a);
  const apply = game.applyChanges;
  game.applyChanges = (changes, o) => { const did = apply(changes, o); if (did) edits.push(changes); return did; };
  /** Runs the clock for `seconds`, a quarter of a second at a time, the player close behind drill `d`. */
  game.run = (seconds, d = duilt.drills.list[0], { dt = 0.25, far = 0 } = {}) => {
    for (let s = 0; s < seconds - 1e-9; s += dt) {
      if (d) { const at = cellOf(d, -4 - far, 0); game.player.position = { x: at.x + 0.5, y: d.y, z: at.z + 0.5 }; }
      game.tickDrills(dt);
    }
  };
  /** Until it stops, at most `steps` steps. */
  game.untilStop = (d, steps = 60) => { for (let i = 0; i < steps * DRILL_SIZES[d.size].seconds && d.running; i++) game.run(1, d); };
  game.drill = (x, y, z, facing = 1, { size = 5, coal = COAL_MAX, clear = true } = {}) => {
    const d = duilt.drills.place(x, y, z, facing);
    d.size = size; d.coal = coal;
    if (clear) room(world, d);
    return d;
  };
  return game;
}
const sum = (store) => store.slots.reduce((n, s) => n + (s?.count ?? 0), 0);
const items = (store) => { const o = {}; for (const s of store.slots) if (s) o[s.id] = (o[s.id] ?? 0) + s.count; return o; };
const solid = (world, box) => { let n = 0; for (let x = box.minX; x <= box.maxX; x++) for (let y = box.minY; y <= box.maxY; y++) for (let z = box.minZ; z <= box.maxZ; z++) if (world.getBlock(x, y, z) !== AIR) n++; return n; };
const why = (d) => d.why?.code ?? null;

// --- the item, the recipe, the sounds, the look ---------------------------------------------------
{
  const item = ITEMS_BY_ID.get('mining_drill'), r = RECIPES.find((x) => x.id === 'mining_drill');
  ok('it is an item with an icon', item?.name === 'Mining Drill' && /<svg/.test(itemIcon(item) ?? ''));
  ok('made at an engineering centre in Age 9, with 4 diamonds', r?.station === 'engineering' && r.age === 9 && r.inputs.diamond === 4 && r.inputs.iron_block > 0);
  const g = rig(rock());
  ok('nobody can make it before holding one', /Find the first one/.test(g.duilt.crafting.locked(r) ?? ''));
  g.duilt.inventory.add('mining_drill', 1);
  g.duilt.noteCollection();
  ok('and after that they can', g.duilt.crafting.locked(r) === null);
  ok('its sounds are real ones', ['drillEngine', 'drillCut', 'drillOre', 'drillStart', 'drillStop'].every((k) => SOUNDS[ACTION_SOUNDS[k]]));
  for (const size of [5, 7, 10]) {
    const f = drillFigures(size);
    ok(`${size}: under 2,000 triangles, 7 draws, and its faces fit on one sheet`, f.triangles < 2000 && f.draws <= 7 && f.sheet.used < 1, JSON.stringify(f));
    const grid = wheelGrid(size), reach = Math.max(...grid.at.map(([x]) => Math.abs(x)));
    ok(`${size}: its wheels stay inside the tunnel`, reach < size / 2 && reach + 1.4 > size / 2, reach);
  }
}

// --- each size: blocks, seconds, coal, one block a step ------------------------------------------
for (const [size, blocks, seconds] of [[5, 25, 20], [7, 49, 40], [10, 100, 80]]) {
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48, 1, { size });
  const before = solid(world, { minX: 0, maxX: SIZE - 1, minY: 0, maxY: HIGH_WORLD - 1, minZ: 0, maxZ: SIZE - 1 });
  ok(`${size}: starts`, g.setDrill(d.id, 'start') && d.running, why(d));
  g.run(seconds - 0.5, d);
  ok(`${size}: nothing is cut before its ${seconds} seconds are up`, g.edits.length === 0 && g.drillState(d.id).left <= 1);
  g.run(1, d);
  ok(`${size}: then ${blocks} blocks at once, in one batch and one remesh`, g.edits.length === 1 && g.edits[0].length === blocks && g.remeshed === 1, `${g.edits[0]?.length} ${g.remeshed}`);
  ok(`${size}: and all of them are in its store`, sum(d.store) === blocks);
  g.run(seconds * 6, d);
  const steps = g.edits.length, burnt = (COAL_MAX - d.coal) * COAL_BLOCKS - d.fuel;
  ok(`${size}: seven steps, 1 coal for every 25 blocks`, steps === 7 && burnt === 7 * blocks, `${steps} ${burnt}`);
  ok(`${size}: two standing still, then a block a step`, d.x === 20 + 7 - 2 && d.cut === FACE, d.x);
  const after = solid(world, { minX: 0, maxX: SIZE - 1, minY: 0, maxY: HIGH_WORLD - 1, minZ: 0, maxZ: SIZE - 1 });
  ok(`${size}: what left the world is what came in`, before - after === sum(d.store) && sum(d.store) === 7 * blocks);
  const [s0, s1] = spread(size), tunnel = { minX: 20 + FIRST, maxX: 20 + FIRST + 6, minY: 10, maxY: 10 + size - 1, minZ: 48 + s0, maxZ: 48 + s1 };
  ok(`${size}: the tunnel is ${size} wide and high, its floor level with the ground it stood on`, s1 - s0 + 1 === size && solid(world, tunnel) === 0
    && solid(world, { ...tunnel, minY: 9, maxY: 9 }) === 7 * size && solid(world, { ...tunnel, minY: 10 + size, maxY: 10 + size }) === 7 * size
    && solid(world, { ...tunnel, minZ: 48 + s0 - 1, maxZ: 48 + s0 - 1 }) === 7 * size && solid(world, { ...tunnel, minZ: 48 + s1 + 1, maxZ: 48 + s1 + 1 }) === 7 * size);
  ok(`${size}: centred, as near as it goes`, Math.abs(s0 + s1) <= 1);
  ok(`${size}: no XP, no quests, no foraging`, !g.counted && !g.hollowed && (g.duilt.skills.toJSON?.().foraging?.xp ?? 0) === 0 && sum(g.duilt.inventory) === 0);
  ok(`${size}: its engine is heard, and a layer coming down`, g.heard.includes('drillEngine') && g.heard.filter((k) => k === 'drillCut').length === 7 && !g.heard.includes('break'));
}
for (const facing of [0, 1, 2, 3]) {
  const world = rock(), g = rig(world), d = g.drill(48, 10, 48, facing), [fx, fz] = FACING_STEP[facing];
  g.setDrill(d.id, 'start'); g.run(20 * 4, d);
  ok(`facing ${facing}: goes the way it points`, d.x === 48 + fx * 2 && d.z === 48 + fz * 2, `${d.x} ${d.z}`);
}

// --- a pickaxe's goods ------------------------------------------------------------------------------
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48);
  const [a, b, c] = [cellOf(d, 2, 0, 1), cellOf(d, 2, 1, 1), cellOf(d, 2, -1, 1)];
  world.setBlock(a.x, a.y, a.z, COAL_ORE); world.setBlock(b.x, b.y, b.z, 38); world.setBlock(c.x, c.y, c.z, 250);
  g.setDrill(d.id, 'start'); g.run(20, d);
  const got = items(d.store), by = (id) => g.duilt.yieldFor(id).itemId;
  ok('coal ore gives coal, a diamond ore a diamond, iron ore itself: what yieldFor gives by hand', got.coal === 1 && got.diamond === 1 && got[by(38)] === 1 && got[by(STONE)] === 22, JSON.stringify(got));
  ok('and the coal it digs stays in the store, not in its fire', d.coal === COAL_MAX - 1);
}

// --- air ahead: nothing burnt, nothing gained -----------------------------------------------------
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48);
  for (let x = 26; x <= 31; x++) for (let y = 10; y < 15; y++) for (let z = 46; z <= 50; z++) world.setBlock(x, y, z, AIR);
  g.setDrill(d.id, 'start'); g.run(20 * 4, d);
  const coal = d.coal, had = sum(d.store), x = d.x;
  g.run(AIR_SECONDS * 6, d);
  ok('6 blocks of cave: 2 seconds each, no coal, nothing in the store', d.x === x + 6 && d.coal === coal && sum(d.store) === had, `${d.x - x} ${coal - d.coal}`);
  g.run(20, d);
  ok('and it digs on behind it', sum(d.store) === had + 25);
}
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48);
  for (let x = 22; x <= 40; x++) for (let y = 9; y < 15; y++) for (let z = 46; z <= 50; z++) world.setBlock(x, y, z, AIR);
  g.setDrill(d.id, 'start'); g.run(20, d);
  ok('a floor one block down is rolled over', d.running && d.x > 24);
  for (let x = 32; x <= 60; x++) for (let z = 44; z <= 52; z++) { world.setBlock(x, 8, z, AIR); world.setBlock(x, 9, z, AIR); }
  g.untilStop(d);
  ok('two blocks down stops it, with its nose at the edge', why(d) === 'hole' && d.x + 1 === 31 && drillLine(d.why) === 'There is nothing under it ahead', `${why(d)} ${d.x}`);
}

// --- what stops it, in rock --------------------------------------------------------------------------
/** Digs at something put 8 to 10 blocks ahead; answers { d, g, world, gap } with the blocks left between tunnel and thing. */
function into(put, { size = 5, side = 0, at = 32 } = {}) {
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48, 1, { size });
  put(world, g, at, 48 + side);
  const guard = [];
  for (let x = at; x < SIZE; x++) for (let y = 0; y < HIGH_WORLD; y++) for (let z = 30; z < 66; z++) { const id = world.getBlock(x, y, z); if (id !== STONE && id !== AIR) guard.push([x, y, z, id]); }
  g.setDrill(d.id, 'start');
  g.untilStop(d);
  const last = d.x + d.cut - 1; // the last layer it cut
  return { d, g, world, gap: at - last - 1, whole: guard.every(([x, y, z, id]) => world.getBlock(x, y, z) === id), code: why(d) };
}
for (const size of [5, 7, 10]) {
  const [s0, s1] = spread(size);
  let r = into((w, g, x, z) => w.setBlock(x, 11, z, WATER), { size });
  ok(`${size}: water: stops a block short`, r.code === 'water' && r.gap === 1 && r.whole, `${r.code} ${r.gap}`);
  r = into((w, g, x, z) => w.setBlock(x, 12, z, LAVA), { size, side: s1 + 1 });
  ok(`${size}: lava beside the tunnel counts too`, r.code === 'lava' && r.gap === 1 && r.whole, `${r.code} ${r.gap}`);
  r = into((w, g, x, z) => w.setBlock(x, 10 + size, z, WATER), { size, side: s0 });
  ok(`${size}: and water over its roof`, r.code === 'water' && r.gap === 1 && r.whole, `${r.code} ${r.gap}`);
}
{
  let r = into((w, g, x, z) => w.setBlock(x, 10, z, CHEST));
  ok('a chest: not touched, and named', r.code === 'built' && r.gap === 1 && r.whole && drillLine(r.d.why) === 'Chest is ahead', drillLine(r.d.why));
  r = into((w, g, x, z) => { w.setBlock(x, 10, z, BED); });
  ok('a bed', r.code === 'built' && r.whole);
  for (const [name, id] of [['a workbench or any station', [...BLOCKS_BY_ID.values()].find((b) => b.station).id], ['a door', [...BLOCKS_BY_ID.values()].find((b) => b.name === 'Door').id], ['a lantern', 26], ['planks', 7], ['a rail', 378]]) {
    r = into((w, g, x, z) => w.setBlock(x, 11, z, id));
    ok(name, r.code === 'built' && r.gap === 1 && r.whole, r.code);
  }
  ok('everything that opens, holds or is worked at is on no list of ground', [...BLOCKS_BY_ID.values()].filter((b) => b.station || b.chest || b.system).every((b) => !NATURAL.has(b.id)));
  r = into((w, g, x, z) => w.setBlock(x, 11, z, 252));
  ok('rock that cannot be broken', r.code === 'hard' && r.gap === 1 && r.whole, r.code);
  // Stone walls of a claimed house look like rock: the claim stops it.
  r = into((w, g, x, z) => { g.duilt.structures.structures.push({ id: 1, type: 'house', valid: true, tier: 0, region: { minX: x, maxX: x + 6, minY: 10, maxY: 14, minZ: z - 3, maxZ: z + 3 } }); });
  ok('a claimed house, by name', r.code === 'claimed' && r.gap === 1 && /^.* is ahead$/.test(drillLine(r.d.why)) && drillLine(r.d.why) !== 'A building is ahead', `${r.code} ${r.gap} ${drillLine(r.d.why)}`);
  r = into((w, g, x, z) => g.duilt.waitFor({ minX: x, maxX: x + 6, minY: 10, maxY: 14, minZ: z - 3, maxZ: z + 3 }, 'house', 'Not yet'));
  ok('a plan put down', r.code === 'plan' && r.gap === 1, `${r.code} ${r.gap}`);
  r = into((w, g, x, z) => g.duilt.jobs.builds.push({ id: 9, state: 'queued', region: { minX: x, maxX: x + 6, minY: 10, maxY: 14, minZ: z - 3, maxZ: z + 3 }, changes: [], cursor: 0 }));
  ok('a plan being built', r.code === 'plan' && r.gap === 1, r.code);
  r = into((w, g, x, z) => g.duilt.drills.place(x + 1, 10, z, 3));
  ok('another drill', r.code === 'drill' && r.gap === 1, `${r.code} ${r.gap}`);
}
{
  const world = rock(), g = rig(world), d = g.drill(20, 1, 48);
  g.setDrill(d.id, 'start');
  ok('the bottom of the world: does not start there', !d.running && why(d) === 'bottom' && g.toasts.at(-1).title === 'The drill does not start');
}
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48, 1, { coal: 3 });
  g.setDrill(d.id, 'start'); g.untilStop(d);
  ok('3 coal clear 3 layers of 25, then it stops', why(d) === 'coal' && g.edits.length === 3 && d.coal === 0 && d.fuel === 0, `${why(d)} ${g.edits.length}`);
  g.duilt.inventory.add('coal', 10); g.setDrill(d.id, 'coal', 10);
  ok('coal from the bag goes in its slot, and the line is gone', d.coal === 10 && g.duilt.inventory.countOf('coal') === 0 && d.why === null && g.duilt.drills.blocksLeft(d) === 250);
  g.duilt.inventory.add('coal', 100); g.setDrill(d.id, 'coal');
  ok('the slot takes 64', d.coal === 64 && g.duilt.inventory.countOf('coal') === 46);
  g.setDrill(d.id, 'start'); g.run(20, d);
  ok('and it goes on', g.edits.length === 4);
}
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48, 1, { size: 7, coal: 3 });
  g.setDrill(d.id, 'start'); g.untilStop(d);
  ok('49 blocks for 2 coal leaves 1 block of fire, which is kept', g.edits.length === 1 && d.coal === 1 && d.fuel === 1 && why(d) === 'coal', `${d.coal} ${d.fuel}`);
}

// --- a full store ----------------------------------------------------------------------------------------
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48);
  for (let i = 0; i < DRILL_SLOTS - 1; i++) d.store.slots[i] = { id: 'chest', count: 999, wear: 0 };
  d.store.slots[DRILL_SLOTS - 1] = { id: 'stone', count: 500 - 60, wear: 0 };
  g.setDrill(d.id, 'start'); g.untilStop(d);
  ok('room for 60: two layers go in, the third stays in the rock', why(d) === 'full' && g.edits.length === 2 && d.store.slots[DRILL_SLOTS - 1].count === 490 && d.coal === 62, `${why(d)} ${g.edits.length}`);
  ok('its line says so', g.drillState(d.id).line === 'Stopped: Its store is full.');
  g.duilt.emptyDrill(d, DRILL_SLOTS - 1);
  ok('a tap on a slot brings it to the bag', g.duilt.inventory.countOf('stone') === 490 && !d.store.slots[DRILL_SLOTS - 1]);
}

// --- the real land: every place the world came with -----------------------------------------------------
for (const seed of [71823, 5]) {
  const gen = new ChunkGen({ seed, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: DEPTHS }), world = new World({ height: WORLD_HEIGHT, gen });
  /** Drives a drill at `box` from the west with 6 blocks of plain rock before it, at height y. */
  const at = (name, code, box, y, size = 5, fill = STONE) => {
    const g = rig(world), z = (box.minZ + box.maxZ) >> 1, x = box.minX - 12, [s0, s1] = spread(size);
    g.duilt.territory.sandbox = true;
    for (let cx = x - 4; cx < box.minX - 1; cx++) for (let cz = z + s0 - 2; cz <= z + s1 + 2; cz++) for (let cy = y - 2; cy <= y + size + 1; cy++) if (!oldPlaceIn(gen, { minX: cx, maxX: cx, minY: cy, maxY: cy, minZ: cz, maxZ: cz })) world.setBlock(cx, cy, cz, cy < y ? STONE : fill, { byHand: false });
    const d = g.drill(x, y, z, 1, { size });
    let inside = '';
    const watch = () => { let s = ''; for (let cx = box.minX; cx <= Math.min(box.maxX, box.minX + 6); cx++) for (let cy = y - 1; cy <= y + size; cy++) for (let cz = z + s0 - 1; cz <= z + s1 + 1; cz++) s += `${world.getBlock(cx, cy, cz)},`; return s; };
    inside = watch();
    g.setDrill(d.id, 'start'); g.untilStop(d, 20);
    const last = d.x + d.cut - 1;
    ok(`${seed}: ${name}: stops with a block to spare, by name`, why(d) === 'place' && (code == null || d.why.of === code) && box.minX - last - 1 >= 1 && d.x > x, `${JSON.stringify(d.why)} ${box.minX - last - 1}`);
    ok(`${seed}: ${name}: not a block of it is gone`, inside === watch());
    ok(`${seed}: ${name}: its line is short`, / is ahead$/.test(drillLine(d.why)) && drillLine(d.why).length < 40, drillLine(d.why));
  };
  const lib = librarySite(gen);
  at('the library', 'library', { minX: lib.x + LIBRARY_BOX.minX, maxX: lib.x + LIBRARY_BOX.maxX, minY: lib.y, maxY: lib.roof + 8, minZ: lib.z + LIBRARY_BOX.minZ, maxZ: lib.z + LIBRARY_BOX.maxZ }, lib.y + 4);
  const m = mineOf(gen, 0, 0), main = mineBoxesNear(gen, { minX: m.x, maxX: m.x, minZ: m.z, maxZ: m.z }).sort((a, b) => (b.maxX - b.minX) * (b.maxZ - b.minZ) - (a.maxX - a.minX) * (a.maxZ - a.minZ))[0];
  at('a mine', 'mine', main, m.y, 10);
  const t = townOf(gen, 0, 0), [ax, az] = fromTown(t, -8, -HALF - 2), [bx, bz] = fromTown(t, DEEP + 2, HALF + 2);
  at('the goblin town', 'town', { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minY: t.y - 2, maxY: t.y + HIGH, minZ: Math.min(az, bz), maxZ: Math.max(az, bz) }, t.y + 6, 7);
  const stone = tabletsIn(gen).find((q) => q.floor != null);
  at('a tablet', 'tablet', { minX: stone.x - 7, maxX: stone.x + 7, minY: stone.floor - 1, maxY: stone.floor + 9, minZ: stone.z - 7, maxZ: stone.z + 7 }, stone.floor + 1);
  const place = landmarksFor(gen).find((l) => l.blocks && l.kind !== 'mine');
  at(`a landmark (${place.kind})`, place.kind, { minX: place.x - place.half, maxX: place.x + place.half, minY: place.y, maxY: place.y + 5, minZ: place.z - place.half, maxZ: place.z + place.half }, place.y, 5, AIR);
  ok(`${seed}: far under a landmark is only rock`, oldPlaceIn(gen, { minX: place.x, maxX: place.x + 4, minY: place.y - 40, maxY: place.y - 35, minZ: place.z, maxZ: place.z + 4 }) !== place.kind);
  ok(`${seed}: every place has a name`, ['library', 'tablet', 'town', 'mine', 'ruin', 'kingdom', 'sky'].every((k) => oldPlaceName(k)));

  // Every block the mine and the town are built of lies in a box that answers.
  let missed = 0;
  for (let dx = -44; dx <= 44; dx++) for (let dz = -44; dz <= 44; dz++) for (let y = m.y - 1; y < m.y + 4; y++) {
    const id = world.getBlock(m.x + dx, y, m.z + dz);
    if ([7, 288, 289, 378, 26, 148, 149, 150, 151, 416].includes(id) && !oldPlaceIn(gen, { minX: m.x + dx, maxX: m.x + dx, minY: y, maxY: y, minZ: m.z + dz, maxZ: m.z + dz })) missed++;
  }
  ok(`${seed}: no plank, rail or chest round the mine lies outside an old place`, missed === 0, missed);

  // Digging the plain land: never a stop for its own ground, and never a block that is not ground.
  const g = rig(world);
  g.duilt.territory.sandbox = true;
  let odd = 0, tried = 0;
  for (let i = 0; i < 60; i++) {
    const x = -200 + ((i * 53) % 400), z = -200 + ((i * 97) % 400), y = 20 + ((i * 31) % 60);
    const d = { x, y, z, facing: i & 3, size: [5, 7, 10][i % 3], cut: FIRST, coal: 64, fuel: 0 };
    const p = planStep(world, g.duilt, d);
    tried++;
    if (p.why && !['place', 'water', 'lava', 'hard'].includes(p.why.code)) { odd++; console.log('  odd', JSON.stringify(p.why), x, y, z); }
  }
  ok(`${seed}: ${tried} faces in untouched rock: none stops it for the rock itself`, odd === 0, odd);

  // A stone hut nobody claimed: over the land's own surface, rock is something built.
  const hx = 60, hz = 60, h = Math.max(...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((a) => [-3, -2, -1, 0, 1, 2, 3].map((b) => gen.heightAt(hx + a, hz + b))));
  for (let a = -2; a < 14; a++) for (let b = -5; b <= 5; b++) for (let y = h - 1; y < h + 9; y++) world.setBlock(hx + a, y, hz + b, y < h ? 1 : AIR);
  for (let b = -2; b <= 2; b++) for (let y = h; y < h + 4; y++) world.setBlock(hx + 9, y, hz + b, 8);
  const d = g.drill(hx, h, hz, 1, { clear: false });
  g.setDrill(d.id, 'start'); g.untilStop(d);
  ok(`${seed}: a cobblestone wall you never claimed`, why(d) === 'made' && world.getBlock(hx + 9, h, hz) === 8 && d.x + d.cut - 1 < hx + 9, `${why(d)}`);
}

// --- the border -------------------------------------------------------------------------------------------
{
  const world = rock(), g = rig(world);
  g.duilt.territory.contains = (x) => x <= 30;
  const d = g.drill(20, 10, 48);
  g.setDrill(d.id, 'start'); g.untilStop(d);
  ok('the border: digs up to it and not past it', why(d) === 'border' && d.x + d.cut - 1 === 30 && g.edits.flat().every((c) => c.x <= 30) && drillLine(d.why) === 'The edge of your land is ahead', `${why(d)} ${d.x + d.cut - 1}`);
}

// --- you, being away, being told once ----------------------------------------------------------------------
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48);
  g.setDrill(d.id, 'start');
  g.renderDistance = 40; g.run(60, d, { far: 60 });
  ok('further off than you see, it stands still', d.t === 0 && g.edits.length === 0 && d.running && /nearer/.test(g.drillState(d.id).line));
  g.run(20, d);
  ok('back again, it goes on from there and catches nothing up', g.edits.length === 1);
  g.tickDrills(3600);
  ok('an hour in one frame is half a second', d.t <= 0.5 && g.edits.length === 1, d.t);
  const t = d.t; g.tickDrills(5, false);
  ok('nor does it move behind the menu', d.t === t);
  g.run(20 * 2, d);
  const at = cellOf(d, 2, 0); g.player.position = { x: at.x + 0.5, y: d.y, z: at.z + 0.5 };
  for (let i = 0; i < 200; i++) g.tickDrills(0.25);
  ok('it waits while you stand in front of it', d.running && d.held && g.edits.length === 3 && g.drillState(d.id).line === 'You are in its way.');
  g.run(1, d);
  ok('and goes on when you step aside', g.edits.length === 4 && !d.held);
  world.setBlock(d.x + d.cut + 2, 11, 48, CHEST);
  g.toasts.length = 0; g.run(20 * 6, d, { far: 12 });
  ok('stopped while you were away: one toast, with the reason', !d.running && g.toasts.length === 1 && g.toasts[0].title === 'The Mining Drill stopped' && g.toasts[0].body === 'Chest is ahead.', JSON.stringify(g.toasts));
  g.run(30, d, { far: 12 });
  ok('and never again', g.toasts.length === 1);
}
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48, 1, { coal: 1 });
  g.setDrill(d.id, 'start'); g.toasts.length = 0; g.run(30, d);
  ok('stopped beside you: no toast', why(d) === 'coal' && g.toasts.length === 0);
}
{
  const world = rock(), g = rig(world), d = g.drill(20, 10, 48);
  g.peerSession = { role: 'guest' };
  ok('a guest cannot work it, and their game does not run it', !g.setDrill(d.id, 'start') && !d.running);
}

// --- setting it down and picking it up ------------------------------------------------------------------------
{
  const world = new World({ sizeX: SIZE, sizeZ: SIZE, height: HIGH_WORLD });
  for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) for (let y = 0; y < 10; y++) world.setBlock(x, y, z, STONE);
  const g = rig(world), bag = g.duilt.inventory;
  bag.add('mining_drill', 2);
  g.player.position = { x: 40.5, y: 10, z: 44.5 };
  const look = (x, y, z, normal = { x: 0, y: 1, z: 0 }) => { g.raycast = () => ({ x, y, z, normal, block: world.getBlock(x, y, z) }); };
  look(40, 9, 40); g.setDownDrill();
  const d = g.duilt.drills.list[0];
  ok('Place puts it on the ground there, facing the way you look', d && d.x === 40 && d.y === 10 && d.z === 40 && d.facing === 0 && bag.countOf('mining_drill') === 1, JSON.stringify(g.toasts.at(-1)));
  look(41, 9, 41); g.setDownDrill();
  const e = g.duilt.drills.list[1];
  ok('a second goes beside it, not into it', !e || Math.max(Math.abs(e.x - d.x), Math.abs(e.z - d.z)) >= 3, e && `${e.x} ${e.z}`);
  if (e) { g.duilt.pickUpDrill(e); }
  // It is solid: you bump into it and stand on it.
  const you = Object.assign(Object.create(PlayerController.prototype), { world, size: 1, position: new THREE.Vector3(40.5, 10, 40.5) });
  g.syncBulks();
  ok('you cannot walk through it', you.collidesAt(40.5, 10, 40.5) && you.collidesAt(41.6, 10, 40.5) && !you.collidesAt(41.9, 10, 40.5) && !you.collidesAt(40.5, 10, 43));
  ok('and can stand on it', !you.collidesAt(40.5, 12, 40.5) && you.collidesAt(40.5, 11.95, 40.5));
  g.player = Object.assign(you, { yaw: 0, eyePosition: () => ({ x: 40.5, y: 11.6, z: 44.5 }), lookDirection: () => ({ x: 0, y: -0.1, z: -0.995 }) });
  ok('it is what you point at', g.drillTarget(null) === d);
  g.duilt.inventory.add('coal', 5); g.selectedItemId = 'coal'; g.useDrill(d);
  ok('coal in hand goes in', d.coal === 5);
  g.selectedItemId = 'bare_hands'; g.useDrill(d);
  ok('anything else opens its panel', g.opened === d.id);
  g.setDrill(d.id, 'size', 7); g.setDrill(d.id, 'turn', 1);
  ok('size and way are set from it', d.size === 7 && d.facing === 1);
  d.store.add('stone', 700); d.fuel = 3;
  for (let i = 0; i < bag.slots.length; i++) if (!bag.slots[i]) bag.slots[i] = { id: 'chest', count: 999, wear: 0 };
  ok('a full bag: it stays, whole', !g.setDrill(d.id, 'pick') && g.duilt.drills.list.length === 1 && sum(d.store) === 700 && d.coal === 5);
  for (let i = 0; i < bag.slots.length; i++) if (bag.slots[i]?.id === 'chest') bag.slots[i] = null;
  g.pickUpDrill(null);
  ok('with room it comes up with its coal and what it dug, once a press', !g.duilt.drills.list.length && bag.countOf('stone') === 700 && bag.countOf('coal') === 5 && bag.countOf('mining_drill') === 2 && g.holdSpent);
  look(40, 9, 38); g.setDownDrill();
  ok('and the next keeps its size and the fire it had', g.duilt.drills.list[0]?.size === 7 && g.duilt.drills.list[0].fuel === 3);
}
{
  const world = rock(), g = rig(world, { sandbox: true }), d = g.drill(20, 10, 48);
  g.setDrill(d.id, 'start'); g.run(40, d);
  ok('in Creative it digs and keeps nothing, as breaking by hand does there', g.edits.length === 2 && sum(d.store) === 0);
}

// --- 40 steps, two drills, saves ------------------------------------------------------------------------------
{
  const world = rock(), g = rig(world);
  for (let i = 0; i < 400; i++) world.setBlock(24 + (i * 7) % 60, 10 + (i * 5) % 6, 20 + (i * 11) % 60, [38, 39, 40, 254, 23, 8, 235][i % 7]);
  const count = () => { let n = 0; for (const c of world.chunks.values()) for (const id of c.data) if (id) n++; return n; };
  const a = g.drill(20, 10, 30), b = g.drill(20, 12, 60, 1, { size: 7 }), before = count();
  g.setDrill(a.id, 'start'); g.setDrill(b.id, 'start');
  let good = true;
  for (let i = 0; i < 40 * 4; i++) { g.run(5, a); if (before - count() !== sum(a.store) + sum(b.store)) good = false; }
  ok('two drills side by side, 40 and 20 steps: at every moment the world and the stores add up', good && g.edits.length >= 58 && sum(a.store) === 1000 && sum(b.store) === 980, `${g.edits.length} ${sum(a.store)} ${sum(b.store)} ${why(a)} ${why(b)}`);
  ok('the two kept apart', a.x === 20 + 38 && b.x === 20 + 18, `${a.x} ${b.x}`);

  // In the middle of a step.
  g.run(8, a);
  const saved = JSON.parse(JSON.stringify(g.duilt.toJSON())), then = count();
  const h = rig(world);
  h.duilt.loadJSON(saved);
  h.duilt.territory.age = 12;
  const [c, e] = h.duilt.drills.list;
  ok('a save in the middle of a step brings back both, whole', h.duilt.drills.list.length === 2 && c.x === a.x && c.y === a.y && c.z === a.z && c.facing === 1 && c.size === 5 && e.size === 7 && c.running && e.running
    && c.coal === a.coal && c.fuel === a.fuel && Math.abs(c.t - a.t) < 0.02 && c.cut === a.cut && JSON.stringify(items(c.store)) === JSON.stringify(items(a.store)) && c.store.size === DRILL_SLOTS);
  const left = 20 - c.t, had = sum(c.store);
  h.run(left - 0.5, c); const early = sum(c.store); h.run(1, c);
  ok('and it finishes that step, not a new one', early === had && sum(c.store) === had + 25 && count() === then - (sum(c.store) - had) - (sum(e.store) - sum(b.store)));
}
{
  const d = new Drills();
  d.loadJSON(undefined);
  ok('an old save has none', d.list.length === 0 && d.toJSON() === undefined);
  const world = rock(), g = rig(world), old = JSON.parse(JSON.stringify(g.duilt.toJSON()));
  ok('and a world without a drill saves nothing of them', !('drills' in old));
  g.duilt.loadJSON(old);
  ok('nor breaks', g.duilt.drills.list.length === 0);
  d.loadJSON({ list: [{ x: 1, y: 2, z: 3, s: 99, f: 9, coal: -4, t: 'x', cut: 77, why: { code: 'built', of: 148 } }, { x: 'a' }, null] });
  ok('bad numbers are put right, a record with no place is left out', d.list.length === 1 && d.list[0].size === 5 && d.list[0].coal === 0 && d.list[0].t === 0 && d.list[0].cut === FACE && drillLine(d.list[0].why) === 'Chest is ahead');
  ok('a stopped one keeps its reason', d.toJSON().list[0].why.of === 148);
}
{
  // The change reaches the saved land: the chunk counts as touched by hand.
  const gen = new ChunkGen({ seed: 5, height: WORLD_HEIGHT, homeX: 0, homeZ: 0, depths: DEPTHS }), world = new World({ height: WORLD_HEIGHT, gen }), g = rig(world);
  g.duilt.territory.sandbox = true;
  const d = g.drill(100, 75, 100);
  for (let x = 96; x < 125; x++) for (let z = 92; z < 108; z++) for (let y = 73; y < 83; y++) if (Math.abs(x - 100) > 1 || Math.abs(z - 100) > 1 || y < 75) world.setBlock(x, y, z, STONE, { byHand: false });
  for (const c of world.chunks.values()) c.touched = false;
  g.setDrill(d.id, 'start'); g.run(60, d);
  const cut = cellOf(d, 2, 0);
  ok('what it dug is in a chunk the save keeps', g.edits.length === 3 && world.getChunk(cut.x >> 4, cut.z >> 4, false).touched, `${g.edits.length} ${why(d)}`);
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
