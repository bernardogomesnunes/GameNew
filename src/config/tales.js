/**
 * The story as people tell it (docs/history/plan-phase7-lore.md, 7j: "messengers
 * and the hermit carry the story, with lines tied to your age, your Temple
 * and your path").
 *
 * Each tale is one line, told by a messenger (now and then, instead of
 * news of a place) or by the hermit (when you speak to them: Place, the
 * same as the Stone King). The hermit fell from the Sky Kingdom too, long
 * before you did, and knows more than anyone else will tell you.
 *
 *   id     what's saved once you've heard it
 *   who    'messenger' or 'hermit'
 *   when   (s) => whether it fits where you are in the story — s is
 *          DuiltGame.storyState(): { age, temple (its level, -1 for none),
 *          ring, sworn, skyFallen, war (its stage), guardian, freed (captives),
 *          settled (peace made), skyAnswer, deep (the library is under it) }
 *   learn  what it teaches you, for the lore book
 *   hint   what the book says while you haven't heard it (LAUNCH-46)
 *   line   what's said
 *
 * Order matters: the first fitting tale you haven't heard is the one told,
 * so the story comes in the order it's written here.
 */

const dark = (s) => s.ring === 'black';
const white = (s) => s.ring === 'white';

export const TALES = [
  // ---- the messengers: what the roads are saying ----
  { id: 'm_light', who: 'messenger', when: (s) => s.age >= 3, learn: 'sky',
    hint: 'From Age 3.',
    line: 'They say there\'s a light that hangs in the sky, far off where the clouds are thickest — a whole kingdom, floating.' },
  { id: 'm_stone', who: 'messenger', when: (s) => s.age >= 3, learn: 'stone',
    hint: 'From Age 3.',
    line: 'The Stone Kingdom\'s patrols are on the roads again. They say its army once tried to pull a kingdom down out of the sky.' },
  { id: 'm_gods', who: 'messenger', when: (s) => s.age >= 4 && s.temple < 0, learn: 'gods',
    hint: 'From Age 4, before you raise a temple.',
    line: 'Travellers swear there are two gods: one of the sky with no name, and one of the stone with too many. Raise a temple and see which answers.' },
  { id: 'm_deep', who: 'messenger', when: (s) => s.age >= 3 && s.deep, learn: 'deep',
    hint: 'From Age 3, in a land with the great caves.',
    line: 'The ground rings hollow in the middle of your land. Old people say there is a hall down there, with a stair to the south and west of it.' },
  { id: 'm_town', who: 'messenger', when: (s) => s.age >= 5 && s.deep, learn: 'goblins',
    hint: 'From Age 5, in a land with the great caves.',
    line: 'The goblins at your market send bricks home, you know. Home is under your land: follow the lamps over the black water.' },
  { id: 'm_shrine', who: 'messenger', when: (s) => s.temple >= 0 && !s.ring, learn: 'gods',
    hint: 'Raise a temple, and wear no ring yet.',
    line: 'Word is you\'ve raised a shrine. The faithful will come — and when it stands high enough, a god will answer.' },
  { id: 'm_kings', who: 'messenger', when: (s) => s.age >= 5, learn: 'kings',
    hint: 'From Age 5.',
    line: 'At every tavern it\'s the same tale: a Stone King who wants the sky, and a Sky King who won\'t let go of it.' },
  { id: 'm_white', who: 'messenger', when: (s) => white(s) && s.war !== 'won', learn: 'white_god',
    hint: 'For whoever wears the Sky Ring, before the war is won.',
    line: 'The Stone Kingdom knows you wear the Sky Ring. Their forges are burning day and night.' },
  { id: 'm_war', who: 'messenger', when: (s) => s.war === 'waiting' || s.war === 'warned' || s.war === 'fighting', learn: 'stone',
    hint: 'While the Stone army is on its way.',
    line: 'The Stone army is on the road with rams and catapults. Keep your walls whole and your archers fed.' },
  { id: 'm_won', who: 'messenger', when: (s) => s.war === 'won' && !s.settled, learn: 'white_god',
    hint: 'After ten rounds are won.',
    line: 'The roads are safe at last. They\'re calling you the one who broke the Stone army — and the fireflies have come back.' },
  { id: 'm_captives', who: 'messenger', when: (s) => s.ring !== 'black' && s.age >= 10 && s.freed < 3, learn: 'captives',
    hint: 'From Age 10, on the Sky path.',
    line: 'The Stone Kingdom holds captives in its forts. Lose him one, they say, and even the Stone King would sooner talk than fight.' },
  { id: 'm_peace', who: 'messenger', when: (s) => !!s.settled, learn: 'captives',
    hint: 'After you make peace.',
    line: 'You bought peace from the Stone King! His soldiers are walking home past the inns, and nobody is shutting their doors.' },
  { id: 'm_black', who: 'messenger', when: (s) => dark(s) && !s.sworn, learn: 'dark_god',
    hint: 'For whoever wears the Stone Ring and has not sworn.',
    line: 'The Stone King is waiting for you in his dark temple. Swear at the altar of Nightstone and they say he\'ll give you an army.' },
  { id: 'm_sworn', who: 'messenger', when: (s) => s.sworn && !s.skyFallen, learn: 'towers',
    hint: 'For whoever swore to the Stone King.',
    line: 'Your army is the talk of every road. The Sky Kingdom has doubled the guard on its anchor towers.' },
  { id: 'm_guardian', who: 'messenger', when: (s) => s.guardian, learn: 'guardian',
    hint: 'Once a guardian walks your land.',
    line: 'People talk of the beast that walks your land at night — a guardian, sent by your god to keep you.' },
  { id: 'm_fallen', who: 'messenger', when: (s) => s.skyFallen, learn: 'sky',
    hint: 'After the sky comes down.',
    line: 'The island hangs quiet now. Its people are waiting to see what kind of lord you\'ll be.' },

  // ---- the hermit: who fell before you did ----
  { id: 'h_fell', who: 'hermit', when: () => true, learn: 'sky',
    hint: 'Find the hermit, and speak to them.',
    line: 'You fell too, didn\'t you? So did I, long before you. The Sky Kingdom never sends anyone down to look for us.' },
  { id: 'h_gods', who: 'hermit', when: () => true, learn: 'gods',
    hint: 'Speak to the hermit again.',
    line: 'Two gods watch this land. The sky\'s has no name — its people never needed one. The stone\'s has many, and the Stone Kingdom knows them all.' },
  { id: 'h_stone', who: 'hermit', when: (s) => s.age >= 3, learn: 'stone',
    hint: 'From Age 3.',
    line: 'The Stone Kingdom hauled on the island\'s chains the day I fell, too. It has wanted the sky for longer than I\'ve been alive.' },
  { id: 'h_temple', who: 'hermit', when: (s) => s.age >= 4 && !s.ring, learn: 'gods',
    hint: 'From Age 4, before you wear a ring.',
    line: 'Build a temple, and feed it. Sunstone for the sky god, Nightstone for the stone god — you\'ll find both deep down, if you dig.' },
  { id: 'h_choose', who: 'hermit', when: (s) => s.temple >= 3 && !s.ring, learn: 'gods',
    hint: 'When your temple stands high, and before you forge a ring.',
    line: 'Your temple is nearly high enough. Forge one ring — only one. There is no going back from it, whatever they tell you.' },
  { id: 'h_white', who: 'hermit', when: (s) => white(s) && s.war !== 'won', learn: 'white_god',
    hint: 'For whoever wears the Sky Ring, before the war is won.',
    line: 'The Sky Ring, on the hand of one who fell. The sky folk would weep to see it. The Stone army will come for it — be ready.' },
  { id: 'h_black', who: 'hermit', when: dark, learn: 'dark_god',
    hint: 'For whoever wears the Stone Ring.',
    line: 'The Stone Ring. So you do want to go home after all — with an army behind you.' },
  { id: 'h_guardian', who: 'hermit', when: (s) => s.guardian, learn: 'guardian',
    hint: 'Once a guardian walks your land.',
    line: 'That beast of yours is the god\'s own. It will keep you as long as your Sanctuary stands.' },
  { id: 'h_chains', who: 'hermit', when: (s) => s.sworn && !s.skyFallen, learn: 'towers',
    hint: 'For whoever swore to the Stone King.',
    line: 'Four chains hold the island up, each from a tower on the ground. Cut them all and even the Sky King would have to come down.' },
  { id: 'h_won', who: 'hermit', when: (s) => s.war === 'won' && !s.settled, learn: 'white_god',
    hint: 'After ten rounds are won.',
    line: 'Ten rounds, and they\'ll not come again in my lifetime. Have you seen the fireflies? He\'s pleased with you.' },
  { id: 'h_peace', who: 'hermit', when: (s) => !!s.settled, learn: 'captives',
    hint: 'After you make peace.',
    line: 'You ended a war by opening a gate. In all my years above and below, I never saw a king do that.' },
  { id: 'h_answer', who: 'hermit', when: (s) => !!s.skyAnswer, learn: 'sky_answer',
    hint: 'After the Sky King comes down to you.',
    line: 'He came down himself? Then he can still learn. He sent nobody for me — but tell me what the fireflies looked like, up close.' },
  { id: 'h_fallen', who: 'hermit', when: (s) => s.skyFallen, learn: 'sky',
    hint: 'After the sky comes down.',
    line: 'So the sky came down. I never thought I\'d live to see it. I hope it was worth what it cost.' },
];

export const TALES_BY_ID = new Map(TALES.map((t) => [t.id, t]));

/**
 * The tale `who` tells you now: the first that fits and you haven't heard.
 * When you've heard them all, a messenger has none (and brings news of a
 * place instead), while the hermit says again whichever fits, in turn.
 */
export function pickTale(who, state, heard = new Set(), again = 0) {
  const fit = TALES.filter((t) => t.who === who && t.when(state));
  const fresh = fit.find((t) => !heard.has(t.id));
  if (fresh) return fresh;
  if (who !== 'hermit' || !fit.length) return null;
  return fit[again % fit.length];
}

/** The book's tales, in the order they are told: heard, there to hear now, or still to come (LAUNCH-46). */
export function talesBook(state, heard = new Set()) {
  return TALES.map((t) => ({ ...t, status: heard.has(t.id) ? 'heard' : t.when(state) ? 'now' : 'later' }));
}
