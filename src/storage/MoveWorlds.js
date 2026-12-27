/**
 * The game's address changes, and a browser keeps a guest's worlds per
 * address: at the new one they would be gone (LAUNCH-9). The old address
 * offers to take them along. One tap opens the new address in a second tab,
 * the two tabs talk, and the worlds are written down there. Nothing is sent to
 * a server and nothing is removed at the old address.
 *
 * A frame would need no tab, but Safari gives a framed page a storage of its
 * own, so on an iPhone nothing would arrive.
 *
 * A worlds file does the same by hand, for where the tabs cannot talk (a game
 * on the iPhone's home screen).
 */
import { restoreWorldSnapshot } from './WorldSnapshot.js';
import { validateWorldImport } from './WorldImportValidation.js';

const env = import.meta.env ?? {};
export const OLD_ADDRESS = env.VITE_OLD_ADDRESS ?? 'https://duild-seven.vercel.app';
export const NEW_ADDRESS = env.VITE_NEW_ADDRESS ?? 'https://duilt.pt';
/** Off until the new address opens the game and signs players in. */
export const MOVED = env.VITE_MOVED === '1';

export const FORMAT = 'duilt-worlds';
const TAKEN_KEY = 'voxelgame:moved';
/** How long the old page waits for the new one before it offers the file. */
const ANSWER_MS = 25_000;

export const atOldAddress = (origin = globalThis.location?.origin) => MOVED && origin === OLD_ADDRESS;
export const atNewAddress = (origin = globalThis.location?.origin) => MOVED && origin === NEW_ADDRESS;
/** "duilt.pt", as people say it. */
export const newName = () => NEW_ADDRESS.replace(/^https?:\/\//, '');

/** Every world of this browser as plain data, small enough for a message or a file. */
export async function packWorlds(local, templates = []) {
  await local.refresh?.();
  const worlds = [], failed = [];
  for (const row of local.list()) {
    try {
      const { fromCheckpoint, ...data } = await local.restoreNewest(row.id);
      worlds.push({ id: row.id, ...data, world: restoreWorldSnapshot(data.world).serialize() });
    } catch (err) { console.warn('[duilt] a world could not be packed', err); failed.push(row.name || 'Untitled world'); }
    await new Promise((next) => setTimeout(next, 0));   // the page stays alive between two worlds
  }
  return { format: FORMAT, version: 1, worlds, failed, progression: local.loadProgression(), templates };
}

/**
 * Writes a pack down in this browser. A world played here since it came is
 * never replaced: the other one then stands beside it.
 */
export async function takeWorlds(pack, local, { newId, storage = globalThis.localStorage } = {}) {
  if (pack?.format !== FORMAT || pack.version !== 1 || !Array.isArray(pack.worlds)) throw new Error('That is not a Duilt worlds file.');
  await local.refresh?.();
  let taken = {};
  try { taken = JSON.parse(storage.getItem(TAKEN_KEY) ?? '{}') ?? {}; } catch { /* nothing noted */ }
  const came = [], failed = [...(Array.isArray(pack.failed) ? pack.failed.map(String) : [])];
  for (const { id, ...data } of pack.worlds) {
    try {
      const at = data.updatedAt;
      if (typeof id !== 'string' || !id || !Number.isFinite(at)) throw new Error('That world has no name or date.');
      // A world saved before anyone moved has no place noted: the game finds one.
      validateWorldImport({ ...data, version: 2, player: data.player ?? { x: 0, y: 0, z: 0 } });
      const here = local.list().find((w) => w.id === id)?.updatedAt, before = Object.hasOwn(taken, id) ? taken[id] : undefined;
      if ((here ?? before ?? -Infinity) >= at) { came.push(data.name); continue; }
      const untouched = here === undefined ? before === undefined : before === here;
      if (untouched) await local.put(id, data);
      else await local.put(newId(), { ...data, name: `${String(data.name || 'World').slice(0, 170)} (old address)` });
      taken[id] = at;
      came.push(data.name);
    } catch (err) { console.warn('[duilt] a world did not come along', err); failed.push(String(data.name || 'Untitled world')); }
  }
  try { storage.setItem(TAKEN_KEY, JSON.stringify(taken)); } catch { /* a second move then makes a second copy */ }
  return { came: came.length, failed };
}

/**
 * The old address's side. Call it inside the tap: a browser only opens a tab
 * then. Resolves with what the new address says it wrote down.
 */
export function sendWorlds(packing, { win = globalThis, wait = ANSWER_MS } = {}) {
  const tab = win.open(`${NEW_ADDRESS}/?move=1`, '_blank');
  return new Promise((resolve, reject) => {
    const end = (how, value) => { clearTimeout(timer); win.removeEventListener('message', heard); how(value); };
    const silent = () => end(reject, new Error('The new address did not answer.'));
    let timer = setTimeout(silent, wait), sent = false;
    const heard = async (e) => {
      if (e.origin !== NEW_ADDRESS || !e.data) return;
      if (e.data.duilt === 'ready' && !sent) {
        sent = true;
        try {
          const pack = await packing;
          e.source.postMessage({ duilt: 'worlds', pack }, NEW_ADDRESS);
          clearTimeout(timer);
          timer = setTimeout(silent, wait * 4);   // it has them and writes them down
        } catch (err) { end(reject, err); }
      } else if (e.data.duilt === 'done') end(resolve, { came: e.data.came, failed: e.data.failed ?? [] });
    };
    win.addEventListener('message', heard);
    if (!tab) silent();
  });
}

/**
 * The new address's side, or null when nobody sent us here. Started before the
 * game is made, so the old tab is answered while it is still awake.
 */
export function receiveWorlds({ win = globalThis } = {}) {
  const url = new URL(win.location.href);
  if (!url.searchParams.has('move')) return null;
  url.searchParams.delete('move');
  win.history?.replaceState?.(null, '', url.pathname + url.search + url.hash);
  if (!atNewAddress(win.location.origin) || !win.opener) return null;
  const old = win.opener, tell = (message) => { try { old.postMessage(message, OLD_ADDRESS); } catch { /* that tab is closed */ } };
  return new Promise((resolve) => {
    const ask = () => tell({ duilt: 'ready' });
    const again = setInterval(ask, 500);
    const stop = (value) => { clearInterval(again); clearTimeout(giveUp); win.removeEventListener('message', heard); resolve(value); };
    const giveUp = setTimeout(() => stop(null), ANSWER_MS * 2);
    const heard = (e) => {
      if (e.origin !== OLD_ADDRESS || e.source !== old || e.data?.duilt !== 'worlds') return;
      stop({ pack: e.data.pack, done: (result) => tell({ duilt: 'done', ...result }) });
    };
    win.addEventListener('message', heard);
    ask();
  });
}
