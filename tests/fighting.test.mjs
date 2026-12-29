import { readFileSync } from 'node:fs';
import { World } from '../src/world/World.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { Mobs } from '../src/world/Mobs.js';
import { WANDERERS } from '../src/config/wanderers.js';
import { MOBS_BY_ID } from '../src/config/mobs.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { Fight } from '../src/duilt/Fight.js';
import { CHAINS, CHAIN_GRACE_MS, CHARGE, STAMINA, GUARD, SPECIAL, SPECIALS, FOES, FOE_SHIELD, SHIELD_FOES, STRIKE_MS, chainRate, weaponKind } from '../src/config/fighting.js';
import { ACTIONS, loadControls } from '../src/config/controls.js';
import { ACTION_SOUNDS } from '../src/audio/soundscape.js';

/**
 * Fights by hand. The owner: "we should bring hytale like fights to duilt",
 * on a phone, with moves and names of our own: a chain of three blows, a
 * charged one, a guard with a parry in it, stamina, a special move for each
 * kind of weapon, and foes whose blows you can see coming.
 */

let passed = 0, failed = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (c) passed++; else failed++; };
const src = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// --- which weapon is which --------------------------------------------------------------------

const kindOf = (id) => weaponKind(ITEMS_BY_ID.get(id));
ok('swords, axes, hammers, tools, bow and wand each fight their own way',
  kindOf('sword_iron') === 'sword' && kindOf('axe') === 'axe' && kindOf('dragon_axe') === 'axe' && kindOf('hammer_iron') === 'hammer'
  && kindOf('pickaxe') === 'tool' && kindOf('shovel') === 'tool' && kindOf('bow') === 'bow' && kindOf('wizard_wand') === 'wand');
ok('an empty hand, a block or food is your fists', weaponKind(null) === 'hands' && kindOf('apple') === 'hands' && kindOf('bucket') === 'hands');

// --- the chain --------------------------------------------------------------------------------

{
  const f = new Fight();
  f.hold('sword_iron', 'sword');
  let now = 1000;
  const press = () => { const b = f.strike(now); now += f.waitMs; return b; };
  const three = [press(), press(), press()], again = press();
  ok('three blows, then round again', three.map((b) => b.step).join() === '0,1,2' && again.step === 0);
  ok('the third is the hard one, further thrown and with a sweep', three[2].damage > three[0].damage && three[2].knock > three[0].knock && !!three[2].sweep && !three[0].sweep);
  f.strike(now); now += f.waitMs + CHAIN_GRACE_MS + 50;
  ok('wait too long and it starts over', f.strike(now).step === 0);
  f.strike(now += f.waitMs);
  f.hold('axe', 'axe');
  ok('and so does another weapon', f.strike(now += 1000).step === 0 && f.waitMs === CHAINS.axe.waits[0]);
}
{
  const was = 1000 / STRIKE_MS;
  const off = Object.keys(CHAINS).map((k) => [k, chainRate(k) / was]);
  ok(`tapping does the damage a second it did before (${off.map(([k, r]) => `${k} ${r.toFixed(2)}`).join(', ')})`, off.every(([, r]) => r > 0.95 && r < 1.06));
  ok('every kind with its own pace', new Set(Object.values(CHAINS).map((c) => c.waits[0])).size === Object.keys(CHAINS).length);
}

// --- the charged blow --------------------------------------------------------------------------

{
  const f = new Fight();
  f.hold('sword_iron', 'sword');
  f.startCharge(0);
  ok('let go too soon and there is no charged blow, and nothing is spent', f.release(CHARGE.ms - 50) === null && f.stamina === STAMINA.most);
  f.startCharge(1000);
  ok('half way it is half charged', Math.abs(f.charged(1000 + CHARGE.ms / 2) - 0.5) < 0.01);
  const b = f.release(1000 + CHARGE.ms);
  ok(`held ${CHARGE.ms} ms it does ${CHARGE.damage} times the damage and costs ${CHARGE.stamina} stamina`, b?.damage === 2.2 && f.stamina === STAMINA.most - CHARGE.stamina);
  let n = 1;
  while (f.startCharge(2000 * n)) { f.release(2000 * n + 700); n++; }
  ok(`${n} of them and there is no strength for another: the hold goes back to plain blows`, n === 4 && !f.canCharge(1e6));
  f.letGo();
  for (let i = 0; i < 100; i++) f.tick(20000 + i * 50, 0.05);
  ok('until you let go and get your breath', f.canCharge(1e6));
  ok('every kind that chains can charge', Object.keys(CHAINS).every((k) => CHARGE[k]?.reach > 3));
}

