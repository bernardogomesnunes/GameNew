import assert from 'node:assert/strict';
import { Mobs } from '../src/world/Mobs.js';
import { MOBS_BY_ID } from '../src/config/mobs.js';
import { ITEMS_BY_ID, ITEM_FOR_BLOCK } from '../src/config/items.js';
import { DRAGON_SCALE, DRAGON_CLAW } from '../src/config/blocks.js';
import { RECIPES } from '../src/config/recipes.js';
import { LOOT } from '../src/duilt/Loot.js';
import { landmarkDesigns } from '../src/world/landmarks.js';
import { readFileSync } from 'node:fs';

// IMP-45 (owner, 9 November): bigger dragons, fire, nests, scales and claws, the Dragon Axe.
const elder = MOBS_BY_ID.get('elder_dragon');
assert.ok(elder.body.l >= 8.5 && elder.head >= 3, 'the Elder Dragon is half as big again, with a big head');
for (const id of ['elder_dragon', 'fire_drake', 'frost_wyvern', 'storm_dragon']) {
  const s = MOBS_BY_ID.get(id);
  assert.ok(s.breath?.damage > 0 && s.sheds?.dragon_scale, `${id} breathes fire and sheds scales`);
  assert.deepEqual(s.biomes, [], `${id} lives only at a nest`);
}
console.log('PASS every dragon breathes fire, sheds, and keeps to a nest');

{
  const world = { getBlock: () => 0, surfaceHeight: () => 10, height: 64, collisionBoxAt: () => null, hasChunk: () => true, biomeIndex: () => 0 };
  const hurt = [];
  const mobs = new Mobs({ world, rand: () => 0.5, onBreath: (m, d) => hurt.push(d) });
  mobs.nests = [{ key: 'n1', x: 0, y: 10, z: 0, type: 'fire_drake' }];
  const player = { x: 5, y: 12, z: 5 };
  mobs.tendNests(player, 0);
  assert.equal(mobs.list.filter((m) => m.nest === 'n1').length, 1, 'a near nest gets its dragon');
  mobs.tendNests(player, 0);
  assert.equal(mobs.list.length, 1, 'only one');
  const d = mobs.list[0];
  d.breathIn = 0; d.y = player.y + 4;
  mobs.fly(d, 0.1, player);
  assert.equal(hurt[0], 3, 'within reach it breathes fire on you');
  assert.ok(d.breathing > 0 && d.breathAt, 'and the flames have somewhere to go');
  mobs.hit(d, 9999, 0, 0);
  d.dead = true; mobs.list.length = 0;
  mobs.tendNests(player, Date.now());
  assert.equal(mobs.list.length, 0, 'a slain nest dragon is a while coming back');
  console.log('PASS a nest keeps one dragon, which breathes fire and comes back only after a while');
}

assert.equal(ITEM_FOR_BLOCK.get(DRAGON_SCALE), 'dragon_scale');
assert.equal(ITEM_FOR_BLOCK.get(DRAGON_CLAW), 'dragon_claw');
const axe = RECIPES.find((r) => r.output.id === 'dragon_axe');
assert.ok(axe.inputs.dragon_scale > 0 && axe.inputs.dragon_claw > 0, 'the axe is made from scales and claws');
assert.equal(ITEMS_BY_ID.get('dragon_axe').kind, 'tool');
assert.ok(LOOT.dragon_nest.items.some(([id, chance]) => id === 'dragon_relic' && chance === 1), 'every hoard holds the relic');
assert.ok(landmarkDesigns().some((d) => d.kind === 'dragon_nest' && d.blocks.some((b) => b[3] === 13)), 'a nest has gold in it');
console.log('PASS scales and claws are blocks you break to pick up; the axe, the hoard and the relic');

const game = (readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/game/GameWar.js', import.meta.url), 'utf8'));
assert.ok(/tool\?\.id === 'dragon_axe' && target && !target\.god && !this\.floors\) return DRAGON_AXE_BLOW/.test(game), 'one blow, but not a god, nor down on the floors');
assert.ok(/regen: this\.selectedItemId === 'dragon_axe'/.test(game), 'held, you heal without eating');
console.log('PASS the Dragon Axe fells anything but a god, and heals you while held');

