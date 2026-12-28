// Animals and raiders that got nowhere: inside a trunk, shaking at a cliff,
// walking into one another, or held up behind a river while a round waited
// for the last of them. Found by running the country for minutes at a time.
import { World } from '../src/world/World.js';
import { Mobs, surfaceAt } from '../src/world/Mobs.js';
import { MOBS_BY_ID } from '../src/config/mobs.js';
import { Wanderers } from '../src/world/Wanderers.js';
import { Crowd, gatherCrowd } from '../src/world/bodies.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const flat = (sizeX = 48, sizeZ = 48, height = 40) => {
  const w = new World({ sizeX, sizeZ, height });
  for (let x = 0; x < sizeX; x++) for (let z = 0; z < sizeZ; z++) { w.setBlock(x, 4, z, 3); w.surfaceHeightMap[x * sizeZ + z] = 5; }
  return w;
};
const far = { x: 24, y: 5, z: 24 };
const put = (mobs, type, x, y, z) => { const m = mobs.make(MOBS_BY_ID.get(type), x, y, z); mobs.list.push(m); return m; };

{ // --- where they land ---
  const w = flat();
  for (let y = 5; y < 25; y++) w.setBlock(10, y, 10, 4); // a trunk taller than the 8 blocks the search starts above the land
  w.setBlock(20, 5, 20, 4);                              // and a log lying on the ground
  ok('nothing lands inside a tall trunk', surfaceAt(w, 10, 10) === null);
  for (let y = 5; y < 10; y++) w.setBlock(12, y, 12, 4);
  ok('nor on top of a short one', surfaceAt(w, 12, 12) === null);
  ok('a log lying on the ground can still be stood on', surfaceAt(w, 20, 20) === 6);
  ok('and open ground is open ground', surfaceAt(w, 30, 30) === 5);
}
{ // --- two that meet head on ---
  const w = flat();
  for (let x = 0; x < 48; x++) for (let y = 5; y < 8; y++) { w.setBlock(x, y, 9, 3); w.setBlock(x, y, 11, 3); } // a passage one block wide
  const mobs = new Mobs({ world: w, rand: () => 0.3, cap: 0 });
  const a = put(mobs, 'cow', 10.5, 5, 10.5), b = put(mobs, 'cow', 14.5, 5, 10.5);
  a.target = { x: 20.5, z: 10.5 }; b.target = { x: 4.5, z: 10.5 }; a.speed = b.speed = 1; a.timer = b.timer = 5;
  const first = [a.target, b.target], crowd = new Crowd();
  for (let i = 0; i < 300; i++) { mobs.tick(1 / 30, far); crowd.clear(); gatherCrowd(crowd, { mobs: mobs.list }); crowd.resolve(w); }
  ok('two that meet in a passage give up on it instead of walking on the spot', a.target !== first[0] && b.target !== first[1]);
}
{ // --- a companion out of reach ---
  const w = flat();
  for (let z = 0; z < 48; z++) for (let y = 5; y < 12; y++) w.setBlock(16, y, z, 3);
  let n = 0; const mobs = new Mobs({ world: w, rand: () => [0.7, 0.2, 0.9, 0.6, 0.35][n++ % 5], cap: 0 });
  const a = put(mobs, 'sheep', 15.4, 5, 20.5); put(mobs, 'sheep', 28.5, 5, 20.5).still = false;
  let turns = 0, was = null;
  for (let i = 0; i < 600; i++) { mobs.tick(1 / 30, { x: 5, y: 5, z: 40 }); if (a.target && a.target !== was) { turns++; was = a.target; } }
  ok(`one cut off from its herd does not shake at the wall (${turns} starts in 20 seconds)`, turns < 25);
  ok('and gets away from it', Math.hypot(a.x - 15.4, a.z - 20.5) > 0.8);
}
{ // --- inside a block ---
  const w = flat(), mobs = new Mobs({ world: w, rand: () => 0.5, cap: 0 });
  const m = put(mobs, 'deer', 10.5, 5, 10.5);
  w.setBlock(10, 5, 10, 3);
  mobs.tick(1 / 30, far);
  ok('a block put on an animal lifts it out on top', m.y === 6);
}
{ // --- a nest's dragon killed by fire ---
  const w = flat(), mobs = new Mobs({ world: w, rand: () => 0.5, cap: 0 });
  mobs.nests = [{ key: 'n', x: 24, y: 5, z: 24, type: 'fire_drake' }];
  mobs.tendNests(far);
  const d = mobs.list[0];
  d.hp = 1; mobs.afflict(d, 'fire', 5);
  for (let i = 0; i < 80; i++) mobs.tick(0.1, { x: 24, y: 5, z: 24 });
  ok('a dragon burnt to death is as long coming back as one struck down', mobs.nestSlain.has('n') && !mobs.list.some((m) => m.nest === 'n' && !m.dead && m.dying <= 0));
}
{ // --- killed while frozen ---
  const w = flat(), mobs = new Mobs({ world: w, rand: () => 0.5, cap: 0 });
  const m = put(mobs, 'boar', 10.5, 5, 10.5);
  mobs.afflict(m, 'ice', 60);
  mobs.hit(m, 99, 9, 10);
  for (let i = 0; i < 40; i++) mobs.tick(0.1, far);
  ok('an animal killed while frozen falls, and is gone', !mobs.list.includes(m));
}
{ // --- a round held up by a river ---
  const run = (inLand, seconds = 120, buildings = () => [], kind = 'bandit') => {
    const w = flat(160, 48);
    for (let z = 0; z < 48; z++) for (let x = 60; x < 64; x++) for (let y = 3; y < 5; y++) w.setBlock(x, y, z, y === 4 ? 11 : 3);
    let s = 5; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const home = { x: 130, z: 24 }, wd = new Wanderers({ world: w, rand, home: () => home, hostile: () => true, inLand, buildings });
    wd.raids = () => {}; wd.landmarks = []; wd.untilExplorer = wd.untilMessenger = 1e9;
    const p = wd.person(kind, 50.5, 5, 24.5, { war: true, raider: kind === 'bandit', stage: 'coming', settlement: home, home: { x: 50, z: 24 } });
    wd.list.push(p);
    let hop = 0, near = Infinity;
    const you = { x: 130, y: 5, z: 24 };
    for (let i = 0; i < 20 * seconds; i++) {
      const x = p.x, z = p.z; wd.tick(0.05, you);
      if (Math.hypot(p.x - x, p.z - z) > 2) { hop++; near = Math.min(near, Math.hypot(p.x - you.x, p.z - you.z)); }
    }
    return { p, hop, near };
  };
  const over = run(() => false);
  ok(`an attacker held up by a river gets round it (x ${over.p.x.toFixed(0)}, ${over.hop} time)`, over.p.x > 64 && over.hop >= 1);
  ok('never where you could see it happen', over.near >= 24);
  // A stream with banks two blocks high crossed the land in a full playthrough: seven bandits
  // stood in it, 90 blocks from the village, and round 3 never ended.
  const land = (x) => x >= 56;
  const early = run(land, 50), late = run(land, 180);
  ok('water inside your land holds them for a minute', early.p.x < 64 && early.hop === 0);
  ok(`then they get across, so the round can end (x ${late.p.x.toFixed(0)})`, late.p.x > 64 && late.near >= 24);
  const ram = run(land, 240, () => [{ region: { minX: 120, maxX: 126, minY: 5, maxY: 9, minZ: 20, maxZ: 28 } }], 'ram');
  ok(`a battering ram gets over it as well, instead of beating the air (x ${ram.p.x.toFixed(0)})`, ram.p.x > 64);
  // The middle of a village is an open crossing: a ram rolled to it and stood there for good.
  const open = run(land, 300, () => [{ region: { minX: 70, maxX: 86, minY: 5, maxY: 9, minZ: 16, maxZ: 32 } }, { region: { minX: 110, maxX: 116, minY: 5, maxY: 9, minZ: 20, maxZ: 28 } }], 'ram');
  ok(`from the middle of an open building it goes on to the next (x ${open.p.x.toFixed(0)})`, open.p.x > 100);
  const wall = run(land, 180, () => [{ region: { minX: 64, maxX: 65, minY: 5, maxY: 9, minZ: 0, maxZ: 47 } }]);
  ok('a wall of yours holds them for good', wall.p.x < 64 && wall.hop === 0);
}
process.exit(f ? 1 : 0);
