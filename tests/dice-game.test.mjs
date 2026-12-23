// MINI-16c: dice on the building shell. Rules (roll, hold, reroll once, beat the barkeep, gold from dice at 4+),
// then the round on the shell with a real DuiltGame: Great Hall only, gold and rest, Leave cancels. No browser.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { diceGame, TUMBLE, SETTLE } from '../src/games/diceGame.js';
import { DICE, rollDice, reroll, total, diceGold } from '../src/games/diceRules.js';
import { gameFor } from '../src/duilt/HandWork.js';
import { tavernUnlocked, unlockedGames, lockedText } from '../src/config/tavern.js';
import { restText } from '../src/ui/GameBar.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- the rules ----------------------------------------------------------------------
const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };
ok('3 dice, each 1 to 6, from the random source (0 gives 1, 0.999 gives 6)', DICE === 3 && rollDice(() => 0).join() === '1,1,1' && rollDice(() => 0.999).join() === '6,6,6' && rollDice(seq(0, 0.2, 0.5)).join() === '1,2,4');
ok('total adds the dice', total([4, 5, 6]) === 15);
ok('reroll keeps held dice and rolls the rest', reroll([6, 2, 3], [true, false, true], () => 0.999).join() === '6,6,3' && reroll([6, 2, 3], [true, true, true], () => 0).join() === '6,2,3');
ok('beat the barkeep: gold is your dice at 4 or more', diceGold([6, 5, 1], [2, 2, 2]) === 2 && diceGold([4, 4, 4], [3, 3, 5]) === 3 && diceGold([6, 6, 6], [1, 1, 1]) === 3);
ok('win with no die at 4 or more pays nothing (3,3,3 beats 1,1,1 for 0 gold)', diceGold([3, 3, 3], [1, 1, 1]) === 0);
ok('lose or tie: nothing', diceGold([6, 6, 1], [6, 6, 2]) === 0 && diceGold([5, 5, 5], [5, 5, 5]) === 0 && diceGold([6, 6, 6], [6, 6, 6]) === 0);
ok('never more than 3 gold', [1, 2, 3, 4, 5, 6].every((a) => [1, 2, 3, 4, 5, 6].every((b) => diceGold([a, 6, 6], [b, 1, 1]) <= 3)));
ok('exactly one over wins: 4,4,1 (9) beats 3,3,2 (8) for 2 gold', diceGold([4, 4, 1], [3, 3, 2]) === 2);

// --- the tavern's games ---------------------------------------------------------------------
ok('dice open at a Great Hall (tier 2) only', !tavernUnlocked(0, 'dice') && !tavernUnlocked(1, 'dice') && tavernUnlocked(2, 'dice'));
ok('a Great Hall keeps darts and skittles: darts, skittles, dice in order', unlockedGames(2).map((g) => g.id).join() === 'darts,skittles,dice' && unlockedGames(1).map((g) => g.id).join() === 'darts,skittles');
ok('the lock line: "Raise the tavern to a Great Hall to play Dice."', lockedText('dice') === 'Raise the tavern to a Great Hall to play Dice.');
ok('the tavern game list includes dice', gameFor('tavern').games.join() === 'darts,skittles,dice');

// --- gold and rest ---------------------------------------------------------------------------
const scene = new THREE.Scene();
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
const mkGame = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  const mk = (extra = {}) => {
    const s = { id: g.structures.nextId++, type: 'tavern', region: { minX: 0, maxX: 5, minY: 40, maxY: 43, minZ: 0, maxZ: 5 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 2, ...extra };
    g.structures.structures.push(s);
    return s;
  };
  return { g, mk };
};
const gold = (g) => g.inventory.slots.reduce((n, x) => n + (x?.id === 'gold' ? x.count : 0), 0);
{
  const a = mkGame();
  ok('an Inn refuses dice giving nothing, with the lock line', (() => { const s = a.mk({ tier: 1 }); const r = a.g.tavernRound(s, 'dice', 3); return !r.ok && r.reason === 'Raise the tavern to a Great Hall to play Dice.' && gold(a.g) === 0 && a.g.handWork.left(s) === 0; })());
  const b = mkGame(), s = b.mk();
  const r = b.g.tavernRound(s, 'dice', 3, {});
  ok('a Great Hall pays 3 gold and rests 3 x 100 s = 5:00', r.ok && r.made.gold === 3 && gold(b.g) === 3 && r.left === 300 && restText(r.left) === '5:00');
  const c = mkGame(), s2 = c.mk();
  const none = c.g.tavernRound(s2, 'dice', 0, {});
  ok('a lost round pays nothing and rests the 5 s minimum', none.ok && Object.keys(none.made).length === 0 && none.left === 5);
}

