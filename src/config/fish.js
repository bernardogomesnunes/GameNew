/**
 * FISH-1: the fish. Owner, 30 December: "it needs to be special, I would like
 * something realistic while keeping the pixelated elements".
 *
 * A fish is a drawing in letters, nose to the right, and every letter is one
 * pixel of its body: B back, M side, L belly, S marking, E eye, G a light it
 * carries, f fin (thin). render/FishingView.js gives the drawing thickness and
 * bends it as it swims.
 */

export const FISH_SHAPES = {
  slim: [
    '....ff.....',
    'f..BBBBBB..',
    '.fSMSMSMBEB',
    '.fMMMMMMMMM',
    'f..LLLLLL..',
    '....f..f...',
  ],
  round: [
    '....fffff.....',
    '..fBBBBBBBB...',
    'f.BBSBBSBBBBB.',
    'fffBSBBSBBBEBB',
    'fffMSMMSMMMMMM',
    'f.MMSMMSMMMMM.',
    '...LLLLLLLLL..',
    '....f....f....',
  ],
  deep: [
    '.....ffff....',
    '....BBBBBB...',
    '...BBBBBBBB..',
    'f.BSBBSBBBBB.',
    'ffMSMMSMMMEMM',
    'ffMSMMSMMMMMM',
    'f.MSMMSMMMMM.',
    '...LLLLLLLL..',
    '....LLLLLL...',
    '......ff.....',
  ],
  long: [
    '......fff..........',
    'f...BBBBBBBBBB.....',
    'ff.BSBBSBBSBBBBBB..',
    '.ffBBSBBSBBSBBBEBB.',
    '.ffMMMMMMMMMMMMMMMM',
    'ff.LLLLLLLLLLLLLL..',
    'f.....ff.....ff....',
  ],
  eel: [
    '..fffffffffffffff.....',
    'ffBBSBBSBBSBBSBBBBBB..',
    'fMMMSMMSMMSMMMMMMEMBB.',
    '..ffLLLLLLLLLLLLLLLL..',
  ],
  whiskers: [
    '......ff.........',
    'f....BBBBBBBB....',
    'ff.BBBBSBBBBBBBB.',
    '.ffBSBBBBSBBBEBBB',
    '.ffMMMSMMMMMMMMMM',
    'ff.LLLLLLLLLLLLff',
    'f....f....f...f.f',
  ],
  lamp: [
    '..........ffff.',
    '....BBBBB.f..G.',
    'f.BBBBBBBBB..G.',
    'ffBBSBBSBEBB...',
    'ffMMMMMMMMMMM..',
    'f.MSMMSMMffff..',
    '...LLLLLLLLL...',
    '.....ff........',
  ],
  lobed: [
    '.....ff..ff......',
    'ff.BBBBBBBBBB....',
    'ffBSBBSBBSBBBBB..',
    'ffBBSBBSBBSBBEBB.',
    'ffMSMMSMMSMMMMMMM',
    'ff.LLLLLLLLLLLL..',
    '....ff...ff.ff...',
    '....f....f..f....',
  ],
  // FISH-2: the giants, twice as finely drawn as the rest.
  pike: [
    '...............fff......',
    'f...........ffffff......',
    'ff..BBBBBBBBBBBBBB......',
    '.ffBBSBBBSBBBSBBBBBBB...',
    '.fffSBBBSBBBSBBBBEBBBBB.',
    '.fffMMSMMMSMMMSMMMMMMMMM',
    '.ffLLLLLLLLLLLLLLMMM....',
    'ff...LLLLLLLLLLLLLLLLLL.',
    'f.......ff....ff........',
    '........f......f........',
  ],
  barrel: [
    '.......ffffffffff.....',
    '......ffffffffff......',
    '....BBBBBBBBBBBB......',
    'f..BBBSBBSBBSBBBBB....',
    'ffBBSBBSBBSBBSBBBBB...',
    'fffBBSBBSBBSBBSBBEBB..',
    'fffMSMMSMMSMMSMMMMMMM.',
    'fffMMSMMSMMSMMSMMMMMM.',
    'ffMMMMMMMMMMMMMMMMMff.',
    'f..LLLLLLLLLLLLLLL..f.',
    '....LLLLLLLLLLLLL.....',
    '......fff....ff.......',
    '.......f......f.......',
  ],
  crowned: [
    '................G.G.G..',
    '........fff.....GGGGG..',
    'f......ffff...BBBBBBB..',
    'ff..BBBBBBBBBBBBBBBBBB.',
    '.ffBBSBBBSBBBSBBBBBEBBB',
    '.fffSBBBSBBBSBBBMMMMMMM',
    '.fffMMSMMMSMMMSMMMMMM..',
    '.ffMMMMMMMMMMMMMMMMMMMf',
    'ff..LLLLLLLLLLLLLLLLff.',
    'f......ff.....ff.......',
    '........f......f.......',
  ],
  tunny: [
    '..........ff..........',
    'f.........fff...f.....',
    'ff......BBBBBBBBB.....',
    '.f..fBBBBBBBBBBBBBB...',
    '.ff.BBBBBBBBBBBBBEBBB.',
    '..ffSBSBSBSBMMMMMMMMMM',
    '.ff.MMMMMMMMMMMMMMMMM.',
    '.f..fLLLLLLLLLLLLLL...',
    'ff......LLLLLLLLL.....',
    'f.........fff...f.....',
    '..........ff..........',
  ],
  storm: [
    '...........f............',
    '..........fff...........',
    'f........ffff...........',
    'ff......BBBBBBBB........',
    '.ff..BBBBSBBBSBBBBBB....',
    '.fffBBBSBBBSBBBSBBBEBBB.',
    '..ffBBBBSBBBSBBBBBBBBBBB',
    '.fffMMMMMMMMMMMMMMMMMM..',
    '.ff..LLLLLLLLLLLLLLLLL..',
    'ff......ffLLLLLLff......',
    'f......fff.....fff......',
    '.......f.......f........',
  ],
};

