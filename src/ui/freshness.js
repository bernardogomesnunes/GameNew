import { isFood, isJar } from '../config/items.js';
import { granaryKeeps, lifeDays, SPOIL_STEP_DAYS, AMBER_LEFT, RED_LEFT } from '../config/food.js';
import { GAME_DAY_SECONDS } from '../render/DayCycle.js';

/** Share of life left, 0 to 1. A slot with no `used` is fresh. */
export function lifeLeft(slot) {
  return Math.min(1, Math.max(0, 1 - (slot?.used ?? 0)));
}

/** 'ok', 'low' or 'out' for a food slot, the tones the tool wear bar already uses. */
export function freshTone(slot) {
  const left = lifeLeft(slot);
  return left > AMBER_LEFT ? 'ok' : left > RED_LEFT ? 'low' : 'out';
}

/** Game days a food slot has left in a place: 'loose' (default), 'jar' or 'cellar'. */
export function daysLeft(slot, place = 'loose') {
  return lifeLeft(slot) * lifeDays(slot.id, place);
}

/** "about 30 min" of play for a span of game days. */
function playHint(days) {
  const minutes = Math.max(1, Math.round(days * GAME_DAY_SECONDS / 60));
  return `about ${minutes} min`;
}

/**
 * The tooltip line for a food slot, or null for anything that is not food.
 * Whole days at 1 or more, game hours under a day, with the play time in brackets.
 */
export function freshnessText(slot, place = 'loose') {
  if (!slot || !isFood(slot.id)) return null;
  const left = daysLeft(slot, place);
  const hint = ` (${playHint(left)})`;
  if (place === 'granary' && granaryKeeps(slot.id)) return `Keeps ${Math.max(1, Math.floor(left))} more days in this granary${hint}`;
  if (place === 'cellar') return `Keeps ${Math.max(1, Math.floor(left))} more days in this cellar${hint}`;
  let when;
  if (left >= 1) {
    const d = Math.floor(left);
    when = `${d} day${d === 1 ? '' : 's'}`;
  } else {
    const h = Math.max(1, Math.ceil(left / SPOIL_STEP_DAYS));
    when = `${h} hour${h === 1 ? '' : 's'}`;
  }
  return place === 'jar' || isJar(slot.id) ? `In a jar: goes bad in ${when}${hint}` : `Goes bad in ${when}${hint}`;
}

/** The bar under a food slot's count, or '' for anything else. */
export function freshnessBar(slot) {
  if (!slot || !isFood(slot.id)) return '';
  return `<span class="wear food ${freshTone(slot)}"><i style="width:${Math.round(lifeLeft(slot) * 100)}%"></i></span>`;
}
