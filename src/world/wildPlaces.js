import { BIOMES } from '../config/biomes.js';
import { landmarksFor, levelAt, wildDesigns } from './landmarks.js';
import { ALENTEJO, ALGARVE, DESERT, HOME, MARSH, MINHO, SINTRA, WOODS } from './countries.js';
import { mushroomWoodAt, springsNear, woodBy } from './wonders.js';
import { rivalSites } from './rivals.js';
import { skyAt, TOWER_OUT } from './skyKingdom.js';

/**
 * The places that come of themselves (LAND-7; owner, 30 December: "We should have
 * natural world generation. That includes generation that makes those structures or
 * similar"): camps, ruins, temples, mines, monuments, tribes, cities, forts, nests
 * and the two far peoples, for as far as you walk.
 *
 * The map is cut into squares of SQUARE blocks, and every WIDE by WIDE of them is
 * dealt one hand of cards. A card goes only to a square whose country suits it, and
 * most squares get none. Where in its square a place stands is the first level dry
 * ground there; a square with none stays empty. All of it follows from the seed and
 * the square, so any chunk, worker or far view finds the same.
 *
 * Only the Stone Kingdom and the hermit are one to a world (landmarks.js).
 * A world from before land 4 has its places on a list, and `landmarksNear` reads that.
 */
export const SQUARE = 256;
const WIDE = 4;

/** One hand: eleven or twelve of its sixteen squares are dealt something, and nine or ten have the ground for it. Two kinds: one or the other, by the dice. */
const HAND = [['city'], ['ruined_city'], ['outpost', 'dragon_nest'], ['caravan', 'mossfolk'], ['tribe'], ['ruined_temple'], ['mine'], ['monument'], ['camp'], ['camp', null], ['ruin'], ['ruin', 'ruin']];
/** The countries each kind is found in. */
const SUITS = {
  camp: [HOME, ALENTEJO, SINTRA, MINHO, ALGARVE, WOODS, DESERT, MARSH],
  ruin: [HOME, ALENTEJO, SINTRA, MINHO, ALGARVE, WOODS, MARSH],
  ruined_temple: [ALENTEJO, SINTRA, ALGARVE, DESERT],
  mine: [SINTRA, MINHO, WOODS, DESERT],
  monument: [HOME, ALENTEJO, MINHO, ALGARVE, DESERT],
  tribe: [SINTRA, MINHO, WOODS, MARSH],
  city: [ALENTEJO, MINHO, ALGARVE, WOODS],
  ruined_city: [ALENTEJO, ALGARVE, WOODS, DESERT],
  outpost: [ALENTEJO, SINTRA, MINHO, DESERT],
  dragon_nest: [SINTRA, MINHO, DESERT],
  caravan: [ALENTEJO, ALGARVE, DESERT],
  mossfolk: [SINTRA, MINHO, WOODS, MARSH],
};
/** The nearest each may stand to the start: what has to be fought is farther out. */
const LEAST = { ruin: 300, mine: 320, monument: 340, tribe: 380, ruined_temple: 420, camp: 440, city: 480, ruined_city: 480, outpost: 600, dragon_nest: 650, caravan: 700, mossfolk: 700 };
/** How far from the edge of its square a place's middle stays, so no two are built into each other. */
const EDGE = 34, EDGE_CITY = 44;

const NONE = [];
function roll(x, z, salt) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** What is kept of a generator's squares. Forgotten when the start moves (StarterWorld.js). */
function kept(gen) {
  const { centreX, centreZ } = gen.biomes;
  let g = gen.wildPlaces;
  if (!g || g.centreX !== centreX || g.centreZ !== centreZ) g = gen.wildPlaces = { centreX, centreZ, hands: new Map(), sites: new Map(), designs: wildDesigns() };
  return g;
}

