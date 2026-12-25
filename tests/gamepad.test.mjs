// LAUNCH-44: a controller. The stick's shape, moving a highlight, and that nobody without one downloads it.
import { readFileSync } from 'node:fs';
import { stick, nextInDirection, PAD, PAD_HELP } from '../src/game/Gamepad.js';

let f = 0;
const ok = (name, good) => { if (!good) f++; console.log(`${good ? 'PASS' : 'FAIL'} ${name}`); };

ok('a resting stick is nothing', Object.values(stick(0.1, -0.1)).every((v) => v === 0));
ok('the rim is full pace', Math.abs(stick(0, -1).y + 1) < 1e-9 && Math.abs(Math.hypot(...Object.values(stick(1, 1))) - 1) < 1e-9);
ok('just past the middle is slow, so there is no jump', stick(0.2, 0).x > 0 && stick(0.2, 0).x < 0.05);

// A cross at the top right, two buttons side by side, and a wide one below them.
const cross = { x: 300, y: 0, w: 40, h: 40 }, a = { x: 0, y: 60, w: 100, h: 40 }, b = { x: 120, y: 60, w: 100, h: 40 }, wide = { x: 0, y: 120, w: 340, h: 40 };
const others = (me) => [cross, a, b, wide].filter((x) => x !== me);
const go = (me, dx, dy) => others(me)[nextInDirection(me, others(me), dx, dy)];
ok('right of the first button is the second', go(a, 1, 0) === b);
ok('down from either is the wide one', go(a, 0, 1) === wide && go(b, 0, 1) === wide);
ok('up from the second is the cross', go(b, 0, -1) === cross);
ok('nothing lies left of the first', go(a, -1, 0) === undefined);

ok('the help names every button that does something', ['RT', 'LT', 'A', 'B', 'X', 'Y', 'View', 'Menu'].every((n) => PAD_HELP.some(([k]) => k === n)) && PAD.RIGHT === 15);
const game = readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8');
ok('its file is only asked for when a controller is there', /gamepadconnected', \(\) => this\.usePad\(\)/.test(game) && !/^import .*Gamepad\.js/m.test(game));
process.exit(f ? 1 : 0);
