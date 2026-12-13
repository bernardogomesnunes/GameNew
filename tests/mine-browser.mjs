// MINI-13 in a real page: a mine with a real rock wall in its region, Start in its panel.
// No pickaxe: refused. A region with no wall: refused. With the wall: its 9 world blocks are air
// while the round is open and back after Leave (also mid-round). A non-pickaxe in hand does nothing.
// Stone Pickaxe: 3 ore blocks, each 3 taps at tier 0 (real touch taps on the block and on Pick), 1 item
// a block in the bag (3 in all), wear 3, rest 5:00. The 'deep' fog and a lantern point light are on. Budget:
// at most 40 draw calls and 30,000 triangles above the world, stage geometries all disposed after Leave.
// A block is at least 90 px wide on 390x780. MINE_VIEWPORT=1280x720 runs the same round on a desktop screen.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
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
  const [vw, vh] = (process.env.MINE_VIEWPORT || '390x780').split('x').map(Number);
  const phone = vw < 600;
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, isMobile: phone, hasTouch: true, deviceScaleFactor: 1 });
  page.setDefaultTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
  mkdirSync('artifacts/minigames', { recursive: true });
  const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `artifacts/minigames/mine-${name}${phone ? '' : `-${vw}x${vh}`}.png`, timeout: 90_000 }); };
  await page.evaluate(async () => {
    const game = window.__game;
    game.newWorld({ mode: 'creative', name: 'Mine', seed: 71825, silent: true });
    game.ui.hideBlocker();
    const bag = game.duilt.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    const p = game.player.position;
    const at = { x: Math.floor(p.x) + 3, y: Math.floor(p.y), z: Math.floor(p.z) };
    // A clearing with a rock wall at its far side: stone 9 wide, 4 tall, 3 deep, open to +z (the region takes its middle 7). The first Start finds no wall.
    for (let dx = -5; dx <= 5; dx++) for (let dz = -6; dz <= 4; dz++) {
      game.world.setBlock(at.x + dx, at.y - 1, at.z + dz, 2);
      for (let dy = 0; dy <= 12; dy++) game.world.setBlock(at.x + dx, at.y + dy, at.z + dz, 0);
    }
    await game.modelsLoaded;
    const s = { id: 99905, type: 'mine', valid: true, locked: true, tier: 0, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
      region: { minX: at.x - 3, maxX: at.x + 3, minY: at.y, maxY: at.y + 3, minZ: at.z - 5, maxZ: at.z + 1 } };
    game.duilt.structures.structures.push(s);
    window.mc = { bag, s, at };
    window.cutWall = () => {
      const cells = [];
      const ids = [3, 3, 8, 235, 3, 237, 3, 236, 238];
      for (let dx = -4; dx <= 4; dx++) for (let dy = 0; dy <= 3; dy++) for (let dz = -5; dz <= -3; dz++) {
        const id = dz === -3 && Math.abs(dx) <= 1 && dy <= 2 ? ids[dy * 3 + dx + 1] : 3;
        game.world.setBlock(at.x + dx, at.y + dy, at.z + dz, id);
        cells.push({ x: at.x + dx, y: at.y + dy, z: at.z + dz });
      }
      game.remeshDirty();
      window.wallCells = cells;
    };
    window.wallBlocks = () => window.wallCells.map((c) => game.world.getBlock(c.x, c.y, c.z));
    game.ui.openBuilding(s, game.buildingActions(s));
  });
  // No pickaxe: the panel says so, has no Start, and the game refuses.
  assert.match(await page.locator('[data-hand]').textContent(), /You need a pickaxe/);
  assert.equal(await page.locator('[data-hand-mine]').count(), 0, 'no Start without a pickaxe');
  assert.equal(await page.evaluate(() => window.__game.startHandMine(mc.s)), false);
  assert.equal(await page.evaluate(() => !!window.__game.closeUp?.active), false, 'no close-up opened');
  // An axe in slot 0 (selected), the pickaxe in slot 3, an apple in slot 5.
  await page.evaluate(() => {
    const { bag } = mc;
    bag.slots[0] = { id: 'axe', count: 1, wear: 0 };
    bag.slots[3] = { id: 'pickaxe', count: 1, wear: 0 };
    bag.slots[5] = { id: 'apple', count: 2 };
    bag.changed();
    window.__game.ui.buildHotbar();
    window.__game.selectHotbarSlot(0);
    window.__game.ui.openBuilding(mc.s, window.__game.buildingActions(mc.s));
  });
  // No rock wall yet: Start is refused with the toast.
  assert.match(await page.locator('[data-hand]').textContent(), /Select your pickaxe/);
  assert.equal(await page.locator('[data-hand-bar]').count(), 0, 'the 2D marker bar is gone from the mine');
  await page.locator('[data-hand-mine]').tap();
  await page.waitForFunction(() => /No rock wall here to work\./.test(document.querySelector('#toast-stack')?.textContent ?? ''));
  assert.equal(await page.evaluate(() => !!window.__game.closeUp?.active), false, 'no close-up without a wall');
  await page.evaluate(() => window.cutWall());
  const wall = await page.evaluate(() => window.wallBlocks());
  await page.evaluate(() => window.__game.ui.openBuilding(mc.s, window.__game.buildingActions(mc.s)));
  assert.match(await page.locator('[data-hand]').textContent(), /pick the 3 ore blocks/);
  const bagCount = () => page.evaluate(() => mc.bag.slots.reduce((n, x) => n + (x?.count ?? 0), 0));
  const bag0 = await bagCount();

  // Leak check, in one task so chunk streaming cannot change the counts: open and Leave once to warm up, then compare.
  const leak = await page.evaluate(async () => {
    const g = window.__game;
    g.selectHotbarSlot(3);
    const frame = () => { g.renderer.info.reset(); g.renderer.render(g.scene, g.camera); const i = g.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures }; };
    const settle = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    // Geometries of everything but the world's chunk meshes, which a restored wall rebuilds (the rebuild frees the old mesh a frame late).
    const own = () => {
      const skip = new Set();
      for (const c of g.world.allChunks()) for (const m of [c.mesh ?? []].flat()) m.traverse?.((o) => skip.add(o));
      const geos = new Set();
      g.scene.traverse((o) => { if (o.geometry && !skip.has(o)) geos.add(o.geometry); });
      return geos.size;
    };
    g.startHandMine(mc.s); frame(); g.endMachine(); frame();
    for (let i = 0; i < 30; i++) await settle();
    const pose = { p: g.camera.position.clone(), q: g.camera.quaternion.clone() };
    const baseline = frame();
    baseline.own = own();
    g.startHandMine(mc.s);
    const during = frame();
    const sh = g.buildingGame, hits = new Set();
    sh.act(); sh.act(); sh.act(); sh.act(); // a crack and a chip, so a split block's old material is part of the round
    const stageGeos = new Set(), stageMats = new Set();
    sh.stage.group.traverse((o) => { if (o.geometry) stageGeos.add(o.geometry); for (const m of [o.material].flat()) if (m) stageMats.add(m); });
    for (const o of [...stageGeos, ...stageMats]) o.addEventListener('dispose', () => hits.add(o));
    g.endMachine();
    g.camera.position.copy(pose.p); g.camera.quaternion.copy(pose.q);
    const after = frame();
    after.own = own();
    return { baseline, during, after, stage: stageGeos.size + stageMats.size, disposed: hits.size, fog: g.scene.fog?.constructor?.name ?? null };
  });
  assert.equal(leak.after.own, leak.baseline.own, `scene geometries outside the chunk meshes back to ${leak.baseline.own} after Leave (${leak.after.own})`);
  assert.ok(leak.after.geometries - leak.baseline.geometries <= 2 * 4, `chunk rebuild noise only: ${leak.baseline.geometries} to ${leak.after.geometries}`);
  assert.equal(leak.after.textures, leak.baseline.textures, 'textures back to the baseline after Leave');
  assert.equal(leak.disposed, leak.stage, `every stage geometry and material was disposed (${leak.disposed} of ${leak.stage})`);
  assert.ok(leak.stage > 10, 'the stage had geometries to dispose');
  await page.evaluate(() => { window.__game.selectHotbarSlot(0); window.__game.ui.openBuilding(mc.s, window.__game.buildingActions(mc.s)); });
  await page.waitForTimeout(500);
  await page.locator('[data-hand-mine]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  assert.equal(await page.evaluate(() => window.wallBlocks().filter((b, i) => b === 0).length), 9, 'the 9 wall cells are air in the world while open');
  assert.equal(await page.evaluate(() => window.__game.scene.fog?.color.getHex()), 0x231a14, 'the deep fog is on');
  assert.equal(await page.evaluate(() => { let n = 0; window.__game.buildingGame.stage.group.traverse((o) => { if (o.isPointLight) n++; }); return n; }), 1, 'one lantern point light');
  assert.deepEqual(await page.evaluate(() => window.wallCells.map((c) => { const w = window.__game.world, k = w.getChunk(c.x >> 4, c.z >> 4, false);
    return w.savedData(k)[k.index(c.x - k.cx * 16, c.y, c.z - k.cz * 16)]; })), wall, 'saves store the wall intact while it is hidden');
  // Budget above the world: the stage hidden and shown from the same camera.
  const cost = await page.evaluate(() => { const g = window.__game, st = g.buildingGame.stage.group;
    const m = () => { g.renderer.info.reset(); g.renderer.render(g.scene, g.camera); return { calls: g.renderer.info.render.calls, triangles: g.renderer.info.render.triangles, geometries: g.renderer.info.memory.geometries }; };
    st.visible = false; const a = m(); st.visible = true; const b = m();
    return { calls: b.calls - a.calls, triangles: b.triangles - a.triangles, geometries: b.geometries }; });
  assert.ok(cost.calls <= 40, `${cost.calls} draw calls above the world, budget 40`);
  assert.ok(cost.triangles <= 30000, `${cost.triangles} triangles above the world, budget 30000`);
  // Framing: the 3 by 3 wall fits above the bar, and a block is at least 90 px wide on a phone.
  const fit = await page.evaluate(async () => {
    const { projectBox } = await import('/src/render/gameStage.js');
    const sh = window.__game.buildingGame, vp = { w: innerWidth, h: innerHeight }, barPx = sh.bar.height;
    const pts = projectBox(window.__game.camera, sh.subject, vp);
    const lit = sh.module.targets(sh.round)[0];
    const half = new window.__game.camera.position.constructor().copy(lit.position);
    window.__game.camera.updateMatrixWorld(true);
    const px = (v) => { const p = v.clone().project(window.__game.camera); return [(p.x + 1) / 2 * vp.w, (1 - p.y) / 2 * vp.h]; };
    const n = sh.round.face.normal, right = n.z ? [1, 0, 0] : [0, 0, 1];
    const a = px(half.clone().add({ x: -right[0] / 2, y: 0, z: -right[2] / 2 })), b = px(half.clone().add({ x: right[0] / 2, y: 0, z: right[2] / 2 }));
    return { vp, barPx, minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minY: Math.min(...pts.map((p) => p.y)), maxY: Math.max(...pts.map((p) => p.y)), blockPx: Math.abs(b[0] - a[0]) };
  });
  assert.ok(fit.minX >= 16 && fit.maxX <= fit.vp.w - 16 && fit.minY >= 16 && fit.maxY <= fit.vp.h - fit.barPx - 16, `the wall fits ${JSON.stringify(fit)}`);
  if (phone) assert.ok(fit.blockPx >= 90, `a block is ${Math.round(fit.blockPx)} px wide, at least 90`);
  await shot('open');
  // A pickaxe is not selected (the axe is): taps and Pick do nothing, the hint says so.
  assert.equal(await page.evaluate(() => document.querySelector('.game-bar [data-say]').textContent), 'Select your pickaxe.');
  const state = () => page.evaluate(() => { const r = window.__game.buildingGame.round; return { picked: r.picked, hits: r.picks.reduce((n, p) => n + (p.done ? 0 : p.hits), 0) }; });
  const firstItem = () => page.evaluate(() => { const r = window.__game.buildingGame.round; return r.picks.find((p) => !p.done).item; });
  const litAt = () => page.evaluate(() => { const sh = window.__game.buildingGame, m = sh.module.targets(sh.round)[0];
    const c = m.getWorldPosition(m.position.clone()).project(window.__game.camera); return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]; });
  // One bottom row: Leave left, Pick right, same height, 56 px tall, 44 px wide at least.
  const row = await page.evaluate(() => {
    const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, h: b.height, w: b.width }; };
    return { bar: r('.game-bar'), act: r('.game-bar [data-act]'), leave: r('.game-bar [data-leave]'), tray: r('.game-bar [data-tray]'), say: r('.game-bar [data-say]'), sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  assert.ok(row.leave.r <= row.act.l, 'Leave is left of Pick');
  assert.ok(Math.abs(row.act.t - row.leave.t) < 1 && Math.abs(row.act.h - row.leave.h) < 1 && row.act.h >= 44 && row.act.w >= 44 && row.leave.w >= 44, 'same row, same height, targets at least 44 px');
  assert.ok(row.tray.b <= row.act.t && row.say.b <= row.tray.t, 'text and tray above the row');
  assert.ok(row.act.l >= row.bar.l && row.leave.r <= row.bar.r && row.sw <= row.iw, 'buttons inside the bar, no overflow');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.tree-slot').length), 9, 'a 9 slot tray');
  const [lx, ly] = await litAt();
  await page.touchscreen.tap(lx, ly);
  await page.locator('.game-bar [data-act]').tap();
  await page.waitForTimeout(300);
  assert.deepEqual(await state(), { picked: 0, hits: 0 }, 'no hit with the axe in hand');
  // Select the pickaxe in the tray.
  await page.locator('.tree-slot[data-slot="3"]').tap();
  await page.waitForFunction(() => /Tap an ore block/.test(document.querySelector('.game-bar [data-say]').textContent));
  assert.equal(await page.evaluate(() => window.__game.selectedItemId), 'pickaxe');
  // 2 taps on the first ore block: chips only (a Stone Pickaxe takes 3 on coal, stone and copper at tier 0). The 3rd pulls it out.
  const item = await firstItem();
  assert.ok(['coal', 'stone', 'copper_ore'].includes(item), `tier 0 ore is ${item}`);
  await page.touchscreen.tap(lx, ly);
  await page.touchscreen.tap(lx, ly);
  await page.waitForFunction(() => window.__game.buildingGame.round.picks.some((p) => p.hits === 2));
  assert.deepEqual(await state(), { picked: 0, hits: 2 }, '2 taps chip');
  await shot('chip');
  await page.touchscreen.tap(lx, ly);
  await page.waitForFunction(() => window.__game.buildingGame.round.picked === 1);
  assert.match(await page.locator('.game-bar [data-chips]').textContent(), /^1 \w/);
  // The sky is not a target.
  await page.touchscreen.tap(vw / 2, 30);
  await page.waitForTimeout(200);
  assert.deepEqual(await state(), { picked: 1, hits: 0 });
  await shot('crack');
  // Leave now: nothing given, no wear, no rest, the rock is back.
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  assert.deepEqual(await page.evaluate(() => window.wallBlocks()), wall, 'Leave mid-round restores every block exactly');
  assert.equal(await bagCount(), bag0, 'Leave gave nothing');
  assert.equal(await page.evaluate(() => mc.bag.slots[3].wear), 0, 'Leave wore nothing');
  assert.equal(await page.evaluate(() => window.__game.duilt.handWork.state.has(mc.s.id)), false, 'Leave saved no credit');
  assert.equal(await page.evaluate(() => window.__game.duilt.handWork.left(mc.s)), 0, 'Leave started no rest');
  assert.equal(await page.evaluate(() => window.__game.scene.fog?.constructor?.name ?? null), leak.fog, 'the earlier fog is back');
  assert.equal(await page.evaluate(() => window.__game.camera.view?.enabled ?? false), false, 'view offset cleared');

  // Round 2: start again at once and play it through, on the ore blocks and on Pick.
  await page.evaluate(() => window.__game.ui.openBuilding(mc.s, window.__game.buildingActions(mc.s)));
  await page.locator('[data-hand-mine]').tap();
  await page.waitForSelector('.game-bar:not([hidden])');
  let taps = 0;
  for (let n = 0; taps < 9 && n < 12; n++) {
    if (n % 2 === 0) { const [x, y] = await litAt(); await page.touchscreen.tap(x, y); } else await page.locator('.game-bar [data-act]').tap();
    taps++;
    await page.waitForFunction((k) => { const r = window.__game.buildingGame.round; return r.picks.reduce((c, p) => c + p.hits, 0) >= k || !!window.__game.buildingGame.result; }, taps);
  }
  await page.waitForFunction(() => /Rests/.test(document.querySelector('.game-bar [data-rest]')?.textContent ?? ''), null, { timeout: 30_000 });
  await shot('result');
  const done = await page.evaluate(() => ({ items: ['coal', 'stone', 'copper_ore'].reduce((n, id) => n + mc.bag.countOf(id), 0),
    wear: mc.bag.slots[3].wear, rest: document.querySelector('.game-bar [data-rest]').textContent, tool: document.querySelector('.game-bar [data-tool]')?.textContent, left: window.__game.duilt.handWork.left(mc.s),
    chips: [...document.querySelectorAll('.game-bar [data-chips] .game-chip')].reduce((n, c) => n + Number(c.textContent.split(' ')[0]), 0) }));
  assert.equal(taps, 9, '3 blocks at 3 taps each');
  assert.equal(done.items, 3, '3 items in the bag, 1 a block');
  assert.equal(done.chips, 3, 'the card lists 3 items');
  assert.equal(done.wear, 3, 'wear 3');
  assert.equal(done.rest, 'Rests 5:00');
  assert.equal(done.left, 300);
  assert.match(done.tool, /Stone Pickaxe: 117 wear left/);
  assert.equal(await page.locator('.game-bar button[data-leave]').count(), 1, 'the end card has one Leave');
  assert.equal(await page.locator('.game-bar [data-act]').count(), 0, 'and no Pick');
  assert.equal(await page.evaluate(() => window.wallBlocks().filter((b) => b === 0).length), 9, 'hidden until Leave');
  await page.locator('.game-bar [data-leave]').tap();
  await page.waitForFunction(() => document.querySelector('.game-bar').hidden);
  assert.deepEqual(await page.evaluate(() => window.wallBlocks()), wall, 'after the round every block of the wall is back');
  assert.equal(await page.evaluate(() => window.__game.buildingGame.stage), null, 'the stage is gone after a paid round');
  await page.evaluate(() => window.__game.ui.openBuilding(mc.s, window.__game.buildingActions(mc.s)));
  await page.waitForSelector('[data-hand-wait]');
  assert.match(await page.locator('[data-hand-wait]').textContent(), /^Start \d+:\d\d$/);
  assert.equal(await page.locator('[data-hand-wait]').isDisabled(), true);
  assert.deepEqual(errors, []);
  console.log(`PASS mine game ${vw}x${vh}: no pickaxe and no wall refused, real wall hidden and restored, +${cost.calls} calls +${cost.triangles} triangles, block ${Math.round(fit.blockPx)} px, Leave pays nothing, 9 taps for 3 ore blocks, 3 items, wear 3, rest 5:00`);
} finally { await browser?.close(); await server.close(); }
