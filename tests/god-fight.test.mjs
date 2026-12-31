import { GodFight } from '../src/world/GodFight.js';
import { CubeFloor, fallsAt, standsIn, slabAt, slabMiddle, holds, SLABS } from '../src/world/cubeFloor.js';
import { cubeDesign, cubeSite, slabCells, CUBE_SIZE, GODSTONE } from '../src/world/godCube.js';
import { GOD, MOVES, RING, CHANGE, FALL, HELPERS } from '../src/config/godFight.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { WANDERERS } from '../src/config/wanderers.js';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import * as THREE from 'three';

/** END-1: the god's fight in three stages, and the floor of his cube falling as it goes. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const SITE = { x: 1000, y: 150, z: 2000 };
const at = (x, z, y = 151) => ({ x: SITE.x + x, y, z: SITE.z + z });

function arena(kind = 'dark_god', { seed = 3, stage = 0, x = 50, z = 40 } = {}) {
  const log = [], hits = [];
  const fight = new GodFight({ site: SITE, kind, stage, rand: rng(seed), hurt: (n, how) => hits.push([how, n]), on: (what, d) => log.push([what, d]), call: (n, most) => log.push(['call', { n, most }]), take: (i) => log.push(['take', i]), put: (i) => log.push(['put', i]) });
  const w = new Wanderers({ world: new World({ sizeX: 16, sizeZ: 16, height: 16 }), rand: rng(seed) });
  const god = w.person(kind, SITE.x + x, 151, SITE.z + z, { angry: true, fight, facing: 0 });
  god.hp = fight.high;
  const run = (seconds, you, each = null) => { for (let i = 0; i < seconds * 30; i++) { each?.(i / 30); w.suffer(god, 1 / 30); if (god.open > 0) god.open -= 1 / 30; fight.tick(god, 1 / 30, you); } };
  const said = (what) => log.filter((l) => l[0] === what).length;
  /** Straight into one move, with nothing else ready. */
  const begin = (move, you) => { fight.mood = 'hunt'; fight.rest = 0; fight.helpIn = 99; for (const k in fight.ready) fight.ready[k] = 99; fight.you = you; fight.begin(god, move, you); };
  return { fight, god, w, log, hits, run, said, begin };
}

// --- the floor ---------------------------------------------------------------------------------

{
  const one = fallsAt(1), two = fallsAt(2), all = SLABS * SLABS;
  ok(`the floor falls in two goes: ${one.length} slabs of ${all}, then ${two.length} more`, one.length > all * 0.25 && two.length > all * 0.2 && !one.some((i) => two.includes(i)));
  let way = true;
  for (let z = 1; z < CUBE_SIZE - 1; z++) for (const x of [45, 50, 55]) if (!standsIn(slabAt(x, z), 2)) way = false;
  ok('the way from the entrance to the altar never falls', way);
  ok('nor what holds up a pillar, nor the altar', [...one, ...two].every((i) => !holds(i)));
  const m = slabMiddle(one[0]);
  ok('the furthest out goes first', Math.hypot(m.x - 50, m.z - 50) > 55);
  const took = [], put = [];
  const floor = new CubeFloor({ take: (i) => took.push(i), put: (i) => put.push(i) });
  const i = slabAt(30, 50);
  floor.crack(i, 1, 5);
  ok('a slab cracks before it falls', floor.solid(30, 50) && floor.shaky(i));
  floor.tick(1.1);
  ok('then it is gone', !floor.solid(30, 50) && took.length === 1);
  floor.tick(5.1);
  ok('and one struck in the last stage comes back', floor.solid(30, 50) && put.length === 1);
  floor.crack(i, 0.1, 5);
  floor.tick(0.2, () => true);
  ok('never the one he stands on', floor.solid(30, 50));
  const last = new CubeFloor({ stage: 2 });
  const n = last.nearest(5, 50);
  ok('thrown back up, you land on a slab that holds', last.solid(n.x, n.z) && !holds(slabAt(n.x, n.z)));
  last.mend(3);
  for (let k = 0; k < 40; k++) last.tick(0.1);
  ok('the god beaten, the whole floor is back', last.gone.every((g) => !g));
}
{
  const plan = cubeDesign('dark', { deep: 10, gone: (i) => !standsIn(i, 1) });
  const map = new Map(plan.blocks.map(([x, y, z, id]) => [`${x},${y},${z}`, id]));
  ok('coming back, the floor is as it was then', map.get('5,0,50') === 0 && map.get('5,-1,50') === 0 && map.get('50,0,50') > 0);
  ok('under it a pit with a bottom and walls', map.get('5,-11,50') > 0 && map.get('0,-6,50') > 0);
  ok('the walls stand on', map.get('0,0,50') === GODSTONE && map.get('0,5,50') === GODSTONE);
  const cells = slabCells('dark', slabAt(5, 50));
  ok('a slab put back is the slab that was there', cells.every(([x, y, z, id]) => new Map(cubeDesign('dark').blocks.map(([a, b, c, d]) => [`${a},${b},${c}`, d])).get(`${x},${y},${z}`) === id));
  ok('the pit stops over the ground', cubeSite({ heightAt: () => 100 }, { x: 0, z: 0 }).deep === 20 && cubeSite({ heightAt: () => 140 }, { x: 0, z: 0 }).deep === 6);
}

