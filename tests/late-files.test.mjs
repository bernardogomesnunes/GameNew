// The map would not open in a game that was open while a new version went live
// (owner, 30 December: "Map is not working I'm on creative").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fetchLateFiles, lateFile, lateNow, newVersionOut, offerReload } from '../src/game/lateFiles.js';

const page = (src) => ({ querySelector: () => (src ? { getAttribute: () => src } : null) });
const html = (body, ok = true) => async () => ({ ok, text: async () => body });

test('every late file is fetched ahead, one after another, and one that fails is asked for again', async () => {
  let at = 0, most = 0, tries = 0;
  const file = (n) => async () => { at++; most = Math.max(most, at); await new Promise((r) => setTimeout(r, 2)); at--; return { n }; };
  const files = { a: file(1), b: async () => { tries++; if (tries === 1) throw new Error('404'); return { n: 2 }; }, c: file(3) };
  await fetchLateFiles(files);
  assert.equal(most, 1);
  assert.equal(lateNow('a').n, 1);
  assert.equal(lateNow('b'), null);
  assert.equal(lateNow('c').n, 3);
  assert.equal((await lateFile('b', files)).n, 2);
  assert.equal((await lateFile('a', files)).n, 1);
});

test('a new version is one whose page does not name our first script', async () => {
  assert.equal(await newVersionOut({ page: page('/assets/index-OLD.js'), get: html('<script src="/assets/index-NEW.js">') }), true);
  assert.equal(await newVersionOut({ page: page('/assets/index-OLD.js'), get: html('<script src="/assets/index-OLD.js">') }), false);
  assert.equal(await newVersionOut({ page: page('/assets/index-OLD.js'), get: async () => { throw new Error('offline'); } }), false);
  assert.equal(await newVersionOut({ page: page('/assets/index-OLD.js'), get: html('', false) }), false);
  assert.equal(await newVersionOut({ page: page(null), get: html('') }), false);
});

test('the world is saved before the page loads again, and stays open when it cannot be', async () => {
  const run = async ({ yes = true, saved = true, updated = true, title = false }) => {
    const did = [], game = { worldId: 'w', title, ui: { confirm: async () => { did.push('ask'); return yes; }, cb: { onLeaveWorld: async (keep) => { did.push(keep ? 'save' : 'drop'); return saved; } }, toast: () => did.push('told') } };
    const was = await offerReload(game, { check: async () => updated, reload: () => did.push('reload') });
    return [was, did.join(' ')];
  };
  assert.deepEqual(await run({}), [true, 'ask save reload']);
  assert.deepEqual(await run({ saved: false }), [true, 'ask save told']);
  assert.deepEqual(await run({ yes: false }), [true, 'ask']);
  assert.deepEqual(await run({ title: true }), [true, 'ask reload']);
  assert.deepEqual(await run({ updated: false }), [false, '']);
});

test('no other part of the game fetches a file of its own in the middle of a game', () => {
  const may = ['game/lateFiles.js', 'main.js', 'net/CloudAuth.js', 'render/Models.js', 'storage/LocalWorldWorker.js'];
  const root = new URL('../src/', import.meta.url), found = [];
  for (const f of readdirSync(root, { recursive: true })) {
    const name = String(f).replaceAll('\\', '/');
    if (name.endsWith('.js') && !may.includes(name) && /\bimport\(\s*['"]/.test(readFileSync(new URL(name, root), 'utf8'))) found.push(name);
  }
  assert.deepEqual(found, []);
});
