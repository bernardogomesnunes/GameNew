import { QUESTS } from './quests.js';
import { MOMENTS } from './moments.js';
import { MOBS } from './mobs.js';
import { WANTED } from './board.js';
import { TRADERS } from './traders.js';
import { TABLETS } from './tablets.js';

/**
 * Secrets: achievements you don't see coming. Asked for as part of the story
 * work: "hidden achievements for exploring". They sit in their own band at
 * the bottom of the Goals tab as a hint and a question mark until they're
 * done, and they're never one of an age's goals — no border waits on one,
 * and they're not in any age's count.
 *
 * Every one reads what's already true of your world (where you've been, what
 * you've hunted, who you've bought from), so none can be missed by doing it
 * at the wrong moment.
 *
 *   hint    what the locked card says
 *   check   ({ duilt }) => done — `duilt` is the live settlement, or null
 *   count   the same, as [how many, of how many], for the locked card (LAUNCH-46)
 */

const PLACE_KINDS = ['ruin', 'ruined_temple', 'mine', 'monument', 'camp', 'hermit', 'kingdom'];
const placesFound = (d) => new Set((d?.foundPlaces?.() ?? []).map((p) => p.kind));

/** Every animal but the beasts of the caves, which a world without caves does not have, and the wanted ones. */
const WALKERS = MOBS.filter((m) => !m.lair && !m.wanted);
const DINOSAURS = ['raptor', 'trike', 'longneck'];
const pennedKinds = (d) => DINOSAURS.filter((k) => d?.herd?.some((m) => m.type === k && m.penId)).length;

