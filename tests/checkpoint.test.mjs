import { keepCheckpoint } from '../src/game/GameSave.js';
import { restoreFromCloud } from '../src/game/GameLoad.js';
import { World } from '../src/world/World.js';
import { captureWorldSnapshot } from '../src/storage/WorldSnapshot.js';

/** LAUNCH-25: the minute-old copy of an account's world, and when it counts. */
let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const world = new World({ sizeX: 16, sizeZ: 16, height: 16 });
world.setBlock(1, 2, 3, 4);
const kept = { name: 'Kept', mode: 'duilt', player: { x: 1, y: 2, z: 3 }, duilt: { age: 3 }, economy: {}, updatedAt: 9, world: captureWorldSnapshot(world) };

const open = async ({ cloudRev, agreedRev, checkpoint = kept }) => {
  const g = {
    dropped: 0, loaded: null, agreed: null,
    takeWorldSession: async () => true,
    cloud: { restore: async () => ({ world: 'account', name: 'Account', mode: 'duilt', player: {}, duilt: { age: 2 }, economy: {}, revision: cloudRev }), progression: async () => null },
    local: { checkpointOf: async () => checkpoint && structuredClone(checkpoint), dropCheckpoint() { g.dropped++; } },
    syncState: { agreedFor: () => (agreedRev === null ? null : { revision: agreedRev }), agree: (id, r) => { g.agreed = r; } },
    gamification: { toJSON: () => ({}) }, ui: { closePanel() {} },
    loadFromData(d) { g.loaded = d; }, saveNow() { g.saved = true; },
  };
  await restoreFromCloud.call(g, 'w', { silent: true });
  return g;
};
const same = await open({ cloudRev: 5, agreedRev: 5 });
ok('the account still holds the save it was built on: the checkpoint opens and goes up', same.loaded.world.getBlock?.(1, 2, 3) === 4 && same.loaded.duilt.age === 3 && same.saved && same.agreed === 5 && !same.dropped);
const other = await open({ cloudRev: 6, agreedRev: 5 });
ok('saved on another device since: that save opens and the checkpoint goes', other.loaded.world === 'account' && other.dropped === 1);
ok('no agreement known: the account decides', (await open({ cloudRev: 5, agreedRev: null })).loaded.world === 'account');
ok('no checkpoint: as before', (await open({ cloudRev: 5, agreedRev: 5, checkpoint: null })).loaded.world === 'account');
ok('a checkpoint that cannot be read does not stop the world', (await open({ cloudRev: 5, agreedRev: 5, checkpoint: { ...kept, world: { format: 'duilt-local-binary', version: 99 } } })).loaded.world === 'account');

const game = (o) => ({ worldId: 'w', worldIsLocal: true, worldName: 'W', saveState: () => ({ world }), local: { checkpoint: () => 'kept' }, ...o });
ok('kept while playing, on this device or an account', keepCheckpoint.call(game()) === 'kept' && keepCheckpoint.call(game({ worldIsLocal: false, cloud: { signedIn: true } })) === 'kept');
ok('not for the title scene, a world being saved, or one given up', [{ title: {} }, { showcase: {} }, { saving: Promise.resolve() }, { discarded: true }, { worldId: null }, { worldIsLocal: false }].every((o) => keepCheckpoint.call(game(o)) === false));

console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
