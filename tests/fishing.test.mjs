import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { ChunkGen, WORLD_HEIGHT } from '../src/world/ChunkGen.js';
import { BIOMES } from '../src/config/biomes.js';
import { WATER, AIR, BLOCKS_BY_ID } from '../src/config/blocks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { FISH, FISH_BY_ID, FISH_SHAPES, WATERS, waterOf, bitesNow, fishFor, sizeOf, meatOf, kgText, givesOf, GIANTS, ALL_FISH, FISH_REWARDS, giantOf, giantChance, RODS } from '../src/config/fish.js';
import { Angling, Fight, FishBook, FIGHTS, MOVES, BITE, WARN, SLACK, FLIGHT } from '../src/duilt/Fishing.js';
import { castSpot, isPond, POND } from '../src/game/GameFishing.js';
import { fishPieces } from '../src/render/FishingView.js';
import { boxesFor } from '../src/world/propShapes.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';

/**
 * FISH-1. Owner, 30 December: "it needs to be special, I would like something
 * realistic while keeping the pixelated elements ... something that does not
 * take much effort to do, but it's challenging enough to keep users hooked".
 */

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// --- the kinds ------------------------------------------------------------------------------------

ok(`${FISH.length} kinds, each with its own id and name`, FISH.length >= 15 && new Set(FISH.map((k) => k.id)).size === FISH.length && new Set(FISH.map((k) => k.name)).size === FISH.length);
ok('each has a drawing, a fight and real waters', FISH.every((k) => FISH_SHAPES[k.shape] && FIGHTS[k.fight] && k.where.every((w) => w === 'any' || WATERS[w])));
ok('each has a colour for every letter it is drawn in', FISH.every((k) => FISH_SHAPES[k.shape].every((row) => [...row].every((ch) => ch === '.' || k.colours[ch === 'f' ? 'F' : ch] != null))));
ok('every land of the game has a water of its own', BIOMES.every((b) => WATERS[waterOf({ biome: b.id })]));
{
  const lonely = [];
  for (const water of Object.keys(WATERS)) for (const night of [false, true]) for (const rain of [false, true]) if (!FISH.some((k) => bitesNow(k, { water, night, rain }))) lonely.push([water, night, rain]);
  ok('something bites in every water, day and night, wet and dry', lonely.length === 0);
}
{
  const rand = rng(5), seen = new Set();
  for (const water of Object.keys(WATERS)) for (const night of [false, true]) for (const rain of [false, true]) for (let i = 0; i < 400; i++) seen.add(fishFor({ water, night, rain }, rand).id);
  ok(`every kind can be caught somewhere (${seen.size})`, seen.size === FISH.length);
  ok('a Rain Dancer comes only in the rain', !bitesNow(FISH_BY_ID.get('rain_dancer'), { water: 'meadow' }) && bitesNow(FISH_BY_ID.get('rain_dancer'), { water: 'meadow', rain: true }));
  ok('and in a cave it is always night', bitesNow(FISH_BY_ID.get('lanternfish'), { water: 'cave', night: false }));
  let small = 0, off = 0;
  for (let i = 0; i < 2000; i++) for (const k of [FISH[3]]) { const s = sizeOf(k, rand); if (s.kg < k.kg[0] || s.kg > k.kg[1]) off++; if (s.kg < (k.kg[0] + k.kg[1]) / 2) small++; }
  ok('sizes stay between lightest and heaviest, and most are small', off === 0 && small > 1300 && small < 1900);
  ok('a minnow gives 1 Raw Fish, the heaviest here 5', meatOf(0.1) === 1 && meatOf(60) === 5);
  ok('weights read well', kgText(0.05) === '0.05 kg' && kgText(3.24) === '3.2 kg' && kgText(41.7) === '42 kg');
}
{
  const [tail, middle, head] = fishPieces(FISH[0]);
  const box = new THREE.Box3();
  for (const p of [tail, middle, head]) { p.geometry.computeBoundingBox(); const b = p.geometry.boundingBox.clone(); b.min.x += p.joint; b.max.x += p.joint; box.union(b); }
  ok('a fish is drawn a block long, its middle at 0', Math.abs(box.min.x + 0.5) < 0.01 && Math.abs(box.max.x - 0.5) < 0.01 && Math.abs(box.min.z + box.max.z) < 0.01);
}

