import { readFileSync, readdirSync, statSync } from 'node:fs';

/** LAUNCH-23: what a first visit has to fetch, and what a second one keeps. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const src = new URL('../src/', import.meta.url).pathname;

const files = new Map();
const walk = (d) => { for (const n of readdirSync(d)) { const p = `${d}${n}`; if (statSync(p).isDirectory()) walk(`${p}/`); else if (n.endsWith('.js')) files.set(p, readFileSync(p, 'utf8')); } };
walk(src);
const first = new Set(), todo = [`${src}main.js`];
while (todo.length) {
  const p = todo.pop();
  if (first.has(p) || !files.has(p)) continue;
  first.add(p);
  for (const m of files.get(p).matchAll(/^\s*(?:import|export)\b[^;'"]*?from\s*'(\.[^']+)'/gm)) todo.push(new URL(m[1], `file://${p}`).pathname);
}
const early = [...first].map((p) => p.slice(src.length));
ok('the walk found the game', first.has(`${src}Game.js`) && first.size > 200);
for (const late of ['games/quarryGame.js', 'games/diceGame.js', 'games/penGame.js', 'render/BuildingGame.js', 'render/PenView.js'])
  ok(`${late} is not in the first download`, !early.includes(late));

const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const cache = (path) => v.headers.find((h) => h.source === path)?.headers.find((h) => h.key === 'Cache-Control')?.value ?? '';
ok('files with a hash in their name are kept for a year', /max-age=31536000, immutable/.test(cache('/assets/(.*)')));
ok('models are kept for a day', /max-age=86400/.test(cache('/models/(.*)')));

console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
