// MINI-15: the temple's praying game. Rules on the shell with a real DuiltGame: devotion and rest per
// tier, verses, a wrong candle, the hold, Leave cancels, a staffed temple refuses. No browser.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { BuildingGame } from '../src/render/BuildingGame.js';
import { prayerGame, VERSES, HOLD_SECONDS, SHOW_ON, SHOW_GAP, LEAD, OUT_SECONDS, verseSequence, findAltar, candleSpot, CANDLES } from '../src/games/prayerGame.js';
import { HAND_GAMES, gameFor } from '../src/duilt/HandWork.js';
import { restText } from '../src/ui/GameBar.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const scene = new THREE.Scene();
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
const mkGame = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  const mk = (extra = {}) => {
    const s = { id: g.structures.nextId++, type: 'temple', region: { minX: 0, maxX: 5, minY: 40, maxY: 42, minZ: 0, maxZ: 5 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0, ...extra };
    g.structures.structures.push(s);
    return s;
  };
  return { g, mk };
};
const bag = (g) => g.inventory.slots.reduce((n, x) => n + (x?.id === 'devotion' ? x.count : 0), 0);

ok('the temple has a prayer game: Pray, close-up prayer', HAND_GAMES.temple.verb === 'Pray' && HAND_GAMES.temple.id === 'pray' && gameFor('temple').closeUp === 'prayer');
ok('verses are 3, 4 and 5 candles; the hold is 2 s', VERSES.join() === '3,4,5' && HOLD_SECONDS === 2 && CANDLES === 5);
ok('a verse is distinct candles, any order', [0, 0.3, 0.6, 0.99].every((r) => { const s = verseSequence(() => r, 5); return new Set(s).size === 5 && s.every((i) => i >= 0 && i < 5); }));
ok('the 5 candles stand in an arc in front of the altar, 0.5+ blocks apart', [0, 1, 2, 3, 4].every((i) => i === 0 || Math.hypot(candleSpot(i).x - candleSpot(i - 1).x, candleSpot(i).z - candleSpot(i - 1).z) > 0.5) && [0, 1, 2, 3, 4].every((i) => candleSpot(i).z > 0));
ok('findAltar takes an altar block in the region, else the floor middle', (() => {
  const w = { getBlock: (x, y, z) => (x === 3 && y === 41 && z === 2 ? 181 : 0) };
  const a = findAltar(w, { minX: 0, maxX: 5, minY: 40, maxY: 42, minZ: 0, maxZ: 5 });
  const b = findAltar(null, { minX: 0, maxX: 5, minY: 40, maxY: 42, minZ: 0, maxZ: 5 });
  return a.x === 3 && a.y === 41 && a.z === 2 && a.id === 181 && b.id === 32 && b.y === 40;
})());

// --- devotion and rest per tier --------------------------------------------------
{
  const want = [[1, '12:30'], [1, '8:20'], [2, '12:30'], [2, '8:20'], [4, '12:30']];
  const names = ['Shrine', 'Chapel', 'Temple', 'Great Temple', 'High Temple'];
  want.forEach(([devotion, rest], tier) => {
    const { g, mk } = mkGame();
    const s = mk({ tier });
    const before = bag(g);
    const r = g.prayRound(s);
    ok(`${names[tier]}: pays ${devotion} devotion and rests ${rest}`, r.ok && r.made.devotion === devotion && bag(g) - before === devotion && restText(r.left) === rest && g.handWork.left(s) === r.left);
  });
}
// LAUNCH-34: no wrong candle pays half as much again, for the same rest.
[[2, 750], [2, 500], [3, 750], [3, 500], [6, 750]].forEach(([devotion, left], tier) => {
  const { g, mk } = mkGame();
  const r = g.prayRound(mk({ tier }), true);
  ok(`level ${tier + 1} with no wrong candle: ${devotion} devotion, the same rest`, r.ok && r.made.devotion === devotion && bag(g) === devotion && r.left === left);
});
{
  const { g, mk } = mkGame();
  const s = mk();
  ok('not a temple: refused', g.prayRound({ ...s, type: 'forest' }).ok === false);
  ok('a second prayer is refused while resting, giving nothing', (() => { g.prayRound(s); const b = bag(g); const r = g.prayRound(s); return !r.ok && r.reason === 'Resting.' && r.left > 0 && bag(g) === b; })());
}
{
  const { g, mk } = mkGame();
  g.settlers.staffedIds = () => new Set([1]);
  const s = mk({ id: 1 });
  const st = g.handWork.status(s);
  ok('a staffed temple refuses: "A villager prays here."', !st.ok && st.reason === 'A villager prays here.');
}

