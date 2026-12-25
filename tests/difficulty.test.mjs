// LAUNCH-35 and 36: the sidestep, and Calm, Normal and Hard.
import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { DIFFICULTIES, DEFAULT_DIFFICULTY, difficulty, crowd } from '../src/config/difficulty.js';
import { roundWho, companyWords, LAST_ROUND } from '../src/config/war.js';
import { WANDERERS } from '../src/config/wanderers.js';
import { PlayerController, DODGE_TIME, DODGE_WAIT } from '../src/player/PlayerController.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const mk = (level, opts = {}) => {
  const g = new DuiltGame({ world: new World({ sizeX: 32, sizeZ: 32, height: 32 }), scene: new THREE.Scene(), bus: { emit() {}, on() {} }, ...opts });
  if (level) g.difficulty = level;
  return g;
};

// --- difficulty ---------------------------------------------------------------
ok('three of them, Normal to begin with', DIFFICULTIES.map((d) => d.name).join() === 'Calm,Normal,Hard' && mk().difficulty === DEFAULT_DIFFICULTY && difficulty('x').id === 'normal');
{
  const n = difficulty('normal');
  ok('Normal is the game as it was', n.hunger === 1 && n.blows === 1 && n.raids === 0.7 && n.raiders === 0 && n.army === 1);
}
const hungerLeft = (level) => { const g = mk(level); g.hunger.value = 80; for (let i = 0; i < 300; i++) g.tick(1); return 80 - g.hunger.value; };
{
  const [c, n, h] = ['calm', 'normal', 'hard'].map(hungerLeft);
  ok(`hunger in 5 minutes: ${c.toFixed(1)}, ${n.toFixed(1)}, ${h.toFixed(1)}`, c < n && n < h && Math.abs(c / n - 0.5) < 0.02);
}
const blow = (level, n, cause = 'bandit') => mk(level).hurt(n, cause);
ok('a blow of 5: 3, 5 and 7 halves', blow('calm', 5) === 3 && blow('normal', 5) === 5 && blow('hard', 5) === 7);
ok('a dragon counts, and the smallest blow still hurts', blow('hard', 5, 'dragon') === 7 && blow('calm', 1) === 1);
ok('a fall or lava is the same for everyone', ['calm', 'normal', 'hard'].every((l) => blow(l, 4, 'fall') === 4 && blow(l, 2, 'lava') === 2));
const size = (who) => who.reduce((t, [, c]) => t + c, 0);
ok(`round 10 brings ${[0.7, 1, 1.25].map((t) => size(crowd(roundWho(LAST_ROUND), t))).join(', ')}, the Warlord always`, size(crowd(roundWho(10), 1)) === 20 && size(crowd(roundWho(10), 0.7)) < 20 && size(crowd(roundWho(10), 1.25)) > 20
  && [0.7, 1.25].every((t) => crowd(roundWho(10), t).some(([k, c]) => k === 'warlord' && c === 1)));
ok('and the words count the same people', companyWords(1, WANDERERS, 0.7) === '2 bandits' && companyWords(1, WANDERERS) === '3 bandits');
{
  const raids = (level) => {
    const w = new Wanderers({ world: new World({ sizeX: 16, sizeZ: 16, height: 16 }), hostile: () => true, night: () => true, rand: () => 0.6 });
    if (level) w.hardness = () => difficulty(level);
    w.raids(0, { x: 0, z: 0 });
    return !w.raidedTonight;
  };
  ok('a middling night: raided on Normal and Hard, left alone on Calm', !raids('calm') && raids('normal') && raids('hard') && raids(null));
}
{
  const a = mk('hard'); a.dodgeTipTold = true;
  const b = mk(); b.loadJSON(JSON.parse(JSON.stringify(a.toJSON())));
  const old = JSON.parse(JSON.stringify(a.toJSON())); delete old.difficulty; delete old.dodgeTipTold;
  const c = mk('hard'); c.loadJSON(old);
  ok('saved with the world; an older world is Normal', b.difficulty === 'hard' && b.dodgeTipTold && c.difficulty === 'normal' && !c.dodgeTipTold);
}

// --- the sidestep ----------------------------------------------------------------
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
const floor = new World({ sizeX: 32, sizeZ: 32, height: 16 });
for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) floor.setBlock(x, 0, z, 3);
const player = () => {
  const p = new PlayerController(floor, new THREE.PerspectiveCamera(), { x: 16, y: 1, z: 16 });
  p.yaw = 0;
  for (let i = 0; i < 30; i++) p.update(1 / 60);
  return p;
};
const run = (p, s) => { for (let t = 0; t < s; t += 1 / 60) p.update(1 / 60); };
{
  const p = player();
  p.pressSneak(true, 0);
  ok('with no fight on, a tap of Sneak is only a sneak', p.pressSneak(false, 100) === false && p.dodgeTime === 0);
  p.canSidestep = () => true;
  p.pressSneak(true, 0);
  ok('a long press is a sneak', p.pressSneak(false, 600) === false);
  p.pressSneak(true, 0);
  const x = p.position.x, z = p.position.z;
  ok('in a fight a quick tap is a sidestep', p.pressSneak(false, 100) === true && Math.abs(p.dodgeTime - DODGE_TIME) < 1e-9);
  run(p, 0.8);
  ok(`standing still, straight back ${(p.position.z - z).toFixed(1)} blocks`, p.position.z - z > 1.8 && p.position.z - z < 3.5 && Math.abs(p.position.x - x) < 0.1);
  ok('the next one waits', !p.sidestep() && p.dodgeWait > 0);
  run(p, DODGE_WAIT);
  p.externalMove = { x: 1, z: 0 };
  const x2 = p.position.x;
  ok('then again', p.sidestep());
  p.externalMove = { x: 0, z: 0 };
  run(p, 0.8);
  ok(`walking right, to the right ${(p.position.x - x2).toFixed(1)} blocks`, p.position.x - x2 > 1.8);
  run(p, DODGE_WAIT);
  p.flying = true;
  ok('never in the air', !p.sidestep());
}
{
  const g = mk();
  let on = true;
  g.dodging = () => on;
  ok('mid sidestep no blow, arrow or bite lands', ['bandit', 'army', 'sky', 'dinosaur', 'dragon'].every((c) => g.hurt(4, c) === 0));
  ok('a siege stone, a fall and lava still do', g.hurt(1, 'catapult') === 1 && g.hurt(1, 'fall') === 1 && g.hurt(1, 'lava') === 1);
  on = false;
  ok('and after it they land again', g.hurt(4, 'bandit') === 4);
}
console.log(f ? `${f} FAILED` : 'ALL PASS');
process.exit(f ? 1 : 0);
