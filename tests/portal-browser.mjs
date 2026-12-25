// LAUNCH-48: the Poki build, run inside a frame in a folder, the way the site does: it starts, asks no other server, and says when play starts.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { build } from 'vite';
import { chromium } from 'playwright';

const dir = await mkdtemp(join(tmpdir(), 'portal-'));
await build({ mode: 'poki', logLevel: 'error', build: { outDir: dir, emptyOutDir: true } });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const missing = [];
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/') return res.setHeader('content-type', 'text/html').end('<iframe src="/games/77/index.html" style="width:800px;height:450px;border:0"></iframe>');
  try {
    if (!path.startsWith('/games/77/')) throw new Error('outside the folder');
    const body = await readFile(join(dir, path.slice('/games/77/'.length)));
    res.setHeader('content-type', TYPES[extname(path)] ?? 'application/octet-stream').end(body);
  } catch { missing.push(path); res.statusCode = 404; res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 820, height: 470 } });
  const outside = [], errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.includes('poki-sdk.js')) {
      return route.fulfill({ contentType: 'text/javascript', body: `window.said = []; const s = (w) => (...a) => { said.push(w); a[0]?.(); return Promise.resolve(); };
        window.PokiSDK = { init: s('init'), gameLoadingFinished: s('loaded'), gameplayStart: s('start'), gameplayStop: s('stop'), commercialBreak: s('ad') };` });
    }
    if (new URL(url).hostname === '127.0.0.1' || /^(blob|data):/.test(url)) return route.continue();
    outside.push(url);
    return route.abort();
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const game = await (await page.waitForSelector('iframe')).contentFrame();
  await game.waitForFunction(() => window.said?.includes('loaded'), null, { timeout: 120_000 });
  assert.equal(await game.evaluate(() => window.said.includes('start')), false, 'the title is not play');
  await game.locator('[data-new]').first().click();
  assert.equal(await game.locator('#home-account:visible, [data-account]:visible').count(), 0, 'no sign-in');
  await game.locator('[data-next]').click();
  await game.locator('[data-create]').click();
  await game.waitForFunction(() => document.querySelector('.story-skip')?.offsetParent || window.said.includes('start'), null, { timeout: 120_000 });
  await game.evaluate(() => document.querySelector('.story-skip')?.click());
  await game.waitForFunction(() => window.said.at(-1) === 'start', null, { timeout: 60_000 });
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/portal.png` });
  assert.deepEqual(outside, [], 'no other server is asked');
  assert.deepEqual(missing.filter((p) => p !== '/favicon.ico'), [], 'every file is in the folder');
  assert.deepEqual(errors, []);
  console.log('PASS the Poki build runs in a frame in a folder, asks no other server, and says when play starts');
} finally { await browser?.close(); server.close(); await rm(dir, { recursive: true, force: true }); }
