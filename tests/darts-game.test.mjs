// MINI-16a: darts on the building shell. Rules (points, gold, drift levels), then the round on the shell with a
// real DuiltGame: gold and rest per level, Leave cancels, a staffed tavern refuses, the panel text. No browser.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { dartsGame, FLIGHT, SETTLE } from '../src/games/dartsGame.js';
import { DARTS, BOARD, SIGHT, LEVELS, sightAt, pointsAt, dartsGold, levelOf, afterRound } from '../src/games/dartsRules.js';
import { roomAnchor } from '../src/games/tavernRoom.js';
import { HAND_GAMES, gameFor } from '../src/duilt/HandWork.js';
import { TAVERN_GAMES, tavernUnlocked, unlockedGames } from '../src/config/tavern.js';
import { restText } from '../src/ui/GameBar.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- the rules ----------------------------------------------------------------------
ok('3 darts; bull 3, inner ring 2, outer ring 1, off 0', DARTS === 3 && pointsAt(0, 0) === 3 && pointsAt(0.3, 0) === 2 && pointsAt(0.6, 0.2) === 1 && pointsAt(0.9, 0) === 0 && pointsAt(0, 0.99) === 0);
ok('ring edges: bull to 0.2, inner to 0.5, outer to 0.85', pointsAt(BOARD.bull, 0) === 3 && pointsAt(BOARD.bull + 0.01, 0) === 2 && pointsAt(BOARD.inner, 0) === 2 && pointsAt(BOARD.inner + 0.01, 0) === 1 && pointsAt(BOARD.outer, 0) === 1 && pointsAt(BOARD.outer + 0.01, 0) === 0);
ok('points 0 to 9 pay 0,0,1,1,1,2,2,2,3,3 gold (round(points / 3))', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(dartsGold).join() === '0,0,1,1,1,2,2,2,3,3');
ok('9 points pay 3 gold; gold never passes 3 or goes below 0', dartsGold(9) === 3 && dartsGold(30) === 3 && dartsGold(-4) === 0);
ok('the sight is a figure of eight through the bull: it crosses the centre at t = 0 and half a period on', Math.abs(sightAt(0, 1).x) < 1e-9 && Math.abs(sightAt(Math.PI, 1).y) < 1e-9 && pointsAt(sightAt(0, 0.6).x, sightAt(0, 0.6).y) === 3);
ok('it never leaves its box and reaches both ends', (() => { let mx = 0, my = 0; for (let t = 0; t < 40; t += 0.01) { const p = sightAt(t, 0.6); mx = Math.max(mx, Math.abs(p.x)); my = Math.max(my, Math.abs(p.y)); } return mx <= SIGHT.x + 1e-9 && my <= SIGHT.y + 1e-9 && mx > SIGHT.x - 0.01 && my > SIGHT.y - 0.01; })());
ok('it is slow: 3 drift levels, each faster', LEVELS.length === 3 && LEVELS[0].speed < LEVELS[1].speed && LEVELS[1].speed < LEVELS[2].speed);
ok('a 6 point round opens the next drift; 5 does not; the last level stays', afterRound({ level: 0 }, 6).state.level === 1 && afterRound({ level: 0 }, 5).state.level === 0 && afterRound({ level: 1 }, 9).state.level === 2 && afterRound({ level: 2 }, 6).state.level === 2);
ok('9 points at the fastest drift is a Champion; at a slower one it is not', afterRound({ level: 2 }, 9).champion && afterRound({ level: 2 }, 9).state.champion === true && !afterRound({ level: 1 }, 9).champion && !afterRound({ level: 2 }, 8).champion);
ok('the Champion stays in the saved state, and the level never goes down', afterRound({ level: 2, champion: true }, 0).state.champion === true && afterRound({ level: 2 }, 0).state.level === 2 && afterRound({ level: 1 }, 0).state.level === 1);
ok('a missing or broken state reads as the slowest drift', levelOf(undefined) === 0 && levelOf({ level: 9 }) === 2 && levelOf({ level: -3 }) === 0 && levelOf({ level: 'x' }) === 0);

