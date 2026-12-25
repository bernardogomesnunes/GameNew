// A world made without an account moves to the account at sign-in, through the
// real CloudWorlds: with its player, its economy and the number the account checks.
import assert from 'node:assert/strict';
const data = new Map();
globalThis.localStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
const { Game } = await import('../src/Game.js');
const { LocalWorlds } = await import('../src/storage/LocalWorlds.js');
const { CloudWorlds } = await import('../src/net/CloudWorlds.js');
const { SyncEngine } = await import('../src/storage/SyncEngine.js');
const { World } = await import('../src/world/World.js');

for (const [what, listed, expected] of [['a new world', [], 1], ['a world the account already holds', [{ id: 'mine', revision: 41 }], 42]]) {
  data.clear();
  const local = new LocalWorlds(), world = new World({ sizeX: 16, sizeZ: 16, height: 16 });
  world.setBlock(1, 2, 3, 4);
  local.save('mine', { world, name: 'Mine', mode: 'creative', player: { position: { x: 4, y: 5, z: 6 }, yaw: 1, pitch: 0.5 }, economy: { toJSON: () => ({ gold: 7 }) } });
  const pushed = [];
  const transport = { listWorlds: async () => listed, pushWorld: async (p) => { pushed.push(p); return { revision: p.meta.revision }; }, pushProgression: async () => {} };
  const cloud = Object.assign(Object.create(CloudWorlds.prototype), { transport, sync: new SyncEngine({ transport }) });
  Object.defineProperty(cloud, 'signedIn', { value: true });
  const moved = await Game.prototype.migrateLocalWorlds.call({ local, cloud, worldId: 'other', gamification: null });
  assert.equal(moved, 1, `${what} moves`);
  const { meta, chunks } = pushed[0];
  assert.deepEqual(meta.spawn, { x: 4, y: 5, z: 6, yaw: 1, pitch: 0.5 }, 'the player stands where they stood');
  assert.deepEqual(meta.economy, { gold: 7 }, 'its economy goes along');
  assert.equal(meta.revision, expected, 'the number the account expects');
  assert.ok(chunks.length > 0);
  assert.equal(local.has('mine'), false);
  console.log(`PASS ${what} moves whole from the browser to the account`);
}