// --- one cast -------------------------------------------------------------------------------------

const until = (a, said, most = 40) => { for (let t = 0; t < most; t += 1 / 60) { const s = a.step(1 / 60); if (s === said) return t; } return null; };
{
  const a = new Angling({ water: 'meadow' }, { rand: rng(1) });
  ok('the float lands', Math.abs(until(a, 'plop') - FLIGHT) < 0.05);
  const near = until(a, 'near'), bite = until(a, 'bite');
  ok(`a fish comes (${near.toFixed(1)} s) and bites (${bite.toFixed(1)} s)`, near < 6 && bite < 6);
  ok('a tap then sets the hook', a.strike() === 'hooked' && a.phase === 'fight' && !!a.fight);
}
{
  const a = new Angling({ water: 'meadow' }, { rand: rng(2) });
  until(a, 'near');
  ok('a tap too soon scares it, and another comes', a.strike() === 'scared' && a.phase === 'wait' && until(a, 'near') != null);
  until(a, 'bite');
  const t = until(a, 'missed');
  ok('a bite not answered in a second is missed, and another comes', Math.abs(t - BITE) < 0.05 && until(a, 'near') != null);
  const b = new Angling({ water: 'meadow' }, { rand: rng(3) });
  until(b, 'plop');
  ok('with nothing there a tap brings the line in', b.strike() === 'in' && b.over === 'in');
}
{
  let slow = 0;
  for (let s = 1; s <= 60; s++) { const a = new Angling({ water: 'meadow' }, { rand: rng(s) }); until(a, 'plop'); let t = 0; while (a.phase !== 'bite') { a.step(1 / 60); t += 1 / 60; } slow = Math.max(slow, t); }
  ok(`from the float landing to the bite is never over 12 s (${slow.toFixed(1)})`, slow < 12);
}

// --- the fight ------------------------------------------------------------------------------------

/** Somebody who reels in the calm, lets go at a run `late` seconds after it starts, and eases off at `ease`. */
const fight = (kind, seed, { late = 0.3, ease = 0.7, how = null } = {}) => {
  const rand = rng(seed), F = new Fight(kind, { rand, size: 0.3 });
  let t = 0, last = 'calm', since = 9, reel = false;
  while (!F.over && t < 120) {
    if (F.move !== last) { last = F.move; since = 0; }
    since += 1 / 60;
    if (since > late) reel = F.move === 'calm' || F.move === 'sulk' ? (F.tension < 0.3 ? true : F.tension > ease ? false : reel) : false;
    F.step(1 / 60, how == null ? reel : how);
    t += 1 / 60;
  }
  return { over: F.over, t };
};
{
  const rows = FISH.map((k) => { const all = Array.from({ length: 80 }, (_, i) => fight(k, i + 1)); const won = all.filter((r) => r.over === 'caught'); return { k, share: won.length / 80, t: won.reduce((n, r) => n + r.t, 0) / won.length }; });
  ok('somebody quick lands nine in ten of every kind', rows.every((r) => r.share >= 0.9));
  ok(`it takes 3 to 35 s (${rows.map((r) => r.t.toFixed(0)).join(' ')})`, rows.every((r) => r.t > 3 && r.t < 35));
  ok('holding all the way snaps every line', FISH.every((k) => Array.from({ length: 20 }, (_, i) => fight(k, i, { how: true })).every((r) => r.over === 'snapped')));
  ok('and never reeling loses every fish', FISH.every((k) => Array.from({ length: 20 }, (_, i) => fight(k, i, { how: false })).every((r) => r.over === 'shaken' && r.t >= SLACK)));
  ok('a run is shown before it comes', WARN >= 0.35 && Object.values(FIGHTS).every((s) => s.moves.every((m) => MOVES[m])));
}

// --- the water ------------------------------------------------------------------------------------

