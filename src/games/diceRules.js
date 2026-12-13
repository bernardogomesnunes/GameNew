/**
 * MINI-16c: the dice rules, with no 3D in them. 3 dice against the barkeep's 3.
 * Roll, hold any dice you like, reroll the rest once. The barkeep rolls his 3
 * once. Beat his total (strictly more) and gold is the number of your dice
 * showing 4 or more, 1 to 3; lose or tie and nothing. 9 is the best you can do:
 * three dice of 4 or more beat anything under their total.
 */
export const DICE = 3;
/** A die showing this or more earns a gold when you win. */
export const PAYS_AT = 4;

/** `n` dice from `rand` (0 to 1): each 1 to 6. */
export const rollDice = (rand, n = DICE) => Array.from({ length: n }, () => 1 + Math.min(5, Math.floor(rand() * 6)));

/** The sum of a hand. */
export const total = (dice) => dice.reduce((a, b) => a + b, 0);

/** Rolls again every die not held; `held` is a boolean for each. Returns the new hand. */
export const reroll = (dice, held, rand) => dice.map((d, i) => (held[i] ? d : rollDice(rand, 1)[0]));

/** Gold for `mine` against `barkeep`: your dice at 4 or more when you beat him, else 0. Never more than 3. */
export function diceGold(mine, barkeep) {
  if (!(total(mine) > total(barkeep))) return 0;
  return Math.min(3, mine.filter((d) => d >= PAYS_AT).length);
}