/** The rods: `line` is how much more its line takes, `cast` how many blocks it throws. */
export const RODS = { fishing_rod: { line: 1, cast: 13 }, long_rod: { line: 1.3, cast: 19 } };
/** A Bone Hook in your bag: fish come this much sooner, and giants take nothing else. */
export const HOOK_BITE = 1.4;

/**
 * The kinds.
 *   where  the waters it lives in (WATERS), or 'any'
 *   when   'day', 'night' or 'rain'; without it, always
 *   share  how often it takes the hook beside the others there
 *   kg     lightest and heaviest; long: its length in blocks at each
 *   fight  how it fights (duilt/Fishing.js FIGHTS), and power: how hard it runs
 *   tire   seconds of good reeling that wear it out
 */
export const FISH = [
  { id: 'brook_minnow', name: 'Brook Minnow', where: ['any'], share: 1.2, kg: [0.02, 0.15], long: [0.3, 0.45], fight: 'steady', power: 0.7, tire: 3,
    shape: 'slim', colours: { B: 0x6f8a4e, M: 0xb9c9a0, L: 0xe9ead6, S: 0x55683c, F: 0xc9a54e, E: 0x1d1a16 }, says: 'The first fish most people ever catch.' },
  { id: 'meadow_perch', name: 'Meadow Perch', where: ['meadow', 'forest', 'golden'], share: 1.2, kg: [0.2, 1.4], long: [0.45, 0.75], fight: 'steady', power: 0.9, tire: 4.5,
    shape: 'round', colours: { B: 0x4f7038, M: 0xa9b45a, L: 0xe6dfae, S: 0x2f4726, F: 0xd2602e, E: 0x1d1a16 }, says: 'Striped like the reeds it hides in.' },
  { id: 'acorn_roach', name: 'Acorn Roach', where: ['forest', 'marsh'], share: 1, kg: [0.2, 1.1], long: [0.4, 0.65], fight: 'runner', power: 0.8, tire: 4,
    shape: 'round', colours: { B: 0x6b4a2e, M: 0xb98a52, L: 0xe8cfa0, S: 0x8a6238, F: 0xb0452e, E: 0x1d1a16 }, says: 'It waits under oaks for what falls in.' },
  { id: 'cork_carp', name: 'Cork Carp', where: ['golden'], share: 1.3, kg: [1, 9], long: [0.6, 1.1], fight: 'sulker', power: 0.95, tire: 7,
    shape: 'deep', colours: { B: 0x8a5a34, M: 0xc99a5a, L: 0xefd9a6, S: 0xa87440, F: 0x9a5030, E: 0x1d1a16 }, says: 'Slow, heavy and patient, like the plains it lives in.' },
  { id: 'mist_trout', name: 'Mist Trout', where: ['misty', 'high'], share: 1.3, kg: [0.4, 3.2], long: [0.55, 0.9], fight: 'leaper', power: 1, tire: 5.5,
    shape: 'long', colours: { B: 0x4a6a72, M: 0x9fb8b4, L: 0xe6ecdf, S: 0xb04a5a, F: 0x7a5a5a, E: 0x1d1a16 }, says: 'It jumps to see what is pulling.' },
  { id: 'vine_eel', name: 'Vine Eel', where: ['green', 'marsh'], share: 1.1, kg: [0.5, 4], long: [0.8, 1.35], fight: 'runner', power: 1.05, tire: 6,
    shape: 'eel', colours: { B: 0x3f5a30, M: 0x71864a, L: 0xd6d29a, S: 0x2a3d22, F: 0x55703a, E: 0xe0b030 }, says: 'It winds round roots the way vines wind round posts.' },
  { id: 'copper_sardine', name: 'Copper Sardine', where: ['ochre', 'sea'], share: 1.4, kg: [0.05, 0.3], long: [0.35, 0.5], fight: 'runner', power: 0.75, tire: 3.2,
    shape: 'slim', colours: { B: 0x35607a, M: 0xd08a54, L: 0xf2e4c8, S: 0xa85e34, F: 0x7a98a0, E: 0x1d1a16 }, says: 'One of a thousand. The others saw everything.' },
  { id: 'frost_char', name: 'Frost Char', where: ['high'], share: 1, kg: [0.6, 5], long: [0.6, 1], fight: 'diver', power: 1.05, tire: 6.5,
    shape: 'long', colours: { B: 0x3c5078, M: 0x8fa4c8, L: 0xe07a54, S: 0xe8eef6, F: 0xf0f0ea, E: 0x1d1a16 }, says: 'Its belly is the only warm thing in the lake.' },
  { id: 'mudwhisker', name: 'Mudwhisker', where: ['marsh', 'meadow', 'green', 'golden'], when: 'night', share: 1, kg: [2, 14], long: [0.8, 1.3], fight: 'sulker', power: 1.1, tire: 8,
    shape: 'whiskers', colours: { B: 0x4a4238, M: 0x74664e, L: 0xc9b68c, S: 0x332d27, F: 0x5c5042, E: 0xe0c060 }, says: 'It lies on the bottom and lets go of nothing.' },
  { id: 'moonscale', name: 'Moonscale', where: ['any'], when: 'night', share: 0.8, kg: [0.3, 2], long: [0.45, 0.75], fight: 'leaper', power: 1, tire: 5,
    shape: 'deep', colours: { B: 0x6a78b0, M: 0xc9d4f2, L: 0xf6f7ff, S: 0x98a6de, F: 0x8a7ac0, E: 0x2a2440 }, says: 'It comes up when the moon is on the water.' },
  { id: 'rain_dancer', name: 'Rain Dancer', where: ['any'], when: 'rain', share: 2.2, kg: [0.2, 1.6], long: [0.45, 0.7], fight: 'leaper', power: 1.05, tire: 4.8,
    shape: 'slim', colours: { B: 0x2f8a8a, M: 0x7fd0c0, L: 0xe2f6e6, S: 0xf0b848, F: 0xe86a4a, E: 0x1d1a16 }, says: 'Only rain brings it up. It thinks the drops are flies.' },
  { id: 'storm_mackerel', name: 'Storm Mackerel', where: ['sea'], share: 1.2, kg: [0.5, 4], long: [0.6, 1], fight: 'runner', power: 1.2, tire: 5.5,
    shape: 'long', colours: { B: 0x1f5a6a, M: 0x7fb0b4, L: 0xeef2ea, S: 0x123844, F: 0x406a78, E: 0x1d1a16 }, says: 'Fast, and always in a hurry to be somewhere else.' },
  { id: 'lanternfish', name: 'Lanternfish', where: ['sea', 'cave'], when: 'night', share: 1, kg: [0.6, 3.5], long: [0.55, 0.85], fight: 'diver', power: 1.1, tire: 6.5,
    shape: 'lamp', colours: { B: 0x2c2a3e, M: 0x4a4866, L: 0x8a86a0, S: 0x6a68a0, F: 0x3a3852, E: 0xf0f0f0, G: 0xffd45a }, says: 'It carries its own lamp and still bumps into things.' },
  { id: 'glass_fish', name: 'Glass Fish', where: ['cave'], share: 1.4, kg: [0.1, 1.2], long: [0.4, 0.65], fight: 'diver', power: 1, tire: 5,
    shape: 'deep', colours: { B: 0xb8e0dc, M: 0xd8f0ec, L: 0xf4fbf8, S: 0xe88a9a, F: 0xa0ccd0, E: 0xc04050 }, says: 'You can see its bones. It cannot see you.' },
  { id: 'old_bonefin', name: 'Old Bonefin', where: ['past'], share: 2, kg: [8, 60], long: [1, 1.6], fight: 'diver', power: 1.2, tire: 9,
    shape: 'lobed', colours: { B: 0x34486a, M: 0x5a7298, L: 0xa8b4bc, S: 0xd8d2b0, F: 0x4a5a80, E: 0xd8b84a }, says: 'It has not changed its mind in a hundred million years.' },
];