// --- the round on the shell -------------------------------------------------------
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
const run = (shell, seconds) => { for (let t = 0; t < seconds; t += 0.05) shell.update(0.05); };
/** Plays until the verse is shown and input opens. */
const untilInput = (shell) => { let n = 0; while (shell.round.phase !== 'input' && n++ < 400) shell.update(0.05); };
const tapCandle = (shell, i) => shell.strike(shell.round.candles[i], null);
const playVerse = (shell) => { untilInput(shell); for (const i of shell.round.verses[shell.round.verse]) tapCandle(shell, i); };

{
  const { g, mk } = mkGame();
  const s = mk({ tier: 2 });
  const t = mkShell(g);
  ok('open says ok', t.shell.open(prayerGame, s).ok === true);
  t.shell.start();
  const r = t.shell.round;
  ok('the stage draws the chapel (3 meshes), the altar a tap meets, 5 candles, 5 flames, their glows and shadows, a halo and the particle mesh: 18 meshes', geoms(t.sc) === 3 + 1 + 5 + 5 + 2 + 1 + 1);
  ok('the bar opens with Pray, nothing made, 0%', t.bar.renders[0].verb === 'Pray' && t.bar.renders[0].progress === 0 && Object.keys(t.bar.renders[0].made).length === 0);
  ok('the first thing is a watch: taps do nothing', r.phase === 'show' && tapCandle(t.shell, 0) === null && r.entered === 0);
  // The show lights candle by candle, in the verse's order.
  const seq = r.verses[0];
  const lit = () => r.flames.map((x, i) => (x.material.color.getHex() === 0xffd34a ? i : -1)).filter((i) => i >= 0);
  run(t.shell, LEAD + 0.05);
  ok('the first candle of verse 1 lights', JSON.stringify(lit()) === JSON.stringify([seq[0]]));
  run(t.shell, SHOW_ON + SHOW_GAP);
  ok('then the second', JSON.stringify(lit()) === JSON.stringify([seq[1]]));
  untilInput(t.shell);
  ok('after 3 candles the verse dims and input opens', r.phase === 'input' && lit().length === 0);
  ok('the Pray button taps the right candle first', t.shell.module.targets(r)[0] === r.candles[seq[0]]);

  // A wrong candle puts the verse out; it is shown again; no penalty.
  const wrong = [0, 1, 2, 3, 4].find((i) => i !== seq[0]);
  const ev = tapCandle(t.shell, wrong);
  ok('a wrong candle is a miss and puts the verse out', ev.fx === 'miss' && r.phase === 'out' && r.mistakes === 1 && r.entered === 0);
  ok('the made list stays empty and nothing is paid', Object.keys(prayerGame.made(r)).length === 0 && bag(g) === 0);
  run(t.shell, OUT_SECONDS + 0.1);
  ok('it is shown again after a pause', r.phase === 'show' && r.verse === 0);
  playVerse(t.shell);
  ok('verse 1 right: on to verse 2 (4 candles), shown again', r.verse === 1 && r.phase === 'show' && r.verses[1].length === 4);
  // Half-way tap then Leave-free progress check.
  untilInput(t.shell);
  tapCandle(t.shell, r.verses[1][0]);
  ok('progress counts taps: 3 + 1 of 14', Math.abs(prayerGame.progress(r) - 4 / 14) < 1e-9);
  tapCandle(t.shell, r.verses[1][1]); tapCandle(t.shell, r.verses[1][2]); tapCandle(t.shell, r.verses[1][3]);
  playVerse(t.shell);
  ok('verse 3 right: the hold opens, still nothing paid', r.phase === 'pray' && prayerGame.holdable(r) && bag(g) === 0 && !t.shell.result);
  ok('the altar is the target of the hold', t.shell.module.targets(r)[0] === r.altarMesh);
  // Holding 1 s then letting go drops the light back.
  t.shell.keyHold(true);
  run(t.shell, 1);
  ok('holding 1 s raises the light to half', Math.abs(r.held - 1) < 0.06 && r.halo.material.opacity > 0.2);
  t.shell.keyHold(false);
  run(t.shell, 0.4);
  ok('letting go lets it fall back', r.held < 0.4);
  run(t.shell, 1);
  ok('the round is still open and unpaid', r.phase === 'pray' && bag(g) === 0 && g.handWork.left(s) === 0);
  t.shell.keyHold(true);
  run(t.shell, HOLD_SECONDS + 0.2);
  ok('holding 2 s finishes: pays 2 devotion (Temple), result card, one done event', bag(g) === 2 && t.events.done === 1 && t.shell.result?.ok && t.shell.result.made.devotion === 2);
  ok('the rest is 12:30 and shown on the card', g.handWork.left(s) === 750 && t.shell.result.left === 750);
  ok('a second update does not pay twice', (() => { run(t.shell, 0.5); return bag(g) === 2; })());
  ok('Start is refused while resting', t.shell.open(prayerGame, s).reason === 'Resting.');
  t.shell.leave();
  ok('after the card Leave only closes and removes every mesh', t.events.left === 1 && geoms(t.sc) === 0 && bag(g) === 2);
}