// --- the tavern's games -----------------------------------------------------------------
ok('the tavern has a game: Throw, close-up tavern, darts', HAND_GAMES.tavern.verb === 'Throw' && gameFor('tavern').closeUp === 'tavern' && gameFor('tavern').games.includes('darts'));
ok('darts open at the Taproom (tier 0) and stay open above it', tavernUnlocked(0, 'darts') && tavernUnlocked(1, 'darts') && tavernUnlocked(2, 'darts') && TAVERN_GAMES[0].id === 'darts' && unlockedGames(0).length >= 1);

// --- gold and rest in the game, by level ---------------------------------------------------
const scene = new THREE.Scene();
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
const mkGame = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  const mk = (extra = {}) => {
    const s = { id: g.structures.nextId++, type: 'tavern', region: { minX: 0, maxX: 5, minY: 40, maxY: 43, minZ: 0, maxZ: 5 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0, ...extra };
    g.structures.structures.push(s);
    return s;
  };
  return { g, mk };
};
const gold = (g) => g.inventory.slots.reduce((n, x) => n + (x?.id === 'gold' ? x.count : 0), 0);
{
  // Rest = gold x seconds a worker takes for one item at the level (cycle 450 s / gold a cycle / 1.5).
  const want = [[0, 300], [1, 150], [2, 100]];
  const names = ['Taproom', 'Inn', 'Great Hall'];
  for (const [tier, per] of want) {
    const { g, mk } = mkGame();
    const s = mk({ tier });
    const r = g.tavernRound(s, 'darts', 3, { points: 9 });
    ok(`${names[tier]}: 3 gold, rests ${restText(3 * per)} (${per} s a gold)`, r.ok && r.made.gold === 3 && gold(g) === 3 && r.left === 3 * per && g.handWork.left(s) === 3 * per);
  }
  const { g, mk } = mkGame();
  const s = mk();
  const none = g.tavernRound(s, 'darts', 0, { points: 1 });
  ok('a round with no gold pays nothing and rests the 5 s minimum', none.ok && Object.keys(none.made).length === 0 && gold(g) === 0 && none.left === 5);
  ok('a second round is refused while resting, giving nothing', (() => { const r = g.tavernRound(s, 'darts', 3, { points: 9 }); return !r.ok && r.reason === 'Resting.' && r.left > 0 && gold(g) === 0; })());
}
{
  const { g, mk } = mkGame();
  const s = mk();
  ok('gold is clamped to 0 to 3', (() => { const r = g.tavernRound(s, 'darts', 99, {}); return r.ok && r.made.gold === 3; })());
  const t = mkGame(), s2 = t.mk();
  ok('a negative or odd gold pays nothing', (() => { const r = t.g.tavernRound(s2, 'darts', -2, {}); return r.ok && Object.keys(r.made).length === 0; })());
  ok('not a tavern, or a game the level has not opened: refused', t.g.tavernRound({ ...s2, type: 'forest' }, 'darts', 3).ok === false && t.g.tavernRound(s2, 'skittles', 3).ok === false && t.g.tavernRound(s2, 'nope', 3).ok === false);
}
{
  // The saved drift level: a finished round saves what it opens, in the structure.
  const { g, mk } = mkGame();
  const s = mk();
  g.tavernRound(s, 'darts', 2, { points: 6 });
  ok('a 6 point round saves the quick drift on the tavern', s.darts?.level === 1);
  g.handWork.state.clear();
  g.tavernRound(s, 'darts', 3, { points: 9 });
  ok('then 9 points opens the fast drift', s.darts?.level === 2 && !s.darts.champion);
  g.handWork.state.clear();
  const r = g.tavernRound(s, 'darts', 3, { points: 9 });
  ok('and 9 at the fast drift makes a Champion', r.champion === true && s.darts.champion === true);
  const reg = g.structures.toJSON().structures.find((x) => x.id === s.id);
  ok('the drift level and Champion are saved with the building', reg.darts.level === 2 && reg.darts.champion === true);
  g.handWork.state.clear();
  const bad = g.tavernRound(mk({ tier: 0 }), 'darts', 1, { points: 3 });
  ok('another tavern starts at the slowest drift', bad.ok && levelOf(undefined) === 0);
}
{
  const { g, mk } = mkGame();
  g.settlers.staffedIds = () => new Set([7]);
  const st = g.handWork.status(mk({ id: 7 }));
  ok('a staffed tavern refuses: "A villager works here."', !st.ok && st.reason === 'A villager works here.');
}

