import { hash01 } from './ChunkGen.js';
import { galleryAt, insideBy, tunnelPoints } from './theDeep.js';

/**
 * Where the goblin towns (UNDER-6, goblinTown.js) stand: at the end of a bay
 * in the wall of a great gallery, where the rock behind is whole. On its own
 * so that the abandoned mines keep off the place from the day they exist.
 */

/** Half a town's width, how deep it goes into the rock, how high its face is, and the roof over that. */
export const HALF = 21, DEEP = 38, HIGH = 36, OVER = 5;
/** The first town's face, in blocks from the middle of the settlement: the furthest that has room is taken. */
const FIRST = [66, 60, 54, 48], CLOSER = [70, 63, 57, 51, 46, 42];
/** One square of the grid of galleries in this many each way has a town: every 512 blocks. */
export const EVERY = 4;
/** The longest bay. */
export const LONGEST = 44;
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Where a town is or will be, whatever the world's version: the mines keep off it (deepMines.js). */
export function townSite(gen, gx, gz) {
  if (gx % EVERY || gz % EVERY) return null;
  const g = galleryAt(gen, gx, gz);
  if (!g) return null;
  if (g.town !== undefined) return g.town;
  // One land in thirty has no room at the first look: then every block along the wall, longer bays, and less rock overhead.
  return g.town = findTown(gen, g, FIRST, 3, LONGEST, 20) ?? (g.home ? findTown(gen, g, CLOSER, 1, LONGEST, 10) : null);
}

function findTown(gen, g, firsts, step, longest, rock) {
  const points = tunnelPoints(gen, g.gx, g.gz), others = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const o = (i || j) && galleryAt(gen, g.gx + i, g.gz + j); if (o) others.push(o); }
  const { centreX, centreZ } = gen.biomes, turn = Math.floor(hash01(g.gx, g.gz, gen.seed ^ 0x7a11) * 4);
  // Every face first, then the rock behind the cheapest: the first that is whole is the one.
  const faces = [];
  for (let q = 0; q < 4; q++) {
    const dir = (turn + q) & 3, [fx, fz] = STEP[dir], [sx, sz] = STEP[(dir + 1) & 3];
    for (let side = -54; side <= 54; side += step) {
      const at = (a, s = 0) => [g.x + fx * a + sx * (side + s), g.z + fz * a + sz * (side + s)];
      // How far the gallery goes on this line.
      let edge = -1;
      for (let a = 0; a < 100; a += 2) if (insideBy(gen, g, ...at(a)) > 4) edge = a; else if (edge >= 0) break;
      if (edge < 8) continue;
      const off = (g.x - centreX) * fx + (g.z - centreZ) * fz;
      for (const first of g.home ? firsts : [0]) {
        const face = Math.max(edge + 14, first - off), long = face - edge, cost = long + (g.home ? (FIRST[0] - first) * 1.5 : 0);
        if (long <= longest) faces.push({ cost, long, face, side, dir, at });
      }
    }
  }
  const p = faces.sort((a, b) => a.cost - b.cost).find((f) => clear(gen, g, others, points, f.at, f.face, rock));
  if (!p) return null;
  const [x, z] = p.at(p.face);
  return { x, z, y: g.floor + 1, dir: p.dir, long: p.long, side: p.side, face: p.face, cost: p.cost, wet: g.wet, home: g.home, gx: g.gx, gz: g.gz, middle: { x: g.x, z: g.z } };
}

/** Whether the rock behind a face is whole: no gallery, no tunnel, and enough of it overhead. */
function clear(gen, g, others, points, at, face, rock) {
  const [ax, az] = at(face - 8, -HALF - 3), [bx, bz] = at(face + DEEP + 3, HALF + 3);
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
  for (const p of points) if (p.x > x0 - p.r - 2 && p.x < x1 + p.r + 2 && p.z > z0 - p.r - 2 && p.z < z1 + p.r + 2) return false;
  const under = [], roof = g.floor + 1 + HIGH + OVER + rock;
  for (let a = face - 1; a <= face + DEEP + 3; a += 8) for (let s = -HALF - 3; s <= HALF + 3; s += 8) {
    const [x, z] = at(a, s);
    if (insideBy(gen, g, x, z) > -3) return false;
    for (const o of others) if (insideBy(gen, o, x, z) > -5) return false;
    under.push(x, z);
  }
  // The land overhead last: a height costs more than all of the rest.
  for (let i = 0; i < under.length; i += 2) if (gen.heightAt(under[i], under[i + 1]) < roof) return false;
  return true;
}

/** Whether a box from (x0, z0) to (x1, z1) runs into a town's rock or its bay. */
export function overTown(t, x0, z0, x1, z1) {
  if (!t) return false;
  const [fx, fz] = STEP[t.dir], [sx, sz] = STEP[(t.dir + 1) & 3], at = (a, s) => [t.x + fx * a + sx * s, t.z + fz * a + sz * s];
  const [ax, az] = at(-t.long - 6, -HALF - 3), [bx, bz] = at(DEEP + 3, HALF + 3);
  return Math.max(x0, x1) >= Math.min(ax, bx) && Math.min(x0, x1) <= Math.max(ax, bx) && Math.max(z0, z1) >= Math.min(az, bz) && Math.min(z0, z1) <= Math.max(az, bz);
}
