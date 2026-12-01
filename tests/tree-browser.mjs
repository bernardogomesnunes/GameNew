// MINI-5 and MINI-8 in a real page: a forest, Start in its panel. No axe owned:
// refused. No standing tree in the region: refused with "No standing tree here
// to cut." The tree is a real one planted in the world (5 logs here); its
// world blocks are air while the round is open and back after Leave (also
// mid-round) and after the round. Non-axe selected: taps do nothing. Select
// the axe in the tray. Stone Axe: 2 taps a log (10 for 5 logs), 10 logs in
// the bag, wear 10, rest shown. Buttons: Leave left, Chop right.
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
  // TREE_VIEWPORT=1280x720 runs the same round on a desktop screen; the default is a 390x780 phone.
  const [vw, vh] = (process.env.TREE_VIEWPORT || '390x780').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, isMobile: vw < 600, hasTouch: true, deviceScaleFactor: 1 });
  page.setDefaultTimeout(150_000);   // software GL makes a 1280x720 frame slow, and a tap waits for one
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  mkdirSync('artifacts/minigames', { recursive: true });
  const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `artifacts/minigames/tree-${name}${vw < 600 ? '' : `-${vw}x${vh}`}.png`, timeout: 90_000 }); };
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Forest', seed: 71823, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 3, y: Math.floor(p.y), z: Math.floor(p.z) };
    // A flat clearing: grass floor, air above. The tree is planted later, so the first Start finds none.
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
      game.world.setBlock(at.x + dx, at.y - 1, at.z + dz, 2);
      for (let dy = 0; dy <= 12; dy++) game.world.setBlock(at.x + dx, at.y + dy, at.z + dz, 0);
    }
    await game.modelsLoaded;
    const s = { id: 99903, type: 'forest', valid: true, locked: true, tier: 0, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
      region: { minX: at.x - 3, maxX: at.x + 3, minY: at.y - 1, maxY: at.y + 8, minZ: at.z - 3, maxZ: at.z + 3 } };
    game.duilt.structures.structures.push(s);
    window.forestCheck = { bag, s, at };
    // A real tree like world/features.js plantTree: 5 logs, leaves 5 by 5 without corners over the top 3 rows, 3 by 3 above.
    window.plantTree = () => {
      const cells = [];
      const n = 5, top = at.y + n;
      for (let i = 0; i < n; i++) cells.push({ x: at.x, y: at.y + i, z: at.z, id: 4 });
      for (let dy = -2; dy <= 1; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (dy === 1 && (Math.abs(dx) > 1 || Math.abs(dz) > 1)) continue;
        if (dx === 0 && dz === 0 && dy < 0) continue;
        cells.push({ x: at.x + dx, y: top + dy, z: at.z + dz, id: 5 });
      }
      for (const c of cells) game.world.setBlock(c.x, c.y, c.z, c.id);
      game.remeshDirty();
      window.treeCells = cells;
      return cells.length;
    };
    window.treeBlocks = () => window.treeCells.map((c) => game.world.getBlock(c.x, c.y, c.z));
    game.ui.openBuilding(s, game.buildingActions(s));
  });
  // No axe owned: the panel says so, has no Start, and the game refuses.
  assert.match(await page.locator('[data-hand]').textContent(), /You need an axe/);
  assert.equal(await page.locator('[data-hand-tree]').count(), 0, 'no Start without an axe');
  assert.equal(await page.evaluate(() => window.__game.startHandTree(forestCheck.s)), false);
  assert.equal(await page.evaluate(() => !!window.__game.closeUp?.active), false, 'no close-up opened');

  // A pickaxe in slot 0 (selected), the Stone Axe in slot 3.
  await page.evaluate(() => {
    const { bag } = forestCheck;
    bag.slots[0] = { id: 'pickaxe', count: 1, wear: 0 };
    bag.slots[3] = { id: 'axe', count: 1, wear: 0 };
    bag.changed();
    window.__game.ui.buildHotbar();
    window.__game.selectHotbarSlot(0);
    window.__game.ui.openBuilding(forestCheck.s, window.__game.buildingActions(forestCheck.s));
  });
  assert.equal(await page.evaluate(() => window.__game.selectedItemId), 'pickaxe');
  // The region has no tree: Start is refused with the toast, nothing opens, nothing is hidden.
  await page.locator('[data-hand-tree]').tap();
  await page.waitForFunction(() => /No standing tree here to cut\./.test(document.querySelector('#toast-stack')?.textContent ?? ''));
  assert.equal(await page.evaluate(() => !!window.__game.closeUp?.active), false, 'no close-up without a tree');
  assert.equal(await page.evaluate(() => window.__game.startHandTree(forestCheck.s)), false);
  // Plant a real tree and take its blocks as the world has them.
  const cellCount = await page.evaluate(() => window.plantTree());
  const planted = await page.evaluate(() => window.treeBlocks());
  assert.equal(planted.filter((b) => b === 4).length, 5, '5 logs in the world');
  assert.ok(planted.every((b) => b === 4 || b === 5));
  await page.evaluate(() => window.__game.ui.openBuilding(forestCheck.s, window.__game.buildingActions(forestCheck.s)));
  // Round 1, left mid-round: the tree's blocks are air while it is open and exactly back after Leave.
  await page.locator('[data-hand-tree]').tap();
  await page.waitForSelector('.tree-bar:not([hidden])');
  assert.equal(await page.evaluate(() => window.treeBlocks().every((b) => b === 0)), true, 'the world blocks of the tree are hidden');
  // A save taken now (autosave, page close) reads the original blocks, never the hidden air.
  assert.deepEqual(await page.evaluate(() => window.treeCells.map((c) => { const w = window.__game.world, k = w.getChunk(c.x >> 4, c.z >> 4, false);
    return w.savedData(k)[k.index(c.x - k.cx * 16, c.y, c.z - k.cz * 16)]; })), planted, 'saves store the tree intact while it is hidden');
  assert.deepEqual(await page.evaluate(() => window.__game.treeMachine.view.cells.map((c) => [c.x, c.y, c.z])),
    await page.evaluate(() => window.treeCells.filter((c) => c.id === 4).reverse().map((c) => [c.x, c.y, c.z])), 'the view draws the real log cells, top first');
  assert.equal(await page.evaluate(() => window.__game.treeMachine.view.leafCells.length), cellCount - 5, 'and the real leaf cells');
  await page.locator('.tree-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.tree-bar').hidden);
  assert.deepEqual(await page.evaluate(() => window.treeBlocks()), planted, 'Leave mid-round restores every block exactly');
  assert.equal(await page.evaluate(() => forestCheck.bag.countOf('wood')), 0, 'nothing was made');
  await page.evaluate(() => window.__game.ui.openBuilding(forestCheck.s, window.__game.buildingActions(forestCheck.s)));
  await page.locator('[data-hand-tree]').tap();
  await page.waitForSelector('.tree-bar:not([hidden])');
  assert.equal(await page.evaluate(() => window.treeBlocks().every((b) => b === 0)), true, 'hidden again in round 2');
  const say = () => page.evaluate(() => document.querySelector('.tree-bar [data-tree-say]').textContent);
  const state = () => page.evaluate(() => { const m = window.__game.treeMachine; return { left: m.left, hits: m.view.hits.reduce((a, b) => a + b, 0), swinging: m.view.swinging }; });
  assert.equal(await say(), 'Select your axe to chop.', 'the round opens holding the pickaxe');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.tree-slot').length), 9, 'a 9 slot tray');
  assert.equal(await page.evaluate(() => document.querySelector('.tree-slot[aria-pressed="true"]')?.dataset.slot), '0');
  // The lit log's pixel, from the camera.
  const logAt = () => page.evaluate(() => {
    const v = window.__game.treeMachine.view;
    const c = v.litCentre(v.base.clone()).project(window.__game.camera);
    return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight];
  });
  await shot('no-axe');
  // One bottom row: Leave left, Chop right, same height, inside the bar, no sideways overflow.
  const row = await page.evaluate(() => {
    const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, h: b.height }; };
    const bar = r('.tree-bar'), chop = r('.tree-bar [data-act]'), leave = r('.tree-bar [data-leave]'), tray = r('.tree-bar [data-tray]');
    return { bar, chop, leave, tray, say: r('.tree-bar [data-tree-say]'), sw: document.documentElement.scrollWidth, iw: innerWidth, barSw: document.querySelector('.tree-bar').scrollWidth, barCw: document.querySelector('.tree-bar').clientWidth };
  });
  assert.ok(row.leave.r <= row.chop.l, 'Leave is left of Chop');
  assert.ok(Math.abs(row.chop.t - row.leave.t) < 1 && Math.abs(row.chop.h - row.leave.h) < 1, 'same row, same height');
  assert.ok(row.tray.b <= row.chop.t && row.say.b <= row.tray.t, 'text and tray above the row');
  assert.ok(row.chop.l >= row.bar.l && row.leave.r <= row.bar.r, 'buttons inside the bar');
  assert.ok(row.sw <= row.iw && row.barSw <= row.barCw, 'no overflow');
  // Non-axe selected: taps on the log and the big button do nothing.
  const [lx, ly] = await logAt();
  await page.touchscreen.tap(lx, ly);
  await page.locator('.tree-bar [data-act]').tap();
  await page.waitForTimeout(400);
  assert.deepEqual(await state(), { left: 5, hits: 0, swinging: false }, 'no swing, no crack');
  assert.equal(await page.evaluate(() => forestCheck.bag.slots[0].wear), 0, 'no wear');
  // Select the axe in the tray.
  await page.locator('.tree-slot[data-slot="3"]').tap();
  await page.waitForFunction(() => /Chop the lit log/.test(document.querySelector('.tree-bar [data-tree-say]').textContent));
  assert.equal(await page.evaluate(() => window.__game.selectedItemId), 'axe', 'the game selection follows the tray');
  assert.equal(await page.evaluate(() => document.querySelector('.tree-slot[aria-pressed="true"]')?.dataset.slot), '3');
  // Sky does nothing.
  await page.touchscreen.tap(vw / 2, 30);
  await page.waitForTimeout(300);
  assert.equal((await state()).hits, 0, 'sky is not a target');
  // Stone Axe: 10 taps (5 logs, 2 each), some on the log in the picture, the rest on the Chop button.
  const idle = () => page.waitForFunction(() => !window.__game.treeMachine.view.swinging, null, { timeout: 30_000 });
  for (let i = 0; i < 10; i++) {
    if (i === 9) { assert.equal((await state()).left, 1, 'one log left before the 10th tap'); await shot('last-log'); }
    if (i % 3 === 0) { const [x, y] = await logAt(); await page.touchscreen.tap(x, y); } else await page.locator('.tree-bar [data-act]').tap();
    if (i === 0) await shot('chop');
    await idle();
    if (i === 5) await shot('mid');
    if (i === 0) assert.deepEqual(await state(), { left: 5, hits: 1, swinging: false }, 'the first hit cracks, it does not fell');
    if (i === 1) assert.equal((await state()).left, 4, 'two hits fell a log');
    if (i === 2) assert.equal(await page.evaluate(() => window.treeBlocks().every((b) => b === 0)), true, 'still hidden mid-round');
  }
  await page.waitForFunction(() => /rests/.test(document.querySelector('.tree-bar [data-tree-say]')?.textContent ?? ''), null, { timeout: 30_000 });
  const done = await page.evaluate(() => ({ say: document.querySelector('.tree-bar [data-tree-say]').textContent,
    wood: forestCheck.bag.countOf('wood'), wear: forestCheck.bag.slots[3].wear, full: window.__game.duilt.handWork.fullRest(forestCheck.s), left: window.__game.duilt.handWork.left(forestCheck.s) }));
  await shot('result');
  assert.equal(done.wood, 10, 'ten logs');
  assert.equal(done.wear, 10, 'wear 10');
  const clock = `${Math.floor(done.full / 60)}:${String(done.full % 60).padStart(2, '0')}`;
  assert.ok(done.say.startsWith('10 oak logs. The forest rests '), done.say);
  assert.ok(done.say.includes(`The forest rests ${clock}.`), done.say);
  assert.equal(done.left, done.full);
  assert.equal(await page.locator('.tree-bar button[data-leave]').count(), 1, 'the end card has one Leave');
  assert.equal(await page.locator('.tree-bar [data-act]').count(), 0, 'and no Chop');
  assert.equal(await page.evaluate(() => window.treeBlocks().every((b) => b === 0)), true, 'hidden until Leave');
  await page.locator('.tree-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.tree-bar').hidden);
  // Nothing regrows or replants a forest tree, so the round's end puts the tree back: the forest regrows during its rest.
  assert.deepEqual(await page.evaluate(() => window.treeBlocks()), planted, 'after the round every block of the tree is back');
  await page.evaluate(() => window.__game.ui.openBuilding(forestCheck.s, window.__game.buildingActions(forestCheck.s)));
  await page.waitForSelector('[data-hand-wait]');
  assert.match(await page.locator('[data-hand-wait]').textContent(), /^Start \d+:\d\d$/);
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true);
  assert.deepEqual(errors, []);
  console.log('PASS forest game: no axe and no tree refused, real tree hidden in the round and restored on Leave and at the end, Leave left of Chop, non-axe does nothing, 10 taps for 5 logs, 10 logs in the bag, wear 10, rest shown');
} finally { await browser?.close(); await server.close(); }
