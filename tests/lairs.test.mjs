import { readFileSync } from 'node:fs';
import { ChunkGen } from '../src/world/ChunkGen.js';
import { DEPTHS, insideBy, galleryAt } from '../src/world/theDeep.js';
import { townSite } from '../src/world/townSite.js';
import { lairOf, lairPlaces, lairsNear } from '../src/world/lairs.js';
import { Ear, Lairs } from '../src/duilt/Lairs.js';
import { BEAST, CRYSTALS, EAR, WHOLE_AFTER } from '../src/config/lairs.js';
import { Mobs } from '../src/world/Mobs.js';
import { MOBS_BY_ID, mobsForBiome } from '../src/config/mobs.js';
import { bed, isAwake } from '../src/world/CaveBeast.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { ACTION_SOUNDS } from '../src/audio/soundscape.js';
import { PlayerController } from '../src/player/PlayerController.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';

/** AGE-7. The plan the owner chose: "Cave beasts guarding Sunstone, which took 44 minutes to find". */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- where they are ---------------------------------------------------------------------------------
{
  let all = 0, sun = 0, inside = true, kinds = true, towns = true;
  for (const seed of [3, 77, 4242, 90125]) {
    const gen = new ChunkGen({ seed, depths: DEPTHS });
    const ring = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) { const l = lairOf(gen, i, j); if (l) ring.push(l); }
    all += ring.length; sun += ring.filter((l) => l.kind === 'sun').length;
    if (new Set(ring.map((l) => l.kind)).size < 2) kinds = false;
    for (const l of ring) {
      const g = galleryAt(gen, l.gx, l.gz), at = lairPlaces(gen, l);
      if (!at.length || at.some((p) => insideBy(gen, g, p.x, p.z) < 6)) inside = false;
    }
    for (let i = -8; i <= 8; i += 4) for (let j = -8; j <= 8; j += 4) if (townSite(gen, i, j) && lairOf(gen, i, j)) towns = false;
    ok(`seed ${seed}: the same lairs each time, none under your own land`, lairOf(gen, 0, 0) === null && lairsNear(gen, gen.biomes.centreX, gen.biomes.centreZ, 260).length === ring.length);
  }
  ok(`nearly every cave round yours has one (${all} of 32), and Sunstone in about half (${sun})`, all >= 28 && sun >= 13 && kinds);
  ok('each has places by the wall to lie, inside the cave', inside);
  ok('none sleeps in a goblin town', towns);
  const old = new ChunkGen({ seed: 3 });
  ok('a world without the caves has none', lairOf(old, 1, 1) === null && !lairsNear(old, 0, 0).length);
}

// --- its ear ----------------------------------------------------------------------------------------
{
  const calm = () => 0.999, run = (how, dist, seconds, ear = new Ear(calm)) => { for (let t = 0; t < seconds; t += 1 / 60) if (ear.tick(1 / 60, how, dist) === 'woke') return t; return null; };
  const quiet = () => { const e = new Ear(calm); e.stirIn = 1e9; return e; };
  ok('sneaking right up to it never wakes it', run('sneak', 2, 60, quiet()) === null);
  const walked = run('walk', 3, 60, quiet()), ran = run('run', 3, 60, quiet());
  ok(`walking about beside it wakes it in ${walked?.toFixed(1)} s, running in ${ran?.toFixed(1)} s`, walked > 4 && walked < 7 && ran > 1.2 && ran < 2.5);
  ok('from further off it hears nothing', run('run', EAR.near + 1, 60, quiet()) === null);
  const e = quiet();
  ok('two crystals in a row are safe, a third at once is not', !e.hears(EAR.taken) && !e.hears(EAR.taken) && e.hears(EAR.taken));
  const w = quiet(); w.hears(EAR.taken); w.hears(EAR.taken); run('still', 2, 12, w);
  ok('stand still 12 seconds and the third is safe too', !w.hears(EAR.taken));
  const s = new Ear(calm); let stirs = 0, woke = false;
  for (let t = 0; t < 60; t += 1 / 60) { const r = s.tick(1 / 60, s.stirring > 0 && EAR.stir - s.stirring > EAR.notice * 0.8 ? 'still' : 'sneak', 2); if (r === 'stirs') stirs++; if (r === 'woke') woke = true; }
  ok(`it stirs now and then (${stirs} times a minute); stop when it does and it sleeps on`, stirs >= 3 && stirs <= 7 && !woke);
  const b = new Ear(calm); let at = null;
  for (let t = 0; t < 60 && at == null; t += 1 / 60) if (b.tick(1 / 60, 'sneak', 2) === 'woke') at = t;
  ok('keep creeping while it stirs and it wakes', at != null && at < 40);
}

