// LAND-7: wonders, places and roads that come of themselves, square by square (world/wildPlaces.js, world/wonders.js).
import { ChunkGen } from '../src/world/ChunkGen.js';
import { Chunk } from '../src/world/World.js';
import { generateEndlessWorld, plotByRiver, STARTER_SIZE } from '../src/world/StarterWorld.js';
import { landmarksFor, PLACE_NAMES } from '../src/world/landmarks.js';
import { cardsNear, landmarksNear, nearestPlace, placeIn, placesOf, SQUARE } from '../src/world/wildPlaces.js';
import { capNear, geysersOf, mushroomAt, mushroomWoodAt, springsNear, springTop, warmAt, wondersOf, woodRound } from '../src/world/wonders.js';
import { roadArrivals, roadAt, roadTreeAt } from '../src/world/roads.js';
import { LAND, NATURAL } from '../src/world/landform.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { SINTER } from '../src/config/wildLand.js';

let n = 0, bad = 0;
const ok = (what, yes, more = '') => { n++; if (!yes) { bad++; console.log(`  FAIL  ${what} ${more}`); } else console.log(`  ok    ${what}`); };
const genOf = (seed, land = NATURAL) => { const g = new ChunkGen({ seed, height: 200, depths: 7, land }); const at = plotByRiver(g); g.biomes.centreX = at.x; g.biomes.centreZ = at.z; return g; };
const homeOf = (g) => [g.biomes.centreX, g.biomes.centreZ];
const chunkOf = (g, x, z) => { const c = new Chunk(x >> 4, z >> 4, 200); g.fill(null, c); return c; };

ok('new worlds are made this way', LAND >= NATURAL && generateEndlessWorld({ seed: 5 }).world.gen.shaped.natural);

// ---- the start ------------------------------------------------------------------
{
  let none = 0, onPlot = 0;
  const N = 50;
  for (let i = 0; i < N; i++) {
    const g = genOf(i * 6151 + 5), [cx, cz] = homeOf(g), half = STARTER_SIZE / 2;
    let wood = 0;
    for (let dx = -72; dx <= 72; dx += 6) for (let dz = -72; dz <= 72; dz += 6) if (mushroomWoodAt(g.shaped, cx + dx, cz + dz)) wood++;
    if (wood < 8 && !springsNear(g.shaped, cx, cz, 60).some((w) => !w.minor)) none++;
    for (let dx = -half - 4; dx <= half + 4; dx += 4) for (let dz = -half - 4; dz <= half + 4; dz += 4) if (mushroomWoodAt(g.shaped, cx + dx, cz + dz) || springTop(g.shaped, cx + dx, cz + dz)) onPlot++;
  }
  ok('nearly every start has a spring or a mushroom wood close by', none <= 2, `${none} of ${N} without`);
  ok('and none on the first plot', onPlot === 0, onPlot);
}

