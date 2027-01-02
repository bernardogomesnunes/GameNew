// LAUNCH-29, 30, 31: the Sky path's captives, peace and the Sky King's visit.
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { World } from '../src/world/World.js';
import { ChunkGen } from '../src/world/ChunkGen.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { War } from '../src/duilt/War.js';
import { SkyPath, peacePrice, CAPTIVES_WANTED, HEIRLOOM_REWARD, STAY_GIFT, VISIT_AFTER, VISIT_AGAIN } from '../src/duilt/SkyPath.js';
import { outpostDesign } from '../src/world/cities.js';
import { landmarksFor } from '../src/world/landmarks.js';
import { ageOf, ageIntro, ageName, goalLabel } from '../src/config/ages.js';
import { achievementsForAge } from '../src/config/achievements.js';
import { endingFor, LORE, loreKnowledge } from '../src/config/lore.js';
import { ENDINGS } from '../src/ui/StoryText.js';
import { ART } from '../src/ui/Story.js';
import { ITEMS_BY_ID, ITEMS } from '../src/config/items.js';
import { TALES } from '../src/config/tales.js';
import { NEWS, WANDERERS } from '../src/config/wanderers.js';
import { MOMENTS } from '../src/config/moments.js';
import { personModel } from '../src/render/SettlerView.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const mk = (age = 10, ring = 'white') => {
  const events = [];
  const g = new DuiltGame({ world: new World({ sizeX: 32, sizeZ: 32, height: 32 }), scene: new THREE.Scene(), bus: { emit: (t, p) => events.push([t, p]), on() {} } });
  g.territory.setAge(age); g.ring = ring;
  return { g, events };
};
const again = (g) => { const b = mk().g; b.loadJSON(JSON.parse(JSON.stringify(g.toJSON()))); return b; };
const fort = { kind: 'outpost', x: 700, z: -40 };

// --- the fort -------------------------------------------------------------------------------
{
  const d = outpostDesign(0.4);
  const held = d.people.filter((p) => p.kind === 'captive');
  ok('three captives in every fort', held.length === CAPTIVES_WANTED && held.map((p) => p.captive).join() === '0,1,2');
  let none = 0;
  for (let seed = 1; seed <= 40; seed++) if (!landmarksFor(new ChunkGen({ seed })).some((l) => l.kind === 'outpost')) none++;
  ok(`a fort in every world (${none} of 40 without)`, none === 0);

  const world = new World({ sizeX: 160, sizeZ: 160, height: 32 });
  for (let x = 0; x < 160; x++) for (let z = 0; z < 160; z++) world.setBlock(x, 0, z, 3);
  const lm = { kind: 'outpost', x: 40, z: 40, y: 1, half: d.half, people: d.people };
  for (const [x, y, z, id] of d.blocks) world.setBlock(lm.x + x, lm.y + y, lm.z + z, id);
  const w = new Wanderers({ world, rand: () => 0.4 });
  w.landmarks = [];
  w.populate(lm);
  const all = w.list.filter((p) => p.kind === 'captive');
  ok('they stand in the stockade, and nobody can strike them', all.length === 3 && w.hit(all[0], 5, 0, 0) === null);
  const at = { x: 60, y: 1, z: 60 };
  for (let i = 0; i < 100; i++) w.tick(0.1, at);
  ok('  held: they do not walk off', all.every((p) => Math.hypot(p.x - p.home.x, p.z - p.home.z) < 0.2));
  w.anger(lm);
  ok('the guards are angry, the captives are not', w.list.filter((p) => p.kind === 'guard').every((p) => p.angry) && all.every((p) => !p.angry));
  for (const p of w.list) if (p.kind === 'guard') p.dead = true;
  for (const p of all) {
    w.release(p);
    let out = false;
    for (let i = 0; i < 250 && !out; i++) { w.tick(0.1, at); out = p.z > lm.z + 10; }
    ok(`captive ${p.captive} runs out through the gate`, out);
  }
  for (let i = 0; i < 400; i++) w.tick(0.1, at);
  ok('  and is gone', !w.list.some((p) => p.kind === 'captive'));
  const w2 = new Wanderers({ world, rand: () => 0.4 });
  w2.captiveFreed = (_, i) => i < 2;
  w2.populate(lm);
  ok('come back later: the ones you freed are not there again', w2.list.filter((p) => p.kind === 'captive').length === 1);
}