export const SECRETS = [
  {
    id: 's_library', name: 'The oldest room', icon: '📜', xpReward: 200,
    hint: 'The land you woke on has a cellar nobody dug.',
    description: 'Read the traveller\'s tablet in the library under your land.',
    check: (c) => !!c.duilt?.tablets?.includes('traveller'),
  },
  {
    id: 's_town', name: 'Hats first', icon: '🎩', xpReward: 300,
    hint: 'There are lights in the wall of the great cave.',
    description: 'Find a goblin town.',
    check: (c) => (c.duilt?.townsFound?.length ?? 0) > 0,
  },
  {
    id: 's_vault', name: 'What the key was for', icon: '🗝️', xpReward: 500,
    hint: 'The goblins keep something behind a round brass door.',
    description: 'Open a goblin vault.',
    check: (c) => (c.duilt?.vaultsOpened ?? 0) > 0,
  },
  {
    id: 's_tablets', name: 'Every last word', icon: '🪨', xpReward: 400,
    hint: 'Somebody left messages in the great caves.',
    description: 'Read every tablet in the caves round the library.',
    check: (c) => (c.duilt?.tablets?.length ?? 0) >= TABLETS.length,
    count: (c) => [c.duilt?.tablets?.length ?? 0, TABLETS.length],
  },
  {
    id: 's_cartographer', name: 'Cartographer', icon: '🗺️', xpReward: 300,
    hint: 'Some places can only be found on foot.',
    description: 'Found every kind of place out in the world: ruin, forgotten temple, old mine, monument, bandit camp, the hermit\'s hut and the Stone Kingdom.',
    check: (c) => PLACE_KINDS.every((k) => placesFound(c.duilt).has(k)),
    count: (c) => [PLACE_KINDS.filter((k) => placesFound(c.duilt).has(k)).length, PLACE_KINDS.length],
  },
  {
    id: 's_every_ruin', name: 'Every last stone', icon: '🏚️', xpReward: 200,
    hint: 'There is never only one ruin.',
    description: 'Found all four ruins.',
    check: (c) => (c.duilt?.foundPlaces?.() ?? []).filter((p) => p.kind === 'ruin').length >= 4,
    count: (c) => [(c.duilt?.foundPlaces?.() ?? []).filter((p) => p.kind === 'ruin').length, 4],
  },
  {
    id: 's_fireflies', name: 'Keeper of lights', icon: '✨', xpReward: 150,
    hint: 'Warm nights, and plenty of jars.',
    description: 'Held five jars of fireflies at once.',
    check: (c) => (c.duilt?.inventory?.countOf('fireflies') ?? 0) >= 5,
    count: (c) => [c.duilt?.inventory?.countOf('fireflies') ?? 0, 5],
  },
  {
    id: 's_every_stall', name: 'Every stall', icon: '🛒', xpReward: 200,
    hint: 'Every goblin keeps a different stall.',
    description: 'Bought something from every trader in the market.',
    check: (c) => TRADERS.every((t) => c.duilt?.tradedWith?.has(t.id)),
    count: (c) => [TRADERS.filter((t) => c.duilt?.tradedWith?.has(t.id)).length, TRADERS.length],
  },
  {
    id: 's_woods', name: 'Know the woods', icon: '🦌', xpReward: 200,
    hint: 'Every creature that walks these lands.',
    description: 'Hunted one of every kind of animal, today and in the Past.',
    check: (c) => WALKERS.every((m) => c.duilt?.huntedKinds?.has(m.id)),
    count: (c) => [WALKERS.filter((m) => c.duilt?.huntedKinds?.has(m.id)).length, WALKERS.length],
  },
  {
    id: 's_errands', name: 'Everyone\'s errand', icon: '📜', xpReward: 300,
    hint: 'Everyone who asked something of you, answered.',
    description: 'Handed in every errand anyone gave you.',
    check: (c) => QUESTS.every((q) => c.duilt?.quests?.[q.id]?.done),
    count: (c) => [QUESTS.filter((q) => c.duilt?.quests?.[q.id]?.done).length, QUESTS.length],
  },
  {
    id: 's_whole_story', name: 'The whole story', icon: '📖', xpReward: 300,
    hint: 'Live long enough, and see enough.',
    description: 'Lived every story moment there is to live.',
    check: (c) => Object.keys(MOMENTS).every((id) => c.duilt?.moments?.includes(id)),
    count: (c) => [Object.keys(MOMENTS).filter((id) => c.duilt?.moments?.includes(id)).length, Object.keys(MOMENTS).length],
  },
  {
    id: 's_both_ways', name: 'Both ways', icon: '⏳', xpReward: 200,
    hint: 'Backwards, and forwards.',
    description: 'Travelled to the Past, and to the Future.',
    check: (c) => !!(c.duilt?.time?.pastVisited && c.duilt?.time?.futureVisited),
    count: (c) => [Number(!!c.duilt?.time?.pastVisited) + Number(!!c.duilt?.time?.futureVisited), 2],
  },
  {
    id: 's_rope', name: 'At the end of a rope', icon: '🦕', xpReward: 250,
    hint: 'Three kinds, one fence.',
    description: 'Had a raptor, a triceratops and a long-neck in the pen at your camp in the Past.',
    check: (c) => pennedKinds(c.duilt) === DINOSAURS.length,
    count: (c) => [pennedKinds(c.duilt), DINOSAURS.length],
  },
  {
    id: 's_archive', name: 'Tomorrow\'s scholar', icon: '📚', xpReward: 200,
    hint: 'Someone, someday, wrote it all down.',
    description: 'Read the Archive in the Future\'s university.',
    check: (c) => !!c.duilt?.time?.futureKnown,
  },
  {
    id: 's_all_wanted', name: 'Nobody left to post', icon: '📌', xpReward: 400,
    hint: 'The barkeep has run out of faces to draw.',
    description: 'Brought down all 6 wanted beasts from the tavern board.',
    check: (c) => !!c.duilt?.board?.all,
    count: (c) => [WANTED.filter((w) => c.duilt?.board?.beaten[w.id]).length, WANTED.length],
  },
  {
    id: 's_quiet_hands', name: 'Quiet hands', icon: '💎', xpReward: 300,
    hint: 'It never knew you were there.',
    description: 'Took all 3 crystals of a cave beast, and left it sleeping.',
    check: (c) => !!c.duilt?.quietHands,
  },
  {
    id: 's_floors', name: 'Under the ballroom', icon: '🕳️', xpReward: 400,
    hint: 'Once a god has fallen, listen at the oldest floor.',
    description: 'Beat the guardians of 3 floors under the library.',
    check: (c) => (c.duilt?.depths?.cleared ?? 0) >= 3,
    count: (c) => [Math.min(3, c.duilt?.depths?.cleared ?? 0), 3],
  },
  {
    id: 's_floors_ten', name: 'Still going down', icon: '🪜', xpReward: 800,
    hint: 'The stairs do not end where you stopped.',
    description: 'Beat the guardians of 10 floors under the library.',
    check: (c) => (c.duilt?.depths?.cleared ?? 0) >= 10,
    count: (c) => [Math.min(10, c.duilt?.depths?.cleared ?? 0), 10],
  },
].map((s) => ({ ...s, secret: true, age: null }));
