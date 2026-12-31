// Takes a picture of every building mini game (MINI-11 to MINI-16) at a few moments of a round,
// for looking at, not for asserting. Usage:
//   PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=... node tools/minigame-shots.mjs <out dir> [game,game] [390x780]
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = process.argv[2] ?? 'artifacts/minigames';
const only = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : null;
const [vw, vh] = (process.argv[4] ?? '390x780').split('x').map(Number);
const scale = Number(process.env.SHOT_SCALE ?? 2);
mkdirSync(out, { recursive: true });

// Each step runs in the page with the open shell `sh` and the round `r`; a picture is taken after it.
const GAMES = {
  quarry: { start: 'startHandQuarry', steps: { start: '', hit: 'tap(); tap(); run(0.05)', split: 'tap(); run(0.12)', late: 'tap(); tap(); tap(); tap(); run(1.2)' } },
  mine: { start: 'startHandMine', steps: { start: '', hit: 'tap(); tap(); run(0.05)', split: 'tap(); tap(); tap(); run(0.12)', late: 'tap(); tap(); run(1.2)' } },
  tree: { start: 'startHandTree', steps: { start: '', hit: 'tap(); run(0.06)', fell: 'for (let i = 0; i < 40 && !r.view.felled[0]; i++) { run(0.35); tap(); } run(0.25)', timber: 'for (let i = 0; i < 40 && !r.view.done; i++) { run(0.35); tap(); } run(0.3)' } },
  farm: { start: 'startHandFarm', steps: { start: '', sown: 'r.view.choose("carrot"); for (let i = 0; i < 5; i++) r.view.sow(i); run(1.4)', water: 'for (let i = 0; i < 3; i++) sh.raised(sh.module.drag(r, r.view.plots[i].block), null); run(0.1)', ripe: 'run(4)', pick: 'tap(); tap(); run(0.15)' } },
  pen: { start: 'startHandPen', steps: { start: 'run(0.5)', hit: 'tap(); run(0.1)', done: 'for (let i = 0; i < 3; i++) { sh.act(); run(0.3); }' } },
  temple: { start: 'startHandTemple', steps: { start: '', show: 'run(0.9)', input: 'run(4); tap(); run(0.05); tap(); run(0.1)', pray: 'for (let i = 0; i < 400 && r.phase !== "pray"; i++) { if (r.phase === "input") tap(); run(0.1); } sh.keyHold(true); run(1.3)' } },
  darts: { start: 'darts', steps: { start: 'run(0.3)', thrown: 'tap(); run(0.8); tap(); run(0.5)' } },
  skittles: { start: 'skittles', steps: { start: '', roll: 'tap(); run(0.75)', down: 'run(0.35)' } },
  hoops: { start: 'hoops', steps: { start: 'run(0.4)', far: 'tap(); run(0.35)', fly: 'tap(); run(0.3)', on: 'run(1); while (Math.abs(sh.module.sideNow(r) + 0.38) > 0.05) run(1 / 60); tap(); while (!sh.module.ringGold(r)) run(1 / 60); tap(); run(1.2)' } },
  ducks: { start: 'ducks', steps: { start: 'run(0.5)', shot: 'tap(); run(0.1)', hit: 'for (let i = 0; i < 3; i++) { sh.act(); run(0.3); } r.aim = { x: 0, y: 2.3, z: -1.6 }; sh.act(); run(0.3)' } },
  bell: { start: 'bell', steps: { start: 'run(0.5)', rise: 'while (r.t < 1.19) run(1 / 60); tap(); run(0.45)', ring: 'run(0.3)', low: 'run(1.6); tap(); run(0.35)' } },
  dice: { start: 'dice', steps: { start: '', tumble: 'tap(); run(0.3)', hold: 'run(1); sh.strike(r.dice[1], r.dice[1].position.clone()); run(0.1)' } },
};

