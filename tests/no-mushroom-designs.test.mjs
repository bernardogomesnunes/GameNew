// No starter design uses mushrooms (owner, 3 December): each kind grows in only some forests.
import { STARTER_DESIGNS } from '../src/config/starterDesigns.js';
import { CAP_RED, CAP_LILAC, CAP_PALE, MUSHROOM_STEM, MUSHROOM_RED, MUSHROOM_LILAC, MUSHROOM_PALE } from '../src/config/blocks.js';
const banned = new Set([CAP_RED, CAP_LILAC, CAP_PALE, MUSHROOM_STEM, MUSHROOM_RED, MUSHROOM_LILAC, MUSHROOM_PALE]);
let failed = 0;
for (const d of STARTER_DESIGNS) {
  const n = d.blocks.filter((b) => banned.has(b.type)).length;
  console.log(`${n ? 'FAIL' : 'ok'} - ${d.id}: ${n} mushroom blocks`);
  if (n) failed++;
}
console.log(`${STARTER_DESIGNS.length} designs checked`);
if (failed) process.exit(1);