// --- three stages ---------------------------------------------------------------------------------

{
  const a = arena();
  ok('nothing hurts him while he roars', a.w.hit(a.god, 9, 0, 0).shrugged && a.god.hp === 900);
  a.run(3, at(50, 60)); a.fight.mood = 'hunt';
  ok('then a blow does', (a.w.hit(a.god, 9, 0, 0), a.god.hp === 891));
  a.w.hit(a.god, 5000, 0, 0);
  ok('one great blow never skips a stage', a.god.hp === 600 && !a.god.dead);
  a.run(0.1, at(50, 60));
  ok('a third of his health gone, the second stage begins', a.fight.stage === 1 && a.said('change') === 1);
  a.run(3, at(50, 60));
  ok('he stands in the middle and nothing hurts him', a.fight.mood === 'change' && Math.hypot(a.god.x - SITE.x - 50, a.god.z - SITE.z - 50) < 1 && a.w.hit(a.god, 99, 0, 0).shrugged);
  a.run(CHANGE.lasts, at(50, 60));
  ok(`the rim of the floor has fallen (${a.said('take')} slabs)`, a.said('take') >= fallsAt(1).length && a.fight.mood !== 'change');
  a.god.hp = 300; a.run(0.1, at(50, 60)); a.run(11, at(50, 60));
  ok('and at the last third only the middle and the way through still stand', a.fight.stage === 2 && fallsAt(2).every((i) => a.fight.floor.gone[i]));
  ok('in the last stage he can fall', a.w.hit(a.god, 999, 0, 0).killed && a.god.dead);
}
{
  const a = arena('dark_god', { stage: 1 });
  ok('back from a stage you had reached, he has the health of its start', a.god.hp === 600 && a.fight.high === 600 && !a.fight.floor.solid(5, 50));
  const g = new DuiltGame({ world: new World({ sizeX: 16, sizeZ: 16, height: 16 }), scene: new THREE.Scene(), bus: null });
  g.cube.stage = 2;
  const back = new DuiltGame({ world: new World({ sizeX: 16, sizeZ: 16, height: 16 }), scene: new THREE.Scene(), bus: null });
  back.loadJSON(JSON.parse(JSON.stringify(g.toJSON())));
  ok('and the stage is saved', back.cube.stage === 2);
}

// --- his moves ----------------------------------------------------------------------------------------