// --- freeing, the heirloom and Age 11 ---------------------------------------------------------
{
  const { g } = mk(11);
  const goal = (id) => g.ageGoals().find((x) => x.id === id);
  ok('Age 11 reads as a rescue on the Sky path', ageName(11, 'white') === 'Rescue' && ageName(11, 'black') === 'Conquest' && /Free them/.test(ageIntro(11, 'white')) && !/Free them/.test(ageIntro(11, 'black')));
  ok('  its goals too', /Free the captives of 2 Stone forts/.test(goal('second_people').label) && /heirloom home/.test(goal('city_treasure').label) && goal('second_people').progress === '0/2');
  ok('  and on their cards', achievementsForAge(11).filter((a) => a.nameFor(g) !== a.nameFor({ ring: 'black' })).length === 2
    && achievementsForAge(11).filter((a) => a.descriptionFor(g) !== a.descriptionFor({ ring: 'black' })).length === 2);
  ok('  the Stone path still raids', ageOf(11).goals.every((x) => goalLabel(x, 'black') === (x.dark ?? x.label) && goalLabel(x, 'black') !== x.sky)
    && goalLabel(ageOf(11).goals[0], 'black') === 'Win back 2 forts for the Stone King');
  ok('in Age 11 the next fort is marked by the sieges, not by the war', !g.fortDue());
  ok('freed once each', g.skyPath.free(fort, 0) && !g.skyPath.free(fort, 0) && g.skyPath.free(fort, 1));
  ok('two are not enough', !goal('second_people').done && !g.skyPath.carrying && g.returnHeirloom() === null);
  g.skyPath.free(fort, 2);
  ok('three are one fort, and they send an heirloom', goal('second_people').progress === '1/2' && !goal('second_people').done && g.skyPath.carrying === 1 && !goal('city_treasure').done && !g.fortDue());
  const got = g.returnHeirloom();
  ok('home again: paid once', JSON.stringify(got) === JSON.stringify(HEIRLOOM_REWARD) && goal('city_treasure').done && g.returnHeirloom() === null);
  for (const i of [0, 1, 2]) g.skyPath.free({ ...fort, x: fort.x + 900 }, i);
  ok('three more at the next fort finish the goal', goal('second_people').done && g.skyPath.carrying === 1);
  const b = again(g);
  ok('saved', b.skyPath.freed.size === 6 && b.skyPath.returned === 1 && b.skyPath.isFree(fort, 2));
  const raider = mk(11).g; raider.raid({ kind: 'city', x: 1, z: 2 }); raider.raid({ kind: 'tribe', x: 3, z: 4 });
  const older = (w) => { const j = JSON.parse(JSON.stringify(w.toJSON())); delete j.forts; const n = mk(11).g; n.loadJSON(j); return n; };
  const freer = mk(11).g; for (const i of [0, 1, 2]) freer.skyPath.free(fort, i);
  ok('a save from before the sieges with a fort\'s captives free has the goal', older(freer).ageGoals().find((x) => x.id === 'second_people').done);
  ok('a world that raided before keeps its goals', older(raider).ageGoals().slice(0, 2).every((x) => x.done) && !raider.fortDue());
  ok('the Stone path is never sent to a fort', !mk(11, 'black').g.fortDue());
}

// --- peace -----------------------------------------------------------------------------------------
{
  ok('peace costs less for each round beaten', peacePrice(1) === 60 && peacePrice(5) === 44 && peacePrice(10) === 24 && peacePrice(99) === 20);
  const { g, events } = mk();
  g.declareWar();
  ok('at war: no talk yet', g.war.atWar && !g.canParley() && !g.makePeace().ok);
  for (let i = 0; i < 3; i++) g.skyPath.free(fort, i);
  ok('captives freed: the King will talk', g.canParley());
  const poor = g.makePeace();
  ok('not without the gold, and nothing is taken', !poor.ok && /60 gold/.test(poor.reason) && g.war.atWar);
  g.collect({ gold: 64 });
  ok('paid: the war is over', g.makePeace().ok && g.inventory.countOf('gold') === 4 && g.war.stage === 'won' && g.war.settled && !g.war.atWar);
  ok('  no more talk, no more rounds, and a horn calls nobody', !g.canParley() && !g.makePeace().ok && g.war.tick(999) === null && !g.war.callBack(1));
  ok('  Age 10\'s war goal is met, and the god\'s cube opens', g.ageGoals().find((x) => x.id === 'war').done && g.cubeRefuses() === null);
  ok('  with an ending of its own', endingFor(g) === 'peace' && g.endWhitePath() && events.some(([t]) => t === 'duilt:won'));
  const b = again(g);
  ok('  saved as a peace', b.war.settled && b.war.stage === 'won' && endingFor(b) === 'peace');
  const beaten = new War(); beaten.loadJSON({ stage: 'won', round: 10 });
  ok('a war won before today is still a war won', !beaten.settled && beaten.callBack(1));
  const w = new Wanderers({ world: new World({ sizeX: 32, sizeZ: 32, height: 32 }), kingdomHostile: (p) => p?.landmark?.kind !== 'kingdom' });
  ok('guards ask where they stand: the King\'s let you through, a fort\'s do not',
    !w.hostileOf({ kind: 'guard', landmark: { kind: 'kingdom' } }) && w.hostileOf({ kind: 'guard', landmark: { kind: 'outpost' } }));
}