// --- the round on the shell ----------------------------------------------------------------------
const mkShell = (g, rand, over = {}) => {
  const camera = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const sc = new THREE.Scene();
  const bar = { el: {}, height: 230, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() {}, flash() {} };
  const events = { left: 0, done: 0 };
  const shell = new BuildingGame({ scene: sc, camera, game: g, world, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar,
    onLeave: () => { events.left++; shell.end(); }, onDone: () => { events.done++; }, haptics: () => false, rand, ...over });
  return { shell, sc, bar, events, camera };
};
const geoms = (sc) => { let n = 0; sc.traverse((o) => { if (o.geometry) n++; }); return n; };
const run = (shell, seconds) => { for (let t = 0; t < seconds; t += 0.02) shell.update(0.02); };
const faceUp = (d) => { const up = new THREE.Vector3(0, 1, 0), best = { v: 0, dot: -2 }; for (const [v, n] of Object.entries({ 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] })) { const dot = new THREE.Vector3(...n).applyQuaternion(d.quaternion).dot(up); if (dot > best.dot) { best.dot = dot; best.v = Number(v); } } return best.v; };
// rand values for dice: 5/6 + a little gives 6, 3/6 + a little gives 4.
const V = { 1: 0.01, 2: 0.18, 3: 0.35, 4: 0.52, 5: 0.69, 6: 0.86 };
{
  // Your roll 6,5,1; hold the 6 and 5 and reroll the 1 into a 4: 6,5,4 = 15. The barkeep rolls 2,2,2 = 6. You win with 3 dice at 4+: 3 gold.
  const { g, mk } = mkGame();
  const s = mk();
  const t = mkShell(g, seq(V[6], V[5], V[1], V[4], V[2], V[2], V[2]));
  ok('open says ok at a Great Hall', t.shell.open(diceGame, s).ok === true);
  t.shell.start();
  const r = t.shell.round;
  ok('the stage: room 3, felt, candle flame, glows, shadows, 6 dice, particle mesh: 14 meshes', geoms(t.sc) === 3 + 1 + 1 + 1 + 1 + 6 + 1);
  ok('the bar opens with Roll, nothing made', t.bar.renders[0].verb === 'Roll' && Object.keys(t.bar.renders[0].made).length === 0 && t.shell.lights.length === 3);
  ok('the Roll button rolls the table; your dice come after it as targets', diceGame.targets(r)[0] === r.tray && diceGame.targets(r).slice(1).join() === r.dice.join());
  ok('before the first roll a tap on a die does nothing', t.shell.strike(r.dice[0], null) === null && r.held.every((h) => !h));
  const ev = t.shell.act();
  ok('Roll rolls all 3: 6, 5, 1', ev && r.phase === 'tumble' && r.mine.join() === '6,5,1' && r.rolls === 1);
  ok('a second Roll mid-tumble does nothing', t.shell.act() === null && r.rolls === 1);
  run(t.shell, TUMBLE + 0.1);
  ok('the dice stop showing their faces: 6, 5, 1 face up', r.phase === 'hold' && r.dice.map(faceUp).join() === '6,5,1');
  ok('the hint says what you have', /You have 12/.test(diceGame.hint(r)) && Math.abs(diceGame.progress(r) - 1 / 3) < 1e-9);
  // Hold the 6 and the 5.
  const h1 = t.shell.strike(r.dice[0], null), h2 = t.shell.strike(r.dice[1], null);
  ok('a tap holds a die: lit and lifted', h1.fx === 'pop' && h2.fx === 'pop' && r.held.join() === 'true,true,false' && r.dice[0].material.emissive.getHex() !== 0 && r.dice[0].position.y > r.home[0].y);
  ok('a second tap lets it go', (() => { t.shell.strike(r.dice[1], null); const open = r.held[1] === false; t.shell.strike(r.dice[1], null); return open && r.held[1] === true; })());
  ok('a barkeep die is not a target', diceGame.targets(r).every((d) => !r.barkeep.includes(d)));
  t.shell.act();
  ok('Roll again rerolls only the die not held: 6, 5, 4; the holds drop', r.mine.join() === '6,5,4' && r.rolls === 2 && r.rolling.join() === 'false,false,true' && r.held.every((h) => !h));
  ok('nothing is paid before the barkeep rolls', gold(g) === 0 && !t.shell.result);
  run(t.shell, TUMBLE + 0.05);
  ok('the barkeep rolls his 3 once: 2, 2, 2', r.phase === 'reveal' && r.theirs.join() === '2,2,2');
  run(t.shell, TUMBLE + 0.1);
  ok('his dice show 2, 2, 2 and your dice 6, 5, 4', r.barkeep.map(faceUp).join() === '2,2,2' && r.dice.map(faceUp).join() === '6,5,4');
  ok('no further roll is allowed', t.shell.act() === null && r.rolls === 2);
  ok('after a beat the round pays: you 15 beat him 6, 3 dice at 4+ is 3 gold; one done event', (() => { run(t.shell, SETTLE + 0.2); return gold(g) === 3 && t.events.done === 1 && t.shell.result?.ok && t.shell.result.made.gold === 3; })());
  ok('the rest is 5:00 at a Great Hall, shown on the card', g.handWork.left(s) === 300 && t.shell.result.left === 300);
  ok('a second update does not pay twice', (() => { run(t.shell, 0.5); return gold(g) === 3 && t.events.done === 1; })());
  t.shell.leave();
  ok('after the card Leave only closes and removes every mesh', t.events.left === 1 && geoms(t.sc) === 0);
}
{
  // Lose: you 1,1,1 (held all three) against 6,6,6.
  const { g, mk } = mkGame();
  const s = mk();
  const t = mkShell(g, seq(V[1], V[1], V[1], V[6], V[6], V[6]));
  t.shell.open(diceGame, s);
  t.shell.start();
  const r = t.shell.round;
  t.shell.act(); run(t.shell, TUMBLE + 0.1);
  for (let i = 0; i < 3; i++) t.shell.strike(r.dice[i], null);
  t.shell.act(); run(t.shell, TUMBLE + 0.1);
  ok('holding all 3 rerolls none', r.mine.join() === '1,1,1');
  run(t.shell, TUMBLE + SETTLE + 0.3);
  ok('losing pays nothing and rests the 5 s minimum; the card still shows', gold(g) === 0 && t.shell.result?.ok && t.shell.result.left === 5 && Object.keys(t.shell.result.made).length === 0 && /barkeep 18/.test(diceGame.hint(r)));
}
{
  // A tie pays nothing.
  const { g, mk } = mkGame();
  const t = mkShell(g, seq(V[4], V[4], V[4], V[4], V[4], V[4]), {});
  t.shell.open(diceGame, mk());
  t.shell.start();
  t.shell.act(); run(t.shell, TUMBLE + 0.1);
  t.shell.act(); run(t.shell, TUMBLE * 2 + SETTLE + 0.4);
  ok('a tie (12 each, even with 3 dice at 4+) pays nothing', gold(g) === 0 && t.shell.result?.ok);
}

// --- Leave cancels --------------------------------------------------------------------------------------
{
  const { g, mk } = mkGame();
  const s = mk();
  const t = mkShell(g, () => V[6]);
  t.shell.open(diceGame, s);
  t.shell.start();
  t.shell.act(); run(t.shell, TUMBLE + 0.1);
  t.shell.leave();
  ok('Leave after the first roll pays nothing, rests nothing; the fog and view offset are restored, meshes gone', gold(g) === 0 && g.handWork.left(s) === 0 && geoms(t.sc) === 0 && !t.camera.view?.enabled && t.sc.fog == null);
  ok('it can be played again at once with fresh dice', t.shell.open(diceGame, s).ok === true && (t.shell.start(), t.shell.round.phase === 'ready' && t.shell.round.rolls === 0));
  t.shell.end();
}
{
  const { g, mk } = mkGame();
  g.settlers.staffedIds = () => new Set([5]);
  const t = mkShell(g, Math.random);
  const r = t.shell.open(diceGame, mk({ id: 5 }));
  ok('a staffed tavern refuses, builds nothing', !r.ok && r.reason === 'A villager works here.' && geoms(t.sc) === 0);
}

console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
