// MINI-16b: skittles on the building shell. Rules (the diamond, the line, power, knock-ons, gold), then the
// round on the shell with a real DuiltGame: gold and rest per level, locked below an Inn, Leave cancels. No browser.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { skittlesGame, ROLL_TIME, SETTLE } from '../src/games/skittlesGame.js';
import { BALLS, PINS, PIN_SPOTS, FRONT_Z, BALL_Z, roll, skittlesGold } from '../src/games/skittlesRules.js';
import { gameFor } from '../src/duilt/HandWork.js';
import { tavernUnlocked, unlockedGames, lockedText } from '../src/config/tavern.js';
import { restText } from '../src/ui/GameBar.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- the rules ----------------------------------------------------------------------
ok('9 pins in a diamond of rows 1, 2, 3, 2, 1, front pin first; 2 balls', PINS === 9 && PIN_SPOTS.length === 9 && BALLS === 2 && PIN_SPOTS[0].z === FRONT_Z && PIN_SPOTS.slice(1, 3).every((p) => p.z < FRONT_Z) && PIN_SPOTS.filter((p) => p.x === 0).length === 3);
ok('pins 0 to 9 pay 0,0,0,1,1,1,2,2,2,3 gold (floor(pins / 3))', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(skittlesGold).join() === '0,0,0,1,1,1,2,2,2,3');
const all = () => PIN_SPOTS.map(() => true);
const never = () => 0.999, always = () => 0;
ok('a tap behind the ball does nothing', roll(0, BALL_Z + 0.5, all(), never).ok === false);
{
  const r = roll(0, -3.4, all(), never);
  ok('straight at the back of the lane: the 3 pins on the middle line fall and no more with a weak chance roll', r.ok && !r.gutter && r.fell.length === 3 && r.fell.every((i) => PIN_SPOTS[i].x === 0));
  const s = roll(0, -3.4, all(), always);
  ok('with every knock-on succeeding the same ball takes all 9', s.fell.length === 9 && new Set(s.fell).size === 9);
  const lo = roll(0, -2.2, all(), never), hi = roll(0, -3.6, all(), never);
  ok('a tap on the front pin only reaches the front pin (the ball stops there)', lo.fell.length === 1 && lo.fell[0] === 0);
  ok('deeper taps are harder: power rises with depth, 0.2 to 1', roll(0, 0.6, all(), never).power === 0.2 && hi.power > lo.power && hi.power <= 1);
  ok('a ball short of the pins hits nothing', roll(0, -0.5, all(), always).fell.length === 0);
  const g = roll(1.45, -3.4, all(), always);
  ok('a line that leaves the lane before the pins hits nothing', g.gutter && g.fell.length === 0);
  const side = roll(0.5, -2.6, all(), never);
  ok('a line down the right of the diamond takes the right-hand pins', side.fell.length >= 1 && side.fell.every((i) => PIN_SPOTS[i].x > 0));
  const two = (() => { const st = all(); const a = roll(0, -3.4, st, never); a.fell.forEach((i) => { st[i] = false; }); return roll(0.5, -2.6, st, never).fell.every((i) => st[i]); })();
  ok('a second ball only knocks the pins still standing', two);
  const n1 = roll(0, -3.6, all(), () => 0.5).fell.length, n2 = roll(0, -2.8, all(), () => 0.5).fell.length;
  ok('the harder ball knocks more on the same dice', n1 >= n2);
}

// --- the tavern's games ---------------------------------------------------------------------
ok('skittles open at an Inn (tier 1) and stay open above it, not at a Taproom', !tavernUnlocked(0, 'skittles') && tavernUnlocked(1, 'skittles') && tavernUnlocked(2, 'skittles'));
ok('a Taproom has darts only; an Inn keeps darts and adds skittles', unlockedGames(0).map((g) => g.id).join() === 'darts' && unlockedGames(1).map((g) => g.id).join() === 'darts,skittles');
ok('the lock line names the level: "Raise the tavern to an Inn to play Skittles."', lockedText('skittles') === 'Raise the tavern to an Inn to play Skittles.');
ok('the tavern game list includes skittles', gameFor('tavern').games.includes('skittles'));

