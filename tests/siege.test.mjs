import { readFileSync } from 'node:fs';
import { World } from '../src/world/World.js';
import { outpostDesign } from '../src/world/cities.js';
import { bodyFits } from '../src/world/Mobs.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { Defenders } from '../src/world/Defenders.js';
import { Siege, clearRoad, muster, wayRound } from '../src/world/Siege.js';
import { Pads } from '../src/duilt/Pads.js';
import { Forts } from '../src/duilt/Forts.js';
import { FORT, GATE, HAUL_DAYS, HAUL_MOST, MEN, garrisonOf } from '../src/config/siege.js';

/** END-2: the siege of a Stone fort. */
let failed = 0;
const ok = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); if (!cond) { failed++; process.exitCode = 1; } };
const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };


/** A flat field with a fort in it, as the world stamps one, and a frame of a siege as Game runs it. */
function field({ units, held = 0, seed = 5, player = null }) {
  const world = new World({ sizeX: 64, sizeZ: 80, height: 48 }), rand = seeded(seed);
  for (let x = 0; x < 64; x++) for (let z = 0; z < 80; z++) world.setBlock(x, 9, z, 3);
  const d = outpostDesign(0.4), fort = { kind: 'outpost', x: 32, z: 24, y: 10, half: d.half, people: d.people };
  for (const [x, y, z, id] of d.blocks) world.setBlock(fort.x + x, fort.y + y, fort.z + z, id);
  const shut = (id) => { for (let x = -1; x <= 1; x++) for (let y = 0; y < 3; y++) world.setBlock(fort.x + x, fort.y + y, fort.z + FORT.wall, id); };
  shut(288);
  const you = { x: 32.5, y: 10, z: 62, hp: 0, hits: 0 }, told = [], arrows = [];
  const defenders = new Defenders({ world, rand });
  defenders.trained = { 7: { roster: [...units], queue: [], since: 0 } };
  const w = new Wanderers({ world, rand, onAttack: (p, hits) => { you.hits += hits; }, foes: () => defenders.sent, onFoe: (p, s, hits) => { arrows.push(p.kind); if (p === siege.captain) for (const o of siege.swept(s)) defenders.hurt(o, Math.ceil(hits / 2)); defenders.hurt(s, hits); } });
  w.populate(fort);
  const siege = new Siege({ world, fort, held, men: muster(defenders.trained), defenders, wanderers: w, rand, on: (what) => { told.push(what); if (what === 'breach') shut(0); } });
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds && siege.stage !== 'won'; t += 1 / 30) {
      player?.(you, siege, w, 1 / 30); each(siege, w);
      siege.tick(1 / 30, you);
      w.tick(1 / 30, you);
      const foes = [...w.list.filter((p) => p.hp != null && !p.dead && !p.held && (p.angry || p.aloft)), ...siege.targets];
      defenders.tick(1 / 30, foes, {
        strike: (e, n, by) => (e.gate ? siege.batter(n, 'soldier') : w.hit(e, n, by.x, by.z)), shot: (e, n, by) => (e.gate ? siege.batter(n, 'soldier') : w.hit(e, n, by.x, by.z)),
        lob: () => siege.batter(1, 'stone'),
      });
    }
  };
  return { world, fort, defenders, w, siege, you, told, run, shut, arrows };
}
const mixed = [...Array(6).fill('swordsman'), ...Array(4).fill('archer'), 'crew', 'shield_guard'];

