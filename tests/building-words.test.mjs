// Every building's pop-up says what it is for, who works it and where its
// goods go, in words that are true (owner: "validate the 33 pop ups text").
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRUCTURES, STRUCTURES_BY_ID, makesGoods, holdsAt } from '../src/config/structures.js';
import { STANDS_FOR, workerLine, goesToLine, counted } from '../src/config/buildingWords.js';
import { TOWER_ARCHER, SOLDIER_CAPS } from '../src/config/soldiers.js';
import { cellarDays, keepDays } from '../src/config/food.js';
import { orderSlots, tradersFor } from '../src/config/traders.js';
import { maxLines } from '../src/structures/Factory.js';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
const { DuiltUI } = await import('../src/ui/DuiltUI.js');
const pass = (m) => console.log('PASS', m);
const P = DuiltUI.prototype;
const region = { minX: 0, maxX: 5, minY: 0, maxY: 3, minZ: 0, maxZ: 5 };
const game = (o = {}) => ({
  herd: [], age: 12, sandbox: false, workGrace: false, producesFor: () => ({}), workedIds: () => new Set(),
  structures: { stores: () => [] }, settlers: { people: [], jobsOpen: false }, ...o,
});
const does = (type, d = game()) => P.buildingDoes.call({ duilt: d, makesOf: P.makesOf }, { id: 's1', type, region }, STRUCTURES_BY_ID.get(type), null, null);

// --- every building says something of its own -------------------------------------
for (const s of STRUCTURES) {
  const lines = does(s.id);
  const text = lines.join(' ');
  assert.ok(lines.length, `${s.id} says something`);
  assert.equal(new Set(lines).size, lines.length, `${s.id} says nothing twice`);
  assert.ok(!/undefined|NaN|null|hand game/.test(text), `${s.id}: ${text}`);
  if (/^Makes nothing/.test(text)) assert.equal(s.id, 'monument', `${s.id} does something, and says so`);
  if (makesGoods(s)) assert.ok(/Nobody works here/.test(text) && /Goods go to/.test(text), `${s.id} says who works it and where goods go: ${text}`);
  else assert.ok(!/works here|Goods go to/.test(text), `${s.id} makes no goods, so says neither: ${text}`);
}
pass(`${STRUCTURES.length} pop-ups each say what the building is for`);

// --- the numbers are the game's ---------------------------------------------------
assert.ok(STANDS_FOR.watchtower.includes(`within ${TOWER_ARCHER.range} blocks`));
assert.ok(STANDS_FOR.cellar.includes(`${cellarDays(keepDays('milk'))} to ${cellarDays(keepDays('potato'))} days`));
assert.match(readFileSync(new URL('../src/game/GameWar.js', import.meta.url), 'utf8'), /import \{ REINFORCED \} from '\.\.\/config\/buildingWords\.js'/);
pass('range, days and blows are read from the rules');

// --- who works it -------------------------------------------------------------------
{
  const farm = STRUCTURES_BY_ID.get('farm'), s = { id: 's1', type: 'farm' };
  const say = (o) => workerLine(game(o), s, farm);
  const bela = { name: 'Bela', workId: 's1' }, busy = { name: 'Ana', workId: 'other' }, free = { name: 'Rui', workId: null };
  assert.match(say({}), /Build a house and a Work Hall\.$/);
  assert.match(say({ settlers: { people: [free], jobsOpen: false } }), /Build a Work Hall and a villager will come\.$/);
  assert.match(say({ settlers: { people: [], jobsOpen: true } }), /Build a house so a villager moves in\.$/);
  assert.match(say({ settlers: { people: [free], jobsOpen: true } }), /A free villager .* will come\.$/);
  assert.match(say({ settlers: { people: [busy], jobsOpen: true } }), /Every villager has other work/);
  assert.equal(say({ settlers: { people: [bela], jobsOpen: true }, workedIds: () => new Set(['s1']) }), 'Bela works here as a farmer.');
  assert.match(say({ settlers: { people: [{ ...bela, hungry: true }], jobsOpen: true } }), /^Bela works here but is hungry/);
  assert.match(say({ settlers: { people: [bela], jobsOpen: true } }), /^Bela is too unhappy to work/);
  assert.equal(say({ sandbox: true, workedIds: () => null }), null, 'Creative needs nobody');
  assert.match(say({ workGrace: true, workedIds: () => null }), /^Works on its own for a few more days/);
  assert.equal(workerLine(game(), { id: 'h', type: 'house' }, STRUCTURES_BY_ID.get('house')), null);
  pass('nine states of a job, one line each');
}
assert.match(goesToLine(game({ structures: { stores: () => [{}] } }), STRUCTURES_BY_ID.get('forest')), /storehouses, then to your bag/);
assert.match(goesToLine(game(), STRUCTURES_BY_ID.get('forest')), /Build a storehouse/);

// --- what the next level gives ------------------------------------------------------
{
  const next = (type, tier) => P.nextLevelHtml.call({}, { type }, STRUCTURES_BY_ID.get(type), { tier, next: { yield: 1.5 } });
  assert.ok(next('market', 0).includes(`${tradersFor(1).length} traders and ${orderSlots(1)} sell orders`));
  assert.ok(next('factory', 1).includes(`${maxLines(2)} lines`));
  assert.ok(next('barracks', 0).includes(`room for ${SOLDIER_CAPS[1]}`));
  assert.ok(next('storehouse', 0).includes(`${holdsAt(STRUCTURES_BY_ID.get('storehouse'), 1)} slots`));
  assert.ok(next('farm', 0).includes('room for 5 crops'));
  assert.ok(next('pen', 0).includes('1.5× as much'));
  pass('the next level says what it gives');
}

// --- a barracks shows its soldiers' orders, a market its sell orders -------------------
{
  const self = { duilt: { defenders: { orderOf: () => 'patrol' }, sellOrders: () => [], days: 0 } };
  assert.match(P.ordersHtml.call(self, { id: 'b' }), /data-soldier-order="patrol" aria-pressed="true"/);
  assert.match(P.sellOrdersHtml.call(self, { id: 'm', tier: 0 }), /Sell orders/);
  // Two methods of one name in a class: the later one wins without a word.
  const src = readFileSync(new URL('../src/ui/DuiltUI.js', import.meta.url), 'utf8');
  const names = [...src.matchAll(/^ {2}(?:async )?([a-zA-Z_]\w*)\([^)]*\) \{$/gm)].map((m) => m[1]).filter((n) => !/^(if|for|while|switch)$/.test(n));
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], 'no method is written twice');
  pass('soldier orders and sell orders no longer share a name');
}

assert.deepEqual([counted(1, 'Leaves'), counted(1, 'Carrots'), counted(5, 'Oak Log'), counted(3, 'Stone'), counted(1, 'Glass'), counted(2, 'Coins')],
  ['1 leaf', '1 carrot', '5 oak logs', '3 stone', '1 glass', '2 coins']);
pass('counts read right');