// ---- what a world has -----------------------------------------------------------
const KINDS = ['camp', 'ruin', 'ruined_temple', 'mine', 'monument', 'tribe', 'city', 'ruined_city', 'outpost', 'dragon_nest', 'caravan', 'mossfolk'];
{
  let one = 0, missing = [], wet = 0, near = 0, built = [], sizes = new Set(), vents = new Set(), hues = new Set(), over = 0, inWood = 0;
  const N = 6;
  for (let i = 0; i < N; i++) {
    const g = genOf(i * 104729 + 71), [cx, cz] = homeOf(g), core = landmarksFor(g);
    if (core.filter((l) => l.kind === 'kingdom').length === 1 && core.filter((l) => l.kind === 'hermit').length === 1 && core.length === 2) one++;
    for (const kind of KINDS) if (!nearestPlace(g, cx, cz, [kind], 3000)) missing.push(`${kind} ${g.seed}`);
    const all = landmarksNear(g, cx, cz, 1500);
    for (const l of all) {
      if (!l.wonder && l.kind !== 'kingdom' && g.waterLevelAt(l.x, l.z)) wet++;
      if (!l.wonder && Math.hypot(l.x - cx, l.z - cz) < 280) near++;
      if (!l.wonder && l.kind !== 'kingdom' && l.kind !== 'hermit' && mushroomWoodAt(g.shaped, l.x, l.z)) inWood++;
      for (const o of all) if (l !== o && Math.max(Math.abs(l.x - o.x), Math.abs(l.z - o.z)) < l.half + o.half) over++;
      if (l.wonder) { sizes.add(l.half); vents.add(geysersOf(l).length); hues.add(l.mats.join()); }
      else if (!PLACE_NAMES[l.kind]) built.push(l.kind);
    }
  }
  ok('one Stone Kingdom and one hermit, and nothing else on a list', one === N, one);
  ok('every other kind is there to be found', missing.length === 0, missing.join(', '));
  ok('none stands in water, in a mushroom wood, or built into another', wet + inWood + over === 0, `${wet} ${inWood} ${over}`);
  ok('nor closer to the start than 280 blocks', near === 0, near);
  ok('every one has a name', built.length === 0, built.join());
  ok('springs come in many sizes, with none, one or several geysers, in different colours', sizes.size > 8 && vents.has(0) && vents.has(1) && (vents.has(2) || vents.has(3)) && hues.size >= 4, `${sizes.size} ${[...vents]} ${hues.size}`);
}
{
  const g = genOf(71823);
  let far = 0;
  for (const [x, z] of [[4000, 0], [0, -6000], [-9000, 9000], [2500, -30000]]) if (cardsNear(g, x, z, 700).some((c) => placeIn(g, c.i, c.j)) && landmarksNear(g, x, z, 700).length) far++;
  ok('and they go on for as far as you walk', far === 4, far);
  ok('a card that finds no ground stays a card', placeIn(g, 100000, 100000) !== undefined);
}
{
  // The woods: any size, never on a sea, and one name for each.
  const g = genOf(42), [cx, cz] = homeOf(g), woods = new Map();
  let cells = 0, q = 0;
  for (let dx = -900; dx <= 900; dx += 20) for (let dz = -900; dz <= 900; dz += 20) {
    q++;
    if (!mushroomWoodAt(g.shaped, cx + dx, cz + dz)) continue;
    cells++;
    const w = woodRound(g.shaped, cx + dx, cz + dz);
    if (w) woods.set(`${w.x},${w.z}`, w);
  }
  const halves = [...woods.values()].map((w) => w.half);
  ok('mushroom woods cover one to seven parts in a hundred', cells / q > 0.01 && cells / q < 0.07, (cells / q).toFixed(3));
  ok('there are several, small and large', woods.size >= 4 && Math.max(...halves) > Math.min(...halves) * 2, halves.join());
  const w = [...woods.values()][0], again = woodRound(genOf(42).shaped, w.x, w.z);
  ok('a wood is the same place from wherever you enter it', again && again.x === w.x && again.z === w.z);
}

// ---- the same whatever order it is asked in ---------------------------------------
{
  const a = genOf(99), [cx, cz] = homeOf(a), near = landmarksNear(a, cx, cz, 900).filter((l) => !l.wonder && l.kind !== 'kingdom');
  const spots = near.slice(0, 5).map((l) => [l.x, l.z]), spring = springsNear(a.shaped, cx, cz, 900)[0];
  spots.push([spring.x, spring.z]);
  const wood = placesOf(a, cx, cz, KINDS, 900)[0];
  for (let r = 60; r < 900 && spots.length < 7; r += 30) for (let k = 0; k < 12; k++) { const x = Math.round(cx + Math.cos(k) * r), z = Math.round(cz + Math.sin(k) * r); if (mushroomWoodAt(a.shaped, x, z) && spots.length < 7) spots.push([x, z]); }
  // Roads and planted trees between two places, where two squares meet.
  for (const l of near.slice(0, 4)) { const e = roadArrivals(a, l)[0]; if (e) spots.push([e.x, e.z]); }
  const b = genOf(99), c = genOf(99);
  const all = spots.flatMap(([x, z]) => [[x, z], [x + 16, z], [x, z - 16]]);
  const one = all.map(([x, z]) => chunkOf(b, x, z).data), two = [...all].reverse().map(([x, z]) => chunkOf(c, x, z).data).reverse();
  let off = 0;
  one.forEach((d, i) => { if (Buffer.compare(Buffer.from(d.buffer, d.byteOffset, d.byteLength), Buffer.from(two[i].buffer, two[i].byteOffset, two[i].byteLength))) off++; });
  ok(`${all.length} chunks come out the same first to last and last to first`, off === 0, off);
  ok('and so does a place', wood && placeIn(b, Math.floor(wood.x / SQUARE), Math.floor(wood.z / SQUARE)).x === wood.x);
}

// ---- roads -------------------------------------------------------------------------
{
  const g = genOf(71823), [cx, cz] = homeOf(g), all = placesOf(g, cx, cz, KINDS, 1200), joined = all.filter((l) => roadArrivals(g, l).length);
  ok('most places have a road to them', joined.length > all.length * 0.75, `${joined.length} of ${all.length}`);
  const king = landmarksFor(g).find((l) => l.kind === 'kingdom');
  ok('the Stone King has his approach', roadAt(g, king.x, king.z + king.half + 10) !== null);
  let plot = 0;
  for (let dx = -16; dx < 16; dx++) for (let dz = -16; dz < 16; dz++) if (roadAt(g, cx + dx, cz + dz)) plot++;
  ok('no road crosses the first plot', plot === 0, plot);
  let trees = 0, blocked = 0;
  for (const l of joined.slice(0, 5)) for (let dx = -70; dx <= 70; dx++) for (let dz = -70; dz <= 70; dz++) if (roadTreeAt(g, l.x + dx, l.z + dz)) { trees++; if (roadAt(g, l.x + dx, l.z + dz)) blocked++; }
  ok('trees line them and none stands in them', trees > 20 && blocked === 0, `${trees} ${blocked}`);
}

