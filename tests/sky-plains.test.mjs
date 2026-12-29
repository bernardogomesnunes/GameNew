// The Sky Plains (owner, 29 December: "sky cows belong to sky city only. And to
// a new biome which is sky plains, which are sky rocks with a plains biome on
// top with cows", and "this cows should give special items please").
import * as THREE from 'three';
import { ChunkGen } from '../src/world/ChunkGen.js';
import { World, Chunk } from '../src/world/World.js';
import { terrainConfig, generateTerrainChunk } from '../src/world/terrainPayload.js';
import { CELL, HOME_CLEAR, TOP_LO, TOP_HI, floatingAt, floatingOver, groundHeightAt, pasturesNear, skyGroupAt, skyGroupsNear, skyRockAt } from '../src/world/skyPlains.js';
import { FLOOR, ISLAND_R, SKY_REACH, liftAt, skyAt } from '../src/world/skyKingdom.js';
import { landmarksFor } from '../src/world/landmarks.js';
import { rivalSites } from '../src/world/rivals.js';
import { PAST_AWAY } from '../src/world/past.js';
import { ChunkMesher } from '../src/world/ChunkMesher.js';
import { pickBuild, wallFootprintAt } from '../src/tools/PointerPick.js';
import { Mobs } from '../src/world/Mobs.js';
import { MOBS, MOBS_BY_ID, mobsForBiome } from '../src/config/mobs.js';
import { BIOMES } from '../src/config/biomes.js';
import { CHAIN, SKY_LIFT, SKY_CRYSTAL, BLOCKS_BY_ID } from '../src/config/blocks.js';
import { ITEMS_BY_ID, ITEM_FOR_BLOCK } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { ITEM_MODELS } from '../src/config/itemModels.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';

let passed = 0, failed = 0;
const ok = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); if (cond) passed++; else failed++; };
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const key = (g) => JSON.stringify(g);

// --- where the groups are ---------------------------------------------------------------
{
  let groups = 0, cells = 0, falls = 0;
  const wrong = new Set();
  for (const seed of [3, 7, 99, 71823]) {
    const gen = new ChunkGen({ seed }), hx = gen.biomes.centreX, hz = gen.biomes.centreZ, sky = skyAt(gen);
    const places = landmarksFor(gen).filter((l) => !l.emerging);
    for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
      cells++;
      const g = skyGroupAt(gen, hx + i * CELL, hz + j * CELL);
      if (!g) continue;
      groups++;
      falls += g.falls.length;
      if (g.rocks.length < 3 || g.rocks.length > 6) wrong.add('3 to 6 rocks');
      for (const r of g.rocks) {
        if (r.r < 9 || r.r > 25) wrong.add('18 to 50 across');
        if (r.top < TOP_LO - 1 || r.top > TOP_HI) wrong.add('150 to 170 high');
        if (Math.hypot(r.x - hx, r.z - hz) - r.r < HOME_CLEAR) wrong.add('clear of home');
        for (let a = 0; a < 8; a++) if (gen.heightAt(Math.round(r.x + Math.cos(a) * r.r * 0.8), Math.round(r.z + Math.sin(a) * r.r * 0.8)) > r.top - r.deep - 15) wrong.add('well over the ground');
        // Near enough to its neighbour to bridge.
        const gap = Math.min(...g.rocks.filter((o) => o !== r).map((o) => Math.hypot(o.x - r.x, o.z - r.z) - o.r - r.r));
        if (gap > 14 || gap < 0) wrong.add(`gaps to bridge (${gap.toFixed(1)})`);
        if (places.some((l) => Math.max(Math.abs(l.x - r.x), Math.abs(l.z - r.z)) < l.half + r.r)) wrong.add('not over another place');
      }
      if (Math.hypot(g.x - sky.x, g.z - sky.z) < SKY_REACH + 250) wrong.add('far from the Sky Kingdom');
      const stone = places.find((l) => l.kind === 'kingdom');
      if (stone && Math.hypot(g.x - stone.x, g.z - stone.z) < stone.half + 200) wrong.add('far from the Stone Kingdom');
      if (rivalSites(gen).some((s) => Math.hypot(g.x - s.x, g.z - s.z) < s.half + 200)) wrong.add('far from a rival city');
      if (g.lift.y !== gen.heightAt(g.lift.x, g.lift.z) || gen.waterLevelAt(g.lift.x, g.lift.z)) wrong.add('the lift stands on dry ground');
    }
    if (skyGroupsNear(gen, hx, hz, 200).length) wrong.add('none at home');
    if (skyGroupAt(gen, hx, hz)) wrong.add('none in the home square');
    if (skyGroupsNear(gen, hx + PAST_AWAY, hz, 2000).length || skyGroupsNear(gen, hx - PAST_AWAY, hz, 2000).length) wrong.add('none in the Past or the Future');
  }
  ok(`every group is where it should be (${[...wrong].join(', ') || `${groups} groups in ${cells} squares, ${falls} waterfalls`})`, !wrong.size);
  ok('between a third and four fifths of the squares hold one', groups > cells / 3 && groups < cells * 0.8);
}

