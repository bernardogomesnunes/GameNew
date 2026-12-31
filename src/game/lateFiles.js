/**
 * The files that are not in the first download (LAUNCH-23): the big map, the
 * mini games, the fight's sparks, the story's pictures, the controller.
 *
 * A new version of the game takes the old one's files off the server, so an
 * open game that had not fetched the map yet could not open it any more
 * (owner, 30 December: "Map is not working"). So once the title screen is up
 * they are fetched one after another, and stay in memory. One that is missing
 * all the same, because the page came back from a long sleep, asks to reload.
 */
const FILES = {
  map: () => import('../render/WorldMap.js'),
  games: () => import('../games/all.js'),
  sparks: () => import('../render/HitFx.js'),
  fight: () => import('../render/FightView.js'),
  story: () => import('../ui/Story.js'),
  god: () => import('./godFiles.js'), // END-1
  siege: () => import('./siegeFiles.js'), // END-2
  floors: () => import('./floorFiles.js'), // END-3
  pad: () => import('./Gamepad.js'),
  battle: () => import('../ui/PeerBattlePanel.js'),
};
const coming = new Map(), here = new Map();

/** The file, fetched once; one that failed is asked for again the next time. */
export function lateFile(name, files = FILES) {
  if (!coming.has(name)) coming.set(name, files[name]().then((m) => { here.set(name, m); return m; }, (err) => { coming.delete(name); throw err; }));
  return coming.get(name);
}
/** The file if it is here already, or null. */
export const lateNow = (name) => here.get(name) ?? null;

/** All of them, one after another, so nothing you do waits behind them. */
export async function fetchLateFiles(files = FILES) {
  for (const name of Object.keys(files)) await lateFile(name, files).catch(() => { /* asked for again when it is needed */ });
}

/** Whether the page on the server starts another version than the one that is open. */
export async function newVersionOut({ page = globalThis.document, get = (url) => fetch(url, { cache: 'no-store' }) } = {}) {
  // The page's own first script, whose name changes with every version.
  const own = page?.querySelector('script[type="module"][src]')?.getAttribute('src');
  if (!own) return false;
  try {
    const r = await get('./');
    return r.ok && !(await r.text()).includes(own.split('/').pop());
  } catch { return false; } // no connection: nothing to say about versions
}

let asking = false;
/** A file could not be fetched: when that is because the game was updated, offers the new version. True when it was. */
export async function offerReload(game, { check = newVersionOut, reload = () => location.reload() } = {}) {
  if (asking || !await check()) return false;
  asking = true;
  try {
    const { ui } = game;
    if (!await ui.confirm({ title: 'The game was updated', body: 'This needs a file of the new version. Your world is saved first, then the page loads again.', ok: 'Reload' })) return true;
    const saved = game.title || !game.worldId || await ui.cb.onLeaveWorld?.(true);
    if (saved) reload();
    else ui.toast({ kind: 'xp', title: 'Could not save, still in your world', body: game.saveError || 'Check your connection and try again.' });
    return true;
  } finally { asking = false; }
}
