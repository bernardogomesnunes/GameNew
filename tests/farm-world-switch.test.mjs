// A farm round in a second world must pay in that world. The close-up machines
// are made once per page, so they used to keep the first world's DuiltGame:
// the round ended against the old world's rest and the card said only "Resting."
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { startHandFarm } from '../src/game/GameStructures.js';
import { loadMiniGames } from '../src/game/miniGames.js';
import { refusalText } from '../src/ui/GameBar.js';
import { HandWork } from '../src/duilt/HandWork.js';

await loadMiniGames();
let failures = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + e.message); } };

// Just enough DOM for GameBar.
const el = () => ({ className: '', hidden: false, getBoundingClientRect: () => ({ height: 200 }), replaceChildren() {}, innerHTML: '', append() {}, addEventListener() {}, querySelector: () => null, classList: { add() {}, remove() {} } });
globalThis.document = { createElement: el };

const farm = { id: 7, type: 'farm', valid: true, seeds: ['potato'], region: { minX: 0, maxX: 4, minY: 0, maxY: 3, minZ: 0, maxZ: 4 } };
const worldDuilt = () => {
  const handWork = new HandWork({ produces: () => ({ potato: 1 }), cycleSeconds: () => 100, deliver: () => true });
  return { handWork, inventory: { slots: [] }, farmRound: (s, kind) => handWork.finishMade(s, { [kind]: 5 }) };
};
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1.6, 0.05, 500);
const gameWith = (duilt) => ({ duilt, scene, camera, uiRoot: el(), world: { getBlock: () => 0 }, sound: null, remeshDirty() {},
  selectedItemId: null, hotbarSelected: () => -1, selectHotbarSlot() {},
  ui: { toast() {} }, endMachine() {}, openMachine(m, at) { m.start('k', at); } });

check('a second world plays its round against its own rules', () => {
  const a = worldDuilt(), b = worldDuilt();
  const game = gameWith(a);
  assert.ok(startHandFarm.call(game, farm));
  assert.equal(game.buildingGame.game.farmRound(farm, 'potato').ok, true, 'world A: round paid, farm 7 rests');
  assert.ok(a.handWork.left(farm) > 0);
  // The player opens another world: a new DuiltGame, the same page, the same machine.
  game.duilt = b;
  assert.ok(startHandFarm.call(game, farm), 'world B: the farm is ready');
  assert.equal(game.buildingGame.game, b, 'the machine plays against world B');
  const r = game.buildingGame.game.farmRound(farm, 'potato');
  assert.equal(r.ok, true, `world B round: ${r.reason}`);
  assert.ok(b.handWork.left(farm) > 0, 'world B owns the rest');
});

check('a refused round says nothing was given and why', () => {
  assert.equal(refusalText('Resting.', 750), 'Nothing was given. Resting. 12:30 left.');
  assert.equal(refusalText('Resting.'), 'Nothing was given. Resting.');
  assert.equal(refusalText('No room for it in your bag or a storehouse.'), 'Nothing was given. No room for it in your bag or a storehouse.');
});

check('finishMade hands back the time left when the building rests', () => {
  const hw = new HandWork({ produces: () => ({ potato: 1 }), cycleSeconds: () => 100, deliver: () => true });
  hw.state.set(7, { left: 40, credit: {} });
  const r = hw.finishMade(farm, { potato: 5 });
  assert.deepEqual([r.ok, r.reason, r.left], [false, 'Resting.', 40]);
});

if (failures) { console.log(`${failures} failed`); process.exit(1); }
