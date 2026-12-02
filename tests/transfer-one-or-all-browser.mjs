// Local-only integration check: no .env, accounts, or external requests.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({
  configFile: false, envDir: false,
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === '127.0.0.1' || ['blob:', 'data:'].includes(url.protocol) ? route.continue() : route.abort();
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')),
  null, { timeout: 120_000 });
  await page.evaluate(async () => {
    const { Inventory } = await import('/src/items/Inventory.js');
    const g = window.__game;
    g.newWorld({ mode: 'duilt', name: 'One or all browser check', seed: 71823, silent: true });
    g.ui.refreshForMode();
    g.ui.hideBlocker();
    const store = new Inventory({ slots: 4 });
    store.add('stone', 12);
    store.add('apple', 6, { used: 0.3 });
    const x = Math.floor(g.player.position.x), z = Math.floor(g.player.position.z), y = Math.floor(g.player.position.y);
    g.duilt.structures.structures.push({ id: 9876, type: 'storehouse', valid: false, store,
      region: { minX: x, maxX: x + 2, minY: y, maxY: y + 2, minZ: z, maxZ: z + 2 }, tier: 0 });
    g.duilt.inventory.remove('apple', 99); // none in the bag to blend with
    g.duilt.inventory.add('dirt', 8);
    g.ui.openStore(g.duilt.structures.structures.at(-1));
  });
  await page.locator('#panel-store').waitFor({ state: 'visible' });
  assert.match(await page.locator('#store-sub').innerText(), /Tap to move one\. Double tap to move them all\./);
  const counts = () => page.evaluate(() => {
    const g = window.__game, s = g.duilt.structures.structures.at(-1).store;
    return { bagStone: g.duilt.inventory.countOf('stone'), shelfStone: s.countOf('stone'), bagDirt: g.duilt.inventory.countOf('dirt'), shelfDirt: s.countOf('dirt'), bagApple: g.duilt.inventory.countOf('apple') };
  });
  const base = await counts();
  // Two taps in one tick (the page's timers run slow under software rendering). Playwright's own tap takes about 600 ms a round trip here, so the pair is
  // dispatched inside the page: pointer events then click, as a touch makes them. The element is
  // looked up again for the second tap, because the panel redraws after the first.
  const double = (sel) => page.evaluate(async (q) => {
    for (let n = 0; n < 2; n++) {
      const el = document.querySelector(q);
      for (const t of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'touch', isPrimary: true }));
      el.click();
    }
  }, sel);
  const stone = () => page.locator('#store-grid [data-store-slot][aria-label^="Stone"]').first();
  // One tap, one item, holder to bag.
  await stone().tap();
  let c = await counts();
  assert.equal(c.bagStone - base.bagStone, 1); assert.equal(c.shelfStone, 11);
  await page.waitForTimeout(500);
  // Two quick taps: the rest.
  await double('#store-grid [data-store-slot][aria-label^="Stone"]');
  c = await counts();
  assert.equal(c.shelfStone, 0); assert.equal(c.bagStone - base.bagStone, 12);
  // Freshness follows a single apple.
  await page.waitForTimeout(500);
  await page.locator('#store-grid [data-store-slot][aria-label^="Apple"]').first().tap();
  const used = await page.evaluate(() => window.__game.duilt.inventory.slots.find((s) => s?.id === 'apple')?.used);
  assert.equal(used, 0.3);
  // Bag to holder, one then all.
  await page.waitForTimeout(500);
  const dirt = () => page.locator('#store-bag-grid [aria-label^="Dirt"], #store-hotbar-grid [aria-label^="Dirt"]').first();
  await dirt().tap();
  c = await counts();
  assert.equal(c.shelfDirt, 1);
  await double('#store-bag-grid [aria-label^="Dirt"], #store-hotbar-grid [aria-label^="Dirt"]');
  c = await counts();
  assert.equal(c.shelfDirt, 8); assert.equal(c.bagDirt, 0);
  assert.deepEqual(errors, [], 'No browser errors');
  console.log('PASS one tap moves 1, double tap moves the rest, both directions, freshness kept');
} finally {
  await browser?.close();
  await server.close();
}
