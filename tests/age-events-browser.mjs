// LAUNCH-39 in a real page, on a phone: the rain and a visitor.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const server = await createServer({ configFile: false, envDir: false,
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false,
    fs: { allow: [process.cwd(), fileURLToPath(new URL('../../../../', import.meta.resolve('vite')))] } } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  const shot = async (n) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
  await page.evaluate(async () => {
    const g = window.__game;
    g.newWorld({ mode: 'duilt', name: 'Events', seed: 71823, silent: true });
    g.ui.hideBlocker();
    await g.modelsLoaded;
    await new Promise((r) => setTimeout(r, 2500));
    document.querySelector('.story-skip')?.click();
    g.duilt.territory.setAge(2);
    g.duilt.ageEventDue(); g.duilt.ageEvents.due = 0;
  });
  // Age 2: rain, in one draw call, and a card that tells of it.
  await page.waitForFunction(() => window.__game.rainView.level > 0.9, null, { timeout: 90_000 });
  assert.equal(await page.evaluate(() => window.__game.rainView.drops.visible && window.__game.dayCycle.storm > 0.9), true);
  await shot('rain');
  // It stops by itself and the sky clears.
  await page.evaluate(() => { window.__game.duilt.ageEvents.rain = 0.01; });
  await page.waitForFunction(() => window.__game.rainView.level === 0 && window.__game.dayCycle.storm === 0, null, { timeout: 90_000 });
  // Age 3: the pedlar asks. The cross puts her off, then an answer pays.
  const ask = () => page.evaluate(() => { const d = window.__game.duilt; d.territory.setAge(3); d.ageEventDue(); d.ageEvents.due = 0; });
  await ask();
  await page.waitForSelector('.confirm-card');
  assert.match(await page.locator('.confirm-title').textContent(), /pedlar/);
  await shot('pedlar');
  await page.locator('.confirm-card [data-no]').tap();
  await page.waitForSelector('.confirm-card', { state: 'detached' });
  assert.ok(await page.evaluate(() => window.__game.duilt.ageEvents.due > window.__game.duilt.days), 'asked again later');
  const seeds = () => page.evaluate(() => { const i = window.__game.duilt.inventory; return ['seeds_carrot', 'seeds_potato', 'seeds_cabbage'].map((id) => i.countOf(id)); });
  // Said yes to without food: a word about it, and no card again until there is some.
  await page.evaluate(() => { const i = window.__game.duilt.inventory; for (const id of i.heldIds()) i.remove(id, i.countOf(id)); });
  await ask();
  await page.waitForSelector('.confirm-card');
  await page.locator('.confirm-card [data-yes]').tap();
  await page.waitForSelector('.confirm-card', { state: 'detached' });
  await page.evaluate(() => { window.__game.duilt.ageEvents.due = 0; });
  assert.equal(await page.evaluate(() => window.__game.duilt.ageEventDue()), null, 'no card while there is no food');
  const had = await seeds(); // a new world starts with a few
  await page.evaluate(() => window.__game.duilt.inventory.add('apple', 3));
  await ask();
  await page.waitForSelector('.confirm-card');
  await page.locator('.confirm-card [data-yes]').tap();
  await page.waitForFunction(() => window.__game.duilt.ageEvents.done.includes('pedlar'));
  assert.deepEqual((await seeds()).map((n, k) => n - had[k]), [3, 3, 2]);
  assert.deepEqual(errors, []);
  console.log('PASS the first rain comes and goes; the pedlar asks, waits, and pays');
} finally { await browser?.close(); await server.close(); }
