/**
 * The people who aren't yours: who they are, what they look like, and what
 * a messenger has to say.
 *
 * Most of them are scenery — no quests, nothing to trade. The bandits are
 * the exception (Phase 6b, chosen directly): from Age 2 on they come for you
 * if you walk up to their camp, and at night a few of them raid your
 * settlement for what's in your storehouses. Before that they just watch.
 * Point at any of them and they're named, the same way a settler is.
 */
export const WANDERERS = {
  // Anyone can be struck (asked for directly: "when pointing to a player,
  // break should beat them"). The ones who don't fight run from you, and
  // drop what they carry if you beat them.
  hermit: {
    noun: 'the hermit',
    about: 'the hermit — keeps to themself, but will talk: tap to speak',
    colours: [0x8b8f84],
    speed: 1.1,
    roam: 5,
    hp: 10, flees: true, run: 3,
    drops: { any_fruit: [1, 3], seeds_lettuce: [1, 2] },
  },
  // WIZ-2: the wizard of the hut (config/magic.js). Never roams: he stands at
  // his door by day and goes in at night (Game.syncWizard). No hp: nobody
  // strikes him.
  wizard: {
    noun: 'the wizard',
    about: 'the wizard — tap to talk, shop and take his quests',
    colours: [0x5b3f8f],
    speed: 0,
    roam: 0,
  },
  // The Stone Kingdom's people (Phase 7e): guards at their posts, and the
  // King on his throne. Guards stand their ground — they never run — and
  // only fight the bearer of the Sky Ring, or anyone who strikes one.
  guard: {
    noun: 'a guard of the Stone Kingdom',
    about: 'a guard of the Stone Kingdom — keeping watch',
    aboutHostile: 'a guard of the Stone Kingdom — hit to fight',
    colours: [0x3f3c45, 0x35323a, 0x4a4552],
    speed: 1.3,
    roam: 2,
    hp: 18,
    hits: 3,
    reach: 1.8,
    every: 1.2,
    aggro: 14,
    run: 3.6,
    fleeBelow: -1,
    drops: { gold: [1, 3], iron_ingot: [0, 1] },
  },
  king: {
    about: 'the Stone King, on his throne — tap to speak',
    colours: [0x2a2430],
    speed: 0,
    roam: 0,
  },
  // The Sky Kingdom's people (the Stone path — world/skyKingdom.js): white
  // and gold, on the floating island. They fight the bearer of the Black
  // Ring on sight; nobody else ever sees them.
  sky_guard: {
    noun: 'a guard of the Sky Kingdom', sky: true,
    about: 'a guard of the Sky Kingdom — keeping watch over the island',
    aboutHostile: 'a guard of the Sky Kingdom — hit to fight',
    colours: [0xeef0f5, 0xe4e8f0, 0xf4efe2],
    helm: 0xd9b24a,
    speed: 1.3,
    roam: 2,
    hp: 22,
    hits: 3,
    reach: 1.8,
    every: 1.1,
    aggro: 14,
    run: 3.6,
    fleeBelow: -1,
    drops: { gold: [2, 4], sky_marble: [0, 2] },
  },
  // Two at the King's side always, while he lives (asked for directly):
  // tougher than the island's guards, and they don't leave the throne room.
  royal_guard: {
    noun: 'a royal guard of the Sky King', sky: true,
    about: 'a royal guard, at the Sky King\'s side',
    aboutHostile: 'a royal guard — they never leave the King\'s side',
    colours: [0xf6f1df],
    helm: 0xe8c04f,
    speed: 1.3,
    roam: 1,
    // Tuned against a simulated fight: the best sword, full armour and the
    // Stone Ring should usually win alone, if not by much; less needs your
    // army, or cleverer fighting.
    hp: 28,
    hits: 3,
    reach: 1.9,
    every: 1.3,
    aggro: 11,
    leash: 9,
    run: 3.4,
    fleeBelow: -1,
    drops: { gold: [3, 6] },
  },
  sky_king: {
    noun: 'the Sky King', sky: true,
    about: 'the Sky King, on his golden throne',
    aboutHostile: 'the Sky King — bring him down and the Sky Kingdom falls',
    colours: [0xf7f3e6],
    helm: 0xe8c04f,
    speed: 1.2,
    roam: 0,
    hp: 70,
    hits: 4,
    reach: 2,
    every: 1.4,
    aggro: 9,
    leash: 12,    // stays in his throne room
    windup: 0.75, // his heavy blows are raised first, where you can see them
    run: 2.6,
    fleeBelow: -1,
    drops: { gold: [12, 20], sunstone: [1, 2] },
  },
  // LAUNCH-29: the Sky King come down to see you, and the two guards with him.
  // No hp: nobody strikes them. Game moves them (game/GameSkyPath.js).
  sky_visitor: { noun: 'the Sky King', about: 'come down to see you', colours: [0xf7f3e6], helm: 0xe8c04f, speed: 0, roam: 0 },
  sky_escort: { noun: 'a royal guard', about: 'a royal guard, at the Sky King\'s side', colours: [0xf7f3e6], helm: 0xe8c04f, speed: 0, roam: 0 },
  // LAUNCH-30: held in a Stone Kingdom fort until you free them. No hp either.
  captive: { noun: 'a captive', about: 'a captive of the Stone Kingdom', colours: [0x8a7a68, 0x77705f], speed: 3.4, roam: 0 },
  bandit: {
    noun: 'a bandit', one: 'a bandit', many: 'bandits',
    about: 'a bandit — watching you from the camp',
    // Once they're dangerous (Phase 6b): from Age 2 on.
    aboutHostile: 'a bandit — hit to fight',
    colours: [0x6b3f3a, 0x4d4545, 0x7a5a3a, 0x5a4a5e],
    speed: 1.7,
    roam: 8,
    wary: 6, // keeps at least this far from you, while they're peaceful
    hp: 12,           // six hearts' worth
    hits: 2,          // half-hearts a blow
    reach: 1.7,       // how close they have to be to land one
    every: 1.3,       // seconds between blows
    aggro: 11,        // a camp bandit comes for you this close
    run: 3.4,         // chasing, and running away
    fleeBelow: 4,     // runs for it at or below this many hit points
    drops: { gold: [1, 2] },
  },
  // AGE-9: the Straw Company, who come for a practice (config/practice.js). They
  // fight as a round does and drop nothing.
  straw_fighter: {
    noun: 'a straw fighter', one: 'a straw fighter', many: 'straw fighters',
    about: 'one of the Straw Company, with a wooden sword',
    colours: [0xc9a45a, 0xb8924a, 0xd6b46c], helm: 0xe2c777,
    speed: 1.9,
    hp: 12, hits: 2, reach: 1.7, every: 1.4,
    aggro: 14, run: 3.4, fleeBelow: -1,
  },
  straw_archer: {
    noun: 'a straw archer', one: 'a straw archer', many: 'straw archers',
    about: 'an archer of the Straw Company, with blunt arrows',
    colours: [0xb8924a, 0xa8823e], helm: 0xd6b46c,
    speed: 1.9,
    hp: 10, hits: 1, reach: 1.6, every: 2.6,
    shoots: 15, standOff: 9,
    aggro: 18, run: 3.6, fleeBelow: -1,
  },
  straw_ram: {
    noun: 'a practice ram', one: 'a practice ram', many: 'practice rams',
    about: 'a practice ram, and it breaks walls like a real one',
    siege: 'ram',
    colours: [0xc9a45a],
    speed: 1.3,
    hp: 40, every: 2.5,
    fleeBelow: -1,
  },
  // The Stone Kingdom's army (the Ten Rounds — config/war.js). They come
  // from the King's side of the map, for your storehouses and for you, and
  // never wait for dark. `helm` colours the head where hair would be.
  archer: {
    noun: 'a Stone archer', one: 'an archer', many: 'archers',
    about: 'an archer of the Stone Kingdom',
    aboutRival: 'an archer of a rival city',
    colours: [0x4a4636, 0x3d4a3a, 0x4f4234],
    helm: 0x3b3328,
    speed: 1.9,
    hp: 10, hits: 2, reach: 1.6, every: 2.4,
    shoots: 15,       // looses arrows at you from this far
    standOff: 9,      // and keeps about this far back
    aggro: 18, run: 3.6, fleeBelow: 3,
    drops: { gold: [0, 2] },
  },
  soldier: {
    noun: 'a Stone soldier', one: 'a Stone soldier', many: 'Stone soldiers',
    about: 'a soldier of the Stone Kingdom, in armour',
    colours: [0x3a3740, 0x45414d, 0x332f38],
    helm: 0x6d6a73,
    speed: 1.9,
    hp: 28, hits: 3, reach: 1.8, every: 1.2,
    aggro: 16, run: 3.4, fleeBelow: -1,
    drops: { gold: [1, 2], iron_ingot: [0, 1] },
  },
  warlord: {
    noun: 'the Warlord', one: 'the Warlord on his black beast', many: 'warlords',
    about: 'the Warlord of the Stone Kingdom',
    colours: [0x1d1a22],
    helm: 0xb08a3a,
    speed: 2.2,
    hp: 80, hits: 5, reach: 2.2, every: 1.3,
    aggro: 30, run: 3.8, fleeBelow: -1,
    drops: { gold: [8, 12], nightstone: [1, 1] },
  },
  // Not people: drawn by ArmyView, not as figures.
  warbeast: {
    noun: 'the Warlord\'s beast', one: 'a black beast', many: 'black beasts',
    about: 'the Warlord\'s black beast',
    beast: true,
    colours: [0x17131f],
    speed: 3.2,
    hp: 50, hits: 4, reach: 2.4, every: 1.1,
    aggro: 30, run: 5, fleeBelow: -1,
    drops: { hide: [1, 3] },
  },
  ram: {
    noun: 'a battering ram', one: 'a battering ram', many: 'battering rams',
    about: 'a battering ram — break it before it breaks your walls',
    siege: 'ram',
    colours: [0x6b4a2e],
    speed: 1.3,
    hp: 40, every: 2.5, // a blow on whatever's in its way, this often
    fleeBelow: -1,
    drops: { planks: [4, 8], iron_ingot: [0, 1] },
  },
  siege_catapult: {
    noun: 'a siege catapult', one: 'a siege catapult', many: 'siege catapults',
    about: 'a siege catapult — break it before it brings your walls down',
    siege: 'catapult',
    colours: [0x5a4030],
    speed: 1.1,
    hp: 30, every: 7, // a stone at your buildings, this often
    range: 26,        // and it stands this far off them to throw
    fleeBelow: -1,
    drops: { planks: [4, 8], stone: [2, 5] },
  },
  // A tree tribe (world/landmarks.js): up in the tallest trees, and they
  // never come down. Neutral — until you strike one of them or take from
  // their chests; then the whole tribe looses arrows at you from the decks.
  tribe: {
    noun: 'one of the tree people',
    about: 'one of the tree people — they never come down',
    aboutHostile: 'one of the tree people — angry now, hit to fight',
    colours: [0x4f8a3c, 0x3f7a4a, 0x6a9a3a, 0x2f6b46],
    helm: 0x2f5a2a,
    speed: 1.6,
    roam: 2.5,
    hp: 16, hits: 2, reach: 1.8, every: 1.3,
    shoots: 20,       // from the decks, at whoever's below
    shootsDown: 30,   // however far below
    standOff: 6,
    aggro: 22, run: 3, fleeBelow: -1,
    leash: 40,
    drops: { hemp_fibre: [1, 3], any_fruit: [0, 2], arrow: [1, 4] },
  },
  // The gods, in their cube (world/godCube.js) — whichever one you didn't
  // choose. Huge in strength, slow, heavy blows raised where you can see
  // them; every so often they call their creatures, faster when they're hurt.
  dark_god: {
    noun: 'the stone god', about: 'the stone god', aboutHostile: 'the stone god — beat him, or take his stash and run',
    colours: [0x1d1a22], helm: 0x2a2430,
    speed: 2.2, roam: 4,
    hp: 900, hits: 6, reach: 2.6, every: 1.6, windup: 0.8,
    aggro: 70, run: 3.4, fleeBelow: -1, leash: 400,
    tall: 3.2, god: true, minion: 'shade', noKnock: true,
    drops: { coin: [400, 600], diamond: [3, 6], nightstone: [2, 4] },
  },
  white_god: {
    noun: 'the sky god', about: 'the sky god', aboutHostile: 'the sky god — beat him, or take his stash and run',
    colours: [0xf4efe2], helm: 0xe8c04f,
    speed: 2.2, roam: 4,
    hp: 900, hits: 6, reach: 2.6, every: 1.6, windup: 0.8,
    aggro: 70, run: 3.4, fleeBelow: -1, leash: 400,
    tall: 3.2, god: true, minion: 'seraph', noKnock: true,
    drops: { coin: [400, 600], diamond: [3, 6], sunstone: [2, 4] },
  },
  shade: {
    noun: 'a shade', about: 'a shade of the stone god', aboutHostile: 'a shade of the stone god — hit to fight',
    colours: [0x2a2430, 0x231f2a], helm: 0x16131a,
    speed: 2.6, roam: 6, hp: 22, hits: 3, reach: 1.8, every: 1.2, aggro: 70, run: 3.6, fleeBelow: -1, leash: 400,
    drops: { coin: [2, 6] },
  },
  seraph: {
    noun: 'a seraph', about: 'a seraph of the sky god', aboutHostile: 'a seraph of the sky god — hit to fight',
    colours: [0xf6f1df, 0xeef0f5], helm: 0xe8c04f,
    speed: 2.6, roam: 6, hp: 22, hits: 3, reach: 1.8, every: 1.2, aggro: 70, run: 3.6, fleeBelow: -1, leash: 400,
    drops: { coin: [2, 6] },
  },
  // The living cities (world/cities.js): citizens in the streets, guards at
  // the gates, merchants at the stalls. Neutral — strike one, or take from
  // a chest in their city, and the guards come for you and the rest run.
  citizen: {
    noun: 'a citizen',
    about: 'a citizen, about their day',
    colours: [0x8a5a44, 0x5a6f8a, 0x7a7a52, 0x8a4a6a, 0x4a7a6a],
    speed: 1.4,
    roam: 5,
    hp: 10, flees: true, run: 3.6,
    neutral: true,
    drops: { coin: [0, 3], any_fruit: [0, 1] },
  },
  // Battle's rivals (world/rivals.js, duilt/Rivals.js): their soldiers, sent
  // at you in their own colours, and the garrison that guards their city —
  // it fights you on sight, until you've taken their standard.
  rival_soldier: {
    noun: 'a rival soldier', one: 'a rival soldier', many: 'rival soldiers',
    about: 'a soldier of a rival city',
    colours: [0x5a5560],
    helm: 0x8a8790,
    speed: 1.9,
    hp: 24, hits: 3, reach: 1.8, every: 1.2,
    aggro: 16, run: 3.4, fleeBelow: -1,
    drops: { coin: [1, 3], iron_ingot: [0, 1] },
  },
  rival_guard: {
    noun: 'a rival guard',
    about: 'a guard of a rival city — they fight you on sight',
    colours: [0x5a5560],
    helm: 0x8a8790,
    speed: 1.4,
    roam: 3,
    hp: 24, hits: 3, reach: 1.9, every: 1.2,
    aggro: 18, run: 3.8, fleeBelow: -1,
    garrison: true,
    leash: 44,
    drops: { coin: [2, 5], iron_ingot: [0, 1] },
  },
  caravan_guard: {
    noun: 'a caravan guard', about: 'a guard of the dune caravans — keeping watch',
    aboutHostile: 'a caravan guard — angry about the stolen supplies',
    colours: [0x8c6040, 0x5c493c], helm: 0xc9a46c,
    speed: 1.4, roam: 4, hp: 20, hits: 2, reach: 1.7, every: 1.3, aggro: 12, run: 3.4, fleeBelow: -1,
    garrison: true, neutral: true,
    drops: { coin: [1, 4], cooked_meat: [0, 1] },
  },
  caravaner: {
    noun: 'a caravaner', about: 'a traveller of the dune caravans, taking a rest',
    colours: [0xc58c52, 0x9a6847, 0x6f583d], speed: 1.2, roam: 5, hp: 10, flees: true, run: 3.4, neutral: true,
    drops: { coin: [0, 3], any_fruit: [0, 1] },
  },
  moss_guard: {
    noun: 'a mossfolk guard', about: 'a guardian of the mossfolk village',
    aboutHostile: 'a mossfolk guardian — angry about the stolen offering',
    colours: [0x54784a, 0x436147], helm: 0x829c60,
    speed: 1.3, roam: 4, hp: 22, hits: 2, reach: 1.8, every: 1.25, aggro: 12, run: 3.4, fleeBelow: -1,
    garrison: true, neutral: true,
    drops: { any_fruit: [1, 3], hemp_fibre: [0, 2] },
  },
  mossfolk: {
    noun: 'a mossfolk villager', about: 'a mossfolk villager, among the lantern trees',
    colours: [0x748c56, 0x9c8557, 0x567866], speed: 1.25, roam: 5, hp: 10, flees: true, run: 3.5, neutral: true,
    drops: { any_fruit: [0, 2], seeds_cabbage: [0, 1] },
  },
  // The Future's people (world/future.js), about its plaza in pale suits.
  futurian: {
    noun: 'a futurian',
    about: 'someone from the Future, about their day',
    colours: [0xdfe6ee, 0xb8c4d2, 0x6fd6e8, 0xe58fc4, 0x3a3f4a],
    speed: 1.5,
    roam: 8,
    hp: 10, flees: true, run: 3.8,
    neutral: true,
    drops: { coin: [1, 4] },
  },
  // END-2: a Stone fort's captain, out of the keep when few of the garrison are
  // left (world/Siege.js; his health is set there), and your own watch in a fort you took.
  fort_captain: {
    noun: 'the fort\'s captain',
    about: 'the captain of a Stone fort',
    aboutHostile: 'the captain of the fort — his shield stops light blows, hold one to break it',
    colours: [0x2c2a31],
    helm: 0xb08a3a,
    speed: 2, roam: 2,
    hp: 110, hits: 5, reach: 2.4, every: 1.5, windup: 0.95,
    aggro: 40, run: 3.9, fleeBelow: -1, leash: 200,
    drops: { gold: [3, 5], diamond: [1, 1] },
  },
  // END-3: who comes up out of the floors under the library (config/deepFloors.js, world/FloorRun.js).
  hollow: {
    noun: 'a hollow', called: 'Hollow', about: 'up out of the stone', aboutHostile: 'up out of the stone — hit to fight',
    colours: [0x4a5a5c, 0x566366, 0x3f4d50], speed: 1.6, roam: 2,
    hp: 20, hits: 3, reach: 1.8, every: 1.2, aggro: 40, run: 3.7, fleeBelow: -1, leash: 200, hollow: true,
    drops: { coin: [0, 2] },
  },
  hollow_archer: {
    noun: 'a hollow archer', called: 'Hollow Archer', about: 'up out of the stone', aboutHostile: 'keeps away and shoots — get close',
    colours: [0x4a5a5c, 0x3f4d50], speed: 1.8, roam: 2,
    hp: 14, hits: 3, reach: 1.8, every: 2.4, shoots: 22, standOff: 8, aggro: 40, run: 3.9, fleeBelow: -1, leash: 200, hollow: true,
    drops: { arrow: [0, 2] },
  },
  hollow_shield: {
    noun: 'a hollow with a shield', called: 'Hollow Guard', about: 'up out of the stone', aboutHostile: 'hold a blow to break the shield',
    colours: [0x3f4d50], speed: 1.4, roam: 2,
    hp: 26, hits: 3, reach: 1.8, every: 1.4, aggro: 40, run: 3.3, fleeBelow: -1, leash: 200, hollow: true,
    drops: { coin: [1, 3] },
  },
  hollow_brute: {
    noun: 'a hollow brute', called: 'Hollow Brute', about: 'up out of the stone', aboutHostile: 'slow — step aside and hit back',
    colours: [0x39474a], speed: 1.2, roam: 2,
    hp: 56, hits: 6, reach: 2.3, every: 1.9, windup: 0.95, aggro: 40, run: 2.7, fleeBelow: -1, leash: 200, hollow: true, tall: 2.3,
    drops: { coin: [2, 4] },
  },
  hollow_captain: {
    noun: 'the Hollow Captain', called: 'The Hollow Captain', about: 'guards this floor', aboutHostile: 'hold a blow to break his shield',
    colours: [0x2f3b3e], speed: 1.8, roam: 2,
    hp: 150, hits: 5, reach: 2.4, every: 1.5, windup: 0.9, aggro: 60, run: 3.8, fleeBelow: -1, leash: 200, hollow: true, tall: 2.2,
    drops: {},
  },
  keeper: {
    noun: 'the Keeper', called: 'The Keeper', about: 'guards this floor', aboutHostile: 'a post stops him when he charges',
    colours: [0x57606a], speed: 2, roam: 2,
    hp: 300, hits: 5, reach: 2.6, every: 1.6, windup: 0.8, aggro: 60, run: 3.4, fleeBelow: -1, leash: 200, hollow: true, tall: 3.2, noKnock: true,
    drops: {},
  },
  fort_watch: {
    noun: 'one of your watch',
    about: 'one of your watch — the fort is yours',
    colours: [0x2f7f86],
    speed: 1.2, roam: 2.5,
  },
  city_guard: {
    noun: 'a city guard',
    about: 'a city guard — keeping the peace',
    aboutHostile: 'a city guard — after you now, hit to fight',
    colours: [0x5a5f6a, 0x4f5560],
    helm: 0x9a9fa8,
    speed: 1.4,
    roam: 2,
    hp: 22, hits: 3, reach: 1.9, every: 1.2,
    aggro: 18, run: 3.8, fleeBelow: -1,
    neutral: true,
    leash: 50,
    drops: { coin: [2, 6], iron_ingot: [0, 1] },
  },
  merchant: {
    noun: 'a merchant',
    about: 'a merchant at a stall',
    colours: [0x7a2f3a, 0x3f5a7a],
    speed: 0,
    roam: 0,
    hp: 10, flees: true, run: 3.4,
    neutral: true,
    drops: { coin: [3, 8] },
  },
  // The goblins of the great caves (UNDER-6): miners and brickmakers, kin to
  // the market's traders. Neutral, as a city's people are. `tall` is how high
  // they stand (a person is 1.8), `goblin` lets them potter about a town.
  goblin_miner: {
    noun: 'a goblin miner',
    about: 'a goblin miner, counting under their breath',
    colours: [0x6b4a32, 0x4a5257, 0x8d6a45], skin: 0x7da343, tall: 1.3, goblin: true,
    speed: 1.4,
    roam: 5,
    hp: 12, flees: true, run: 3.8,
    neutral: true,
    drops: { coin: [0, 3], brick: [0, 2], coal: [0, 2] },
  },
  goblin_keeper: {
    noun: 'a goblin keeper',
    about: 'a goblin keeper, minding the lamps and the ledger',
    colours: [0x3f5a52], skin: 0x88a94c, tall: 1.3, goblin: true,
    speed: 0,
    roam: 0,
    hp: 14, flees: true, run: 3.4,
    neutral: true,
    drops: { coin: [3, 8], brick: [0, 2] },
  },
  goblin_guard: {
    noun: 'a goblin guard',
    about: 'a goblin guard, under a cooking pot and behind its lid',
    aboutHostile: 'a goblin guard, after you now. Hit to fight',
    colours: [0xa8503a], skin: 0x73963a, helm: 0x83888c, tall: 1.3, goblin: true,
    speed: 1.4,
    roam: 2,
    hp: 26, hits: 3, reach: 1.8, every: 1.2,
    aggro: 16, run: 3.8, fleeBelow: -1,
    neutral: true, chases: true,
    leash: 40,
    drops: { coin: [2, 5], brick: [1, 3], coal: [0, 2] },
  },
  goblin_chief: {
    noun: 'the goblin chief',
    about: 'the oldest goblin here, with a key for every door',
    colours: [0x4b2f4a], skin: 0x90a070, tall: 1.4, goblin: true,
    speed: 0,
    roam: 0,
    hp: 30, flees: true, run: 2.8,
    neutral: true,
    drops: { coin: [6, 12], brick: [2, 4] },
  },
  explorer: {
    noun: 'an explorer',
    about: 'an explorer, passing through',
    colours: [0x6f8f5a, 0x8a7a55, 0x5f7f86],
    speed: 2.3,
    hp: 10, flees: true, run: 3.6,
    drops: { gold: [0, 1], cooked_meat: [0, 1] },
  },
  messenger: {
    noun: 'a messenger',
    about: 'a messenger, with news for your settlement',
    colours: [0x5a7fa8],
    speed: 2.8,
    hp: 8, flees: true, run: 4,
    drops: { gold: [0, 1] },
  },
};

