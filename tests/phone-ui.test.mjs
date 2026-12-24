import { readFileSync } from 'node:fs';
import { touchWords } from '../src/ui/touchWords.js';
import { DEFAULT_CONTROLS, touchLayoutClasses } from '../src/config/controls.js';

/**
 * UI-PHONE: the parts of the phone pass that need no browser. What it looks
 * like, and that every control answers a tap, is tests/phone-ui-browser.mjs.
 */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const css = read('ui/styles.css');

// --- words -------------------------------------------------------------------
for (const [from, to] of [
  ['yours — Place to ride', 'yours — tap to ride'],
  ['Place to fly · hit to pick up', 'Tap to fly · hold to pick up'],
  ['Place on it to climb in. Hit it to pick it up again.', 'Tap it to climb in. Hold it to pick it up again.'],
  ['Point at water and press Break', 'Point at water and tap'],
  ['Get down (Sneak), hold coal and Place on the engine.', 'Get down (Sneak), hold coal and tap the engine.'],
  ['Point at a train on the rails and Place: the car couples on behind.', 'Point at a train on the rails and tap it: the car couples on behind.'],
]) ok(`"${from}" reads "${to}"`, touchWords(from) === to);
for (const same of ['Place it inside one.', 'Pantry Shelf · Place a jar on it, or open it', 'hit to hunt', '']) ok(`"${same}" is left alone`, touchWords(same) === same);
ok('and nothing at all is still nothing', touchWords(undefined) === undefined);

// --- your own size and see-through -------------------------------------------
ok('buttons start at the normal size and see-through', DEFAULT_CONTROLS.touchSize === 'normal' && DEFAULT_CONTROLS.touchSee === 'normal');
ok('large and solid each set their own class',
  touchLayoutClasses({ touchSize: 'large', touchSee: 'solid' })['touch-size-large'] && touchLayoutClasses({ touchSee: 'solid' })['touch-see-solid']);
ok('controls saved before there was a choice keep the normal look', !Object.values(touchLayoutClasses({ walkSide: 'left' })).some(Boolean));

// --- words you can read ------------------------------------------------------
const hex = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`))[1];
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const [what, a, b] of [
  ['what is missing, on a card', hex('px-warn'), hex('px-paper-2')],
  ['quiet text, on a card', hex('px-text-dim'), hex('px-paper-2')],
  ['a grey button', '#ffffff', hex('px-slate')],
  ['a green button', '#ffffff', hex('px-leaf')],
  ['a red button', '#ffffff', hex('px-red')],
]) ok(`${what}: contrast ${contrast(a, b).toFixed(1)}, 4.5 or more`, contrast(a, b) >= 4.5);

process.exit(f ? 1 : 0);
