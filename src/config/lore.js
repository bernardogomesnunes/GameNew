import { TALES_BY_ID } from './tales.js';

/**
 * The lore book (docs/history/plan-phase7-lore.md, 7j: "a lore book in the Goals
 * panel fills in as you learn: the two gods, the two kingdoms, and your
 * guardian").
 *
 * A page is known once you've learned what it's about — from a tale you
 * were told (each tale has a topic: config/tales.js), from a place you've
 * found, or from what you've done yourself: the temple you raised, the
 * ring you forged, the oath you swore, the guardian that came. Until then
 * it's a locked page with a hint of where to look.
 *
 *   id      the page
 *   title   its heading
 *   icon    a glyph beside it
 *   known   (k) => whether you know it — k is loreKnowledge(d)
 *   hint    where to look, while you don't
 *   text    (k) => what it says, which can depend on your path
 *   replay  'intro', 'ending' or 'answer' (the Sky King's visit): a button to watch that story again
 */

/** Which ending a world has earned: 'yielded', 'dark', 'peace', 'white', or null. */
export function endingFor(d) {
  if (!d) return null;
  if (d.skyFallen && d.ring === 'black') return d.skyWar?.yielded ? 'yielded' : 'dark';
  if (d.war?.stage === 'won') return d.war.settled ? 'peace' : 'white';
  return null;
}

/** What you know: the topics of the tales you've heard, the kinds of place you've found, where you are in the story. */
export function loreKnowledge(d) {
  const topics = new Set([...(d?.heard ?? [])].map((id) => TALES_BY_ID.get(id)?.learn).filter(Boolean));
  const found = new Set((d?.foundPlaces?.() ?? []).map((p) => p.kind));
  const state = d?.storyState?.() ?? { age: 1, temple: -1, ring: null, sworn: false, skyFallen: false, war: 'peace', guardian: false, freed: 0, settled: false, skyAnswer: null };
  const hermit = [...(d?.heard ?? [])].some((id) => TALES_BY_ID.get(id)?.who === 'hermit');
  return { topics, found, state, hermit, ending: endingFor(d), tablets: d?.tablets ?? [], towns: d?.townsFound?.length ?? 0 };
}

const learned = (k, topic) => k.topics.has(topic);

