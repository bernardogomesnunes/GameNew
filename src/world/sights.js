import { landmarksNear } from './wildPlaces.js';
import { skyGroupsNear } from './skyPlains.js';

/**
 * What a spyglass can see (LAUNCH-40): the places out in the world with
 * nothing but air between them and your eye. How high you stand decides it.
 * From the ground most of them are behind a rise; from ten blocks up, few are.
 */

/** Blocks between one look at the ground and the next, along the line to a place. */
const STEP = 8;
const tops = new WeakMap();

/** How high a place's highest block is over its floor. */
export function heightOf(place) {
  if (tops.has(place)) return tops.get(place);
  let top = place.skyline ? 24 : 3;
  for (const b of place.blocks ?? []) if (b[1] > top) top = b[1];
  tops.set(place, top);
  return top;
}

/** Whether the ground leaves a clear line from `eye` to the top of `place`. */
export function clearTo(gen, eye, place) {
  const top = place.y + heightOf(place), dx = place.x - eye.x, dz = place.z - eye.z, far = Math.hypot(dx, dz);
  for (let at = STEP; at < far - place.half; at += STEP) {
    const k = at / far;
    if (gen.heightAt(Math.floor(eye.x + dx * k), Math.floor(eye.z + dz * k)) + 1 > eye.y + (top - eye.y) * k) return false;
  }
  return true;
}

/**
 * Every place in sight from `eye` within `reach` blocks, nearest first:
 * { kind, x, y, z, top, far, place }. `y` is its floor and `top` its highest block.
 */
export function sightsFrom(gen, eye, reach) {
  const out = [];
  for (const place of landmarksNear(gen, eye.x, eye.z, reach)) {
    const far = Math.hypot(place.x - eye.x, place.z - eye.z);
    if (far > reach || far < place.half + 8 || !clearTo(gen, eye, place)) continue;
    out.push({ kind: place.kind, x: place.x, y: place.y, z: place.z, top: place.y + heightOf(place), far, place });
  }
  for (const g of skyGroupsNear(gen, eye.x, eye.z, reach)) {
    const far = Math.hypot(g.x - eye.x, g.z - eye.z), rock = g.rocks?.[0];
    if (far > reach || far < 40) continue;
    const y = rock?.top ?? 160;
    out.push({ kind: 'sky_plains', x: g.x, y: y - 14, z: g.z, top: y + 4, far, place: g });
  }
  return out.sort((a, b) => a.far - b.far);
}
