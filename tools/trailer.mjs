#!/usr/bin/env node
/**
 * Films the trailer (LAUNCH-47): 30 seconds of the real game, a frame at a
 * time, so a machine with no graphics card gives the same film as a fast one.
 * The shots and their words are in tools/trailer/shots.mjs, the sound in
 * tools/trailer/sound.mjs. Needs ffmpeg on the path.
 *
 *   node tools/trailer.mjs --out DIR                      the film and the store pictures
 *   node tools/trailer.mjs --out DIR --draft 3            three small frames of each shot
 *   node tools/trailer.mjs --out DIR --shots war,sky      only these; the rest are kept
 *
 *   --size WxH   default 1920x1080 (640x360 with --draft)
 *   --join       only put together what is already filmed
 *   --stills     only the store pictures
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CUT, END, FPS, STILLS, install } from './trailer/shots.mjs';
import { soundtrack } from './trailer/sound.mjs';

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const key = process.argv[i].replace(/^--/, '');
  args[key] = ['join', 'stills'].includes(key) ? true : process.argv[++i];
}
if (!args.out) { console.error('Usage: node tools/trailer.mjs --out DIR [--draft N] [--shots a,b] [--size WxH] [--join] [--stills]'); process.exit(2); }
const out = resolve(args.out), draft = Number(args.draft ?? 0);
const [width, height] = (args.size ?? (draft ? '640x360' : '1920x1080')).split('x').map(Number);
const only = args.shots?.split(',');
const bad = only?.filter((id) => !CUT.some((s) => s.id === id));
if (bad?.length) { console.error(`No such shot: ${bad.join(', ')}`); process.exit(2); }
mkdirSync(join(out, 'frames'), { recursive: true });
mkdirSync(join(out, 'pictures'), { recursive: true });
const save = (path, url) => writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));

const server = await createServer({ logLevel: 'error', define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
try {
  if (!args.join) await film();
  if (!draft && !args.stills) await put();
} finally { await browser.close(); await server.close(); }
process.exit(0);

async function film() {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(600_000);
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__game && !window.__game.booting && window.__game.title?.peopled, null);
  await page.evaluate(() => window.__game.modelsLoaded);
  await page.evaluate(() => {
    const g = window.__game, bag = g.duilt.inventory;
    g.ui.hideBlocker();
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    ['axe', 'pickaxe'].forEach((id, i) => { bag.slots[i] = { id, count: 1, wear: 0 }; });
    bag.changed();
    g.ui.buildHotbar();
  });
  await page.evaluate(install, { fps: FPS, axe: 0 });
  // The showcase is another world, so its shots are filmed last.
  for (const shot of [...CUT].sort((a, b) => !!a.world - !!b.world)) {
    if (only && !only.includes(shot.id)) continue;
    const began = Date.now(), n = Math.round(shot.seconds * FPS);
    await page.evaluate(([id, s]) => window.__trailer.start(id, s), [shot.id, shot.seconds]);
    const wanted = new Set(draft ? Array.from({ length: draft }, (_, j) => Math.round(((j + 0.5) / draft) * (n - 1))) : args.stills ? [] : null);
    const stills = draft ? [] : STILLS.filter(([id]) => id === shot.id).map(([, k]) => Math.round(k * (n - 1)));
    const last = draft ? Math.max(...wanted) : args.stills ? Math.max(-1, ...stills) : n - 1;
    for (let i = 0; i <= last; i++) {
      const png = stills.includes(i);
      const pic = await page.evaluate(([i, n, type]) => window.__trailer.frame(i, n, { type }), [i, n, png ? 'image/png' : 'image/jpeg']);
      if (png) save(join(out, 'pictures', `${shot.id}.png`), pic);
      if (draft ? wanted.has(i) : !args.stills) {
        const file = join(out, 'frames', `${shot.id}-${String(i).padStart(4, '0')}.jpg`);
        if (png) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(out, 'pictures', `${shot.id}.png`), '-q:v', '2', '-pix_fmt', 'yuvj420p', file]);
        else save(file, pic);
      }
    }
    await page.evaluate(() => window.__trailer.stop());
    console.log(`${shot.id}: ${last + 1} frames in ${((Date.now() - began) / 1000).toFixed(0)} s`);
  }
  await page.close();
}

/** The words, each as a see-through picture the size of the film. */
async function words() {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.route('**/words', (r) => r.fulfill({ contentType: 'text/html', body: `<style>
    @font-face { font-family: P; font-weight: 700; src: url(/fonts/pixelify-sans-latin-700-normal.woff2); }
    body { margin: 0; width: 100vw; height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
      font: 700 ${height * 0.1}px P; font-variant-ligatures: none; color: #fff; background: transparent; box-sizing: border-box; padding-bottom: ${height * 0.09}px; }
    b { font-weight: 700; -webkit-text-stroke: .12em #1d1530; paint-order: stroke fill; text-shadow: 0 .07em 0 #1d1530, 0 0 .6em #1d1530; }
    .end { justify-content: center; padding: 0; gap: ${height * 0.02}px; }
    .end b:first-child { font-size: ${height * 0.26}px; line-height: 1; }
  </style><body></body>` }));
  await page.goto(`${url}words`);
  const shoot = async (name, lines, end = false) => {
    await page.evaluate(async ([lines, end]) => {
      document.body.className = end ? 'end' : '';
      document.body.replaceChildren(...lines.map((l) => Object.assign(document.createElement('b'), { textContent: l })));
      await document.fonts.load('700 40px P');
      await document.fonts.ready;
    }, [lines, end]);
    await page.screenshot({ path: join(out, `${name}.png`), omitBackground: true });
  };
  let n = 0;
  const cards = [];
  for (const s of CUT) for (const [text, seconds] of Array.isArray(s.text) ? s.text : [[s.text, s.seconds]]) {
    if (cards.at(-1)?.text !== text) { cards.push({ text, file: `words-${n}`, seconds: 0 }); await shoot(`words-${n++}`, [text]); }
    cards.at(-1).seconds += seconds;
  }
  await shoot('words-end', [END.title, END.text], true);
  await page.close();
  return cards;
}