export const LORE = [
  {
    id: 'fall', title: 'The fall', icon: '☁', replay: 'intro',
    known: () => true,
    text: () => 'You were born in the Sky Kingdom, and you fell from it — the day the Stone army came to its chains. You woke far from anywhere, with thirty-two blocks of land, an axe and a bucket.',
  },
  {
    id: 'sky', title: 'The Sky Kingdom', icon: '✦',
    known: (k) => learned(k, 'sky') || k.state.ring === 'black',
    hint: 'Messengers talk of a light in the sky. Someone who fell from it might tell you more.',
    text: (k) => (k.state.skyFallen && k.state.ring === 'black'
      ? 'The island you fell from: white halls, gold roofs, fireflies all night. It hangs over land that answers to you now.'
      : 'A floating island of white halls and gold roofs, lit by fireflies all night and held in the sky on four great chains. Its people follow the sky god. You were one of them.'),
  },
  {
    id: 'stone', title: 'The Stone Kingdom', icon: '⛰',
    known: (k) => learned(k, 'stone') || k.found.has('kingdom') || k.state.ring === 'black' || k.state.war !== 'peace',
    hint: 'Its patrols are on the roads from Age 3. Listen to the messengers, or find its walls.',
    text: (k) => (k.state.ring === 'black'
      ? 'A walled city of dark stone, and your ally now. Its King gave you an army to take the sky with.'
      : 'A walled city of dark stone that follows the stone god. Its army is why you fell — it has wanted the sky for longer than anyone remembers.'),
  },
  {
    id: 'gods', title: 'The two gods', icon: '☯',
    known: (k) => learned(k, 'gods') || k.state.temple >= 0,
    hint: 'Travellers swear there are two. Raise a temple, or ask the hermit.',
    text: () => 'Two gods watch this land. The sky god has no name; the sky folk never needed one. The stone god has many. At a temple\'s height you forge one ring, and with it choose one god — for good.',
  },
  {
    id: 'white_god', title: 'The sky god', icon: '○',
    known: (k) => learned(k, 'white_god') || k.state.ring === 'white',
    hint: 'Forge the Sky Ring to know this god — or hear of one who did.',
    text: (k) => (k.state.ring === 'white'
      ? 'Your god. The Sky Ring lends you speed and a higher jump; the Stone Kingdom will come for it, round after round.'
      : 'The god of the sky folk, who has no name. The Sky Ring is his: speed, and a higher jump.'),
  },
  {
    id: 'dark_god', title: 'The stone god', icon: '●',
    known: (k) => learned(k, 'dark_god') || k.state.ring === 'black',
    hint: 'Forge the Stone Ring to know this god — or hear of one who did.',
    text: (k) => (k.state.ring === 'black'
      ? 'Your god. The Stone Ring sparks at whoever strikes you, and the Stone King calls you his own.'
      : 'The Stone Kingdom\'s god, with more names than anyone can count. The Stone Ring is his: a spark that hurts whoever hits you.'),
  },
  {
    id: 'kings', title: 'The two kings', icon: '♛',
    known: (k) => learned(k, 'kings') || k.found.has('kingdom'),
    hint: 'Every tavern tells their tale, from Age 5.',
    text: (k) => (k.ending === 'dark' || k.ending === 'yielded'
      ? 'The Stone King, who wanted the sky, and the Sky King, who wouldn\'t let it go. One of them got what he wanted — with your help.'
      : 'The Stone King, who wants the sky, and the Sky King, who won\'t let it go. Everything in this land turns on the two of them.'),
  },
  {
    id: 'hermit', title: 'The hermit', icon: '⌂',
    known: (k) => k.hermit,
    hint: 'Somebody lives alone in a hut, far from anywhere. Go and talk to them.',
    text: () => 'Another child of the sky, who fell long before you did. They keep to themself, but they know more than anyone else will tell you.',
  },
  {
    id: 'guardian', title: 'Your guardian', icon: '❖',
    known: (k) => k.state.guardian || learned(k, 'guardian'),
    hint: 'Your god\'s Sanctuary calls a guardian to whoever raises it.',
    text: (k) => (k.state.guardian
      ? (k.state.ring === 'black' ? 'The stone guardian, your god\'s own beast. It keeps you as long as your Sanctuary stands.' : 'The sky guardian, your god\'s own beast. It keeps you as long as your Sanctuary stands.')
      : 'People talk of a beast that walks some lord\'s land at night — a guardian, sent by a god.'),
  },
  {
    id: 'deep', title: 'The hall under your land', icon: '▤',
    known: (k) => learned(k, 'deep') || k.tablets.length > 0,
    hint: 'The ground rings hollow under the middle of your land. A messenger may know why, from Age 3.',
    text: (k) => (k.tablets.includes('traveller')
      ? 'A ballroom, a hallway and a library, in a cave you could lose a town in. The people who built it hid from dragons. A traveller through time came after them, and left a tablet and lit the lamps.'
      : 'There is a cave under the middle of your land, and somebody built in it. A stair comes down from a small room over its roof, about 30 blocks to the south, 11 to the west, and 30 down from the lowest ground.'),
  },
  {
    id: 'goblins', title: 'The people in the wall', icon: '♜',
    known: (k) => learned(k, 'goblins') || k.towns > 0,
    hint: 'Somebody has lit lamps over the black water, down in the great caves. A messenger may know who, from Age 5.',
    text: (k) => (k.towns > 0
      ? 'The goblins came in through the rock, hats first, and never saw a reason to build a house when there was a wall. They dig, they bake bricks, and they lend each other lamps. What is in the bunker is theirs, and they count it twice a day.'
      : 'The goblins at the markets come from a town cut into the wall of a cave. From the library\'s island a lamplit walk runs out over the lake to it.'),
  },
  {
    id: 'dragons', title: 'The dragons', icon: '🐉',
    known: (k) => k.found.has('dragon_nest') || learned(k, 'dragons'),
    hint: 'Far out, past the cities, something circles over a hoard of gold. Find its nest.',
    text: () => 'Older than both kingdoms, the dragons kept to the far wilds, each over its own nest. They love gold as the gods love prayer, and each guards a relic from before the sky was lifted. They burn whoever comes near. What they shed (scale and claw) is the only thing hard enough to make an axe no creature but a god can stand against.',
  },
  {
    id: 'chains', title: 'The four chains', icon: '⛓',
    known: (k) => learned(k, 'towers') || k.state.sworn,
    hint: 'Only those who mean to take the sky need to know.',
    text: () => 'Four chains hold the Sky Kingdom up, each from an anchor tower on the ground with a lift up its chain. Cut them all, and even the Sky King has to come down.',
  },
  {
    id: 'captives', title: 'The captives', icon: '⚿',
    known: (k) => learned(k, 'captives') || k.state.freed > 0,
    hint: 'The Stone Kingdom has forts far out. Messengers know who is in them.',
    text: (k) => (k.state.settled
      ? 'You opened a Stone fort and let its captives go. Then you paid the Stone King for peace, and he took it.'
      : k.state.freed >= 3
        ? 'You opened a Stone fort and let its captives go. A king who loses a fort will talk about peace.'
        : 'People from the cities, held three to a fort behind a fence. If somebody let them go, the Stone King would have to talk.'),
  },
  {
    id: 'answer', title: 'The Sky King\'s visit', icon: '♔', replay: 'answer',
    known: (k) => !!k.state.skyAnswer,
    hint: 'On the Sky path, somebody comes to see you once the war is over.',
    text: (k) => (k.state.skyAnswer === 'returned'
      ? 'He came down himself and said he was wrong to send nobody. You took your place again, and the island is your land.'
      : 'He came down himself and said he was wrong to send nobody. You told him your home is down here now.'),
  },
  {
    id: 'end', title: 'How it ended', icon: '✧', replay: 'ending',
    known: (k) => !!k.ending,
    hint: 'This page is written at the end of your path.',
    text: (k) => ({
      white: 'Ten times the Stone Kingdom came for you, and ten times it went home with nothing. The sky god\'s fireflies drift over the land you held.',
      peace: 'You freed the captives of a Stone fort and paid its King for peace. The war ended at a table, and the army went home.',
      dark: 'You struck the Sky King down in his own throne room. The Stone King named you Lord of the Sky.',
      yielded: 'You cut the four chains, and the island sank until its King came down and gave it up. The Stone King named you Lord of the Sky.',
    })[k.ending] ?? '',
  },
];