// --- what is left in a lair -------------------------------------------------------------------------
{
  const l = new Lairs(), lair = { key: '1,1', gx: 1, gz: 1, kind: 'sun' }, at = { x: 10.5, y: 20, z: 4.5 };
  ok(`${CRYSTALS} crystals, enough for one ring`, l.crystals(lair, at, 5, 0).length === CRYSTALS && RECIPES.find((r) => r.output?.id === 'ring_white').inputs.sunstone === CRYSTALS);
  l.take('1,1', 1, 4); l.beat('1,1', 5);
  l.spots.set('1,1', at);
  const again = new Lairs(); again.loadJSON(JSON.parse(JSON.stringify(l.toJSON())));
  ok('what is gone stays gone through a save', again.crystals(lair, at, 5, 6).map((c) => c.i).join() === '0,2' && again.state('1,1', 6).beaten && again.spots.get('1,1').y === 20);
  ok(`whole again ${WHOLE_AFTER} days on`, again.crystals(lair, at, 5, 4 + WHOLE_AFTER).length === CRYSTALS && !again.state('1,1', 4 + WHOLE_AFTER).beaten);
  for (const bad of [null, 7, { spots: [[1, 2]], left: 'x' }, { left: [['a', 'b']] }]) again.loadJSON(bad);
  ok('a broken save is an empty one', again.spots.size === 0 && again.left.size === 0);
}

// --- the fight --------------------------------------------------------------------------------------
/** A flat cave floor at 20 with a wall at x = 30. */
const world = {
  endless: true, height: 64, gen: {}, hasChunk: () => true,
  getBlock: (x, y, z) => (y < 20 || x >= 30 ? 3 : 0), // eslint-disable-line no-unused-vars
  collisionBoxAt(x, y, z) { return this.getBlock(x, y, z) ? { minX: x, maxX: x + 1, minY: y, maxY: y + 1, minZ: z, maxZ: z + 1 } : null; },
};
const make = (you) => {
  const did = [], bites = [], mobs = new Mobs({ world, rand: () => 0.5, cap: 0, onBite: (m, n) => bites.push(n), onRear: (m, b) => did.push(b.heavy ? 'heavy' : 'light') });
  mobs.onBeast = (m, w) => did.push(w);
  const m = bed(mobs.make(MOBS_BY_ID.get('sunback'), 10.5, 20, 10.5), { x: 10.5, y: 20, z: 10.5 });
  m.lair = '1,1'; mobs.list.push(m);
  const run = (seconds, each = null) => { for (let t = 0; t < seconds; t += 1 / 60) { each?.(t); mobs.tick(1 / 60, you); } };
  return { mobs, m, did, bites, run, you };
};
{
  const g = make({ x: 14, y: 20, z: 10.5 });
  g.run(20);
  ok('it sleeps till something wakes it', g.m.mood === 'sleep' && !g.bites.length && !g.m.chasing);
  const { killed } = g.mobs.hit(g.m, 6, 14, 10.5);
  ok('a blow in its sleep counts three times, and wakes it', !killed && Math.abs(160 - g.m.hp - 18) < 1e-9 && isAwake(g.m) && g.did.includes('roar'));
  g.run(BEAST.rouse + 0.1);
  const hp = g.m.hp;
  g.mobs.hit(g.m, 10, 14, 10.5);
  ok('awake, its hide stops most of a blow', Math.abs(hp - g.m.hp - 3.5) < 1e-9);
  g.run(8);
  ok(`stand there and it hits you (${g.bites.join(', ')}), each blow shown first`, g.bites.length >= 2 && g.bites.length <= 6 && g.did.filter((w) => w === 'light' || w === 'heavy').length >= g.bites.length);
}
{
  // Eight blocks off, the wall behind you; you step aside as it comes.
  const g = make({ x: 21, y: 20, z: 10.5 });
  g.m.chargeIn = 0;
  g.mobs.hit(g.m, 1, 21, 10.5); g.m.chargeIn = 0;
  let stunned = 0;
  g.run(7, () => { if (g.m.mood === 'run') g.you.z = 16; if (g.m.mood === 'stun') stunned = Math.max(stunned, g.m.t); });
  ok(`it charges; step aside and it runs into the rock and stands ${stunned.toFixed(1)} s`, g.did.includes('charge') && g.did.includes('crash') && stunned > 2 && !g.bites.includes(BEAST.charge.hurts));
  g.m.mood = 'stun'; g.m.t = 2;
  const hp = g.m.hp;
  g.mobs.hit(g.m, 10, 21, 16);
  ok('stunned, every blow lands and more', Math.abs(hp - g.m.hp - 14) < 1e-9);
  g.mobs.onBite = (m) => { m.biteIn = 1.6; };
  g.m.mood = 'hunt'; g.m.swipeIn = 0; g.you.x = g.m.x - 2; g.you.z = g.m.z;
  let threw = false;
  g.run(2, () => { if (g.m.mood === 'stun' && g.m.t > 1) threw = true; });
  ok('a shield raised in time throws it off balance', threw);
}
{
  const g = make({ x: 14, y: 20, z: 10.5 });
  g.mobs.hit(g.m, 20, 14, 10.5);
  g.run(2);
  g.you.x = -60;
  g.run(30);
  ok('get away and it goes back to its nest, healed', g.m.mood === 'sleep' && g.m.hp === 160 && Math.hypot(g.m.x - 10.5, g.m.z - 10.5) < 0.7);
  g.you.x = 14; g.you.y = 27;
  g.mobs.hit(g.m, 5, 14, 10.5);
  g.run(24);
  ok('up a pillar you cannot whittle it down: it leaves you there and heals', g.m.mood === 'sleep' && g.m.hp === 160);
  g.m.mood = 'stun'; g.m.t = 5;
  let r = null, n = 0; while (!r?.killed && n++ < 99) r = g.mobs.hit(g.m, 12, 14, 10.5);
  ok('beaten, it leaves two claws, hide and meat', r.killed && r.drops.beast_claw === 2 && r.drops.hide >= 2 && r.drops.raw_meat >= 3 && g.did.includes('fell'));
  // Somebody with an iron sword who hits only its open moments, two stuns of 2.8 s and what gets through between.
  const dps = 6 * 2.6, open = BEAST.stun * dps * BEAST.open, shut = dps * BEAST.hide;
  const seconds = 160 / ((open + 5 * shut * 0.5) / (BEAST.stun + BEAST.charge.every));
  ok(`about ${seconds.toFixed(0)} seconds of fighting with an iron sword`, seconds > 14 && seconds < 45);
}
ok('no country has them wild', !['plains', 'forest', 'mountains'].some((b) => mobsForBiome(b).some((m) => m.lair)));