/** The hand dealt to one WIDE by WIDE of squares: [{ kind, i, j, x, z, roll } or null] by square, x and z where the place would like to stand. */
function hand(gen, a, b) {
  const g = kept(gen), key = a * 65536 + b;
  let out = g.hands.get(key);
  if (out) return out;
  g.hands.set(key, out = new Array(WIDE * WIDE).fill(null));
  const seed = gen.seed ^ 0xa7c1, squares = [];
  for (let n = 0; n < WIDE * WIDE; n++) {
    const i = a * WIDE + (n % WIDE), j = b * WIDE + Math.floor(n / WIDE), mx = (i + 0.5) * SQUARE, mz = (j + 0.5) * SQUARE;
    // The other times have places of their own.
    if (!gen.shapes(mx - SQUARE) || !gen.shapes(mx + SQUARE)) continue;
    squares.push({ n, i, j, far: Math.hypot(mx - g.centreX, mz - g.centreZ), country: gen.shaped.countries.at(Math.round(mx), Math.round(mz)), by: roll(i, j, seed) });
  }
  squares.sort((p, q) => p.by - q.by);
  HAND.forEach((card, c) => {
    const kind = card[Math.floor(roll(a, b, seed + 7 + c) * card.length)];
    if (!kind) return;
    // The first free square, in the order the dice put them, whose country and distance suit it.
    const s = squares.find((q) => !out[q.n] && SUITS[kind].includes(q.country) && q.far >= LEAST[kind] + 60);
    if (!s) return;
    const edge = kind === 'city' || kind === 'ruined_city' ? EDGE_CITY : EDGE, span = SQUARE - edge * 2;
    out[s.n] = {
      kind, i: s.i, j: s.j, edge, roll: roll(s.i, s.j, seed + 40),
      x: Math.round(s.i * SQUARE + edge + roll(s.i, s.j, seed + 41) * span), z: Math.round(s.j * SQUARE + edge + roll(s.i, s.j, seed + 42) * span),
    };
  });
  return out;
}

/** The card square i, j holds, or null. Costs next to nothing: no ground is looked at. */
export function cardAt(gen, i, j) {
  const a = Math.floor(i / WIDE), b = Math.floor(j / WIDE);
  return hand(gen, a, b)[(j - b * WIDE) * WIDE + i - a * WIDE];
}

/** How far from the middle of its square a card's place can come to stand. */
export const strays = (card) => SQUARE / 2 - card.edge;

/** Whether the place of square i, j can come within `reach` of x, z at all, footprint and all: asked before its ground is looked at. */
function mayReach(gen, i, j, x, z, reach) {
  const card = cardAt(gen, i, j);
  if (!card) return false;
  const far = reach + kept(gen).designs[card.kind].half + strays(card);
  return Math.abs((i + 0.5) * SQUARE - x) <= far && Math.abs((j + 0.5) * SQUARE - z) <= far;
}

/** The place square i, j holds, on its ground, or null. The same object every time. */
export function placeIn(gen, i, j) {
  const g = kept(gen), key = i * 65536 + j;
  let p = g.sites.get(key);
  if (p !== undefined) return p;
  const card = cardAt(gen, i, j);
  p = card && settle(gen, g, card);
  g.sites.set(key, p);
  return p;
}

function settle(gen, g, card) {
  const { kind, edge } = card, design = g.designs[kind], { half } = design, form = gen.shaped, reach = SQUARE / 2 - edge;
  const mx = (card.i + 0.5) * SQUARE, mz = (card.j + 0.5) * SQUARE;
  const taken = landmarksFor(gen).filter((l) => !l.emerging);
  if (gen.battle) taken.push(...rivalSites(gen));
  const sky = skyAt(gen);
  const free = (x, z) => {
    if (Math.abs(x - mx) > reach || Math.abs(z - mz) > reach || Math.hypot(x - g.centreX, z - g.centreZ) < LEAST[kind]) return false;
    if (Math.hypot(x - sky.x, z - sky.z) < TOWER_OUT + half + 32) return false;
    if (taken.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) < t.half + half + 8)) return false;
    const h = half + 5;
    return !mushroomWoodAt(form, x, z) && !mushroomWoodAt(form, x - h, z - h) && !mushroomWoodAt(form, x + h, z - h) && !mushroomWoodAt(form, x - h, z + h) && !mushroomWoodAt(form, x + h, z + h);
  };
  // Outward from where it would like to stand, in a sunflower's order. A tribe looks for tall trees first.
  for (const woods of design.groves ? [design.groves, null] : [null]) {
    for (let k = 0; k < (half > 20 ? 300 : 170); k++) {
      const a = k * 2.399963, r = 9.5 * Math.sqrt(k), x = Math.round(card.x + Math.cos(a) * r), z = Math.round(card.z + Math.sin(a) * r);
      if (!free(x, z) || (woods && !woods.includes(BIOMES[gen.biomeIndexAt(x, z)]?.id))) continue;
      const y = levelAt(gen, x, z, half);
      if (y != null && !springsNear(form, x, z, half + 7).length) return new Place(card, x, z, y, design);
    }
  }
  return null;
}

