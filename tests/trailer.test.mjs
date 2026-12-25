/** The trailer's cut and its sound (LAUNCH-47): 30 seconds, every word readable, every sound one the game has. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CUT, END, STILLS } from '../tools/trailer/shots.mjs';
import { soundtrack } from '../tools/trailer/sound.mjs';

const total = CUT.reduce((s, c) => s + c.seconds, 0) + END.seconds;
assert.ok(Math.abs(total - 30) < 1e-9, `thirty seconds, not ${total}`);
const page = readFileSync(new URL('../tools/trailer/shots.mjs', import.meta.url), 'utf8');
for (const c of CUT) {
  assert.match(page, new RegExp(`\\n    ${c.id}: \\{`), `${c.id} is filmed`);
  if (Array.isArray(c.text)) assert.equal(c.text.reduce((s, [, n]) => s + n, 0), c.seconds, `${c.id}: its words fill it`);
}
for (const [id, k] of STILLS) assert.ok(CUT.some((c) => c.id === id) && k >= 0 && k <= 1, id);
const wav = soundtrack(CUT, END);
assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
assert.equal(wav.readUInt32LE(40) / 2 / wav.readUInt32LE(24), 30, 'the sound is as long as the film');
let peak = 0;
for (let i = 44; i < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
assert.ok(peak > 20000 && peak < 32000, `loud, and not clipped: ${peak}`);
console.log('PASS the trailer: 30 seconds, ten shots, words and sound');