// --- gold and rest ---------------------------------------------------------------------------
const scene = new THREE.Scene();
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
const mkGame = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  const mk = (extra = {}) => {
    const s = { id: g.structures.nextId++, type: 'tavern', region: { minX: 0, maxX: 5, minY: 40, maxY: 43, minZ: 0, maxZ: 5 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 1, ...extra };
    g.structures.structures.push(s);
    return s;
  };
  return { g, mk };
};
const gold = (g) => g.inventory.slots.reduce((n, x) => n + (x?.id === 'gold' ? x.count : 0), 0);
{
  const a = mkGame();
  ok('a Taproom refuses skittles giving nothing, with the lock line', (() => { const s = a.mk({ tier: 0 }); const r = a.g.tavernRound(s, 'skittles', 3); return !r.ok && r.reason === 'Raise the tavern to an Inn to play Skittles.' && gold(a.g) === 0 && a.g.handWork.left(s) === 0; })());
  const b = mkGame(), s = b.mk();
  const r = b.g.tavernRound(s, 'skittles', 3, { pins: 9 });
  ok('an Inn pays 3 gold for 9 pins and rests 3 x 150 s = 7:30', r.ok && r.made.gold === 3 && gold(b.g) === 3 && r.left === 450 && restText(r.left) === '7:30');
  const c = mkGame(), s3 = c.mk({ tier: 2 });
  ok('a Great Hall keeps skittles: 3 gold, rests 5:00', (() => { const x = c.g.tavernRound(s3, 'skittles', 3); return x.ok && x.left === 300; })());
}