/** A place on its ground, in the shape landmarks.js describes. What it is built of is worked out when something first asks. */
class Place {
  constructor(card, x, z, y, design) {
    this.kind = card.kind; this.x = x; this.z = z; this.y = y; this.half = design.half;
    Object.defineProperty(this, 'built', { value: { from: () => design.build(card.roll, x, z), is: null } });
  }
  get design() { return this.built.is ??= this.built.from(); }
  get blocks() { return this.design.blocks; }
  get clear() { return this.design.clear; }
  get people() { return this.design.people; }
  get perches() { return this.design.perches; }
  get name() { return this.design.name; }
}

/**
 * Every place whose footprint comes within `reach` blocks of x, z on either axis:
 * those that come of themselves, the hermit, the Stone Kingdom, those that turn up
 * while you play, and the great springs (marked `wonder`). Of a world with a list,
 * the ones on it.
 */
export function landmarksNear(gen, x, z, reach) {
  return [...landmarksFor(gen).filter((l) => Math.abs(l.x - x) <= reach + l.half && Math.abs(l.z - z) <= reach + l.half), ...wildNear(gen, x, z, reach)];
}

/** Of those, the ones that come of themselves. */
export function wildNear(gen, x, z, reach) {
  if (!gen.shaped?.natural) return NONE;
  const near = (l) => Math.abs(l.x - x) <= reach + l.half && Math.abs(l.z - z) <= reach + l.half, out = [];
  if (gen.shapes(x)) for (const w of springsNear(gen.shaped, x, z, reach)) if (!w.minor) out.push(w);
  // The widest is a city: no place's footprint leaves its square.
  for (let i = Math.floor((x - reach) / SQUARE); i <= Math.floor((x + reach) / SQUARE); i++) for (let j = Math.floor((z - reach) / SQUARE); j <= Math.floor((z + reach) / SQUARE); j++) {
    const p = mayReach(gen, i, j, x, z, reach) ? placeIn(gen, i, j) : null;
    if (p && near(p)) out.push(p);
  }
  return out;
}

/** The cards within `reach` of x, z, nearest first: what stands about there, without looking at the ground. */
export function cardsNear(gen, x, z, reach) {
  if (!gen.shaped?.natural) return NONE;
  const out = [];
  for (let i = Math.floor((x - reach) / SQUARE); i <= Math.floor((x + reach) / SQUARE); i++) for (let j = Math.floor((z - reach) / SQUARE); j <= Math.floor((z + reach) / SQUARE); j++) {
    const c = cardAt(gen, i, j), far = c ? Math.hypot(c.x - x, c.z - z) : 0;
    if (c && far <= reach) out.push({ card: c, far });
  }
  return out.sort((p, q) => p.far - q.far).map((p) => p.card);
}

/** The nearest place of one of `kinds` within `reach` of x, z, or null. */
export function nearestPlace(gen, x, z, kinds, reach) {
  const far = (l) => Math.hypot(l.x - x, l.z - z);
  let best = null;
  for (const l of landmarksFor(gen)) if (kinds.includes(l.kind) && far(l) < reach && (!best || far(l) < far(best))) best = l;
  for (const c of cardsNear(gen, x, z, reach + SQUARE)) {
    if (!kinds.includes(c.kind) || (best && far(c) > far(best) + SQUARE)) continue;
    const p = placeIn(gen, c.i, c.j);
    if (p && far(p) < reach && (!best || far(p) < far(best))) best = p;
  }
  return best;
}

/** Every place of one of `kinds` within `reach` of x, z. */
export function placesOf(gen, x, z, kinds, reach) {
  const out = landmarksFor(gen).filter((l) => kinds.includes(l.kind) && Math.hypot(l.x - x, l.z - z) <= reach);
  for (const c of cardsNear(gen, x, z, reach)) if (kinds.includes(c.kind)) { const p = placeIn(gen, c.i, c.j); if (p) out.push(p); }
  return out;
}

/** What people round x, z would speak of besides the places on the world's list: the nearest few that come of themselves, the nearest spring and the nearest Mushroom Wood. */
export function talkedOf(gen, x, z) {
  if (!gen.shaped?.natural) return NONE;
  const key = `${x >> 6},${z >> 6}`, g = kept(gen);
  if (g.talkKey !== key) {
    g.talkKey = key;
    const far = (l) => Math.hypot(l.x - x, l.z - z), spring = springsNear(gen.shaped, x, z, 500).filter((w) => !w.minor).sort((a, b) => far(a) - far(b))[0];
    g.talk = [spring, woodBy(gen.shaped, x, z, 500), ...cardsNear(gen, x, z, 900).slice(0, 8).map((c) => placeIn(gen, c.i, c.j))].filter(Boolean);
  }
  return g.talk;
}
