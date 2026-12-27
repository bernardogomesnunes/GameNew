// LAUNCH-39: one event in each Age inside the border.
import * as THREE from 'three';
import { World } from '../src/world/World.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { AGE_EVENTS, EVENT_AFTER, EVENT_AGAIN, RAIN_SECONDS } from '../src/config/ageEvents.js';
import { AgeEvents, billFor } from '../src/duilt/AgeEvents.js';
import { unlockAge } from '../src/duilt/Asks.js';
import { ITEMS_BY_ID } from '../src/config/items.js';
import { WAR_AGE } from '../src/config/ages.js';
import { Inventory } from '../src/items/Inventory.js';
import { pickAmbience } from '../src/audio/soundscape.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const mk = (age = 2, opts = {}) => {
  const events = [];
  const g = new DuiltGame({ world: new World({ sizeX: 32, sizeZ: 32, height: 32 }), scene: new THREE.Scene(), bus: { emit: (t, p) => events.push([t, p]), on() {} }, ...opts });
  g.territory.setAge(age);
  return { g, events };
};

ok('one in each Age from 2 to the last before the war', AGE_EVENTS.map((e) => e.age).join() === Array.from({ length: WAR_AGE - 2 }, (_, i) => i + 2).join());
ok('storms, visitors and feasts', ['storm', 'visitor', 'feast'].every((k) => AGE_EVENTS.filter((e) => e.kind === k).length >= 2));
for (const e of AGE_EVENTS) {
  const answers = [e.yes, e.no].filter(Boolean);
  ok(`${e.id}: two answers with words, or a storm that asks nothing`, answers.length === 2 ? answers.every((a) => a.label && a.say && a.label.length <= 25) : e.kind === 'storm' && !answers.length);
  ok(`${e.id}: real things, and one answer that costs nothing`, answers.every((a) => [...Object.keys(a.cost ?? {}), ...Object.keys(a.gives ?? {})].every((id) => id === 'food' || ITEMS_BY_ID.has(id))) && (!e.no || !e.no.cost));
  ok(`${e.id}: it asks for nothing you can't have by then`, answers.every((a) => Object.keys(a.cost ?? {}).every((id) => id === 'food' || id === 'coin' || unlockAge(id) <= e.age)));
}

// --- when ---------------------------------------------------------------------
{
  const a = new AgeEvents();
  ok('not as the Age begins', a.next(3, 10) === null && a.next(3, 10 + EVENT_AFTER - 0.01) === null);
  ok('a while in, it comes', a.next(3, 10 + EVENT_AFTER)?.id === 'pedlar');
  a.later(20);
  ok('closed, it comes again a little later', a.next(3, 20) === null && a.next(3, 20 + EVENT_AGAIN)?.id === 'pedlar');
  a.finish('pedlar');
  ok('answered, it does not', a.next(3, 99) === null);
  ok('the next Age starts its own wait', a.next(4, 100) === null && a.next(4, 100 + EVENT_AFTER)?.id === 'falling_star');
  const b = new AgeEvents(); b.loadJSON(JSON.parse(JSON.stringify(a.toJSON())));
  ok('saved with the world', b.done.join() === 'pedlar' && b.next(4, 101)?.id === 'falling_star');
  ok('Age 1 and the war Age have none', new AgeEvents().next(1, 99) === null && (() => { const c = new AgeEvents(); c.next(WAR_AGE, 0); return c.next(WAR_AGE, 99) === null; })());
  a.startRain(); a.tick(RAIN_SECONDS - 1);
  ok('the rain stops by itself', a.rain > 0 && (a.tick(5), a.rain === 0));
}

// --- answers --------------------------------------------------------------------
{
  const inv = new Inventory({ slots: 8 });
  inv.add('cooked_meat', 2); inv.add('apple', 2);
  ok('food is any food, the plainest first', JSON.stringify(billFor({ food: 3 }, inv)) === JSON.stringify({ apple: 2, cooked_meat: 1 }));
  ok('too little is no bill at all', billFor({ food: 5 }, inv) === null && billFor({ coin: 1 }, inv) === null && JSON.stringify(billFor(undefined, inv)) === '{}');
}
{
  const { g, events } = mk(3);
  g.days = 5; g.ageEventDue(); g.days = 6;
  const e = g.ageEventDue();
  ok('due in the game', e?.id === 'pedlar');
  const no = g.answerAgeEvent(e, e.yes);
  ok('without the food: refused, and it still stands', !no.ok && g.ageEventDue() === e && !g.canAnswer(e.yes));
  g.ageEvents.later(g.days - 1, true);
  const quiet = g.ageEventDue();
  g.inventory.add('apple', 3);
  ok('said yes to with an empty bag, it waits until you carry the food', quiet === null && g.ageEventDue() === e);
  const yes = g.answerAgeEvent(e, e.yes);
  ok('with it: the food goes, the seeds come', yes.ok && g.inventory.countOf('apple') === 0 && g.inventory.countOf('seeds_carrot') === 3 && g.inventory.countOf('seeds_cabbage') === 2);
  ok('told to the rest of the game, once', events.filter(([t]) => t === 'duilt:ageEvent').length === 1 && g.ageEventDue() === null);
}
{
  const { g } = mk(5);
  g.settlers.people.push({ id: 1, name: 'Ada', mood: 60 }, { id: 2, name: 'Bo', mood: 95 });
  const e = AGE_EVENTS.find((x) => x.id === 'harvest_feast');
  g.inventory.add('apple', 8);
  g.answerAgeEvent(e, e.yes);
  ok('a feast lifts everybody, to 100 at the most', g.settlers.people[0].mood === 80 && g.settlers.people[1].mood === 100);
}
{
  const { g } = mk(2);
  const at = Date.now();
  g.crops.plant(3, 5, 3, 'carrot', at);
  const before = g.crops.planted.get('3,5,3').at;
  g.answerAgeEvent(AGE_EVENTS[0], null);
  ok('the first rain grows what is planted', g.crops.planted.get('3,5,3').at < before);
}
ok('never in Creative', (() => { const { g } = mk(3, { sandbox: true }); g.days = 5; g.ageEventDue(); g.days = 9; return g.ageEventDue() === null; })());
{
  const dry = pickAmbience({ day: 1 }), wet = pickAmbience({ day: 1, rain: 1 });
  ok('rain is heard, and the birds stop', dry.beds.rain === 0 && wet.beds.rain > 0.5 && dry.calls.birds > 0 && wet.calls.birds === 0);
}
console.log(f ? `${f} FAILED` : 'ALL PASS');
process.exit(f ? 1 : 0);
