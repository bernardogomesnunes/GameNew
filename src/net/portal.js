/**
 * LAUNCH-48: the game inside a games site (Poki or CrazyGames). Built by
 * `npm run build:portal`, which sets VITE_PORTAL. In the game's own build the
 * name is empty and this file is never fetched.
 *
 * Both sites ask for the same things: say when loading is over, say when
 * play starts and stops, and offer them a moment for an advert between two
 * stretches of play. Neither lets a game sign players in by itself or ask
 * other servers for things, so a portal build has no accounts, no cloud
 * saves and no reports. Worlds are kept in the browser.
 *
 *   https://sdk.poki.com/html5     https://docs.crazygames.com/sdk/intro/
 */
const quietly = async (fn) => { try { return await fn(); } catch (err) { console.warn('portal:', err?.message ?? err); return undefined; } };

export const PORTALS = {
  poki: {
    script: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
    sdk: (w) => w.PokiSDK,
    init: (s) => s.init(),
    loaded: (s) => s.gameLoadingFinished(),
    start: (s) => s.gameplayStart(),
    stop: (s) => s.gameplayStop(),
    pause: (s, hush) => s.commercialBreak(() => hush(true)),
  },
  crazygames: {
    script: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
    sdk: (w) => w.CrazyGames?.SDK,
    init: async (s) => { await s.init(); s.game.loadingStart(); },
    loaded: (s) => s.game.loadingStop(),
    start: (s) => s.game.gameplayStart(),
    stop: (s) => s.game.gameplayStop(),
    pause: (s, hush) => new Promise((done) => s.ad.requestAd('midgame', { adStarted: () => hush(true), adFinished: done, adError: done })),
  },
};

export class Portal {
  constructor(id, { win = globalThis, wait = 4000 } = {}) {
    this.how = PORTALS[id];
    this.win = win;
    this.wait = wait;
    this.sdk = null;
    this.playing = false;   // what the site was last told
    this.wanted = false;
    this.held = false;
    this.been = false;
  }

  /** Never keeps the game waiting: an advert blocker, or no site around it, and the game runs without. */
  async init() {
    const sdk = this.how?.sdk(this.win);
    if (!sdk) return false;
    const late = new Promise((done) => setTimeout(() => done('late'), this.wait));
    const got = await Promise.race([quietly(async () => { await this.how.init(sdk); return 'ready'; }), late]);
    if (got === 'ready') this.sdk = sdk;
    return got === 'ready';
  }

  loaded() { if (this.sdk) quietly(() => this.how.loaded(this.sdk)); }

  /** Whether you are in a world, and whether a loading screen covers it: play is the first without the second. */
  play(on) { this.wanted = on; this.tell(); }
  hold(on) { this.held = on; this.tell(); }

  /** Told once per change: both sites count a second start as a mistake. */
  tell() {
    const on = !!this.wanted && !this.held;
    if (!this.sdk || on === this.playing) return;
    this.playing = on;
    quietly(() => (on ? this.how.start : this.how.stop)(this.sdk));
  }

  /**
   * The moment for an advert: a world being opened or made, behind its loading
   * screen, and not the first of a visit. The site decides whether there is
   * one. `hush` turns the sound off and on.
   */
  async betweenWorlds(hush = () => {}) {
    const first = !this.been;
    this.been = true;
    if (!this.sdk || first) return;
    await quietly(() => this.how.pause(this.sdk, hush));
    hush(false);
  }
}

/** Ties a portal to a running game. */
export async function startPortal(game, id, opts) {
  const portal = new Portal(id, opts);
  if (!await portal.init()) return null;
  game.portal = portal;
  portal.loaded();
  portal.play(!!game.isPlaying);
  game.bus.on('game:phase', ({ phase }) => portal.play(phase === 'playing'));
  return portal;
}
