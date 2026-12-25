// LAUNCH-25: a crash loses one minute. A guest's world, a change, a checkpoint,
// then the page dies without any save on the way out, and the change is there.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ configFile: false, envDir: false, define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') }, server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) => (new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort()));
  const start = async () => {
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.__game && !window.__game.booting, null, { timeout: 120_000 });
  };
  const change = (id) => page.evaluate((block) => {
    const g = window.__game, p = g.player.position, at = [Math.floor(p.x) + 1, Math.floor(p.y) + 3, Math.floor(p.z)];
    g.world.setBlock(...at, block);
    g.duilt.inventory.add('stone', 7);
    return { id: g.worldId, at, stone: g.duilt.inventory.countOf('stone') };
  }, id);
  /** The page dies: nothing it does on the way out is written. */
  const die = () => page.evaluate(() => { const g = window.__game; g.saveNow = () => false; g.local.saveEmergency = () => false; });
  const open = (id) => page.evaluate(async (w) => { const g = window.__game; await g.local.ready; await g.openWorld(w); }, id);
  const look = (at) => page.evaluate((a) => ({ block: window.__game.world.getBlock(...a), stone: window.__game.duilt.inventory.countOf('stone') }), at);

  await start();
  await page.evaluate(async () => { const g = window.__game; g.newWorld({ mode: 'duilt', name: 'Checkpoint', seed: 71823, silent: true }); g.saveNow(); await g.saving; });
  const a = await change(5);
  const cost = await page.evaluate(async () => {
    const g = window.__game, t = performance.now(), kept = g.keepCheckpoint(), ms = performance.now() - t;
    return { ms, ok: await kept, listed: g.local.list().length };
  });
  assert.equal(cost.ok, true, 'the checkpoint was written');
  assert.equal(cost.listed, 1, 'it is not a second world in the list');
  await die();
  await start(); await open(a.id);
  assert.deepEqual(await look(a.at), { block: 5, stone: a.stone }, 'the block and the bag from the checkpoint');
  console.log(`PASS a crash after a checkpoint loses nothing before it (${cost.ms.toFixed(1)} ms of the game's time)`);

  // A real save is newer than the checkpoint, and takes its place.
  await change(6);
  await page.evaluate(async () => { const g = window.__game; g.keepCheckpoint(); });
  await change(7);
  await page.evaluate(async () => { const g = window.__game; g.saveNow(); await g.saving; });
  assert.equal(await page.evaluate((id) => window.__game.local.checkpointOf(id), a.id), null, 'a save throws the checkpoint away');

  // Leaving without saving goes back to the save.
  await change(8);
  await page.evaluate(async () => { const g = window.__game; await g.keepCheckpoint(); await g.leaveWorld(false); });
  await start(); await open(a.id);
  assert.equal((await look(a.at)).block, 7, 'leaving without saving also forgets the checkpoint');
  console.log('PASS a save is newer than the checkpoint, and leaving without saving forgets it');

  assert.deepEqual(errors, []);
} finally { await browser?.close(); await server.close(); }
