// Owner: "Can't dehydrate red mushrooms." A finished pale batch left on the tray locked the
// pot to pale, and the red tile was off with no reason. Finished goods now clear on a switch.
import assert from 'node:assert/strict';
globalThis.document = { createElement: () => ({ className: '', hidden: true, innerHTML: '', addEventListener() {}, querySelector: () => null }) };
const { CrucibleBar } = await import('../src/ui/CrucibleBar.js');
const { Crucibles } = await import('../src/duilt/Crucible.js');
const { Inventory } = await import('../src/items/Inventory.js');
const { ITEM_FOR_BLOCK } = await import('../src/config/items.js');
const { BIOMES } = await import('../src/config/biomes.js');

const K = '2,3,4';
let n = 0;
const check = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
function make(items, { deliver = () => false, kind = 'dehydrator', station = 'dehydrator' } = {}) {
  const bag = new Inventory();
  for (const [id, c] of Object.entries(items)) bag.add(id, c);
  const crucibles = new Crucibles({ station, bag: () => bag, deliver, heated: () => true });
  const bar = new CrucibleBar({ root: { append() {} }, view: { key: K, canPour: () => false, holdPour: () => null }, crucibles, kind, age: () => 10 });
  bar.show();
  const tap = (attrs) => bar.click({ target: { closest: () => ({ disabled: false, dataset: attrs }) } });
  return { bag, crucibles, bar, tap };
}

check('every red mushroom block the world makes drops mushroom_red', () => {
  assert.equal(ITEM_FOR_BLOCK.get(565), 'mushroom_red');
  const reds = BIOMES.flatMap((b) => [...(b.scatter ?? []).map((s) => s.block), ...(b.patches ?? []).flatMap((p) => p.blocks), ...(b.fallenLogs?.mushrooms ?? [])]).filter((b) => b >= 565 && b <= 567);
  assert.ok(reds.length > 0);
  for (const b of reds) assert.ok(ITEM_FOR_BLOCK.get(b)?.startsWith('mushroom_'));
});

check('finished pale on the tray: red loads, the dried pale goes to the bag', () => {
  const { bag, crucibles } = make({ mushroom_red: 12, mushroom_pale: 8 });
  assert.equal(crucibles.load(K, 'dry_pale', 2).ok, true);
  crucibles.tick(100);
  assert.equal(crucibles.state(K).molten, 2);
  const r = crucibles.load(K, 'dry_red', 1);
  assert.equal(r.ok, true); assert.equal(r.took, 4);
  assert.equal(bag.countOf('dried_pale'), 4);
  assert.equal(crucibles.state(K).recipeId, 'dry_red');
  assert.equal(bag.countOf('mushroom_red'), 8);
});

check('finished goods go to a storehouse when the bag is full', () => {
  const got = [];
  const { bag, crucibles } = make({ mushroom_red: 4, mushroom_pale: 4 }, { deliver: (p) => { got.push(p); return true; } });
  crucibles.load(K, 'dry_pale', 1); crucibles.tick(40);
  bag.roomFor = () => 0;
  assert.equal(crucibles.load(K, 'dry_red', 1).ok, true);
  assert.deepEqual(got, [{ dried_pale: 2 }]);
});

check('goods that fit nowhere refuse with "Take out the dried pale mushroom first."', () => {
  const { bag, crucibles } = make({ mushroom_red: 4, mushroom_pale: 4 });
  crucibles.load(K, 'dry_pale', 1); crucibles.tick(40);
  bag.roomFor = () => 0;
  const r = crucibles.load(K, 'dry_red', 1);
  assert.equal(r.ok, false); assert.equal(r.reason, 'Take out the dried pale mushroom first.');
  assert.equal(bag.countOf('mushroom_red'), 4, 'no mushrooms spent');
  assert.equal(crucibles.state(K).recipeId, 'dry_pale');
});

check('a pot still drying another kind refuses, and says "Drying lilac now."', () => {
  const { bar, crucibles, bag } = make({ mushroom_red: 8, mushroom_lilac: 4 });
  crucibles.load(K, 'dry_lilac', 1);
  assert.equal(crucibles.load(K, 'dry_red', 1).reason, 'Drying lilac now.');
  bar.render();
  assert.match(bar.el.innerHTML, /data-load="dry_red"[^>]*disabled/);
  assert.match(bar.el.innerHTML, /Drying lilac now\./);
  assert.equal(bag.countOf('mushroom_red'), 8);
});

check('red with 1 to 3 mushrooms: tile disabled, "Need 4 red mushrooms, you have N"', () => {
  for (const have of [1, 2, 3]) {
    const { bar, crucibles } = make({ mushroom_red: have });
    assert.match(bar.el.innerHTML, /data-load="dry_red"[^>]*disabled/);
    assert.match(bar.el.innerHTML, new RegExp(`Need 4 red mushrooms, you have ${have}`));
    assert.equal(crucibles.load(K, 'dry_red', 1).reason, 'Not enough in your bag.');
  }
  const { bar } = make({ mushroom_red: 4 });
  assert.doesNotMatch(bar.el.innerHTML, /data-load="dry_red"[^>]*disabled/);
  assert.doesNotMatch(bar.el.innerHTML, /Need 4 red/);
});

check('a tap on red over finished pale loads it and says what came out', () => {
  const { bar, crucibles, bag, tap } = make({ mushroom_red: 4, mushroom_pale: 4 });
  crucibles.load(K, 'dry_pale', 1); crucibles.tick(40);
  bar.render();
  assert.match(bar.el.innerHTML, /Takes out the 2 dried pale first/);
  tap({ load: 'dry_red' });
  assert.match(bar.el.innerHTML, /Took out 2\. Loaded 1\./);
  assert.equal(bag.countOf('dried_pale'), 2);
  assert.equal(crucibles.state(K).recipeId, 'dry_red');
});

check('the Kiln Oven and the crucible show the short text too', () => {
  const kiln = make({ clay: 1 }, { kind: 'kiln', station: 'kiln_oven' });
  assert.match(kiln.bar.el.innerHTML, /Need \d+ [a-z ]+, you have \d/);
  const cru = make({}, { kind: 'crucible', station: 'crucible' });
  assert.match(cru.bar.el.innerHTML, /you have 0/);
});

check('the Cauldron keeps picking: tiles stay on, no short text', () => {
  const c = make({}, { kind: 'cauldron', station: 'cauldron' });
  assert.match(c.bar.el.innerHTML, /data-pick="carrot_stew"/);
  assert.doesNotMatch(c.bar.el.innerHTML, /data-pick="carrot_stew"[^>]*disabled/);
  assert.doesNotMatch(c.bar.el.innerHTML, /Need \d/);
});

check('12 dried pale waiting: red and lilac tiles are enabled and say "Takes out the 12 dried pale first"; a tap loads with no hold', () => {
  const { bar, crucibles, bag, tap } = make({ mushroom_red: 4, mushroom_lilac: 4, mushroom_pale: 24 });
  crucibles.load(K, 'dry_pale', 6); crucibles.tick(200);
  assert.equal(crucibles.state(K).molten, 6);
  bar.render();
  assert.match(bar.el.innerHTML, /Takes out the 12 dried pale first/);
  assert.doesNotMatch(bar.el.innerHTML, /data-load="dry_red"[^>]*disabled/);
  assert.doesNotMatch(bar.el.innerHTML, /data-load="dry_lilac"[^>]*disabled/);
  tap({ load: 'dry_lilac' });
  assert.equal(bag.countOf('dried_pale'), 12);
  assert.equal(crucibles.state(K).recipeId, 'dry_lilac');
});

console.log(`${n} passed`);