// --- stamina -------------------------------------------------------------------------------------

{
  const f = new Fight();
  f.spend(STAMINA.most, 0);
  let t = 0;
  while (f.stamina < STAMINA.most && t < 10) { t += 0.05; f.tick(t * 1000, 0.05); }
  ok(`empty, it is full again after ${t.toFixed(1)} s of rest`, t > 2.5 && t < 3.5);
  f.hold('sword_iron', 'sword');
  for (let i = 0; i < 9; i++) f.strike(20000 + i * 500);
  ok('light blows are free', f.stamina === STAMINA.most);
}

// --- the guard ------------------------------------------------------------------------------------

{
  const blow = (now, over = {}) => ({ hits: 6, front: true, stops: GUARD.stops.shield_iron, block: 0.25, ...over });
  const f = new Fight();
  ok('no guard, no help', f.blowComes(0, blow()).hits === 6);
  f.raise(1000);
  const r = f.blowComes(1500, blow());
  ok(`up, it stops most of a blow (6 becomes ${r.hits}) and costs stamina (${Math.round(STAMINA.most - f.stamina)})`, r.how === 'guarded' && r.hits === 0 + Math.floor(6 * 0.15) && f.stamina < STAMINA.most);
  ok('but not one from behind', f.blowComes(1600, blow(0, { front: false })).hits === 6);
  const held = f.stamina;
  f.tick(9000, 1);
  ok('no breath comes back behind a shield', f.stamina === held);
  f.lower();
  f.raise(10000);
  const p = f.blowComes(10000 + GUARD.parry - 20, blow());
  ok('raised just as it comes, the blow is thrown back for nothing', p.how === 'parried' && p.hits === 0 && f.stamina === held);
  f.lower(); f.raise(10250); f.lower(); f.raise(10400);
  ok('tapping the button over and over is not a parry', f.blowComes(10450, blow()).how === 'guarded');
  f.stamina = 5;
  const b = f.blowComes(11000, blow());
  ok('with nothing left the guard breaks, and you are open for a second', b.how === 'broken' && f.open(11000 + GUARD.open - 10) && !f.open(11000 + GUARD.open + 10) && !f.raise(11500));
}

// --- the special move ------------------------------------------------------------------------------

{
  const f = new Fight();
  f.hold('sword_iron', 'sword');
  for (let i = 0; i < SPECIAL.blows - 1; i++) f.landed(i * 400);
  ok('seven blows are not enough', !f.useSpecial(4000));
  f.landed(4000);
  ok('eight fill it, it goes once and is empty', f.full === 1 && f.useSpecial(4100)?.kind === 'whirl' && f.full === 0 && !f.useSpecial(9000));
  f.landed(5000); f.tick(5000 + SPECIAL.keep + 100, 0.05);
  ok('20 s without a blow landed empties it', f.full === 0);
  f.landed(30000); f.hold('axe', 'axe');
  ok('and so does another weapon', f.full === 0);
  ok('one for each kind: whirl, slam, dash, three arrows', SPECIALS.sword.kind === 'whirl' && SPECIALS.axe.kind === 'slam' && SPECIALS.hammer.kind === 'slam'
    && SPECIALS.hands.kind === 'dash' && SPECIALS.tool.kind === 'dash' && SPECIALS.bow.shots === 3 && SPECIALS.wand.shots === 3);
}

// --- those who fight you ------------------------------------------------------------------------------

const world = new World({ sizeX: 64, sizeZ: 64, height: 32 });
for (let x = 0; x < 64; x++) for (let z = 0; z < 64; z++) world.setBlock(x, 4, z, 1);
const you = { x: 32.5, y: 5, z: 32.5 };
const field = (kinds, seed = 5, opts = {}) => {
  const blows = [], ups = [], misses = [];
  const w = new Wanderers({ world, rand: rng(seed), hostile: () => true, ...opts,
    onAttack: (p, hits, b) => blows.push({ p, hits, b, t: w.clock }), onWindup: (p, b) => ups.push({ p, b, t: w.clock }), onMiss: (p) => misses.push(p) });
  w.landmarks = []; w.untilExplorer = 1e9;
  kinds.forEach((kind, i) => {
    const a = (i / kinds.length) * 1.4 - 0.7;
    w.list.push(w.person(kind, you.x + Math.sin(a) * 5, 5, you.z + Math.cos(a) * 5, { war: true, raider: true, stage: 'rampage', home: { x: 32, z: 50 } }));
  });
  return { w, blows, ups, misses };
};

