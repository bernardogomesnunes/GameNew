import { readFileSync } from 'node:fs';
import { ACCOUNT_AGE, ageFromYear } from '../src/net/accountAge.js';

/** LAUNCH-7: the privacy page, the terms and the age an account needs. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

ok('the age is the one surely reached', ageFromYear('2010', 2026) === 15 && ageFromYear(' 2009 ', 2026) === 16);
ok('nonsense is no age', [ '', 'abc', '10', '2027', '1800', null ].every((v) => ageFromYear(v, 2026) === null));
for (const page of ['privacy', 'terms']) {
  const html = read(`../public/${page}.html`);
  ok(`${page}: every [PLACE TO FILL IN] is filled in`, !/\[[A-Z ]+\]/.test(html));
  ok(`${page}: names the age the game asks for`, html.includes(`You need to be ${ACCOUNT_AGE} to make an account`));
  ok(`${page}: no script, nothing from another site`, !/<script|https?:\/\//.test(html));
}
const ui = read('../src/ui/UIManager.js'), home = read('../src/ui/HomeScreen.js');
ok('linked from the title screen and the account form', [ui, home].every((s) => s.includes('/privacy.html') && s.includes('/terms.html')));

console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