export const WANDERER_NAMES = [
  'Aldric', 'Bryn', 'Cato', 'Dela', 'Edda', 'Fenn', 'Garrow', 'Hesk', 'Ines', 'Joss',
  'Kell', 'Lark', 'Maren', 'Nell', 'Orrin', 'Pim', 'Quill', 'Rook', 'Saba', 'Teg',
  'Ulla', 'Vesk', 'Wyn', 'Yara', 'Zed',
];

/** A goblin town's people (world/goblinTown.js): enough that no two in one town share a name. */
export const GOBLIN_NAMES = [
  'Nib', 'Pock', 'Wattle', 'Crumb', 'Soot', 'Button', 'Rind', 'Mudge', 'Thimble', 'Gribble', 'Pewter', 'Latch', 'Burr', 'Fettle', 'Wicket', 'Tansy',
  'Dob', 'Snick', 'Hobnail', 'Marl', 'Tuppence', 'Grist', 'Clinker', 'Spool', 'Tack', 'Wodge', 'Bodkin', 'Smidge', 'Peg', 'Ember', 'Cobb', 'Nettle',
  'Trivet', 'Dibble', 'Jot', 'Slate', 'Murk', 'Flint', 'Bung', 'Quoin', 'Sprig', 'Lath', 'Tinder', 'Cog', 'Snuff', 'Bracket',
];

