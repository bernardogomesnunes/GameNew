import { ITEMS_BY_ID } from '../config/items.js';

const TOOL_FAMILIES = new Set(['axe', 'pickaxe', 'shovel', 'sword']);

/** Tool family of an item id ('axe', 'pickaxe', 'shovel', 'sword'), else null. */
export function toolFamily(id) {
  const spec = id ? ITEMS_BY_ID.get(id) : null;
  return spec && spec.kind === 'tool' && TOOL_FAMILIES.has(spec.glyph) ? spec.glyph : null;
}

/**
 * Where the selection goes when the hotbar is rebuilt. The selection follows
 * the slot position, not the item id.
 *
 * prevSlot: selected slot index, or null when unknown.
 * prevId: item id that was in that slot when selected, null for bare hands.
 * playable: the hotbar slots ({ id, ... } or empty).
 * Returns { slot, hands }, or null when every slot is empty.
 *
 * - Slot occupied now (same item, new item, or filled from bare hands): stay.
 * - Slot emptied while a tool was selected: nearest slot with a tool of the
 *   same family, else stay on the slot as bare hands.
 * - Slot emptied, anything else selected: stay on the slot as bare hands.
 */
export function nextSelection(prevSlot, prevId, playable) {
  if (!playable.some(Boolean)) return null;
  if (!Number.isInteger(prevSlot) || prevSlot < 0 || prevSlot >= playable.length) {
    return { slot: playable.findIndex(Boolean), hands: false };
  }
  if (playable[prevSlot]) return { slot: prevSlot, hands: false };
  const family = toolFamily(prevId);
  if (family) {
    let best = -1;
    playable.forEach((s, i) => {
      if (!s || toolFamily(s.id) !== family) return;
      if (best < 0 || Math.abs(i - prevSlot) < Math.abs(best - prevSlot)) best = i;
    });
    if (best >= 0) return { slot: best, hands: false };
  }
  return { slot: prevSlot, hands: true };
}
