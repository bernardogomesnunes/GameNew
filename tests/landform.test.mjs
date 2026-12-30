/**
 * New worlds get land shaped by its water (LAND-1, owner 30 December: "Rivers
 * are not realistic at all"): rivers run down, join, and end in a lake or the
 * sea, and the land stays fit to build on. A world from before keeps its land.
 */
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { LAND } from '../src/world/landform.js';
import { World, Chunk } from '../src/world/World.js';
import { DEPTHS } from '../src/world/theDeep.js';
import { generateEndlessWorld } from '../src/world/StarterWorld.js';
import { terrainConfig, terrainGenerator } from '../src/world/terrainPayload.js';
import { landmarksFor } from '../src/world/landmarks.js';
import { landmarksNear } from '../src/world/wildPlaces.js';
import { townOf } from '../src/world/goblinTown.js';
import { vaultOf } from '../src/world/vault.js';
import { librarySite } from '../src/world/library.js';
import { skyGroupsNear } from '../src/world/skyPlains.js';
import { validateSaveMetadata } from '../src/storage/MetadataTypes.js';
import { pastArrival } from '../src/world/past.js';
import { futureArrival } from '../src/world/future.js';

let passed = 0, failed = 0;
const ok = (name, value, more = '') => { value ? passed++ : failed++; console.log(`${value ? '  ✓' : '  ✗'} ${name}${value ? '' : ` ${more}`}`); };
const make = (seed, land = LAND, home = {}) => new ChunkGen({ seed, height: WORLD_HEIGHT, depths: DEPTHS, land, ...home });
const seedOf = (k) => k * 7919 + 13;

// ---- old worlds ---------------------------------------------------------------
{
  // Columns of three worlds as they were on 30 December, before any of this.
  const print = (seed) => {
    const g = make(seed, 0);
    let h = 7;
    for (let x = -900; x <= 900; x += 45) for (let z = -900; z <= 900; z += 45) h = (Math.imul(h, 31) + g.heightAt(x, z) * 997 + g.waterLevelAt(x, z) * 13 + g.biomeIndexAt(x, z)) | 0;
    return h;
  };
  const was = { 5: -1470492326, 71823: 858807858, 300935: 1821776105 };
  for (const [seed, h] of Object.entries(was)) ok(`the land of an old world has not moved (${seed})`, print(+seed) === h, `${print(+seed)}`);
  ok('a generator told nothing makes the old land', new ChunkGen({ seed: 5 }).land === 0 && new ChunkGen({ seed: 5 }).shaped === null);
}

// ---- saved and loaded -----------------------------------------------------------
{
  const { world } = generateEndlessWorld({ seed: 71823 });
  ok('a new world has the new land', world.gen.land === LAND);
  const saved = JSON.parse(JSON.stringify(world.serialize()));
  const back = World.deserialize(saved, { makeGen: (o) => new ChunkGen(o) });
  let same = true;
  for (let x = -400; x <= 400; x += 37) for (let z = -400; z <= 400; z += 37) same &&= back.gen.heightAt(x, z) === world.gen.heightAt(x, z) && back.gen.waterLevelAt(x, z) === world.gen.waterLevelAt(x, z);
  ok('the save says so, and the land comes back the same', back.gen.land === LAND && same);
  delete saved.land;
  ok('a save from before says nothing, and keeps its land', World.deserialize(saved, { makeGen: (o) => new ChunkGen(o) }).gen.land === 0);
  const worker = terrainGenerator(terrainConfig(world)), a = new Chunk(9, -4, WORLD_HEIGHT), b = new Chunk(9, -4, WORLD_HEIGHT);
  worker.fill(null, a); world.gen.fill(null, b);
  ok('a worker makes the same land', a.data.every((v, i) => v === b.data[i]));
  const meta = (land) => ({ name: 'A', mode: 'duilt', height: 200, sizeX: null, sizeZ: null, worldGen: { seed: 1, homeX: 0, homeZ: 0, land } });
  const bad = (land) => { try { validateSaveMetadata(meta(land)); return false; } catch { return true; } };
  ok('a save is checked for it', !bad(LAND) && !bad(undefined) && bad('1') && bad(-1));
  const old = generateEndlessWorld({ seed: 71823, land: 0 }).world;
  ok('the old land can still be asked for', old.gen.land === 0);
}

