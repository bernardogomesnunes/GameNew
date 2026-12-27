// LAUNCH-9: a guest's worlds go along to the game's new address.
import assert from 'node:assert/strict';
import { World } from '../src/world/World.js';
import { ChunkGen } from '../src/world/ChunkGen.js';
import { captureWorldSnapshot, completeWorldSnapshot, restoreWorldSnapshot, snapshotTransfers } from '../src/storage/WorldSnapshot.js';
import { FORMAT, MOVED, NEW_ADDRESS, OLD_ADDRESS, atNewAddress, atOldAddress, packWorlds, sendWorlds, takeWorlds } from '../src/storage/MoveWorlds.js';

/** A browser's library, in memory. */
const library = (worlds = {}) => {
  const kept = new Map(Object.entries(worlds));
  return {
    kept,
    refresh: async () => {},
    list: () => [...kept].map(([id, w]) => ({ id, name: w.name, updatedAt: w.updatedAt })),
    restoreNewest: async (id) => { if (kept.get(id).broken) throw new Error('broken'); return structuredClone(kept.get(id)); },
    loadProgression: () => ({ level: 4 }),
    put: async (id, data) => { kept.set(id, data); },
  };
};
const notes = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const land = new World({ height: 32, gen: new ChunkGen({ seed: 4242, height: 32 }) });
land.setBlock(-1, 14, -1, 3);
const snapshot = await completeWorldSnapshot(captureWorldSnapshot(land, { minX: -16, maxX: 15, minZ: -16, maxZ: 15 }));
const saved = (over = {}) => ({ name: 'Home', mode: 'duilt', player: { x: 1, y: 20, z: 2, yaw: 0, pitch: 0 }, duilt: { territory: { age: 5 } }, economy: {}, updatedAt: 100, revision: 7,
  world: structuredClone(snapshot), ...over });

// Off until the owner's new address works: nobody sees any of it.
assert.equal(MOVED, false);
assert.equal(atOldAddress(OLD_ADDRESS), false); assert.equal(atNewAddress(NEW_ADDRESS), false);
assert.equal(NEW_ADDRESS, 'https://duilt.pt');

const quiet = console.warn; console.warn = () => {};
const old = library({ a: saved(), b: saved({ broken: true, name: 'Hurt' }), c: saved({ name: 'Never entered', player: null, fromCheckpoint: true }) });
const pack = JSON.parse(JSON.stringify(await packWorlds(old, [{ id: 't1' }])));   // as a file or a message carries it
assert.equal(pack.format, FORMAT);
assert.deepEqual(pack.worlds.map((w) => w.id), ['a', 'c'], 'a world that cannot be read does not stop the rest');
assert.deepEqual(pack.failed, ['Hurt']);
assert.ok(!('fromCheckpoint' in pack.worlds[1]));

assert.deepEqual(snapshotTransfers(pack.worlds[0].world), [], 'plain lists have nothing to hand over to the storage worker');

let n = 0; const newId = () => `new${++n}`;
const here = library(), storage = notes();
assert.deepEqual(await takeWorlds(pack, here, { newId, storage }), { came: 2, failed: ['Hurt'] });
const back = restoreWorldSnapshot(here.kept.get('a').world);
assert.equal(back.getBlock(-1, 14, -1), 3, 'the block built is there');
assert.equal(back.getBlock(5, 10, 5), land.getBlock(5, 10, 5));
assert.equal(here.kept.get('a').duilt.territory.age, 5); assert.equal(here.kept.get('a').updatedAt, 100);

// Twice is once.
await takeWorlds(pack, here, { newId, storage });
assert.deepEqual([...here.kept.keys()], ['a', 'c']);

// Played on at the old address only: the newer one takes its place.
const later = structuredClone(pack); later.worlds.length = 1; later.failed = []; later.worlds[0].updatedAt = 200;
await takeWorlds(later, here, { newId, storage });
assert.equal(here.kept.get('a').updatedAt, 200); assert.equal(here.kept.size, 2);

// Played on at both: neither is lost.
here.kept.get('a').updatedAt = 250; later.worlds[0].updatedAt = 300;
await takeWorlds(later, here, { newId, storage });
assert.equal(here.kept.get('a').updatedAt, 250); assert.equal(here.kept.get('new1').name, 'Home (old address)');

// Gone here (deleted, or moved into the account): it does not come back by itself.
here.kept.delete('c'); const again = structuredClone(pack); again.worlds.shift();
await takeWorlds(again, here, { newId, storage });
assert.equal(here.kept.has('c'), false);

// A file that is not ours, and a world that is damaged.
await assert.rejects(takeWorlds({ format: 'other' }, here, { newId, storage }), /not a Duilt worlds file/);
const bad = structuredClone(pack); bad.failed = []; bad.worlds[0].world.chunks[0].rle = [1, 5]; bad.worlds[1].id = 'd';
assert.deepEqual(await takeWorlds(bad, library(), { newId, storage: notes() }), { came: 1, failed: ['Home'] });
console.warn = quiet;

// The old side answers the new address only.
const page = (tab) => { const on = new Set(); return { opened: null, open(url) { this.opened = url; return tab; }, addEventListener: (_, f) => on.add(f), removeEventListener: (_, f) => on.delete(f), say: (e) => [...on].forEach((f) => f(e)), on }; };
const said = [], tab = { postMessage: (m, to) => said.push([m, to]) };
let win = page(tab), sending = sendWorlds(Promise.resolve(pack), { win });
assert.equal(win.opened, 'https://duilt.pt/?move=1');
win.say({ origin: 'https://elsewhere.example', source: tab, data: { duilt: 'ready' } });
await 0; assert.equal(said.length, 0, 'a stranger gets nothing');
win.say({ origin: NEW_ADDRESS, source: tab, data: { duilt: 'ready' } }); win.say({ origin: NEW_ADDRESS, source: tab, data: { duilt: 'ready' } });
await new Promise((r) => setTimeout(r, 5));
assert.equal(said.length, 1, 'sent once'); assert.equal(said[0][1], NEW_ADDRESS); assert.equal(said[0][0].pack.worlds.length, 2);
win.say({ origin: NEW_ADDRESS, source: tab, data: { duilt: 'done', came: 2, failed: [] } });
assert.deepEqual(await sending, { came: 2, failed: [] }); assert.equal(win.on.size, 0);
await assert.rejects(sendWorlds(Promise.resolve(pack), { win: page(tab), wait: 5 }), /did not answer/);
await assert.rejects(sendWorlds(Promise.resolve(pack), { win: page(null) }), /did not answer/, 'a blocked tab');
console.log('PASS worlds go along to the new address, once, and none is lost');