// --- one group, laid ----------------------------------------------------------------------
const gen = new ChunkGen({ seed: 71823 });
const g = skyGroupsNear(gen, gen.biomes.centreX, gen.biomes.centreZ, 1500)[0];
const world = new World({ height: 200, gen });
const at = (x, y, z) => world.getBlock(x, y, z);
{
  const again = new ChunkGen({ seed: 71823 });
  ok('the same seed gives the same group', key(skyGroupAt(again, g.x + 3, g.z - 2)) === key(g));
  const cfg = JSON.parse(JSON.stringify(terrainConfig(world)));
  const made = generateTerrainChunk(cfg, g.x >> 4, g.z >> 4), here = world.getChunk(g.x >> 4, g.z >> 4);
  ok('the land worker lays the same rock, block for block', made.data.length === here.data.length && made.data.every((v, i) => v === here.data[i]));

  let holes = 0, ground = 0, floats = 0, grass = 0, tops = 0, outside = 0;
  for (let x = g.x - g.half - 4; x <= g.x + g.half + 4; x++) for (let z = g.z - g.half - 4; z <= g.z + g.half + 4; z++) {
    const land = skyRockAt(gen, x, z), h = gen.heightAt(x, z);
    if (world.surfaceHeight(x, z) !== h) ground++;
    if (!land) continue;
    if (!floatingOver(gen, (x >> 4) * 16, (z >> 4) * 16, 16)) outside++;
    tops++;
    for (let y = land.bottom; y < land.top - 1; y++) if (!at(x, y, z)) holes++;
    if (at(x, land.top - 1, z) === 1) grass++;
    let open = 0;
    for (let y = h; y < land.bottom; y++) if (!at(x, y, z)) open++;
    if (open < 10 && !(x === g.lift.x && z === g.lift.z)) floats++; // the lift's chain fills its own column
  }
  ok('the ground under a rock keeps its own height', ground === 0);
  ok('a rock is whole, with open air under it', holes === 0 && floats === 0);
  ok(`grass on top (${grass} of ${tops} columns)`, grass > tops * 0.95);
  ok('every chunk with a rock over it knows so at once', outside === 0);
  ok('a chunk at home knows it has none', !floatingOver(gen, gen.biomes.centreX, gen.biomes.centreZ, 16));

  // Flat enough to walk: no two columns side by side on one rock more than one block apart.
  let steep = 0;
  for (const r of g.rocks) for (let x = r.x - r.r; x < r.x + r.r; x++) for (let z = r.z - r.r; z <= r.z + r.r; z++) {
    const a = skyRockAt(gen, x, z), b = skyRockAt(gen, x + 1, z);
    if (a?.rock === r && b?.rock === r && Math.abs(a.top - b.top) > 1) steep++;
  }
  ok('its top is flat enough to walk', steep === 0);
}
{
  const { x, z, y, top } = g.lift;
  let chain = 0;
  for (let k = y + 1; k < top; k++) if (at(x, k, z) === CHAIN) chain++;
  ok(`the way up: a lift on the ground, ${chain} links without a break, a lift on the lowest rock it can reach`,
    at(x, y, z) === SKY_LIFT && at(x, top, z) === SKY_LIFT && chain === top - y - 1);
  ok('with somewhere to stand at both ends', [y, top].every((k) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => at(x + i, k - 1, z + j) && !at(x + i, k, z + j) && !at(x + i, k + 1, z + j))));
  ok('asking about it does not plan the Sky Kingdom', liftAt(gen, x, y, z) === null && gen.skyCache === undefined);
}
ok('someone on a rock has the rock for ground, someone under it the land', groundHeightAt(world, g.rocks[0].x, g.rocks[0].z, g.rocks[0].top) >= g.rocks[0].top
  && groundHeightAt(world, g.rocks[0].x, g.rocks[0].z, 110) === world.surfaceHeight(g.rocks[0].x, g.rocks[0].z));
{
  // A hut on a rock is picked by itself, not with the rock under it.
  const { x, z, top } = g.lift, bx = x - 2, bz = z - 2;
  world.setBlock(bx, top, bz, 7); world.setBlock(bx, top + 1, bz, 7); world.setBlock(bx, top + 2, bz, 7);
  ok('something built on a rock is picked without the rock', pickBuild(world, { x: bx, y: top + 1, z: bz })?.blocks.length === 2 && wallFootprintAt(world, { x: bx, y: top, z: bz })?.minX === bx);
}
{
  // The middle chunk under the biggest rock is covered whole: its ground is not a sealed cave.
  const r = g.rocks.find((o) => o.r >= 20) ?? g.rocks[0], m = Object.create(ChunkMesher.prototype);
  const cx = r.x >> 4, cz = r.z >> 4, top = m.fillPadded(world, world.getChunk(cx, cz)), sky = m.skyFill(top, gen, cx * 16, cz * 16);
  let dark = 0;
  for (let lx = 1; lx < 15; lx++) for (let lz = 1; lz < 15; lz++) {
    const land = skyRockAt(gen, cx * 16 + lx, cz * 16 + lz);
    if (land && !sky[land.bottom * 18 * 18 + (lz + 1) * 18 + lx + 1]) dark++;
  }
  ok('light reaches the ground under a rock as wide as a chunk', dark === 0);
}

