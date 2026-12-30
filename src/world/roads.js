import { springBare } from './wonders.js';
import { hash01 } from './ChunkGen.js';
import { BIOMES } from '../config/biomes.js';
import { landmarksFor } from './landmarks.js';
import { CITY_HALF } from './kingdom.js';
import { avenueTree, plantedTree } from './grounds.js';
import { SQUARE, cardAt, cardsNear, placeIn } from './wildPlaces.js';

/**
 * Old roads across the country (playtest, P9). Asked for directly: "have
 * old roads generating in terrain connected to the structures that we
 * already added."
 *
 * Every landmark — the hermit's hut, the camps, the ruins, temples, mines
 * and monuments — and the place you start are joined by the shortest
 * network that reaches them all (a minimum spanning tree), so there's a road
 * to everything and never two to the same place. Each road wanders a little
 * as it goes, three wide: a crown of calçada down the middle, cobble either
 * side, worn to gravel and grass in places, and planked over where it
 * crosses water. It lies on the land, rising and falling with it; a road
 * that would have to climb the mountains is never laid at all.
 *
 * Worked out from the seed once per generator, like the landmarks, so every
 * chunk agrees on where the road runs through it.
 *
 * Where the places have no list (LAND-7, world/wildPlaces.js) the roads have none
 * either: a place is joined to those in the squares beside it, and a square's roads
 * are laid when something first asks about it.
 */

/** Country no road is laid through. */
const NO_ROADS = new Set(['mountains1', 'mountains2', 'ocean']);
/** More than this share of a road in that country, and it isn't built. */
const TOO_ROUGH = 0.25;
/** The longest bridge of a road between two places that come of themselves (LAND-7). */
const LONGEST_BRIDGE = 34;
/** A road stops this far short of the middle of your land — that's yours to pave. */
export const HOME_CLEAR = 44;
/** How far the Stone Kingdom's own road runs straight out from its gate. */
const APPROACH = 26;

/**
 * Every road cell in this world: a Map of "x,z" to 'crown' (the middle of
 * the road) or 'verge' (either side of it).
 */
export function roadsFor(gen) {
  if (gen.roadCache) return gen.roadCache;
  const cells = new Map();
  gen.roadCache = cells;
  /** LAND-2: the trees along the roads, by column, and where each road ends at each place. */
  gen.roadTrees = new Map();
  gen.roadEnds = new Map();
  if (gen.shaped?.natural) { firstRoads(gen, cells); return cells; }

  const home = { kind: 'home', x: gen.biomes?.centreX ?? 0, z: gen.biomes?.centreZ ?? 0, half: HOME_CLEAR - 2 };
  // The Stone Kingdom's road comes to its gate, in the south wall: a
  // straight approach out from the gate, which the rest of the network
  // joins at its far end.
  const nodes = [home, ...landmarksFor(gen).map((l) => (l.kind === 'kingdom'
    ? { kind: 'gate', x: l.x, z: l.z + CITY_HALF + APPROACH, half: 1, city: l } : l))];
  const gate = nodes.find((n) => n.kind === 'gate');
  if (gate) {
    for (let z = gate.city.z + CITY_HALF + 2; z <= gate.z + 2; z++) {
      for (let w = -1; w <= 1; w++) cells.set(`${gate.x + w},${z}`, w === 0 ? 'crown' : 'verge');
    }
  }
  const city = nodes.find((n) => n.city)?.city;
  for (const [a, b] of spanningTree(nodes)) lay(gen, cells, a, b, city);
  if (gen.wild) for (const [key, t] of gen.roadTrees) if (NEXT_TO.some(([a, b]) => cells.has(`${t.x + a},${t.z + b}`))) gen.roadTrees.delete(key);
  return cells;
}
const NEXT_TO = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

/** The tree somebody planted by a road on this column, or null (LAND-2). */
export function roadTreeAt(gen, x, z) {
  roadsRound(gen, x, z);
  const t = gen.roadTrees.get(x * 65536 + z);
  // Of two roads that cross, neither keeps a tree in the other's way.
  return !t || (gen.shaped?.natural && NEXT_TO.some(([a, b]) => roadAt(gen, x + a, z + b))) ? null : t.tree;
}

/** Where the roads to a place stop, just short of it: [{ x, z }] (LAND-2, world/grounds.js). */
export function roadArrivals(gen, place) {
  roadsRound(gen, place.x, place.z);
  const ends = gen.roadEnds.get(place) ?? [];
  // In the same order whichever road was laid first.
  return gen.shaped?.natural ? [...ends].sort((p, q) => p.x - q.x || p.z - q.z) : ends;
}

/** The road at (x, z): 'crown', 'verge' or null. */
export function roadAt(gen, x, z) {
  return roadsRound(gen, x, z).get(`${x},${z}`) ?? null;
}

/** The gate of the Stone Kingdom, where its own road ends. */
const gateOf = (city) => ({ kind: 'gate', x: city.x, z: city.z + CITY_HALF + APPROACH, half: 1, city });

