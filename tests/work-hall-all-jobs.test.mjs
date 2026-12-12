// Owner, 1 December: "the work hall only has normal work, it should have all
// options from available work, builder, farm, forest, quarry, carrying and more".
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { VillagerJobs } from '../src/duilt/VillagerJobs.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const { world } = generateDuiltWorld({ sizeX: 160, sizeZ: 160, height: 64, seed: 4 });
const scene = new THREE.Scene();

const fresh = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  const mk = (type, x, z, extra = {}) => {
    const s = { id: g.structures.nextId++, type, region: { minX: x, maxX: x + 4, minY: 40, maxY: 42, minZ: z, maxZ: z + 4 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0, ...extra };
    g.structures.structures.push(s);
    return s;
  };
  const person = (id, home) => { const p = { id, name: `P${id}`, homeId: home.id, trade: null, x: 10.5, y: 41, z: 10.5, workId: null, band: 'content', mood: 80 }; g.settlers.people.push(p); return p; };
  return { g, mk, person };
};
const reload = (g, data) => { const j = new VillagerJobs({ world, settlers: g.settlers, structures: g.structures, inventory: g.inventory }); j.loadJSON(data); g.settlers.jobs = g.jobs; return j; };
const freeOf = (g, type) => g.jobs.workOptions().find((k) => k.type === type)?.free;

{
  const { g, mk, person } = fresh();
  const hall = mk('work_hall', 0, 0), home = mk('house', 8, 8);
  const near = mk('farm', 20, 20), far = mk('farm', 100, 100), quarry = mk('quarry', 30, 30);
  mk('forest', 40, 40, { valid: false });
  const a = person(1, home), b = person(2, home), c = person(3, home);
  const opts = g.jobs.workOptions();
  ok('options list only kinds with a working building', opts.map((k) => k.type).sort().join() === 'farm,quarry');
  ok('free count per kind', freeOf(g, 'farm') === 2 && freeOf(g, 'quarry') === 1);
  ok('names come from the building', opts.find((k) => k.type === 'quarry').name === 'Quarry');

  ok('farm pick is accepted', g.jobs.assign(1, 'work:farm', hall.id).ok);
  ok('it is the nearest free farm', a.workId === near.id);
  ok('the picker value reads back', g.jobs.roleOf(1) === 'work:farm');
  ok('free places drop to 1', freeOf(g, 'farm') === 1);
  const hw = g.handWork.status(near);
  ok('hand work is refused at the staffed farm', !hw.ok && /villager works here/i.test(hw.reason));
  ok('the other farm is still not blocked by a villager', g.handWork.status(far).reason !== 'A villager works here.');
  ok('the second villager takes the far farm (no 40-block limit)', g.jobs.assign(2, 'work:farm', hall.id).ok && b.workId === far.id);
  const r3 = g.jobs.assign(3, 'work:farm', hall.id);
  ok('no free place is refused with a reason', !r3.ok && /already has its worker/.test(r3.reason) && c.workId == null && g.jobs.roleOf(3) === 'automatic');
  const r4 = g.jobs.assign(3, 'work:mine', hall.id);
  ok('a kind you have no building for is refused', !r4.ok && /no working mine/.test(r4.reason));
  ok('a broken building is no workplace', !g.jobs.assign(3, 'work:forest', hall.id).ok);
  ok('unknown roles are refused', !g.jobs.assign(3, 'work:work_hall', hall.id).ok && !g.jobs.assign(3, 'wizard', hall.id).ok);
  ok('work needs a Work Hall', !g.jobs.assign(3, 'work:quarry', 999).ok);

  const saved = JSON.parse(JSON.stringify(g.jobs.toJSON()));
  ok('postings are saved', saved.postings.length === 2 && saved.postings.some((x) => x.personId === 1 && x.type === 'farm'));
  const j2 = reload(g, saved);
  ok('postings reload', j2.roleOf(1) === 'work:farm' && j2.roleOf(2) === 'work:farm' && j2.roleOf(3) === 'automatic');
  const old = { ...saved }; delete old.postings;
  const j3 = reload(g, old);
  ok('an old save loads with normal work for all', j3.roleOf(1) === 'automatic' && j3.postings.size === 0);
  const j4 = reload(g, { ...saved, postings: [{ personId: 1, type: 'nope' }, { personId: 'x', type: 'farm' }, null] });
  ok('bad postings are dropped', j4.postings.size === 0);

  ok('back to normal work frees the place', g.jobs.assign(1, 'automatic', hall.id).ok && g.jobs.roleOf(1) === 'automatic' && freeOf(g, 'farm') === 1);
  ok('builder replaces a posting', g.jobs.assign(2, 'builder', hall.id).ok && g.jobs.roleOf(2) === 'builder' && b.workId == null);

  g.jobs.assign(1, 'work:quarry', hall.id);
  quarry.valid = false;
  a.workId = null; g.settlers.assignWork(a);
  ok('with no free building of the kind, the villager returns to normal work', g.jobs.roleOf(1) === 'automatic');
  quarry.valid = true;
  g.jobs.assign(1, 'work:farm', hall.id);
  a.workId = null; g.settlers.assignWork(a);
  ok('a posted villager is re-sent to a free building of the kind', a.workId === near.id && g.jobs.roleOf(1) === 'work:farm');
  g.jobs.dismiss(1);
  ok('moving out clears the posting', g.jobs.roleOf(1) === 'automatic');
}
{
  const { g, mk, person } = fresh();
  const hall = mk('work_hall', 0, 0), home = mk('house', 8, 8), m = mk('market', 20, 20);
  mk('temple', 30, 30); mk('kiln', 40, 40);
  person(1, home);
  ok('temple and kiln are workplaces, a market is not (MINI-17)', g.jobs.workOptions().map((o) => o.type).sort().join() === 'kiln,temple');
  ok('a villager cannot be sent to a market', !g.jobs.assign(1, 'work:market', hall.id).ok && g.settlers.people[0].workId !== m.id);
}
console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
