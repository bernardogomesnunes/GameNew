/**
 * LAUNCH-39: one thing that happens in each Age inside the border, from 2 to
 * 9. It comes once a world, about EVENT_AFTER days into the Age, while you
 * are home and nobody is fighting you. Miss it by moving on to the next Age
 * and that Age's own comes instead. Nothing waits on one.
 *
 *   kind    'storm' (rain for RAIN_SECONDS), 'visitor' or 'feast'
 *   text    what you are told
 *   yes     { label, cost?, gives?, xp?, mood?, say }
 *   no      the other button, the same shape; a storm has neither
 *   crops   a storm only: every crop in the ground grows a stage
 *
 * `cost` may ask `food: n`: any n things you can eat, the plainest first.
 */
export const EVENT_AFTER = 0.35;
/** Asked again this much later when the card was closed with the cross. */
export const EVENT_AGAIN = 0.15;
export const RAIN_SECONDS = 100;

export const AGE_EVENTS = [
  {
    id: 'first_rain', age: 2, kind: 'storm', title: 'The first rain', crops: true,
    text: 'In the Sky Kingdom rain was something you looked down on. Everything you planted is drinking it: each crop in the ground has grown a stage.',
  },
  {
    id: 'pedlar', age: 3, kind: 'visitor', title: 'A pedlar with a bad foot',
    text: 'She has walked two days on a twisted ankle, and her bag is full of seeds nobody wanted. She has not eaten since yesterday.',
    yes: { label: 'Share 3 food', cost: { food: 3 }, gives: { seeds_carrot: 3, seeds_potato: 3, seeds_cabbage: 2 }, xp: 40, say: 'She ate slowly, then emptied half her bag on your table. "Plant them deep."' },
    no: { label: 'Show her the road', xp: 10, say: 'She thanked you, and went on. You could hear the stick on the stones for a long time.' },
  },
  {
    id: 'falling_star', age: 4, kind: 'visitor', title: 'A star came down',
    text: 'It fell in the night behind the houses, and the ground there is still warm. Something purple shows in the crack.',
    yes: { label: 'Dig it out', gives: { amethyst: 2 }, xp: 30, say: 'Two amethysts, warm as bread. Somebody up there will be missing them.' },
    no: { label: 'Leave it to the children', mood: 12, say: 'They have made a ring of pebbles round it, and nobody over ten may come in.' },
  },
  {
    id: 'harvest_feast', age: 5, kind: 'feast', title: 'They want a feast',
    text: 'Your people have put every table in the settlement end to end. All that is missing is something to put on them.',
    yes: { label: 'Give 8 food', cost: { food: 8 }, mood: 20, xp: 80, say: 'It went on until the lanterns burned out. Everybody is happier for it.' },
    no: { label: 'Not this year', say: 'They carried the tables home again. Nobody said much.' },
  },
  {
    id: 'scholar', age: 6, kind: 'visitor', title: 'A scholar passing through',
    text: 'He has mapped every road between the two kingdoms, and he will teach what he knows for the price of a bed.',
    yes: { label: 'Pay 15 coins', cost: { coin: 15 }, xp: 200, say: 'He talked until morning. You have never learned so much about drains.' },
    no: { label: 'Offer him the barn', xp: 40, say: 'He slept in the hay, and left a page of notes under the lantern.' },
  },
  {
    id: 'thunder', age: 7, kind: 'storm', title: 'Thunder over the shrine', thunder: true,
    text: 'The sky has split from one side to the other. Your people look at the clouds, then at you. One of the gods is speaking, and nobody can tell which.',
    yes: { label: 'Pray through it', gives: { devotion: 4 }, xp: 60, say: 'You stood in the rain until it stopped. The altar was dry.' },
    no: { label: 'Bring everyone inside', mood: 15, say: 'One roof, one fire, all of them under it. It was a good night after all.' },
  },
  {
    id: 'deserter', age: 8, kind: 'visitor', title: 'A soldier without a banner',
    text: 'He has cut the black badge off his coat. "I carried a spear for the Stone King for nine years. I would like to stop."',
    yes: { label: 'Take him in', cost: { food: 2 }, gives: { sword_iron: 1, arrow: 16 }, mood: 5, xp: 60, say: 'He gave you his sword and his arrows, and asked for a spade.' },
    no: { label: 'Send him on', gives: { coin: 12 }, say: 'He nodded as if he had expected it, and paid for the water.' },
  },
  {
    id: 'last_feast', age: 9, kind: 'feast', title: 'The night before the wall',
    text: 'When the wall comes down the war begins, and everybody knows it. Tonight they would like to sing instead.',
    yes: { label: 'Open 4 beers', cost: { beer: 4 }, mood: 25, xp: 120, say: 'They sang the old songs, and then some new ones with your name in them.' },
    no: { label: 'Sharpen the arrows', gives: { arrow: 32 }, xp: 40, say: 'Thirty-two arrows by midnight. It was quiet work.' },
  },
];
export const AGE_EVENTS_BY_ID = new Map(AGE_EVENTS.map((e) => [e.id, e]));