// --- the Sky King ----------------------------------------------------------------------------------
{
  const { g } = mk();
  g.days = 20;
  ok('not while the war is on', !g.skyVisitDue() && g.skyPath.due == null);
  g.war.stage = 'won';
  ok('half a day after it', !g.skyVisitDue() && (g.days += VISIT_AFTER, g.skyVisitDue()));
  g.skyPath.later(g.days);
  ok('left without an answer, he comes again', !g.skyVisitDue() && (g.days += VISIT_AGAIN, g.skyVisitDue()));
  ok('never on the Stone path, or with the sky down', (g.ring = 'black', !g.skyVisitDue()) && (g.ring = 'white', g.skyFallen = true, !g.skyVisitDue()));
  g.skyFallen = false;
  const back = again(g);
  ok('stay: his gift, once', back.answerSkyKing('stayed').ok && Object.entries(STAY_GIFT).every(([id, n]) => ITEMS_BY_ID.has(id) && back.inventory.countOf(id) === n) && !back.answerSkyKing('stayed').ok && !back.skyVisitDue());
  const full = again(g); for (let i = 0; i < 200; i++) full.inventory.add('dirt', 500);
  ok('a full bag: he waits', !full.answerSkyKing('stayed').ok && full.skyPath.answer === null);
  const up = again(g);
  up.world.gen = new ChunkGen({ seed: 7 });
  ok('return: the island is land you can build on', !up.territory.held?.length && up.answerSkyKing('returned').ok && up.territory.held.length === 1 && up.territory.contains(up.territory.held[0].x, up.territory.held[0].z));
  ok('  and stays so when loaded', again(up).skyPath.answer === 'returned');
  ok('  without the kingdom having fallen', !up.skyFallen && endingFor(up) === 'white');
}

// --- told ------------------------------------------------------------------------------------------
{
  ok('a story for each, with pictures that exist', ['peace', 'returned', 'stayed'].every((k) => ENDINGS[k].length >= 3 && ENDINGS[k].every((s) => ART[s.art] && s.text.length <= 190)));
  const { g } = mk();
  const page = (id) => LORE.find((p) => p.id === id);
  ok('two lore pages, locked until you know', !page('captives').known(loreKnowledge(g)) && !page('answer').known(loreKnowledge(g)));
  g.skyPath.free(fort, 0); g.skyPath.answer = 'stayed';
  ok('  then open', page('captives').known(loreKnowledge(g)) && /down here/.test(page('answer').text(loreKnowledge(g))));
  ok('the visitors are drawn, and cannot be struck', personModel({ kind: 'sky_visitor' }, 'wanderers') === 'sky_king' && personModel({ kind: 'sky_escort' }, 'wanderers') === 'royal_guard'
    && ['sky_visitor', 'sky_escort', 'captive'].every((k) => WANDERERS[k].hp == null));
}

// --- LAUNCH-32: the sides are named after sky and stone ---------------------------------------------
{
  const said = [...ITEMS.map((i) => `${i.name} ${i.madeBy ?? ''}`), ...TALES.map((t) => `${t.line} ${t.hint}`), ...LORE.map((p) => p.title), ...Object.values(MOMENTS).map((m) => `${m.title} ${m.text}`),
    ...Object.values(ENDINGS).flat().map((s) => s.text), ...Object.values(NEWS.king).flat(), ...ageOf(10).goals.map((x) => x.label)];
  const old = said.filter((s) => /\b(white|black|dark) (ring|god|sanctuary|path|army|guardian)\b/i.test(s));
  ok('no text calls a side white or dark', old.length === 0 || console.log(old));
  const ui = ['../src/Game.js', '../src/game/GameWar.js', '../src/ui/DuiltUI.js', '../src/ui/UIManager.js'].map((p) => readFileSync(new URL(p, import.meta.url), 'utf8')).join('\n');
  ok('  nor the messages on screen', !/\b(White|Black) (Ring|Sanctuary)\b|\b(white|dark) (god|path)\b/.test(ui));
}

process.exit(f ? 1 : 0);