/**
 * What a messenger says when they reach your settlement. `{dir}` becomes the
 * compass direction of the place from your settlement, so the news is also a
 * way to find it.
 */
export const NEWS = {
  hermit: [
    'Somebody lives alone in a hut out to the {dir}. Doesn\'t come to market.',
    'There\'s smoke from a hermit\'s chimney to the {dir}, most mornings.',
  ],
  camp: [
    'Bandits have made camp to the {dir}. Keep your storehouses shut at night.',
    'Saw a campfire to the {dir} last night — not travellers. Keep your eyes open.',
  ],
  kingdom: [
    'Far to the {dir} there\'s a city of black stone behind high walls. The Stone King rules it.',
    'Soldiers in dark iron on the road from the {dir}. They say the Stone King is gathering an army.',
  ],
  spring: [
    'There\'s a pool to the {dir} with every colour round it. My knees never felt better.',
    'The ground to the {dir} shakes, and then a river goes straight up into the sky. I saw it.',
  ],
  mushroom_wood: [
    'Mushrooms as tall as houses, to the {dir}. The red ones throw you off.',
    'Lights in the woods to the {dir} at night, green ones. Nobody lives there.',
  ],
  ruin: [
    'There are old walls standing in the grass to the {dir}. Nobody remembers whose.',
    'A shepherd found a ruin to the {dir} — says there\'s a chest under the rubble.',
  ],
  ruined_temple: [
    'Pillars to the {dir}, marble, half of them fallen. A temple to something, once.',
    'They say there\'s an altar to the {dir} that still has gold on it.',
  ],
  mine: [
    'There\'s an old mine to the {dir}. The miners left in a hurry and never came back.',
    'Timber over a hole in the ground, to the {dir}. Ore still in the walls, they say.',
  ],
  monument: [
    'You can see a tall black stone from the hills to the {dir}. Gold at the top.',
    'Somebody raised a monument to the {dir}, long ago. Somebody left things at its foot.',
  ],
  // What the Stone King says to you, by the ring you bear (Phase 7e).
  king: {
    none: ['Who are you, to walk into my city unbidden? Go home, little builder.', 'Bear no ring and you are nothing to me. Come back when a god has looked at you.'],
    white: ['The Sky Ring. I know that light — my army will come for it, round after round.', 'You wear the sky\'s gold in my hall? Leave, while my guards let you.', 'Peace? I hold forts and captives, little builder. Open one of my forts and I may listen.'],
    // Peace made with him (LAUNCH-31).
    settled: ['You paid for your peace, and you have it. My army stays home.', 'I wanted the sky. I settled for your gold. Do not make me count it again.'],
    black: ['The Stone Ring... so the stone god looked at you too. Swear to him in my temple and my warriors are yours.', 'Kneel at the altar of Nightstone, ring-bearer. Then we will talk of armies.'],
    // The Sky Kingdom fallen: you, Lord of the Sky.
    victor: ['Lord of the Sky! The island you fell from hangs at your feet. My halls are open to you, always.', 'They will sing of this in the deep halls for a thousand years: the one who fell from the sky, and brought down its King.', 'The sky god is silent at last. Rule your island well, my lord — and remember who gave you the army that took it.'],
    sworn: ['A thousand of my warriors march under your banner. Feed them, and they will follow you to the sky itself.', 'The Sky Kingdom hangs on its chains, far to the {dir} — look for its light low in the sky. Bring it down, and I will honour you above every lord I have.', 'Its anchor towers stand on the ground under it, each with a lift up the chain. Its King sits in the palace in the middle. Go to the {dir}.'],
  },
  tribe: [
    'There are people living up in the great trees to the {dir}. They never come down.',
    'Lights in the treetops to the {dir}, at night. The tree people, they say. Leave their chests alone.',
  ],
  city: [
    'There\'s a walled city to the {dir}, with a market in the square. They take coins.',
    'Merchants on the road from the {dir} — a city out that way, guards on the gate.',
  ],
  outpost: [
    'The Stone Kingdom has a fort out to the {dir}. Dark walls, black banners. They say its armoury is full.',
    'Soldiers in dark iron at a fort to the {dir}. Don\'t go near it wearing the sky\'s gold.',
    'They hold people in the Stone Kingdom\'s fort to the {dir}. You can hear them from the road.',
  ],
  caravan: [
    'Dune caravans are camped far out to the {dir}. They carry rare wares, but their guards watch closely.',
    'Travellers from a canvas camp to the {dir}. They cross the desert with the seasons.',
  ],
  mossfolk: [
    'A village grown into the forest lies to the {dir}. Its lanterns are green at night.',
    'There are mossfolk beneath the tallest trees to the {dir}. Their huts are all leaves and light.',
  ],
  ruined_city: [
    'To the {dir} there\'s a city with nobody in it. Walls fallen, roofs caved in. Chests still in the houses, they say.',
    'An empty city to the {dir}. Whatever happened there, the people never came back.',
  ],
  quiet: [
    'The roads are quiet. That\'s all the news there is.',
    'An explorer came through mapping the far country. Didn\'t stay.',
    'Good weather on the plains. Herds are fat this year.',
  ],
};

