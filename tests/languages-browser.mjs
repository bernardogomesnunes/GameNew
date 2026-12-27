// LAUNCH-45 in a real page, on a phone: the language is picked on the main
// menu, the page comes back in it, and the game's screens have no English
// left. Served through vite.config.js, whose plugin swaps the texts.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { readWords } from '../scripts/lang/words.mjs';

// Words only the English column uses. One of them on a screen is a text the list misses.
const tokens = (s) => s.toLowerCase().match(/[\p{L}']+/gu) ?? [];
const english = new Set(), other = new Set(['oak', 'birch', 'duilt']);
for (const r of readWords()) { tokens(r.english).forEach((w) => english.add(w)); tokens(`${r.pt} ${r.es}`).forEach((w) => other.add(w)); }
const only = [...english].filter((w) => w.length > 1 && !other.has(w));
assert.ok(only.length > 2000);

const server = await createServer({ envDir: false, logLevel: 'error',
  define: { 'import.meta.env.VITE_NEON_URL': JSON.stringify('') },
  server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser;
const pass = (s) => console.log(`PASS ${s}`);
try {
  await server.listen();
  mkdirSync('artifacts/languages', { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'en-GB' });
  await context.route('**/*', (r) => (['127.0.0.1', ''].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort()));
  await context.addInitScript(() => { try { localStorage.getItem('voxelgame:graphics') ?? localStorage.setItem('voxelgame:graphics', JSON.stringify({ resolution: 1, antialias: false, distance: 'near', shadows: false, atmosphere: false })); } catch { /* the blank page */ } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const ready = () => page.waitForFunction(() => window.__game && !window.__game.booting
    && (document.querySelector('#loading')?.classList.contains('ld-gone') ?? true), null, { timeout: 120_000 });
  const others = () => page.locator('.lang-list button').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  await page.goto(server.resolvedUrls.local[0]);
  await ready();
  assert.equal((await page.locator('[data-lang-open]').textContent()).trim(), 'English');
  assert.equal(await page.locator('.lang-list').count(), 0, 'shut, it shows the chosen one alone');
  await page.locator('[data-lang-open]').tap();
  assert.deepEqual(await others(), ['Português', 'Español'], 'open, it shows the other two');
  assert.equal(await page.locator('.home-lang .lang-flag').count(), 3, 'each with its flag');
  await page.screenshot({ path: 'artifacts/languages/open.png' });
  pass('the drop on the main menu shows the chosen language, and the other two when open');

  for (const [lang, name, tag, title, left] of [['pt', 'Português', 'pt-PT', 'Duilt: constrói uma vila em blocos', ['English', 'Español']],
    ['es', 'Español', 'es', 'Duilt: construye un pueblo con bloques', ['English', 'Português']]]) {
    if (lang === 'es') await page.locator('[data-lang-open]').tap();
    await Promise.all([page.waitForEvent('load'), page.locator(`[data-lang="${lang}"]`).tap()]);
    await ready();
    assert.equal(await page.title(), title);
    assert.equal(await page.evaluate(() => document.documentElement.lang), tag);
    assert.equal((await page.locator('[data-lang-open]').textContent()).trim(), name);
    await page.locator('[data-lang-open]').tap();
    assert.deepEqual(await others(), left);
    await page.screenshot({ path: `artifacts/languages/home-${lang}.png` });

    const found = await page.evaluate(async (only) => {
      const words = new Set(only), seen = [];
      const look = (s, where) => { if (/undefined|\{\d/.test(s) || (s.toLowerCase().match(/[\p{L}']+/gu) ?? []).some((w) => words.has(w))) seen.push(`${where}: ${s.trim().replace(/\s+/g, ' ')}`); };
      const sweep = (where) => {
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        for (let n = walk.currentNode; n; n = walk.nextNode()) {
          const el = n.nodeType === 3 ? n.parentElement : n;
          if (el.closest('style, script, #menu-showcase')) continue; // the workshop's Showcase is for the maker of the game
          if (n.nodeType === 3) look(n.data, where); else for (const a of ['title', 'aria-label', 'placeholder']) if (n.hasAttribute(a)) look(n.getAttribute(a), where);
        }
      };
      sweep('home');
      const g = window.__game;
      g.newWorld({ mode: 'duilt', name: 'X', seed: 71823, silent: true });
      g.ui.refreshForMode(); g.ui.hideBlocker();
      g.renderer.render = () => {}; // the words are under test
      for (const id of ['oak_planks', 'stone', 'apple']) g.duilt.inventory.add(id, 20);
      g.ui.buildHotbar();
      sweep('world');
      for (const id of ['bag', 'buildings', 'stats', 'skills', 'map', 'town', 'menu', 'account']) { g.ui.openPanel(`panel-${id}`); sweep(id); }
      g.ui.openBench(); sweep('bench');
      const bench = document.querySelectorAll('#panel-bench button').length;
      const { STRUCTURES } = await import('/src/config/structures.js');
      STRUCTURES.forEach(({ id: type }, i) => {
        const x = 60 + i * 30, s = { id: `t${i}`, type, valid: true, locked: true, tier: 0, claimedAt: 0, brokenReason: null, lastPaidAt: Date.now(), region: { minX: x, minY: 60, minZ: 0, maxX: x + 9, maxY: 70, maxZ: 9 } };
        g.duilt.structures.structures.push(s);
        g.ui.openBuilding(s, g.buildingActions(s)); sweep(type);
      });
      const { BLOCKS } = await import('/src/config/blocks.js');
      const at = { x: Math.floor(g.player.position.x) + 2, y: Math.floor(g.player.position.y) + 30, z: Math.floor(g.player.position.z) };
      g.ui.panels.closeAll?.();
      const hint = g.ui.setBuildingHint;
      g.ui.setBuildingHint = (s) => { if (s) look(s, 'hint'); };
      for (const b of BLOCKS) { g.raycast = () => ({ ...at, block: b.id, normal: { x: 0, y: 1, z: 0 } }); g.updateHover(); }
      delete g.raycast; g.ui.setBuildingHint = hint;
      return { seen, bench, stone: g.duilt.inventory.countOf('stone') };
    }, only);
    assert.deepEqual(found.seen, [], `${name}: no English on the screens`);
    assert.equal(found.stone, 20, 'items keep their ids');
    assert.ok(found.bench > 5, `the bench lists what can be made (${found.bench})`);
    pass(`${name}: the page comes back in it, and 40 screens and every block's hint have no English`);
    if (lang === 'pt') { await page.goto(server.resolvedUrls.local[0]); await ready(); assert.equal(await page.title(), title, 'it is kept'); }
  }
  assert.deepEqual(errors, []);
} finally { await browser?.close(); await server.close(); }