// --- the round on the shell -------------------------------------------------------------------
const mkShell = (g, over = {}) => {
  const camera = new THREE.PerspectiveCamera(75, 390 / 780, 0.1, 500);
  const sc = new THREE.Scene();
  const bar = { el: {}, height: 230, renders: [], show(m) { this.renders.push(m); }, render(m) { this.renders.push(m); }, hide() {}, flash() {} };
  const events = { left: 0, done: 0 };
  const shell = new BuildingGame({ scene: sc, camera, game: g, world, viewport: () => ({ w: 390, h: 780 }), makeBar: () => bar,
    onLeave: () => { events.left++; shell.end(); }, onDone: () => { events.done++; }, haptics: () => false, rand: () => 0, ...over });
  return { shell, sc, bar, events, camera };
};
const geoms = (sc) => { let n = 0; sc.traverse((o) => { if (o.geometry) n++; }); return n; };
const run = (shell, seconds) => { for (let t = 0; t < seconds; t += 0.02) shell.update(0.02); };
/** Plays time forward until the sight is on the bull (3), the inner ring (2), the outer (1) or off (0). */
const waitFor = (shell, pts) => { for (let n = 0; n < 4000; n++) { const p = sightAt(shell.round.t, shell.round.speed); if (pointsAt(p.x, p.y) === pts) return true; shell.update(0.01); } return false; };
const throwAt = (shell, pts) => { waitFor(shell, pts); const ev = shell.act(); run(shell, FLIGHT + 0.05); return ev; };

{
  const { g, mk } = mkGame();
  const s = mk({ tier: 0 });
  const t = mkShell(g);
  ok('open says ok at the Taproom', t.shell.open(dartsGame, s).ok === true);
  t.shell.start();
  const r = t.shell.round;
  ok('the room is above the tavern roof, in the middle of its region', JSON.stringify(r.anchor) === JSON.stringify(roomAnchor(s)) && r.anchor.y === 43 + 8 && r.anchor.x === 3 && r.anchor.z === 3);
  ok('the stage is 3 room meshes (room, lit glass, glow), shadows, the board and its 2 middles, a sight, 3 darts and the particle mesh: 12 meshes', geoms(t.sc) === 3 + 1 + 3 + 1 + 3 + 1);
  ok('the bar opens with Throw, nothing made, 0%', t.bar.renders[0].verb === 'Throw' && t.bar.renders[0].progress === 0 && Object.keys(t.bar.renders[0].made).length === 0);
  ok('the point light is the tavern lantern', t.shell.lights.length === 3);
  ok('the first level is the slow drift and the hint says so', r.level === 0 && /Slow drift/.test(dartsGame.hint(r)) && /Dart 1 of 3/.test(dartsGame.hint(r)));
  ok('the board is the target', dartsGame.targets(r)[0] === r.board);
  // Bull, inner ring, off: 3 + 2 + 0 = 5 points, 2 gold.
  waitFor(t.shell, 3);
  const bull = t.shell.act();
  ok('a second throw in the same beat does nothing', t.shell.act() === null && r.thrown === 1);
  run(t.shell, FLIGHT + 0.05);
  ok('a dart in the bull cracks (3 points) and is shown stuck in the board', bull.fx === 'crack' && r.points === 3 && r.darts[0].visible && r.thrown === 1);
  ok('the made list follows: 3 points is 1 gold', JSON.stringify(dartsGame.made(r)) === '{"gold":1}' && Math.abs(dartsGame.progress(r) - 1 / 3) < 1e-9);
  const inner = throwAt(t.shell, 2);
  ok('a dart in the inner ring chips (2 points)', inner?.fx === 'chip' && r.points === 5);
  ok('nothing is paid before the third dart', gold(g) === 0 && !t.shell.result);
  const off = throwAt(t.shell, 0);
  ok('a dart off the board is a miss (0 points)', off.fx === 'miss' && r.points === 5 && r.thrown === 3);
  ok('the sight goes once the 3 are thrown', r.sight.visible === false);
  ok('the round waits a beat, then pays: 5 points are 2 gold', (() => { run(t.shell, SETTLE + 0.1); return gold(g) === 2 && t.events.done === 1 && t.shell.result?.ok && t.shell.result.made.gold === 2; })());
  ok('the Taproom rests 2 x 300 s = 10:00, shown on the card', g.handWork.left(s) === 600 && t.shell.result.left === 600 && restText(600) === '10:00');
  ok('a further tap does nothing and nothing is paid twice', (() => { t.shell.tap(0, 0); run(t.shell, 0.5); return gold(g) === 2 && t.events.done === 1; })());
  ok('the finished round saved the drift: 5 points did not open the next', s.darts?.level === 0);
  t.shell.leave();
  ok('after the card Leave only closes and removes every mesh', t.events.left === 1 && geoms(t.sc) === 0 && gold(g) === 2);
}

