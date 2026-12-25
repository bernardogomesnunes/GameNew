// MINI-3, MINI-14 in a real page: a farm with 2 sown crops, Start in its panel, Leave cancels,
// then a packet, 5 holes, the watering can, 5 picks: 5 food and 1 seed in the bag, rest shown.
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
  // Screen pixel of a thing in the close-up: plot i's block, or seed packet k.
  const px = (what, i) => page.evaluate(({ what, i }) => {
    const sh = window.__game.buildingGame, v = sh.round.view, cam = window.__game.camera;
    cam.updateMatrixWorld(true);
    const o = what === 'packet' ? v.packets[i] : what === 'weed' ? v.weedMesh : v.plots[i].block;
    const p = o.getWorldPosition(new window.__game.camera.position.constructor()).project(cam);
    return { x: Math.round(((p.x + 1) / 2) * innerWidth), y: Math.round(((1 - p.y) / 2) * innerHeight) };
  }, { what, i });
  const tapAt = async (what, i) => { const p = await px(what, i); await page.touchscreen.tap(p.x, p.y); };
  const bagNow = () => page.evaluate(() => ({ potato: farmCheck.bag.countOf('potato'), seed: farmCheck.bag.countOf('seeds_potato'), left: window.__game.duilt.handWork.left(farmCheck.s) }));
  const phases = () => page.evaluate(() => window.__game.buildingGame.round.view.plots.map((p) => p.phase));
  const hint = () => page.evaluate(() => document.querySelector('.game-bar [data-say]')?.textContent ?? '');
  // Round 1: sow two holes and Leave. Nothing is given, nothing rests, and it starts again at once.
  await page.locator('[data-hand-farm]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.game-bar [data-slot]').length), 0, 'no tool tray in the farm game');
  assert.match(await hint(), /seed packet/, 'two crops sown: the first step is a packet');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.packets.length), 2, 'one packet per sown crop');
  await tapAt('packet', 1);
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.kind), 'potato', 'the second packet is potato');
  await tapAt('plot', 0); await tapAt('plot', 1);
  assert.deepEqual((await phases()).map((x) => x === 'empty'), [false, false, true, true, true], 'two holes are sown');
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  assert.deepEqual(await bagNow(), { potato: 0, seed: 0, left: 0 }, 'Leave mid-round: nothing given, no rest');
  assert.equal(await page.evaluate(() => window.__game.camera.view?.enabled ?? false), false, 'view offset cleared');
  // Round 2: the full play.
  await page.evaluate(() => window.__game.ui.openBuilding(farmCheck.s, window.__game.buildingActions(farmCheck.s)));
  await page.waitForSelector('[data-hand-farm]');
  assert.match(await page.locator('.hand-work .dim').first().textContent(), /Sow the 5 holes, water the row/);
  await page.locator('[data-hand-farm]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  // A slow software renderer: hold growth while the test taps and drags (the clocks are in soil-view.test.mjs).
  await page.evaluate(() => { const v = window.__game.buildingGame.round.view; v.weedRound = false; v.need = () => 600; });
  await shot('pick');
  await tapAt('packet', 1);
  await page.waitForFunction(() => /Tap a hole/.test(document.querySelector('.game-bar [data-say]').textContent));
  // A tap on the soil beside the row does nothing.
  await page.touchscreen.tap(195, 20);
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.sown), 0);
  for (let i = 0; i < 5; i++) await tapAt('plot', i);
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.sown), 5, '5 taps sow 5 holes');
  await page.waitForFunction(() => /Drag across the bed/.test(document.querySelector('.game-bar [data-say]').textContent), null, { timeout: 10_000 });
  // Water: press on the first plant and drag through all five: three behind, two before.
  const path = []; for (let i = 0; i < 5; i++) path.push(await px('plot', i));
  const a = path[0];
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  for (let i = 1; i < 5; i++) for (let k = 1; k <= 4; k++) await page.mouse.move(path[i - 1].x + ((path[i].x - path[i - 1].x) * k) / 4, path[i - 1].y + ((path[i].y - path[i - 1].y) * k) / 4);
  // Every width the growth bar has, from the first frame on: a slow machine can
  // be done growing before a second look from out here.
  await page.evaluate(() => {
    const seen = window.__bar = [];
    const look = () => { const b = document.querySelector('.game-bar [data-progress]'); if (b) seen.push(b.firstElementChild.getBoundingClientRect().width); if (seen.length < 4000) requestAnimationFrame(look); };
    look();
  });
  await page.mouse.up();
  await page.evaluate(() => { delete window.__game.buildingGame.round.view.need; });
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.plots.every((p) => p.watered)), true, `one drag waters the row ${await page.evaluate(() => JSON.stringify(window.__game.buildingGame.round.view.plots.map((p) => [p.phase, p.watered])))} ${JSON.stringify(path)}`);
  await shot('watered');
  const bar = () => page.evaluate(() => { const b = document.querySelector('.game-bar [data-progress]'); return b && { w: b.firstElementChild.getBoundingClientRect().width, of: b.clientWidth, right: b.getBoundingClientRect().right }; });
  const b2 = await bar();
  assert.ok(b2, 'the growth bar exists');
  assert.ok(b2.right <= 390, 'bar fits at 390');
  await page.waitForFunction(() => /glowing/.test(document.querySelector('.game-bar [data-say]').textContent), null, { timeout: 30_000 });
  const full = await bar();
  const widths = await page.evaluate(() => window.__bar);
  assert.ok(new Set(widths.map(Math.round)).size > 2 && Math.min(...widths) < full.w, `bar grows: ${[...new Set(widths.map(Math.round))].join(' ')}`);
  assert.ok(Math.abs(full.w - full.of) < 1, `bar full when ripe: ${full.w} of ${full.of}`);
  await shot('ripe');
  for (let i = 0; i < 5; i++) {
    await tapAt('plot', i);
    const n = i + 1;
    assert.equal(await page.evaluate((id) => window.__game.buildingGame.round.view.picked, n), n);
  }
  assert.match(await page.evaluate(() => document.querySelector('.game-bar [data-chips]').textContent), /5 Potato/, 'the made list shows 5 potatoes');
  await page.waitForFunction(() => document.querySelector('.game-bar [data-rest]'), null, { timeout: 30_000 });
  const done = await page.evaluate(() => ({ chips: document.querySelector('.game-bar [data-chips]').textContent, rest: document.querySelector('.game-bar [data-rest]').textContent,
    food: farmCheck.bag.countOf('potato'), seed: farmCheck.bag.countOf('seeds_potato'), sown: [...farmCheck.s.seeds], full: window.__game.duilt.handWork.fullRest(farmCheck.s), left: window.__game.duilt.handWork.left(farmCheck.s) }));
  await shot('result');
  assert.match(done.chips, /5 Potato/);
  assert.match(done.chips, /1 Potato Seed/i);
  assert.equal(done.food, 5, 'five potatoes');
  assert.equal(done.seed, 1, 'one new potato seed');
  assert.deepEqual(done.sown, ['carrot', 'potato'], 'the planted kind stays sown');
  const clock = `${Math.floor(done.full / 60)}:${String(done.full % 60).padStart(2, '0')}`;
  assert.equal(done.rest, `Rests ${clock}`);
  assert.equal(done.left, done.full);
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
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
  await page.waitForSelector('.game-bar:not([hidden])');
  for (let i = 0; i < 5; i++) await tapAt('plot', i);
  await page.waitForFunction(() => window.__game.buildingGame.round.view.allRipe, null, { timeout: 60_000 });
  for (let i = 0; i < 5; i++) await tapAt('plot', i);
  await page.waitForFunction(() => document.querySelector('.game-bar [data-rest]'), null, { timeout: 30_000 });
  assert.equal(await page.evaluate(() => farmCheck.bag.countOf('potato')), 5, 'world 2 gets its 5 potatoes');
  assert.deepEqual(errors, []);
  console.log('PASS farm game: packet, 5 holes, water, 5 picks; 5 potatoes and 1 seed; Leave cancels; rest shown');
} finally { await browser?.close(); await server.close(); }
