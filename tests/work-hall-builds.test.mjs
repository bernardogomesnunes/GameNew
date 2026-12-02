// WORK-5. Owner: the Work Hall's "Building orders" "should only be shown when a villager is
// building, not listing all buildings with wrong names".
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { VillagerJobs } from '../src/duilt/VillagerJobs.js';
import { Inventory } from '../src/items/Inventory.js';
import { DuiltUI } from '../src/ui/DuiltUI.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
const { world } = generateDuiltWorld({ sizeX: 160, sizeZ: 160, height: 64, seed: 4 });
const scene = new THREE.Scene();

const fresh = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  const hall = { id: g.structures.nextId++, type: 'work_hall', region: { minX: 0, maxX: 4, minY: 40, maxY: 42, minZ: 0, maxZ: 4 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0 };
  g.structures.structures.push(hall);
  g.inventory.add('planks', 200);
  return { g, hall };
};
const plan = (x, extra = {}) => ({ name: 'Starter cellar', type: 'cellar', changes: [{ x, y: 1, z: 13, prev: 0, next: 7 }, { x: x + 1, y: 1, z: 13, prev: 0, next: 7 }], ...extra });
// Render the hall panel against a fake panel and return its HTML.
const render = (g, hall) => {
  const section = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
  const body = { querySelector: () => section };
  const ui = Object.create(DuiltUI.prototype);
  Object.defineProperty(ui, 'duilt', { value: g }); ui.q = () => body; ui.bus = { emit() {} };
  ui.renderWorkHall(hall);
  return section.innerHTML;
};

{
  const { g, hall } = fresh();
  ok('no builds: no section', !/Villager builds|Building orders|waiting for room/.test(render(g, hall)));
  g.jobs.enqueueBuild(plan(20), g.inventory, { self: true });
  ok('self build only: no section', !/Villager builds|Building orders|Starter cellar|Cellar/.test(render(g, hall)));
}
{
  const { g, hall } = fresh();
  const r = g.jobs.enqueueBuild(plan(20));
  const html = render(g, hall);
  ok('queued villager build: titled section', html.includes('<h4>Villager builds</h4>'));
  ok('named by structure type, not design', html.includes('>Cellar<') && !html.includes('Starter cellar'));
  ok('waiting for a builder at cursor 0', html.includes('Waiting for a builder'));
  ok('cancel button kept', html.includes(`data-job-cancel="${r.job.id}"`) && html.includes('Cancel and refund'));
  r.job.cursor = 1;
  ok('progress text', render(g, hall).includes('Building, 1 of 2 blocks'));
  r.job.cursor = 0; r.job.reason = 'Stone missing';
  ok('reason shown', render(g, hall).includes('Stone missing'));
}
{
  const { g } = fresh();
  const r = g.jobs.enqueueBuild(plan(20));
  g.jobs.cancelBuild(r.job.id);
  ok('cancelled job refunded to bag at once', g.inventory.countOf('planks') === 200);
  g.jobs.tick(.1);
  ok('finished job with empty escrow is pruned', g.jobs.builds.length === 0);
}
{
  const { g, hall } = fresh();
  const tiny = new Inventory({ slots: 1 });
  tiny.add('planks', 2);
  const j = new VillagerJobs({ world, settlers: g.settlers, structures: g.structures, inventory: tiny });
  const r = j.enqueueBuild(plan(30));
  tiny.add('stone', 500);
  j.cancelBuild(r.job.id);
  j.tick(.1);
  ok('leftover escrow kept while bag is full', j.builds.length === 1 && j.owedBuilds().length === 1);
  const html = render({ jobs: j, inventory: tiny, settlers: g.settlers }, hall);
  ok('owed line and one Collect button, no orders', html.includes('Materials waiting for room in your bag.') && (html.match(/>Collect</g) || []).length === 1 && !html.includes('Villager builds') && !html.includes('Collect remaining'));
  tiny.remove('stone', 500);
  j.tick(.1);
  ok('auto refund once room', tiny.countOf('planks') === 2 && j.builds.length === 0);
  ok('owed line gone', !render({ jobs: j, inventory: tiny, settlers: g.settlers }, hall).includes('waiting for room'));
}
{
  const { g, hall } = fresh();
  const a = g.jobs.enqueueBuild(plan(20)); g.jobs.cancelBuild(a.job.id);
  const b = g.jobs.enqueueBuild(plan(40), g.inventory, { self: true }); b.job.state = 'completed'; b.job.cursor = 2;
  const c = g.jobs.enqueueBuild(plan(50), g.inventory, { self: true });
  const data = JSON.parse(JSON.stringify(g.jobs.toJSON()));
  const j = new VillagerJobs({ world, settlers: g.settlers, structures: g.structures, inventory: g.inventory });
  let threw = false;
  try { j.loadJSON(data); } catch { threw = true; }
  ok('old save with finished and self jobs loads', !threw && j.builds.length === 3);
  j.tick(.1);
  ok('then finished ones drop, self build stays internal', j.builds.length === 1 && j.builds[0].self === true && j.villagerBuilds().length === 0);
}
console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
