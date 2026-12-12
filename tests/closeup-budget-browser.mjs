// MINI-11a in a real page: opens the shell's test game over a quarry, then checks
// the spec's budget (at most 40 draw calls, 30,000 triangles, 1 call for particles
// above the world drawn from the same camera), that the subject fits above the bar on 390x780 and
// 1280x720, and that Leave puts geometries and textures back to the baseline and
// pays nothing. Add each new game to GAMES as it lands on the shell.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const MAX_CALLS = 40, MAX_TRIANGLES = 30000, MARGIN = 16;
// Each entry: module path, export name. The block game is the shell's own test module.
// `type` is the building it opens over, `geoms` the stage's own geometries (including the particle cube).
const GAMES = [
  { path: '/src/games/blockGame.js', name: 'blockGame', type: 'quarry', geoms: 2 },
  { path: '/src/games/prayerGame.js', name: 'prayerGame', type: 'temple', geoms: 6 },
];

const server = await createServer({ configFile: false, envDir: false,
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false,
    fs: { allow: [process.cwd(), fileURLToPath(new URL('../../../../', import.meta.resolve('vite')))] } } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  for (const view of [{ width: 390, height: 780, mobile: true }, { width: 1280, height: 720, mobile: false }]) {
    const page = await browser.newPage({ viewport: { width: view.width, height: view.height }, isMobile: view.mobile, hasTouch: view.mobile, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.__game && !window.__game.booting
      && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 120_000 });
    await page.evaluate(async () => {
      const game = window.__game;
      game.newWorld({ mode: 'creative', name: 'Budget', seed: 6101, silent: true });
      game.ui.hideBlocker();
      await game.modelsLoaded;
      const p = game.player.position;
      const at = { x: Math.floor(p.x) + 5, y: Math.floor(p.y), z: Math.floor(p.z) };
      const s = { id: 99911, type: 'quarry', valid: true, locked: true, tier: 0, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now(),
        region: { minX: at.x - 3, maxX: at.x + 3, minY: at.y, maxY: at.y + 3, minZ: at.z - 3, maxZ: at.z + 3 } };
      game.duilt.structures.structures.push(s);
      const t = { ...s, id: 99912, type: 'temple' };
      game.duilt.structures.structures.push(t);
      window.budget = { s, t, at };
    });
    for (const g of GAMES) {
      const r = await page.evaluate(async ({ g }) => {
        const game = window.__game, { at } = window.budget, s = window.budget[g.type === 'temple' ? 't' : 's'];
        const { BuildingGame } = await import('/src/render/BuildingGame.js');
        const { projectBox } = await import('/src/render/gameStage.js');
        const mod = (await import(/* @vite-ignore */ g.path))[g.name];
        const frame = () => { game.renderer.info.reset(); game.renderer.render(game.scene, game.camera); const i = game.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures }; };
        const settle = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const open = () => {
          const sh = new BuildingGame({ scene: game.scene, camera: game.camera, uiRoot: game.uiRoot, game: game.duilt, world: game.world,
            remesh: () => game.remeshDirty(), held: () => game.selectedItemId, slots: () => game.duilt.inventory.slots.slice(0, 9),
            selected: () => game.hotbarSelected(), select: (i) => game.selectHotbarSlot(i), onLeave: () => game.endMachine(), sound: game.sound });
          return sh;
        };
        // Let the game loop finish its chunk streaming, then warm up in the same task as the baseline: one full open,
        // frame and Leave, so one-off uploads (shaders, textures and chunk meshes seen from either camera) are in the baseline.
        for (let i = 0; i < 30; i++) await settle();
        const warm = open();
        warm.open(mod, s);
        game.openMachine(warm, at);
        frame();
        warm.fx.play({ fx: 'glow', at: warm.stage.center });
        frame();
        game.endMachine();
        frame();
        // Everything from here to the last frame runs in one task, so the game loop's
        // chunk streaming cannot change the counts between baseline and after.
        const baseline = frame();
        const pose = { p: game.camera.position.clone(), q: game.camera.quaternion.clone() };
        const shell = open();
        const opened = shell.open(mod, s);
        game.openMachine(shell, at);
        // The close-up camera sees other parts of the world than the player's did, so the shell's own
        // cost is the same frame with the stage hidden and shown.
        shell.stage.group.visible = false;
        const hidden = frame();
        shell.stage.group.visible = true;
        const during = frame();
        shell.fx.play({ fx: 'glow', at: shell.stage.center });
        const withFx = frame();
        const vp = { w: innerWidth, h: innerHeight };
        const barPx = shell.bar.height;
        const pts = projectBox(game.camera, shell.subject, vp);
        const fit = { minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minY: Math.min(...pts.map((p) => p.y)), maxY: Math.max(...pts.map((p) => p.y)) };
        const bag = game.duilt.inventory.slots.reduce((n, x) => n + (x?.count ?? 0), 0);
        game.endMachine();
        game.camera.position.copy(pose.p);
        game.camera.quaternion.copy(pose.q);
        const after = frame();
        return { opened, hidden, baseline, during, withFx, after, vp, barPx, fit,
          bagBefore: bag, bagAfter: game.duilt.inventory.slots.reduce((n, x) => n + (x?.count ?? 0), 0), rest: game.duilt.handWork.left(s),
          fog: game.scene.fog?.constructor?.name ?? null, view: game.camera.view?.enabled ?? false };
      }, { g });
      const tag = `${g.name} ${view.width}x${view.height}`;
      assert.equal(r.opened.ok, true, `${tag}: opens`);
      const calls = r.during.calls - r.hidden.calls, tris = r.during.triangles - r.hidden.triangles;
      assert.ok(calls <= MAX_CALLS, `${tag}: ${calls} draw calls above the world, budget ${MAX_CALLS}`);
      assert.ok(tris <= MAX_TRIANGLES, `${tag}: ${tris} triangles above the world, budget ${MAX_TRIANGLES}`);
      assert.ok(r.withFx.calls - r.during.calls <= 0, `${tag}: particles are already 1 draw call in the stage, glow adds none (added ${r.withFx.calls - r.during.calls})`);
      assert.ok(r.barPx > 60 && r.barPx < r.vp.h / 2, `${tag}: bar measured ${r.barPx} px`);
      assert.ok(r.fit.minX >= MARGIN && r.fit.maxX <= r.vp.w - MARGIN && r.fit.minY >= MARGIN && r.fit.maxY <= r.vp.h - r.barPx - MARGIN, `${tag}: subject fits ${JSON.stringify(r.fit)} in ${r.vp.w}x${r.vp.h} with a ${r.barPx} px bar`);
      assert.equal(r.during.geometries - r.hidden.geometries, g.geoms, `${tag}: the stage adds ${g.geoms} geometries`);
      assert.equal(r.after.geometries, r.baseline.geometries, `${tag}: geometries back to ${r.baseline.geometries} after Leave (${r.after.geometries})`);
      assert.equal(r.after.textures, r.baseline.textures, `${tag}: textures back to ${r.baseline.textures} after Leave (${r.after.textures})`);
      assert.equal(r.bagAfter, r.bagBefore, `${tag}: Leave gives nothing`);
      assert.equal(r.rest, 0, `${tag}: Leave starts no rest`);
      assert.equal(r.view, false, `${tag}: view offset cleared`);
      console.log(`  ${tag}: +${calls} calls, +${tris} triangles, bar ${r.barPx} px, geometries ${r.baseline.geometries} -> ${r.during.geometries} -> ${r.after.geometries}`);
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS close-up budget: draw calls, triangles, framing on 2 viewports, no leftover geometry or texture, Leave pays nothing');
} finally { await browser?.close(); await server.close(); }