{ // Who comes.
  { // PLAY-50: two forts, and a pad for home from each
    const pads = new Pads(), yard = (p) => [[106, 206], [906, 206]].some(([x, z]) => p.x === x && p.z === z);
    pads.add(106, 90, 206, yard);
    const second = pads.add(906, 90, 206, yard), home = pads.add(1, 90, 1), home2 = pads.add(3, 90, 1);
    ok('a second fort does not take the pad that waits for your home', !second && home?.x === 106 && home2?.x === 906);
    const late = new Pads(); late.add(1, 90, 1);
    ok('a pad already waiting at home is joined by the fort', late.add(106, 90, 206, yard)?.x === 1);
  }
  { // PLAY-49: on the Stone path the King's thousand fill the ranks, and go in alone if you never built a barracks
    const mixed = muster({ a: { roster: Array(4).fill('swordsman') } }, null, 900), alone = muster({}, null, 900);
    ok('the Stone King\'s warriors make up the rest of the twelve', mixed.length === MEN && mixed.filter((x) => x.of === 'army').length === MEN - 4 && mixed[0].unit === 'swordsman');
    ok('and come alone to somebody without a barracks', alone.length === MEN && alone.every((x) => x.unit === 'warrior' && x.of === 'army') && muster({}, null, 3).length === 3 && !muster({}).length);
  }
  const m = muster({ a: { roster: [...Array(9).fill('archer'), 'crew', 'crew', 'crew'] }, b: { roster: Array(9).fill('swordsman') } });
  const n = (u) => m.filter((x) => x.unit === u).length;
  ok(`the best ${MEN}, with no more than 5 archers and 2 crews`, m.length === MEN && n('archer') <= 5 && n('crew') === 2 && n('swordsman') >= 5);
  ok('each stronger fort has more in it, up to the fifth', garrisonOf(1).guards > garrisonOf(0).guards && garrisonOf(9).captain === garrisonOf(4).captain);
}
{ // The way round.
  const a = wayRound({ x: 6, z: 20 }, { x: -6, z: -6 });
  ok('from outside they go to the gate first', a.x === 0 && a.z > FORT.wall);
  let p = { x: 7, z: 16 }, n = 0;
  const to = { x: -2, z: -6.5 };
  let through = false;
  for (; n < 200 && Math.hypot(p.x - to.x, p.z - to.z) > 0.4; n++) {
    const g = wayRound(p, to), d = Math.hypot(g.x - p.x, g.z - p.z) || 1;
    p = { x: p.x + (g.x - p.x) / d * 0.3, z: p.z + (g.z - p.z) / d * 0.3 };
    if (Math.abs(p.x) < FORT.keep + 0.8 && Math.abs(p.z) < FORT.keep + 0.8) through = true;
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) > 9 && Math.abs(p.z) < 9.4 && Math.abs(p.x) > 9) through = true;
  }
  ok(`and round the keep to its back, never through it (${n} steps)`, n < 200 && !through);
}
{ // One from the horn to the end, with you standing by.
  const f = field({ units: mixed });
  const { siege, w } = f;
  ok('the garrison waits behind a shut gate', w.list.filter((p) => p.held).length === garrisonOf(0).guards && w.list.filter((p) => p.aloft).length === 2);
  ok('each of them with room to stand', w.list.every((p) => p.captive != null || bodyFits(f.world, p.x, p.z, p.y)));
  ok('the captives stay where they were', w.list.filter((p) => p.captive != null).length === 3);
  ok('your men stand behind the ram, on the ground', siege.men.length === 12 && siege.men.every((s) => s.z > f.fort.z + 20 && Math.abs(s.y - 10) < 0.1));
  const z = siege.ram.z;
  f.run(6);
  ok(`they push it (${(z - siege.ram.z).toFixed(1)} blocks in 6 s)`, z - siege.ram.z > 4);
  f.run(60);
  ok(`the towers shot at your men (${f.arrows.length} arrows home)`, f.arrows.includes('archer'));
}
const fighter = () => { let cool = 0; return (you, siege, w, dt) => {
  cool -= dt;
  // With the ram first, a bow for the towers, then in with the men.
  const gate = siege.stage === 'ram' || siege.stage === 'gate';
  const foe = w.list.filter((p) => p.besieged && !p.dead && !p.held && (gate ? p.aloft : !p.aloft)).sort((a, b) => Math.hypot(a.x - you.x, a.z - you.z) - Math.hypot(b.x - you.x, b.z - you.z))[0];
  const to = gate || !foe ? { x: siege.ram.x + 2, z: siege.ram.z + 1 } : siege.way(you, foe.x, foe.z), d = Math.hypot(to.x - you.x, to.z - you.z);
  if (d > (gate ? 0.3 : 1.8)) { you.x += ((to.x - you.x) / d) * 4 * dt; you.z += ((to.z - you.z) / d) * 4 * dt; }
  if (cool > 0) return;
  if (gate && foe) { cool = 1.4; if (siege.rand() < 0.6) w.hit(foe, 6, you.x, you.z); }
  else if (siege.stage === 'gate') { cool = 0.4; siege.batter(9, 'you'); }
  else if (foe && Math.hypot(foe.x - you.x, foe.z - you.z) < 3) { cool = 0.45; w.hit(foe, 9, you.x, you.z, 1, { charged: siege.rand() < 0.3 }); }
}; };
{ // With you in it.
  const f = field({ units: mixed, player: fighter() });
  f.run(300);
  const told = f.told.filter((x) => x !== 'gate');
  ok(`with you beside them it is won (${f.siege.t.toFixed(0)} s, ${f.siege.alive} of 12 left, you took ${f.you.hits})`, f.siege.stage === 'won' && f.siege.t > 30 && f.siege.t < 180);
  ok(`gate, captain, two calls for help, the end (${told.join(' ')})`, told.join() === 'arrived,breach,captain,calls,calls,captainDown,won' || told.join() === 'arrived,breach,captain,calls,calls,won');
  ok('a soldier who fell there is off the roster, and only those', f.defenders.trained[7].roster.length === f.siege.alive);
  f.siege.end();
  ok('and it is all put away: nobody left of either side but the captives', !f.defenders.sent.length && f.w.list.every((p) => p.captive != null) && !f.w.present.has(f.fort));
  f.w.fortHeld = () => true;
  f.w.populate(f.fort);
  ok('your own watch stands there after', f.w.list.filter((p) => p.kind === 'fort_watch').length === 4);
}
{ // Weak men on their own, at a strong fort.
  const f = field({ units: Array(4).fill('warrior'), held: 4 });
  f.run(120);
  ok('four warriors alone do not take the fifth fort', f.siege.stage !== 'won' && f.siege.alive === 0);
  const left = f.siege.left; f.run(15);
  ok('and with nobody at it the ram stands', f.siege.left === left && f.siege.ram.z > f.fort.z + FORT.wall);
}
{ // Small change.
  const f = field({ units: mixed }), p = f.w.list.find((q) => q.held), got = f.w.hit(p, 999, 0, 0);
  ok('a guard of the garrison drops a coin or two and no gold', got.killed && Object.keys(got.drops).join() === 'coin' && got.drops.coin <= 2);
}
{ // Over the wall.
  const f = field({ units: mixed });
  f.you.x = 32.5; f.you.z = 30.5; f.run(0.2);
  ok('climb in and they come for you, gate or no gate', f.told.includes('climbed') && f.w.list.filter((p) => p.besieged && !p.aloft).every((p) => p.angry && !p.held));
}
{ // The gate.
  const f = field({ units: ['swordsman'] });
  ok('your blows break it too', f.siege.batter(GATE.hp, 'you') && f.siege.stage === 'yard' && f.told.includes('breach') && !f.siege.batter(5, 'you'));
}
{ // The road.
  const world = new World({ sizeX: 64, sizeZ: 80, height: 48 }), fort = { x: 32, z: 24, y: 10 };
  for (let x = 0; x < 64; x++) for (let z = 0; z < 80; z++) world.setBlock(x, 9, z, 3);
  const tree = (x, z) => { for (let y = 10; y < 16; y++) world.setBlock(x, y, z, 4); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let y = 15; y < 18; y++) if (!world.getBlock(x + a, y, z + b)) world.setBlock(x + a, y, z + b, 5); };
  const count = (id) => { let n = 0; for (let x = 0; x < 64; x++) for (let z = 0; z < 80; z++) for (let y = 10; y < 20; y++) if (world.getBlock(x, y, z) === id) n++; return n; };
  tree(33, 45); tree(10, 45);
  for (let y = 10; y < 13; y++) world.setBlock(30, y, 40, 4);
  const [wood, leaves] = [count(4), count(5)];
  ok('a tree on the road is felled whole, and only it', clearRoad(world, fort) === 1 && world.getBlock(33, 12, 45) === 0 && world.getBlock(10, 12, 45) === 4 && count(5) === leaves / 2 && count(4) === (wood - 3) / 2 + 3);
  ok('a post without a crown stays', world.getBlock(30, 11, 40) === 4);
}
{ // What you hold.
  const forts = new Forts(), at = { x: 700, z: -40, y: 90 };
  forts.mark(at);
  ok('taken once', forts.take(at, 100) && !forts.take(at, 101) && forts.count === 1 && forts.marked === null && !forts.enough);
  ok('nothing put by at first', !Object.keys(forts.haul(at, 100 + HAUL_DAYS - 0.1)).length);
  const got = forts.haul(at, 100 + HAUL_DAYS * 4), n = Object.values(got).reduce((a, b) => a + b, 0);
  ok(`one of each thing in four turns (${JSON.stringify(got)})`, Object.keys(got).length === 4 && n === 11);
  const day = forts.haul(at, 100 + HAUL_DAYS * 4 + 96);
  ok(`a real day of it is 15 of anything at most (${JSON.stringify(day)})`, Object.values(day).every((k) => k <= 15) && HAUL_MOST * HAUL_DAYS < 96);
  const back = new Forts(); back.loadJSON(JSON.parse(JSON.stringify(forts.toJSON())));
  ok('kept with the world', back.holds(at) && back.nearest(700, 0).d === 40);
  const old = new Forts(); old.loadJSON(undefined, true);
  ok('a world that had raided before keeps its goal', old.enough && old.toJSON().before === true);
  ok('and a new one saves nothing', new Forts().toJSON() === undefined);
}
{ // In the game.
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  ok('the horn asks at a fort before it calls a round', /if \(this\.hornAtFort\(\)\) return;[^\n]*\n  if \(d\.war\.callBack/.test(src('game/GameWar.js')));
  ok('Break on the gate is a blow on it', /if \(this\.hitGate\(hit\)\) return;/.test(src('game/GameBuild.js')));
  ok('your men draw the garrison\'s blows', /defenders\.sent \?\? \[\]/.test(src('Game.js')));
}
process.exit(failed ? 1 : 0);
