// The pixel font (asked for: "a pixel art kinda look and feel"), bundled
// with the game rather than fetched from a font service: it's the face of
// every screen, and it shouldn't arrive a second late, or not at all offline.
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import '@fontsource/pixelify-sans/700.css';
// The reading font, shipped too: Google Fonts would be sent every player's address.
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import './ui/styles.css';
import './config/sayConfig.js';   // before the game: it reads the names this puts in the player's language
import { Game } from './Game.js';
import { loadMiniGames } from './game/miniGames.js';
import { receiveWorlds } from './storage/MoveWorlds.js';
import { shouldReport, startReports } from './net/reports.js';
import { loadingProgress, loadingDone, nextPaint, followDrawing } from './ui/loading.js';

// The game's code is here: on to making the world (see ui/loading.js).
loadingProgress(35, 'Building the world…');

// Sent here from the old address: that tab is asked for its worlds at once.
const arriving = receiveWorlds();

(async () => {
  // Let that be drawn first: making the world holds everything else up.
  await nextPaint();
  const app = document.getElementById('app');
  const game = new Game(app);
  if (import.meta.env.DEV) window.__game = game;
  // `?debug` shows what the game is holding on to (ui/DebugOverlay.js). Without
  // it the file is never fetched.
  if (new URLSearchParams(location.search).has('debug')) {
    import('./ui/DebugOverlay.js').then((m) => m.startDebugOverlay(game)).catch(console.error);
  }
  loadingProgress(60, 'Drawing the land…');
  // The land around the title scene, chunk by chunk — made faster while
  // this covers it (Game.booting).
  game.booting = true;
  await followDrawing(() => game.titleProgress(), { from: 60 });
  game.booting = false;
  // The tests start a game at once, so there they are waited for.
  if (import.meta.env.DEV) await loadMiniGames();
  else setTimeout(() => loadMiniGames().catch(() => { /* a Start asks again */ }), 1500);
  loadingDone();
  arriving?.then((it) => it && game.takeWorlds(it.pack).then(it.done)).catch(console.warn);
  // LAUNCH-48: inside a games site. Empty in the game's own build, which drops these lines.
  if (import.meta.env.VITE_PORTAL) {
    import('./net/portal.js').then((m) => m.startPortal(game, import.meta.env.VITE_PORTAL)).catch(console.warn);
  } else if (shouldReport()) startReports(game);
})().catch((err) => {
  console.error(err);
  loadingProgress(100, 'Something went wrong. Reload the page to try again.');
});