{
  const world = new World({ sizeX: 48, sizeZ: 48, height: 32 });
  for (let x = 0; x < 48; x++) for (let z = 0; z < 48; z++) for (let y = 0; y < 10; y++) world.setBlock(x, y, z, 1);
  const pour = (x0, z0, w, d) => { for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) world.setBlock(x, 9, z, WATER); };
  pour(10, 10, 6, 6); pour(30, 30, 2, 2);
  ok('36 cells of water are a pond, a poured bucket or four is not', isPond(world, 12, 9, 12) && !isPond(world, 30, 9, 30) && POND === 24);
  const eye = new THREE.Vector3(8.5, 11.6, 12.5), down = new THREE.Vector3(1, -0.55, 0).normalize(), flat = new THREE.Vector3(1, 0, 0), back = new THREE.Vector3(-1, 0, 0);
  ok('a cast lands where you look', castSpot(world, eye, down)?.y === 9);
  ok('or in the water ahead of you, looking over it', !!castSpot(world, eye, flat));
  ok('and nowhere with your back to it', castSpot(world, eye, back) === null);
  for (let y = 10; y < 14; y++) for (let z = 8; z < 18; z++) world.setBlock(9, y, z, 3);
  ok('nor through a wall', castSpot(world, eye, flat) === null && AIR === 0);
}
{
  let ponds = 0;
  const seeds = [1, 2, 77, 4242, 90211, 71823];
  for (const seed of seeds) {
    const gen = new ChunkGen({ seed, height: WORLD_HEIGHT, depths: 7, land: 4 }), world = new World({ gen, height: WORLD_HEIGHT });
    let found = false;
    for (let r = 4; r < 40 && !found; r++) for (let a = 0; a < 48 && !found; a++) {
      const x = Math.round(Math.cos(a / 48 * Math.PI * 2) * r), z = Math.round(Math.sin(a / 48 * Math.PI * 2) * r), top = gen.waterLevelAt(x, z);
      if (top > gen.heightAt(x, z)) for (const y of [top, top - 1]) if (world.getBlock(x, y, z) === WATER && isPond(world, x, y, z)) found = true;
    }
    if (found) ponds++;
  }
  ok(`a new world has fishing water within 40 blocks of the start (${ponds} of ${seeds.length})`, ponds === seeds.length);
}

// --- what comes of it -----------------------------------------------------------------------------

{
  const b = new FishBook();
  ok('the first of a kind is new, a heavier one is a record', b.note('cork_carp', 3).first && !b.note('cork_carp', 2).best && b.note('cork_carp', 5).best);
  const c = new FishBook(); c.loadJSON(JSON.parse(JSON.stringify(b.toJSON())));
  ok('and the book is kept', c.caught === 3 && c.kinds.get('cork_carp').kg === 5);
  c.loadJSON([['no_such_fish', 1, 1], ['cork_carp', 'x', 2], null].filter(Boolean));
  ok('a page nobody can read is left out', c.caught === 0);
  c.loadJSON(undefined);
  ok('an older world has an empty one', c.caught === 0 && c.toJSON() === undefined);
  const d = new DuiltGame({ scene: new THREE.Scene(), bus: { on() {}, emit() {} }, world: new World({ sizeX: 16, sizeZ: 16, height: 32 }) });
  d.fish.note('mist_trout', 1.2);
  ok('it is saved with the world', JSON.stringify(d.toJSON().fish) === '{"kinds":[["mist_trout",1,1.2]]}');
  c.loadJSON([['cork_carp', 3, 5]]);
  ok('the first saves with fish in them still open', c.caught === 3);
}

// --- FISH-2 ---------------------------------------------------------------------------------------

