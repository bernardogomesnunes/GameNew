import { readFileSync } from 'node:fs';
import { guideStep, felled } from '../src/duilt/guide.js';
import { sayTooFar } from '../src/game/GameBuild.js';
import { DEFAULT_CONTROLS } from '../src/config/controls.js';
import { AGES } from '../src/config/ages.js';

/** LAUNCH-1, 15, 16, 17: the first five minutes are taught on the play screen. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const settlement = (over = {}) => {
  const bag = {}, seen = new Set();
  return {
    age: 1, dayTime: 0.4, firsts: new Set(), bag, seen,
    inventory: { countOf: (id) => bag[id] ?? 0 },
    noted: (id) => seen.has(id),
    structures: { countOf: () => 0 },
    ageGoals: () => [],
    give(id, n) { bag[id] = (bag[id] ?? 0) + n; seen.add(id); },
    ...over,
  };
};

// --- Age 1, a step at a time ----------------------------------------------------
const d = settlement();
const at = (o) => guideStep(d, o)?.id;
ok('first it says how to walk', at() === 'walk' && /stick/.test(guideStep(d, { touch: true }).text) && /W, A, S/.test(guideStep(d).text));
d.firsts.add('walked');
ok('then how to break a tree', at() === 'wood');
d.give('white_wood', 1);
ok('any tree is a first tree, birch too', felled(d) && at() === 'logs' && /oak/.test(guideStep(d).text));
d.give('wood', 1);
const logs = guideStep(d);
ok(`then how many logs are left (${logs.have} of ${logs.need})`, logs.id === 'logs' && logs.have === 1 && logs.need === 3);
d.give('wood', 2);
ok('then stone', at() === 'stone' && guideStep(d).need === 4);
d.give('stone', 4);
ok('then where to make the pickaxe', at() === 'pickaxe' && /Bench/.test(guideStep(d, { touch: true }).text));
d.give('pickaxe', 1);
ok('then the bucket, and what to do with it once held', at() === 'water'
  && /Pick the bucket/.test(guideStep(d).text) && /Aim at water/.test(guideStep(d, { selected: 'bucket' }).text));
d.give('water', 1);
ok('then nothing, with every goal done', at() === undefined);
ok('Age 1 counts a birch as its first tree as well', AGES[0].goals.find((g) => g.id === 'wood').test({ noted: (id) => id === 'white_wood' }));

// --- after that -------------------------------------------------------------------
const two = settlement({ age: 2, ageGoals: () => [{ id: 'a', label: 'Done', done: true }, { id: 'b', label: 'Raise a storehouse — your bag is not big enough', done: false, progress: '2/5' }] });
const g = guideStep(two);
ok('from Age 2 it is the first goal still open, without its explanation', g.text === 'Raise a storehouse' && g.have === 2 && g.need === 5);
const night = settlement({ age: 2, dayTime: 0.95, structures: { countOf: (id) => (id === 'house' ? 1 : 0) } });
ok('at night, with a house, it says how to sleep', guideStep(night, { touch: true })?.id === 'sleep');
night.firsts.add('slept');
ok('  until you have slept once', guideStep(night, { touch: true })?.id !== 'sleep');
const third = (over = {}) => settlement({ age: 3, ageGoals: () => [{ id: 'b', label: 'Open a quarry', done: false }], ...over });
ok('PLAY-35: in Age 3 with no sword, the afternoon asks for one', guideStep(third({ dayTime: 0.6 })).id === 'sword' && guideStep(third({ dayTime: 0.4 })).id === 'goal:3:b');
{ const armed = third({ dayTime: 0.6 }); armed.give('sword_stone', 1); ok('  until you have made one', guideStep(armed).id === 'goal:3:b'); }
const idle = (built, builds = []) => settlement({ age: 3, settlers: { people: [{}] }, jobs: { builds }, structures: { countOf: (id) => (id === 'work_hall' ? built : 0) }, ageGoals: () => [{ id: 'b', label: 'Open a quarry', done: false }] });
ok('villagers and no Work Hall: it asks for one, because nobody works without it', guideStep(idle(0)).id === 'work_hall');
ok('  until it stands or is going up', guideStep(idle(1)).id === 'goal:3:b' && guideStep(idle(0, [{ type: 'work_hall' }])).id === 'goal:3:b');
ok('nothing in Creative, nothing without a settlement', guideStep(settlement({ sandbox: true })) === null && guideStep(null) === null);

// PLAY-39: the last wait of the game says how long it is.
const egg = (hatchIn, held = []) => settlement({ age: 12, hatchIn: () => hatchIn, inventory: { countOf: (id) => (held.includes(id) ? 1 : 0) }, ageGoals: () => [{ id: 'hatch', label: 'Hatch a dinosaur from an egg', done: false }] });
ok('with no egg it asks for one', guideStep(egg(null)).id === 'goal:12:hatch');
ok('  with one in the bag, to set it down', guideStep(egg(null, ['egg_trike'])).id === 'lay');
ok('  and then how many minutes it has left', guideStep(egg(1.5)).text === 'Your egg hatches in about 23 min' && guideStep(egg(0)).text === 'Your egg hatches in about 1 min');

// --- too far ----------------------------------------------------------------------
const said = [];
const game = {
  selectedItemId: 'axe', far: { x: 12, y: 1, z: 0, block: 4 },
  raycast(reach) { return reach > 7 ? this.far : null; },
  player: { eyePosition: () => ({ x: 0.5, y: 1.5, z: 0.5 }) },
  ui: { toast: (t) => said.push(t) },
};
ok('a block out of reach says so', sayTooFar.call(game, 1000) && /12 blocks away/.test(said[0].body) && /reach 7/.test(said[0].body));
ok('  once in a while, not on every swing', !sayTooFar.call(game, 2000) && sayTooFar.call(game, 8000));
game.far = null; game.tooFarUntil = 0;
ok('  and nothing when there is only sky', !sayTooFar.call(game, 1000));
game.far = { x: 12, y: 1, z: 0, block: 11 };
ok('  or water', !sayTooFar.call(game, 1000));

// --- wired in ---------------------------------------------------------------------
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const duilt = read('../src/ui/DuiltUI.js'), css = read('../src/ui/styles.css');
ok('it is drawn on the play screen, and a tap opens Goals', /id="goal-line"/.test(duilt) && /openPanel\('panel-stats'\)/.test(duilt) && /renderGoalLine\(\)/.test(read('../src/Game.js')));
ok('it can be turned off', DEFAULT_CONTROLS.goalLine === 'on' && /data-seg="goalLine"/.test(read('../src/ui/UIManager.js')));
ok('the pickaxe leads the bench until you have one', /const lesson = d\.age === 1 && !d\.sandbox && !d\.noted\('pickaxe'\) \? 'pickaxe' : null/.test(duilt));
ok('the pixel font\'s "fi", which reads as an A, is off', /font-variant-ligatures: no-common-ligatures/.test(css));

console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
