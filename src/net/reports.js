/**
 * LAUNCH-6: anonymous counts, so a fault reaches us before a player writes.
 *
 * Each report is a kind and a label ("speed", "phone 45 to 59 fps"). No
 * account, world, device id or address goes with it, and the database keeps
 * only how many times each label came in on a day (migrations/0012). Only the
 * deployed game sends them, and Settings has a switch to stop it.
 */
export const KINDS = ['age', 'load', 'speed', 'crash', 'error'];
export const MAX_ITEMS = 20;
export const MAX_LABEL = 300;
const KEY = 'duilt.reports';
const WAIT_MS = 5000;
const SPEED_AFTER_S = 180;
/** Browser noise that says nothing about the game. */
const NOISE = /ResizeObserver loop|^Script error\.?$|chrome-extension|moz-extension|safari-web-extension/i;

export function band(value, steps, unit) {
  const i = steps.findIndex((s) => value < s);
  if (i < 0) return `${steps.at(-1)} ${unit} or more`;
  return i === 0 ? `under ${steps[0]} ${unit}` : `${steps[i - 1]} to ${steps[i]} ${unit}`;
}
export const loadBand = (ms) => band(ms / 1000, [2, 5, 10, 20, 40], 's');
export const speedBand = (fps) => band(fps, [15, 30, 45, 58], 'fps');

export function deviceKind({ touch = false, width = 0, height = 0 } = {}) {
  if (!touch) return 'computer';
  return Math.min(width, height) < 600 ? 'phone' : 'tablet';
}

/** "message at /assets/index-abc.js:1:234". Addresses and emails are taken out. */
export function errorLabel({ message = '', stack = '' } = {}) {
  const where = /\/(?:src|assets)\/[^\s)]+/.exec(stack)?.[0];
  const text = String(message).replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, '[email]').replace(/\s+/g, ' ').trim().slice(0, 160) || 'no message';
  return `${text}${where ? ` at ${where}` : ''}`.slice(0, MAX_LABEL);
}

export function reportsOn(store = globalThis.localStorage) {
  try { return store?.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setReports(on, store = globalThis.localStorage) {
  try { if (on) store.removeItem(KEY); else store.setItem(KEY, 'off'); } catch { /* storage may be closed */ }
}

const post = (body) => fetch('/api/report', {
  method: 'POST', body, keepalive: true, credentials: 'omit', headers: { 'content-type': 'application/json' },
});

export class GameReports {
  constructor({ send = post, on = reportsOn, later = (fn) => setTimeout(fn, WAIT_MS) } = {}) {
    Object.assign(this, { send, on, later });
    this.said = new Set();
    this.queue = [];
    this.played = 0;
  }

  /** Each label goes out once a visit, and at most MAX_ITEMS of them. */
  add(kind, label) {
    const id = `${kind} ${label}`;
    if (!KINDS.includes(kind) || !label || this.said.has(id) || this.said.size >= MAX_ITEMS || !this.on()) return false;
    this.said.add(id);
    this.queue.push({ kind, label });
    if (this.queue.length === 1) this.later(() => this.flush());
    return true;
  }

  error(kind, details) {
    return !NOISE.test(details?.message ?? '') && this.add(kind, errorLabel(details));
  }

  flush() {
    const items = this.queue.splice(0);
    if (!items.length) return;
    // A report that does not arrive is let go: it must never bother the game.
    try { Promise.resolve(this.send(JSON.stringify({ items }))).catch(() => {}); } catch { /* same */ }
  }

  /** Called with each second of play; tells the speed once, when it has settled. */
  playing(seconds, device, fps) {
    this.played += seconds;
    if (this.speedSaid || this.played < SPEED_AFTER_S) return;
    const now = fps();
    if (!now) return;
    this.speedSaid = true;
    this.add('speed', `${device} ${speedBand(now)}`);
  }
}

/** Only the deployed game, played by a person. */
export function shouldReport(env = import.meta.env ?? {}, where = globalThis.location, nav = globalThis.navigator) {
  return !!env.PROD && where?.protocol === 'https:' && !nav?.webdriver;
}

export function startReports(game, { reports = new GameReports(), readyMs = performance.now() } = {}) {
  const device = deviceKind({ touch: !!game.ui?.isTouch, width: innerWidth, height: innerHeight });
  game.reports = reports;
  reports.add('load', `${device} ${loadBand(readyMs)}`);
  game.bus.on('duilt:age', ({ age }) => reports.add('age', `Age ${age}`));
  game.diagnostics.onError = (kind, details) => reports.error(kind === 'crash' ? 'crash' : 'error', details);
  for (const e of game.diagnostics.errors) reports.error('error', e); // before the title was up
  setInterval(() => {
    if (game.isPlaying && !document.hidden) reports.playing(1, device, () => game.diagnostics.report().recentFPS);
  }, 1000);
  addEventListener('pagehide', () => reports.flush());
  return reports;
}
