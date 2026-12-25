/**
 * The Stone Kingdom's war on you — the Ten Rounds (White path, chosen
 * directly in docs/history/plan-phase7-lore.md, then moved by the playtest:
 * "when we hit [the last border] we get attacked, even if we didn't craft
 * the ring — it will be harder to beat because you need to craft it while
 * you are being attacked").
 *
 * Since then Age 7 asks for a ring, so you bear one by Age 10. With the White
 * Ring the war is declared as you reach it: ten rounds at your walls, each
 * one bigger, and the tenth brings the Warlord. With the Black Ring the Stone
 * King is your ally and none comes. (A world from before that rule may still
 * be without a ring: it gets the war, and the Black Ring calls it off.)
 *
 * Times are in game days (DuiltGame.days: one turn of the clock, ~20
 * minutes of play). Each round is announced first — how many, and from
 * where — and a war horn calls the next one early when you're ready.
 */

import { crowd } from './difficulty.js';

/** From the war being declared to the first round, and between rounds. */
export const FIRST_ROUND_DAYS = 0.5;
/**
 * Owner, 9 November: "The raids are taking too long to come, let's make sure
 * they come faster like a couple of minutes in game after killing one batch"
 * (was 1.5 days, about half an hour). 0.15 of a day is about 3 minutes.
 */
export const ROUND_GAP_DAYS = 0.15;
/** How long before a round you hear it coming: about a minute of play. */
export const WARN_DAYS = 0.05;
/** A round lost comes again, this soon. */
export const RETRY_DAYS = 0.25;
/** What a round won is worth, in gold: more for the later ones, up to 60. */
export const ROUND_GOLD = (n) => Math.min(60, 4 + n * 2);

/**
 * Who comes, round by round. `who` is [kind, count] — kinds from
 * config/wanderers.js; the siege engines and the Warlord's beast are kinds
 * there too.
 *
 *   1–3   bandits the King has paid
 *   4–6   archers, and a battering ram for your gate
 *   7–9   Stone soldiers in armour, and catapults for your walls
 *   10    the Warlord, riding a black beast of his own
 */
// Owner, 9 November: "let's make sure we increase the number of soldiers
// that attack each time until 10 they should be 20": 3, 5, 7 ... 19, 20.
export const ROUNDS = [
  { who: [['bandit', 3]] },
  { who: [['bandit', 5]] },
  { who: [['bandit', 7]] },
  { who: [['bandit', 5], ['archer', 3], ['ram', 1]] },
  { who: [['bandit', 6], ['archer', 4], ['ram', 1]] },
  { who: [['bandit', 4], ['soldier', 2], ['archer', 6], ['ram', 1]] },
  { who: [['soldier', 8], ['archer', 6], ['siege_catapult', 1]] },
  { who: [['soldier', 9], ['archer', 6], ['siege_catapult', 1], ['ram', 1]] },
  { who: [['soldier', 11], ['archer', 6], ['siege_catapult', 2]] },
  { who: [['warlord', 1], ['warbeast', 1], ['soldier', 11], ['archer', 6], ['siege_catapult', 1]] },
];

export const LAST_ROUND = ROUNDS.length;

/**
 * LAUNCH-37: past the tenth round. The war is won and stays won, but a war
 * horn calls the King's captains back, one round at a time. Each brings 2
 * more than the last, from 22 at round 11 up to MOST at round 18 (a phone
 * draws and moves every one of them); from there each round is a tenth
 * tougher instead, up to TOUGHEST times the health.
 */
export const MOST = 36;
export const TOUGHEST = 3;

/** Who comes in round `n`, however far past the tenth: [[kind, count], ...]. */
export function roundWho(n) {
  if (n <= LAST_ROUND) return ROUNDS[n - 1].who;
  const past = n - LAST_ROUND;
  const total = Math.min(MOST, 20 + past * 2);
  const catapults = Math.min(3, 1 + Math.floor(past / 3));
  const archers = Math.floor((total - catapults - 1) / 3);
  return [['soldier', total - catapults - 1 - archers], ['archer', archers], ['siege_catapult', catapults], ['ram', 1]];
}

/** How many times their usual health the people of round `n` have. */
export function roundToughness(n) {
  const past = n - LAST_ROUND - (MOST - 20) / 2;
  return past <= 0 ? 1 : Math.min(TOUGHEST, 1 + past * 0.1);
}

/** "Round 3 of 10", or "Round 12" once the ten are behind you. */
export function roundName(n) {
  return n <= LAST_ROUND ? `Round ${n} of ${LAST_ROUND}` : `Round ${n}`;
}

/** How a round's company reads in a sentence: "3 bandits, 2 archers and a battering ram". */
export function companyWords(n, names, times = 1) {
  const parts = crowd(roundWho(n), times)
    .filter(([kind]) => kind !== 'warbeast')
    .map(([kind, count]) => {
      const { one, many } = names[kind];
      return count === 1 ? one : `${count} ${many}`;
    });
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
}
