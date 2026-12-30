import { lateFile, lateNow, offerReload } from './lateFiles.js';

/**
 * LAUNCH-23: the building games are not part of the first download
 * (lateFiles.js fetches them once the title screen is up), so a Start almost
 * always finds them here; one that comes sooner waits for them and then opens.
 *
 * Returns the games, or null when they are still on their way: then `start`
 * is called again once they are here.
 */
export function miniGames(game, start) {
  const games = lateNow('games');
  if (!games) {
    lateFile('games').then(() => { if (start()) game.ui.closePanel?.('panel-building'); }, async () => {
      if (await offerReload(game)) return;
      game.ui.toast({ kind: 'xp', title: 'The game could not be loaded', body: 'Check your connection and press Start again.' });
    });
  }
  return games;
}
