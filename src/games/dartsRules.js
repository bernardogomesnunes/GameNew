import { TAVERN_MAX_GOLD } from '../config/tavern.js';

/**
 * MINI-16a: the darts rules, with no 3D in them. 3 darts at a board; a sight
 * drifts on a slow figure of eight and a tap throws the dart where it is.
 * Bull 3 points, inner ring 2, outer ring 1, off 0. Gold is round(points / 3),
 * so 9 points pay 3 gold.
 */
export const DARTS = 3;
/** Board radii in blocks: the bull, the inner ring, the outer ring, and the board's edge. */
export const BOARD = { bull: 0.2, inner: 0.5, outer: 0.85, edge: 1.0 };
/** The sight's travel, a little past the board's edge so a dart can miss: half-width and half-height of the figure of eight, in blocks. */
export const SIGHT = { x: 1.08, y: 0.76 };
/** Three levels of drift, by radians a second. A 6 point round opens the next. */
export const LEVELS = [
  { id: 'slow', name: 'Slow', speed: 0.6 },
  { id: 'quick', name: 'Quick', speed: 0.85 },
  { id: 'fast', name: 'Fast', speed: 1.2 },
];
/** Points that open the next level of drift, and the points that make a Champion at the last. */
export const OPEN_NEXT = 6, CHAMPION = 9;

/** Where the sight is `t` seconds in at drift `speed`: a figure of eight through the bull. */
export function sightAt(t, speed) {
  return { x: SIGHT.x * Math.sin(speed * t), y: SIGHT.y * Math.sin(2 * speed * t) };
}

/** Points for a dart at (x, y) from the board's centre. */
export function pointsAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= BOARD.bull) return 3;
  if (r <= BOARD.inner) return 2;
  if (r <= BOARD.outer) return 1;
  return 0;
}

/** Gold for a round of `points` (0 to 9): round(points / 3), 0 to 3. */
export const dartsGold = (points) => Math.max(0, Math.min(TAVERN_MAX_GOLD, Math.round(points / DARTS)));

/** The level a tavern's saved darts state is at, 0 to 2. */
export const levelOf = (state) => Math.max(0, Math.min(LEVELS.length - 1, Math.floor(state?.level) || 0));

/**
 * The saved state after a finished round of `points` played at the state's
 * level: a round of 6 or more opens the next drift, and 9 points at the
 * fastest drift makes a Champion. Returns { state, champion } where
 * `champion` is true when this round made it. Never goes down.
 */
export function afterRound(state, points) {
  const level = levelOf(state);
  const champion = level === LEVELS.length - 1 && points >= CHAMPION;
  return {
    state: { level: points >= OPEN_NEXT ? Math.min(LEVELS.length - 1, level + 1) : level, ...(champion || state?.champion ? { champion: true } : {}) },
    champion,
  };
}
