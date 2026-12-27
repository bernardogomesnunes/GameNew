// LAUNCH-9 in a real page, on a phone: two addresses, and a guest's worlds go from the old to the new.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createServer as listen } from 'node:net';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const freePort = () => new Promise((done) => { const s = listen().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
const ports = [await freePort(), await freePort()];
const [OLD, NEW] = ports.map((p) => `http://127.0.0.1:${p}`);
Object.assign(process.env, { VITE_OLD_ADDRESS: OLD, VITE_NEW_ADDRESS: NEW, VITE_MOVED: '1', VITE_NEON_URL: '' });
const servers = await Promise.all(ports.map((port, i) => createServer({ configFile: false, envDir: false, cacheDir: `node_modules/.vite-move-${i}`,
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false,
    fs: { allow: [process.cwd(), fileURLToPath(new URL('../../../../', import.meta.resolve('vite')))] } } })));
let browser;
try {
  await Promise.all(servers.map((s) => s.listen()));
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
  await context.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  // Three pages draw at once here, on a machine with no graphics card.
  const light = () => { try { localStorage.getItem('voxelgame:graphics') ?? localStorage.setItem('voxelgame:graphics', JSON.stringify({ resolution: 1, antialias: false, distance: 'near', shadows: false, atmosphere: false })); } catch { /* the blank page */ } };
  await context.addInitScript(light);
  const errors = [];
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  const ready = (p) => p.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };

  const old = await context.newPage();
  await old.goto(OLD); await ready(old);
  assert.match(await old.textContent('.home-move'), /moved to.*Open/s, 'no worlds yet: only the way there');
  // A guest's town with one block of theirs.
  const block = await old.evaluate(async () => {
    const g = window.__game;
    g.newWorld({ mode: 'duilt', name: 'Old town', seed: 71823, silent: true });
    const p = g.player.position, at = [Math.floor(p.x) + 2, Math.floor(p.y) + 3, Math.floor(p.z)];
    g.world.setBlock(...at, 3); g.duilt.inventory.add('gold_coin', 5);
    g.worldIsLocal = true; g.saveLocally(); await g.saving;
    return at;
  });
  await old.goto(OLD); await ready(old);
  const offer = old.locator('.home-move [data-move]');
  assert.match(await old.textContent('.home-move'), /Your world can come along/);
  assert.ok((await offer.boundingBox()).height >= 44, 'a thumb fits');
  assert.ok(await old.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot(old, 'move-1-offer');
  const [fresh] = await Promise.all([context.waitForEvent('page'), offer.tap()]);
  await fresh.waitForFunction(() => /came from the old address/.test(document.querySelector('.home-move')?.textContent ?? ''), null, { timeout: 120_000 });
  assert.match(await fresh.textContent('.home-move'), /^\s*1 world came from the old address\.\s*$/);
  await fresh.bringToFront(); await shot(fresh, 'move-2-arrived');
  assert.equal(fresh.url(), `${NEW}/`, 'the address bar is clean');
  await old.waitForFunction(() => /1 world went to/.test(document.querySelector('.home-move')?.textContent ?? ''), null, { timeout: 60_000 });
  await old.bringToFront(); await shot(old, 'move-3-sent');
  assert.equal(await old.evaluate(() => window.__game.local.list().length), 1, 'the old copy stays');

  // It opens there, with the block in it, after a reload too.
  await fresh.bringToFront(); await fresh.goto(NEW); await ready(fresh);
  await fresh.locator('[data-worlds]').tap(); await shot(fresh, 'move-4-list');
  assert.match(await fresh.textContent('.world-card'), /Old town/);
  assert.ok((await fresh.locator('[data-worlds-file]').boundingBox()).height >= 44);
  await fresh.locator('.world-play').tap();
  await fresh.waitForFunction(() => window.__game.worldName === 'Old town' && !window.__game.title && !window.__game.booting, null, { timeout: 120_000 });
  assert.equal(await fresh.evaluate((at) => window.__game.world.getBlock(...at), block), 3, 'the block is there');

  // No answer (the tab is closed at once): a file does it.
  await old.bringToFront(); await old.goto(OLD); await ready(old);
  await old.evaluate(() => { window.open = () => null; });
  await old.locator('[data-move]').tap();
  await old.locator('[data-move-file]').waitFor(); await shot(old, 'move-5-no-answer');
  const [download] = await Promise.all([old.waitForEvent('download'), old.locator('[data-move-file]').tap()]);
  const file = { name: 'worlds.json', mimeType: 'application/json', buffer: readFileSync(await download.path()) };
  assert.equal(JSON.parse(file.buffer).worlds.length, 1);
  await context.close();
  const other = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await other.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await other.addInitScript(light);
  const far = await other.newPage(); await far.goto(NEW); await ready(far);
  await far.locator('[data-worlds]').tap();
  const [chooser] = await Promise.all([far.waitForEvent('filechooser'), far.locator('[data-worlds-file]').tap()]);
  await chooser.setFiles(file);
  await far.waitForFunction(() => /Old town/.test(document.querySelector('.world-card')?.textContent ?? ''), null, { timeout: 60_000 });
  await shot(far, 'move-6-file');
  assert.deepEqual(errors, []);
  console.log('PASS a guest world goes to the new address in one tap, and by file');
} finally { await browser?.close(); await Promise.all(servers.map((s) => s.close())); }
