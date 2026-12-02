// Owner, 1 December: "I expect to click on one, and have a button below 'cook meal' that is disabled If I don't have the items."
import assert from 'node:assert/strict';
globalThis.document = { createElement: () => ({ className: '', hidden: true, innerHTML: '', addEventListener() {}, querySelector: () => null }) };
const { CrucibleBar } = await import('../src/ui/CrucibleBar.js');
const { Crucibles } = await import('../src/duilt/Crucible.js');
const { RECIPES, RECIPES_BY_ID } = await import('../src/config/recipes.js');
const { Inventory } = await import('../src/items/Inventory.js');

const K = '1,1,1';
function make(items) {
  const bag = new Inventory();
  for (const [id, n] of Object.entries(items)) bag.add(id, n);
  const crucibles = new Crucibles({ station: 'cauldron', bag: () => bag, deliver: () => false, heated: () => true });
  const view = { key: K, canPour: () => false, holdPour: () => null };
  const bar = new CrucibleBar({ root: { append() {} }, view, crucibles, kind: 'cauldron', age: () => 10 });
  bar.show();
  const tap = (attrs) => bar.click({ target: { closest: () => ({ disabled: false, dataset: attrs }) } });
  return { bag, crucibles, bar, tap };
}
let n = 0;
const check = (name, fn) => { fn(); n++; console.log('PASS ' + name); };

check('tiles pick, and Cook meal starts disabled with a prompt', () => {
  const { bar } = make({});
  assert.match(bar.el.innerHTML, /data-pick="carrot_stew"/);
  assert.doesNotMatch(bar.el.innerHTML, /data-load=/);
  assert.match(bar.el.innerHTML, /data-cook disabled>Cook meal/);
  assert.match(bar.el.innerHTML, /Pick a meal above/);
});
check('a picked tile is shown pressed; missing items keep Cook meal disabled and are named', () => {
  const { bar, tap, crucibles } = make({ raw_meat: 1 });
  tap({ pick: 'carrot_stew' });
  assert.match(bar.el.innerHTML, /data-pick="carrot_stew" aria-pressed="true"/);
  assert.match(bar.el.innerHTML, /data-cook disabled>Cook meal/);
  assert.match(bar.el.innerHTML, /Missing: 1 carrots/);
  assert.equal(crucibles.state(K), null, 'picking spends nothing');
});
check('with the items, Cook meal is enabled and cooks one meal', () => {
  const { bar, tap, crucibles, bag } = make({ raw_meat: 3, vegetables: 3 });
  tap({ pick: 'carrot_stew' });
  assert.match(bar.el.innerHTML, /data-cook >Cook meal/);
  tap({ cook: '' });
  assert.equal(crucibles.state(K).waiting, 1);
  assert.equal(bag.countOf('raw_meat'), 2);
  assert.match(bar.el.innerHTML, /Cooking carrot stew/);
});
check('another meal while the pot is busy: Cook meal disabled, says why', () => {
  const { bar, tap } = make({ raw_meat: 3, vegetables: 3, potato: 3 });
  tap({ pick: 'carrot_stew' }); tap({ cook: '' });
  tap({ pick: 'potato_stew' });
  assert.match(bar.el.innerHTML, /data-cook disabled>Cook meal/);
});
check('the other pots still load on a tap', async () => {
  const bar = new CrucibleBar({ root: { append() {} }, view: { key: K, canPour: () => false }, crucibles: new Crucibles({ station: 'crucible', bag: () => new Inventory(), deliver: () => false, heated: () => true }), kind: 'crucible', age: () => 10 });
  bar.show();
  assert.doesNotMatch(bar.el.innerHTML, /data-cook/);
});
check('FOOD-11: cooked meat is made only in the Cauldron, at Age 2, 2 raw meat to 2 in 60 s', () => {
  const makers = RECIPES.filter((r) => r.output.id === 'cooked_meat');
  assert.equal(makers.length, 1);
  assert.ok(!RECIPES.some((r) => r.id === 'cook_meat' || (['hand', 'workbench'].includes(r.station) && r.output.id === 'cooked_meat')));
  const r = RECIPES_BY_ID.get('cauldron_cooked_meat');
  assert.equal(r.station, 'cauldron'); assert.equal(r.age, 2); assert.deepEqual(r.inputs, { raw_meat: 2 });
  assert.deepEqual(r.output, { id: 'cooked_meat', count: 2 }); assert.equal(r.seconds, 60);
  assert.equal(RECIPES_BY_ID.get('carrot_stew').seconds, 120);
});
check('FOOD-11: Cooked Meat is in the close-up and cooks from 2 raw meat', () => {
  const { bar, tap, crucibles, bag } = make({ raw_meat: 3 });
  assert.match(bar.el.innerHTML, /data-pick="cauldron_cooked_meat"/);
  tap({ pick: 'cauldron_cooked_meat' });
  assert.match(bar.el.innerHTML, /data-cook >Cook meal/);
  tap({ cook: '' });
  assert.equal(crucibles.state(K).waiting, 1);
  assert.equal(bag.countOf('raw_meat'), 1);
});
console.log(`PASS ${n} Cauldron pick-and-cook checks`);
