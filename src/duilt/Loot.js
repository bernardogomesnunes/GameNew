import { hash01 } from '../world/ChunkGen.js';
import { FRUITS, ANY_FRUIT } from '../config/items.js';

/**
 * What's in a chest you find (Phase 7c): one left on a deep cave floor, in
 * a bandit's tent, or in the hermit's hut. Decided with the user: the ring
 * ores are "found in chests or deep in the caves as a very rare material".
 *
 * Rolled from where the chest stands and the world's seed, the first time
 * it's opened (or broken) — so the same chest always holds the same things,
 * and there's nothing to gain by leaving and coming back.
 *
 * Each table entry: [item, chance, min, max]. `ring` is the chance of a
 * ring ore — Sunstone or Nightstone, whichever the roll says.
 */
export const LOOT = {
  // UNDER-5: the mines in the walls of the great caves. The first one's last chest has the goblins' ledger in it.
  deep_mine: {
    name: 'The last shift\'s chest',
    items: [['iron_ingot', 0.8, 2, 6], ['copper_ingot', 0.6, 2, 6], ['gold', 0.5, 1, 4], ['coal', 0.9, 6, 14], ['torch', 0.8, 4, 10], ['cooked_meat', 0.5, 1, 3], ['old_seeds', 0.15, 1, 2], ['amethyst', 0.2, 1, 3], ['coin', 0.7, 8, 24]],
    ring: 0.1,
  },
  deep_mine_ledger: { name: 'A ledger, wrapped in oilcloth', items: [['goblin_ledger', 1, 1, 1], ['coal', 1, 8, 8], ['iron_ingot', 1, 4, 4], ['coin', 1, 20, 20]], ring: 0 },
  // UNDER-6: the two chests at the back of a goblin town's bunker. Taking from one is robbing them.
  // UNDER-7: a vault's three chests hold the same things every time.
  vault_armour: { name: 'The vault: armour', items: [['armour_diamond_head', 1, 1, 1], ['armour_diamond_body', 1, 1, 1], ['armour_diamond_legs', 1, 1, 1], ['armour_diamond_feet', 1, 1, 1], ['shield_diamond', 1, 1, 1], ['coin', 1, 300, 300]], ring: 0 },
  vault_weapons: { name: 'The vault: weapons', items: [['sword_diamond', 1, 1, 1], ['bow', 1, 1, 1], ['arrow', 1, 64, 64], ['ruby', 1, 4, 4], ['coin', 1, 300, 300]], ring: 0 },
  vault_tools: { name: 'The vault: tools', items: [['pickaxe_diamond', 1, 1, 1], ['axe_diamond', 1, 1, 1], ['shovel_diamond', 1, 1, 1], ['diamond', 1, 6, 6], ['coin', 1, 300, 300]], ring: 0 },
  goblin_bunker: { name: 'The goblins\' savings', items: [['gold', 1, 6, 12], ['diamond', 0.8, 1, 3], ['ruby', 0.6, 1, 3], ['amethyst', 0.8, 2, 6], ['old_seeds', 0.5, 2, 4], ['iron_ingot', 0.8, 6, 12], ['coin', 1, 40, 80]], ring: 0.15 },
  // UNDER-2: the four chests behind the library's shelves (world/library.js). Every one holds the same in every world.
  library_seeds: { name: 'A jar of seeds, kept dry', items: [['old_seeds', 1, 6, 6], ['any_fruit', 1, 2, 2]], ring: 0 },
  library_garden: { name: 'A gardener\'s chest', items: [['hoe', 1, 1, 1], ['seeds_cabbage', 1, 4, 4], ['torch', 1, 8, 8]], ring: 0 },
  library_armour: { name: 'Somebody\'s armour, folded',
    items: [['armour_leather_head', 1, 1, 1], ['armour_leather_body', 1, 1, 1], ['armour_leather_legs', 1, 1, 1], ['armour_leather_feet', 1, 1, 1]], ring: 0 },
  library_road: { name: 'Packed for the road', items: [['sword_stone', 1, 1, 1], ['cooked_meat', 1, 4, 4], ['coin', 1, 25, 25], ['iron_ingot', 1, 4, 4]], ring: 0 },
  // FISH-3: a chest on the bed of deep water, and the two in the dry room of the drowned cellar, the same in every world.
  sunken: { name: 'A sunken chest', items: [['gold', 0.8, 2, 5], ['pearl', 0.5, 1, 1], ['amethyst', 0.4, 1, 2], ['copper_ingot', 0.5, 2, 5], ['glass', 0.4, 2, 4], ['ruby', 0.12, 1, 1], ['coin', 1, 15, 40]], ring: 0.08 },
  drowned_tide: { name: 'Boots, still dry', items: [['armour_tide_feet', 1, 1, 1], ['pearl', 1, 2, 2], ['coin', 1, 60, 60]], ring: 0 },
  drowned_gold: { name: 'The keeper\'s savings', items: [['gold', 1, 8, 8], ['amethyst', 1, 3, 3], ['ruby', 1, 1, 1], ['coin', 1, 120, 120]], ring: 0 },
  cave: {
    name: 'An old chest',
    items: [['gold', 0.7, 2, 5], ['iron_ingot', 0.5, 1, 3], ['copper_ingot', 0.4, 1, 3], ['cooked_meat', 0.3, 1, 3], ['lantern', 0.25, 1, 1], ['coffee', 0.2, 1, 2], ['coin', 0.6, 5, 20]],
    ring: 0.3,
  },
  camp: {
    name: 'The bandits\' takings',
    items: [['gold', 0.85, 1, 4], ['cooked_meat', 0.6, 2, 4], ['iron_ingot', 0.35, 1, 2], ['wool', 0.3, 1, 3], ['sword_stone', 0.12, 1, 1], ['beer', 0.5, 1, 3], ['kombucha', 0.2, 1, 2], ['coin', 0.8, 6, 24]],
    ring: 0.12,
  },
  hermit: {
    name: 'The hermit\'s chest',
    items: [['any_fruit', 0.8, 2, 5], ['seeds_cabbage', 0.7, 2, 4], ['egg', 0.3, 1, 3], ['lantern', 0.4, 1, 1], ['gold', 0.4, 1, 2], ['kombucha', 0.4, 1, 2], ['seeds_coffee', 0.5, 2, 4], ['coffee_beans', 0.4, 2, 5], ['coin', 0.35, 2, 8]],
    ring: 0.2,
  },
  // Places to find (playtest, P4): "all with a chest with goodies: armour,
  // weapons, food, and a super rare ring-crafting item."
  // The Stone Kingdom (Phase 7e): its armoury and market stalls.
  kingdom: {
    name: 'A chest of the Stone Kingdom',
    items: [['iron_ingot', 0.7, 2, 5], ['dark_stone', 0.6, 4, 10], ['gold', 0.6, 2, 6], ['sword_iron', 0.25, 1, 1],
      ['armour_stone_head', 0.2, 1, 1], ['armour_stone_body', 0.15, 1, 1], ['armour_stone_legs', 0.15, 1, 1], ['armour_stone_feet', 0.2, 1, 1],
      ['beer', 0.4, 1, 3], ['cooked_meat', 0.5, 1, 3], ['coin', 0.7, 10, 30]],
    ring: 0.06,
  },
  // A tree tribe's chest (world/landmarks.js): what the forest gives, and
  // the bows they hunt with. Take from it and the tribe sees.
  tribe: {
    name: 'The tree people\'s chest',
    items: [['any_fruit', 0.8, 3, 6], ['hemp_fibre', 0.6, 2, 5], ['string', 0.5, 1, 3], ['arrow', 0.6, 4, 12], ['bow', 0.25, 1, 1],
      ['seeds_hemp', 0.5, 2, 4], ['kombucha', 0.35, 1, 2], ['armour_leather_body', 0.15, 1, 1], ['gold', 0.4, 1, 3], ['coin', 0.5, 4, 14]],
    ring: 0.08,
  },
  // A house in a living city (world/cities.js): what people keep at home.
  // Take from it and the guards hear of it.
  city: {
    name: 'A chest in someone\'s house',
    items: [['cooked_meat', 0.5, 1, 3], ['wool', 0.4, 1, 4], ['gold', 0.4, 1, 3],
      ['beer', 0.4, 1, 2], ['lantern', 0.2, 1, 1], ['painting', 0.1, 1, 1], ['coin', 0.8, 5, 20]],
    ring: 0.03,
  },
  // A god's stash, in his cube (world/godCube.js): laid in when the cube is,
  // not rolled — this is only its name, and what it holds.
  god_stash: {
    name: 'The god\'s stash',
    items: [['god_wand', 1, 1, 1], ['diamond', 1, 4, 8], ['coin', 1, 2500, 3000]],
    ring: 0,
  },
  // A Stone Kingdom outpost's armoury (backlog batch 2: "very good loot").
  outpost: {
    name: 'The fort\'s armoury',
    items: [['iron_ingot', 0.8, 3, 8], ['dark_stone', 0.6, 4, 12], ['gold', 0.6, 2, 6], ['sword_dark', 0.25, 1, 1],
      ['armour_stone_head', 0.3, 1, 1], ['armour_stone_body', 0.25, 1, 1], ['armour_stone_legs', 0.25, 1, 1], ['armour_stone_feet', 0.3, 1, 1],
      ['diamond', 0.35, 1, 3], ['ruby', 0.35, 1, 2], ['arrow', 0.5, 6, 16], ['coin', 0.9, 20, 50]],
    ring: 0.2,
  },
  caravan: {
    name: 'The dune caravans\' supplies',
    items: [['gold', 0.5, 1, 4], ['coffee_beans', 0.6, 2, 5], ['kombucha', 0.35, 1, 2], ['string', 0.4, 2, 5], ['iron_ingot', 0.25, 1, 2], ['coin', 0.9, 12, 35]],
    ring: 0.08,
  },
  mossfolk: {
    name: 'The mossfolk\'s offering chest',
    items: [['any_fruit', 0.8, 3, 7], ['seeds_cabbage', 0.6, 2, 5], ['hemp_fibre', 0.55, 2, 5], ['firefly_lantern', 0.25, 1, 1], ['kombucha', 0.3, 1, 2], ['coin', 0.4, 3, 12]],
    ring: 0.1,
  },
  // An abandoned city's houses: left in a hurry, and never come back for.
  ruined_city: {
    name: 'A chest nobody came back for',
    items: [['gold', 0.7, 2, 6], ['sword_gold', 0.15, 1, 1], ['armour_gold_head', 0.12, 1, 1],
      ['armour_gold_body', 0.08, 1, 1], ['iron_ingot', 0.5, 1, 4], ['amethyst', 0.25, 1, 2], ['gold_trim', 0.3, 1, 3],
      ['sword_iron', 0.2, 1, 1], ['painting', 0.15, 1, 1], ['ruby', 0.3, 1, 2], ['diamond', 0.15, 1, 2], ['coin', 0.85, 10, 35]],
    ring: 0.15,
  },
  ruin: {
    name: 'A chest in the rubble',
    items: [['cooked_meat', 0.6, 1, 3], ['any_fruit', 0.5, 2, 4], ['sword_stone', 0.3, 1, 1], ['armour_leather_head', 0.2, 1, 1],
      ['armour_leather_body', 0.15, 1, 1], ['beer', 0.35, 1, 2], ['gold', 0.5, 1, 3], ['coin', 0.5, 3, 12]],
    ring: 0.05,
  },
  ruined_temple: {
    name: 'An offering, long forgotten',
    items: [['gold', 0.8, 3, 7], ['holy_water', 0.5, 1, 2], ['devotion', 0.5, 2, 5], ['sword_iron', 0.2, 1, 1],
      ['armour_sky_head', 0.15, 1, 1], ['armour_sky_legs', 0.12, 1, 1], ['kombucha', 0.35, 1, 2],
      ['armour_sky_head_night', 0.05, 1, 1], ['sword_iron_thunder', 0.04, 1, 1], ['coin', 0.6, 8, 25]],
    ring: 0.1,
  },
  mine: {
    name: 'The miners\' chest',
    items: [['iron_ingot', 0.7, 2, 4], ['copper_ingot', 0.6, 2, 4], ['gold', 0.5, 1, 4], ['coffee', 0.5, 1, 3],
      ['armour_stone_head', 0.2, 1, 1], ['armour_stone_legs', 0.15, 1, 1], ['cooked_meat', 0.4, 1, 2],
      ['armour_leather_feet', 0.25, 1, 1], ['armour_stone_body_warded', 0.04, 1, 1], ['coin', 0.55, 5, 15]],
    ring: 0.08,
  },
  // IMP-45: a dragon's hoard, and the relic it keeps.
  dragon_nest: {
    name: 'A dragon\'s hoard',
    items: [['dragon_relic', 1, 1, 1], ['gold', 1, 8, 16], ['ruby', 0.6, 1, 3], ['diamond', 0.5, 1, 3], ['dragon_scale', 0.7, 1, 3], ['coin', 1, 40, 90]],
    ring: 0.15,
  },
  monument: {
    name: 'What was left at the monument',
    items: [['gold', 0.9, 4, 9], ['sword_iron', 0.3, 1, 1], ['armour_stone_body', 0.2, 1, 1], ['armour_sky_body', 0.15, 1, 1],
      ['kombucha', 0.3, 1, 2], ['beer', 0.3, 1, 2], ['any_fruit', 0.4, 2, 4],
      ['armour_stone_feet_swift', 0.06, 1, 1], ['sword_iron_fire', 0.04, 1, 1], ['sword_stone_ice', 0.05, 1, 1], ['coin', 0.7, 10, 30]],
    ring: 0.12,
  },
};

/** What a found chest of `kind` at (x, y, z) holds: { itemId: count }. */
export function lootFor(kind, x, y, z, seed = 0) {
  const table = LOOT[kind] ?? LOOT.cave;
  const roll = (salt) => hash01(x * 73 + y * 7, z * 31 - y, (seed ^ (0x10a7 + salt * 977)) >>> 0);
  const out = {};
  table.items.forEach(([id, chance, lo, hi], i) => {
    if (roll(i * 2) >= chance) return;
    const item = id === ANY_FRUIT ? FRUITS[Math.floor(roll(i * 2 + 100) * FRUITS.length)] : id;
    out[item] = (out[item] ?? 0) + lo + Math.floor(roll(i * 2 + 1) * (hi - lo + 1));
  });
  if (roll(90) < table.ring) out[roll(91) < 0.5 ? 'sunstone' : 'nightstone'] = 1 + (roll(92) < 0.25 ? 1 : 0);
  return out;
}
