// WIZ-8: an old save past quest 1 with no wand gets one on the next talk; one that owns a wand does not.
import { Magic } from '../src/duilt/Magic.js';
import { Inventory } from '../src/items/Inventory.js';
let failed = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) failed++; };
const old = { points: 0, home: null, visits: 3, chain: { step: 2, count: {} }, given: [], taught: [] };
const make = () => { const m = new Magic(); m.loadJSON(JSON.parse(JSON.stringify(old))); return m; };
{
  const m = make();
  ok(m.wandGiven === true && m.wandGuessed === true, 'old save past quest 1 is guessed to have the wand');
  m.recheckWand(() => false);
  const bag = new Inventory({ slots: 10 });
  const where = m.active ? m.giveWand(bag) : (m.active = true, m.giveWand(bag));
  ok(where === 'bag' && bag.countOf('wizard_wand') === 1, 'no wand anywhere: the next talk gives one');
  m.recheckWand(() => false);
  ok(m.giveWand(bag) === null, 'given once only');
}
{
  const m = make();
  m.recheckWand(() => true);
  ok(m.wandGiven === true && m.wandGuessed === false, 'owns a wand: nothing changes');
}
{
  const m = new Magic(); m.loadJSON({ ...old, wandGiven: true });
  ok(m.wandGuessed === false, 'a save with the flag is never rechecked');
}
if (failed) process.exit(1);