/**
 * FISH-2: the giants, one to a country. A Bone Hook is what they take. The
 * more you catch in their waters the likelier one comes, and the 25th cast is
 * certain (giantChance). Each gives a trophy to hang on a wall.
 */
export const GIANTS = [
  { id: 'duke_pike', name: 'The Duke', where: ['meadow', 'forest', 'marsh'], kg: [24, 48], long: [1.9, 2.4], fight: 'giant_runner', power: 1.15, tire: 11,
    shape: 'pike', colours: { B: 0x3f5a2e, M: 0x86985a, L: 0xe4dcae, S: 0xc8c06a, F: 0xb0562e, E: 0xf0c23a }, says: 'A pike as old as the first mill. Ducks take the long way round.' },
  { id: 'old_barrel', name: 'Old Barrel', where: ['golden'], kg: [40, 85], long: [1.8, 2.3], fight: 'giant_sulker', power: 1.1, tire: 13,
    shape: 'barrel', colours: { B: 0x7a4a26, M: 0xc48a44, L: 0xf0d090, S: 0xe0a850, F: 0x8a3e22, E: 0x1d1a16 }, says: 'Round as a barrel and just as hard to move.' },
  { id: 'grey_duchess', name: 'The Grey Duchess', where: ['misty', 'high'], kg: [18, 36], long: [1.8, 2.3], fight: 'giant_leaper', power: 1.1, tire: 10,
    shape: 'crowned', colours: { B: 0x4a5a68, M: 0xa8b8c0, L: 0xf0f2ea, S: 0x7a3a5a, F: 0x6a4a6a, E: 0x1d1a16, G: 0xd8dce4 }, says: 'She is seen in fog, once in a generation, and never says why she came.' },
  { id: 'weir_king', name: 'King of the Weir', where: ['green'], kg: [22, 45], long: [1.9, 2.4], fight: 'giant_leaper', power: 1.15, tire: 11,
    shape: 'crowned', colours: { B: 0x3a5a3a, M: 0xd0785a, L: 0xf4d8b0, S: 0x7a2e2a, F: 0x4a6a3a, E: 0x1d1a16, G: 0xe8c040 }, says: 'He climbed every waterfall in the Terraces, and kept the crown.' },
  { id: 'red_tunny', name: 'The Red Tunny', where: ['ochre'], kg: [90, 210], long: [2.1, 2.7], fight: 'giant_runner', power: 1.25, tire: 12,
    shape: 'tunny', colours: { B: 0x2a3a5a, M: 0xb8c4cc, L: 0xe6ddd2, S: 0xc0402e, F: 0xe8b83a, E: 0x1d1a16 }, says: 'It crosses the sea to eat sardines off this one coast.' },
  { id: 'stormback', name: 'Stormback', where: ['sea'], kg: [150, 380], long: [2.3, 3], fight: 'giant_diver', power: 1.25, tire: 13,
    shape: 'storm', colours: { B: 0x2e3e56, M: 0x7a90a8, L: 0xe8eef2, S: 0xf0e070, F: 0x24324a, E: 0xf0e070 }, says: 'The marks on its back are lightning. It was there each time.' },
  { id: 'blind_king', name: 'The Blind King', where: ['cave'], kg: [35, 80], long: [1.8, 2.4], fight: 'giant_diver', power: 1.15, tire: 12,
    shape: 'crowned', colours: { B: 0xd8d0c8, M: 0xf0e8e0, L: 0xfaf6f2, S: 0xe0a0a8, F: 0xc8a0b0, E: 0xe8e0d8, G: 0x7ae0d0 }, says: 'He rules a lake he has never seen. His crown is for you to find him by.' },
].map((g) => ({ ...g, giant: true, share: 0, trophy: `trophy_${g.id}` }));

