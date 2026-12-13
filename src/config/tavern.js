/**
 * MINI-16: the tavern's games and the level each one opens at (spec
 * docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 4,
 * owner decisions 3 and 4 in section 7). A level keeps every game below it.
 *
 *   Taproom (tier 0)    darts,    1 gold a cycle
 *   Inn (tier 1)        skittles, 2 gold a cycle
 *   Great Hall (tier 2) dice,     3 gold a cycle
 */
export const TAVERN_LEVELS = [
  { name: 'Taproom', article: 'a' },
  { name: 'Inn', article: 'an' },
  { name: 'Great Hall', article: 'a' },
];

/** Most gold one round of any tavern game pays. */
export const TAVERN_MAX_GOLD = 3;

/** The tavern's games in unlock order. `tier` is the level that opens it. */
export const TAVERN_GAMES = [
  { id: 'darts', name: 'Darts', tier: 0, blurb: '3 darts at the board. Tap to throw when the sight is where you want it. 9 points pay 3 gold.' },
  { id: 'skittles', name: 'Skittles', tier: 1, blurb: '9 pins, 2 balls. Tap the lane: left or right aims, deeper hits harder. 3 pins make a gold.' },
  { id: 'dice', name: 'Dice', tier: 2, blurb: '3 dice against the barkeep. Roll, hold any, reroll once. Beat his total: each of your dice at 4 or more is a gold.' },
];

export const TAVERN_GAME_IDS = TAVERN_GAMES.map((g) => g.id);

export const tavernGame = (id) => TAVERN_GAMES.find((g) => g.id === id) ?? null;

/** Whether a tavern at `tier` has opened game `id`. */
export const tavernUnlocked = (tier, id) => {
  const g = tavernGame(id);
  return !!g && (tier ?? 0) >= g.tier;
};

/** The games a tavern at `tier` can play, in unlock order. */
export const unlockedGames = (tier) => TAVERN_GAMES.filter((g) => (tier ?? 0) >= g.tier);

/** "Raise the tavern to an Inn to play Skittles." */
export function lockedText(id) {
  const g = tavernGame(id);
  if (!g) return 'That game is not played here.';
  const lvl = TAVERN_LEVELS[g.tier];
  return `Raise the tavern to ${lvl.article} ${lvl.name} to play ${g.name}.`;
}