const server = await createServer({ configFile: false, envDir: false, logLevel: 'error',
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false,
    fs: { allow: [process.cwd(), fileURLToPath(new URL('../../../../', import.meta.resolve('vite')))] } } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, isMobile: vw < 600, hasTouch: true, deviceScaleFactor: scale });
  page.setDefaultTimeout(180_000);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__game && !window.__game.booting
    && (!document.querySelector('#loading') || document.querySelector('#loading').classList.contains('ld-gone')), null, { timeout: 180_000 });
  await page.evaluate(async () => {
    const game = window.__game, { duilt } = game;
    game.newWorld({ mode: 'creative', name: 'Shots', seed: 71824, silent: true });
    game.ui.hideBlocker();
    await game.modelsLoaded;
    const d = game.duilt, w = game.world, bag = d.inventory;
    bag.endless = false;
    bag.slots = bag.slots.map(() => null);
    ['axe', 'pickaxe', 'shovel'].forEach((id, i) => { bag.slots[i] = { id, count: 1, wear: 0 }; });
    bag.changed(); game.ui.buildHotbar();
    const p = game.player.position, y = Math.floor(p.y), z = Math.floor(p.z);
    const base = { valid: true, locked: true, tier: 0, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now() };
    const all = window.shots = {};
    const clear = (x, zz, r = 6) => { for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { w.setBlock(x + dx, y - 1, zz + dz, 1); for (let dy = 0; dy <= 12; dy++) w.setBlock(x + dx, y + dy, zz + dz, 0); } };
    const add = (id, type, x, zz, extra = {}) => { const s = { id, type, ...base, region: { minX: x - 3, maxX: x + 3, minY: y, maxY: y + 5, minZ: zz - 5, maxZ: zz + 3 }, ...extra }; d.structures.structures.push(s); return s; };
    const wall = (x, zz) => { const ids = [3, 3, 8, 235, 3, 237, 3, 236, 238];
      for (let dx = -5; dx <= 5; dx++) for (let dy = 0; dy <= 5; dy++) for (let dz = -6; dz <= -3; dz++) w.setBlock(x + dx, y + dy, zz + dz, dz === -3 && Math.abs(dx) <= 1 && dy <= 2 ? ids[dy * 3 + dx + 1] : (dx * 7 + dy * 3) % 5 ? 3 : 8); };
    const x0 = Math.floor(p.x);
    clear(x0 + 4, z); wall(x0 + 4, z); all.quarry = add(9001, 'quarry', x0 + 4, z); all.mine = { ...all.quarry, id: 9002, type: 'mine' }; d.structures.structures.push(all.mine);
    const fz = z + 14; clear(x0 + 4, fz); all.tree = add(9003, 'forest', x0 + 4, fz);
    for (let i = 0; i < 5; i++) w.setBlock(x0 + 4, y + i, fz, 4);
    for (let dy = -2; dy <= 1; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue; if (dy === 1 && (Math.abs(dx) > 1 || Math.abs(dz) > 1)) continue; if (!dx && !dz && dy < 0) continue; w.setBlock(x0 + 4 + dx, y + 5 + dy, fz + dz, 5); }
    const gz = z - 16; clear(x0 + 4, gz); all.farm = add(9004, 'farm', x0 + 4, gz, { seeds: ['carrot', 'potato', 'pepper'], region: { minX: x0 + 1, maxX: x0 + 7, minY: y - 1, maxY: y + 4, minZ: gz - 3, maxZ: gz + 3 } });
    for (let dx = -3; dx <= 3; dx++) for (let dz = -1; dz <= 1; dz++) w.setBlock(x0 + 4 + dx, y - 1, gz + dz, 21);
    const px = x0 + 20; clear(px, z); all.pen = add(9005, 'pen', px, z);
    ['chicken', 'sheep', 'cow', 'pig'].forEach((k, i) => d.herd.push({ type: k, x: px + i * 0.5, y, z, penId: 9005, facing: 0 }));
    clear(px, fz); all.temple = add(9006, 'temple', px, fz); w.setBlock(px, y, fz, 32);
    for (let i = 0; i < 3; i++) all[['darts', 'skittles', 'dice'][i]] = add(9010 + i, 'tavern', px, gz, { tier: i });
    const fx = x0 + 20, fair = { type: 'fairground', region: { minX: fx - 7, maxX: fx + 7, minY: y, maxY: y + 6, minZ: z - 22, maxZ: z - 10 } };
    for (const [i, id] of ['hoops', 'ducks', 'bell'].entries()) all[id] = add(9020 + i, 'fairground', fx, z - 16, fair);
    game.remeshDirty();
  });
  await page.waitForTimeout(3000);
  for (const [name, g] of Object.entries(GAMES)) {
    if (only && !only.includes(name)) continue;
    const at = await page.evaluate(({ name, g }) => {
      const game = window.__game, s = window.shots[name];
      game.endMachine?.();
      game.ui.closePanels?.();
      const rg = s.region;
      game.player.position.set((rg.minX + rg.maxX) / 2 + 0.5, rg.minY + 1, rg.maxZ + 2);
      game.selectHotbarSlot(name === 'tree' ? 0 : 1);
      const rand = Math.random; let n = 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
      const ok = s.type === 'fairground' ? game.startFairGame(s, g.start) : game[g.start] ? game[g.start](s) : game.startHandTavern(s, g.start);
      Math.random = rand;
      const sh = game.buildingGame;
      // The round's clock is ours: the page's own frames only draw.
      window.realUpdate ??= sh.update.bind(sh);
      sh.update = () => { if (sh.stage) sh.holdAir(); };
      return ok;
    }, { name, g });
    if (!at) { console.log(`${name}: refused`); continue; }
    for (const [step, code] of Object.entries(g.steps)) {
      await page.evaluate((code) => {
        const sh = window.__game.buildingGame, r = sh.round;
        const run = (s) => { for (let t = 0; t < s - 1e-6; t += 1 / 60) window.realUpdate(1 / 60); };
        const tap = () => sh.act();
        run(1 / 60);
        new Function('sh', 'r', 'run', 'tap', code)(sh, r, run, tap);
      }, code);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${out}/${name}-${step}.png` });
    }
    console.log(name, 'ok', JSON.stringify(await page.evaluate(() => ({ calls: window.__game.renderer.info.render.calls, tris: window.__game.renderer.info.render.triangles }))));
  }
} finally {
  await browser?.close();
  await server.close();
}
