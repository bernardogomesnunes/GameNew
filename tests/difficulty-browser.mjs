// LAUNCH-35 and 36 in a real page, on a phone.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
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
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  const shot = async (n) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
  await page.locator('[data-new]').first().tap();
  await page.waitForSelector('[data-kind="duilt"]');
  await page.locator('[data-next]').tap();
  await page.waitForSelector('.hard-pick');
  assert.equal(await page.locator('.hard-pick .chosen').textContent(), 'Normal');
  await page.locator('#home-world-name').fill('Quiet place');
  await page.locator('.hard-pick [data-hard="calm"]').tap();
  assert.equal(await page.locator('#home-world-name').inputValue(), 'Quiet place', 'the typed name stays');
  assert.match(await page.locator('.hard-about').textContent(), /half as fast/);
  await shot('hard-pick');
  await page.locator('[data-create]').tap();
  await page.waitForFunction(() => window.__game.duilt?.difficulty === 'calm', null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__game.wanderers?.hardness?.().id === 'calm', null, { timeout: 60_000 });
  // A bandit near: the Sneak button says Dodge, and a quick tap throws you aside.
  // The story opens when the land is ready, however long that takes, so it is skipped when it comes.
  await page.waitForFunction(() => { document.querySelector('.story-skip')?.click(); return window.__game.isPlaying; }, null, { timeout: 120_000, polling: 500 });
  await page.evaluate(() => {
    const g = window.__game, p = g.player.position;
    g.wanderers.list.push(Object.assign(g.wanderers.person('bandit', p.x + 6, p.y, p.z, { home: { x: p.x, z: p.z } }), { angry: true }));
  });
  await page.waitForFunction(() => document.querySelector('#t-down-label').textContent === 'Dodge', null, { timeout: 60_000 });
  await shot('dodge');
  await page.waitForFunction(() => window.__game.player.grounded, null, { timeout: 60_000 });
  const went = await page.evaluate(() => {
    const g = window.__game, b = document.querySelector('#t-down');
    b.dispatchEvent(new Event('touchstart', { cancelable: true })); b.dispatchEvent(new Event('touchend', { cancelable: true }));
    return { time: g.player.dodgeTime, hurt: g.duilt.hurt(4, 'bandit') };
  });
  assert.ok(went.time > 0 && went.hurt === 0, JSON.stringify(went));
  // Changed later, from the menu.
  await page.evaluate(() => { const g = window.__game; g.ui.renderHardness(); document.querySelector('#world-hard [data-hard="hard"]').click(); });
  assert.deepEqual(await page.evaluate(() => [window.__game.duilt.difficulty, document.querySelector('#world-hard .active').dataset.hard]), ['hard', 'hard']);
  assert.deepEqual(errors, []);
  console.log('PASS a Calm world made on the title, a sidestep from the Dodge button, Hard from the menu');
} finally { await browser?.close(); await server.close(); }
