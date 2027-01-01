/** PLAY-40: the last page of the game tells what was done, and what is left. */
import { readFileSync } from 'node:fs';
import { finale } from '../src/duilt/finale.js';
import { TALES } from '../src/config/tales.js';

let failed = 0;
const ok = (what, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${what}`); if (!cond) failed++; };
const world = (over = {}) => ({ otherGod: 'dark', days: 47.2, cube: { beaten: true }, time: { hatched: 1, futureVisited: false }, depths: { cleared: 0 },
  collection: { progress: () => 0.505 }, war: { stage: 'won', settled: false, best: 0 }, ...over });
const names = (f) => f.left.map(([k]) => k).join('|');

const a = finale(world(), { floors: true });
ok('it tells of the god, the dinosaur and the days', /stone god fell/.test(a.lines[0]) && /dinosaur/.test(a.lines[1]) && /48 game days/.test(a.lines[2]));
ok('and what is left: the floors, the Future, the book, the horn', names(a) === 'Floors under the old library|The Future, with the time machine|Collection book|War horn, highest round beaten'
  && a.left[0][1] === 'None cleared' && a.left[2][1] === '50%' && a.left[3][1] === '10');
const b = finale(world({ otherGod: 'white', cube: { stash: true }, time: { hatched: 1, futureVisited: true }, depths: { cleared: 4 }, collection: { progress: () => 1 }, war: { stage: 'peace' } }), { floors: true });
ok('a god robbed is still waiting', /sky god's stash/.test(b.lines[0]) && names(b) === 'The sky god, in his cube|Floors under the old library' && b.left[1][1] === '4 cleared');
ok('a world with no library has no floors', !/Floors/.test(names(finale(world()))));
const ui = readFileSync(new URL('../src/ui/DuiltUI.js', import.meta.url), 'utf8');
ok('the page shows it once every Age is done', /const end = allAges \? finale\(d, \{ floors: !!this\.game\.floorsOpen\?\.\(\) \}\) : null;/.test(ui) && !/nothing further to unlock/.test(ui));

// Nobody tells you the Stone army is coming once you have beaten it.
const won = { age: 12, temple: 5, ring: 'white', war: 'won', freed: 6, settled: false, guardian: true, deep: true };
ok('no tale of forges once the war is won', !TALES.some((t) => /forges are burning|army will come for it/.test(t.line) && t.when(won)));
ok('  and both are told before', TALES.filter((t) => /forges are burning|army will come for it/.test(t.line) && t.when({ ...won, war: 'waiting' })).length === 2);

process.exit(failed ? 1 : 0);