// ---- the first plot ---------------------------------------------------------------
{
  let cut = 0, dry = 0, steep = 0;
  for (let k = 0; k < 12; k++) {
    const { world } = generateEndlessWorld({ seed: seedOf(k) }), g = world.gen;
    let middle = 0, edge = 0, lo = 999, hi = 0;
    for (let x = -16; x < 16; x++) for (let z = -16; z < 16; z++) {
      const wet = g.waterLevelAt(world.centreX + x, world.centreZ + z), h = g.heightAt(world.centreX + x, world.centreZ + z);
      if (!wet) { lo = Math.min(lo, h); hi = Math.max(hi, h); } else if (Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)) < 11) middle++; else edge++;
    }
    if (middle > 12) cut++;
    if (edge < 8) dry++;
    if (hi - lo > 5) steep++;
  }
  ok('no river cuts the first plot in two', cut === 0, cut);
  ok('every first plot has a river along its edge', dry === 0, dry);
  ok('every first plot is level', steep === 0, steep);
}

// ---- rivers -----------------------------------------------------------------------
{
  let up = 0, lost = 0, crossed = 0, rivers = 0, joins = 0, falls = 0, wider = 0;
  const cross = (p, q, r, s) => {
    const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    return side(p, q, r) !== side(p, q, s) && side(r, s, p) !== side(r, s, q);
  };
  for (let k = 0; k < 40; k++) {
    const land = make(seedOf(k)).shaped, near = [];
    for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
      const n = land.point(i, j), e = land.river(n);
      if (land.feeders(n).filter((m) => land.river(m)).length > 1) joins++;
      if (!e) continue;
      rivers++;
      near.push(e);
      if (e.foot > e.top || e.steps.some(([, by]) => by < 0) || e.top - e.steps.reduce((sum, [, by]) => sum + by, 0) !== e.foot) up++;
      if (e.steps.some(([, by]) => by >= 6)) falls++;
      if (land.flow(e.to) > land.flow(n)) wider++;
      // It goes on as another river, or ends in a lake or the sea.
      const to = e.to;
      if (!land.river(to) && !land.lake(to) && to.e > 100) lost++;
    }
    for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) {
      const p = near[a], q = near[b];
      if (p.to === q.to || p.from === q.to || p.to === q.from) continue;
      if (cross([p.from.x, p.from.z], [p.to.x, p.to.z], [q.from.x, q.from.z], [q.to.x, q.to.z])) crossed++;
    }
  }
  ok('no river climbs', up === 0, up);
  ok('no two rivers cross', crossed === 0, crossed);
  ok('every river ends in another, a lake or the sea', lost === 0, `${lost} of ${rivers}`);
  ok('rivers join, and grow as they do', joins > 100 && wider === rivers, `${joins} ${wider} ${rivers}`);
  ok('some of them fall', falls > 40, falls);
}