/** The giant of a water, or null: the Past keeps none. */
export const giantOf = (water) => GIANTS.find((g) => g.where.includes(water)) ?? null;
/** How likely it comes to a Bone Hook after `n` catches in its waters since the last time. */
export const giantChance = (n) => Math.min(1, 0.01 + (n / 25) ** 2);

/** Every kind, giants last. */
export const ALL_FISH = [...FISH, ...GIANTS];

/** What the fish book pays, by how many kinds are in it. */
export const FISH_REWARDS = [
  { at: 3, coins: 40 },
  { at: 7, coins: 120 },
  { at: 11, coins: 200, item: ['amethyst', 2] },
  { at: 15, coins: 400, item: ['diamond', 1] },
  { at: 22, coins: 1500 },
];

export const FISH_BY_ID = new Map(ALL_FISH.map((f) => [f.id, f]));

/** Every water a fish can live in, as the fish book names it. */
export const WATERS = {
  meadow: 'Meadow ponds', forest: 'Forest streams', marsh: 'Marshes', high: 'Mountain lakes',
  golden: 'The Golden Plains', misty: 'The Misty Hills', green: 'The Green Terraces', ochre: 'The Ochre Coast',
  sea: 'The sea', cave: 'The black lakes', past: 'The Past',
};

const WATER_OF_BIOME = {
  plains: 'meadow', forestOak: 'forest', forestBirch: 'forest', forestDark: 'forest', giantGrove: 'forest', desert: 'ochre', wetland: 'marsh',
  mountains1: 'high', mountains2: 'high', ocean: 'sea', pastJungle: 'past', pastFerns: 'past',
  alentejo: 'golden', sintra: 'misty', minho: 'green', algarve: 'ochre',
};

