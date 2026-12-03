// The Storehouse blueprint uses no mushroom caps or stems (owner, 2 December).
import { STARTER_DESIGNS } from '../src/config/starterDesigns.js';
import { CAP_RED, CAP_LILAC, MUSHROOM_STEM } from '../src/config/blocks.js';
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok' : 'FAIL'} - ${msg}`); if (!ok) failed++; };
const d = STARTER_DESIGNS.find((x) => x.structure === 'storehouse');
check(!!d, 'a storehouse design exists');
const bad = (d?.blocks ?? []).filter((b) => [CAP_RED, CAP_LILAC, MUSHROOM_STEM].includes(b.type));
check(bad.length === 0, `storehouse design has no caps or stems (${bad.length})`);
check((d?.blocks ?? []).length > 20, 'storehouse design still has its shell');
if (failed) process.exit(1);
