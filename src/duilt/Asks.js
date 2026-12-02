import { ASKS, gatherAge } from '../config/asks.js';
import { RECIPES } from '../config/recipes.js';
import { MOOD, MOOD_DAY } from '../config/mood.js';
import { ITEMS_BY_ID } from '../config/items.js';
import { bandOf } from './Mood.js';

/**
 * VIL-2: villager asks, as pure rules. A person carries `ask` ({ item, kind,
 * left } with `left` in seconds, or null) and `nextAsk` (seconds until the
 * next ask starts).
 */

const between = (rand, [lo, hi]) => (lo + rand() * (hi - lo)) * MOOD_DAY;
const KIND_OF = new Map(Object.entries(ASKS.pool).flatMap(([kind, ids]) => ids.filter((id) => ITEMS_BY_ID.has(id)).map((id) => [id, kind])));

/** What kind of thing `itemId` is as a gift, or null when nobody asks for it. */
export const kindOf = (itemId) => KIND_OF.get(itemId) ?? null;
/** Mood a gift of `itemId` is worth. */
export const giftValue = (itemId) => ASKS.gift[kindOf(itemId)] ?? 0;

const RECIPE_AGE = new Map();
for (const r of RECIPES) {
  const id = r.output?.id;
  if (id && (!RECIPE_AGE.has(id) || r.age < RECIPE_AGE.get(id))) RECIPE_AGE.set(id, r.age);
}
/** VIL-7: the Age `itemId` can first be had: lowest recipe age, else gatherAge, else Infinity. */
export const unlockAge = (itemId) => RECIPE_AGE.get(itemId) ?? gatherAge[itemId] ?? Infinity;
/** A predicate for pickAsk and step: items that can be had at `age`; every item when `sandbox`. */
export const allowedAt = (age, sandbox = false) => (sandbox ? () => true : (id) => unlockAge(id) <= age);
const ALL = () => true;

/** Ask fields for a new arrival: nothing yet, the first ask a gap away. */
export function newAsks(rand = Math.random) {
  return { ask: null, nextAsk: between(rand, ASKS.gapDays) };
}

/** Ask fields for a person loaded from a save that may predate asks. */
export function loadAsks(p, rand = Math.random, allowed = ALL) {
  const a = p.ask;
  const ask = a && KIND_OF.has(a.item) && allowed(a.item) && Number.isFinite(a.left) && a.left > 0
    ? { item: a.item, kind: KIND_OF.get(a.item), left: Math.min(a.left, ASKS.expireDays[1] * MOOD_DAY) }
    : null;
  const next = Number.isFinite(p.nextAsk) && p.nextAsk >= 0 ? Math.min(p.nextAsk, ASKS.gapDays[1] * MOOD_DAY) : between(rand, ASKS.gapDays);
  return { ask, nextAsk: next };
}

/**
 * A new ask for `p`: a random kind that has an allowed item, a random allowed
 * item of it, not the same as the last. Null when nothing is allowed.
 */
export function pickAsk(p, rand = Math.random, allowed = ALL) {
  const itemsOf = (k) => ASKS.pool[k].filter((id) => KIND_OF.has(id) && allowed(id));
  const kinds = Object.keys(ASKS.pool).filter((k) => itemsOf(k).length);
  if (!kinds.length) return null;
  const kind = kinds[Math.floor(rand() * kinds.length) % kinds.length];
  const all = itemsOf(kind);
  const fresh = all.filter((id) => id !== p.lastAsk);
  const ids = fresh.length ? fresh : all;
  const item = ids[Math.floor(rand() * ids.length) % ids.length];
  return { item, kind, left: between(rand, ASKS.expireDays) };
}

/**
 * Advances one person's asks by dt seconds. Returns 'asked' when a new ask
 * began, 'lapsed' when one ran out, 'dropped' when the open one is no longer
 * allowed (a gap starts), or null.
 */
export function step(p, dt, rand = Math.random, allowed = ALL) {
  if (!(dt > 0)) return null;
  if (p.ask && !allowed(p.ask.item)) {
    p.ask = null;
    p.nextAsk = between(rand, ASKS.gapDays);
    return 'dropped';
  }
  if (p.ask) {
    p.ask.left -= dt;
    if (p.ask.left > 0) return null;
    p.lastAsk = p.ask.item;
    p.ask = null;
    p.nextAsk = between(rand, ASKS.gapDays);
    return 'lapsed';
  }
  p.nextAsk = (p.nextAsk ?? between(rand, ASKS.gapDays)) - dt;
  if (p.nextAsk > 0) return null;
  const ask = pickAsk(p, rand, allowed);
  if (!ask) {
    p.nextAsk = between(rand, ASKS.gapDays);
    return null;
  }
  p.ask = ask;
  return 'asked';
}

/**
 * Hands `p` what they asked for: mood goes up by the gift's worth, the ask
 * ends and the next is a gap away. Returns the mood gained, or 0 when `item`
 * is not what they want.
 */
export function receive(p, item, rand = Math.random) {
  if (!p.ask || p.ask.item !== item) return 0;
  const before = p.mood;
  p.mood = Math.min(MOOD.max, p.mood + giftValue(item));
  p.band = bandOf(p.mood, p.band);
  p.lastAsk = item;
  p.ask = null;
  p.nextAsk = between(rand, ASKS.gapDays);
  return p.mood - before;
}
