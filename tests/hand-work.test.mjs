// WORK-2: four hand-work mini games (forest, quarry, mine, farm). The forest, the farm, the pen and the quarry are 3D close-ups (MINI-3, MINI-5, MINI-10, MINI-12).
import * as THREE from 'three';
import { generateDuiltWorld } from '../src/world/StarterWorld.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { HandWork, HAND_GAMES, QUARRY_ROUND, QUARRY_CRACKS, gameFor, markerAt, landed, nextTarget, yieldFor, describeMade, isPickaxeItem, SWINGS, MIN_REST } from '../src/duilt/HandWork.js';
import { SETTLERS } from '../src/config/settlers.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

// --- the bar ------------------------------------------------------------------
ok('six games: forest, quarry, mine, farm, pen, temple', Object.keys(HAND_GAMES).join() === 'forest,quarry,mine,farm,pen,temple');
ok('other buildings have none', gameFor('house') === null && gameFor('market') === null && gameFor('pen').closeUp === 'pen');
ok('marker sweeps 0 to 1 and back', markerAt(0, 1) === 0 && markerAt(1, 1) === 1 && markerAt(2, 1) === 0 && Math.abs(markerAt(0.5, 1) - 0.5) < 1e-9 && Math.abs(markerAt(1.5, 1) - 0.5) < 1e-9);
ok('landed is inside half a width either side', landed(0.5, 0.5, 0.2) && landed(0.59, 0.5, 0.2) && !landed(0.61, 0.5, 0.2));
ok('the window always fits the bar', [0, 0.5, 0.999].every((r) => { const w = 0.26, t = nextTarget(w, () => r); return t - w / 2 >= 0 && t + w / 2 <= 1; }));
ok('every bar game is playable on a phone: window at least 18% of the bar, marker at most 1.1 bars a second', Object.values(HAND_GAMES).filter((g) => !g.closeUp).every((g) => g.width >= 0.18 && g.speed <= 1.1));
ok('the forest, the farm and the pen are close-ups with no bar fields', HAND_GAMES.forest.closeUp === 'tree' && HAND_GAMES.farm.closeUp === 'soil' && HAND_GAMES.pen.closeUp === 'pen' && ['speed', 'width', 'logs', 'hint'].every((k) => !(k in HAND_GAMES.forest) && !(k in HAND_GAMES.farm) && !(k in HAND_GAMES.pen)));
ok('the quarry is a close-up with no bar fields', HAND_GAMES.quarry.closeUp === 'quarry' && HAND_GAMES.quarry.tool === 'pickaxe' && ['speed', 'width', 'hint'].every((k) => !(k in HAND_GAMES.quarry)));
ok('mine bar: speed 0.6, width 0.28, no yield table', HAND_GAMES.mine.speed === 0.6 && HAND_GAMES.mine.width === 0.28 && !('yields' in HAND_GAMES.mine));
ok('the window never leaves the bar at the new widths', [HAND_GAMES.mine.width].every((w) => [0, 0.5, 0.999, 1].every((r) => { const t = nextTarget(w, () => r); return t - w / 2 >= -1e-9 && t + w / 2 <= 1 + 1e-9; })));
ok('quarry round pays 8 stone and 1 each of white, grey, orange and turquoise stone', JSON.stringify(HAND_GAMES.quarry.yields) === '{"stone":8,"stone_white":1,"stone_grey":1,"stone_orange":1,"stone_turquoise":1}' && HAND_GAMES.quarry.yields === QUARRY_ROUND && QUARRY_CRACKS === 3);
{
  const row = (h) => { const m = yieldFor(QUARRY_ROUND, h); return `${m.stone ?? 0}+${m.stone_white ?? 0}${m.stone_grey ?? 0}${m.stone_orange ?? 0}${m.stone_turquoise ?? 0}`; };
  ok('made list by cracks 0..3 is 0+0000, 3+0000, 5+1111, 8+1111', [0, 1, 2, 3].map(row).join() === '0+0000,3+0000,5+1111,8+1111');
  ok('goods text uses and, singular for 1', describeMade({ stone: 5, stone_white: 2 }, (id) => (id === 'stone' ? 'Stone' : 'White Stone')) === '5 stone and 2 white stone' && describeMade({ stone: 2, stone_white: 1 }) === '2 stone and 1 stone_white' && describeMade({}) === '');
}
ok('the mine keeps its bar until MINI-13', !HAND_GAMES.mine.closeUp);