// Owner, 16 November: "pick a dragon egg and hatch it, and it would be my pet and defend me".
{
  const { EGG_DRAGON } = await import('../src/config/blocks.js');
  assert.equal(ITEM_FOR_BLOCK.get(EGG_DRAGON), 'egg_dragon');
  assert.ok(landmarkDesigns().some((d) => d.kind === 'dragon_nest' && d.blocks.some((b) => b[3] === EGG_DRAGON)), 'every nest holds an egg');
  const world = { getBlock: () => 0, surfaceHeight: () => 10, height: 64, collisionBoxAt: () => null, hasChunk: () => true, biomeIndex: () => 0 };
  const burnt = [], scorched = [];
  const mobs = new Mobs({ world, rand: () => 0.5, onBreath: (m, d) => scorched.push(d), onPetBreath: (m, foe, d) => burnt.push([foe, d]) });
  const pet = mobs.make(MOBS_BY_ID.get('fire_drake'), 0, 18, 0);
  pet.owned = true; pet.breathIn = 0;
  mobs.list.push(pet);
  const player = { x: 40, y: 10, z: 0 };
  mobs.fly(pet, 0.1, player);
  assert.deepEqual(pet.home, { x: 40, z: 0 }, 'your dragon circles over you');
  assert.equal(scorched.length, 0, 'and never breathes at you');
  const raider = { x: 42, y: 10, z: 2 };
  pet.foe = raider; pet.x = 40; pet.y = 18; pet.breathIn = 0;
  mobs.fly(pet, 0.1, player);
  assert.equal(burnt[0][0], raider, 'it burns what came for you');
  assert.equal(burnt[0][1], 6, 'twice as hard as a wild one breathes');
  console.log('PASS a dragon egg in every nest; your hatched dragon follows you and burns what comes for you');
}
// Playing the whole game, 28 December: every nest lies outside your land, and the border refused the egg to everybody.
{
  const { applyChanges } = await import('../src/game/GameBuild.js');
  const { EGG_DRAGON } = await import('../src/config/blocks.js');
  const said = [];
  const game = (age) => ({
    world: { isIndestructible: () => false, gen: { biomes: { centreX: 0 } } },
    withUprooted: (c) => c, withBedHalves: (c) => c, withDoorHalves: (c) => c, withPlants: (c) => c,
    ui: { toast: (t) => said.push(t) },
    duilt: { age, territory: { contains: () => false }, structures: { blocking: () => { throw new Error('past the border'); } } },
  });
  const at = { x: 900, y: 105, z: 0 };
  assert.throws(() => applyChanges.call(game(9), [{ ...at, prev: EGG_DRAGON, next: 0 }]), /past the border/, 'the egg comes away outside your land');
  assert.equal(said.length, 0);
  assert.equal(applyChanges.call(game(9), [{ ...at, prev: 0, next: EGG_DRAGON }]), false, 'but is not set down there');
  assert.equal(applyChanges.call(game(9), [{ ...at, prev: 1, next: 0 }]), false, 'nor is anything else dug there');
  assert.equal(said.at(-1).body, 'Finish this age to push the border out');
  applyChanges.call(game(12), [{ ...at, prev: 1, next: 0 }]);
  assert.equal(said.at(-1).body, 'You can build and dig inside your border', 'after the last Age no other pushes the border out');
  console.log('PASS a dragon egg can be taken from its nest, outside your land');
}
const g2 = (readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/game/GameWar.js', import.meta.url), 'utf8'));
assert.ok(/\[EGG_DRAGON\]: 'dragon_egg'/.test(g2) && /HATCHLINGS\[/.test(g2), 'a dragon egg hatches into one of the smaller dragons');
assert.ok(/this\.tickPetDragons\(\);/.test(g2), 'your dragons look for what is coming for you every frame');
console.log('PASS the egg hatches a young dragon, which picks its foe every frame');