// ---- fit to live on -----------------------------------------------------------------
{
  // 300 worlds, looked at in patches of 8 by 8 inside each border.
  const borders = [32, 64, 96, 128, 160, 192, 224, 256, 320, 384, 448, 512], least = Object.fromEntries(borders.map((b) => [b, 1]));
  let worst = null;
  for (let k = 0; k < 300; k++) {
    const g = make(seedOf(k));
    let flat = 0, land = 0, was = 0;
    for (const size of borders) {
      // The ring this border adds.
      let f = 0, l = 0;
      const half = size / 2;
      for (let a = 0; a < 40; a++) {
        const t = (a * 0.618 + k * 0.37) % 1, away = (was + (half - was) * ((a * 0.414 + k * 0.23) % 1)), side = a & 3;
        const along = (t * 2 - 1) * away, x = Math.round(side === 0 ? away : side === 1 ? -away : along), z = Math.round(side === 2 ? away : side === 3 ? -away : along);
        let lo = 999, hi = 0, wet = 0;
        for (const dx of [-4, 0, 3]) for (const dz of [-4, 0, 3]) {
          if (g.waterLevelAt(x + dx, z + dz)) { wet++; continue; }
          const h = g.heightAt(x + dx, z + dz);
          lo = Math.min(lo, h); hi = Math.max(hi, h);
        }
        if (wet > 4) continue;
        l++;
        if (!wet && hi - lo <= 2) f++;
      }
      const ring = half * half - was * was;
      flat += (f / Math.max(1, l)) * ring; land += ring; was = half;
      const share = flat / land;
      if (size >= 64 && share < least[size]) { least[size] = share; worst = [seedOf(k), size, share]; }
    }
  }
  const low = Math.min(...Object.values(least));
  ok(`at least half of the land inside every border is flat, on 300 worlds (least ${Math.round(low * 100)}%)`, low >= 0.5, JSON.stringify(worst));
}
{
  let spilt = 0, stuck = 0, lowest = 999, sand = 0;
  for (let k = 0; k < 8; k++) {
    const g = make(seedOf(k * 5 + 1)), R = 192, N = R * 2, h = new Int16Array(N * N), w = new Int16Array(N * N);
    for (let i = 0; i < N * N; i++) { const x = (i % N) - R, z = Math.floor(i / N) - R; h[i] = g.heightAt(x, z); w[i] = g.waterLevelAt(x, z); lowest = Math.min(lowest, h[i]); if (g.beachAt(x, z)) sand++; }
    const inside = (i, o) => { const q = i + o; return q >= 0 && q < N * N && Math.abs((q % N) - (i % N)) <= 1 ? q : -1; };
    for (let i = 0; i < N * N; i++) if (w[i]) for (const o of [1, -1, N, -N]) { const q = inside(i, o); if (q >= 0 && !w[q] && h[q] < w[i]) spilt++; }
    // Walk and swim from the start, up a block at a time.
    const top = (i) => Math.max(h[i], w[i]), seen = new Uint8Array(N * N), todo = [R * N + R];
    seen[todo[0]] = 1;
    while (todo.length) { const i = todo.pop(); for (const o of [1, -1, N, -N]) { const q = inside(i, o); if (q >= 0 && !seen[q] && top(q) <= top(i) + 1) { seen[q] = 1; todo.push(q); } } }
    let no = 0;
    for (let i = 0; i < N * N; i++) if (!seen[i]) no++;
    if (no / (N * N) > 0.005) stuck++;
  }
  ok('no water stands over the ground beside it', spilt === 0, spilt);
  ok('every cliff has a way up', stuck === 0, stuck);
  ok('the sea bed leaves the caves their roof', lowest >= 66, lowest);
  ok('the sea has beaches', sand > 0);
}

// ---- every old place finds its site ------------------------------------------------
{
  const kinds = ['kingdom', 'hermit', 'camp', 'ruin', 'ruined_temple', 'mine', 'monument', 'tribe', 'city', 'ruined_city', 'outpost', 'caravan', 'mossfolk', 'dragon_nest'];
  let missing = [], wet = 0;
  for (let k = 0; k < 10; k++) {
    const g = make(seedOf(k * 3)), list = landmarksNear(g, 0, 0, 2600);
    for (const kind of kinds) if (!list.some((l) => l.kind === kind)) missing.push(`${kind} ${seedOf(k * 3)}`);
    for (const l of list) if (l.kind !== 'kingdom' && !l.wonder && g.waterLevelAt(l.x, l.z)) wet++;
    if (!townOf(g, 0, 0)) missing.push(`town ${g.seed}`);
    if (!vaultOf(g, 0, 0)) missing.push(`vault ${g.seed}`);
    if (!librarySite(g)) missing.push(`library ${g.seed}`);
    if (skyGroupsNear(g, 0, 0, 1200).length < 2) missing.push(`sky plains ${g.seed}`);
  }
  ok('every old place is there', missing.length === 0, missing.join(', '));
  ok('none of them stands in water', wet === 0, wet);
}
{
  // The Past and the Future are other lands, and stay as they were.
  const a = make(71823), b = make(71823, 0);
  let same = true;
  for (const at of [pastArrival(0, 0), futureArrival(0, 0)]) for (let dx = -60; dx <= 60; dx += 12) for (let dz = -60; dz <= 60; dz += 12) same &&= a.heightAt(at.x + dx, at.z + dz) === b.heightAt(at.x + dx, at.z + dz) && a.biomeIndexAt(at.x + dx, at.z + dz) === b.biomeIndexAt(at.x + dx, at.z + dz);
  ok('the Past and the Future have not moved', same);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
