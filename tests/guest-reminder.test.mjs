import { remindGuest } from '../src/game/GameSave.js';
import { ownAuthUrl } from '../src/net/cloudConfig.js';

/** LAUNCH-3: a guest is told, now and then, that the world lives only in this browser. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
const DAY = 86400000, T = 1e12;
const make = (over = {}) => {
  const said = [], opened = [];
  return { said, opened, worldIsLocal: true, cloud: { signedIn: false }, duilt: { age: 2 }, ui: { toast: (t) => said.push(t), openPanel: (p) => opened.push(p) }, ...over };
};
ok('not at Age 1', !remindGuest.call(make({ duilt: { age: 1 } }), T));
ok('not signed in to an account already', !remindGuest.call(make({ cloud: { signedIn: true } }), T));
ok('not for a world on the account', !remindGuest.call(make({ worldIsLocal: false }), T));
ok('not in a build with no accounts', !remindGuest.call(make({ cloud: null }), T));
const g = make();
ok('from Age 2 it says so', remindGuest.call(g, T) && /only on this device/.test(g.said[0].title));
g.said[0].action.onClick();
ok('  with a way to sign in', g.opened[0] === 'panel-account');
ok('  and not again the same day', !remindGuest.call(g, T + DAY));
ok('  but again after three', remindGuest.call(g, T + 3 * DAY + 1));

// LAUNCH-2: a deployed game signs in through its own address (tests/neon-auth.test.mjs).
const site = { protocol: 'https:', origin: 'https://duilt.test' };
ok('a deployed game signs in through its own address', ownAuthUrl({ PROD: true }, site) === 'https://duilt.test/neon-auth');
ok('  a local or test build goes straight to the service', ownAuthUrl({ PROD: false }, site) === undefined
  && ownAuthUrl({ PROD: true }, { protocol: 'http:', origin: 'http://localhost' }) === undefined && ownAuthUrl({}, undefined) === undefined);

console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
