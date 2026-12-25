// LAUNCH-43: text size, colour-blind colours, pinch in menus.
import fs from 'node:fs';
import { scaleText } from '../scripts/textScale.js';
import { TEXT_SIZES, COLOUR_SETS, textScale, applyReading, signals } from '../src/config/reading.js';
import { DEFAULT_CONTROLS } from '../src/config/controls.js';
import { zoomBetween, ZOOM_MOST } from '../src/ui/menuZoom.js';

let f = 0;
const ok = (name, good) => { if (!good) f++; console.log(`${good ? 'PASS' : 'FAIL'} ${name}`); };

ok('a small size is multiplied', scaleText('font-size', '12.5px') === 'calc(12.5px * var(--ts, 1))');
ok('!important survives', scaleText('font-size', '16px !important') === 'calc(16px * var(--ts, 1)) !important');
ok('a title keeps its size', scaleText('font-size', '28px') === '28px');
ok('the short form too, and only its size', scaleText('font', "600 12px/1.4 'Pixelify Sans'") === "600 calc(12px * var(--ts, 1))/1.4 'Pixelify Sans'");
ok('other properties are left alone', scaleText('width', '12px') === '12px' && scaleText('font', 'inherit') === 'inherit');
ok('it is wired into the build', /textScalePlugin\(\)/.test(fs.readFileSync('vite.config.js', 'utf8')));

ok('three sizes, up to 1.3', TEXT_SIZES.map((t) => textScale(t.id)).join() === '1,1.15,1.3' && textScale('nonsense') === 1);
ok('both choices start normal', DEFAULT_CONTROLS.text === 'normal' && DEFAULT_CONTROLS.colours === 'normal' && COLOUR_SETS.length === 2);

const set = {}, classes = new Set();
const doc = { documentElement: { style: { setProperty: (k, v) => { set[k] = v; } } },
  body: { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } } };
const before = signals().ghostNo;
applyReading({ text: 'largest', colours: 'safe' }, doc);
ok('the page is told', set['--ts'] === '1.3' && classes.has('colours-safe'));
ok('and so is what is painted in the world', signals().ghostNo !== before);

// How far apart yes and no are to an eye without red, green or blue cones
// (Viénot, Brettel and Mollon 1999 for the first two; Brettel 1997, one plane, for the third).
const lin = (n) => [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2);
const EYES = {
  'no red': [[0.11238, 0.88762, 0], [0.11238, 0.88762, 0], [0.00401, -0.00401, 1]],
  'no green': [[0.29275, 0.70725, 0], [0.29275, 0.70725, 0], [-0.02234, 0.02234, 1]],
  'no blue': [[1.01277, 0.13548, -0.14826], [-0.01243, 0.86812, 0.14431], [0.07589, 0.805, 0.11911]],
};
const seen = (m, n) => { const c = lin(n); return m.map((r) => Math.max(0, r.reduce((s, k, i) => s + k * c[i], 0)) ** (1 / 2.2)); };
const apart = (m, a, b) => Math.hypot(...seen(m, a).map((v, i) => v - seen(m, b)[i]));
for (const [who, m] of Object.entries(EYES)) {
  const s = signals();
  const worst = Math.min(apart(m, s.ghostYes, s.ghostNo), apart(m, s.aimMark, s.aimNo), apart(m, 0x3b86d1, 0xb85000), apart(m, 0x164f8c, 0xa34700));
  ok(`blue and orange stay apart with ${who} (${worst.toFixed(2)})`, worst > 0.35);
}
applyReading(DEFAULT_CONTROLS, doc);
ok('and back again', set['--ts'] === '1' && !classes.has('colours-safe') && signals().ghostNo === before);

ok('a pinch goes from 1 to 2', zoomBetween(1, 100, 150) === 1.5 && zoomBetween(1, 100, 900) === ZOOM_MOST && zoomBetween(1.5, 100, 20) === 1);
ok('a shaky pinch does nothing', zoomBetween(1, 100, 103) === 1);
const css = fs.readFileSync('src/ui/styles.css', 'utf8');
ok('a no wears a sign as well as a colour', /colours-safe :is\(\.building-state\.bad, \.cost-chip\.short[^)]*\)::before/.test(css));
process.exit(f ? 1 : 0);
