// LAUNCH-48: the build for a games site, and what the game tells the site.
import { readFileSync } from 'node:fs';
import { Portal, PORTALS } from '../src/net/portal.js';
import { portalBuild } from '../scripts/portalBuild.js';

let f = 0;
const ok = (name, good) => { if (!good) f++; console.log(`${good ? 'PASS' : 'FAIL'} ${name}`); };
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

ok('the game\'s own build is untouched', Object.keys(portalBuild('production')).join() === 'name');
const poki = portalBuild('poki'), c = poki.config();
ok('files ask for each other by relative address, in a folder of their own', c.base === './' && c.build.outDir === 'dist-poki');
ok('no cloud, so no accounts and no other server', c.define['import.meta.env.VITE_NEON_URL'] === '""');
const page = poki.transformIndexHtml(html);
ok('the site\'s script comes first', page.tags[0].attrs.src === PORTALS.poki.script && page.tags[0].injectTo === 'head-prepend');
ok('the share card and the home screen app are left out, the rest stays', !/og:|twitter:|webmanifest/.test(page.html) && /<title>Duilt/.test(page.html) && /name="viewport"/.test(page.html));

const site = (id) => {
  const said = [], say = (w, r) => (...a) => { said.push(w); return r?.(...a); };
  const win = id === 'poki'
    ? { PokiSDK: { init: say('init', async () => {}), gameLoadingFinished: say('loaded'), gameplayStart: say('start'), gameplayStop: say('stop'), commercialBreak: say('ad', async (before) => before()) } }
    : { CrazyGames: { SDK: { init: say('init', async () => {}), game: { loadingStart: say('loading'), loadingStop: say('loaded'), gameplayStart: say('start'), gameplayStop: say('stop') },
      ad: { requestAd: say('ad', (kind, h) => { h.adStarted(); h.adFinished(); }) } } } };
  return { said, win };
};
for (const id of ['poki', 'crazygames']) {
  const { said, win } = site(id), p = new Portal(id, { win }), sound = [];
  ok(`${id}: ready`, await p.init());
  p.loaded();
  p.play(false); p.play(true); p.play(true); p.play(false);
  ok(`${id}: each start and stop is told once`, said.filter((s) => s === 'start').length === 1 && said.filter((s) => s === 'stop').length === 1);
  await p.betweenWorlds((q) => sound.push(q));
  ok(`${id}: no advert before the first world`, !said.includes('ad') && !sound.length);
  said.length = 0;
  p.play(true); p.hold(true); // the next world is loading
  await p.betweenWorlds((q) => sound.push(q));
  p.hold(false);
  ok(`${id}: stop, advert, start, and the sound comes back`, said.join() === 'start,stop,ad,start' && sound.join() === 'true,false');
}
{
  const quiet = new Portal('poki', { win: {} });
  ok('an advert blocker: the game runs without the site', await quiet.init() === false);
  quiet.play(true); await quiet.betweenWorlds();
  const slow = new Portal('poki', { win: { PokiSDK: { init: () => new Promise(() => {}) } }, wait: 20 });
  ok('and a site that never answers holds nothing up', await slow.init() === false);
  const w = site('poki'); w.win.PokiSDK.commercialBreak = async () => { throw new Error('no fill'); };
  const p = new Portal('poki', { win: w.win }); await p.init(); await p.betweenWorlds();
  let last = null; const warn = console.warn; console.warn = () => {}; await p.betweenWorlds((q) => { last = q; }); console.warn = warn;
  ok('an advert that fails gives the sound back', last === false);
}
process.exit(f ? 1 : 0);