{
  const a = arena(), you = at(50, 43);
  a.begin('swing', you); a.run(1, you);
  ok('a swing lands on you in front of him', a.hits.some(([how]) => how === 'swing'));
  const b = arena(), off = at(50, 43);
  b.begin('swing', off); b.run(0.5, off); off.z += 6; b.run(0.6, off);
  ok('step back from it and it does not', !b.hits.length);
}
{
  const a = arena(), you = at(50, 50);
  a.begin('slam', you); a.run(3.5, you);
  ok('the wave of a slam reaches you on the floor', a.hits.filter(([how]) => how === 'ring').length === 1);
  const b = arena(), high = at(50, 50);
  b.begin('slam', high); b.run(3.5, high, () => { const r = b.fight.rings[0]; high.y = r && Math.abs(r.r - 10) < 2 ? 152 : 151; });
  ok('and passes under you when you jump', !b.hits.some(([how]) => how === 'ring'));
  // How long a jump keeps your feet clear, against how long the wave takes to pass.
  const up = (2 * Math.sqrt(8.2 ** 2 - 2 * 26 * RING.over)) / 26, pass = (2 * RING.thick) / RING.speed;
  ok(`an ordinary jump is long enough (${up.toFixed(2)} s over a wave of ${pass.toFixed(2)} s)`, up > pass * 2);
}
{
  const a = arena(), you = at(50, 66);
  a.begin('leap', you); a.run(1.8, you);
  ok('he leaps on you, and it hurts to stand there', a.hits.some(([how]) => how === 'leap') && Math.hypot(a.god.x - you.x, a.god.z - you.z) < 4);
  const b = arena(), gone = at(50, 66);
  b.begin('leap', gone); b.run(0.6, gone); gone.x += 5; b.run(1.2, gone);
  ok('a mark shows where, in time to leave it', !b.hits.some(([how]) => how === 'leap'));
}
{
  // Between him and you, one of his pillars.
  const a = arena('dark_god', { x: 26.5, z: 30 }), you = at(26.5, 48);
  a.god.facing = 0;
  a.begin('charge', you); a.run(2.2, you);
  ok('the stone god charges into a pillar: it falls and he is stunned', a.said('pillar') === 1 && a.fight.mood === 'stun' && a.god.open > 2);
  const hp = a.god.hp; a.w.hit(a.god, 10, 0, 0, 1, { charged: false });
  ok('and every blow then lands harder', hp - a.god.hp > 12);
  const b = arena('dark_god', { x: 50, z: 30 }), in2 = at(50, 42);
  b.begin('charge', in2); b.run(2, in2);
  ok('in his way it hurts', b.hits.some(([how]) => how === 'charge'));
}
{
  const a = arena('white_god'), you = at(50, 56);
  a.begin('orb', you);
  let back = false;
  a.run(6, you, () => { if (!back) back = a.fight.strikeBall(you, Math.atan2(-(a.god.x - you.x), -(a.god.z - you.z))); });
  ok('the sky god\'s light, struck, flies back and stuns him', back && a.said('orbHome') === 1 && !a.hits.length && a.god.hp < 900);
  const b = arena('white_god'), slow = at(50, 56);
  b.begin('orb', slow); b.run(6, slow);
  ok('and left alone it finds you', b.hits.some(([how]) => how === 'orb'));
  const c = arena('white_god'), away = at(50, 56);
  c.begin('orb', away); c.run(3, away);
  ok('looking the other way you do not strike it', !c.fight.strikeBall(away, Math.PI + Math.atan2(-(c.god.x - away.x), -(c.god.z - away.z))));
}
{
  const a = arena('dark_god', { stage: 1 }), you = at(50, 60);
  a.begin('stones', you); a.run(5, you);
  ok(`stones fall on where you stand (${a.said('stone')})`, a.said('stone') === MOVES.stones.count[1] && a.hits.some(([how]) => how === 'stone'));
  const b = arena('dark_god', { stage: 2 }), still = at(50, 58);
  b.begin('lines', still); b.run(1.6, still);
  ok('in the last stage the floor splits towards you', b.said('line') === 5 && b.hits.some(([how]) => how === 'line') && b.fight.mood === 'stun');
  b.run(1, still);
  ok('and slabs under it fall for a while', b.said('take') > 0 && b.fight.floor.coming.length > 0);
}

// --- a whole fight ----------------------------------------------------------------------------------

