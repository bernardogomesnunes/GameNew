// LAUNCH-44 in a real page: a made-up controller starts a world, walks, breaks a block, opens the bag and works a machine.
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
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const pad = { connected: true, id: 'test', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__pad = pad;
    navigator.getGamepads = () => [pad];
  });
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  const shot = async (n) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
  const down = (i, on) => page.evaluate(([n, v]) => { window.__pad.buttons[n] = { pressed: v, value: Number(v) }; }, [i, on]);
  const frames = (n = 3) => page.evaluate((left) => new Promise((done) => { const step = () => (left-- > 0 ? requestAnimationFrame(step) : done()); step(); }), n);
  const press = async (i) => { await down(i, true); await frames(); await down(i, false); await frames(); };
  const lean = (axes) => page.evaluate((a) => { window.__pad.axes = a; }, axes);
  const at = () => page.evaluate(() => document.querySelector('.pad-at')?.textContent.trim().replace(/\s+/g, ' ') ?? null);
  const A = 0, B = 1, X = 2, Y = 3, RT = 7, VIEW = 8, MENU = 9, DOWN = 13;

  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
  await page.waitForFunction(() => window.__game.pad);
  // The title, by the pad alone.
  for (let i = 0; i < 40 && !await page.evaluate(() => window.__game.duilt && !window.__game.duilt.sandbox); i++) {
    await press(A);
    if (i === 1) await shot('pad-title');
    await page.waitForTimeout(300);
  }
  assert.ok(await page.evaluate(() => !!window.__game.duilt), `a world is started (the highlight is on: ${await at()})`);
  for (let i = 0; i < 30 && !await page.evaluate(() => window.__game.isPlaying); i++) { await press(A); await page.waitForTimeout(300); }
  assert.ok(await page.evaluate(() => window.__game.isPlaying), 'the story is read and the world is on');

  // Walk and look.
  await page.waitForFunction(() => window.__game.player.grounded, null, { timeout: 60_000 });
  const spot = () => page.evaluate(() => { const p = window.__game.player; return { x: p.position.x, z: p.position.z, yaw: p.yaw, pitch: p.pitch }; });
  const s0 = await spot();
  await lean([0, 0, 1, 0.6]);
  await page.waitForFunction((from) => window.__game.player.yaw !== from.yaw && window.__game.player.pitch !== from.pitch, s0, { timeout: 30_000 });
  await lean([0, 0, 0, 0]); await frames();
  const s1 = await spot();
  assert.ok(s1.yaw < s0.yaw && s1.pitch < s0.pitch, `right and down turn right and down: ${JSON.stringify([s0, s1])}`);
  // A tree may stand ahead and the machine may be slow: a step that way is enough.
  await lean([0, -1, 0, 0]);
  await page.waitForFunction((from) => {
    const p = window.__game.player;
    return (p.position.x - from.x) * -Math.sin(from.yaw) + (p.position.z - from.z) * -Math.cos(from.yaw) > 0.1;
  }, s1, { timeout: 30_000 });
  await lean([0, 0, 0, 0]); await frames();

  // RT held digs the ground.
  await page.evaluate(() => { const g = window.__game; g.player.pitch = -1.4; g.player.syncCamera(); g.ui.cycleHotbarByKey(9); });
  await frames();
  await down(RT, true);
  await page.waitForFunction(() => !!window.__game.digTarget, null, { timeout: 30_000 }).catch(() => assert.fail('RT digs'));
  await down(RT, false); await frames();

  // The list of screens, and a panel out of it.
  await press(VIEW); await shot('pad-screens');
  assert.ok(await page.evaluate(() => document.querySelectorAll('.pad-screens button').length >= 5));
  assert.ok(await at(), 'something is highlighted');
  await press(B);
  assert.equal(await page.evaluate(() => document.querySelector('.pad-screens')), null);

  // The bag: X lifts the first stack, A puts it in another slot.
  await press(Y);
  await page.waitForFunction(() => window.__game.ui.isPanelOpen('panel-bag'));
  await frames();
  await page.evaluate(() => { const p = window.__game.pad; p.highlight(document.querySelector('#bag-hotbar-grid .bag-slot:not(.empty)')); });
  const slots = () => page.evaluate(() => window.__game.duilt.inventory.slots.slice(0, 9).map((s) => s?.id ?? null));
  const before = await slots();
  await press(X); await shot('pad-bag');
  await page.evaluate(() => { const p = window.__game.pad; p.highlight([...document.querySelectorAll('#bag-hotbar-grid .bag-slot.empty')].at(-1)); });
  await press(A);
  assert.notDeepEqual(await slots(), before, 'the stack moved');
  await press(B);
  assert.equal(await page.evaluate(() => window.__game.ui.isAnyPanelOpen()), false, 'B closes the bag');

  // Settings: down goes to the next card, B comes back out.
  await press(MENU); const one = await at(); await press(DOWN); const two = await at();
  assert.ok(one && two && one !== two, `the highlight moves: ${one} then ${two}`);
  await shot('pad-menu');
  await page.evaluate(() => window.__game.ui.showMenuSection('menu-controls')); await frames();
  assert.ok(await page.evaluate(() => /Break, hit/.test(document.querySelector('#ctl-pad').textContent)));
  await press(B);
  assert.equal(await page.evaluate(() => document.querySelector('#menu-controls').hidden && window.__game.ui.isAnyPanelOpen()), true, 'B goes back one step');
  await press(B);

  // A mini game: the stick moves the pointer, A presses where it is, B leaves.
  const pressed = await page.evaluate(() => {
    const g = window.__game, log = window.__log = [];
    g.openMachine({ start() {}, end() { log.push('end'); }, update() {}, pointerDown: (x, y) => log.push(['down', x, y]), pointerUp: () => log.push('up') }, { x: 0, y: 0, z: 0 });
    return !!g.closeUp.active;
  });
  assert.ok(pressed);
  await frames(); await lean([1, 0, 0, 0]); await page.waitForTimeout(400); await frames(6); await lean([0, 0, 0, 0]); await frames();
  await press(A);
  const log = await page.evaluate(() => window.__log);
  assert.ok(log[0]?.[0] === 'down' && log[0][1] > 0.1 && Math.abs(log[0][2]) < 0.1 && log[1] === 'up', JSON.stringify(log));
  await press(B);
  assert.deepEqual(await page.evaluate(() => [window.__log.at(-1), window.__game.isPlaying, !!document.querySelector('.pad-pointer')]), ['end', true, false]);
  assert.deepEqual(errors, []);
  console.log('PASS a controller starts a world, walks, digs, sorts the bag, reads Settings and works a machine');
} finally { await browser?.close(); await server.close(); }
