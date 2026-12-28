// "Report a problem" in a real page, on a phone both ways and on a computer: the card fits,
// typing in it does not move the player, a report that did not arrive keeps the words, and
// what goes out is the words, the Age, the device and the version.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const server = await createServer({ configFile: false, envDir: false,
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser;
const pass = (s) => console.log(`PASS ${s}`);
try {
  await server.listen();
  mkdirSync('artifacts/phone', { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1' });
  const errors = [], sent = [];
  let status = 202;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.pathname === '/api/report') { sent.push(r.request().postDataJSON()); return r.fulfill({ status }); }
    return ['127.0.0.1', ''].includes(url.hostname) ? r.continue() : r.abort();
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (document.querySelector('#loading')?.classList.contains('ld-gone') ?? true), null, { timeout: 120_000 });
  await page.evaluate(() => {
    const g = window.__game;
    g.newWorld({ mode: 'duilt', name: 'Anna', seed: 71823, silent: true });
    g.ui.refreshForMode(); g.ui.hideBlocker();
    g.renderer.render = () => {}; // the card is what is under test
  });
  const open = async () => {
    await page.evaluate(() => window.__game.ui.openPanel('panel-menu'));
    await page.locator('[data-menu="menu-problem"]').tap();
    await page.locator('#problem-words').waitFor();
  };
  for (const [width, height] of [[390, 844], [844, 390], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await open();
    const b = await page.locator('.name-card').boundingBox();
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height, `${width}x${height}: the card fits (${JSON.stringify(b)})`);
    const send = await page.locator('.name-card [data-yes]').boundingBox();
    assert.ok(send.height >= 44 && send.y + send.height <= height, `${width}x${height}: Send is on the screen and big enough to tap`);
    await page.screenshot({ path: `artifacts/phone/problem-${width}x${height}.png` });
    await page.locator('.name-card [data-no]').tap();
  }
  pass('the card fits a phone both ways and a computer');

  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  await page.locator('[data-yes]').tap();
  assert.match(await page.locator('#problem-error').innerText(), /few words/);
  assert.equal(sent.length, 0);
  const before = await page.evaluate(() => [window.__game.player.keys.size, window.__game.ui.panels.isOpen('panel-menu')]);
  await page.keyboard.type('The pig ate my bag, write to anna@mail.test');
  assert.deepEqual(await page.evaluate(() => [window.__game.player.keys.size, window.__game.ui.panels.isOpen('panel-menu')]), before, 'the letters stay in the card');
  await page.locator('[data-yes]').tap();
  await page.locator('#problem-error:not([hidden])').waitFor();
  assert.match(await page.locator('#problem-error').innerText(), /did not arrive/);
  await page.locator('.name-card [data-no]').tap();
  await open();
  assert.match(await page.locator('#problem-words').inputValue(), /The pig ate my bag/, 'the words are there when the card opens again');
  pass('nothing empty is sent, letters stay in the card, and words that did not arrive are kept');

  status = 204;
  await page.locator('[data-yes]').tap();
  await page.locator('.name-card').waitFor({ state: 'detached' });
  assert.match(await page.locator('#toast-stack').innerText(), /Report sent/);
  assert.deepEqual(sent.at(-1), { problem: { words: 'The pig ate my bag, write to [email]', age: 1, device: 'iPhone, Safari', version: 'local' } });
  await open();
  assert.equal(await page.locator('#problem-words').inputValue(), '');
  pass('the words, the Age, the device and the version go out, and nothing else');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