for (const kind of ['bandit', 'soldier', 'city_guard', 'sky_king', 'warlord']) {
  const { w, blows, ups } = field([kind]);
  for (let i = 0; i < 1800; i++) w.tick(1 / 30, you);
  const light = [], heavy = [];
  for (const b of blows) { const u = ups.filter((q) => q.p === b.p && q.t <= b.t).at(-1); (b.b.heavy ? heavy : light).push(b.t - u.t); }
  const span = (l) => `${Math.min(...l).toFixed(2)} to ${Math.max(...l).toFixed(2)} s`;
  ok(`${kind}: every blow shows first (light ${span(light)}, heavy ${span(heavy)}), ${(blows.length / 60).toFixed(2)} a second`,
    light.length > 15 && heavy.length > 1 && Math.min(...light) >= 0.4 && Math.max(...light) <= 0.7 && Math.min(...heavy) >= 0.7 && Math.max(...heavy) < 1);
}
{
  const { w, blows, misses } = field(['soldier']);
  const p = w.list[0];
  for (let i = 0; i < 300 && !p.winding; i++) w.tick(1 / 30, you);
  const away = { ...you, z: you.z - 3 };
  for (let i = 0; i < 40 && p.winding; i++) w.tick(1 / 30, away);
  ok('step away while the arm is up and it finds nothing', !blows.length && misses.length === 1);
}
{
  const { w, blows, ups } = field(Array(9).fill('soldier'));
  let most = 0, apart = 0, n = 0;
  for (let i = 0; i < 900; i++) {
    w.tick(1 / 30, you);
    most = Math.max(most, w.list.filter((p) => p.winding).length);
    if (i > 150) for (const p of w.list) if (!p.winding && !(p.turn > 0)) { apart += Math.hypot(p.x - you.x, p.z - you.z); n++; }
  }
  ok(`nine of them, and ${most} at most swing at once`, most >= 2 && most <= FOES.swingers);
  ok(`the others wait round you (${(apart / n).toFixed(1)} blocks off)`, apart / n > 2.1 && apart / n < 4);
  ok('and everybody gets a turn', new Set(ups.map((u) => u.p)).size === 9 && blows.length > 40);
  const calm = field(Array(9).fill('soldier'));
  calm.w.hardness = () => ({ swingers: 2 });
  let two = 0;
  for (let i = 0; i < 600; i++) { calm.w.tick(1 / 30, you); two = Math.max(two, calm.w.list.filter((p) => p.winding).length); }
  ok('two at most on Calm', two === 2);
}
{
  const { w } = field(['soldier']);
  const p = w.list[0];
  for (let i = 0; i < 300 && !p.winding; i++) w.tick(1 / 30, you);
  const took = w.stagger(p, 0.9);
  ok('a heavy blow stops their swing and leaves them off balance', took && !p.winding && p.stunned > 0 && w.offBalance(p));
  const hp = p.hp;
  w.hit(p, 10, you.x, you.z, 1, {});
  ok(`where a blow does ${FOES.openDamage} times as much`, Math.abs(hp - p.hp - 10 * FOES.openDamage) < 1e-9);
}
{
  const { w } = field(['sky_king']);
  const k = w.list[0];
  ok('a king is thrown off once in a while, not every time', w.stagger(k, 1) && !w.stagger(k, 1) && w.stagger(k, 1, { sure: true }));
}
{
  const { w } = field(['guard']);
  const g = w.list[0];
  for (let i = 0; i < 300 && !(w.shieldUp(g) && g.hp); i++) w.tick(1 / 30, you);
  const hp = g.hp, front = w.hit(g, 5, you.x, you.z, 1, {});
  ok('a shield guard stops a light blow from the front', front.blocked && g.hp === hp);
  ok('and not one from behind', !w.hit(g, 1, g.x * 2 - you.x, g.z * 2 - you.z, 1, {}).blocked && g.hp < hp);
  ok('nor your soldiers\', who keep their own rules', !w.hit(g, 1, you.x, you.z).blocked);
  const was = g.hp;
  ok('a charged blow goes through and takes the shield down', !w.hit(g, 5, you.x, you.z, 1, { charged: true }).blocked && g.hp < was && !w.shieldUp(g));
  g.shieldDown = 0; g.open = 0; g.strike = 0; g.winding = null; g.stunned = 0; g.engaged = true; g.blocks = 0;
  const n = [...Array(5)].findIndex(() => !w.hit(g, 0.1, you.x, you.z, 1, {}).blocked);
  ok(`${FOE_SHIELD.blocks} light blows on it and it drops too`, n === FOE_SHIELD.blocks);
  ok('the ones drawn with a shield are the ones who have one', [...SHIELD_FOES].every((k) => src('render/personPose.js').match(/const SHIELD = of\((.*)\)/)[1].includes(`'${k}'`) && WANDERERS[k]?.hits));
}
{
  const { w } = field(['archer']);
  const a = w.list[0];
  a.x = you.x; a.z = you.z + 3;
  for (let i = 0; i < 30; i++) w.tick(1 / 30, you);
  ok(`an archer with you on top of it steps back (${Math.hypot(a.x - you.x, a.z - you.z).toFixed(1)} blocks after a second)`, Math.hypot(a.x - you.x, a.z - you.z) > 5);
}
{
  const bites = [], rears = [];
  let t = 0;
  const mobs = new Mobs({ world, rand: () => 0.5, cap: 0, onBite: () => bites.push(t), onRear: () => rears.push(t) });
  mobs.list.push(mobs.make(MOBS_BY_ID.get('raptor'), you.x + 4, 5, you.z));
  for (; t < 6; t += 0.05) mobs.tick(0.05, you);
  ok(`a beast rears back before it bites (${bites.length} bites, ${(bites[0] - rears[0]).toFixed(2)} s after)`, bites.length > 1 && bites[0] - rears[0] >= 0.35 && bites[0] - rears[0] < 0.6);
}

