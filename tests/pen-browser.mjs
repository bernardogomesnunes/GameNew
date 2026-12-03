// MINI-10 in a real page: a pen with a hen, a sheep, a cow and a pig. Start in its
// panel, tap the three tap animals, hold the cow until the bar fills, Take, and the
// bag holds one pen cycle; the panel then shows the rest. A second world in the same
// page pays into itself. Phone viewport 390x780, touch.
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
  const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `artifacts/minigames/pen-${name}.png`, timeout: 90_000 }); };
  // A world with a pen at the player's side, and the kinds `kinds` standing in it.
  const setup = (seed, kinds) => page.evaluate(async ({ seed, kinds }) => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: `Pen ${seed}`, seed, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 5, y: Math.floor(p.y), z: Math.floor(p.z) };
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      game.world.setBlock(at.x + dx, at.y - 1, at.z + dz, 2);
      for (let dy = 0; dy <= 3; dy++) game.world.setBlock(at.x + dx, at.y + dy, at.z + dz, 0);
    }
    await game.modelsLoaded;
    const s = { id: 99903, type: 'pen', valid: true, locked: true, tier: 0, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
      region: { minX: at.x - 3, maxX: at.x + 3, minY: at.y, maxY: at.y + 3, minZ: at.z - 3, maxZ: at.z + 3 } };
    game.duilt.structures.structures.push(s);
    kinds.forEach((k, i) => { for (let j = 0; j < 2; j++) game.duilt.herd.push({ type: k, x: at.x + (i - 1.5) * 0.9, y: at.y, z: at.z + j * 0.8, penId: s.id, facing: 0 }); });
    window.penCheck = { bag, s };
    game.ui.openBuilding(s, game.buildingActions(s));
  }, { seed, kinds });

  // 1. No animals: Start is disabled and says why.
  await setup(5511, []);
  await page.waitForSelector('[data-hand] [data-hand-wait]');
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true, 'Start is disabled with no animals');
  assert.match(await page.locator('[data-hand]').textContent(), /No animals in the pen\./);
  await shot('empty');

  // 2. Four kinds: play the round.
  await setup(5512, ['chicken', 'sheep', 'cow', 'pig']);
  await page.waitForSelector('[data-hand-pen]');
  await shot('panel');
  await page.locator('[data-hand-pen]').tap();
  await page.waitForSelector('.pen-bar:not([hidden])');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.pen-chip').length), 4, 'one chip per kind in the pen');
  assert.equal(await page.evaluate(() => document.querySelector('.pen-bar [data-act]').disabled), true, 'Take is off before a task is done');
  assert.match(await page.locator('.pen-made').textContent(), /nothing yet/);
  const row = await page.evaluate(() => [...document.querySelectorAll('.pen-actions button')].map((b) => ({ t: b.textContent, x: b.getBoundingClientRect().x, h: b.getBoundingClientRect().height, r: b.getBoundingClientRect().right })));
  assert.deepEqual(row.map((b) => b.t), ['Leave', 'Take'], 'Leave left, Take right');
  assert.equal(row[0].h, row[1].h, 'same height');
  assert.ok(row[1].r <= 390, 'row fits at 390');
  await shot('start');
  // Tap each animal on the picture (their screen spots come from the view).
  const spot = (kind) => page.evaluate((k) => {
    const g = window.__game, a = g.penMachine.view.animals.get(k), v = a.hit.getWorldPosition(a.hit.position.clone());
    v.project(g.camera);
    const r = g.renderer.domElement.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }, kind);
  for (const k of ['chicken', 'sheep', 'pig']) {
    const [x, y] = await spot(k);
    await page.touchscreen.tap(x, y);
    await page.waitForFunction((kk) => window.__game.penMachine.view.animals.get(kk).done, k);
  }
  assert.equal(await page.evaluate(() => window.__game.penMachine.view.animals.get('cow').done), false, 'a tap does not milk the cow');
  const made1 = await page.locator('.pen-made').textContent();
  assert.match(made1, /egg/);
  assert.match(made1, /wool/);
  assert.match(made1, /raw meat/);
  assert.equal(await page.evaluate(() => document.querySelector('.pen-bar [data-act]').disabled), false, 'Take is on after a task');
  // Milk: hold on the cow chip; the bar fills over 1.5 s. Letting go early starts over.
  await page.dispatchEvent('[data-hold="cow"]', 'pointerdown');
  await page.waitForTimeout(500);
  const mid = await page.evaluate(() => window.__game.penMachine.view.progress);
  assert.ok(mid > 0.1 && mid < 1, `bar part full: ${mid}`);
  await shot('milking');
  await page.dispatchEvent('[data-hold="cow"]', 'pointerup');
  assert.equal(await page.evaluate(() => window.__game.penMachine.view.progress), 0, 'letting go starts over');
  await page.dispatchEvent('[data-hold="cow"]', 'pointerdown');
  await page.waitForFunction(() => window.__game.penMachine.view.animals.get('cow').done, null, { timeout: 15_000 });
  assert.match(await page.locator('.pen-made').textContent(), /milk/);
  assert.match(await page.locator('.pen-made').textContent(), /hide/);
  await shot('all-done');
  await page.locator('.pen-bar [data-act]').tap();
  await page.waitForFunction(() => /rests/.test(document.querySelector('.pen-bar [data-pen-say]')?.textContent ?? ''), null, { timeout: 10_000 });
  const done = await page.evaluate(() => ({ say: document.querySelector('.pen-bar [data-pen-say]').textContent, bag: Object.fromEntries(['egg', 'wool', 'milk', 'raw_meat', 'hide'].map((id) => [id, penCheck.bag.countOf(id)])),
    full: window.__game.duilt.handWork.fullRest(penCheck.s), left: window.__game.duilt.handWork.left(penCheck.s) }));
  await shot('result');
  assert.deepEqual(done.bag, { egg: 2, wool: 2, milk: 2, raw_meat: 2, hide: 1 }, 'one pen cycle in the bag');
  const clock = `${Math.floor(done.full / 60)}:${String(done.full % 60).padStart(2, '0')}`;
  assert.ok(done.say.includes(`The pen rests ${clock}.`), done.say);
  assert.equal(done.left, done.full);
  await page.locator('.pen-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.pen-bar').hidden);
  await page.evaluate(() => window.__game.ui.openBuilding(penCheck.s, window.__game.buildingActions(penCheck.s)));
  await page.waitForSelector('[data-hand-wait]');
  assert.match(await page.locator('[data-hand-wait]').textContent(), /^Start \d+:\d\d$/);
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true);

  // 3. A second world in the same page, the same structure id: it pays into itself.
  await setup(5513, ['chicken']);
  await page.locator('[data-hand-pen]').tap();
  await page.waitForSelector('.pen-bar:not([hidden])');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.pen-chip').length), 1, 'only the hen is in this pen');
  const [hx, hy] = await spot('chicken');
  await page.touchscreen.tap(hx, hy);
  await page.waitForFunction(() => window.__game.penMachine.view.animals.get('chicken').done);
  await shot('one-kind');
  await page.locator('.pen-bar [data-act]').tap();
  await page.waitForFunction(() => /rests/.test(document.querySelector('.pen-bar [data-pen-say]')?.textContent ?? ''), null, { timeout: 10_000 });
  assert.equal(await page.evaluate(() => penCheck.bag.countOf('egg')), 2, 'world 2 gets its 2 eggs');
  assert.deepEqual(errors, []);
  console.log('PASS pen game: empty pen refused, tap three, hold the cow, Take, one pen cycle, rest shown, second world');
} finally { await browser?.close(); await server.close(); }
