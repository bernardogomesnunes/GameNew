/**
 * LAUNCH-23: the building games are not part of the first download. main.js
 * fetches them once the title screen is up, so a Start almost always finds
 * them here; one that comes sooner waits for them and then opens.
 */
let games = null, coming = null;

export function loadMiniGames() {
  coming ??= import('../games/all.js').then((m) => { games = m; return m; }, (err) => { coming = null; throw err; });
  return coming;
}

/** The games, or null when they are still on their way: then `start` is called again once they are here. */
export function miniGames(game, start) {
  if (!games) {
    loadMiniGames().then(() => { if (start()) game.ui.closePanel?.('panel-building'); },
      () => game.ui.toast({ kind: 'xp', title: 'The game could not be loaded', body: 'Check your connection and press Start again.' }));
  }
  return games;
}
