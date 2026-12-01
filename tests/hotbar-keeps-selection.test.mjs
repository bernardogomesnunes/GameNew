import { readFileSync } from 'node:fs';
import { nextSelection, toolFamily } from '../src/ui/hotbarSelection.js';

/**
 * Owner report: breaking a block with an empty hand filled that slot and the
 * hotbar jumped to the axe or pickaxe. The selection follows the slot now.
 * UIManager needs a DOM, so the decision is a pure function tested here and
 * the wiring is checked against the source.
 */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const bar = (o = {}) => { const a = Array(9).fill(null); for (const [i, id] of Object.entries(o)) a[i] = { id, count: 1, wear: 0 }; return a; };

{
  const r = nextSelection(3, null, bar({ 0: 'axe', 1: 'pickaxe', 3: 'cobblestone' }));
  ok('bare hands slot 3 gets cobble: stays slot 3 with the item', r.slot === 3 && !r.hands);
}
{
  const r = nextSelection(3, null, bar({ 0: 'axe', 1: 'pickaxe' }));
  ok('bare hands slot 3 stays empty: stays slot 3 as hands', r.slot === 3 && r.hands);
}
{
  const r = nextSelection(2, 'axe', bar({ 0: 'pickaxe', 7: 'dragon_axe' }));
  ok('stone axe breaks, dragon axe in slot 7: selects slot 7', r.slot === 7 && !r.hands);
}
{
  const r = nextSelection(5, 'axe', bar({ 0: 'dragon_axe', 8: 'dragon_axe' }));
  ok('two other axes: nearest by index wins', r.slot === 8);
}
{
  const r = nextSelection(2, 'axe', bar({ 0: 'pickaxe', 1: 'sword_iron' }));
  ok('stone axe breaks, only a pickaxe and a sword: stays slot 2 as hands', r.slot === 2 && r.hands);
}
{
  const r = nextSelection(4, 'planks', bar({ 0: 'axe', 1: 'pickaxe' }));
  ok('last block placed: stays slot 4 as hands', r.slot === 4 && r.hands);
}
{
  const r = nextSelection(4, 'planks', bar({ 0: 'axe', 4: 'stone' }));
  ok('swapped by hand to another item: stays slot 4', r.slot === 4 && !r.hands);
}
{
  const r = nextSelection(5, 'planks', bar({ 2: 'planks', 5: 'planks' }));
  ok('two planks slots, second selected: keeps the second', r.slot === 5 && !r.hands);
}
ok('nothing equipped returns null', nextSelection(0, null, bar()) === null);
ok('unknown previous slot picks the first item', nextSelection(null, null, bar({ 6: 'stone' })).slot === 6);
ok('families: stone axe and dragon axe match', toolFamily('axe') === 'axe' && toolFamily('dragon_axe') === 'axe');
ok('families: pickaxe differs from axe', toolFamily('pickaxe') === 'pickaxe');
ok('families: block has none', toolFamily('planks') === null);

const ui = readFileSync(new URL('../src/ui/UIManager.js', import.meta.url), 'utf8');
ok('buildHotbar uses nextSelection', /nextSelection\(prevSlot, prevId, playable\)/.test(ui));
ok('buildHotbar no longer jumps to the first playable slot', !/const first = playable\.find\(Boolean\)/.test(ui));
ok('click, number keys and scroll pass the slot index',
  (ui.match(/slotIndex\(/g) || []).length >= 6);
ok('selectBlock and selectItem take a slot', /selectBlock\(id, slot\)/.test(ui) && /selectItem\(id, slot\)/.test(ui));
ok('Game still gets both callbacks', /onSelectSlot\(id\)/.test(ui) && /onSelectItem\?\.\(id\)/.test(ui));

process.exit(f ? 1 : 0);
