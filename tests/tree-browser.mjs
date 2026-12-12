// MINI-5, MINI-8 and MINI-14 in a real page (the building shell): a forest, Start in its panel. No axe owned:
// refused. No standing tree in the region: refused with "No standing tree here
// to cut." The tree is a real one planted in the world (5 logs here); its
// world blocks are air while the round is open and back after Leave (also
// mid-round) and after the round. Leave cancels: nothing in the bag, no wear,
// no rest, the game starts again at once. Non-axe selected: taps do nothing.
// Select the axe in the tray. Stone Axe: 2 plain taps a log (10 for 5 logs), a
// tap on the notch fells a log at once, the tray's wear bar drops live, 10
// logs in the bag, wear 10, rest shown. Buttons: Leave left, Chop right.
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
  assert.deepEqual(await page.evaluate(() => window.__game.buildingGame.round.view.cells.map((c) => [c.x, c.y, c.z])),
    await page.evaluate(() => window.treeCells.filter((c) => c.id === 4).reverse().map((c) => [c.x, c.y, c.z])), 'the view draws the real log cells, top first');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.leafCells.length), cellCount - 5, 'and the real leaf cells');
  await page.locator('.tree-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.tree-bar').hidden);
  assert.deepEqual(await page.evaluate(() => window.treeBlocks()), planted, 'Leave mid-round restores every block exactly');
  assert.equal(await page.evaluate(() => forestCheck.bag.countOf('wood')), 0, 'nothing was made');
  assert.equal(await page.evaluate(() => window.__game.duilt.handWork.left(forestCheck.s)), 0, 'Leave starts no rest');
  await page.evaluate(() => window.__game.ui.openBuilding(forestCheck.s, window.__game.buildingActions(forestCheck.s)));
  await page.locator('[data-hand-tree]').tap();
  await page.waitForSelector('.tree-bar:not([hidden])');
  assert.equal(await page.evaluate(() => window.treeBlocks().every((b) => b === 0)), true, 'hidden again in round 2');
  const say = () => page.evaluate(() => document.querySelector('.tree-bar [data-say]').textContent);
  const state = () => page.evaluate(() => { const v = window.__game.buildingGame.round.view; return { left: v.remaining, hits: v.hits.reduce((a, b) => a + b, 0), swinging: v.swinging }; });
  assert.equal(await say(), 'Select your axe.', 'the round opens holding the pickaxe');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.tree-slot').length), 9, 'a 9 slot tray');
  assert.equal(await page.evaluate(() => document.querySelector('.tree-slot[aria-pressed="true"]')?.dataset.slot), '0');
  // A plain spot on the lit log's pixel, from the camera.
  const logAt = () => page.evaluate(() => {
    const v = window.__game.buildingGame.round.view;
    // The upper left of the lit log's camera face: on the log, off the notch.
    const c = v.litCentre(v.base.clone()).add({ x: -0.38, y: 0.35, z: 0.5 }).project(window.__game.camera);
    return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight];
  });
  // The notch's pixel and size on the screen.
  const notchAt = () => page.evaluate(() => {
    const v = window.__game.buildingGame.round.view, cam = window.__game.camera;
    cam.updateMatrixWorld(true);
    const c = v.notch.position.clone().project(cam), r = v.notch.position.clone().add({ x: 0.28, y: 0, z: 0 }).project(cam);
    return { x: (c.x + 1) / 2 * innerWidth, y: (1 - c.y) / 2 * innerHeight, half: Math.abs((r.x - c.x) / 2 * innerWidth) };
  });
  await shot('no-axe');
  // One bottom row: Leave left, Chop right, same height, inside the bar, no sideways overflow.
  const row = await page.evaluate(() => {
    const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, h: b.height }; };
    const bar = r('.tree-bar'), chop = r('.tree-bar [data-act]'), leave = r('.tree-bar [data-leave]'), tray = r('.tree-bar [data-tray]');
    return { bar, chop, leave, tray, say: r('.tree-bar [data-say]'), sw: document.documentElement.scrollWidth, iw: innerWidth, barSw: document.querySelector('.tree-bar').scrollWidth, barCw: document.querySelector('.tree-bar').clientWidth };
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
  await page.waitForFunction(() => /Tap the lit log/.test(document.querySelector('.tree-bar [data-say]').textContent));
  assert.equal(await page.evaluate(() => window.__game.selectedItemId), 'axe', 'the game selection follows the tray');
  assert.equal(await page.evaluate(() => document.querySelector('.tree-slot[aria-pressed="true"]')?.dataset.slot), '3');
  // Sky does nothing.
  await page.touchscreen.tap(vw / 2, 30);
  await page.waitForTimeout(300);
  assert.equal((await state()).hits, 0, 'sky is not a target');
  // The notch is a thumb-sized target.
  const nb = await notchAt();
  assert.ok(nb.half * 2 >= 24, `the notch is ${Math.round(nb.half * 2)} px wide`);
  // Stone Axe, 5 logs: log 1 by two plain taps (the picture, then the Chop button), log 2 by one tap on the
  // notch, logs 3 to 5 by 6 plain taps. 9 taps in all.
  const idle = () => page.waitForFunction(() => !window.__game.buildingGame.round.view.swinging, null, { timeout: 30_000 });
  const wearBar = () => page.evaluate(() => Number(document.querySelector('.tree-slot[data-slot="3"] .tree-wear i').style.width.replace('%', '')));
  const full = await wearBar();
  const tapLog = async () => { const [x, y] = await logAt(); await page.touchscreen.tap(x, y); };
  const tapButton = () => page.locator('.tree-bar [data-act]').tap();
  await page.evaluate(() => { const fx = window.__game.buildingGame.fx, play = fx.play.bind(fx); window.fxPlayed = []; fx.play = (ev) => { window.fxPlayed.push(ev.fx); return play(ev); }; });
  await tapLog();
  await shot('chop');
  await idle();
  assert.deepEqual(await state(), { left: 5, hits: 1, swinging: false }, 'a plain tap cracks, it does not fell');
  assert.ok(await wearBar() < full, 'the tray wear bar dropped on the first hit');
  assert.equal(await page.evaluate(() => forestCheck.bag.slots[3].wear), 0, 'but nothing is charged yet');
  assert.deepEqual((await page.evaluate(() => window.fxPlayed)).slice(0, 2), ['chip', 'pop'], 'a chip burst and a leaf pop played');
  assert.match(await page.locator('.tree-bar [data-progress] i').getAttribute('style'), /width:\s*[1-9]/, 'the progress bar moved');
  await tapButton();
  await idle();
  assert.equal((await state()).left, 4, 'two plain hits fell a log');
  assert.equal(await page.evaluate(() => window.treeBlocks().every((b) => b === 0)), true, 'still hidden mid-round');
  await page.waitForFunction(() => /2 Oak/i.test(document.querySelector('.tree-bar [data-chips]').textContent), null, { timeout: 10_000 });
  await shot('mid');
  const nn = await notchAt();
  await page.touchscreen.tap(nn.x, nn.y);
  await idle();
  assert.equal((await state()).left, 3, 'one tap on the notch fells a log');
  const wearHalf = await wearBar();
  for (let i = 0; i < 6; i++) {
    if (i === 5) { assert.equal((await state()).left, 1, 'one log left before the last tap'); await shot('last-log'); }
    if (i % 2) await tapButton(); else await tapLog();
    await idle();
  }
  assert.ok(wearHalf > await wearBar(), 'the wear bar kept dropping');
  assert.equal(await page.evaluate(() => forestCheck.bag.countOf('wood')), 0, 'nothing is paid while the tree is still falling or mid-round');
  await page.waitForFunction(() => document.querySelector('.tree-bar [data-rest]'), null, { timeout: 30_000 });
  const done = await page.evaluate(() => ({ chips: document.querySelector('.tree-bar [data-chips]').textContent, rest: document.querySelector('.tree-bar [data-rest]').textContent,
    tool: document.querySelector('.tree-bar [data-tool]')?.textContent ?? '',
    wood: forestCheck.bag.countOf('wood'), wear: forestCheck.bag.slots[3].wear, full: window.__game.duilt.handWork.fullRest(forestCheck.s), left: window.__game.duilt.handWork.left(forestCheck.s) }));
  await shot('result');
  assert.equal(done.wood, 10, 'ten logs');
  assert.equal(done.wear, 10, 'wear 10');
  const clock = `${Math.floor(done.full / 60)}:${String(done.full % 60).padStart(2, '0')}`;
  assert.match(done.chips, /10 Oak Log/i, done.chips);
  assert.equal(done.rest, `Rests ${clock}`);
  assert.match(done.tool, /wear left/, done.tool);
  assert.equal(done.left, done.full);
  assert.equal(await page.evaluate(() => window.__game.buildingGame.round.view.stump.visible), true, 'the stump stays');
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
  // Leave cancels: round 3 mid-round gives nothing and can start again at once (after the rest ends, here cleared).
  await page.evaluate(() => { window.__game.duilt.handWork.state.clear(); window.__game.ui.openBuilding(forestCheck.s, window.__game.buildingActions(forestCheck.s)); });
  await page.locator('[data-hand-tree]').tap();
  await page.waitForSelector('.tree-bar:not([hidden])');
  await page.locator('.tree-bar [data-act]').tap();
  await page.locator('.tree-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.tree-bar').hidden);
  assert.equal(await page.evaluate(() => window.__game.duilt.handWork.left(forestCheck.s)), 0, 'Leave mid-round: no rest');
  assert.equal(await page.evaluate(() => forestCheck.bag.countOf('wood')), 10, 'and no logs added');
  assert.equal(await page.evaluate(() => forestCheck.bag.slots[3].wear), 10, 'and no wear');
  console.log('PASS forest game on the shell: no axe and no tree refused, real tree hidden in the round and restored on Leave and at the end, Leave left of Chop, non-axe does nothing, notch fells a log in one tap, live wear, 10 logs in the bag, wear 10, rest shown, Leave cancels');
} finally { await browser?.close(); await server.close(); }
