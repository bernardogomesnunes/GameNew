// UI-PHONE in a real page, held up and on its side, with the clock, the notch
// and the home bar taken off the screen: nothing you press is under them, and
// each new control does what it says when a finger taps it.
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
  for (const [width, height, safe] of [[390, 844, { top: 59, right: 0, bottom: 34, left: 0 }], [844, 390, { top: 0, right: 59, bottom: 21, left: 59 }]]) {
    const size = `${width}x${height}`;
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: safe });
    await page.route('**/*', (r) => ['127.0.0.1', ''].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort());
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.__game && !window.__game.booting
      && (document.querySelector('#loading')?.classList.contains('ld-gone') ?? true), null, { timeout: 120_000 });
    await page.evaluate(() => {
      const g = window.__game;
      g.newWorld({ mode: 'duilt', name: 'Phone', seed: 71823, silent: true });
      g.ui.refreshForMode(); g.ui.hideBlocker();
      const inv = g.duilt.inventory;
      for (const [id, n] of [['stone', 40], ['oak_planks', 20], ['farmland', 32], ['apple', 5]]) inv.add(id, n);
      g.ui.buildHotbar();
      g.duilt.hunger.value = 100;
      g.renderer.render = () => {}; // the HUD is what is under test; drawing the world is most of the time
    });
    const tap = async (sel, nth = 0) => {
      const el = page.locator(sel).nth(nth);
      await el.scrollIntoViewIfNeeded();
      const b = await el.boundingBox();
      assert.ok(b, `${size}: ${sel} is on the screen`);
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(120);
    };
    const inside = (b, what) => assert.ok(b && b.x >= safe.left - 1 && b.y >= safe.top - 1
      && b.x + b.width <= width - safe.right + 1 && b.y + b.height <= height - safe.bottom + 1, `${size}: ${what} is clear of the notch and the bars (${JSON.stringify(b)})`);

    // --- where things are
    for (const id of ['#btn-menu', '#t-more', '#t-jump', '#t-down', '#stick-left .stick-base', '#vitals']) inside(await page.locator(id).boundingBox(), id);
    const slots = await page.locator('#hotbar .hotbar-slot').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
    assert.equal(slots.length, 9);
    assert.ok(slots.every(([l, r]) => l >= 0 && r <= width && r - l >= 28), `${size}: all nine slots show, 28px or wider`);
    const words = await page.locator('.touch-btn span:visible').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
    assert.ok(words.length >= 3 && words.every((w) => w >= 11), `${size}: words on the buttons are 11px or more (${words})`);
    pass(`${size}: the controls are clear of the notch, nine slots show, the words are readable`);

    // --- the button above Jump
    assert.equal(await page.locator('#act-btn').isVisible(), false, 'nothing to do: no button');
    const kept = await page.evaluate(() => {
      const g = window.__game;
      g.hoverHeld = g.updateHover; g.updateHover = () => {}; g.hoverHit = null; // the aim is ours for a moment
      g.duilt.hunger.value = 40;
      g.ui.selectBlock?.(null);
      const at = g.duilt.inventory.slots.findIndex((s) => s?.id === 'apple');
      document.querySelectorAll('#hotbar .hotbar-slot')[at].click();
      return { id: g.selectedItemId, n: g.duilt.inventory.countOf('apple') };
    });
    assert.equal(kept.id, 'apple');
    await page.waitForSelector('#act-btn:not([hidden])');
    assert.equal(await page.locator('#act-label').textContent(), 'Eat');
    inside(await page.locator('#act-btn').boundingBox(), 'the action button');
    await tap('#act-btn');
    assert.equal(await page.evaluate(() => window.__game.duilt.inventory.countOf('apple')), kept.n - 1, 'Eat eats one');
    await page.evaluate(() => { const g = window.__game; g.duilt.hunger.value = 100; g.updateHover = g.hoverHeld; });
    await page.waitForSelector('#act-btn', { state: 'hidden' });
    pass(`${size}: Eat shows when there is food in hand and you are hungry, eats one, and goes`);

    // --- throwing out asks
    await page.evaluate(() => { document.querySelectorAll('#toast-stack > *').forEach((e) => e.remove()); window.__game.ui.openPanel('panel-bag'); });
    assert.equal(await page.locator('#panel-bag .slot-discard:visible').count(), 0, 'no cross on a slot');
    const stone = () => page.evaluate(() => window.__game.duilt.inventory.countOf('stone'));
    const before = await stone();
    await tap('#bag-hotbar-grid [data-slot][aria-label^="Stone,"]');
    await tap('#btn-throw-held');
    await page.locator('.confirm-card').waitFor();
    await tap('.confirm-close');
    assert.equal(await stone(), before, 'the cross keeps them');
    await tap('#btn-throw-held');
    await tap('.confirm-card [data-yes]');
    assert.ok(await stone() < before, 'and yes throws them');
    pass(`${size}: throwing a stack away asks first`);

    // --- Buildings
    await page.evaluate(() => { window.__game.ui.closeAllPanels(); window.__game.ui.openPanel('panel-buildings'); });
    const rows = await page.locator('[data-building-row]').count();
    assert.ok(rows >= 4);
    // Every row has its building's own picture, drawn a few a frame.
    await page.waitForFunction((n) => [...document.querySelectorAll('#buildings-list .building-art')].filter((i) => i.src && i.naturalWidth === 52).length === n, rows, { timeout: 20_000 });
    assert.equal(await page.locator('#buildings-list [data-stamp]').count(), 0, 'all closed');
    assert.equal(await page.locator('[data-building-row]').first().getAttribute('data-building-row'), 'farm', 'the one you can build is first');
    await tap('[data-building-row="farm"]');
    assert.equal(await page.locator('#buildings-list [data-stamp="farm"]').count(), 1);
    await tap('[data-show="ready"]');
    assert.equal(await page.locator('[data-building-row]').count(), 1);
    await page.screenshot({ path: `artifacts/phone/buildings-${size}.png`, timeout: 90_000 });
    pass(`${size}: buildings are rows, ready first, and a tap opens one`);

    // --- the bench
    await page.evaluate(() => { window.__game.ui.closeAllPanels(); window.__game.duilt.inventory.add('stone', 40); window.__game.ui.openPanel('panel-bench'); });
    const tiles = page.locator('#bench-list .recipe-tile');
    assert.ok(await tiles.count() > 8);
    // The goal's own item may stand before them, makeable or not (LAUNCH-17).
    assert.ok(await tiles.nth(0).locator('[data-craft]').count() + await tiles.nth(1).locator('[data-craft]').count() >= 1, 'what you can make is first, with Make on it');
    await tap('#bench-list .recipe-tile.blocked [data-open-recipe]');
    assert.ok(await page.locator('#bench-list .recipe-tile.opened .cost-chip').count() >= 1, 'opened, it says what goes in');
    pass(`${size}: the bench shows small tiles and a tap opens one`);

    // --- how tall a claim is
    await page.evaluate(() => { window.__game.ui.closeAllPanels(); window.__game.beginClaimColumn(); });
    await page.waitForSelector('#tool-size:not([hidden])');
    const tall = () => page.evaluate(() => window.__game.pendingClaimColumn.height);
    const h = await tall();
    await tap('[data-tool-size="1"]');
    assert.equal(await tall(), h + 1);
    await tap('[data-tool-size="-1"]');
    assert.equal(await tall(), h);
    await page.evaluate(() => window.__game.clearPending({ quiet: true }));
    pass(`${size}: a claim is made taller and lower with two buttons`);

    // --- your own size
    const side = async () => (await page.locator('#t-jump').boundingBox()).width;
    const normal = await side();
    await page.evaluate(() => { window.__game.ui.openPanel('panel-menu'); window.__game.ui.showMenuSection('menu-controls'); });
    await tap('[data-seg="touchSize"] [data-val="large"]');
    await page.evaluate(() => window.__game.ui.closeAllPanels());
    assert.ok(await side() > normal, 'Large is larger');
    for (const id of ['#t-more', '#t-jump', '#t-down', '#stick-left .stick-base']) inside(await page.locator(id).boundingBox(), `large, ${id}`);
    await page.screenshot({ path: `artifacts/phone/large-${size}.png`, timeout: 90_000 });
    pass(`${size}: large buttons are larger and still clear of the edges`);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }
