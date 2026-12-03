// BAG-2 at 390x780 with real touch events (CDP): hold a slot, tap another.
// Local-only: no .env, accounts, or external requests.
import assert from 'node:assert/strict';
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
  const cdp = await page.context().newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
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
    g.newWorld({ mode: 'duilt', name: 'Long press check', seed: 71823, silent: true });
    g.ui.refreshForMode();
    g.ui.hideBlocker();
    window.__Inventory = Inventory;
  });

  const inv = () => page.evaluate(() => window.__game.duilt.inventory.slots.map((s) => s && `${s.id}:${s.count}`));
  const setBag = (fill) => page.evaluate((f) => {
    const i = window.__game.duilt.inventory;
    i.slots.fill(null);
    for (const [at, id, n] of f) i.slots[at] = { id, count: n, wear: 0 };
    i.changed();
  }, fill);
  const centre = async (sel) => {
    await page.locator(sel).first().scrollIntoViewIfNeeded();
    const b = await page.locator(sel).first().boundingBox();
    assert.ok(b, `${sel} is on screen`);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
  // A real hold: finger down, 600 ms, finger up. The browser makes the pointer events and the click.
  const hold = async (sel) => {
    const p = await centre(sel);
    await touch('touchStart', p);
    await page.waitForTimeout(600);
    await touch('touchEnd');
    await page.waitForTimeout(50);
  };
  const tap = async (sel) => { await page.touchscreen.tap(...Object.values(await centre(sel))); await page.waitForTimeout(450); };
  const carried = () => page.locator('.bag-slot.carried:visible').count();
  const hintShown = () => page.locator('.carry-hint').evaluate((e) => !e.hidden);
  const slot = (i) => `#panel-bag [data-slot="${i}"]`;

  // ---- the bag panel ----
  await setBag([[0, 'stone', 5], [1, 'dirt', 4], [10, 'dirt', 2], [12, 'stone', 3]]);
  await page.evaluate(() => window.__game.ui.openPanel('panel-bag'));
  await page.locator('#panel-bag').waitFor({ state: 'visible' });
  await page.locator('#panel-bag [data-slot="10"]').scrollIntoViewIfNeeded();
  const before = await inv();

  // A hold lifts it, highlights it, shows the hint, and moves nothing (no tap, no lift-and-drop).
  await hold(slot(0));
  assert.equal(await carried(), 1, 'one slot is highlighted');
  assert.ok(await hintShown(), 'hint shown');
  assert.match(await page.locator('.carry-hint').innerText(), /Tap a slot to move it here\./);
  assert.deepEqual(await inv(), before, 'a hold moves nothing');
  assert.equal(await page.evaluate(() => window.__game.ui.duilt && document.querySelector('#panel-bag .bag-slot.held') ? 1 : 0), 0, 'no tap-lift fired');
  // Same slot again cancels.
  await tap(slot(0));
  assert.equal(await carried(), 0); assert.ok(!(await hintShown()));
  assert.deepEqual(await inv(), before, 'cancel changes nothing');
  // Tap outside cancels.
  await hold(slot(0));
  assert.equal(await carried(), 1);
  await tap('#bag-detail');
  assert.equal(await carried(), 0); assert.deepEqual(await inv(), before);

  // Move to an empty slot (hotbar to bag).
  await hold(slot(0));
  await tap(slot(14));
  let now = await inv();
  assert.equal(now[14], 'stone:5'); assert.equal(now[0], null);
  // Merge: dirt 4 (hotbar 1) onto dirt 2 (slot 10).
  await hold(slot(1));
  await tap(slot(10));
  now = await inv();
  assert.equal(now[10], 'dirt:6'); assert.equal(now[1], null);
  // Swap: stone 3 (slot 12) with dirt 6 (slot 10).
  await hold(slot(12));
  await tap(slot(10));
  now = await inv();
  assert.equal(now[10], 'stone:3'); assert.equal(now[12], 'dirt:6');
  assert.equal(await carried(), 0); assert.ok(!(await hintShown()));
  // Bag to hotbar slot.
  await hold(slot(12));
  await tap(slot(2));
  now = await inv();
  assert.equal(now[2], 'dirt:6'); assert.equal(now[12], null);
  await page.evaluate(() => window.__game.ui.closePanel?.('panel-bag'));

  // ---- a chest beside the bag ----
  await setBag([[0, 'stone', 5], [10, 'dirt', 4], [11, 'stone', 7]]);
  await page.evaluate(() => {
    const g = window.__game;
    const store = new window.__Inventory({ slots: 6 });
    store.slots[0] = { id: 'dirt', count: 3, wear: 0 };
    store.slots[1] = { id: 'stone', count: 9, wear: 0 };
    const x = Math.floor(g.player.position.x), z = Math.floor(g.player.position.z), y = Math.floor(g.player.position.y);
    g.duilt.structures.structures.push({ id: 9877, type: 'storehouse', valid: false, store,
      region: { minX: x, maxX: x + 2, minY: y, maxY: y + 2, minZ: z, maxZ: z + 2 }, tier: 0 });
    g.ui.openStore(g.duilt.structures.structures.at(-1));
  });
  await page.locator('#panel-store').waitFor({ state: 'visible' });
  const shelf = () => page.evaluate(() => window.__game.duilt.structures.structures.at(-1).store.slots.map((s) => s && `${s.id}:${s.count}`));
  const bagBtn = (i) => `#store-hotbar-grid [data-bag-slot="${i}"], #store-bag-grid [data-bag-slot="${i}"]`;
  const holderBtn = (i) => `#store-grid [data-store-slot="${i}"]`;
  if (!(await page.locator('#store-bag-grid').isVisible())) await page.locator('#btn-store-bag').tap();
  await page.waitForTimeout(300);

  // Bag to an empty chest slot.
  await hold(bagBtn(0));
  assert.equal(await carried(), 1); assert.ok(await hintShown());
  assert.deepEqual(await shelf(), ['dirt:3', 'stone:9', null, null, null, null], 'the hold moved nothing');
  await tap(holderBtn(4));
  assert.equal((await shelf())[4], 'stone:5'); assert.equal((await inv())[0], null);
  // Bag to a chest slot of the same item: merge.
  await hold(bagBtn(11));
  await tap(holderBtn(1));
  assert.equal((await shelf())[1], 'stone:16'); assert.equal((await inv())[11], null);
  // Bag to a chest slot of another item: swap.
  await hold(bagBtn(10));
  await tap(holderBtn(1));
  assert.equal((await shelf())[1], 'dirt:4'); assert.equal((await inv())[10], 'stone:16');
  // Chest back to the bag.
  await hold(holderBtn(4));
  await tap(bagBtn(3));
  assert.equal((await inv())[3], 'stone:5'); assert.equal((await shelf())[4], null);
  // Cancel by tapping the lifted slot again.
  const snap = [await inv(), await shelf()];
  await hold(holderBtn(0));
  assert.equal(await carried(), 1);
  await tap(holderBtn(0));
  assert.equal(await carried(), 0);
  assert.deepEqual([await inv(), await shelf()], snap);

  // ---- BAG-1 still works: one tap moves one item, a long press does not tap ----
  const stoneBefore = await page.evaluate(() => window.__game.duilt.inventory.countOf('stone'));
  await tap(holderBtn(0)); // dirt:3 in the chest, one to the bag
  assert.equal((await shelf())[0], 'dirt:2');
  await hold(holderBtn(0));
  assert.equal((await shelf())[0], 'dirt:2', 'a long press did not also move one');
  await tap(holderBtn(0));
  assert.equal(await page.evaluate(() => window.__game.duilt.inventory.countOf('stone')), stoneBefore);
  assert.equal(await carried(), 0);

  assert.deepEqual(errors, [], 'No browser errors');
  console.log('PASS long press picks up; tap moves, merges, swaps; cancel; bag and chest; single tap still moves one');
} finally {
  await browser?.close();
  await server.close();
}