/** The road cells, with those round x, z laid. */
function roadsRound(gen, x, z) {
  const cells = roadsFor(gen);
  if (!gen.shaped?.natural) return cells;
  const i = Math.floor(x / SQUARE), j = Math.floor(z / SQUARE), done = gen.roadSquares;
  if (done.i === i && done.j === j) return cells;
  const key = i * 65536 + j;
  if (!done.has(key)) {
    done.add(key);
    // A road runs between two squares that touch, corners too, so what crosses this one starts beside it.
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const [p, q] of AFTER) {
      if (Math.min(a, a + p) <= i && Math.max(a, a + p) >= i && Math.min(b, b + q) <= j && Math.max(b, b + q) >= j) join(gen, cells, a, b, a + p, b + q);
    }
  }
  done.i = i; done.j = j;
  return cells;
}
/** Half of the eight squares beside one: the other half count it as theirs. */
const AFTER = [[1, 0], [0, 1], [1, 1], [1, -1]];

/** Lays the road between the places of two squares, if there is one. */
function join(gen, cells, ai, aj, bi, bj) {
  const key = `${ai},${aj},${bi},${bj}`;
  if (gen.roadsLaid.has(key)) return;
  gen.roadsLaid.add(key);
  const a = cardAt(gen, ai, aj), b = cardAt(gen, bi, bj);
  if (!a || !b) return;
  const d = Math.hypot(a.x - b.x, a.z - b.z);
  // Two places have a road unless a third is nearer to both: it goes by way of that one.
  for (const [i, j] of [[ai, aj], [bi, bj]]) for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
    const c = cardAt(gen, i + p, j + q);
    if (c && c !== a && c !== b && Math.hypot(c.x - a.x, c.z - a.z) < d && Math.hypot(c.x - b.x, c.z - b.z) < d) return;
  }
  const from = placeIn(gen, ai, aj), to = placeIn(gen, bi, bj);
  if (!from || !to || nearHome(gen, from, to)) return;
  lay(gen, cells, from, to, gen.kingdomCache ?? null, key);
}

/** What `join` calls the road between two places. */
function pairKey(a, b) {
  const [ai, aj, bi, bj] = [a.x, a.z, b.x, b.z].map((v) => Math.floor(v / SQUARE));
  return AFTER.some(([p, q]) => ai + p === bi && aj + q === bj) ? `${ai},${aj},${bi},${bj}` : `${bi},${bj},${ai},${aj}`;
}