// --- the rules ----------------------------------------------------------------
const scene = new THREE.Scene();
const { world } = generateDuiltWorld({ sizeX: 96, sizeZ: 96, height: 64, seed: 4 });
const game = () => {
  const g = new DuiltGame({ world, scene, bus: null });
  const mk = (type, extra = {}) => {
    const s = { id: g.structures.nextId++, type, region: { minX: 0, maxX: 5, minY: 40, maxY: 42, minZ: 0, maxZ: 5 }, valid: true, locked: true, claimedAt: Date.now(), lastPaidAt: Date.now(), brokenReason: null, excludes: [], tier: 0, ...extra };
    g.structures.structures.push(s);
    return s;
  };
  return { g, mk };
};
const secondsPerItem = (g, s) => {
  const t = g.handProduces(s);
  return g.handWork.cycleSeconds(s) / (Object.values(t).reduce((n, v) => n + v, 0) * (1 + SETTLERS.workBonus));
};
{
  const { g, mk } = game();
  const forest = mk('forest'), quarry = mk('quarry'), mine = mk('mine'), farm = mk('farm');
  g.inventory.add('axe', 1);
  ok('a quarry needs a pickaxe', !g.handWork.status(quarry).ok && /pickaxe/.test(g.handWork.status(quarry).reason));
  g.inventory.add('pickaxe', 1);
  ok('all four can be worked at the start (farm needs a seed)', [forest, quarry, mine].every((s) => g.handWork.status(s).ok) && !g.handWork.status(farm).ok);
  ok('an empty farm says to sow', /Sow a seed/.test(g.handWork.status(farm).reason));
  farm.seeds = ['carrot'];
  ok('a sown farm can be worked', g.handWork.status(farm).ok);
  ok('a house cannot', !g.handWork.status(mk('house')).ok);

  // A round of three hits at each game.
  for (const [name, s] of [['forest', forest], ['quarry', quarry], ['mine', mine], ['farm', farm]]) {
    const before = g.inventory.slots.reduce((n, x) => n + (x?.count ?? 0), 0);
    // MINI-3: the farm is the 3D soil game: farmRound gives 5 fresh produce and 1 seed, the crop stays sown.
    const r = name === 'farm' ? g.farmRound(s, 'carrot') : name === 'forest' ? g.treeRound(s, 'axe') : name === 'quarry' ? g.quarryRound(s, 'pickaxe') : g.handWorkRound(s, SWINGS);
    const got = Object.values(r.made).reduce((n, v) => n + v, 0);
    const after = g.inventory.slots.reduce((n, x) => n + (x?.count ?? 0), 0);
    if (name === 'forest') {
      ok('forest: the round makes 10 logs and nothing else', r.ok && r.made.wood === 10 && got === 10 && after - before === 10);
      ok(`forest: rests ${r.left}s, as long as 3 swings at a worker's pace`, r.left === Math.round(SWINGS * secondsPerItem(g, s)));
    } else if (name === 'farm') {
      ok('farm: 5 vegetables and 1 carrot seed, all in the bag', r.ok && r.made.vegetables === 5 && r.made.seeds_carrot === 1 && got === 6 && after - before === 6);
      ok('farm: the sown crop stays sown', s.seeds.join() === 'carrot');
      ok(`farm: rests ${r.left}s, the full 3-swing round`, r.left === Math.max(MIN_REST, Math.round(SWINGS * secondsPerItem(g, s))));
      ok('farm: a tap-bar round is refused while it rests', g.handWorkRound(s, 3).ok === false);
    } else {
      if (name === 'quarry') {
        ok('quarry: a round gives 8 stone and 1 each of the 4 coloured stones, in the bag', r.ok && r.made.stone === 8 && r.made.stone_white === 1 && r.made.stone_grey === 1 && r.made.stone_orange === 1 && r.made.stone_turquoise === 1 && got === 12 && after - before === 12);
        ok(`quarry: rest ${r.left}s is 3 cracks at a worker's pace`, r.left === Math.max(MIN_REST, Math.round(SWINGS * secondsPerItem(g, s))));
        ok('quarry: the pickaxe wears 1 an item made, 12', r.toolId === 'pickaxe' && r.wearLeft === 120 - 12 && g.inventory.findTool('pickaxe').slot.wear === 12);
      } else {
        ok(`${name}: 3 hits make 3 items, all of what the building makes`, r.ok && got === 3 && after - before === 3 && Object.keys(r.made).every((id) => id in g.handProduces(s)));
        // No faster than a worker with their bonus.
        const workerRate = 1 / secondsPerItem(g, s);
        ok(`${name}: rests ${r.left}s, so ${got} items are no faster than a worker`, got / r.left <= workerRate * 1.01);
      }
    }
    ok(`${name}: it rests, then refuses`, !g.handWork.status(s).ok && g.handWork.status(s).reason === 'Resting.');
    ok(`${name}: a second round is refused while resting`, (name === 'forest' ? g.treeRound(s, 'axe') : name === 'quarry' ? g.quarryRound(s, 'pickaxe') : g.handWorkRound(s, 3)).ok === false);
    g.handWork.tick(r.left - 1);
    ok(`${name}: still resting a second before the end`, !g.handWork.status(s).ok);
    g.handWork.tick(1);
    ok(`${name}: ready again after the rest`, g.handWork.status(s).ok);
  }

  // A bar round is refused at a close-up building, and a quarry hit count is capped.
  ok('the tap-bar round is refused at a forest', g.handWorkRound(forest, 3).ok === false);
  ok('hits are capped at the swings', Object.values(g.handWorkRound(mine, 99).made).reduce((n, v) => n + v, 0) === 3);
  ok('a quarry needs the pickaxe in hand: no pickaxe given, no goods, no rest', (() => { g.handWork.tick(9999); const r = g.quarryRound(quarry, 'axe'); return !r.ok && /pickaxe/.test(r.reason) && g.handWork.left(quarry) === 0; })());
  ok('a pickaxe about to break is spent and the round still pays', (() => { g.inventory.findTool('pickaxe').slot.wear = 110; const r = g.quarryRound(quarry, 'pickaxe'); g.handWork.tick(9999); return r.ok && r.tool === 'worn' && r.wearLeft === 0 && !g.inventory.findTool('pickaxe'); })());
  g.inventory.add('pickaxe', 1);
  g.handWork.tick(9999);
  const miss = g.handWorkRound(mine, 0);
  ok('no hit: nothing made, short rest', miss.ok && Object.keys(miss.made).length === 0 && miss.left === MIN_REST);
  g.handWork.tick(9999);

  // The axe check is the default for a forest.
  const bare = game();
  const f2 = bare.mk('forest');
  bare.g.inventory.slots = bare.g.inventory.slots.map(() => null);
  ok('a forest is refused without an axe', !bare.g.handWork.status(f2).ok && /axe/.test(bare.g.handWork.status(f2).reason));

  // A villager at work: refused.
  g.settlers.people.push({ id: 1, name: 'Ana', homeId: 99, workId: quarry.id, hungry: false, band: 'content', mood: 80 });
  ok('refused while a villager works there', !g.handWork.status(quarry).ok && /villager/.test(g.handWork.status(quarry).reason));
  ok('another building is still free to work', g.handWork.status(mine).ok);

  // Save and load.
  g.handWorkRound(mine, 2);
  const left = g.handWork.left(mine);
  const saved = JSON.parse(JSON.stringify(g.toJSON()));
  ok('the rest is in the save', saved.handWork.some((e) => e.id === mine.id && e.left > 0));
  const back = new DuiltGame({ world, scene, bus: null });
  back.loadJSON(saved);
  ok('the rest survives a reload', Math.abs(back.handWork.left(back.structures.list().find((s) => s.id === mine.id)) - left) <= 1);
  const old = JSON.parse(JSON.stringify(saved));
  delete old.handWork;
  const older = new DuiltGame({ world, scene, bus: null });
  older.loadJSON(old);
  ok('a save with no hand work loads with no rest', older.handWork.left(older.structures.list().find((s) => s.id === mine.id)) === 0);
}
{
  // Nothing fits: the round is refused and costs no rest.
  const hw = new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 100, deliver: () => false });
  const s = { id: 1, type: 'mine', valid: true };
  const r = hw.finish(s, 2);
  ok('no room: refused, and no rest started', !r.ok && /No room/.test(r.reason) && hw.left(s) === 0);
  const junk = new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 100, deliver: () => true });
  junk.loadJSON([{ id: 'x', left: 5 }, { id: 2, left: NaN }, { id: 3, left: 99999, credit: { a: 1, b: 'z' } }, null]);
  let got = null;
  const only = new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 100, deliver: (m) => { got = m; return true; } });
  only.finish(s, 3);
  ok('a bar round gives items from the produce table', got?.stone === 3);
  const q = new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 100, deliver: () => false });
  ok('no room means nothing given and no rest', !q.finish(s, 3).ok && q.left(s) === 0);
  ok('bad saved rows are dropped and rest is capped', junk.state.size === 1 && junk.state.get(3).left === 3600 && !('b' in junk.state.get(3).credit));
}

