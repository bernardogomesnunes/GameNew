/**
 * AGE-6: the rules of the three fair games, with no 3D in them. Each is one
 * tap at the right moment, and each goes wrong in its own way: a hoop needs two
 * good taps, a duck has to be led a little, the bell gets faster.
 */

// ---- Hoops: the side first, then how far ----
export const HOOPS = 4;
/** The posts: x and z from the middle of the counter, the height of their step, and what a hoop on one is worth. */
export const POSTS = [
  { x: -0.72, z: -0.75, y: 0.62, points: 1 }, { x: 0, z: -0.75, y: 0.62, points: 1 }, { x: 0.72, z: -0.75, y: 0.62, points: 1 },
  { x: -0.38, z: -1.35, y: 0.92, points: 2 }, { x: 0.38, z: -1.35, y: 0.92, points: 2 },
  { x: 0, z: -1.95, y: 1.22, points: 3 },
];
/** How far off a post a hoop may come down and still catch it. */
export const CATCH = { x: 0.17, z: 0.2 };
const SIDE = 0.95, NEAR = -0.45, FAR = -2.25;
/** Each hoop swings a little faster than the one before it. */
export const pace = (hoop) => 1 + hoop * 0.14;
export const sideAt = (t, hoop) => SIDE * Math.sin(t * 1.7 * pace(hoop));
export const farAt = (t, hoop) => NEAR + (FAR - NEAR) * (0.5 - 0.5 * Math.cos(t * 1.9 * pace(hoop)));
/** The post a hoop at (x, z) catches, by index, or -1. */
export function caught(x, z) {
  let best = -1, near = 1;
  POSTS.forEach((p, i) => { const d = Math.hypot((x - p.x) / CATCH.x, (z - p.z) / CATCH.z); if (d <= near) { near = d; best = i; } });
  return best;
}

// ---- Tin ducks: 3 rows on belts ----
export const CORKS = 10, DUCKS_A_ROW = 5, DUCK_GAP = 1.05, DUCK_SECONDS = 30;
/** Each belt: its height, its speed in blocks a second (minus is to the left), and what a duck on it is worth. */
export const BELTS = [{ y: 0.95, speed: 0.55, points: 1 }, { y: 1.6, speed: -0.85, points: 2 }, { y: 2.25, speed: 1.2, points: 3 }];
export const GOLD = { row: 2, i: 2, points: 5 };
/** A duck that was hit lies down this long. */
export const DOWN_SECONDS = 4;
const BELT = DUCKS_A_ROW * DUCK_GAP;
/** Where duck `i` of row `row` is after `t` seconds, from the middle: it goes round and comes in at the other end. */
export function duckX(row, i, t) {
  const x = i * DUCK_GAP + BELTS[row].speed * t;
  return ((x % BELT) + BELT) % BELT - BELT / 2;
}
/** Ducks this far out are behind the tent's side. */
export const SEEN = 2.05;
/** How near its middle a cork must hit. */
export const DUCK_HIT = { x: 0.27, y: 0.27 };
export const duckPoints = (row, i) => (row === GOLD.row && i === GOLD.i ? GOLD.points : BELTS[row].points);
/** The duck a cork at (x, y) hits, { row, i }, or null. `down(row, i)` says which ones lie. */
export function duckAt(x, y, t, down = () => false) {
  for (let row = 0; row < BELTS.length; row++) for (let i = 0; i < DUCKS_A_ROW; i++) {
    const at = duckX(row, i, t);
    if (!down(row, i) && Math.abs(at) < SEEN && Math.abs(x - at) <= DUCK_HIT.x && Math.abs(y - BELTS[row].y - 0.05) <= DUCK_HIT.y) return { row, i };
  }
  return null;
}

// ---- Ring the bell: the light runs up and down ----
export const BLOWS = 3;
const SPEEDS = [2.6, 3.6, 5];
/** Where the light is, 0 at the bottom and 1 at the top. It starts at the bottom. */
export const lightAt = (t, blow) => 0.5 - 0.5 * Math.cos(t * SPEEDS[Math.min(blow, SPEEDS.length - 1)]);
/** From here up the puck reaches the bell. */
export const RINGS = 0.95;
/** Points for a blow: up to 100, and the last hundredth counts. */
export const blowPoints = (level) => (level >= RINGS ? 100 : Math.round(level * level * 100));
