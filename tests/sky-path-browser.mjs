// LAUNCH-29, 30, 31 on a phone, start to end: a fort on the map, its captives
// freed with the button above Jump, peace bought from the Stone King, and the
// Sky King coming down to ask for you back. SHOTS=dir keeps pictures.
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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
  const until = (fn, arg = null, timeout = 30_000) => page.waitForFunction(fn, arg, { timeout });
  const act = () => page.evaluate(() => { const a = window.__game.actHere(); a?.run(); return a?.label ?? null; });
  await page.goto(server.resolvedUrls.local[0]);
  await until(() => window.__game && !window.__game.booting, null, 120_000);
  await page.evaluate(async () => {
    const g = window.__game;
    g.newWorld({ mode: 'duilt', name: 'Sky path', seed: 4242, silent: true }); g.ui.hideBlocker(); await g.modelsLoaded;
    window.said = [];
    const toast = g.ui.toast.bind(g.ui);
    g.ui.toast = (t) => { window.said.push(`${t.title} | ${t.body ?? ''}`); return toast(t); };
    const d = g.duilt;
    d.territory.setAge(10); d.ring = 'white';
    d.hurt = () => 0; d.fallOut = () => {};
    g.dayCycle.time = 0.5;
    d.war.stage = 'waiting'; d.war.round = 3; d.war.due = d.days + 9;
    /** Stand `far` south of someone and look at them. */
    window.face = (p, far = 2.2, dx = 0, dz = 1) => {
      g.player.teleport(p.x + dx * far, p.y + 0.05, p.z + dz * far);
      const eye = g.player.eyePosition(), tx = p.x - eye.x, ty = p.y + 1.2 - eye.y, tz = p.z - eye.z;
      g.player.yaw = Math.atan2(-tx, -tz); g.player.pitch = Math.atan2(ty, Math.hypot(tx, tz));
    };
  });

  // The fort goes on the map.
  await until(() => window.__game.duilt.pins.some((p) => p.name === 'Stone fort: captives'));
  assert.ok(await page.evaluate(() => window.said.some((s) => /^Captives in a Stone fort \| Three people.*on your map.*peace/.test(s))), 'told of the fort');

  // Its captives, one at a time.
  await page.evaluate(() => { const g = window.__game, f = g.wanderers.landmarks.find((l) => l.kind === 'outpost'); window.fort = f; g.player.teleport(f.x - 2, f.y + 0.1, f.z + 5.5); });
  await until(() => window.__game.wanderers.list.filter((p) => p.kind === 'captive').length === 3 && window.__game.world.hasChunk(window.fort.x >> 4, window.fort.z >> 4));
  await page.evaluate(() => { const g = window.__game; for (const p of g.wanderers.list) if (p.kind === 'guard') p.dead = true; });
  await until(() => window.__game.world.getBlock(window.fort.x - 5, window.fort.y, window.fort.z) !== 0);
  await page.evaluate(() => { const g = window.__game, c = g.wanderers.list.find((p) => p.captive === 1); window.face(c, 4.2, 0.94, 0.34); });
  await page.waitForTimeout(3500);
  await shot('1-stockade');
  for (let i = 0; i < 3; i++) {
    // From the gap in the fence, whoever is still held.
    await page.evaluate(() => {
      const g = window.__game, c = g.wanderers.list.find((p) => p.captive != null && !p.freed), at = { x: window.fort.x - 4.4, z: window.fort.z + 2.5 };
      window.face(c, 1, at.x - c.x, at.z - c.z);
    });
    await until(() => window.__game.actHere()?.label === 'Free');
    assert.equal(await act(), 'Free');
    assert.equal(await page.evaluate(() => window.__game.duilt.skyPath.freed.size), i + 1);
    if (i === 1) { await page.waitForTimeout(700); await shot('2-freed'); }
  }
  const after = await page.evaluate(() => ({ n: window.__game.duilt.skyPath.freed.size, said: window.said.slice(-3), pins: window.__game.duilt.pins.map((p) => p.name) }));
  assert.equal(after.n, 3);
  assert.ok(after.said.some((s) => /All three captives are free \|.*silver cup.*on your map/.test(s)) && after.said.some((s) => /^The Stone King will talk about peace/.test(s)), after.said.join('\n'));
  assert.ok(after.pins.some((n) => n.startsWith('Heirloom: ')) && after.pins.includes('The Stone King: peace'), after.pins.join());
  await page.waitForTimeout(600);
  await shot('3-all-free');

  // The Stone King, his guards standing aside.
  await page.evaluate(() => { const g = window.__game, k = g.wanderers.landmarks.find((l) => l.kind === 'kingdom'); window.k = k; g.player.teleport(k.king.x, k.y + (k.king.dy ?? 0) + 0.1, k.king.z + 3); });
  await until(() => window.__game.wanderers.list.some((p) => p.kind === 'king'));
  assert.ok(await page.evaluate(() => { const w = window.__game.wanderers; const g = w.list.filter((p) => p.kind === 'guard' && p.landmark?.kind === 'kingdom'); return g.length > 0 && g.every((p) => !w.hostileOf(p)); }), 'the King\'s guards let you through');
  const lookAtKing = () => page.evaluate(() => { const g = window.__game, p = g.wanderers.list.find((q) => q.kind === 'king'); window.face(p, 2.6, Math.sin(p.facing ?? 0), Math.cos(p.facing ?? 0)); });
  await page.waitForTimeout(2500);
  await lookAtKing();
  await until(() => window.__game.actHere()?.label === 'Talk');
  await act();
  assert.ok(await page.evaluate(() => window.said.at(-1).includes('Bring me 52 gold ingots')), 'he names his price');
  await page.evaluate(() => window.__game.duilt.collect({ gold: 60 }));
  await act();
  await page.waitForSelector('.confirm-card [data-yes]');
  await page.waitForTimeout(400);
  await shot('4-peace');
  assert.equal(await page.textContent('.confirm-card [data-yes]'), 'Pay 52 gold');
  await page.click('.confirm-card [data-yes]');
  await until(() => window.__game.duilt.war.settled);
  await until(() => window.__game.ui.isPanelOpen('story'));
  await page.waitForTimeout(500);
  await shot('5-ending');
  await page.click('.story-next'); await page.waitForTimeout(400); await shot('6-ending-hall');
  await page.click('.story-skip');
  await until(() => window.__game.ui.isPanelOpen('panel-finish'));
  assert.match(await page.textContent('#finish-body'), /paid its King for peace/);
  await page.evaluate(() => window.__game.ui.closePanel?.('panel-finish') ?? window.__game.ui.panels.close('panel-finish'));

  // Home, and the Sky King.
  await page.evaluate(() => {
    const g = window.__game, d = g.duilt, c = g.settlementCentre();
    d.skyPath.due = d.days; g.dayCycle.time = 0.5;
    g.player.teleport(c.x + 0.5, g.world.surfaceHeight(Math.floor(c.x), Math.floor(c.z)) + 2, c.z + 0.5);
  });
  await until(() => window.__game.skyVisit?.king.y < window.__game.skyVisit?.king.landsAt + 7);
  await page.evaluate(() => { const g = window.__game, k = g.skyVisit.king, p = g.player.position; g.player.yaw = Math.atan2(p.x - k.x, p.z - k.z); g.player.pitch = 0.35; });
  await page.waitForTimeout(150);
  await shot('7-coming-down');
  await until(() => window.__game.skyVisit?.stage === 'here');
  await page.evaluate(() => { const g = window.__game, k = g.skyVisit.king, p = g.player.position, s = Math.hypot(p.x - k.x, p.z - k.z) || 1; window.face(k, 3, (p.x - k.x) / s, (p.z - k.z) / s); });
  await until(() => window.__game.actHere()?.label === 'Talk');
  await page.waitForTimeout(500);
  await shot('8-sky-king');
  await act();
  await page.waitForSelector('.confirm-card [data-alt]');
  await page.waitForTimeout(400);
  await shot('9-offer');
  await page.click('.confirm-card [data-yes]');
  await until(() => window.__game.ui.isPanelOpen('story'));
  await page.waitForTimeout(500);
  await shot('10-answer');
  await page.click('.story-skip');
  await until(() => window.said.some((s) => s.startsWith('The Sky Kingdom is your home again')));
  assert.ok(await page.evaluate(() => window.__game.duilt.territory.held.length === 1 && window.__game.kingdomSites().some((s) => s.kind === 'sky')));
  await until(() => !window.__game.skyVisit);

  // Age 11 on the Goals card.
  await page.evaluate(() => { const g = window.__game; g.duilt.territory.setAge(11); g.ui.openPanel('panel-stats'); });
  await until(() => /Age 11 · Rescue/.test(document.querySelector('#ach-grid')?.textContent ?? ''));
  assert.match(await page.textContent('#ach-grid'), /Free three captives from a Stone Kingdom fort/);
  await page.evaluate(() => { [...document.querySelectorAll('.goal-band')].at(-1)?.scrollIntoView(); });
  await page.waitForTimeout(300);
  await shot('11-goals');
  assert.deepEqual(errors, []);
  console.log('PASS a fort found, three captives freed, peace bought, and the Sky King answered');
} finally {
  await browser?.close();
  await server.close();
}
