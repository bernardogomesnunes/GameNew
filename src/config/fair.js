/**
 * AGE-6: the Fairground. Three games in striped tents, played as often as you
 * like. Good rounds win Fair Tickets, and the prize stall swaps tickets for
 * things that come from nowhere else. Owner: "we should have mini games",
 * and "a town fair with games. Then do 6 and 7 which o like them".
 *
 * The stall has 12 tickets a day to give (no building hands over more than 10
 * to 15 of anything in a day); after that a round is played for the best score.
 */
export const FAIR_TICKETS = 12;
/** Seconds of play until the stall has one more ticket: 12 of them fill a day. */
export const TICKET_SECONDS = 86400 / FAIR_TICKETS;
/** Most tickets one round wins. */
export const ROUND_TICKETS = 3;
/** Every fourth day is a fair day: fireworks after dark, and the two prizes only that day has. */
export const FAIR_EVERY = 4;
export const isFairDay = (day) => Math.floor(day) % FAIR_EVERY === FAIR_EVERY - 1;
/** Whole days until the next fair day, 0 on one. */
export const daysToFair = (day) => FAIR_EVERY - 1 - (Math.floor(day) % FAIR_EVERY);

/** `module` is the game's name in games/all.js, `unit` what its best score counts, `at` the scores that win 1, 2 and 3 tickets. */
export const FAIR_GAMES = [
  { id: 'hoops', name: 'Hoops', module: 'hoopsGame', at: [2, 5, 9], unit: 'points', blurb: '4 hoops, 6 posts. Tap once for the side, once for how far. The post at the back is worth 3.' },
  { id: 'ducks', name: 'Tin Ducks', module: 'ducksGame', at: [5, 12, 20], unit: 'points', blurb: '10 corks and 3 rows of ducks. Tap a duck to shoot it. The gold one is worth 5.' },
  { id: 'bell', name: 'Ring the Bell', module: 'bellGame', at: [150, 230, 285], unit: 'points', blurb: '3 blows with the mallet. Tap when the light is at the top. The third one is fast.' },
];
export const fairGame = (id) => FAIR_GAMES.find((g) => g.id === id) ?? null;
/** Tickets a round of `score` wins at game `id`, 0 to 3. */
export const ticketsFor = (id, score) => (fairGame(id)?.at ?? []).filter((n) => score >= n).length;

/** What the stall swaps tickets for. `day` ones are there on a fair day only. */
export const FAIR_PRIZES = [
  { id: 'candy_apple', n: 2, price: 1 },
  { id: 'bunting', n: 4, price: 2 },
  { id: 'sky_rocket', n: 3, price: 2 },
  { id: 'balloon_red', n: 1, price: 2 },
  { id: 'balloon_blue', n: 1, price: 2 },
  { id: 'balloon_yellow', n: 1, price: 2 },
  { id: 'windmill_toy', n: 1, price: 4 },
  { id: 'goldfish_bowl', n: 1, price: 6 },
  { id: 'plush_bear', n: 1, price: 8 },
  { id: 'fair_lamps', n: 4, price: 6, day: true },
  { id: 'carousel_horse', n: 1, price: 15, day: true },
];
/** Given once, when all three games have had a round of 3 tickets. */
export const FAIR_CUP = 'fair_cup';