/** Whether the line from a to b comes close by the start. */
function nearHome(gen, a, b) {
  const { centreX, centreZ } = gen.biomes, dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((centreX - a.x) * dx + (centreZ - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(a.x + dx * t - centreX, a.z + dz * t - centreZ) < 110;
}

/** The roads every world has: from the start to the hermit, and to the Stone King's gate by way of the places on the way. */
function firstRoads(gen, cells) {
  gen.roadSquares = new Set();
  gen.roadsLaid = new Set();
  const { centreX: x, centreZ: z } = gen.biomes, home = { kind: 'home', x, z, half: HOME_CLEAR - 2 };
  const places = landmarksFor(gen), city = places.find((l) => l.kind === 'kingdom'), hermit = places.find((l) => l.kind === 'hermit');
  if (hermit) lay(gen, cells, home, hermit, city, '');
  if (!city) return;
  const gate = gateOf(city);
  for (let k = city.z + CITY_HALF + 2; k <= gate.z + 2; k++) for (let w = -1; w <= 1; w++) cells.set(`${gate.x + w},${k}`, w === 0 ? 'crown' : 'verge');
  let at = home;
  for (let k = 0; k < 12; k++) {
    const left = Math.hypot(gate.x - at.x, gate.z - at.z);
    if (left < SQUARE * 1.5) break;
    // The next place on the way: little out of the way, and a good step on.
    let best = null, least = left + 90;
    for (const c of cardsNear(gen, at.x, at.z, SQUARE * 2.4)) {
      const on = Math.hypot(gate.x - c.x, gate.z - c.z), by = Math.hypot(c.x - at.x, c.z - at.z);
      if (on > left - SQUARE * 0.5 || on < 120 || by + on >= least) continue;
      const p = placeIn(gen, c.i, c.j);
      if (p) { best = p; least = by + on; }
    }
    if (!best) break;
    lay(gen, cells, at, best, city, '');
    if (at !== home) gen.roadsLaid.add(pairKey(at, best));
    at = best;
  }
  lay(gen, cells, at, gate, city, '');
}

/** Prim's: the shortest set of roads that reaches every place. */
function spanningTree(nodes) {
  const inTree = [nodes[0]];
  const rest = nodes.slice(1);
  const edges = [];
  while (rest.length) {
    let best = null;
    for (const a of inTree) {
      for (const b of rest) {
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (!best || d < best.d) best = { a, b, d };
      }
    }
    edges.push([best.a, best.b]);
    inTree.push(best.b);
    rest.splice(rest.indexOf(best.b), 1);
  }
  return edges;
}

/**
 * One road from a to b, written into `cells` — from just outside one's
 * edge to just outside the other's, wandering either side of the straight
 * line by a few blocks.
 */
function lay(gen, cells, a, b, city = null, key = null) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  const ux = dx / length, uz = dz / length;   // along
  const px = -uz, pz = ux;                    // across
  const start = a.half + 3, end = length - b.half - 3;
  if (end - start < 8) return;
  const salt = Math.floor(hash01(a.x + b.x, a.z + b.z, gen.seed ^ 0x70ad) * 1000);
  const amp = 3 + hash01(salt, 1, 0x70ae) * 5, waves = 1 + Math.floor(hash01(salt, 2, 0x70af) * 3);
  // Fades the wander out at both ends, so the road meets each place square on.
  const offset = (t) => Math.sin(((t - start) / (end - start)) * Math.PI * waves) * amp * Math.sin(((t - start) / (end - start)) * Math.PI);

  const path = [];
  let rough = 0, wet = 0;
  for (let t = start; t <= end; t += 1) {
    const o = offset(t);
    const cx = a.x + ux * t + px * o, cz = a.z + uz * t + pz * o;
    path.push([cx, cz]);
    // Nobody bridged a whole lake to reach a ruin.
    wet = key && gen.waterLevelAt(Math.round(cx), Math.round(cz)) ? wet + 1 : 0;
    if (wet > LONGEST_BRIDGE) return;
    if (NO_ROADS.has(BIOMES[gen.biomeIndexAt(Math.round(cx), Math.round(cz))]?.id) && !gen.waterLevelAt(Math.round(cx), Math.round(cz))) rough++;
  }
  // The road to the Stone Kingdom's gate is always laid, rough or not:
  // there's always a way to the King.
  if (rough / path.length > TOO_ROUGH && key !== '' && a.kind !== 'gate' && b.kind !== 'gate') return;
  if (gen.wild) line(gen, cells, a, b, path, px, pz, ux, uz, key);
  for (const [cx, cz] of path) {
    for (let w = -1; w <= 1; w++) {
      const x = Math.round(cx + px * w), z = Math.round(cz + pz * w);
      // Never through the city's walls: round them, or not at all.
      if (city && Math.max(Math.abs(x - city.x), Math.abs(z - city.z)) <= CITY_HALF + 1) continue;
      // A road stops at the crust of a Rainbow Spring and goes on past it.
      if (gen.shaped && springBare(gen.shaped, x, z)) continue;
      const cell = `${x},${z}`;
      if (w === 0 || !cells.has(cell)) cells.set(cell, w === 0 ? 'crown' : 'verge');
    }
  }
}

/** Rows of trees along the first and last AVENUE blocks of a road, and where it ends (LAND-2). */
const AVENUE = 62;
function line(gen, cells, a, b, path, px, pz, ux, uz, by) {
  for (const [place, end, step] of [[a, 0, 1], [b, path.length - 1, -1]]) {
    if (place.kind === 'home') {
      // A trail trodden on from the road to the edge of your land.
      for (let k = 1; k < 24; k++) {
        const x = Math.round(path[0][0] - ux * k + 1.5 * Math.sin(k * 0.35) * px), z = Math.round(path[0][1] - uz * k + 1.5 * Math.sin(k * 0.35) * pz);
        if (!gen.waterLevelAt(x, z) && !cells.has(`${x},${z}`)) cells.set(`${x},${z}`, 'trail');
      }
      continue;
    }
    if (!gen.roadEnds.has(place)) gen.roadEnds.set(place, []);
    gen.roadEnds.get(place).push({ x: Math.round(path[end][0]), z: Math.round(path[end][1]) });
    for (let k = 3; k < Math.min(AVENUE, path.length / 2); k += 8) for (const side of [-1, 1]) {
      const [cx, cz] = path[end + step * k];
      if (hash01(Math.round(cx) * side, Math.round(cz), gen.seed ^ 0x70c1) < 0.18) continue;
      const x = Math.round(cx + px * side * 4), z = Math.round(cz + pz * side * 4);
      if (gen.waterLevelAt(x, z) || gen.bareAt(x, z)) continue;
      // The same tree whichever of two roads is laid first.
      if (by !== null && (gen.roadTrees.get(x * 65536 + z)?.by ?? '~') <= by) continue;
      gen.roadTrees.set(x * 65536 + z, { x, z, tree: plantedTree(gen, x, z, avenueTree(gen, x, z, place.kind), gen.heightAt(x, z)), by });
    }
  }
}

/**
 * What a road cell is laid with, worn as an old road is: mostly stone,
 * some of it gone to gravel, and here and there nothing left but grass
 * (null). Pure in (x, z).
 */
export function roadBlock(kind, x, z, seed, { calcada, cobble, gravel }) {
  const r = hash01(x * 3 + 1, z * 5 + 2, seed ^ 0x70b1);
  if (kind === 'trail') return r < 0.3 ? null : r < 0.5 ? gravel : 2;
  if (kind === 'crown') return r < 0.1 ? null : r < 0.2 ? gravel : r < 0.4 ? cobble : calcada;
  return r < 0.18 ? null : r < 0.4 ? gravel : cobble;
}
