// MINI-16a in a real page: a Taproom, Start on Darts in its panel opens the darts close-up. Budget (at most 40 draw
// calls, 30,000 triangles, particles 1 call), the room fits above the bar, Leave cancels (pays nothing, no rest,
// geometries back), 3 darts by touch (bull, inner ring, off), the result card, the rest and the panel resting
// afterwards. DARTS_VIEWPORT=1280x720 runs it on a desktop screen.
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
  const [vw, vh] = (process.env.DARTS_VIEWPORT || '390x780').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, isMobile: vw < 600, hasTouch: true, deviceScaleFactor: 1 });
  page.setDefaultTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  mkdirSync('artifacts/minigames', { recursive: true });
  const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `artifacts/minigames/darts-${name}${vw < 600 ? '' : `-${vw}x${vh}`}.png`, timeout: 90_000 }); };
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Taproom', seed: 61833, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    await game.modelsLoaded;
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 5, y: Math.floor(p.y), z: Math.floor(p.z) };
    const s = { id: 99931, type: 'tavern', valid: true, locked: true, tier: 0, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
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
  const tapAnywhere = () => page.touchscreen.tap(vw / 2, Math.min(160, vh / 4));
  // The panel: the tavern's games with a Darts button.
  assert.match(await page.locator('[data-hand]').textContent(), /Pick a game/);
  assert.equal(await page.locator('[data-hand-tavern="darts"]').textContent(), 'Darts');
  // Warm-up: one open and Leave, so one-off uploads (shaders, chunk meshes seen from the room) are in the baseline.
  await page.locator('[data-hand-tavern="darts"]').tap();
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
    game.startHandTavern(s, 'darts'); window.frame(); game.endMachine();
    game.camera.position.copy(window.pose.p);
    game.camera.quaternion.copy(window.pose.q);
    const clean = window.frame();
    game.startHandTavern(s, 'darts');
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
  assert.equal(m.verb, 'Throw');
  assert.match(m.hint, /Dart 1 of 3\. .*Slow drift/);
  const calls = m.during.calls - m.hidden.calls, tris = m.during.triangles - m.hidden.triangles;
  assert.ok(calls <= MAX_CALLS, `${calls} draw calls above the world, budget ${MAX_CALLS}`);
  assert.ok(tris <= MAX_TRIANGLES, `${tris} triangles above the world, budget ${MAX_TRIANGLES}`);
  assert.ok(m.withFx.calls - m.during.calls <= 0, `particles add no draw call (added ${m.withFx.calls - m.during.calls})`);
  const fit = m.fit;
  assert.ok(fit.minX >= MARGIN && fit.maxX <= vw - MARGIN && fit.minY >= MARGIN && fit.maxY <= vh - fit.barPx - MARGIN, `the board fits above the ${fit.barPx} px bar: ${JSON.stringify(fit)}`);
    assert.equal(m.left, true, 'Leave closed the bar');
  assert.ok(m.withDart.calls - m.during.calls <= 3, `a dart adds at most 3 draw calls (added ${m.withDart.calls - m.during.calls})`);
  assert.equal(m.clean.geometries, m.baseline.geometries, `geometries back to ${m.baseline.geometries} after Leave (${m.clean.geometries})`);
  assert.equal(m.clean.textures, m.baseline.textures, `textures back to ${m.baseline.textures} after Leave (${m.clean.textures})`);
  assert.deepEqual(m.paid, [0, 0], 'a dart in, then Leave: nothing paid, no rest');
  assert.deepEqual(await page.evaluate(() => [window.gold(), window.__game.duilt.handWork.left(window.t.s), window.t.s.darts ?? null]), [0, 0, null], 'Leave pays nothing, rests nothing, saves nothing');
  // Round 2: bull, inner ring, off the board by touch: 5 points, 2 gold.
  await page.evaluate(() => window.open());
  await page.locator('[data-hand-tavern="darts"]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  const throwAt = async (theta) => {
    const n = await page.evaluate(() => window.round().thrown);
    await page.evaluate((t) => window.aim(t), theta);
    await tapAnywhere();
    await page.waitForFunction((n) => window.round().thrown === n + 1, n);
    await page.waitForFunction(() => window.round().cool === 0);
  };
  await throwAt(0); // the bull
  assert.equal(await page.evaluate(() => window.round().points), 3, 'a tap with the sight on the bull scores 3');
  await shot('one');
  assert.match(await page.locator('.game-bar [data-say]').textContent(), /Dart 2 of 3\. 3 points/);
  assert.match(await page.locator('.game-bar [data-chips]').textContent(), /1 Gold/);
  await throwAt(0.15); // inner ring
  assert.equal(await page.evaluate(() => window.round().points), 5, 'then the inner ring for 2');
  assert.equal(await page.evaluate(() => window.gold()), 0, 'nothing is paid before the third dart');
  // The last dart by the Throw button, with the sight off the board.
  await page.evaluate(() => window.aim(Math.PI / 2));
  await page.locator('.game-bar [data-act]').tap();
  await page.waitForFunction(() => window.__game.buildingGame.result?.ok);
  assert.equal(await page.evaluate(() => window.round().points), 5, 'a dart off the board scores 0');
  assert.equal(await page.evaluate(() => window.gold()), 2, '5 points pay 2 gold');
  assert.equal(await page.locator('.game-bar [data-say]').textContent(), 'You made');
  assert.match(await page.locator('.game-bar [data-chips]').textContent(), /2 Gold/);
  assert.equal(await page.locator('.game-bar [data-rest]').textContent(), 'Rests 10:00');
  assert.equal(await page.evaluate(() => window.__game.duilt.handWork.left(window.t.s)), 600);
  await shot('card');
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  assert.equal(await page.evaluate(() => window.t.s.darts.level), 0, 'a 5 point round does not open the quick drift');
  // The panel now shows the rest and a disabled Start.
  await page.evaluate(() => window.open());
  assert.match(await page.locator('[data-hand]').textContent(), /Resting\. 10:00 left|Resting\. 9:5\d left/);
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true);
  assert.equal(await page.locator('[data-hand-tavern]').count(), 0, 'no Start while resting');
  assert.deepEqual(errors, []);
  console.log(`PASS darts: panel Start, +${calls} calls, +${tris} triangles, bar ${fit.barPx} px, Leave cancels and frees every geometry, 3 darts, 2 gold, rest 10:00`);
} finally { await browser?.close(); await server.close(); }
