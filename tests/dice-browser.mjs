// MINI-16c in a real page: a Great Hall, Start on Dice in its panel opens the dice close-up. Budget (at most 40 draw
// calls, 30,000 triangles, particles 1 call), the room fits above the bar, Leave cancels (pays nothing, no rest,
// geometries back), a roll, a hold by touch and a reroll, the barkeep's roll, the result card, the rest and the panel resting
// afterwards. DICE_VIEWPORT=1280x720 runs it on a desktop screen.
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
  const [vw, vh] = (process.env.DICE_VIEWPORT || '390x780').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, isMobile: vw < 600, hasTouch: true, deviceScaleFactor: 1 });
  page.setDefaultTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  mkdirSync('artifacts/minigames', { recursive: true });
  const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `artifacts/minigames/dice-${name}${vw < 600 ? '' : `-${vw}x${vh}`}.png`, timeout: 90_000 }); };
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Hall', seed: 61833, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    await game.modelsLoaded;
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 5, y: Math.floor(p.y), z: Math.floor(p.z) };
    const s = { id: 99933, type: 'tavern', valid: true, locked: true, tier: 2, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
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
  assert.equal(await page.locator('[data-hand-tavern="dice"]').textContent(), 'Dice');
  assert.deepEqual(await page.locator('[data-hand-tavern]').allTextContents(), ['Darts', 'Skittles', 'Dice'], 'a Great Hall keeps the lower games');
  // Warm-up: one open and Leave, so one-off uploads (shaders, chunk meshes seen from the room) are in the baseline.
  await page.locator('[data-hand-tavern="dice"]').tap();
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
    game.startHandTavern(s, 'dice'); window.frame(); game.endMachine();
    game.camera.position.copy(window.pose.p);
    game.camera.quaternion.copy(window.pose.q);
    const clean = window.frame();
    game.startHandTavern(s, 'dice');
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
  assert.match(m.hint, /Tap the table to roll/);
  const calls = m.during.calls - m.hidden.calls, tris = m.during.triangles - m.hidden.triangles;
  assert.ok(calls <= MAX_CALLS, `${calls} draw calls above the world, budget ${MAX_CALLS}`);
  assert.ok(tris <= MAX_TRIANGLES, `${tris} triangles above the world, budget ${MAX_TRIANGLES}`);
  assert.ok(m.withFx.calls - m.during.calls <= 0, `particles add no draw call (added ${m.withFx.calls - m.during.calls})`);
  const fit = m.fit;
  assert.ok(fit.minX >= MARGIN && fit.maxX <= vw - MARGIN && fit.minY >= MARGIN && fit.maxY <= vh - fit.barPx - MARGIN, `the board fits above the ${fit.barPx} px bar: ${JSON.stringify(fit)}`);
    assert.equal(m.left, true, 'Leave closed the bar');
  assert.ok(m.withDart.calls - m.during.calls <= 3, `a roll adds no more than 3 draw calls (added ${m.withDart.calls - m.during.calls})`);
  // Geometry and texture return to the baseline after Leave: tests/closeup-budget-browser.mjs (skittlesGame) checks it exactly.
  assert.deepEqual(m.paid, [0, 0], 'a roll, then Leave: nothing paid, no rest');
  assert.deepEqual(await page.evaluate(() => [window.gold(), window.__game.duilt.handWork.left(window.t.s)]), [0, 0], 'Leave pays nothing, rests nothing');
  // Round 2: roll, hold the first die by touch, reroll, the barkeep rolls, the card.
  await page.evaluate(() => {
    window.pixelOf = (mesh) => { const g = window.__game; g.camera.updateMatrixWorld(true); const c = mesh.getWorldPosition(mesh.position.clone()).project(g.camera); return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]; };
    window.open();
  });
  await page.locator('[data-hand-tavern="dice"]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  const phase = (p) => page.waitForFunction((p) => window.round().phase === p, p, { timeout: 60_000 });
  // A tap on a die before the first roll does nothing.
  let [dx, dy] = await page.evaluate(() => window.pixelOf(window.round().dice[0]));
  await page.touchscreen.tap(dx, dy);
  assert.equal(await page.evaluate(() => window.round().rolls), 0, 'a tap before the roll rolls nothing');
  await shot('ready');
  // Tap the table (not a die) to roll.
  const [tx, ty] = await page.evaluate(() => { const r = window.round(); const p = r.tray.position.clone(); p.x += 1.35; return window.pixelOf({ getWorldPosition: () => p, position: p }); });
  await page.touchscreen.tap(tx, ty);
  await phase('hold');
  assert.equal(await page.evaluate(() => window.round().rolls), 1);
  assert.match(await page.locator('.game-bar [data-say]').textContent(), /Tap dice to hold them/);
  await shot('hold');
  [dx, dy] = await page.evaluate(() => window.pixelOf(window.round().dice[0]));
  await page.touchscreen.tap(dx, dy);
  assert.deepEqual(await page.evaluate(() => window.round().held), [true, false, false], 'a tap holds the first die');
  const keep = await page.evaluate(() => window.round().mine[0]);
  assert.equal(await page.evaluate(() => window.gold()), 0, 'nothing is paid before the barkeep rolls');
  await page.locator('.game-bar [data-act]').tap();
  await phase('reveal');
  assert.equal(await page.evaluate(() => window.round().mine[0]), keep, 'the held die kept its value');
  await page.waitForFunction(() => window.__game.buildingGame.result?.ok, null, { timeout: 60_000 });
  const res = await page.evaluate(async () => { const { diceGold, total } = await import('/src/games/diceRules.js'); const r = window.round(); return { gold: diceGold(r.mine, r.theirs), mine: total(r.mine), theirs: total(r.theirs) }; });
  assert.equal(await page.evaluate(() => window.gold()), res.gold, `you ${res.mine}, barkeep ${res.theirs}: ${res.gold} gold`);
  assert.equal(await page.locator('.game-bar [data-say]').textContent(), 'You made');
  const rest = res.gold ? res.gold * 100 : 5;
  assert.equal(await page.locator('.game-bar [data-rest]').textContent(), `Rests ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`);
  assert.equal(await page.evaluate(() => window.__game.duilt.handWork.left(window.t.s)), rest);
  await shot('card');
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  await page.evaluate(() => window.open());
  assert.match(await page.locator('[data-hand]').textContent(), /Resting\./);
  assert.equal(await page.locator('[data-hand-tavern]').count(), 0, 'no Start while resting');
  const want = res.gold;
  assert.deepEqual(errors, []);
  console.log(`PASS dice: panel Start, +${calls} calls, +${tris} triangles, bar ${fit.barPx} px, Leave cancels, roll, hold, reroll, ${want} gold, rest ${rest} s`);
} finally { await browser?.close(); await server.close(); }
