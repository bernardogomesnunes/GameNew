// PLAY-47: the Sky King's fight in his throne room (world/KingFight.js). Run: node tests/king-fight.test.mjs
import { readFileSync } from 'node:fs';
import { KingFight } from '../src/world/KingFight.js';
import { KING, HALL, KING_TIPS } from '../src/config/kingFight.js';
import { skyFor } from '../src/world/skyKingdom.js';
import { ChunkGen } from '../src/world/ChunkGen.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { guardianEnemy } from '../src/game/GameWar.js';

let failed = 0, count = 0;
const ok = (name, yes, said = '') => { count++; if (!yes) failed++; console.log(`${yes ? 'PASS' : 'FAIL'} ${name}${yes || said === '' ? '' : ` (${said})`}`); };
const roller = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// The hall he fights in is the hall the palace has.
const s = skyFor(new ChunkGen({ seed: 7 })), at = new Map();
for (const list of s.byChunk.values()) for (const [x, y, z, id] of list) at.set(`${x},${y},${z}`, id);
const site = { x: s.palace.minX + 1, y: s.y - 1, z: s.palace.minZ + 1 }, cell = (x, y, z) => at.get(`${site.x + x},${site.y + y},${site.z + z}`) ?? 0;
ok('the hall is as wide and as long as the palace is inside', s.palace.maxX - s.palace.minX - 1 === HALL.wide && s.palace.maxZ - s.palace.minZ - 1 === HALL.long);
ok('every pillar he can run into is one that stands there, floor to roof', HALL.posts.every(([x, z]) => Array.from({ length: HALL.tall }, (_, i) => cell(x, i + 1, z)).every((id) => id === 166)));
ok('the step before his throne is where he takes it to be', cell(HALL.dais.x0, 1, HALL.dais.z0) > 0 && cell(HALL.dais.x1 - 1, 1, HALL.dais.z0) > 0 && !cell(HALL.dais.x0 - 1, 1, HALL.dais.z0) && !cell(HALL.dais.x1, 1, HALL.dais.z0));
ok('the door is three wide and four tall, in the wall across from the throne', [-1, 0, 1].every((x) => [1, 2, 3, 4].every((y) => !cell(HALL.wide / 2 - 0.5 + x, y, -1))) && cell(HALL.wide / 2 - 0.5, 5, -1) > 0);

const told = {}, hurts = {};
const f = new KingFight({ site, rand: roller(5), hurt: (h, how) => { hurts[how] = (hurts[how] ?? 0) + 1; }, on: (w, d) => { (told[w] ??= []).push(d); } });
const king = { x: s.king.x, y: s.y + 1, z: s.king.z, hp: f.max, facing: Math.PI, stunned: 0 }, you = { x: site.x + 12.5, y: s.y, z: site.z + 4 };
const stuck = [], low = [];
let t = 0;
const play = (seconds, each = () => {}) => {
  for (const end = t + seconds; t < end; t += 0.05) {
    you.x = site.x + 12.5 + Math.sin(t * 0.4) * 9; you.z = site.z + 10 + Math.cos(t * 0.4) * 7;
    king.stunned = Math.max(0, king.stunned - 0.05); king.open = Math.max(0, (king.open ?? 0) - 0.05);
    f.tick(king, 0.05, you);
    const l = f.local(king.x, king.z);
    if (l.x < 0.5 || l.z < 0.5 || l.x > HALL.wide - 0.5 || l.z > HALL.long - 0.5) stuck.push([l.x, l.z]);
    if (king.y < s.y + f.lift(king.x, king.z) - 0.01 || king.y > s.y + 6) low.push(king.y);
    each();
  }
};
ok('nothing hurts him before he is up', f.safe && f.takes(king, 50) === 0);
play(4);
ok('he comes off his throne in one leap, down into the hall', told.leap?.length === 1 && told.land?.length === 1 && f.local(king.x, king.z).z < HALL.dais.z0);
play(50);
ok('he charges, and a pillar stops him', told.charge?.length > 1 && told.pillar?.length >= 1, JSON.stringify(Object.fromEntries(Object.entries(told).map(([k, v]) => [k, v.length]))));
ok('a pillar down stays down', f.pillars.size === told.pillar.length);
ok('at first no light falls and no lines are drawn', !told.stone && !told.lines && f.stage === 0);
const until = (stage, hp) => { king.hp = hp; for (let i = 0; i < 400 && f.stage < stage; i++) play(0.05); };
until(1, f.max * 0.6); play(25);
ok('with a third of his health gone the light comes down', f.stage === 1 && told.stone?.length > 2 && !told.lines);
until(2, f.max * 0.3); play(30);
ok('with two thirds gone he draws lines over the floor', f.stage === 2 && told.lines?.length >= 1 && told.angry.length === 2);
ok('he never leaves his hall, nor goes through its floor or its roof', !stuck.length && !low.length, JSON.stringify([stuck[0], low[0]]));
ok('he hits somebody who does not look out', Object.values(hurts).reduce((a, b) => a + b, 0) > 6, JSON.stringify(hurts));
ok('something to do about every part of it', KING_TIPS.length === 3);
f.mood = 'hunt';
ok('your blow counts, and no other does', f.takes(king, 12) === 12 && f.takes(king, 12, false) === 0);

// Before the doors are shut nothing kills him, and nobody but you goes for him.
const w = new Wanderers({ world: { getBlock: () => 0, isSolidAt: () => false, collisionBoxAt: () => null, hasChunk: () => true }, rand: roller(3), skyHostile: () => true });
const man = w.person('sky_king', 0, 0, 0, {});
w.list.push(man); man.spare = true;
ok('no blow ends it before it has begun', !w.hit(man, 500, 1, 0).killed && man.hp === 1);
ok('your beast leaves him to you', !guardianEnemy.call({ wanderers: w }, man) && guardianEnemy.call({ wanderers: w }, w.person('royal_guard', 0, 0, 0, {})));
let fell = 0; w.onSkyKing = () => { fell++; }; man.spare = false; man.hp = 1; man.burning = 3; man.burnTick = 0;
ok('burnt down, his kingdom falls with him', w.suffer(man, 0.1) && fell === 1);
const war = readFileSync(new URL('../src/game/GameWar.js', import.meta.url), 'utf8'), game = readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8');
ok('the army, your soldiers, dinosaurs and dragons leave him to you', (war.match(/kind !== 'sky_king'/g) ?? []).length === 3 && (game.match(/e\.kind !== 'sky_king'/g) ?? []).length === 2);
ok('he is no longer over before you strike: six times the health, and stronger for every part', KING.hp >= 400);

console.log(failed ? `\n${failed} of ${count} failed` : `\nall ${count} passed`);
process.exit(failed ? 1 : 0);