{
  ok(`${GIANTS.length} giants, one to a country`, GIANTS.length === 7 && Object.keys(WATERS).every((w) => w === 'past' || GIANTS.filter((g) => g.where.includes(w)).length === 1));
  ok('each is heavier than any other fish of its waters', GIANTS.every((g) => FISH.filter((k) => k.where.some((w) => g.where.includes(w))).every((k) => k.kg[1] < g.kg[1])));
  ok('its drawing has a colour for every letter', GIANTS.every((g) => FISH_SHAPES[g.shape].every((row) => [...row].every((ch) => ch === '.' || g.colours[ch === 'f' ? 'F' : ch] != null))));
  const b = new FishBook(), rand = rng(9), here = { water: 'golden' };
  ok('no giant without a Bone Hook', Array.from({ length: 300 }, () => b.picker(false)(here, rand)).every((k) => !k.giant));
  for (let i = 0; i < 25; i++) b.note('cork_carp', 2, 'golden');
  ok('after 25 catches in its country it is certain', giantChance(25) === 1 && b.picker(true)(here, rand).id === 'old_barrel' && !b.picker(true)({ water: 'misty' }, () => 0.5).giant);
  b.note('old_barrel', 60, 'golden');
  ok('and then the wait begins again', b.since.get('old_barrel') === 0);
  const c = new FishBook(); c.loadJSON(JSON.parse(JSON.stringify(b.toJSON())));
  ok('the wait is kept with the world', c.since.get('old_barrel') === 0 && c.kinds.size === 2);
  const e = new FishBook(); let coins = 0, times = 0;
  for (const k of ALL_FISH) { e.note(k.id, 1); for (const r of e.due()) { coins += r.coins; times++; } }
  ok(`a full book pays every reward once (${coins} coins)`, times === FISH_REWARDS.length && e.due().length === 0 && FISH_REWARDS.at(-1).at === ALL_FISH.length);
  const again = new FishBook(); again.loadJSON(JSON.parse(JSON.stringify(e.toJSON())));
  ok('and not again after a load', again.due().length === 0);
  ok('every fish gives bones and scales, and a giant its trophy', ALL_FISH.every((k) => { const g = Object.fromEntries(givesOf(k, k.kg[1])); return g.raw_fish && g.fish_bone && g.fish_scale && !!k.giant === !!g[k.trophy]; }));
  ok('every trophy is a thing you can hang', GIANTS.every((g) => { const it = ITEMS_BY_ID.get(g.trophy), b2 = BLOCKS_BY_ID.get(it?.block); return b2?.panel && b2.shape === g.trophy && boxesFor(g.trophy).length > 10; }));
  const rows = GIANTS.map((k) => { const all = Array.from({ length: 60 }, (_, i) => fight(k, i + 1)); return { share: all.filter((r) => r.over === 'caught').length / 60, t: Math.max(...all.map((r) => r.t)) }; });
  ok(`somebody quick lands a giant 7 times in 10 or more (${rows.map((r) => Math.round(r.share * 100)).join(' ')})`, rows.every((r) => r.share >= 0.7));
  const hold = (line) => { const F = new Fight(GIANTS[0], { rand: rng(3), size: 0.5, line }); let t = 0; while (!F.over) { F.step(1 / 60, true); t += 1 / 60; } return t; };
  ok('a Long Rod holds longer against a run, and casts further', hold(RODS.long_rod.line) >= hold(1) && RODS.long_rod.cast > RODS.fishing_rod.cast);
}
{
  const d = new DuiltGame({ scene: new THREE.Scene(), bus: { on() {}, emit() {} }, world: new World({ sizeX: 16, sizeZ: 16, height: 32 }) }), w = d.world;
  d.inventory.add('bone_meal', 3); d.days = 10;
  d.crops.plant(2, 5, 2, 'carrot', Date.now());
  const was = d.crops.planted.get('2,5,2').at;
  ok('Bone Meal takes a crop on by a stage', d.feedBones(w, 2, 5, 2)?.ok && d.inventory.countOf('bone_meal') === 2 && (!d.crops.planted.get('2,5,2') || d.crops.planted.get('2,5,2').at < was));
  d.saplings.plant(4, 5, 4, 10);
  ok('and a sapling by a day', d.feedBones(w, 4, 5, 4)?.ok && d.saplings.get(4, 5, 4).at === 9 && d.inventory.countOf('bone_meal') === 1);
  ok('on bare ground it is not spent', d.feedBones(w, 7, 5, 7) === null && d.inventory.countOf('bone_meal') === 1);
}
{
  const by = (id) => RECIPES.find((r) => r.id === id);
  ok('the rod is made at a workbench in Age 5', by('fishing_rod')?.station === 'workbench' && by('fishing_rod').age === 5);
  ok('raw fish cooks in the Cauldron, and a Fisherman\'s Stew fills nearly the whole bar', by('cooked_fish')?.station === 'cauldron' && ITEMS_BY_ID.get('fishermans_stew').feeds >= 85);
}

if (f) { console.error(`${f} failed`); process.exit(1); }
