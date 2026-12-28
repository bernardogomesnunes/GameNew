import { CROPS } from '../config/crops.js';
import { FRUITS, ITEM_FOR_BLOCK } from '../config/items.js';

/** What a farm animal will follow you for: carrots, fruit, every crop and its seeds. See Mobs.think. */
export const LURES = new Set(['vegetables', ...FRUITS, ...CROPS.flatMap((c) => [c.produce, `seeds_${c.kind}`])]);

/**
 * Whether what you hold leads an animal. Seeds are held as the block they
 * plant (`blockId`), with no item selected, so they are looked up by it.
 */
export const isLuring = (itemId, blockId) => LURES.has(itemId ?? ITEM_FOR_BLOCK.get(blockId));
