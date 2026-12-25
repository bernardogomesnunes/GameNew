// MINI-10, MINI-14 in a real page: a pen with a hen, a sheep, a cow and a pig. Start in its
// panel, Leave cancels, then the nest twice, three strokes on the sheep, the trough and the pig,
// a 1.5 s hold on the cow; the finished round puts one pen cycle in the bag and the panel shows the rest. A second world in the same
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
  assert.match(await page.locator('[data-hand]').textContent(), /Tend each animal/);
  await shot('panel');
  // Screen spot of a part of the close-up: an animal's hit box, the nest, the trough.
  const spot = (what, kind) => page.evaluate(({ what, kind }) => {
    const g = window.__game, a = g.buildingGame.round.view.animals.get(kind);
    const m = what === 'nest' ? a.nest.base : what === 'trough' ? a.trough.base : a.hit;
    const v = m.getWorldPosition(m.position.clone());
    g.camera.updateMatrixWorld(true);
    v.project(g.camera);
    const r = g.renderer.domElement.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }, { what, kind });
  const tapPart = async (what, kind) => { const [x, y] = await spot(what, kind); await page.touchscreen.tap(x, y); };
  // Round 1: lift the hen's straw, then Leave. Nothing is given, nothing rests, and it starts again at once.
  await page.locator('[data-hand-pen]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.game-bar [data-slot]').length), 0, 'no tool tray in the pen game');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.kinds.length), 4, 'one animal per kind in the pen');
  await tapPart('nest', 'chicken');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.animals.get('chicken').step), 1, 'the first tap lifts the straw');
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  assert.deepEqual(await page.evaluate(() => ({ egg: penCheck.bag.countOf('egg'), left: window.__game.duilt.handWork.left(penCheck.s) })), { egg: 0, left: 0 }, 'Leave mid-round: nothing given, no rest');
  // Round 2: the full play.
  await page.evaluate(() => window.__game.ui.openBuilding(penCheck.s, window.__game.buildingActions(penCheck.s)));
  await page.waitForSelector('[data-hand-pen]');
  await page.locator('[data-hand-pen]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  // The animals step about; hold them still for the test (the walking is in pen-minigame.test.mjs).
  await page.evaluate(() => { for (const a of window.__game.buildingGame.round.view.animals.values()) { a.wait = 1e9; a.goal = [a.root.position.x, a.root.position.z]; } });
  const row = await page.evaluate(() => [...document.querySelectorAll('.game-bar .tree-actions button')].map((b) => ({ t: b.textContent, h: b.getBoundingClientRect().height, r: b.getBoundingClientRect().right })));
  assert.deepEqual(row.map((b) => b.t), ['Leave', 'Tend'], 'Leave left, the action right');
  assert.equal(row[0].h, row[1].h, 'same height');
  assert.ok(row[1].r <= 390, 'row fits at 390');
  assert.match(await page.locator('.game-bar [data-say]').textContent(), /nest/);
  assert.match(await page.locator('.game-bar [data-chips]').textContent(), /nothing yet/);
  await shot('start');
  // Hen: the nest twice.
  await tapPart('nest', 'chicken');
  await tapPart('nest', 'chicken');
  await page.waitForFunction(() => window.__game.buildingGame.round.view.animals.get('chicken').done);
  assert.match(await page.locator('.game-bar [data-chips]').textContent(), /2 Egg/i, 'the egg pops into the made list');
  // Sheep: a plain tap does nothing, three strokes shear it.
  await tapPart('hit', 'sheep');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.animals.get('sheep').step), 0, 'a tap does not shear');
  for (let k = 1; k <= 3; k++) {
    const [x, y] = await spot('hit', 'sheep');
    await page.mouse.move(x - 40, y); await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(x - 40 + i * 8, y);
    await page.mouse.up();
    assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.animals.get('sheep').step), k, `stroke ${k} shears a third`);
  }
  assert.match(await page.locator('.game-bar [data-chips]').textContent(), /2 Wool/i);
  // Pig: the trough, then the pig.
  await tapPart('hit', 'pig');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.animals.get('pig').done), false, 'the pig first needs its trough');
  await tapPart('trough', 'pig');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.animals.get('pig').trough.fed), true, 'the trough fills');
  await page.waitForTimeout(600);
  await page.evaluate(() => { const a = window.__game.buildingGame.round.view.animals.get('pig'); a.root.position.set(a.trough.x, 0.04, a.trough.z - 0.72); });
  await tapPart('hit', 'pig');
  await page.waitForFunction(() => window.__game.buildingGame.round.view.animals.get('pig').done);
  await shot('three-done');
  // Cow: hold for 1.5 s. Letting go early starts over.
  const [cx, cy] = await spot('hit', 'cow');
  await page.mouse.move(cx, cy); await page.mouse.down();
  // The first drip, however slow the machine draws: a fixed wait saw none on GitHub.
  const mid = await (await page.waitForFunction(() => window.__game.buildingGame.round.view.progress, null, { polling: 20 })).jsonValue();
  assert.ok(mid > 0.05 && mid < 1, `milk part full: ${mid}`);
  await page.mouse.up();
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.progress), 0, 'letting go starts over');
  assert.equal(await page.evaluate(() => document.querySelector('.game-bar [data-act]').disabled), false);
  await page.mouse.move(cx, cy); await page.mouse.down();
  await page.waitForFunction(() => document.querySelector('.game-bar [data-rest]'), null, { timeout: 30_000 });
  await page.mouse.up();
  const done = await page.evaluate(() => ({ chips: document.querySelector('.game-bar [data-chips]').textContent, rest: document.querySelector('.game-bar [data-rest]').textContent,
    bag: Object.fromEntries(['egg', 'wool', 'milk', 'raw_meat', 'hide'].map((id) => [id, penCheck.bag.countOf(id)])),
    full: window.__game.duilt.handWork.fullRest(penCheck.s), left: window.__game.duilt.handWork.left(penCheck.s) }));
  await shot('result');
  assert.deepEqual(done.bag, { egg: 2, wool: 2, milk: 2, raw_meat: 2, hide: 1 }, 'one pen cycle in the bag');
  assert.match(done.chips, /Milk/i);
  const clock = `${Math.floor(done.full / 60)}:${String(done.full % 60).padStart(2, '0')}`;
  assert.equal(done.rest, `Rests ${clock}`);
  assert.equal(done.left, done.full);
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  await page.evaluate(() => window.__game.ui.openBuilding(penCheck.s, window.__game.buildingActions(penCheck.s)));
  await page.waitForSelector('[data-hand-wait]');
  assert.match(await page.locator('[data-hand-wait]').textContent(), /^Start \d+:\d\d$/);
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true);

  // 3. A second world in the same page, the same structure id: it pays into itself.
  await setup(5513, ['chicken']);
  await page.locator('[data-hand-pen]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.kinds.length), 1, 'only the hen is in this pen');
  await page.evaluate(() => { for (const a of window.__game.buildingGame.round.view.animals.values()) { a.wait = 1e9; a.goal = [a.root.position.x, a.root.position.z]; } });
  await tapPart('nest', 'chicken');
  await tapPart('nest', 'chicken');
  await page.waitForFunction(() => document.querySelector('.game-bar [data-rest]'), null, { timeout: 10_000 });
  await shot('one-kind');
  assert.equal(await page.evaluate(() => penCheck.bag.countOf('egg')), 2, 'world 2 gets its 2 eggs');
  assert.deepEqual(errors, []);
  console.log('PASS pen game: empty pen refused, nest, swipes, trough, hold, one pen cycle, Leave cancels, rest shown, second world');
} finally { await browser?.close(); await server.close(); }