// --- the Sky Cow ----------------------------------------------------------------------------
{
  const spec = MOBS_BY_ID.get('sky_cow');
  ok('the Sky Cow lives on the Sky Plains alone, and no ground is that biome', spec.biomes.join() === 'skyPlains' && BIOMES.find((b) => b.id === 'skyPlains').era === 'sky'
    && mobsForBiome('plains').every((m) => m.id !== 'sky_cow'));
  let skyBiome = 0;
  const idx = BIOMES.findIndex((b) => b.id === 'skyPlains');
  for (let k = 0; k < 4000; k++) if (gen.biomeIndexAt((k * 97) % 5000 - 2500, (k * 61) % 5000 - 2500) === idx) skyBiome++;
  ok('the land never picks it', skyBiome === 0);

  const load = (x, z, reach) => { for (let cx = (x - reach) >> 4; cx <= (x + reach) >> 4; cx++) for (let cz = (z - reach) >> 4; cz <= (z + reach) >> 4; cz++) world.getChunk(cx, cz); };
  const r = g.rocks[0];
  load(r.x, r.z, 90);
  const mobs = new Mobs({ world, rand: rng(5) }), up = { x: r.x + r.r - 3, y: r.top + 1, z: r.z };
  let most = 0, off = 0, seen = 0;
  for (let i = 0; i < 180 * 10; i++) {
    mobs.tick(0.1, up, { look: { x: 1, z: 0 } });
    const cows = mobs.list.filter((m) => m.type === 'sky_cow');
    most = Math.max(most, cows.length);
    for (const m of cows) {
      seen++;
      const land = floatingAt(gen, Math.floor(m.x), Math.floor(m.z));
      if (!land || m.y < land.top - 1.01) off++;
    }
  }
  ok(`three minutes on a rock: up to ${most} Sky Cows, and none ever steps off`, most >= 2 && most <= 16 && seen > 0 && off === 0);
  ok('the animals on the ground keep their own number', mobs.wild() <= mobs.cap && mobs.list.some((m) => m.type !== 'sky_cow'));

  // One killed: its rock rests three minutes.
  const cow = mobs.list.find((m) => m.type === 'sky_cow'), home = cow.pasture;
  for (const m of mobs.list) if (m.pasture === home) mobs.hit(m, 99, m.x + 1, m.z);
  const back = (seconds) => { for (let i = 0; i < seconds * 5; i++) mobs.tick(0.2, up, { look: { x: Math.sin(i / 20), z: Math.cos(i / 20) } }); return mobs.list.some((m) => m.pasture === home); };
  ok('a rock whose cows you took stays empty for a while', !back(120));
  ok('and fills again after', back(90));
  // The rock dug from under one: it falls out of the world, never to walk the ground.
  const m = mobs.list.find((o) => o.type === 'sky_cow');
  m.y -= 30;
  mobs.tick(0.1, up);
  ok('one that falls off a dug rock is gone, not on the ground', !mobs.list.includes(m));
}
{
  const hx = gen.biomes.centreX, hz = gen.biomes.centreZ;
  for (let cx = -6; cx <= 6; cx++) for (let cz = -6; cz <= 6; cz++) world.getChunk((hx >> 4) + cx, (hz >> 4) + cz);
  const mobs = new Mobs({ world, rand: rng(9) }), y = world.surfaceHeight(hx, hz);
  let cows = 0;
  for (let i = 0; i < 20 * 60 * 2; i++) { mobs.tick(0.5, { x: hx, y, z: hz }, { look: { x: 0, z: 1 } }); cows += mobs.list.some((m) => m.type === 'sky_cow') ? 1 : 0; }
  ok('twenty minutes at home: never a Sky Cow', cows === 0 && mobs.list.length > 0);
}
{
  const at0 = skyAt(gen), shut = pasturesNear(gen, at0.x, at0.z, 60).length;
  gen.sky = true;
  const open = pasturesNear(gen, at0.x, at0.z, 60), edge = floatingAt(gen, at0.x + 40, at0.z);
  ok('the Sky Kingdom\'s island has them once it is in the sky', shut === 0 && open.length === 1 && edge.top === FLOOR && !floatingAt(gen, at0.x + ISLAND_R + 5, at0.z));
  gen.sky = false;
}