/** The water at a place: under rock it is a cave lake, else its country says. */
export function waterOf({ biome, cave = false, past = false }) {
  return past ? 'past' : cave ? 'cave' : WATER_OF_BIOME[biome] ?? 'meadow';
}

/** Whether a kind bites now. In a cave it is always night. */
export function bitesNow(fish, { water, night = false, rain = false }) {
  if (!fish.where.includes(water) && !(fish.where.includes('any') && water !== 'past')) return false;
  if (fish.when === 'night') return night || water === 'cave';
  if (fish.when === 'rain') return rain && water !== 'cave';
  if (fish.when === 'day') return !night;
  return true;
}

/** The kind that comes to the float. One at home here comes three times as often as one that lives anywhere. */
export function fishFor(ctx, rand = Math.random) {
  const here = FISH.filter((f) => bitesNow(f, ctx));
  const weight = (f) => f.share * (f.where.includes(ctx.water) ? 3 : 1);
  let r = rand() * here.reduce((n, f) => n + weight(f), 0);
  for (const f of here) { r -= weight(f); if (r <= 0) return f; }
  return here[here.length - 1] ?? FISH[0];
}

/** One fish of a kind: most are small, a few are near the top. */
export function sizeOf(fish, rand = Math.random) {
  const t = rand() ** 2.2, [lo, hi] = fish.kg;
  const kg = lo + (hi - lo) * t;
  return { kg: kg < 1 ? Math.round(kg * 100) / 100 : Math.round(kg * 10) / 10, long: fish.long[0] + (fish.long[1] - fish.long[0]) * Math.cbrt(t), t };
}

/** Raw fish it gives in the kitchen. */
export function meatOf(kg) { return kg < 0.6 ? 1 : kg < 4 ? 2 : kg < 20 ? 3 : 5; }

/** Everything it gives: [item, how many]. */
export function givesOf(fish, kg) {
  const big = kg < 0.6 ? 0 : kg < 4 ? 1 : kg < 20 ? 2 : 4;
  return [['raw_fish', meatOf(kg)], ['fish_bone', 1 + big], ['fish_scale', 1 + big], ...(fish.trophy ? [[fish.trophy, 1]] : [])];
}

/** "0.35 kg", "12 kg". */
export function kgText(kg) { return `${kg < 1 ? kg.toFixed(2) : kg < 10 ? kg.toFixed(1) : Math.round(kg)} kg`; }