{
  const { g, mk } = mkGame();
  const s = mk({ tier: 2 });
  const t = mkShell(g);
  t.shell.open(prayerGame, s);
  t.shell.start();
  for (let v = 0; v < 3; v++) playVerse(t.shell);
  t.shell.keyHold(true);
  run(t.shell, HOLD_SECONDS + 0.2);
  ok('a round played with no wrong candle pays 3 at a Temple, and says 3', bag(g) === 3 && t.shell.result.made.devotion === 3 && prayerGame.made(t.shell.round ?? { phase: 'done', devotion: 2, mistakes: 0 }).devotion === 3);
  t.shell.leave();
}

// --- Leave cancels, at once again ---------------------------------------------------
{
  const { g, mk } = mkGame();
  const s = mk();
  const t = mkShell(g);
  t.shell.open(prayerGame, s);
  t.shell.start();
  playVerse(t.shell);
  playVerse(t.shell);
  t.shell.leave();
  ok('Leave after 2 verses pays nothing, rests nothing, wears nothing', bag(g) === 0 && g.handWork.left(s) === 0 && g.handWork.status(s).ok);
  ok('the world blocks, fog and view offset are restored, meshes gone', geoms(t.sc) === 0 && !t.camera.view?.enabled && t.sc.fog == null);
  ok('it can be played again at once', t.shell.open(prayerGame, s).ok === true);
  t.shell.start();
  ok('a fresh round starts at verse 1', t.shell.round.verse === 0 && t.shell.round.phase === 'show');
  t.shell.end();
}
{
  // Leave in the middle of the hold pays nothing either.
  const { g, mk } = mkGame();
  const s = mk({ tier: 4 });
  const t = mkShell(g);
  t.shell.open(prayerGame, s);
  t.shell.start();
  for (let v = 0; v < 3; v++) playVerse(t.shell);
  t.shell.keyHold(true);
  run(t.shell, 1.5);
  t.shell.leave();
  ok('Leave 1.5 s into the hold pays nothing', bag(g) === 0 && g.handWork.left(s) === 0);
}
{
  // A press on the picture while praying is a hold; before that it is a tap.
  const { g, mk } = mkGame();
  const t = mkShell(g);
  t.shell.open(prayerGame, mk({ tier: 4 }));
  t.shell.start();
  t.shell.pointerDown(0.9, 0.9);
  ok('a press in the show phase is not a hold', t.shell.holding === false);
  for (let v = 0; v < 3; v++) playVerse(t.shell);
  t.shell.pointerDown(0, 0);
  ok('a press in the hold phase holds; release lets go', t.shell.holding === true && (t.shell.pointerUp(), t.shell.holding === false));
  t.shell.pointerDown(0, 0);
  run(t.shell, HOLD_SECONDS + 0.2);
  ok('6 devotion at the High Temple with no wrong candle, rest 12:30', bag(g) === 6 && restText(g.handWork.left(t.shell.structure)) === '12:30');
}
{
  const { g, mk } = mkGame();
  g.settlers.staffedIds = () => new Set([5]);
  const t = mkShell(g);
  const r = t.shell.open(prayerGame, mk({ id: 5 }));
  ok('the shell refuses a staffed temple with the reason, builds nothing', !r.ok && r.reason === 'A villager prays here.' && geoms(t.sc) === 0);
}

console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