// --- what they leave ---------------------------------------------------------------------------
{
  const mobs = new Mobs({ world, rand: rng(2) }), spec = MOBS_BY_ID.get('sky_cow'), sum = {};
  for (let i = 0; i < 4000; i++) for (const [id, n] of Object.entries(mobs.rollDrops(spec))) sum[id] = (sum[id] ?? 0) + n;
  ok('one milk, one or two hides, and a crystal from about one in four', sum.sky_milk === 4000 && Math.abs(sum.cloud_hide / 4000 - 1.5) < 0.05 && Math.abs(sum.sky_crystal / 4000 - 0.25) < 0.03);
  ok('no other animal leaves them', MOBS.every((m) => m.id === 'sky_cow' || !['sky_milk', 'cloud_hide', 'sky_crystal'].some((id) => id in { ...m.drops, ...m.rare })));
  ok('each has a model of its own', ['sky_milk', 'cloud_hide', 'sky_crystal', 'armour_cloud_feet'].every((id) => ITEMS_BY_ID.has(id) && ITEM_MODELS[id]?.length));
  ok('the crystal is a block that gives light, and breaks back into itself', SKY_CRYSTAL === 636 && BLOCKS_BY_ID.get(636).light?.color > 0 && (ITEM_FOR_BLOCK.get?.(636) ?? ITEM_FOR_BLOCK[636]) === 'sky_crystal');
  const boots = RECIPES.find((x) => x.id === 'armour_cloud_feet');
  ok('Cloud Boots are sewn from three hides', boots?.inputs.cloud_hide === 3 && boots.output.id === 'armour_cloud_feet');
}
{
  const d = new DuiltGame({ world, scene: new THREE.Scene(), bus: null });
  d.inventory.add('sky_milk', 2);
  const r = d.drink('sky_milk');
  ok('Sky Milk: two minutes', r.ok && r.boost === 'sky_milk' && r.seconds === 120 && d.boosted('sky_milk'));
  ok('Cloud Boots on your feet are known, plain or upgraded', !d.cloudShod() && (d.worn.feet = { id: 'armour_cloud_feet', wear: 0 }, d.cloudShod()) && (d.worn.feet = { id: 'armour_leather_feet', wear: 0 }, !d.cloudShod()));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
