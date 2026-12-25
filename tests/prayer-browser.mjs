// MINI-15 in a real page: a temple with a real altar block, Start in its panel opens the praying close-up.
// Leave mid-round pays nothing, rests nothing, restores the altar block; a wrong candle puts the verse out;
// 3 verses by touch, the hold on the picture (let go early, then through), the result card, the rest, and
// the panel resting afterwards. PRAYER_VIEWPORT=1280x720 runs it on a desktop screen.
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
  const [vw, vh] = (process.env.PRAYER_VIEWPORT || '390x780').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, isMobile: vw < 600, hasTouch: true, deviceScaleFactor: 1 });
  page.setDefaultTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  mkdirSync('artifacts/minigames', { recursive: true });
  const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `artifacts/minigames/prayer-${name}${vw < 600 ? '' : `-${vw}x${vh}`}.png`, timeout: 90_000 }); };
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Temple', seed: 71824, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 3, y: Math.floor(p.y), z: Math.floor(p.z) };
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
      game.world.setBlock(at.x + dx, at.y - 1, at.z + dz, 17);
      for (let dy = 0; dy <= 6; dy++) game.world.setBlock(at.x + dx, at.y + dy, at.z + dz, 0);
    }
    game.world.setBlock(at.x, at.y, at.z, 32); // the altar: a marble table
    game.remeshDirty();
    await game.modelsLoaded;
    const s = { id: 99921, type: 'temple', valid: true, locked: true, tier: 2, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
      region: { minX: at.x - 3, maxX: at.x + 3, minY: at.y, maxY: at.y + 4, minZ: at.z - 3, maxZ: at.z + 3 } };
    game.duilt.structures.structures.push(s);
    window.pray = { bag, s, at };
    window.open = () => game.ui.openBuilding(s, game.buildingActions(s));
    window.altarBlock = () => game.world.getBlock(at.x, at.y, at.z);
    window.devotion = () => bag.slots.reduce((n, x) => n + (x?.id === 'devotion' ? x.count : 0), 0);
    window.round = () => game.buildingGame.round;
    window.pixel = (obj) => { const c = obj.getWorldPosition(obj.position.clone()).project(game.camera); return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]; };
    window.open();
  });
  // The panel: the temple's game with its text and a Start button.
  assert.match(await page.locator('[data-hand]').textContent(), /Pray/);
  assert.match(await page.locator('[data-hand]').textContent(), /candles/);
  // Round 1, left mid-round: the world's altar block stays; nothing paid, no rest.
  await page.locator('[data-hand-temple]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  assert.equal(await page.evaluate(() => !!window.__game.closeUp?.active), true, 'the close-up is open');
  assert.equal(await page.evaluate(() => window.altarBlock()), 32, 'the chapel is a set of its own: the world keeps its altar block');
  assert.equal(await page.evaluate(() => document.querySelector('.game-bar [data-act]').textContent), 'Pray');
  assert.equal(await page.evaluate(() => document.querySelector('.game-bar [data-say]').textContent), 'Watch verse 1 of 3.');
  await shot('watch');
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  assert.equal(await page.evaluate(() => window.altarBlock()), 32, 'the altar block is still there after Leave');
  assert.deepEqual(await page.evaluate(() => [window.devotion(), window.__game.duilt.handWork.left(window.pray.s)]), [0, 0], 'Leave pays nothing and rests nothing');
  // Round 2: play.
  await page.evaluate(() => window.open());
  await page.locator('[data-hand-temple]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  const phase = (p) => page.waitForFunction((p) => window.round().phase === p, p, { timeout: 60_000 });
  const tapCandle = async (i) => {
    const [x, y] = await page.evaluate((i) => window.pixel(window.round().candles[i]), i);
    await page.touchscreen.tap(x, y);
  };
  // A tap during the watch does nothing.
  await tapCandle(0);
  assert.equal(await page.evaluate(() => window.round().entered), 0, 'taps during the watch do nothing');
  await phase('input');
  await shot('input');
  // A wrong candle puts the verse out and shows it again.
  const wrong = await page.evaluate(() => [0, 1, 2, 3, 4].find((i) => i !== window.round().verses[0][0]));
  await tapCandle(wrong);
  assert.equal(await page.evaluate(() => window.round().phase), 'out');
  assert.match(await page.locator('.game-bar [data-say]').textContent(), /Wrong candle/);
  await phase('show');
  await phase('input');
  // 3 verses, 3 then 4 then 5 candles, the last one by the Pray button.
  for (let v = 0; v < 3; v++) {
    await phase('input');
    assert.equal(await page.evaluate(() => window.round().verse), v);
    const seq = await page.evaluate(() => window.round().verses[window.round().verse]);
    assert.equal(seq.length, 3 + v, `verse ${v + 1} has ${3 + v} candles`);
    for (let k = 0; k < seq.length; k++) {
      if (v === 2 && k === seq.length - 1) await page.locator('.game-bar [data-act]').tap();
      else await tapCandle(seq[k]);
    }
  }
  await phase('pray');
  assert.equal(await page.evaluate(() => window.devotion()), 0, 'nothing is paid before the hold');
  assert.equal(await page.locator('.game-bar [data-say]').textContent(), 'Hold Pray while the light rises.');
  await shot('hold');
  // Hold on the altar for a moment, let go: the light falls back and nothing is paid.
  const [ax, ay] = await page.evaluate(() => window.pixel(window.round().altarMesh));
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.waitForFunction(() => window.round().held > 0.3);
  await page.mouse.up();
  await page.waitForFunction(() => window.round().held === 0, null, { timeout: 30_000 });
  assert.equal(await page.evaluate(() => window.devotion()), 0, 'letting go early pays nothing');
  // Hold the Pray button through.
  const b = await page.locator('.game-bar [data-act]').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => window.__game.buildingGame.result?.ok, null, { timeout: 90_000 });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => window.devotion()), 2, 'a Temple (tier 2) pays 2 devotion after a wrong candle');
  assert.equal(await page.locator('.game-bar [data-say]').textContent(), 'You made');
  assert.match(await page.locator('.game-bar [data-chips]').textContent(), /2 Devotion/);
  assert.equal(await page.locator('.game-bar [data-rest]').textContent(), 'Rests 12:30');
  assert.equal(await page.evaluate(() => window.__game.duilt.handWork.left(window.pray.s)), 750);
  await shot('card');
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  assert.equal(await page.evaluate(() => window.altarBlock()), 32, 'the altar block is back after the round');
  // The panel now shows the rest and a disabled Start.
  await page.evaluate(() => window.open());
  assert.match(await page.locator('[data-hand]').textContent(), /Resting\. 12:30 left/);
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true);
  assert.equal(await page.locator('[data-hand-temple]').count(), 0, 'no Start while resting');
  assert.deepEqual(errors, []);
  console.log('PASS prayer: panel Start, Leave cancels, wrong candle, 3 verses, hold, 2 devotion, rest 12:30');
} finally { await browser?.close(); await server.close(); }