async function put() {
  const missing = CUT.filter((s) => !existsSync(join(out, 'frames', `${s.id}-0000.jpg`)));
  if (missing.length) { console.error(`Not filmed yet: ${missing.map((s) => s.id).join(', ')}`); return; }
  const ff = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a], { stdio: 'inherit' });
  const cards = await words();
  const total = CUT.reduce((s, c) => s + c.seconds, 0) + END.seconds;
  writeFileSync(join(out, 'sound.wav'), soundtrack(CUT, END));
  // Every frame in order, the last one held behind the name.
  const list = [];
  for (const s of CUT) for (let i = 0; i < Math.round(s.seconds * FPS); i++) list.push(join(out, 'frames', `${s.id}-${String(i).padStart(4, '0')}.jpg`));
  for (let i = 0, last = list.at(-1); i < END.seconds * FPS; i++) list.push(last);
  writeFileSync(join(out, 'frames.txt'), list.map((f) => `file '${f}'\nduration ${1 / FPS}`).join('\n'));
  const inputs = ['-f', 'concat', '-safe', '0', '-r', String(FPS), '-i', join(out, 'frames.txt')];
  const filters = [];
  let at = 0, v = '0:v';
  const lay = (file, from, to, dim) => {
    const k = inputs.filter((x) => x === '-i').length;
    inputs.push('-loop', '1', '-framerate', String(FPS), '-t', String(total), '-i', join(out, `${file}.png`));
    filters.push(`[${k}:v]format=rgba,fade=t=in:st=${from}:d=0.2:alpha=1,fade=t=out:st=${(to - 0.2).toFixed(3)}:d=0.2:alpha=1[w${k}]`);
    if (dim) { filters.push(`[${v}]drawbox=c=black@0.35:t=fill:enable='gte(t,${from})'[d${k}]`); v = `d${k}`; }
    filters.push(`[${v}][w${k}]overlay=enable='between(t,${from},${to})'[v${k}]`);
    v = `v${k}`;
  };
  for (const c of cards) { lay(c.file, at + 0.15, at + c.seconds, false); at += c.seconds; }
  lay('words-end', at, total + 1, true);
  filters.push(`[${v}]fade=t=in:st=0:d=0.4:color=white,fade=t=out:st=${total - 0.6}:d=0.6,format=yuv420p[film]`);
  const k = inputs.filter((x) => x === '-i').length;
  inputs.push('-i', join(out, 'sound.wav'));
  ff(...inputs, '-filter_complex', filters.join(';'), '-map', '[film]', '-map', `${k}:a`, '-t', String(total), '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', join(out, 'duilt-trailer.mp4'));
  console.log(`${join(out, 'duilt-trailer.mp4')}  ${total} s, ${(readFileSync(join(out, 'duilt-trailer.mp4')).length / 1e6).toFixed(1)} MB`);
}
