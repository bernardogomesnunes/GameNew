// MINI-1: rules core of the farm and forest close-up games.
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { HandWork, SWINGS, MIN_REST } from '../src/duilt/HandWork.js';
import { SETTLERS } from '../src/config/settlers.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const scene = new THREE.Scene();
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
const game = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  const mk = (type, extra = {}) => {
    const s = { id: g.structures.nextId++, type, region: { minX: 0, maxX: 5, minY: 40, maxY: 42, minZ: 0, maxZ: 5 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0, ...extra };
    g.structures.structures.push(s);
    return s;
  };
  g.inventory.slots = g.inventory.slots.map(() => null);
  return { g, mk };
};
const count = (g, id) => g.inventory.countOf(id);
const spi = (g, s) => {
  const t = g.handProduces(s);
  return g.handWork.cycleSeconds(s) / (Object.values(t).reduce((n, v) => n + v, 0) * (1 + SETTLERS.workBonus));
};

// --- farm ---
{
  const { g, mk } = game();
  const farm = mk('farm', { seeds: ['carrot', 'hemp'] });
  const r = g.farmRound(farm, 'carrot');
  ok('farm: ok', r.ok);
  ok('farm: 5 vegetables and 1 carrot seed in the bag', count(g, 'vegetables') === 5 && count(g, 'seeds_carrot') === 1);
  ok('farm: the food is fresh (used 0)', !(g.inventory.slots.find((x) => x?.id === 'vegetables').used > 0));
  ok('farm: s.seeds unchanged', farm.seeds.join() === 'carrot,hemp');
  ok('farm: rest equals 3 swings at a worker pace', r.left === Math.max(MIN_REST, Math.round(SWINGS * spi(g, farm))) && g.handWork.left(farm) === r.left);
  ok('farm: refused while resting', !g.farmRound(farm, 'carrot').ok);
  g.handWork.tick(9999);
  const h = g.farmRound(farm, 'hemp');
  ok('farm: hemp gives 5 hemp fibre', h.ok && count(g, 'hemp_fibre') === 5 && count(g, 'seeds_hemp') === 1);
  g.handWork.tick(9999);
  const bad = g.farmRound(farm, 'potato');
  ok('farm: a kind not sown is refused, nothing given', !bad.ok && count(g, 'potato') === 0 && g.handWork.left(farm) === 0);
}
// --- forest ---
{
  const { g, mk } = game();
  const forest = mk('forest');
  ok('forest: close-up status refuses without an axe', !g.handWork.status(forest, { closeUp: true }).ok && /axe/.test(g.handWork.status(forest, { closeUp: true }).reason));
  ok('forest: treeRound refuses without an axe, nothing given', !g.treeRound(forest, 'axe').ok && g.handWork.left(forest) === 0);
  g.inventory.add('axe', 1);
  const r = g.treeRound(forest, 'axe');
  ok('forest: 10 oak logs', r.ok && r.made.wood === 10 && count(g, 'wood') === 10);
  ok('forest: wear 10', g.inventory.findTool('axe').slot.wear === 10 && !r.broke);
  ok('forest: rest equals 3 swings at a worker pace', r.left === Math.max(MIN_REST, Math.round(SWINGS * spi(g, forest))));
  ok('forest: refused while resting', !g.treeRound(forest, 'axe').ok);
}
{
  const { g, mk } = game();
  const forest = mk('forest', { wood: 'white' });
  g.inventory.add('dragon_axe', 1);
  const r = g.treeRound(forest, 'dragon_axe');
  ok('forest: a white forest gives 10 white_wood', r.ok && r.made.white_wood === 10 && count(g, 'white_wood') === 10 && count(g, 'wood') === 0);
}
{
  const { g, mk } = game();
  const forest = mk('forest');
  g.inventory.add('axe', 1, { wear: 111 });
  const r = g.treeRound(forest, 'axe');
  ok('forest: axe with 9 uses left gives the logs, then breaks', r.ok && r.broke && count(g, 'wood') === 10 && !g.inventory.findTool('axe'));
  g.inventory.add('carpentry_mallet', 1);
  ok('forest: a mallet is not an axe', !g.treeRound(mk('forest'), 'carpentry_mallet').ok);
}
// --- staffed ---
{
  const { g, mk } = game();
  const forest = mk('forest'), farm = mk('farm', { seeds: ['carrot'] });
  g.inventory.add('axe', 1);
  g.settlers.people.push({ id: 1, name: 'Ana', homeId: 99, workId: forest.id, hungry: false, band: 'content', mood: 80 });
  g.settlers.people.push({ id: 2, name: 'Ben', homeId: 99, workId: farm.id, hungry: false, band: 'content', mood: 80 });
  const t = g.treeRound(forest, 'axe'), a = g.farmRound(farm, 'carrot');
  ok('staffed: both refuse, nothing given, no wear, no rest', !t.ok && !a.ok && /villager/.test(t.reason) && count(g, 'wood') === 0 && count(g, 'vegetables') === 0 && g.inventory.findTool('axe').slot.wear === 0 && g.handWork.left(forest) === 0);
}
// --- full bag ---
{
  const { g, mk } = game();
  const forest = mk('forest'), farm = mk('farm', { seeds: ['carrot'] });
  g.inventory.add('axe', 1);
  g.inventory.slots = g.inventory.slots.map((x) => x ?? { id: 'dirt', count: 1, wear: 0 });
  const bagBefore = JSON.stringify(g.inventory.slots);
  const t = g.treeRound(forest, 'axe'), a = g.farmRound(farm, 'carrot');
  ok('full bag: both give nothing, start no rest, charge no wear', !t.ok && !a.ok && /No room/.test(t.reason) && g.handWork.left(forest) === 0 && g.handWork.left(farm) === 0 && JSON.stringify(g.inventory.slots) === bagBefore);
}
// --- HandWork alone ---
{
  const hw = new HandWork({ produces: () => ({ wood: 6, leaves: 1 }), cycleSeconds: () => 70, deliver: () => true });
  const s = { id: 1, type: 'forest', valid: true };
  const r = hw.finishMade(s, { wood: 10 });
  ok('finishMade rests SWINGS * secondsPerItem', r.ok && r.left === Math.round(SWINGS * hw.secondsPerItem(s)));
}
console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