for (const kind of ['dark_god', 'white_god']) {
  // Somebody who walks towards him, hits when near, and steps out of the marks half the time.
  const a = arena(kind, { seed: 9, z: 16.5 }), you = at(50.5, 95.5), r = rng(5);
  let t = 0, bad = null, next = 0, stuck = 0, dodge = 0;
  a.run(600, you, () => {
    if (a.god.dead) return;
    t += 1 / 30;
    const { fight, god } = a, dx = god.x - you.x, dz = god.z - you.z, d = Math.hypot(dx, dz) || 1;
    const mark = fight.drops.find((s) => Math.hypot(you.x - s.x, you.z - s.z) < s.r + 0.3);
    let vx = d > 3.4 ? dx / d : 0, vz = d > 3.4 ? dz / d : 0;
    if (mark) { const m = Math.hypot(you.x - mark.x, you.z - mark.z) || 1; vx = (you.x - mark.x) / m || 1; vz = (you.z - mark.z) / m; }
    const nx = you.x + vx * 4.3 / 30, nz = you.z + vz * 4.3 / 30;
    if (fight.floor.solid(nx - SITE.x, nz - SITE.z)) { you.x = nx; you.z = nz; }
    if (!fight.floor.solid(you.x - SITE.x, you.z - SITE.z)) { const n = fight.floor.nearest(you.x - SITE.x, you.z - SITE.z); you.x = SITE.x + n.x; you.z = SITE.z + n.z; a.hits.push(['fell', FALL.hurts]); }
    fight.strikeBall(you, Math.atan2(-dx, -dz) + (r() - 0.5));
    if (d < 6 && t > next && fight.mood !== 'air') { next = t + 0.45; a.w.hit(god, 9, you.x, you.z, 1, { charged: false }); }
    const l = { x: god.x - SITE.x, z: god.z - SITE.z };
    if (fight.mood !== 'air' && !fight.floor.solid(l.x, l.z)) bad = `${fight.mood} over a hole at ${l.x.toFixed(1)},${l.z.toFixed(1)}`;
    stuck = fight.mood === 'hunt' && fight.rest === 0 && d > 14 ? stuck + 1 / 30 : 0;
    dodge = Math.max(dodge, stuck);
  });
  const took = a.hits.reduce((n, h) => n + h[1], 0), kinds = new Set(a.hits.map((h) => h[0]));
  console.log(`  ${kind}: ${t.toFixed(0)} s, ${a.hits.length} blows, ${took} half hearts`, [...kinds].join(' '));
  ok(`${kind}: a whole fight ends, in ${Math.round(t)} seconds`, a.god.dead && t > 50 && t < 300);
  ok(`${kind}: he is never over a hole (${bad ?? 'fine'})`, !bad);
  ok(`${kind}: nor left standing with nothing to do (${dodge.toFixed(1)} s)`, dodge < 9);
  ok(`${kind}: he used everything he has`, ['slam', 'land', 'stone', 'line', kind === 'dark_god' ? 'charge' : 'orb'].every((k) => a.said(k)));
  ok(`${kind}: and called his helpers, a few at a time`, a.said('call') >= 3 && a.log.filter((l) => l[0] === 'call').every((l) => l[1].most <= Math.max(...HELPERS.most)));
}
{ // With only one kind of move ready he uses it twice running. He had none to choose, and the game stopped.
  const a = arena(), you = at(50, 46);
  a.fight.mood = 'hunt'; a.fight.rest = 0; a.fight.last = 'slam';
  for (const k in a.fight.ready) a.fight.ready[k] = k === 'slam' ? 0 : 99;
  a.run(0.2, you);
  ok('one move left to choose, he takes it', a.fight.mood === 'slam');
}
ok('he is nearly three times your height', GOD.size * WANDERERS.dark_god.tall > 5);

{ // What you left where you fell is beside the way in when you come back: the floor there may be gone.
  const { bringGraves } = await import('../src/game/GameGod.js');
  const chest = (n) => ({ grave: true, inventory: n }), d = { chests: new Map([['1010,151,2050', chest(1)], ['1090,151,2010', chest(2)], ['5,60,5', chest(3)], ['1050,154,2008', { found: 'god_stash' }]]) };
  const put = bringGraves(d, SITE);
  ok('two chests brought, one elsewhere and the stash left alone', put.length === 2 && d.chests.size === 4 && d.chests.has('5,60,5') && d.chests.has('1050,154,2008'));
  ok('they stand on floor that never falls, clear of the way out', put.every((c) => standsIn(slabAt(c.x - SITE.x, c.z - SITE.z), 2) && Math.abs(c.x - SITE.x - 50) > 1 && d.chests.get(`${c.x},${c.y},${c.z}`)?.grave));
  bringGraves(d, SITE);
  ok('and stay there the next time', d.chests.size === 4);
}

process.exit(f ? 1 : 0);
