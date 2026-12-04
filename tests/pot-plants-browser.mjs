// POT-10 in a real page at iPhone width (390 x 780): each potted fruit plant
// at stages 1, 3 and 6 close up, and all 6 stages in a row. Screenshots go to
// docs/screens/pot10/. Software WebGL is slow, so the waits are long.
// Run: PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome node tests/pot-plants-browser.mjs
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = 'docs/screens/pot10';
const KINDS = (process.env.KINDS || 'grape,passion,raspberry,apple').split(',');
const server = await createServer({ configFile: false, envDir: false,
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false,
    fs: { allow: [process.cwd(), fileURLToPath(new URL('../../../../', import.meta.resolve('vite')))] } } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  mkdirSync(OUT, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0], { timeout: 180_000 });
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Pots', seed: 71823, silent: true });
    game.ui.hideBlocker();
    await game.modelsLoaded;
    if (game.dayCycle) game.dayCycle.time = 0.3;
    const p = game.player.position;
    window.potAt = { x: Math.floor(p.x), y: Math.floor(p.y) + 1, z: Math.floor(p.z) - 4 };
  });
  // Lays out pots along x with the given looks, and stands the camera before them.
  const stage = async (kind, stages, close) => {
    const n = await page.evaluate(async ({ kind, stages, close }) => {
      const game = window.__game;
      const { POT_BLOCK, plantBlock, cellsAt, segmentName } = await import('/src/config/fruitPlants.js');
      const at = window.potAt;
      for (let dx = -8; dx <= 8; dx++) for (let dz = -6; dz <= 8; dz++) {
        game.world.setBlock(at.x + dx, at.y - 1, at.z + dz, 2);
        for (let dy = 0; dy <= 5; dy++) game.world.setBlock(at.x + dx, at.y + dy, at.z + dz, 0);
      }
      stages.forEach((s, i) => {
        const x = at.x + Math.round(i - (stages.length - 1) / 2);
        game.world.setBlock(x, at.y, at.z, POT_BLOCK);
        for (let c = 0; c < cellsAt(kind, s); c++) game.world.setBlock(x, at.y + 1 + c, at.z, plantBlock(kind, segmentName(s, c, s > 1)));
      });
      game.remeshDirty?.();
      const back = close ? 3.3 : 5.2;
      game.player.position.set(at.x + 0.5, at.y + (close ? 0.2 : 0.4), at.z + 0.5 + back);
      game.player.yaw = 0; game.player.pitch = close ? -0.12 : -0.14;
      game.handView.update = () => { game.handView.group.visible = false; game.handView.left.visible = false; };
      game.player.syncCamera?.();
      return stages.length;
    }, { kind, stages, close });
    return n;
  };
  for (const kind of KINDS) {
    for (const s of [1, 3, 6]) {
      await stage(kind, [s], true);
      await page.waitForTimeout(4000);
      await page.screenshot({ path: `${OUT}/${kind}-stage${s}.png`, timeout: 90_000 });
    }
    for (const row of [[1, 2, 3], [4, 5, 6]]) {
      await stage(kind, row, false);
      await page.waitForTimeout(4000);
      await page.screenshot({ path: `${OUT}/${kind}-stages-${row[0]}-to-${row[2]}.png`, timeout: 90_000 });
    }
  }
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`PASS ${KINDS.length * 5} screenshots in ${OUT}`);
} finally {
  await browser?.close();
  await server.close();
}
