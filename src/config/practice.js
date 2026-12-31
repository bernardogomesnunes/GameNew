/**
 * AGE-9: the practice, one practice raid before the wall falls. The Straw Company
 * is hired men in straw helmets with wooden swords. They come from the side
 * the Stone Kingdom will come from, do all that a round does (config/war.js),
 * and put back everything they broke. Nothing is taken and nobody dies.
 */
export const PRACTICE_AGE = 9;
/** Real seconds from the horn to the Company setting out, and until they go home for supper. */
export const PRACTICE_IN = 20;
export const PRACTICE_LASTS = 300;
/** They gather this far past your last building on that side, and never nearer the middle than `least`. */
export const PRACTICE_FROM = { past: 26, least: 52, border: 10 };
export const COMPANY = [['straw_fighter', 4], ['straw_archer', 2], ['straw_ram', 1]];
export const COMPANY_SIZE = COMPANY.reduce((n, [, k]) => n + k, 0);
/** Half hearts a wooden sword always leaves you, and what you get back when you are down. */
export const LEFT_STANDING = 2, BACK_UP = 8;

/** The three marks the Company gives, each paid the first time it is earned. */
export const MARKS = [
  { id: 'walls', name: 'The walls held', about: 'The ram broke nothing', prize: { arrow: 12 }, says: '12 arrows' },
  { id: 'stores', name: 'The stores held', about: 'Nobody reached a storehouse', prize: { coin: 10 }, says: '10 coins' },
  { id: 'stood', name: 'You held', about: 'You beat all 7 and never went down', prize: { cooked_meat: 4 }, says: '4 cooked meat' },
];
/** And for all three. */
export const ALL_MARKS = 'straw_captain';
