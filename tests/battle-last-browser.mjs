// LAUNCH-37 and 38 in a real page: a Battle world's last battle ends on its result screen,
// and after a won war the horn calls round 11.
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
  await page.evaluate(async () => {
    const g = window.__game;
    g.newWorld({ mode: 'battle', name: 'Battle', seed: 71823, silent: true });
    g.ui.hideBlocker();
    await g.modelsLoaded;
    await new Promise((r) => setTimeout(r, 3000));
    const b = g.duilt.battle;
    g.player.creative = true;
    for (const r of b.list) b.conquer(r, g.duilt.days);
    b.last.stage = 'fighting';
  });
  await page.waitForFunction(() => window.__game.wanderers.rivalParty?.last, null, { timeout: 60_000 });
  const band = await page.evaluate(() => {
    const p = window.__game.wanderers.rivalParty;
    return { n: p.band.length, sides: new Set(p.band.map((q) => q.rival)).size, all: p.band.every((q) => window.__game.wanderers.list.includes(q)) };
  });
  assert.equal(band.sides, 3, 'an army from each city');
  assert.ok(band.n >= 24 && band.n <= 36 && band.all, `they are all in the world (${band.n})`);
  await page.evaluate(() => { for (const q of window.__game.wanderers.rivalParty.band) q.dead = true; });
  await page.waitForSelector('[data-battle-result]', { state: 'visible', timeout: 60_000 });
  const text = await page.locator('#finish-body').textContent();
  assert.match(text, /You won the battle/);
  assert.match(text, /Armies beaten1/);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/battle-result.png` });
  await page.locator('#finish-body [data-keep]').tap();
  await page.waitForSelector('[data-battle-result]', { state: 'hidden' });
  assert.equal(await page.evaluate(() => window.__game.duilt.battle.last.stage), 'won');

  // LAUNCH-37: in a won war, the horn calls round 11.
  await page.evaluate(() => { const g = window.__game, d = g.duilt; d.war.stage = 'won'; g.blowHorn(); });
  assert.deepEqual(await page.evaluate(() => { const w = window.__game.duilt.war; return [w.stage, w.live.atWar, w.live.round]; }), ['won', true, 11]);
  await page.waitForFunction(() => /Round 11 comes/.test(document.querySelector('#vital-war')?.textContent ?? ''), null, { timeout: 60_000 });
  await page.evaluate(() => { const w = window.__game.duilt.war.live; w.stage = 'fighting'; });
  await page.waitForFunction(() => window.__game.wanderers.warParty?.round === 11, null, { timeout: 60_000 });
  assert.equal(await page.evaluate(() => window.__game.wanderers.warParty.band.length), 22);
  await page.evaluate(() => { for (const q of window.__game.wanderers.warParty.band) q.dead = true; });
  await page.waitForFunction(() => window.__game.duilt.war.best === 11, null, { timeout: 60_000 });
  assert.equal(await page.evaluate(() => window.__game.duilt.war.stage), 'won', 'the war stays won');
  assert.deepEqual(errors, []);
  console.log('PASS the last battle: three armies, the result screen; then round 11 by the horn');
} finally { await browser?.close(); await server.close(); }
