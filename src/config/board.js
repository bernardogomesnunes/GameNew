/**
 * AGE-8: the board on the tavern wall. From Age 8 three jobs hang on it: a
 * wanted beast, and two errands. A finished job leaves its nail empty until
 * the next game day.
 *
 * Coins come out of the board's purse, 60 in a real day, about what the
 * tavern itself earns. With the purse empty a job still counts for the prizes.
 */
export const BOARD_AGE = 8;
export const JOBS_UP = 3;
export const PURSE = 60;
/** Seconds until the purse has one more coin. */
export const COIN_SECONDS = 86400 / PURSE;
/** Game days a job nobody took stays up. */
export const STALE_DAYS = 3;

/**
 * The wanted beasts. Each is one animal of a kind you know, `size` times as
 * big, coloured by `tint` over its own colours. `where` is how it fights:
 * `hunts` comes at you, `charges` comes once it is struck, and one with
 * neither runs, so it wants a bow. `head` is the prize of the first time.
 */
export const WANTED = [
  { id: 'old_tusk', name: 'Old Tusk', like: 'boar', size: 2.1, tint: [0.62, 0.55, 0.55], hp: 110, run: 6.2, hunts: { aggro: 13, give: 34, damage: 4, reach: 3.5, every: 1.6 },
    drops: { raw_meat: [5, 7], hide: [3, 4] }, coins: 12, ask: 'A boar the size of a cart has dug up two fields and a grave. It does not run from people. It runs at them.' },
  { id: 'white_hart', name: 'The White Hart', like: 'deer', size: 1.5, tint: [1.75, 3, 5.4], hp: 34, run: 8, skittish: true,
    drops: { raw_meat: [3, 5], hide: [3, 4] }, coins: 12, ask: 'White as milk, and gone before you have said so. Bring a bow. Nobody has come near enough for a sword.' },
  { id: 'thunderhorn', name: 'Thunderhorn', like: 'goat', size: 1.9, tint: [0.5, 0.52, 0.6], hp: 90, run: 6, charges: { damage: 5, reach: 3.6, every: 1.8, for: 14 },
    drops: { raw_meat: [4, 6], hide: [2, 3] }, coins: 12, ask: 'He has knocked four shepherds off the same rock. He lets you come close. Then you strike him, and he remembers it.' },
  { id: 'red_marta', name: 'Red Marta', like: 'cow', size: 1.6, tint: [1.15, 0.42, 0.34], hp: 130, run: 5.2, charges: { damage: 5, reach: 3.7, every: 1.9, for: 16 },
    drops: { raw_meat: [6, 8], hide: [3, 5] }, coins: 13, ask: 'Somebody\'s cow, once. She walked through the barn wall and has not been milked since.' },
  { id: 'cabbage_thief', name: 'The Cabbage Thief', like: 'rabbit', size: 3.2, tint: [0.72, 0.62, 0.5], hp: 22, run: 8.2, skittish: true,
    drops: { raw_meat: [2, 3], hide: [2, 3] }, coins: 10, ask: 'Eleven cabbages in one night. We thought it was a man in a coat, until it hopped.' },
  { id: 'general_cluck', name: 'General Cluck', like: 'chicken', size: 3.6, tint: [1, 0.72, 0.42], hp: 60, run: 6.4, hunts: { aggro: 11, give: 30, damage: 3, reach: 2.8, every: 1 },
    drops: { raw_meat: [3, 4], feather: [6, 10] }, coins: 11, ask: 'Do not laugh. The last man who laughed is still picking feathers out of his hat.' },
];
export const wantedBeast = (id) => WANTED.find((w) => w.id === id) ?? null;
export const headOf = (id) => `head_${id}`;

/** What the board asks for: [item, how many, coins]. The coins are more than any trader pays. */
export const BRINGS = [
  ['cooked_fish', 4, 8], ['hunters_stew', 3, 9], ['fishermans_stew', 2, 9], ['beer', 4, 9], ['mushroom_soup', 3, 8], ['cooked_meat', 6, 8],
  ['arrow', 24, 8], ['lantern', 4, 8], ['leather', 4, 8], ['wool', 8, 7], ['glass', 12, 7], ['egg', 8, 7],
];
/** Why, one to an item. */
export const BRING_SAYS = {
  cooked_fish: 'Friday, and the cook has never caught anything but a cold.', hunters_stew: 'The hunters want their own stew back.',
  fishermans_stew: 'Three sailors at table four, and they will not eat anything with legs.', beer: 'A wedding tomorrow. The barrels are empty today.',
  mushroom_soup: 'The night watch asked for something hot.', cooked_meat: 'A long table is booked, and the pot is short.',
  arrow: 'The watchtower counts its arrows every evening. The number is wrong.', lantern: 'The path to the well is dark, and there was a fall.',
  leather: 'The saddler pays, and the tavern takes its share.', wool: 'Blankets, before the cold comes down.',
  glass: 'Somebody was thrown through the window. It was a good night.', egg: 'Pancakes. Do not ask for whom.',
};
export const CATCH = { n: 3, coins: 7, says: 'Any three fish, today\'s. The cat has standards.' };
export const PLAY = { gold: 2, coins: 6, says: 'A man at the bar says nobody here can throw. Win 2 gold in one round of any game.' };
export const LETTER = { coins: 9, near: 60, reach: 16, says: 'The seal is not to be broken. They will know who sent it.' };

/** Jobs finished, and what the barkeep gives for them. */
export const PRIZES = [{ at: 5, id: 'dartboard', n: 1 }, { at: 12, id: 'herd_horn', n: 1 }];
/** Experience for a job, and for a wanted beast. */
export const JOB_XP = 60, BEAST_XP = 160;

/** The trail: from this far outside the tavern, a print every so many blocks, and this far to the beast's ground at least. */
export const TRAIL = { from: 22, step: 1.5, far: 62, see: 34, wild: 70 };
/** The Herd Horn: seconds before it can call again. */
export const HORN_SECONDS = 900;