// --- a tap anywhere throws; the sight, not the finger, aims ---------------------------------------
{
  const { g, mk } = mkGame();
  const t = mkShell(g);
  t.shell.open(dartsGame, mk());
  t.shell.start();
  waitFor(t.shell, 3);
  const ev = t.shell.tap(-0.95, -0.95); // far from the board
  ok('a tap in a corner of the screen throws at the sight', ev?.fx === 'crack' && t.shell.round.thrown === 1);
  run(t.shell, FLIGHT + 0.05);
  const before = t.shell.round.points;
  waitFor(t.shell, 3);
  const e2 = t.shell.tap(0, 0);
  ok('and a tap on the board does the same, aiming nowhere', e2?.fx === 'crack' && t.shell.round.points === before + 3);
}

// --- 9 points: 3 gold at every level, and the faster drift is not worth more ------------------------
{
  const { g, mk } = mkGame();
  const s = mk({ tier: 2, darts: { level: 2 } });
  const t = mkShell(g);
  t.shell.open(dartsGame, s);
  t.shell.start();
  ok('a saved fast drift is used', t.shell.round.level === 2 && t.shell.round.speed === LEVELS[2].speed && /Fast drift/.test(dartsGame.hint(t.shell.round)));
  for (let i = 0; i < 3; i++) throwAt(t.shell, 3);
  run(t.shell, SETTLE + 0.1);
  ok('3 bulls at the Great Hall: 9 points, 3 gold, rests 5:00, a Champion', gold(g) === 3 && t.shell.result.made.gold === 3 && g.handWork.left(s) === 300 && t.shell.result.champion === true && s.darts.champion === true);
}

// --- Leave cancels, at once again ----------------------------------------------------------------------
{
  const { g, mk } = mkGame();
  const s = mk();
  const t = mkShell(g);
  t.shell.open(dartsGame, s);
  t.shell.start();
  throwAt(t.shell, 3);
  throwAt(t.shell, 3);
  ok('2 bulls in: the list shows 1 gold, nothing paid', JSON.stringify(dartsGame.made(t.shell.round)) === '{"gold":2}' && gold(g) === 0);
  t.shell.leave();
  ok('Leave after 2 darts pays nothing, rests nothing, saves no drift level', gold(g) === 0 && g.handWork.left(s) === 0 && g.handWork.status(s).ok && s.darts === undefined);
  ok('the fog and view offset are restored, meshes gone', geoms(t.sc) === 0 && !t.camera.view?.enabled && t.sc.fog == null);
  ok('it can be played again at once', t.shell.open(dartsGame, s).ok === true);
  t.shell.start();
  ok('a fresh round has 0 points and 0 thrown', t.shell.round.points === 0 && t.shell.round.thrown === 0);
  t.shell.end();
}
{
  const { g, mk } = mkGame();
  g.settlers.staffedIds = () => new Set([5]);
  const t = mkShell(g);
  const r = t.shell.open(dartsGame, mk({ id: 5 }));
  ok('the shell refuses a staffed tavern with the reason, builds nothing', !r.ok && r.reason === 'A villager works here.' && geoms(t.sc) === 0);
  const u = mkShell(g);
  ok('a building that is not a tavern is refused by the game', u.shell.open(dartsGame, mk({ id: 6, type: 'forest' })).ok === false);
}

console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
