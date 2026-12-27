// A question card ("A pedlar with a bad foot") is no panel, so the world ran on behind it:
// bandits hit you while you read, hunger drained, and a mouse stayed locked to the world
// with no way to click an answer (found playing the whole game, 27 December).
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
const { Game } = await import('../src/Game.js');
const { UIManager } = await import('../src/ui/UIManager.js');

const phase = Object.getOwnPropertyDescriptor(Game.prototype, 'phase').get;
const ui = (o) => ({ isHomeOpen: () => false, isAnyPanelOpen: () => false, isAsking: () => false, ...o });
assert.equal(phase.call({ ui: ui({}) }), 'playing');
assert.equal(phase.call({ ui: ui({ isAsking: () => true }) }), 'paused');
assert.equal(phase.call({ ui: ui({ isAnyPanelOpen: () => true }) }), 'paused');
assert.equal(phase.call({ ui: ui({ isHomeOpen: () => true, isAsking: () => true }) }), 'home');
console.log('PASS the world waits behind a question');

const cards = [];
const it = { root: { getElementsByClassName: (c) => { assert.equal(c, 'confirm-backdrop'); return cards; } } };
assert.equal(UIManager.prototype.isAsking.call(it), false);
cards.push({});
assert.equal(UIManager.prototype.isAsking.call(it), true);
for (const f of ['Confirm', 'NamePrompt']) assert.match(fs.readFileSync(new URL(`../src/ui/${f}.js`, import.meta.url), 'utf8'), /el\.className = 'confirm-backdrop'/);
console.log('PASS both cards are seen: the question and the player name');