/**
 * What an explorer carries for you (IMP-1: "we need explorers to give
 * saplings and other materials when approaches"; decided 29 October: "Each
 * explorer should have 2 gifts available, that can be taken").
 *
 * Every explorer has two gifts, taken one at a time when you talk to them: a
 * pair of saplings first, then one thing from the pack they carry. Once both
 * are taken they have nothing more to give.
 */
export const EXPLORER_PACK = [
  { give: { iron_ore: 3 }, region: 'the northern hills' },
  { give: { copper_ore: 4 }, region: 'the red canyons' },
  { give: { gold_ore: 1 }, region: 'the far mountains' },
  { give: { coal: 5 }, region: 'the high peaks' },
  { give: { apple: 4 }, region: 'the orchard country' },
  { give: { vegetables: 4 }, region: 'the river farms' },
  { give: { cooked_meat: 3 }, region: 'the herding plains' },
  { give: { mushroom_red: 2 }, region: 'the oak forests' },
  { give: { mushroom_lilac: 2 }, region: 'the dark forests' },
  { give: { mushroom_pale: 2 }, region: 'the birch woods' },
  { give: { leather: 2 }, region: 'the tanners of the south' },
  { give: { string: 3 }, region: 'the spinners of the east' },
  { give: { clay: 4 }, region: 'the wetlands' },
  { give: { dark_wood: 3 }, region: 'the dark forest' },
  { give: { white_wood: 3 }, region: 'the birch country' },
  { give: { seeds_carrot: 2 }, region: 'the river farms' },
  { give: { seeds_potato: 2 }, region: 'the highland farms' },
  { give: { seeds_hemp: 2 }, region: 'the spinners of the east' },
];
// FRUIT-3: until the wizard sells fruit seeds, an explorer can carry one
// (planted in a Plant Pot: config/fruitPlants.js).
EXPLORER_PACK.push(
  { give: { seeds_apple: 1 }, region: 'the orchard country' },
  { give: { seeds_grape: 1 }, region: 'the southern vineyards' },
  { give: { seeds_raspberry: 1 }, region: 'the berry hills' },
  { give: { seeds_passion: 1 }, region: 'the warm coast' },
);
/** Each gift is {give, region?}. Gifts saved before regions existed have no region and still work. */
export function rollExplorerGifts(rand = Math.random) {
  const extra = EXPLORER_PACK[Math.floor(rand() * EXPLORER_PACK.length)];
  return [{ give: { sapling: 2 } }, { give: { ...extra.give }, region: extra.region }];
}
