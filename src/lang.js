/**
 * The game's words in the player's language (LAUNCH-45).
 *
 * The code is written in English and stays that way. The build swaps each
 * text it finds in src/lang/words.tsv for `__t("the English", ...)`, which is
 * `t` here (scripts/lang/plugin.js). In English, and in the tests, `t` gives
 * back what it was given.
 *
 * The chosen language and its words are on the page before the game's code
 * runs: src/lang/boot.js puts them there. Choosing another one loads the page
 * again, so nothing in the game has to change its words while it runs.
 */
import { textKey } from './lang/key.js';

export const LANGUAGES = [
  { id: 'en', name: 'English' },
  { id: 'pt', name: 'Português' },
  { id: 'es', name: 'Español' },
];
export const LANGUAGE_KEY = 'duilt.language';
export const language = globalThis.DUILT_LANGUAGE ?? 'en';
const words = globalThis.DUILT_WORDS ?? null;

// config/sayConfig.js wakes this once the config lists are made. Those put
// texts together ("Jar of " + the food), and that only works in one language.
let awake = false;
export const wake = () => { awake = true; };

const cache = new Map();
/** The pieces of a text: words at even places, a hole at odd ones. */
function pieces(text) {
  let p = cache.get(text);
  if (p) return p;
  p = (words?.[textKey(text)] ?? text).split(/\{(\d(?::[^{}]*)?)\}/);
  cache.set(text, p);
  return p;
}
const asIs = new Map();
function english(text) {
  let p = asIs.get(text);
  if (!p) asIs.set(text, p = text.split(/\{(\d)\}/));
  return p;
}

/**
 * A text in the player's language. `{0}` takes the first of `args`;
 * `{0:moeda/moedas}` is the first word when that is 1, the second otherwise.
 */
export function t(text, ...args) {
  const p = words && awake ? pieces(text) : english(text);
  let out = p[0];
  for (let i = 1; i < p.length; i += 2) {
    const hole = p[i], v = args[hole.charCodeAt(0) - 48];
    out += (hole.length > 1 ? hole.slice(2).split('/')[Number(v) === 1 ? 0 : 1] : v) + p[i + 1];
  }
  return out;
}
/** The texts the build swapped, under a name no file uses for anything else. */
export { t as __t };

/** Whether this text has words of its own in the player's language. */
export const knownText = (text) => words != null && words[textKey(text)] != null;

/** Keeps the choice and loads the page again in it. */
export function chooseLanguage(id, page = globalThis.location, store = globalThis.localStorage) {
  const url = new URL(page.href);
  url.searchParams.delete('lang');
  // Where the browser keeps nothing, the address carries it.
  try { store.setItem(LANGUAGE_KEY, id); } catch { url.searchParams.set('lang', id); }
  if (url.href === page.href) page.reload(); else page.replace(url.href);
}