// ---- the woods and the springs stand up ----------------------------------------------
{
  const g = genOf(42), [cx, cz] = homeOf(g);
  let great = 0, inRoad = 0, clash = 0, drowned = 0;
  const stems = [];
  for (let x = cx - 400; x < cx + 400; x++) for (let z = cz - 400; z < cz + 400; z++) {
    const w = mushroomWoodAt(g.shaped, x, z), t = w && mushroomAt(g.shaped, w, x, z);
    if (!t) continue;
    great++;
    stems.push([x, z, t.canopy]);
    if (g.waterLevelAt(x, z)) drowned++;
    if (g.treeAt(x, z)?.form === 'mushroom' && roadAt(g, x, z)) inRoad++;
    if (!capNear(g.shaped, w, x, z)) clash++;
  }
  let touch = 0;
  for (let i = 0; i < stems.length; i++) for (let j = i + 1; j < stems.length; j++) if (Math.hypot(stems[i][0] - stems[j][0], stems[i][1] - stems[j][1]) < stems[i][2] + stems[j][2] - 0.5) touch++; // the last step of a ring is half under the great cap
  ok('great mushrooms stand in the woods', great > 60, great);
  ok('none in water, in a road, or into another', drowned + inRoad + touch + clash === 0, `${drowned} ${inRoad} ${touch} ${clash}`);
}
{
  let dry = 0, leaks = 0, tops = 0, seen = 0, small = 0;
  for (const seed of [71823, 42, 7]) {
    const g = genOf(seed), [cx, cz] = homeOf(g);
    for (const w of springsNear(g.shaped, cx, cz, 700)) {
      seen++;
      if (w.minor) small++;
      if (!warmAt(g.shaped, w.x, w.z) || !g.waterLevelAt(w.x, w.z)) dry++;
      if (springTop(g.shaped, w.x, w.z) !== SINTER) tops++;
      const r = Math.ceil(w.half * 0.75);
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        const x = w.x + dx, z = w.z + dz, water = g.waterLevelAt(x, z);
        if (Math.hypot(dx, dz) > r || !water || geysersOf(w).some((v) => v.x === x && v.z === z)) continue;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!g.waterLevelAt(x + a, z + b) && g.heightAt(x + a, z + b) < water) leaks++;
      }
    }
  }
  ok('every spring holds its water, great and small', seen > 12 && small > 3 && dry + leaks + tops === 0, `${seen} ${small} ${dry} ${leaks} ${tops}`);
}

// ---- the people and the news -------------------------------------------------------------
{
  const { world } = generateEndlessWorld({ seed: 71823 }), g = world.gen, [cx, cz] = homeOf(g), camp = nearestPlace(g, cx, cz, ['camp'], 1500);
  const w = new Wanderers({ world, rand: () => 0.4 });
  ok('a camp near you has its people about', [...w.placesBy({ x: camp.x + 40, y: camp.y, z: camp.z })].includes(camp));
  ok('and one far off has not', ![...w.placesBy({ x: camp.x + 900, y: camp.y, z: camp.z + 900 })].includes(camp));
  // A place that turns up while you play has the world's list made again (emergingPlaces.js): the hermit is still one.
  const hut = landmarksFor(g).find((l) => l.kind === 'hermit');
  g.landmarkCache = null;
  ok('and there is one hermit', [...w.placesBy(hut), ...w.talkedOf(hut)].filter((l) => l.kind === 'hermit').length === 2 && w.placesBy(hut).filter((l) => l.kind === 'hermit').length === 1);
  const known = w.talkedOf({ x: cx, z: cz });
  ok('people talk of places near, a spring and a mushroom wood', known.length >= 8 && known.some((l) => l.kind === 'spring' || l.kind === 'mushroom_wood') && known.every((l) => PLACE_NAMES[l.kind]), known.map((l) => l.kind).join());
  ok('a messenger has news of one', typeof w.newsFrom({ x: cx, z: cz }) === 'string' && !/\{dir\}/.test(w.newsFrom({ x: cx, z: cz })));
}

// ---- older worlds keep their list ------------------------------------------------------------
{
  const g = genOf(71823, 3), list = landmarksFor(g);
  ok('a world from before has its places on a list', list.length > 20 && wondersOf(g.shaped).length > 2 && cardsNear(g, 0, 0, 2000).length === 0);
  ok('and only those are near anything', landmarksNear(g, 0, 0, 5000).length === list.length && landmarksNear(g, 40000, 0, 500).length === 0);
}
console.log(`\n${n - bad} passed, ${bad} failed`);
if (bad) process.exit(1);