// --- MINI-11b: planItems, credit, items rest, the pickaxe check, Leave cancels ----------
{
  const { g, mk } = game();
  const quarry = mk('quarry'), mine = mk('mine');
  ok('tier 0 full rests: quarry 4:30, mine 5:00', g.handWork.fullRest(quarry) === 270 && g.handWork.fullRest(mine) === 300);
  const tbl = { copper_ore: 3, stone: 2, coal: 1 };
  const mkHw = () => new HandWork({ produces: () => tbl, cycleSeconds: () => 450, deliver: () => true });
  const s = { id: 5, type: 'mine', valid: true };
  // 300 rounds of 3: the old finish and planItems + finishMade pick the same items.
  const a = mkHw(), b = mkHw();
  let same = true, tallyA = {}, tallyB = {};
  for (let i = 0; i < 300; i++) {
    const ra = a.finish(s, 3);
    const plan = b.planItems(s, 3);
    const made = {};
    for (const id of plan.items) made[id] = (made[id] ?? 0) + 1;
    const rb = b.finishMade(s, made, { credit: plan.credit, items: 3 });
    same &&= JSON.stringify(ra.made) === JSON.stringify(rb.made) && ra.left === rb.left;
    for (const [k, v] of Object.entries(ra.made)) tallyA[k] = (tallyA[k] ?? 0) + v;
    for (const [k, v] of Object.entries(rb.made)) tallyB[k] = (tallyB[k] ?? 0) + v;
    a.state.get(s.id).left = 0; b.state.get(s.id).left = 0;
  }
  ok('300 rounds: planItems with finishMade gives the same items and rests as finish', same && JSON.stringify(tallyA) === JSON.stringify(tallyB));
  ok('the long-run mix follows the table 3:2:1 (450, 300, 150 of 900)', tallyB.copper_ore === 450 && tallyB.stone === 300 && tallyB.coal === 150);
  const c = mkHw();
  const p1 = c.planItems(s, 3);
  ok('planItems saves nothing', c.state.size === 0 && p1.items.length === 3);
  ok('planItems twice gives the same plan', JSON.stringify(c.planItems(s, 3)) === JSON.stringify(p1));
  c.finishMade(s, { stone: 3 }, { credit: p1.credit, items: 3 });
  ok('finishMade saves the credit when it pays', JSON.stringify(c.state.get(s.id).credit) === JSON.stringify(p1.credit));
  const d = new HandWork({ produces: () => tbl, cycleSeconds: () => 450, deliver: () => false });
  const refused = d.finishMade(s, { stone: 3 }, { credit: { stone: 9 }, items: 3 });
  ok('a refusal saves no credit and starts no rest', !refused.ok && d.state.size === 0);
  ok('items sets the rest: 3 items 4:30 and 0 items MIN_REST at a 90 s item', (() => { const h = new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 135, deliver: () => true }); return h.finishMade(s, {}, { items: 3 }).left === 270 && h.finishMade({ ...s, id: 6 }, {}, { items: 0 }).left === MIN_REST; })());
  ok('without items the rest is a full round', (() => { const h = new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 135, deliver: () => true }); return h.finishMade(s, { stone: 1 }).left === h.fullRest(s); })());

  // The pickaxe check: a close-up quarry or mine needs one; the bar games need none yet.
  const worn = [];
  const pk = new HandWork({ produces: () => ({ stone: 1 }), cycleSeconds: () => 135, deliver: () => true, hasPickaxe: () => false, useTool: (id, n) => { worn.push([id, n]); return null; } });
  const q = { id: 8, type: 'mine', valid: true };
  ok('the bar mine needs no pickaxe', pk.status(q).ok);
  HAND_GAMES.mine.closeUp = 'mine';
  try {
    ok('a close-up mine without a pickaxe says how to make one', !pk.status(q).ok && pk.status(q).reason === 'You need a pickaxe. Make a Stone Pickaxe from wood and stone.');
    ok('a refused finish wears nothing and rests nothing', !pk.finishMade(q, { stone: 3 }, { tool: { id: 'pickaxe', wear: 7 }, items: 3 }).ok && worn.length === 0 && pk.left(q) === 0);
    pk.hasPickaxe = () => true;
    ok('with a pickaxe it can be worked', pk.status(q).ok);
    ok('a pickaxe round charges 7 wear and rests 4:30', pk.finishMade(q, { stone: 3 }, { tool: { id: 'pickaxe', wear: 7 }, items: 3 }).left === 270 && worn[0][1] === 7);
  } finally { delete HAND_GAMES.mine.closeUp; }
  ok('isPickaxeItem knows the pickaxes and not the axe', isPickaxeItem('pickaxe') && !isPickaxeItem('axe') && !isPickaxeItem('apple'));
  ok('the game wires a pickaxe check to the bag', (() => { const x = game(); const before = x.g.handWork.hasPickaxe(); x.g.inventory.add('pickaxe', 1); return before === false && x.g.handWork.hasPickaxe() === true; })());
}
console.log(f ? `${f} failed` : 'all passed');
process.exit(f ? 1 : 0);
