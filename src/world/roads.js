import { springBare } from './wonders.js';
import { hash01 } from './ChunkGen.js';
import { BIOMES } from '../config/biomes.js';
import { landmarksFor } from './landmarks.js';
import { CITY_HALF } from './kingdom.js';
import { avenueTree, plantedTree } from './grounds.js';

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
 */

/** Country no road is laid through. */
const NO_ROADS = new Set(['mountains1', 'mountains2', 'ocean']);
/** More than this share of a road in that country, and it isn't built. */
const TOO_ROUGH = 0.25;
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
  roadsFor(gen);
  return gen.roadTrees.get(x * 65536 + z)?.tree ?? null;
}

/** Where the roads to a place stop, just short of it: [{ x, z }] (LAND-2, world/grounds.js). */
export function roadArrivals(gen, place) {
  roadsFor(gen);
  return gen.roadEnds.get(place) ?? [];
}

/** The road at (x, z): 'crown', 'verge' or null. */
export function roadAt(gen, x, z) {
  return roadsFor(gen).get(`${x},${z}`) ?? null;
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
function lay(gen, cells, a, b, city = null) {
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
  let rough = 0;
  for (let t = start; t <= end; t += 1) {
    const o = offset(t);
    const cx = a.x + ux * t + px * o, cz = a.z + uz * t + pz * o;
    path.push([cx, cz]);
    if (NO_ROADS.has(BIOMES[gen.biomeIndexAt(Math.round(cx), Math.round(cz))]?.id) && !gen.waterLevelAt(Math.round(cx), Math.round(cz))) rough++;
  }
  // The road to the Stone Kingdom's gate is always laid, rough or not:
  // there's always a way to the King.
  if (rough / path.length > TOO_ROUGH && a.kind !== 'gate' && b.kind !== 'gate') return;
  if (gen.wild) line(gen, cells, a, b, path, px, pz, ux, uz);
  for (const [cx, cz] of path) {
    for (let w = -1; w <= 1; w++) {
      const x = Math.round(cx + px * w), z = Math.round(cz + pz * w);
      // Never through the city's walls: round them, or not at all.
      if (city && Math.max(Math.abs(x - city.x), Math.abs(z - city.z)) <= CITY_HALF + 1) continue;
      // A road stops at the crust of a Rainbow Spring and goes on past it.
      if (gen.shaped && springBare(gen.shaped, x, z)) continue;
      const key = `${x},${z}`;
      if (w === 0 || !cells.has(key)) cells.set(key, w === 0 ? 'crown' : 'verge');
    }
  }
}

/** Rows of trees along the first and last AVENUE blocks of a road, and where it ends (LAND-2). */
const AVENUE = 62;
function line(gen, cells, a, b, path, px, pz, ux, uz) {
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
      gen.roadTrees.set(x * 65536 + z, { x, z, tree: plantedTree(gen, x, z, avenueTree(gen, x, z, place.kind), gen.heightAt(x, z)) });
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