// --- on the screen and under the thumb --------------------------------------------------------------------

const ui = src('ui/UIManager.js'), css = src('ui/styles.css'), fight = src('game/GameFight.js'), build = src('game/GameBuild.js');
ok('Guard and the special have a button each, away until there is a use for them', /id="t-guard" hidden/.test(ui) && /id="t-special" hidden/.test(ui) && /guard: fighting && !!this\.shieldWorn\(\)/.test(fight));
ok('the stamina bar is there only in a fight or while it is not full', /id="stamina" hidden/.test(ui) && /on: fighting \|\| \(!!d && !d\.sandbox && f\.stamina < STAMINA\.most - 0\.5\)/.test(fight));
ok('none of it over a panel, the title or your bed', ['at-home', 'panel-open', 'is-sleeping'].every((c) => new RegExp(`body\\.${c} :is\\([^)]*#stamina`).test(css)));
ok('a hold only charges with a foe in front, or one near and no block to dig', /if \(!this\.foeAhead\(\) && !\(this\.nearFoe && !this\.raycast\(\)\)\) return false;/.test(fight)
  && /if \(this\.armsBusy\?\.\(now\) \|\| this\.holdsCharge\?\.\(now\)\) return;\s*if \(now < \(this\.breakRestUntil/.test(build));
ok('on a phone the same finger: held still on a foe it charges', /if \(this\.cb\.onCharge\?\.\(downAt\)\) \{ holding = true;/.test(ui));
ok('the camera is not pushed when less motion is asked for', /export function pushCamera\(blocks\) \{\s*if \(lessMotion\(\)\) return;/.test(fight));
ok('a key each on a computer', ACTIONS.some((a) => a.id === 'guard') && ACTIONS.some((a) => a.id === 'special') && new Set(ACTIONS.map((a) => a.key)).size === ACTIONS.length);
ok('each new sound has a recipe', ['charged', 'heavySwing', 'guard', 'parry', 'guardBreak', 'whirl', 'slam', 'dash', 'windup', 'windupHeavy'].every((s) => ACTION_SOUNDS[s]));
{
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  store.set('voxelgame:controls', JSON.stringify({ keysVersion: 2, keys: { forward: 'KeyQ', back: 'KeyS' } }));
  const keys = loadControls().keys;
  ok(`keys saved before there were these load, and none is on two things (Guard on ${keys.guard})`, keys.forward === 'KeyQ' && keys.special === 'KeyX' && keys.guard !== 'KeyQ' && new Set(Object.values(keys)).size === Object.keys(keys).length);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