// --- the round on the shell ----------------------------------------------------------------------
const mkShell = (g, over = {}) => {
  const camera = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const sc = new THREE.Scene();
  const bar = { el: {}, height: 230, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() {}, flash() {} };
  const events = { left: 0, done: 0 };
  const shell = new BuildingGame({ scene: sc, camera, game: g, world, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar,
    onLeave: () => { events.left++; shell.end(); }, onDone: () => { events.done++; }, haptics: () => false, rand: () => 0.999, ...over });
  return { shell, sc, bar, events, camera };
};
const geoms = (sc) => { let n = 0; sc.traverse((o) => { if (o.geometry) n++; }); return n; };
const run = (shell, seconds) => { for (let t = 0; t < seconds; t += 0.02) shell.update(0.02); };
/** Rolls at lane point (x, z) relative to the room, through the shell's own tap path. */
const rollAt = (shell, x, z) => {
  const a = shell.round.anchor;
  const ev = shell.strike(shell.round.lane, new THREE.Vector3(a.x + x, a.y, a.z + z));
  run(shell, ROLL_TIME + 1.0);
  return ev;
};
{
  const { g, mk } = mkGame();
  const s = mk();
  const t = mkShell(g);
  ok('open says ok at an Inn', t.shell.open(skittlesGame, s).ok === true);
  t.shell.start();
  const r = t.shell.round;
  ok('9 pins, a ball, a lane, a marker: the stage has the room (3 meshes), the lane a tap meets, marker, ball, 9 pins, shadows and the particle mesh: 17', geoms(t.sc) === 3 + 1 + 1 + 1 + 9 + 1 + 1);
  ok('the bar opens with Roll, nothing made', t.bar.renders[0].verb === 'Roll' && Object.keys(t.bar.renders[0].made).length === 0 && t.shell.lights.length === 3);
  ok('the Roll button aims at the marker, the middle of the diamond', skittlesGame.targets(r)[0] === r.marker);
  const ev = t.shell.act();
  ok('Roll sends the ball at the middle: a hit, pins down', ev && ev.fx !== 'miss' && r.down >= 1 && r.balls === 1);
  ok('a second roll in the same beat does nothing', t.shell.act() === null && r.balls === 1);
  ok('nothing is paid before both balls', gold(g) === 0 && !t.shell.result);
  run(t.shell, ROLL_TIME + 1.0);
  ok('the fallen pins are cleared and the ball is back for ball 2', r.pins.filter((p, i) => !r.standing[i]).every((p) => !p.pivot.visible) && r.ball.position.z === r.anchor.z + BALL_Z && /Ball 2 of 2/.test(skittlesGame.hint(r)));
  const downAfter1 = r.down;
  rollAt(t.shell, 0.5, -2.6);
  ok('ball 2 knocks only standing pins', r.balls === 2 && r.down >= downAfter1);
  run(t.shell, SETTLE + 0.2);
  const want = skittlesGold(r.down);
  ok('after the second ball and a beat the round pays floor(pins / 3) gold, one done event', gold(g) === want && t.events.done === 1 && t.shell.result?.ok && (t.shell.result.made.gold ?? 0) === want);
  ok(`the rest is gold x 150 s at an Inn (${want} gold)`, g.handWork.left(s) === (want ? Math.max(5, want * 150) : 5) && t.shell.result.left === g.handWork.left(s));
  ok('a second update does not pay twice', (() => { run(t.shell, 0.5); return gold(g) === want && t.events.done === 1; })());
  t.shell.leave();
  ok('after the card Leave only closes and removes every mesh', t.events.left === 1 && geoms(t.sc) === 0);
}
{
  // A strike on ball 1 ends the round early: all 9, 3 gold.
  const { g, mk } = mkGame();
  const s = mk();
  const t = mkShell(g, { rand: () => 0 });
  t.shell.open(skittlesGame, s);
  t.shell.start();
  rollAt(t.shell, 0, -3.5);
  ok('9 pins on ball 1 ends the round', t.shell.round.down === 9 && skittlesGame.finished(t.shell.round));
  run(t.shell, SETTLE + 0.2);
  ok('a strike pays 3 gold with one ball', gold(g) === 3 && t.shell.result.made.gold === 3 && t.shell.round.balls === 1);
}
{
  // A tap off the lane does nothing; a short ball is a miss.
  const { g, mk } = mkGame();
  const t = mkShell(g);
  t.shell.open(skittlesGame, mk());
  t.shell.start();
  ok('a tap with no lane under it does nothing', t.shell.tap(-0.99, 0.99) === null && t.shell.round.balls === 0);
  const ev = rollAt(t.shell, 0.9, -0.5);
  ok('a ball that stops short of the pins is a miss: no pins, a ball spent', ev.fx === 'miss' && t.shell.round.down === 0 && t.shell.round.balls === 1);
  rollAt(t.shell, -0.9, -0.5);
  run(t.shell, SETTLE + 0.2);
  ok('two short balls pay nothing and rest the 5 s minimum', gold(g) === 0 && t.shell.result.ok && t.shell.result.left === 5);
}

// --- Leave cancels --------------------------------------------------------------------------------------
{
  const { g, mk } = mkGame();
  const s = mk();
  const t = mkShell(g, { rand: () => 0 });
  t.shell.open(skittlesGame, s);
  t.shell.start();
  rollAt(t.shell, 0, -3.5);
  ok('9 pins down on the board: the list shows 3 gold, nothing paid', JSON.stringify(skittlesGame.made(t.shell.round)) === '{"gold":3}' && gold(g) === 0);
  t.shell.leave();
  ok('Leave pays nothing, rests nothing; the fog and view offset are restored, meshes gone', gold(g) === 0 && g.handWork.left(s) === 0 && geoms(t.sc) === 0 && !t.camera.view?.enabled && t.sc.fog == null);
  ok('it can be played again at once', t.shell.open(skittlesGame, s).ok === true);
  t.shell.start();
  ok('a fresh round has every pin up', t.shell.round.down === 0 && t.shell.round.balls === 0);
  t.shell.end();
}
{
  const { g, mk } = mkGame();
  g.settlers.staffedIds = () => new Set([5]);
  const t = mkShell(g);
  const r = t.shell.open(skittlesGame, mk({ id: 5 }));
  ok('a staffed tavern refuses, builds nothing', !r.ok && r.reason === 'A villager works here.' && geoms(t.sc) === 0);
}

console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
