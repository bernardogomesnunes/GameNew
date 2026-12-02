// MINI-3 in a real page: a farm with 2 sown crops, Start in its panel, pick a
// crop, tap the soil, wait 3 s, tap to pick, 5 food and 1 seed in the bag, rest shown.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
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
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  mkdirSync('artifacts/minigames', { recursive: true });
  const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `artifacts/minigames/soil-${name}.png`, timeout: 90_000 }); };
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Farm', seed: 71823, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 3, y: Math.floor(p.y), z: Math.floor(p.z) };
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      game.world.setBlock(at.x + dx, at.y - 1, at.z + dz, 21);
      for (let dy = 0; dy <= 2; dy++) game.world.setBlock(at.x + dx, at.y + dy, at.z + dz, 0);
    }
    await game.modelsLoaded;
    const s = { id: 99902, type: 'farm', valid: true, locked: true, tier: 0, seeds: ['carrot', 'potato'], excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
      region: { minX: at.x - 2, maxX: at.x + 2, minY: at.y - 1, maxY: at.y + 2, minZ: at.z - 2, maxZ: at.z + 2 } };
    game.duilt.structures.structures.push(s);
    window.farmCheck = { bag, s };
    game.ui.openBuilding(s, game.buildingActions(s));
  });
  await page.locator('[data-hand-farm]').tap();
  await page.waitForSelector('.soil-bar:not([hidden])');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.soil-chip').length), 2, 'one chip per sown crop');
  assert.equal(await page.evaluate(() => document.querySelector('.soil-bar [data-act]').disabled), true, 'plant is off until a crop is picked');
  // A tap on the picture before a crop is picked does nothing.
  await page.touchscreen.tap(195, 150);
  assert.equal(await page.evaluate(() => window.__game.soilMachine.view.phase), 'idle');
  await shot('pick');
  await page.locator('[data-crop="potato"]').tap();
  await page.waitForFunction(() => /Tap the soil/.test(document.querySelector('.soil-bar [data-soil-say]').textContent));
  await page.touchscreen.tap(195, 150);
  await page.waitForFunction(() => window.__game.soilMachine.view.phase !== 'idle');
  // A tap while it grows does nothing.
  await page.touchscreen.tap(195, 150);
  assert.notEqual(await page.evaluate(() => window.__game.soilMachine.view.phase), 'pulling');
  const bar = () => page.evaluate(() => { const b = document.querySelector('.soil-bar [data-soil-grow]'); return b && { w: b.firstElementChild.getBoundingClientRect().width, of: b.clientWidth, right: b.getBoundingClientRect().right }; });
  const b1 = await bar();
  assert.ok(b1, 'growth bar exists after planting');
  await page.waitForTimeout(700);
  const b2 = await bar();
  assert.ok(b2.w > b1.w, `bar grows: ${b1.w} then ${b2.w}`);
  assert.ok(b2.right <= 390, 'bar fits at 390');
  await shot('grow');
  await page.waitForFunction(() => /Tap to pick/.test(document.querySelector('.soil-bar [data-soil-say]').textContent), null, { timeout: 60_000 });
  const full = await bar();
  assert.ok(Math.abs(full.w - full.of) < 1, `bar full when ripe: ${full.w} of ${full.of}`);
  await shot('ripe');
  await page.touchscreen.tap(195, 150);
  await page.waitForFunction(() => /rests/.test(document.querySelector('.soil-bar [data-soil-say]')?.textContent ?? ''), null, { timeout: 30_000 });
  const done = await page.evaluate(() => ({ say: document.querySelector('.soil-bar [data-soil-say]').textContent,
    food: farmCheck.bag.countOf('potato'), seed: farmCheck.bag.countOf('seeds_potato'), sown: [...farmCheck.s.seeds], full: window.__game.duilt.handWork.fullRest(farmCheck.s), left: window.__game.duilt.handWork.left(farmCheck.s) }));
  await shot('result');
  assert.equal(await bar(), null, 'bar hidden after the pick');
  assert.ok(done.say.startsWith('5 potatoes and 1 potato seed. '), done.say);
  assert.equal(done.food, 5, 'five potatoes');
  assert.equal(done.seed, 1, 'one new potato seed');
  assert.deepEqual(done.sown, ['carrot', 'potato'], 'the planted kind stays sown');
  // The rest is today's full 3-swing round (12:30 for a one-crop farm; this farm has two crops sown).
  const clock = `${Math.floor(done.full / 60)}:${String(done.full % 60).padStart(2, '0')}`;
  assert.ok(done.say.includes(`The farm rests ${clock}.`), done.say);
  assert.equal(done.left, done.full);
  await page.locator('.soil-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.soil-bar').hidden);
  // The panel now shows the rest and a disabled Start.
  await page.evaluate(() => window.__game.ui.openBuilding(farmCheck.s, window.__game.buildingActions(farmCheck.s)));
  await page.waitForSelector('[data-hand-wait]');
  assert.match(await page.locator('[data-hand-wait]').textContent(), /^Start \d+:\d\d$/);
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true);
  // A second world in the same page: its farm 99902 must pay in that world, not read the first world's rest.
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Farm 2', seed: 4412, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 3, y: Math.floor(p.y), z: Math.floor(p.z) };
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      game.world.setBlock(at.x + dx, at.y - 1, at.z + dz, 21);
      for (let dy = 0; dy <= 2; dy++) game.world.setBlock(at.x + dx, at.y + dy, at.z + dz, 0);
    }
    await game.modelsLoaded;
    const s = { id: 99902, type: 'farm', valid: true, locked: true, tier: 0, seeds: ['potato'], excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
      region: { minX: at.x - 2, maxX: at.x + 2, minY: at.y - 1, maxY: at.y + 2, minZ: at.z - 2, maxZ: at.z + 2 } };
    game.duilt.structures.structures.push(s);
    window.farmCheck = { bag, s };
    game.ui.openBuilding(s, game.buildingActions(s));
  });
  await page.locator('[data-hand-farm]').tap();
  await page.waitForSelector('.soil-bar:not([hidden])');
  await page.touchscreen.tap(195, 150);
  await page.waitForFunction(() => /Tap to pick/.test(document.querySelector('.soil-bar [data-soil-say]').textContent), null, { timeout: 60_000 });
  await page.touchscreen.tap(195, 150);
  await page.waitForFunction(() => /rests/.test(document.querySelector('.soil-bar [data-soil-say]')?.textContent ?? ''), null, { timeout: 30_000 });
  assert.equal(await page.evaluate(() => farmCheck.bag.countOf('potato')), 5, 'world 2 gets its 5 potatoes');
  assert.deepEqual(errors, []);
  console.log('PASS farm game: pick, plant, grow, pick; 5 potatoes and 1 seed; rest shown');
} finally { await browser?.close(); await server.close(); }
