// MINI-16b in a real page: an Inn, Start on Skittles in its panel opens the skittles close-up. Budget (at most 40 draw
// calls, 30,000 triangles, particles 1 call), the room fits above the bar, Leave cancels (pays nothing, no rest,
// geometries back), 2 balls by touch on the lane, the result card, the rest and the panel resting
// afterwards. SKITTLES_VIEWPORT=1280x720 runs it on a desktop screen.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MAX_CALLS = 40, MAX_TRIANGLES = 30000, MARGIN = 16;
const server = await createServer({ configFile: false, envDir: false,
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false,
    fs: { allow: [process.cwd(), fileURLToPath(new URL('../../../../', import.meta.resolve('vite')))] } } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const [vw, vh] = (process.env.SKITTLES_VIEWPORT || '390x780').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, isMobile: vw < 600, hasTouch: true, deviceScaleFactor: 1 });
  page.setDefaultTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  mkdirSync('artifacts/minigames', { recursive: true });
  const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `artifacts/minigames/skittles-${name}${vw < 600 ? '' : `-${vw}x${vh}`}.png`, timeout: 90_000 }); };
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Inn', seed: 61833, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    await game.modelsLoaded;
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 5, y: Math.floor(p.y), z: Math.floor(p.z) };
    const s = { id: 99932, type: 'tavern', valid: true, locked: true, tier: 1, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
      region: { minX: at.x - 3, maxX: at.x + 3, minY: at.y, maxY: at.y + 3, minZ: at.z - 3, maxZ: at.z + 3 } };
    game.duilt.structures.structures.push(s);
    window.t = { bag, s, at };
    window.open = () => game.ui.openBuilding(s, game.buildingActions(s));
    window.gold = () => bag.slots.reduce((n, x) => n + (x?.id === 'gold' ? x.count : 0), 0);
    window.round = () => game.buildingGame.round;
    // Freezes the sight at angle `theta` of its figure of eight, so a tap lands where the test says.
    window.aim = (theta) => { const r = game.buildingGame.round; r.speed = 1e-6; r.t = theta / 1e-6; };
    window.frame = () => { game.renderer.info.reset(); game.renderer.render(game.scene, game.camera); const i = game.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures }; };
    window.settle = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    window.open();
  });
  // The panel: the tavern's games with a Darts button.
  assert.match(await page.locator('[data-hand]').textContent(), /Pick a game/);
  assert.equal(await page.locator('[data-hand-tavern="skittles"]').textContent(), 'Skittles');
  assert.equal(await page.locator('[data-hand-tavern="darts"]').textContent(), 'Darts', 'an Inn keeps darts');
  // Warm-up: one open and Leave, so one-off uploads (shaders, chunk meshes seen from the room) are in the baseline.
  await page.locator('[data-hand-tavern="skittles"]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  await page.evaluate(async () => { window.frame(); for (let i = 0; i < 6; i++) await window.settle(); window.frame(); });
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  await page.evaluate(async () => { for (let i = 0; i < 30; i++) await window.settle(); window.frame(); window.open(); });
  // Round 1: budget and framing, all in one task so chunk streaming cannot change the counts, then Leave mid-round.
  const m = await page.evaluate(async () => {
    const game = window.__game, { s } = window.t;
    const baseline = window.frame();
    window.pose = { p: game.camera.position.clone(), q: game.camera.quaternion.clone() };
    // The leak check first: open, draw, Leave, with no feedback played yet.
    game.startHandTavern(s, 'skittles'); window.frame(); game.endMachine();
    game.camera.position.copy(window.pose.p);
    game.camera.quaternion.copy(window.pose.q);
    const clean = window.frame();
    game.startHandTavern(s, 'skittles');
    game.ui.closePanel('panel-building');
    const sh = game.buildingGame;
    sh.stage.group.visible = false;
    const hidden = window.frame();
    sh.stage.group.visible = true;
    const during = window.frame();
    sh.fx.play({ fx: 'glow', at: sh.stage.center });
    const withFx = window.frame();
    const { projectBox } = await import('/src/render/gameStage.js');
    const pts = projectBox(game.camera, sh.subject, { w: innerWidth, h: innerHeight });
    const fit = { minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minY: Math.min(...pts.map((p) => p.y)), maxY: Math.max(...pts.map((p) => p.y)), barPx: sh.bar.height };
    const hint = document.querySelector('.game-bar [data-say]').textContent, verb = document.querySelector('.game-bar [data-act]').textContent;
    // One dart thrown, then Leave: still in this task, so the real frames cannot upload other chunks between the counts.
    const withDart = (() => { sh.act(); sh.update(0.3); return window.frame(); })();
    const paid = [window.gold(), game.duilt.handWork.left(s)];
    game.endMachine();
    game.camera.position.copy(window.pose.p);
    game.camera.quaternion.copy(window.pose.q);
    const after = window.frame();
    return { baseline, hidden, during, withFx, withDart, after, thrown: 1, paid, clean, fit, hint, verb, left: document.querySelector('.game-bar').hidden };
  });
  assert.equal(m.verb, 'Roll');
  assert.match(m.hint, /Ball 1 of 2\./);
  const calls = m.during.calls - m.hidden.calls, tris = m.during.triangles - m.hidden.triangles;
  assert.ok(calls <= MAX_CALLS, `${calls} draw calls above the world, budget ${MAX_CALLS}`);
  assert.ok(tris <= MAX_TRIANGLES, `${tris} triangles above the world, budget ${MAX_TRIANGLES}`);
  assert.ok(m.withFx.calls - m.during.calls <= 0, `particles add no draw call (added ${m.withFx.calls - m.during.calls})`);
  const fit = m.fit;
  assert.ok(fit.minX >= MARGIN && fit.maxX <= vw - MARGIN && fit.minY >= MARGIN && fit.maxY <= vh - fit.barPx - MARGIN, `the board fits above the ${fit.barPx} px bar: ${JSON.stringify(fit)}`);
    assert.equal(m.left, true, 'Leave closed the bar');
  assert.ok(m.withDart.calls - m.during.calls <= 3, `a ball adds no more than 3 draw calls (added ${m.withDart.calls - m.during.calls})`);
  assert.equal(m.clean.geometries, m.baseline.geometries, `geometries back to ${m.baseline.geometries} after Leave (${m.clean.geometries})`);
  assert.equal(m.clean.textures, m.baseline.textures, `textures back to ${m.baseline.textures} after Leave (${m.clean.textures})`);
  assert.deepEqual(m.paid, [0, 0], 'a ball rolled, then Leave: nothing paid, no rest');
  assert.deepEqual(await page.evaluate(() => [window.gold(), window.__game.duilt.handWork.left(window.t.s)]), [0, 0], 'Leave pays nothing, rests nothing');
  // Round 2: two balls by touch on the lane.
  await page.evaluate(() => {
    window.pixel = (x, z) => { const a = window.round().anchor, g = window.__game; g.camera.updateMatrixWorld(true); const c = new g.camera.position.constructor(a.x + x, a.y, a.z + z).project(g.camera); return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]; };
    window.open();
  });
  await page.locator('[data-hand-tavern="skittles"]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  const rollAt = async (x, z) => {
    const n = await page.evaluate(() => window.round().balls);
    const [px, py] = await page.evaluate(([x, z]) => window.pixel(x, z), [x, z]);
    assert.ok(py < vh - 170 && py > 0 && px > 0 && px < vw, `the lane point is on screen above the bar: ${px},${py}`);
    await page.touchscreen.tap(px, py);
    await page.waitForFunction((n) => window.round().balls === n + 1, n);
    await page.waitForFunction(() => window.round().cool === 0, null, { timeout: 30_000 });
  };
  await rollAt(0, -3.4);
  const down1 = await page.evaluate(() => window.round().down);
  assert.ok(down1 >= 3, `a ball down the middle takes at least the 3 pins on the line (${down1})`);
  if (down1 < 9) {
    assert.equal(await page.evaluate(() => window.gold()), 0, 'nothing is paid before the second ball');
    await shot('one');
    assert.match(await page.locator('.game-bar [data-say]').textContent(), /Ball 2 of 2\./);
    await rollAt(0.5, -2.6);
  }
  const down = await page.evaluate(() => window.round().down);
  await page.waitForFunction(() => window.__game.buildingGame.result?.ok);
  const want = Math.floor(down / 3);
  assert.equal(await page.evaluate(() => window.gold()), want, `${down} pins pay ${want} gold`);
  assert.equal(await page.locator('.game-bar [data-say]').textContent(), 'You made');
  const rest = want ? want * 150 : 5;
  assert.equal(await page.locator('.game-bar [data-rest]').textContent(), `Rests ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`);
  assert.equal(await page.evaluate(() => window.__game.duilt.handWork.left(window.t.s)), rest);
  await shot('card');
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  await page.evaluate(() => window.open());
  assert.match(await page.locator('[data-hand]').textContent(), /Resting\./);
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true);
  assert.equal(await page.locator('[data-hand-tavern]').count(), 0, 'no Start while resting');
  assert.deepEqual(errors, []);
  console.log(`PASS skittles: panel Start, +${calls} calls, +${tris} triangles, bar ${fit.barPx} px, Leave cancels and frees every geometry, 2 balls, ${want} gold, rest ${rest} s`);
} finally { await browser?.close(); await server.close(); }
