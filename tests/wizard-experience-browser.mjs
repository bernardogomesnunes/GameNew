// WIZ-7 at 390x780 with real touch: the Talk button, the first-talk wand, and a Hand in that says "Not done yet".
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
let n = 0;
const pass = (s) => { n++; console.log('PASS ' + s); };
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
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
  await page.evaluate(() => {
    const g = window.__game;
    g.newWorld({ mode: 'duilt', name: 'Wizard check', seed: 71823, silent: true });
    g.ui.refreshForMode();
    g.ui.hideBlocker();
    const p = g.player.position;
    g.duilt.magic.arrive({ x: p.x + 3, y: p.y, z: p.z + 3 });
    // Somebody to talk to, under the crosshair.
    g.talkTarget = () => ({ who: 'wizard', t: 2, person: { name: 'the wizard' } });
  });
  const tapSel = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    assert.ok(b, `${sel} is on screen`);
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(400);
  };

  await page.waitForSelector('#talk-btn:not([hidden])', { timeout: 10_000 });
  assert.equal((await page.locator('#talk-btn').textContent()).trim(), 'Talk to the wizard');
  pass('a Talk button shows while facing the wizard');
  const tb = await page.locator('#talk-btn').boundingBox();
  assert.ok(tb.height >= 40 && tb.x >= 0 && tb.x + tb.width <= 390, 'finger-sized and inside the screen');
  pass('it is at least 40px high and inside 390px');

  assert.equal(await page.evaluate(() => window.__game.duilt.inventory.countOf('wizard_wand')), 0);
  await tapSel('#talk-btn');
  await page.locator('#panel-wizard').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => window.__game.duilt.inventory.countOf('wizard_wand')), 1);
  pass('tapping Talk opens the wizard and gives the wand');
  await page.evaluate(() => { window.__game.talkTarget = () => null; });

  await tapSel('[data-wiz-tab="quests"]');
  assert.equal(await page.locator('[data-wiz-hand]').getAttribute('aria-disabled'), 'true');
  assert.equal(await page.locator('[data-wiz-hand]').evaluate((b) => b.disabled), false);
  pass('Hand in is aria-disabled, not disabled');
  assert.equal(await page.locator('.hand-tip').isVisible(), false);
  await tapSel('[data-wiz-hand]');
  assert.equal(await page.locator('.hand-tip').isVisible(), true);
  const tip = await page.locator('.hand-tip').textContent();
  assert.match(tip, /Not done yet/);
  assert.match(tip, /Missing: 3 red mushroom/);
  const r = await page.locator('.hand-tip').boundingBox();
  assert.ok(r.x >= 0 && r.x + r.width <= 390, 'tip inside the screen');
  assert.equal(await page.evaluate(() => window.__game.duilt.magic.chain.step), 0);
  pass(`a tap on Hand in shows "${tip}" and hands nothing in`);

  assert.deepEqual(errors, []);
  pass('no page errors');
  console.log(`${n} passed`);
} finally {
  await browser?.close();
  await server.close();
}