// --- the claws --------------------------------------------------------------------------------------
{
  globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
  const cam = { rotation: { order: '', set() {} }, position: { set() {}, copy() {} }, near: 0.2, updateProjectionMatrix() {} };
  const wall = { ...world, isCollidable(x, y, z) { return !!this.getBlock(x, y, z); }, getBlock: (x, y) => (y < 20 || (x >= 30 && y < 29) ? 3 : 0) };
  const climb = (claws, seconds, set) => {
    const p = new PlayerController(wall, cam, { x: 28.5, y: 20, z: 5.5 });
    p.syncCamera = () => {}; p.canCling = () => claws; p.yaw = -Math.PI / 2; // looking along +x
    const tops = [];
    for (let t = 0; t < seconds; t += 1 / 60) { set(p, t); p.update(1 / 60); tops.push(p.position.y); }
    return { p, top: Math.max(...tops) };
  };
  const ahead = (p) => { p.externalMove = { x: 0, z: 1 }; };
  const bare = climb(false, 6, ahead), up = climb(true, 6, ahead);
  ok(`with claws you go up a wall of 9 and over the top (${up.top.toFixed(1)}); without, you stand under it`, bare.top < 20.1 && up.p.position.y === 29 && up.p.position.x > 30.5);
  let hung = null;
  const hang = climb(true, 5, (p, t) => { p.externalMove = { x: 0, z: t < 1.6 ? 1 : 0 }; p.sneakHeld = t >= 1.6; if (t > 1.7 && hung == null) hung = p.position.y; });
  ok('Sneak hangs you where you are', hung > 22 && Math.abs(hang.p.position.y - hung) < 0.01);
  const down = climb(true, 6, (p, t) => { p.externalMove = { x: 0, z: t < 1.6 ? 1 : -1 }; p.sneakHeld = t >= 1.6; });
  ok('pull back and you come down softly', down.p.position.y === 20 && !(down.p.takeLanding() > 3));
  const by = climb(true, 2, (p) => { p.position.x = 29.69; p.externalMove = { x: 1, z: 0.1 }; });
  ok('walking along a wall is not climbing it', by.top < 20.1);
}
ok('two beasts make a pair of claws, at Age 7', (() => { const r = RECIPES.find((x) => x.id === 'climbing_claws'); return r.age === 7 && r.inputs.beast_claw === 4 && ITEMS_BY_ID.get('climbing_claws').wears === 'offhand'; })());
ok('it snores, sniffs, roars and gallops', ['snore', 'sniff', 'roar', 'gallop', 'crystal'].every((s) => ACTION_SOUNDS[s]));
ok('its lair is saved with the world', /lairs: this\.lairs\.toJSON\(\)/.test(readFileSync(new URL('../src/duilt/DuiltGame.js', import.meta.url), 'utf8')) && !!DuiltGame);
if (f) { console.log(`${f} failed`); process.exit(1); }
