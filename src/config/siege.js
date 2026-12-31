/**
 * END-2: the siege of a Stone fort (world/Siege.js fights it, duilt/Forts.js
 * keeps what you took). Seconds, blocks and half hearts.
 *
 * The horn near a fort brings your best soldiers and a ram up behind you.
 * The ram breaks the gate, the garrison meets you in the yard, and the
 * captain comes out of the keep when few are left. What falls, falls: a
 * soldier lost there is gone from the barracks as well.
 */
export const SIEGE_AGE = 11;
/** How near a fort the horn is heard, and how far off you give the siege up. */
export const CALL_WITHIN = 70, GIVE_UP_AT = 110;
/** Who comes: at most this many, and no more of these. */
export const MEN = 12, MOST_OF = { archer: 5, crew: 2 };
/** Forts Age 11 asks for. */
export const FORTS_WANTED = 2;

/** The fort's own shape (world/cities.js outpostDesign), from its middle: the wall, the way in, the keep. */
export const FORT = { wall: 9, gate: 1, keep: 3, tower: 7 };

export const GATE = { hp: 420, soldier: 0.3, stone: 26, you: 1 };
export const RAM = { from: 20, stop: 1.75, hits: 20, every: 2.6, slow: 0.2, each: 0.1, most: 7, near: 5 };

/**
 * The garrison, by how many forts you hold already: each one after the first
 * is stronger, up to the fifth.
 */
export const HARDEST = 4;
export const garrisonOf = (held) => {
  const n = Math.max(0, Math.min(HARDEST, held));
  return { archers: Math.min(4, 2 + n), guards: 9 + 3 * n, captain: 170 + 50 * n };
};
/** The captain comes out with this few of the guards standing, and calls `calls` more at each share of his health. His blow lands at half its weight on every other soldier within `sweep`. */
export const CAPTAIN = { left: 3, at: [0.66, 0.33], calls: 3, sweep: 2.8 };
/** The archers on the towers. */
export const TOWER = { range: 30, every: 1.8 };

/** What a fort gives you when it falls, besides what the dead carried. */
export const spoils = (held) => ({ coin: 60 + 20 * Math.min(HARDEST, held), gold: 5, iron_ingot: 6, banner_fort: 1 });
/**
 * What the watch of a fort you hold puts by: one thing every HAUL_DAYS game
 * days (two real hours), and no more than HAUL_MOST until you fetch it. That is
 * at most 3 iron, 3 gold, 12 arrows and 15 coins in a real day.
 */
export const HAUL_DAYS = 8, HAUL_MOST = 8;
export const HAUL = [['iron_ingot', 1], ['arrow', 4], ['gold', 1], ['coin', 5]];

/** Who holds a fort for you, and where they stand: from its middle. */
export const WATCH = [[-2.5, 7.5], [3.5, 7.5], [5.5, -5.5], [0.5, 5.5]];
/** Where its teleport pad lies, and the four towers' banners. */
export const PAD_AT = [6, 6];
export const BANNERS_AT = [[-9, -9], [9, -9], [-9, 9], [9, 9]], BANNER_UP = 8;

export const CAPTAINS = ['Captain Brann', 'Captain Odra', 'Captain Keld', 'Captain Maro', 'Captain Vesk', 'Captain Ilka'];
/** Which captain has the fort at x, z: always the same one. */
export const captainOf = (x, z) => CAPTAINS[(((x * 7 + z * 13) % CAPTAINS.length) + CAPTAINS.length) % CAPTAINS.length];

/** What one of the garrison drops. */
export const GARRISON_DROPS = { coin: [1, 2] };
