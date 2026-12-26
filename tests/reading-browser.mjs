// LAUNCH-43 in a real page, on a phone: text size, colours, and a pinch in a menu.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { textScalePlugin } from '../scripts/textScale.js';

const server = await createServer({ configFile: false, envDir: false, css: { postcss: { plugins: [textScalePlugin()] } },
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false,
    fs: { allow: [process.cwd(), fileURLToPath(new URL('../../../../', import.meta.resolve('vite')))] } } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  const shot = async (n) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
  const size = (q) => page.evaluate((sel) => parseFloat(getComputedStyle(document.querySelector(sel)).fontSize), q);
  const wide = () => page.evaluate(() => { const p = document.querySelector('.overlay:not([hidden]) > .panel'); return p.scrollWidth - p.clientWidth; });
  await page.locator('[data-new]').first().tap();
  await page.locator('[data-next]').tap();
  await page.locator('[data-create]').tap();
  // The title's own town is a world too, and a new world closes the menu when it is built: wait until play starts.
  await page.waitForFunction(() => { document.querySelector('.story-skip')?.click(); return !window.__game.title && window.__game.isPlaying; }, null, { timeout: 120_000, polling: 500 });
  await page.evaluate(() => { const u = window.__game.ui; u.openPanel('panel-menu'); u.showMenuSection('menu-reading'); });
  const was = await size('#menu-reading .dim');
  await page.locator('#menu-reading [data-val="largest"]').tap();
  await page.locator('#menu-reading [data-val="safe"]').tap();
  assert.ok(Math.abs(await size('#menu-reading .dim') / was - 1.3) < 0.02, 'largest is 1.3 times');
  assert.equal(await page.evaluate(() => document.querySelectorAll('#menu-reading .on').length), 2);
  await shot('reading');
  assert.ok(await wide() <= 1, 'nothing sticks out of Settings');
  // Every panel in the largest text: nothing wider than the screen.
  for (const [way, width, height] of [['sideways', 844, 390], ['upright', 390, 780]]) {
    await page.setViewportSize({ width, height });
    for (const id of ['panel-bag', 'panel-buildings', 'panel-map', 'panel-stats', 'panel-bench', 'panel-skills', 'panel-town', 'panel-clear']) {
      if (!await page.evaluate((p) => !!document.getElementById(p), id)) continue;
      await page.evaluate((p) => { const u = window.__game.ui; u.panels?.closeAll?.(); u.openPanel(p); }, id);
      await page.waitForTimeout(400);
      await shot(`reading-${way}-${id}`);
      const over = await wide();
      assert.ok(over <= 1, `${id}, ${way}, is ${over}px too wide in the largest text`);
    }
  }
  // Two fingers.
  await page.evaluate(() => { const u = window.__game.ui; u.panels?.closeAll?.(); u.openPanel('panel-buildings'); });
  const zoomed = await page.evaluate(() => {
    const panel = document.querySelector('#panel-buildings > .panel');
    const touch = (y, id) => new Touch({ identifier: id, target: panel, clientX: 190, clientY: y });
    const send = (type, a, b) => panel.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [touch(a, 1), touch(b, 2)] }));
    send('touchstart', 350, 450); send('touchmove', 325, 475); send('touchend');
    return { z: panel.style.getPropertyValue('--menu-zoom'), over: panel.scrollWidth - panel.clientWidth };
  });
  assert.equal(zoomed.z, '1.5'); assert.ok(zoomed.over <= 1, `${zoomed.over}px too wide when zoomed`);
  await page.waitForTimeout(300);
  await shot('reading-pinch');
  await page.evaluate(() => window.__game.ui.closePanel?.('panel-buildings') ?? document.querySelector('[data-close="panel-buildings"]').click());
  assert.equal(await page.evaluate(() => document.querySelector('#panel-buildings > .panel').classList.contains('zoomed')), false, 'closed, it goes back');
  await page.waitForTimeout(300);
  await shot('reading-hud');
  assert.deepEqual(errors, []);
  console.log('PASS the largest text, colour-blind colours, and a pinch in a menu');
} finally { await browser?.close(); await server.close(); }
