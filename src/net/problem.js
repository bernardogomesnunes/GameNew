/**
 * "Report a problem" in the menu: the player's own words, with the Age, the
 * kind of device and the version of the game beside them. The card says so
 * before anything is sent (ui/ProblemPrompt.js). No account, world, device id
 * or address goes with it, and an email written in the text is taken out.
 */
import { deviceKind } from './reports.js';

export const MIN_WORDS = 5;
export const MAX_WORDS = 500;
export const MAX_FIELD = 40;

/** The player's words as they are kept: no emails, no long runs of spaces. */
export function cleanWords(text) {
  return String(text ?? '').replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, '[email]').replace(/[^\S\n]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, MAX_WORDS);
}

/** "iPhone, Safari", "Android phone, Chrome", "computer, Firefox". Never the full browser line, which can point at one person. */
export function deviceName(agent = '', shape = {}) {
  const kind = deviceKind(shape);
  // An iPad calls itself a Mac; only one of the two has a touch screen.
  const what = /iPhone/.test(agent) ? 'iPhone' : /iPad/.test(agent) || (/Macintosh/.test(agent) && shape.touch) ? 'iPad'
    : /Android/.test(agent) ? `Android ${kind === 'tablet' ? 'tablet' : 'phone'}` : kind;
  const browser = /Edg/.test(agent) ? 'Edge' : /SamsungBrowser/.test(agent) ? 'Samsung Internet' : /Firefox|FxiOS/.test(agent) ? 'Firefox'
    : /Chrome|CriOS/.test(agent) ? 'Chrome' : /Safari/.test(agent) ? 'Safari' : '';
  return browser ? `${what}, ${browser}` : what;
}

/** The name the build gave the game's main file: it changes with every version. */
export function gameVersion(doc = globalThis.document) {
  const src = [...(doc?.querySelectorAll?.('script[type="module"][src]') ?? [])].map((s) => s.getAttribute('src')).join(' ');
  return /index-([\w-]{6,20})\.js/.exec(src)?.[1] ?? 'local';
}

/** What goes beside the words. `age` is 0 outside a Duilt world. */
export function problemDetails(game, { nav = globalThis.navigator, width = globalThis.innerWidth, height = globalThis.innerHeight, doc } = {}) {
  return {
    age: game?.duilt?.age ?? 0,
    device: deviceName(nav?.userAgent, { touch: !!game?.ui?.isTouch, width, height }).slice(0, MAX_FIELD),
    version: gameVersion(doc).slice(0, MAX_FIELD),
  };
}

/** Whether it arrived. The words stay on the card when it did not. */
export async function sendProblem(words, details, { fetchFn = fetch } = {}) {
  try {
    const res = await fetchFn('/api/report', {
      method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ problem: { words: cleanWords(words), ...details } }), signal: AbortSignal.timeout(12000),
    });
    return res.status === 204;
  } catch { return false; }
}
