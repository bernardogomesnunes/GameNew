import { isBedtime } from './sleepSpots.js'; // VIL-1
import { Rivals, WON as RIVAL_WON, MAX_STRENGTH as RIVAL_MAX } from './Rivals.js';
import { MARCH_DAYS, companyPower, cityPower, forecast, resolve as resolveMarch, survivors } from './marchBattle.js';  // PLAY-12
import { rivalSites } from '../world/rivals.js';  // PLAY-12
import { GAME_DAY_SECONDS, gameDaysText } from '../render/DayCycle.js';
import { Crops, harvestOf, farmProduce, tendFarm, farmSeedSlots } from './Crops.js';
import { FIELD_CROPS, CROPS_BY_KIND, cropOf, RIPE } from '../config/crops.js';
import { Saplings } from './Saplings.js';
import { FruitPlants } from './FruitPlants.js'; // FRUIT-3, FRUIT-4
import { plantOf, FRUIT_PLANTS_BY_KIND } from '../config/fruitPlants.js';
import { Jars } from './Jars.js'; // FOOD-5
import { Shelves } from './Shelves.js'; // FOOD-6
import { MushyLogs, MUSHY_KINDS, mushyOf, mushyYield } from './MushyLogs.js'; // PLAY-14..21
import { TurfSpread } from './TurfSpread.js';
import { penProduce, penRoundProduce, amberFrom, herdToJSON } from './Ranch.js';
import { MOBS_BY_ID } from '../config/mobs.js';
import { Inventory, DEFAULT_SLOTS, PLAYABLE_SLOTS } from '../items/Inventory.js';
import { Territory } from '../world/Territory.js';
import { StructureRegistry } from '../structures/StructureRegistry.js';
import { tierStatus, validateStructure, inspect } from '../structures/validate.js';
import { Hunger } from '../survival/Hunger.js';
import { Health } from '../survival/Health.js';
import { Skills } from '../progression/Skills.js';
import { StationWork } from './StationWork.js';
import { Counters } from './Counter.js';
import { Crucibles } from './Crucible.js';
import { Crafting } from './Crafting.js';
import { Settlers } from './Settlers.js';
import { allowedAt } from './Asks.js';
import { DESIGN_FOR_STRUCTURE } from '../config/starterDesigns.js';
import { starterDesign } from '../prefabs/HouseDesigns.js';
import { VillagerJobs } from './VillagerJobs.js';
import { lifeDays, SPOIL_STEP_DAYS, FOOD_TIP, AMBER_LEFT, CELLAR_WATCH } from '../config/food.js';
import { inCellar } from './Cellar.js'; // FOOD-7

import { ITEM_FOR_BLOCK, ITEMS_BY_ID, ITEMS, itemName, isTool, isFood, stackLimit, migrateSavedItems } from '../config/items.js';
import { MILESTONES } from '../config/skills.js';
import { STRUCTURES, STRUCTURES_BY_ID, structuresForAge, CAMP_STRUCTURES, hasLevels, producesAt, intervalAt, yieldAt, scaleProduce, forestYield, PRODUCTION_PACE, FOREST_WOODS } from '../config/structures.js';
import { campLand, campSpot, oldSpot, eraRefuses, amberLeft, noteAmber } from './Camp.js'; // PAST-1
import { inPast } from '../world/past.js';
import { Pads } from './Pads.js'; // PAST-2
import { Movers } from './Movers.js';
import { COAL_MAX, DRILLS_MAX, Drills } from './Drills.js';
import { WINCHES_MAX, WINCH_PLANKS, WINCH_RAILS, Winches } from './Winch.js'; // AGE-6
import { CARTS_MAX, CART_SLOTS as TUB_SLOTS, Carts } from '../world/Carts.js';
import { FishBook } from './Fishing.js';
import { SeaFinds } from './SeaFinds.js';
import { Lairs } from './Lairs.js';
import { HandWork, isAxeItem, isPickaxeItem, QUARRY_ROUND, QUARRY_CRACKS, SWINGS, TREE_LOGS, prayerPays } from './HandWork.js'; // WORK-2
import { Fair } from './Fair.js'; // AGE-6
import { Practice } from './Practice.js';
import { Forts } from './Forts.js'; // END-2
import { Depths } from './Depths.js'; // END-3
import { Board } from './Board.js'; // AGE-8
import { FAIR_CUP, fairGame } from '../config/fair.js';
import { TAVERN_MAX_GOLD, tavernUnlocked, lockedText } from '../config/tavern.js'; // MINI-16
import { afterRound as dartsAfter } from '../games/dartsRules.js'; // MINI-16
import { AIR, BLOCKS_BY_ID, isClear, isFluid, doorPart, stationOf, JAR_BLOCK, SHELF, AMBER_LOG, STRONGBOX } from '../config/blocks.js';
import { WEAR_SLOTS, HIT_CAUSES, DODGE_CAUSES, FOE_CAUSES, throughArmour } from '../config/armour.js';
import { AgeEvents, billFor } from './AgeEvents.js';
import { DEFAULT_DIFFICULTY, difficulty } from '../config/difficulty.js';
import { lootFor, LOOT } from './Loot.js';
import { tradersFor, TRADERS_BY_ID, GOBLIN_SKIN, goodsFor, PURSE, sellPrice, buysFor, orderSlots, wornCoins } from '../config/traders.js';
import { QUESTS, QUESTS_BY_ID } from '../config/quests.js';
import { MOMENTS } from '../config/moments.js';
import { TABLETS_BY_ID } from '../config/tablets.js';
import { librarySite, overLibrary } from '../world/library.js';
import { townNear } from '../world/goblinTown.js';
import { overTown } from '../world/townSite.js';
import { RECIPES, RECIPES_BY_ID } from '../config/recipes.js';
import { BOOSTS, BOOST_SECONDS } from '../config/drinks.js';
import { Guardian } from '../world/Guardian.js';
import { Notices } from './Notices.js';
import { Collection } from './Collection.js';
import { stationsFor, serve as serveStations } from '../world/Passengers.js';
import { placesOf } from '../world/wildPlaces.js';
import { ensureEmergingPlaces, emergingState, installEmergingPlaces } from '../world/emergingPlaces.js';
import { ageOf, ageIntro, ageName, goalLabel, FINAL_AGE, WAR_AGE, OLD_AGE, AGES_VERSION } from '../config/ages.js';
import { pickTale, TALES_BY_ID } from '../config/tales.js';
import { War } from './War.js';
import { SkyWar } from './SkyWar.js';
import { skyAt, ISLAND_R } from '../world/skyKingdom.js';
import { Defenders, MAX_SOLDIERS } from '../world/Defenders.js';
import { UNITS_BY_ID, unitCost, payForUnit, soldierCap, SOLDIER_CAPS } from '../config/soldiers.js';
import { Army, ARMY_SIZE } from '../world/Army.js';
import { RESEARCH_BY_ID, RESEARCH_IDS } from '../config/research.js';  // PLAY-12
import { Trains, CAR_SLOTS, PART_LENGTH } from '../world/Trains.js';
// PLAY-11: the Factory.
import { endingFor } from '../config/lore.js';
import { SkyPath, CAPTIVES_WANTED, peacePrice, HEIRLOOM_REWARD, STAY_GIFT } from './SkyPath.js';
import { factoryMachines } from '../config/structures.js';
import { Magic } from './Magic.js'; // WIZ-4
import { HUT, HAT } from '../config/magic.js';
import { MAGIC_TARGET } from '../config/blocks.js';
import { runLines, cleanLines, factoryRecipes, isLineRecipe, maxLines, lineDaily, MACHINE_NAMES } from '../structures/Factory.js';
// PLAY-11 end

/** Game days a dinosaur egg takes to hatch once it's set down. */
export const HATCH_DAYS = 2;

/**
 * Everything that makes Duilt different from the sandbox, in one object.
 *
 * Game.js owns the world, the camera and the input; this owns the rules. Mining
 * fills a bag instead of a wallet, placing spends from it, the border says no,
 * buildings get claimed and pay out, and hunger keeps the whole chain urgent.
 *
 * `sandbox` is what Creative actually is now: the same engine, the same bag,
 * the same buildings and settlers — reported directly as wanting "basically
 * all items available… only need one of each… add it to the equipable panel
 * and use it," and structures that "just work" rather than needing claimed
 * and paid for — with the parts that make it Duilt rather than a sandbox
 * turned off one at a time: no cost to place or claim, no hunger, no border,
 * no age to advance through, no achievement/level gate on any block. Every
 * place that behaviour lives stays the single source of truth for it; this
 * only ever adds `if (this.sandbox)` at the front of it, never a second copy.
 */

/** How many slots a chest you make has. A chest left where you fell holds whatever you had. */
export const CHEST_SLOTS = 27;
/** A cart's load (asked for directly: "This should take 40 slots of items"). */
export const CART_SLOTS = 40;
const chestKey = (x, y, z) => `${x},${y},${z}`;

/** The leaves of every kind of tree. */
const LEAF_BLOCKS = new Set([5, 42, 44, 517]);
/** What a broken leaf might drop besides itself, and how often. */
export const LEAF_DROPS = [['sapling', 0.1]];
/** FRUIT-2: oak leaves (block 5) also drop acorns, in place of the old fruit. */
export const OAK_LEAF_BLOCK = 5;
export const OAK_DROPS = [['acorn', 0.06]];
/**
 * Grass, broken, now and then gives up seeds — so a farm can always be
 * planted. Asked for directly: "To build a farm I need seeds and there's no
 * seeds ... maybe we should have grass that when broken we can drop seeds."
 * One crop's seeds, whichever turns up (backlog batch 2: no mixed seeds);
 * an entry with a list of ids gives one of them.
 */
export const WILD_SEEDS = FIELD_CROPS.map((c) => `seeds_${c.kind}`);
export const GRASS_DROPS = [[WILD_SEEDS, 0.2]];
const GRASS = 1;
const FARMLAND_BLOCK = 21;
/** How near a station block (the wood mill) you have to stand to work at it. */
const BLOCK_STATION_REACH = 4;

const STARTING_KIT = { axe: 1, bucket: 1, apple: 4, seeds_carrot: 4, seeds_potato: 4 };

/** How a quest names the place it sends you to. */
const FIND_WORDS = { ruin: 'a ruin', hermit: 'the hermit\'s hut', kingdom: 'the Stone Kingdom' };

/** How many points you can mark on the map, and how long a name one takes. */
export const MAX_PINS = 50, PIN_NAME_MAX = 24;

/** The Sky King's gifts (IMP-31): a sky sword, a set of sky armour, and gold ingots. */
export const SKY_GIFT = { sword_sky: 1, armour_sky_head: 1, armour_sky_body: 1, armour_sky_legs: 1, armour_sky_feet: 1, gold: 20 };

/** MINI-1: food a farm close-up picks, and logs a forest close-up cuts. */
const FARM_ROUND_FOOD = 5;

const CLEAR_MACHINE = 'Leave the time machine clear. Move it a few blocks away.';

/** Blocks a wild herd keeps from your buildings when it arrives. */
export const HERD_GAP = 12;

export class DuiltGame {
  constructor({ world, scene, bus, age = 1, sandbox = false }) {
    this.world = world;
    this.bus = bus;
    this.sandbox = sandbox;
    // Animals kept in pens — see duilt/Ranch.js. Wild ones aren't here.
    this.herd = [];
    // Horses you've tamed, and the carts on them (tameHorse/hitchCart):
    // the same objects the Mobs list holds, so where one stands is saved
    // where it's got to — see toJSON.
    this.mounts = [];
    // Machines you've set down in the world (asked for directly: "a
    // physical vehicle to fly. I could place it and fly in it"): { kind,
    // x, y, z, yaw }. A Helix is kind 'helix'; a record with no kind is a
    // Plainer parked by a save from before it was worn — pick it up to
    // wear it. One you're flying is the same record, moving with you — see
    // Game.pilot.
    this.machines = [];
    // Trains on your rails (Age 5) — see world/Trains.js.
    // The notification centre's list, kept with the world (duilt/Notices.js).
    this.notices = new Notices();
    // The collection book (duilt/Collection.js): everything you've held.
    this.collection = new Collection();
    // The god's cube (world/godCube.js): whether you've beaten the other
    // god, taken his stash, and where to come back to.
    this.cube = { beaten: false, stash: false, entered: false };
    // Time travel (world/past.js): whether you've been to the Past, and,
    // while you're there, where to come back to.
    this.time = { pastVisited: false, back: null, camp: null, hatched: 0, penned: 0, futureVisited: false, futureKnown: false };
    // A Battle world's rivals (duilt/Rivals.js), or null in any other world.
    this.battle = null;
    // Dinosaur eggs set down, each { x, y, z, type, laid } — `laid` on the
    // world's day count. HATCH_DAYS on, they hatch (Game.hatchEggs).
    this.eggs = [];
    this.trains = new Trains({ world, makeLoad: () => new Inventory({ slots: CAR_SLOTS, bus: this.bus }) });
    this.dayTime = null; // see toJSON
    // Designs you placed that didn't count yet — see waitFor.
    this.waiting = [];
    // What's planted where, and when — see duilt/Crops.js.
    this.crops = new Crops();
    // Saplings, and the world's own count of days for them to grow by: it
    // only runs while you play (Game adds each day as the clock turns).
    this.saplings = new Saplings();
    this.mushyLogs = new MushyLogs(); // PLAY-15
    this.pads = new Pads(); // PAST-2: teleport pads, joined two by two
    this.movers = new Movers(); // UNDER-4: what each Mover pushes, and holds out
    this.drills = new Drills({ bus: this.bus }); // UNDER-7: Mining Drills set down in the world
    this.winches = new Winches(); // AGE-6: what digs a way down, and the carts that run on it
    this.carts = new Carts({ world, makeLoad: (saved) => { const load = new Inventory({ slots: TUB_SLOTS, bus: this.bus }); if (saved) load.loadJSON(saved); return load; } });
    this.lairs = new Lairs(); // AGE-7: the cave beasts' nests, and what is left in them
    this.quietHands = false; // AGE-7: every crystal taken from under one that slept on
    this.sea = new SeaFinds(); // FISH-3: the clams and sunken chests you have opened
    this.fish = new FishBook(); // FISH-1: the kinds you have caught
    this.jars = new Jars(); // FOOD-5: placed Glass Jars, "x,y,z" -> { food, portions, used }
    this.shelves = new Shelves({ bus: this.bus }); // FOOD-6: Pantry Shelves, left half's "x,y,z" -> Shelf of 12 jars
    this.fruitPlants = new FruitPlants(); // FRUIT-4
    // Bare dirt next to turf grows over in 5 to 50 game days (TurfSpread).
    this.turf = new TurfSpread();
    this.days = 0;
    // FOOD-1: the `days` value of the last spoil pass. Food ages only as this world's days pass.
    this.foodDay = 0;
    this.difficulty = DEFAULT_DIFFICULTY; // LAUNCH-36 (config/difficulty.js)
    this.dodging = () => false; // LAUNCH-35: Game says when you are mid sidestep
    this.dodgeTipTold = false;
    this.vaultKeys = 0; // UNDER-7: keys the goblins have given you, and vaults you have opened
    this.vaultsOpened = 0;
    this.tremor = { wait: null, cells: null, left: 0, warned: false }; // UNDER-8: the crack that is open, and the time to the next
    this.tablets = []; // UNDER-3: the tablets read, in order (config/tablets.js)
    this.townsFound = []; // UNDER-6: the goblin towns found, by id. The first opens the goblins' recipes.
    // The fighting moves told about already (GameFight.fightTip).
    this.fightTips = [];
    this.ageEvents = new AgeEvents(); // LAUNCH-39
    this.foodTipTold = false; // FOOD-2: the once-only tip, told the first time food passes half its life
    // WORK-1: buildings make goods only while a villager works there. Worlds
    // saved before that get WORK_GRACE_DAYS of the old way (days to end on).
    this.workGraceUntil = null;
    this.workGraceTold = false;
    // PLAY-22/23: coins each trader has paid out today, and the game day standing orders last ran.
    this.purses = { day: 0, spent: {} };
    this.marketDay = 0;
    this.emergingPlaces = emergingState(world.gen?.emergingPlaces);
    // What a broken leaf drops besides itself: Math.random, unless a test
    // wants it to be sure.
    this.rand = Math.random;
    this.inventory = new Inventory({ bus, endless: sandbox });
    this.inventory.had = new Set(); // PLAY-36: everything that came into the bag since the book last looked
    this.territory = new Territory({ world, scene, bus, age, sandbox });
    // A building's day is a game day (see StructureRegistry's dayLengthSeconds).
    // At PRODUCTION_PACE: a building's day is five game days, so what it makes
    // a game day is a fifth of what's written on it.
    this.structures = new StructureRegistry({ world, bus, inventory: this.inventory, dayLengthSeconds: GAME_DAY_SECONDS / PRODUCTION_PACE });
    this.hunger = new Hunger(bus);
    // Ten hearts — see survival/Health.js. A sandbox never takes damage.
    this.health = new Health(bus);
    // What's in each chest in the world, by where it stands — see chestAt.
    this.chests = new Map(); // "x,y,z" -> { inventory, grave }
    // FOOD-7: is a holder in a cellar? "x,y,z" -> { in, day }. Not saved; see cellarOf.
    this.cellarCache = new Map();
    // FOOD-10: deliveries try chests in a cellar first (see StructureRegistry.deliver).
    this.structures.cellarChests = () => this.cellarChests();
    // What you're wearing — see wear(). Each slot { id, wear } or null.
    this.worn = Object.fromEntries(WEAR_SLOTS.map((k) => [k, null]));
    this.skills = new Skills(bus);
    // Which ring you forged, if any: 'white' or 'black' — for good (Phase 7c).
    this.ring = null;
    // What your Sanctuary called to you, once it's raised (Phase 7d).
    this.guardian = null;
    this.heard = new Set(); // the tales you've been told (config/tales.js)
    // The Stone path's end: the Sky King brought down (world/skyKingdom.js).
    this.skyFallen = false;
    /** The path's ending was told; and the last Age is done, its page shown. Saved, so neither comes back at every load. */
    this.ended = false;
    this.finished = false;
    /** IMP-31: whether the Sky King has given his gifts. */
    this.skyGift = false;
    // The Sky side's own story: captives freed, peace, the Sky King's visit (SkyPath.js).
    this.skyPath = new SkyPath();
    /** CRAFT-9 part 4: the Mason's Bench given to a world past Age 3 on its first load (masonsBenchGift), or null. */
    this.gifted = null;
    // The painting you wake by after a fall, if you chose one (playtest, P1).
    this.spawn = null;
    // Drinks going (playtest, P5): { haste | strength | speed: seconds left }.
    this.boosts = {};
    // WIZ-4: Magic points and level; off until the wizard arrives.
    this.magic = new Magic();
    // Places you've found out in the world (playtest, P4), as "kind@x,z".
    this.found = new Set();
    this.sighted = new Set(); // seen through a spyglass (LAUNCH-40)
    /** Points you marked on the map yourself: { x, z, name }. */
    this.pins = [];
    // The places you've taken treasure from — a city's, a tribe's, an
    // outpost's — the same keys as `found`. Age 11's goals read it.
    this.raided = new Set();
    // Age 1's lessons, once learnt (see noted): a tree broken for wood, a
    // bucket filled, a pickaxe made.
    this.firsts = new Set();
    // Quests (config/quests.js): for each one that has opened, what the
    // counts stood at when it did, and whether it's been handed in.
    this.quests = {};
    // Running counts a quest can ask about: animals you hunted, things you
    // bought, buildings you evolved. Only ever go up.
    this.tally = { hunt: 0, trade: 0, evolve: 0 };
    // Story moments told in this world (config/moments.js), in the order
    // they happened — each only once.
    this.moments = [];
    // For the secrets (config/achievements.js): which kinds of animal you've
    // hunted, and which traders you've bought from.
    this.huntedKinds = new Set();
    this.tradedWith = new Set();
    // The Stone Kingdom's war on you, from the last age on — see War.js.
    this.war = new War();
    // The Stone path's attacks on the Sky Kingdom, and its taxes (SkyWar.js).
    this.skyWar = new SkyWar();
    // Your soldiers and tower archers — see world/Defenders.js.
    this.defenders = new Defenders({ world });
    // The Stone path's thousand, once sworn for — see world/Army.js.
    this.army = new Army({ world });
    // What's been studied at a university that isn't a skill (backlog batch 2).
    this.research = {};
    // What the university is researching now, if anything: { id, name,
    // started, days } — `started` on the world's day count (this.days).
    this.studying = null;
    // PLAY-12: the Armoury's own slot, same shape as `studying`, so a study
    // at the university never blocks arms research and the other way round.
    this.armouryStudy = null;
    // IMP-15: the spots at placed stations and the foundry, working on their own.
    this.stationWork = new StationWork({ bag: () => this.inventory });
    // WORK-2: working a forest, quarry, mine or farm by hand (HandWork.js).
    this.handWork = new HandWork({
      produces: (s) => this.handProduces(s),
      cycleSeconds: (s) => intervalAt(STRUCTURES_BY_ID.get(s.type), s.tier ?? 0) * this.structures.dayScale,
      staffed: (s) => !this.sandbox && this.settlers.staffedIds().has(s.id),
      deliver: (payload) => this.structures.deliver(payload),
      hasAxe: () => this.inventory.slots.some((x) => x && isAxeItem(x.id)), // MINI-1
      hasPickaxe: () => this.inventory.slots.some((x) => x && isPickaxeItem(x.id)), // MINI-11b
      useTool: (id, n) => this.inventory.useTool(id, n),
    });
    this.fair = new Fair(); // AGE-6
    this.board = new Board(); // AGE-8
    this.practice = new Practice(); // AGE-9
    this.forts = new Forts(); // END-2
    this.depths = new Depths(); // END-3
    // CRAFT3D-1: each carpentry counter's furniture in progress.
    this.counters = new Counters({ bag: () => this.inventory, deliver: (payload) => this.structures.deliver(payload) });
    // CRAFT3D-3: each crucible's melt and pour, heated only inside a foundry.
    this.crucibles = new Crucibles({ bag: () => this.inventory, deliver: (payload) => this.structures.deliver(payload), heated: (key) => this.inFoundry(key) });
    // CRAFT-9 part 6: each Kiln Oven's firing and draw, heated only inside a kiln.
    this.kilnOvens = new Crucibles({ station: 'kiln_oven', bag: () => this.inventory, deliver: (payload) => this.structures.deliver(payload), heated: (key) => this.inBuilding(key, 'kiln') });
    // PLAY-16: each Dehydrator's drying and draw. It needs no building round it.
    this.dehydrators = new Crucibles({ station: 'dehydrator', bag: () => this.inventory, deliver: (payload) => this.structures.deliver(payload), heated: () => true });
    // PLAY-19: each Cauldron's simmering and serving. It has its own fire.
    this.cauldrons = new Crucibles({ station: 'cauldron', bag: () => this.inventory, deliver: (payload) => this.structures.deliver(payload), heated: () => true });
    this.crafting = new Crafting({
      inventory: this.inventory, world, skills: this.skills,
      locked: (r) => (r.ring && this.ring && this.ring !== r.ring ? `You forged the ${this.ring === 'white' ? 'Sky' : 'Stone'} Ring — the other is closed to you`
        : r.needsTemple && !this.sandbox && !this.structures.list().some((s) => s.type === 'temple' && s.valid && (s.tier ?? 0) >= r.needsTemple) ? `Raise a temple to level ${r.needsTemple + 1} first`
        : r.armsRing && !this.sandbox && !this.ring ? 'Forge a ring first — its arms follow it'
        : r.armsRing && this.ring && this.ring !== r.armsRing ? `You forged the ${this.ring === 'white' ? 'Sky' : 'Stone'} Ring — the other is closed to you`
        : r.study && this.studySlot(r.station) ? `The ${r.station === 'armoury' ? 'armoury' : 'university'} is busy with ${this.studySlot(r.station).name.toLowerCase()} — ${this.researchLeftText(r.station)} left`
        // The Future's materials: read its Archive first (world/future.js).
        : r.future && !this.time.futureKnown ? 'Knowledge from the Future — read the Archive in its university, and bring it home'
        // UNDER-6: the goblins' furniture, once you have seen it in one of their towns.
        : r.goblin && !this.sandbox && !this.townsFound.length ? 'Find a goblin town in the great caves'
        // UNDER-7: a machine you copy: held once, then made (the first lies in a goblin vault).
        : r.held && !this.sandbox && !this.collection.have.has(r.held) ? 'Nobody up here knows how it is made. Find the first one, deep under the ground'
        // WIZ-5: a potion is brewed only once the wizard has taught it.
        : r.potion && !this.magic.knows(r.potion) ? 'The wizard has not taught you this yet' : null),
      hidden: (r) => this.studyHidden(r) || (r.needsWizard && !this.magic.active && !this.structures.list().some((x) => x.type === HUT && x.valid)), // WIZ-7: the hut, not the next checkWizard tick
      onStudy: (r) => this.startStudy(r),
      onMade: (r) => {
        if (r.ring && !this.ring) {
          this.ring = r.ring;
          this.bus?.emit('ring:forged', { ring: r.ring });
          // The Stone Ring makes you the Stone King's: he calls his army home.
          if (r.ring === 'black' && this.war.truce()) this.bus?.emit('war:truce', { round: this.war.round });
          // It's one of Age 7's goals: the last one done, the age moves on
          // now, not at the next block you happen to place (reported
          // directly: "ive finish age seven and cant progress to 8").
          this.checkAgeAdvance();
        }
      },
    });
    this.settlers = new Settlers({
      world, structures: this.structures, inventory: this.inventory, skills: this.skills, bus,
      // They eat from the storehouses before your bag (#10).
      stores: () => this.structures.stores().map((x) => x.store),
      // The barracks's soldiers live here too, and eat with everyone.
      garrison: () => this.defenders?.residents ?? 0,
    });
    // VIL-7: villagers ask only for what can be had at the current Age (all items in a sandbox).
    this.settlers.asksAllowed = (id) => allowedAt(this.age, this.sandbox)(id);
    // VIL-1: bedtime follows the day clock (Game keeps dayTime), except in a battle.
    this.settlers.night = () => isBedtime(this.dayTime) && this.war?.live.stage !== 'fighting' && !this.practice?.on;
    this.jobs = new VillagerJobs({world,settlers:this.settlers,structures:this.structures,inventory:this.inventory,bus});
    this.lastCollect = Date.now();
  }

  /**
   * Studying at a university (backlog batch 2). Only the next level of each
   * skill is offered, and engineering only until it's learnt.
   */
  studyHidden(r) {
    if (!r.study) return false;
    if (r.study === 'engineering') return !!this.research.engineering;
    // PLAY-12: the Armoury's pieces. Learnt ones are hidden, and so are the
    // rest of a group (Sky Arms or Dark Arms) once one is; one whose
    // `after` isn't learnt yet is not offered.
    if (RESEARCH_BY_ID.has(r.study)) {
      if (this.research[r.study]) return true;
      if (r.group && [...RESEARCH_BY_ID.values()].some((p) => p.group === r.group && this.research[p.id])) return true;
      return !!r.after && !this.research[r.after];
    }
    return this.skills.levelOf(r.study) !== r.level - 1;
  }

  /** PLAY-12: the study running at a station (`university` or `armoury`), or null. */
  studySlot(station = 'university') {
    return station === 'armoury' ? this.armouryStudy : this.studying;
  }

  /**
   * How long a piece of research takes, in game days. Asked for directly:
   * "We should start as 2 in day games and increase time for research in
   * each level. By 1 day." — two days for level 1, three for level 2...
   */
  static researchDays(r) {
    return 1 + (r?.level ?? 1);
  }

  /**
   * Studying at a university takes time (asked for directly: "The
   * university should research stuff and this should take time"). The bill
   * is paid when it starts; the skill rises, or the research is learnt,
   * once its days have passed (finishResearch). One thing at a time. In a
   * sandbox it's done at once, as before.
   */
  startStudy(r) {
    if (this.sandbox) return this.study(r);
    const st = { id: r.id, name: r.result ?? r.name, started: this.days, days: DuiltGame.researchDays(r) };
    if (r.station === 'armoury') this.armouryStudy = st; else this.studying = st;
    this.bus?.emit('research:started', { ...st, station: r.station });
  }

  /** How far the research is at a station: { id, name, done, days, ratio }, or null. */
  researchProgress(station = 'university') {
    const st = this.studySlot(station);
    if (!st) return null;
    const done = Math.max(0, Math.min(st.days, this.days - st.started));
    return { ...st, done, ratio: done / st.days };
  }

  researchLeftText(station = 'university') {
    const p = this.researchProgress(station);
    if (!p) return '';
    const left = p.days - p.done;
    return gameDaysText(left);
  }

  /** Finishes the research once its days are up. Returns what was learnt, or null. */
  finishResearch() {
    // PLAY-12: the Armoury's slot finishes the same way.
    let learnt = null;
    for (const station of ['university', 'armoury']) {
      const p = this.researchProgress(station);
      if (!p || p.done < p.days) continue;
      const r = RECIPES_BY_ID.get(p.id);
      if (station === 'armoury') this.armouryStudy = null; else this.studying = null;
      if (r) this.study(r);
      this.bus?.emit('research:finished', { id: p.id, name: p.name, station });
      learnt ??= p;
    }
    return learnt;
  }

  /** What studying does: a skill up a level, or a piece of research learnt. */
  study(r) {
    if (r.study === 'engineering') {
      this.research.engineering = true;
      this.bus?.emit('research:done', { id: 'engineering', name: 'Engineering' });
      return;
    }
    if (RESEARCH_BY_ID.has(r.study)) {
      this.research[r.study] = true;
      this.bus?.emit('research:done', { id: r.study, name: RESEARCH_BY_ID.get(r.study).name });
      return;
    }
    const need = MILESTONES[r.level - 1];
    this.skills.record(r.study, Math.max(0, need - this.skills.countOf(r.study)));
  }

  /** Why a building needs research first — the Engineering Centre — or null. */
  researchRefuses(spec) {
    if (!spec?.research || this.sandbox || this.research[spec.research]) return null;
    return 'Study engineering at a university first';
  }

  /** A first axe, a bucket, enough fruit to not starve while you learn. */
  grantStartingKit() {
    for (const [id, n] of Object.entries(STARTING_KIT)) this.inventory.add(id, n);
  }

  /**
   * One of everything — every block and every tool the game has, so there is
   * nothing left to craft or unlock. Placing never spends it (see
   * payForPlacement) and breaking never adds more (see onBlocksBroken), so a
   * single copy is genuinely all a slot ever needs to hold.
   */
  grantCreativeKit() {
    const inv = this.inventory;
    inv.grow(ITEMS.length);
    // A creative bag saved before it was endless may have lost things (eaten,
    // thrown away, worn out) or doubled some up: back to exactly one of each.
    const seen = new Set();
    inv.slots = inv.slots.map((s) => {
      if (!s || seen.has(s.id)) return null;
      seen.add(s.id);
      return { id: s.id, count: 1, wear: 0 };
    });
    // Not the pry bar and the chalk line (asked for directly: "Clear and
    // mirror can be used by you to build stuff but users don't need it,
    // let's remove them from the menu"). Owning one is what shows its
    // button, and nothing else hands them out.
    for (const item of ITEMS) if (!item.grants) inv.add(item.id, 1);
    inv.changed();
  }

  get age() {
    return this.territory.age;
  }

  // ---- the border ----

  /** Whether an edit is allowed here, with something to say when it isn't. */
  canEditAt(x, z) {
    if (this.territory.contains(x, z)) return { ok: true };
    return {
      ok: false,
      reason: `That's outside your land — claim the next ring first`,
    };
  }

  // ---- mining and placing ----

  /**
   * What breaking a block gives you: exactly one, always.
   *
   * Deliberately not multiplied by Foraging. A bonus here would mean placing a
   * block for one dirt and breaking it for two — an infinite item press. The
   * skill pays out through claimed buildings instead, which is the behaviour
   * the game actually wants to encourage: claim a forest rather than strip the
   * trees by hand.
   */
  yieldFor(blockId, at = null) {
    // PAST-1: a lump of amber is 1 or 2, by where it grew. It goes back into no trunk, so nothing repeats.
    if (blockId === AMBER_LOG) return { itemId: 'amber', amount: at && (at.x * 7 + at.z * 13) % 2 ? 2 : 1 };
    // An ore that gives what's in it, not itself back: coal ore, coal.
    const itemId = BLOCKS_BY_ID.get(blockId)?.drops ?? ITEM_FOR_BLOCK.get(blockId);
    if (!itemId) return null;
    return { itemId, amount: 1 };
  }

  /** What leaves and grass let fall now and then, on top of themselves: a list of item ids, mostly empty. */
  luckFrom(blockId) {
    const extras = LEAF_BLOCKS.has(blockId) ? (blockId === OAK_LEAF_BLOCK ? [...LEAF_DROPS, ...OAK_DROPS] : LEAF_DROPS) : blockId === GRASS ? GRASS_DROPS : null;
    const out = [];
    for (const [drop, chance] of extras ?? []) {
      if (this.rand() >= chance) continue;
      out.push(Array.isArray(drop) ? drop[Math.floor(this.rand() * drop.length)] : drop);
    }
    return out;
  }

  /**
   * What a machine that digs gets for these blocks (UNDER-7): a pickaxe's
   * goods, as { itemId: amount }, and nothing else happens: no foraging, no
   * bag. Nothing in a sandbox, the same as breaking them by hand there.
   */
  goodsFrom(changes) {
    const goods = {};
    if (this.sandbox) return goods;
    const put = (id, n) => { goods[id] = (goods[id] ?? 0) + n; };
    for (const c of changes) {
      if (c.prev === AIR || c.next !== AIR) continue;
      const harvest = harvestOf(c.prev);
      if (harvest) { for (const [id, n] of Object.entries(harvest)) put(id, n); continue; }
      for (const id of this.luckFrom(c.prev)) put(id, 1);
      const drop = this.yieldFor(c.prev, c);
      if (drop) put(drop.itemId, drop.amount);
    }
    return goods;
  }

  /**
   * Called after blocks are broken. Fills the bag and records foraging.
   * Returns { itemId: amount } actually collected.
   */
  onBlocksBroken(changes) {
    // A sandbox bag already holds one of everything and never runs out —
    // see grantCreativeKit — so there is nothing to collect and no Foraging
    // to record either.
    // FOOD-5: a broken jar's record goes in every world; in play it gives back the jar with its food.
    const jarsBroken = changes.filter((c) => c.prev === JAR_BLOCK && c.next !== JAR_BLOCK).map((c) => ({ c, rec: this.jars.take(`${c.x},${c.y},${c.z}`) }));
    // FOOD-6: a broken shelf (either half) gives its jars back: the bag first, then a storehouse.
    const shelvesBroken = changes.filter((c) => c.prev >= SHELF && c.prev < SHELF + 4 && !(c.next >= SHELF && c.next < SHELF + 4)).map((c) => this.shelves.take(chestKey(c.x, c.y, c.z)));
    if (this.sandbox) return {};
    const gained = {};
    for (const shelf of shelvesBroken) for (const j of shelf?.items() ?? []) {
      const left = this.giveBack(j.id, j.count, j.used);
      if (j.count - left > 0) gained[j.id] = (gained[j.id] ?? 0) + j.count - left;
      if (left > 0) this.bus?.emit('duilt:bagfull', { itemId: j.id, lost: left });
    }
    for (const { rec } of jarsBroken) for (const j of Jars.itemsFor(rec)) {
      const left = this.inventory.add(j.id, j.count, { used: j.used });
      if (j.count - left > 0) gained[j.id] = (gained[j.id] ?? 0) + j.count - left;
      if (left > 0) this.bus?.emit('duilt:bagfull', { itemId: j.id, lost: left });
    }
    for (const c of changes) {
      if (c.prev === AIR || c.prev === JAR_BLOCK) continue;
      // FRUIT-4: a plant taken away (its pot or base broken) gives its seed
      // back, once, from the record it was sown with; a broken pot is
      // given back by its own item. Nothing else of a plant is carried.
      if (plantOf(c.prev)) {
        const rec = this.fruitPlants.take(c.x, c.y, c.z);
        const seed = rec ? FRUIT_PLANTS_BY_KIND.get(rec.kind)?.seed : null;
        if (seed && this.inventory.add(seed, 1) === 0) gained[seed] = (gained[seed] ?? 0) + 1;
        continue;
      }
      // PLAY-15: a ready Mushy Log gives its mushrooms and is spent; an
      // unready one falls through and gives the log back.
      const mushy = mushyOf(c.prev);
      if (mushy) {
        const rec = this.mushyLogs.take(c.x, c.y, c.z);
        if (mushy.stage === 2) {
          const id = MUSHY_KINDS[mushy.kind].item;
          const n = mushyYield(c.x, c.y, c.z, rec?.at ?? 0, this.world?.gen?.seed ?? 0);
          const left = this.inventory.add(id, n);
          if (n - left > 0) gained[id] = (gained[id] ?? 0) + n - left;
          if (left > 0) this.bus?.emit('duilt:bagfull', { itemId: id, lost: left });
          continue;
        }
      }
      // A crop gives its harvest, not just itself back.
      const harvest = harvestOf(c.prev);
      if (harvest) {
        for (const [id, n] of Object.entries(harvest)) {
          const left = this.inventory.add(id, n);
          if (n - left > 0) gained[id] = (gained[id] ?? 0) + n - left;
          if (left > 0) this.bus?.emit('duilt:bagfull', { itemId: id, lost: left });
        }
        continue;
      }
      // Leaves, now and then, drop a sapling or a fruit as well as
      // themselves — the only way to new saplings out in the wild, now none
      // grow there by themselves (playtest, P8).
      for (const id of this.luckFrom(c.prev)) if (this.inventory.add(id, 1) === 0) gained[id] = (gained[id] ?? 0) + 1;
      const drop = this.yieldFor(c.prev, c);
      if (!drop) continue;
      const leftover = this.inventory.add(drop.itemId, drop.amount);
      const stored = drop.amount - leftover;
      if (stored > 0) gained[drop.itemId] = (gained[drop.itemId] ?? 0) + stored;
      if (leftover > 0) this.bus?.emit('duilt:bagfull', { itemId: drop.itemId, lost: leftover });
    }
    const picked = Object.values(gained).reduce((a, b) => a + b, 0);
    if (picked > 0) this.skills.record('foraging', picked);
    this.hunger.exertion = 1;
    return gained;
  }

  /** FOOD-6: puts items in the bag, and what does not fit into a storehouse. Returns how many found no room. */
  giveBack(id, count, used = 0) {
    let left = this.inventory.add(id, count, { used });
    for (const { store } of left > 0 ? this.structures.stores() : []) {
      if (left <= 0) break;
      left = store.add(id, left, { used });
    }
    return left;
  }

  /** An animal of yours that's gone — hunted, most likely. */
  forgetAnimal(m) {
    this.herd = this.herd.filter((a) => a !== m);
  }

  /**
   * What a hunted animal left, into the bag. Same rules as a broken block:
   * nothing in a sandbox, and anything the bag can't hold is said, not
   * silently dropped. Returns { itemId: amount } actually collected.
   */
  collect(drops) {
    if (this.sandbox) return {};
    const gained = {};
    for (const [id, n] of Object.entries(drops)) {
      // Into the equipped row if there's room there — see Inventory.bringUp.
      this.inventory.bringUp(id);
      const leftover = this.inventory.add(id, n);
      if (n - leftover > 0) gained[id] = n - leftover;
      if (leftover > 0) this.bus?.emit('duilt:bagfull', { itemId: id, lost: leftover });
    }
    this.hunger.exertion = 1;
    return gained;
  }

  /**
   * CRAFT-9 part 4: walls, pillars, chimneys and shaped roofs are made only
   * at a Mason's Bench now. A save from before it (`given` false) at Age 3
   * or later gets one in the bag, once, so none of them is out of reach. A
   * full bag puts it off to the next load: the save is marked only when it
   * goes in. Sets `gifted` for Game to say so.
   */
  masonsBenchGift(given) {
    this.gifted = null;
    this.masonsBenchOwed = !given && !this.sandbox && this.age >= 3;
    if (!this.masonsBenchOwed || this.inventory.roomFor('masons_bench', 1) < 1) return;
    this.inventory.add('masons_bench', 1);
    this.masonsBenchOwed = false;
    this.gifted = 'masons_bench';
  }

  /**
   * IMP-31 (owner, 8 November): "If I come in good terms to the sky kingdom
   * after beating the stone raid, sky king should give me some loot. Sword,
   * armour, and gold." Good terms: the Stone Kingdom's war won, the Black
   * Ring not borne, the Sky Kingdom not fallen. Given once. The gifts it
   * gave, or null when not due.
   */
  skyGiftDue() {
    return !this.sandbox && !this.skyGift && this.war.stage === 'won' && this.ring !== 'black' && !this.skyFallen;
  }

  giveSkyGift() {
    if (!this.skyGiftDue()) return null;
    // Kept for you until the bag has room for all of it.
    if (Object.entries(SKY_GIFT).some(([id, n]) => this.inventory.roomFor(id, n) < n)) return { full: true };
    this.skyGift = true;
    return { gave: this.collect({ ...SKY_GIFT }) };
  }

  /**
   * What placing this batch would cost: one item per block, flat.
   *
   * No skill discount here either. Placing and breaking are exact inverses, so
   * any discount on one side is free items on the other. Building pays out on
   * claiming instead, which cannot be undone for a refund.
   */
  costOf(changes) {
    const bill = {};
    for (const c of changes) {
      if (c.next === AIR) continue;
      // A change can say what it costs: a slab put on a slab makes a whole
      // block, and costs the one slab (Game.placeBlock).
      const itemId = c.item ?? ITEM_FOR_BLOCK.get(c.next);
      if (!itemId) continue;
      bill[itemId] = (bill[itemId] ?? 0) + 1;
    }
    return bill;
  }

  /** Charges for a placement, all or nothing — free, and always all, in a sandbox. */
  payForPlacement(changes) {
    if (this.sandbox) return { ok: true, bill: {} };
    const bill = this.costOf(changes);
    if (!Object.keys(bill).length) return { ok: true, bill };
    if (!this.inventory.hasAll(bill)) {
      const missing = this.inventory.missing(bill);
      const parts = Object.entries(missing).map(([id, n]) => `${n} ${itemName(id).toLowerCase()}`);
      return { ok: false, reason: `You need ${parts.join(' and ')}` };
    }
    this.inventory.spend(bill);
    const placed = Object.values(bill).reduce((a, b) => a + b, 0);
    if (placed > 0) this.skills.record('building', placed);
    this.hunger.exertion = 1;
    return { ok: true, bill };
  }

  /** Gives a placement's cost back — the undo half. */
  refundPlacement(bill) {
    this.inventory.refund(bill ?? {});
  }

  // ---- claiming ----

  /** Every structure the current age offers, each with whether this region qualifies — every structure there is, in a sandbox, which has no ages to gate them behind. */
  /** PAST-1: whether a region covers the spot you arrive on in the Past, which every arrival clears. */
  onMachine(region) {
    const gen = this.world?.gen;
    if (!gen?.biomes || !inPast(region.minX, gen.biomes.centreX)) return false;
    const at = this.campSpot();
    return region.minX <= at.x + 2 && region.maxX >= at.x - 1 && region.minZ <= at.z + 1 && region.maxZ >= at.z - 1;
  }

  /** The buildings on offer at `x`: the camp's in the Past, your age's at home, all of them in Creative. */
  buildingsAt(x) {
    if (this.sandbox) return STRUCTURES;
    return x != null && inPast(x, this.world?.gen?.biomes?.centreX ?? 0) ? CAMP_STRUCTURES : structuresForAge(this.age);
  }

  claimOptionsFor(region) {
    const offered = this.buildingsAt(region.minX);
    return offered.map((spec) => {
      const check = validateStructure(this.world, region, spec.id);
      const overlapping = this.structures.overlaps(region);
      const inside = this.territory.containsRegion(region);
      const wrongGod = this.buildingRefuses(spec, region.minX);
      let ok = check.ok && !overlapping && inside && !wrongGod;
      let reason = check.reason;
      if (wrongGod) reason = wrongGod;
      else if (!inside) reason = 'That reaches outside your land';
      else if (overlapping) reason = 'That overlaps a building you already have';
      return { id: spec.id, name: spec.name, icon: spec.icon, blurb: spec.blurb, ok, reason };
    });
  }

  /** The guardian of `ring`, standing in the middle of its Sanctuary. */
  summonGuardian(ring, region) {
    const home = {
      x: (region.minX + region.maxX + 1) / 2, y: region.minY + 1, z: (region.minZ + region.maxZ + 1) / 2,
    };
    this.guardian = new Guardian({ world: this.world, ring, home });
    this.bus?.emit('guardian:summoned', { guardian: this.guardian });
    return this.guardian;
  }

  /**
   * Why a building can't be yours because of the ring you forged — a
   * Sanctuary only rises for its own god's bearer (Phase 7d) — or null.
   */
  ringRefuses(spec) {
    if (!spec?.ring || this.sandbox) return null;
    const god = spec.ring === 'white' ? 'Sky' : 'Stone';
    if (!this.ring) return `Only the bearer of the ${god} Ring can raise this — forge one at a forge, once a temple is a High Temple`;
    if (this.ring !== spec.ring) return `You bear the ${this.ring === 'white' ? 'Sky' : 'Stone'} Ring — the ${god} Sanctuary is not for you`;
    return null;
  }

  claim(region, typeId, { planned = false } = {}) {
    const wrongGod = this.buildingRefuses(STRUCTURES_BY_ID.get(typeId), region.minX);
    if (wrongGod) return { ok: false, reason: wrongGod };
    if (!this.territory.containsRegion(region)) {
      return { ok: false, reason: 'That reaches outside your land' };
    }
    if (this.onMachine(region)) return { ok: false, reason: CLEAR_MACHINE };
    const result = this.structures.claim(region, typeId, {
      // A plan's blocks are its whole price: it is not charged again when it stands.
      discount: this.skills.claimDiscount(), free: this.sandbox || planned,
    });
    // Raising your god's Sanctuary calls its guardian to you (Phase 7d).
    const raised = STRUCTURES_BY_ID.get(typeId);
    if (result.ok && raised?.ring && !this.guardian) this.summonGuardian(raised.ring, region);
    // A town hall comes with its storage controller (and a village with
    // one too) — owed until there's room for it; see payGifts.
    if (result.ok && raised?.gives) {
      result.structure.owed = { ...raised.gives };
      this.payGifts();
    }
    if (result.ok && !this.sandbox) {
      const spec = STRUCTURES_BY_ID.get(typeId);
      if (spec?.skill) this.skills.record(spec.skill, 5);
      this.checkAgeAdvance();
    }
    return result;
  }

  // ---- designs waiting to count ----

  /**
   * Whether (x, z) is within HERD_GAP blocks of a building, one going up or
   * one waiting to be claimed. Wild animals come no nearer than that. It was
   * the whole of your land once: by Age 6 the border is 95 blocks out and
   * animals come at most 60 from you, so none ever came to anybody at home,
   * and until Age 10 there is no leaving.
   */
  nearBuildings(x, z, gap = HERD_GAP) {
    const near = (r) => !!r && x >= r.minX - gap && x <= r.maxX + gap && z >= r.minZ - gap && z <= r.maxZ + gap;
    return this.structures.list().some((s) => near(s.region)) || this.jobs.builds.some((b) => near(b.region)) || this.waiting.some((w) => near(w.region));
  }

  /**
   * A design you put down that wasn't a building yet — a granary with no
   * fields near it, a market out on its own. Reported directly: some
   * buildings "do not have a tap to see the pop up". They'd been refused
   * with one toast, lost among the achievements, and were loose blocks from
   * then on with nothing to say why. Now the game remembers what each one is
   * meant to be, says what it's waiting for when you look at it, and claims
   * it by itself the moment it qualifies (see retryWaiting).
   */
  waitFor(region, type, reason) {
    this.waiting = this.waiting.filter((w) => !overlaps(w.region, region));
    this.waiting.push({ region: { ...region }, type, reason });
  }

  /** The waiting design at a block, or null. */
  waitingAt(x, y, z) {
    return this.waiting.find((w) => inRegion(w.region, x, y, z)) ?? null;
  }

  /**
   * Tries again every waiting design an edit came near — the fields dug next
   * to a granary, the house put up beside a market. Returns the ones that
   * count now.
   */
  retryWaiting(changes = null) {
    const claimed = [];
    for (const w of [...this.waiting]) {
      const near = !changes || changes.some((c) => inRegion(grow(w.region, 18), c.x, c.y, c.z));
      if (!near) continue;
      // Claimed some other way in the meantime — by hand, say.
      if (this.structures.list().some((s) => overlaps(s.region, w.region))) {
        this.waiting = this.waiting.filter((x) => x !== w);
        continue;
      }
      const r = this.claim(w.region, w.type, { planned: true });
      if (r.ok) {
        this.waiting = this.waiting.filter((x) => x !== w);
        claimed.push({ ...w, reason: r.reason });
      } else {
        w.reason = r.reason;
      }
    }
    return claimed;
  }

  /**
   * The blocks a starter design would place at an anchor, plus its bill.
   * Returned rather than applied so the caller can run it through the same
   * charged, undoable path as any other placement.
   */
  starterPlacement(structureId, anchor, designId = null) {
    const design = starterDesign(structureId, designId);
    if (!design) return { ok: false, reason: 'No starter design for that.' };
    if (!this.sandbox && !this.inventory.hasAll(design.cost)) {
      const parts = Object.entries(this.inventory.missing(design.cost))
        .map(([id, n]) => `${n} more ${itemName(id).toLowerCase()}`);
      return { ok: false, reason: `Needs ${parts.join(' and ')}` };
    }
    // Resolve the design to one block per cell before charging for it. A design
    // can write the same cell twice — a leaf covering the top of a trunk, a
    // trunk standing on the soil bed under it — and billing each entry charged
    // twice for a cell the world only keeps one block in. That made the grove
    // cost four dirt and four wood more than the panel said, so collecting
    // exactly what was asked for still got you refused at the last step.
    const byCell = new Map();
    for (const b of design.blocks) byCell.set(`${b.dx},${b.dy},${b.dz}`, b);

    const changes = [];
    for (const b of byCell.values()) {
      const x = anchor.x + b.dx, y = anchor.y + b.dy, z = anchor.z + b.dz;
      if (!this.world.inBounds(x, y, z)) continue;
      if (!this.territory.contains(x, z)) return { ok: false, reason: 'It would cross your border — aim further in' };
      const prev = this.world.getBlock(x, y, z);
      if (prev === b.type) continue;
      changes.push({ x, y, z, prev, next: b.type });
    }
    if (!changes.length) return { ok: false, reason: "It's already there." };
    return { ok: true, changes, design };
  }

  /** PAST-1: why this building does not belong at `x`: the camp's in the Past, the rest at home. Or null. */
  eraRefuses(spec, x) {
    return this.sandbox ? null : eraRefuses(spec, x, this.world?.gen?.biomes?.centreX ?? 0);
  }

  /** Why a building can't be yours yet, wherever you put it: its ring, its study, the story (PLAY-11). Or null. */
  buildingRefuses(spec, x = null) {
    return this.eraRefuses(spec, x) ?? this.ringRefuses(spec) ?? this.researchRefuses(spec) ?? this.storyRefuses(spec);
  }

  /**
   * Why a plan put down here would not count once it stood, or null. Asked
   * before a block is paid for: found in the playthrough of 27 December, an
   * engineering centre and a granary went up for 19 minutes and were then
   * refused, for want of a study and of a field near by.
   */
  planRefuses(typeId, plan, region) {
    if (this.sandbox) return null;
    const why = this.buildingRefuses(STRUCTURES_BY_ID.get(typeId), region.minX) ?? (this.onMachine(region) ? CLEAR_MACHINE : null);
    if (overLibrary(this.world?.gen, region, typeId === 'mine' ? 6 : 0)) return 'An old hall stands deep under this spot. Put it about 40 blocks from the middle of your land.';
    if (typeId === 'mine' && overTown(townNear(this.world?.gen, region.minX, region.minZ, { more: 20 }), region.minX - 6, region.minZ - 6, region.maxX + 6, region.maxZ + 6)) return 'Somebody lives in the rock deep under this spot. Dig your mine a little way off.';
    // A mine's workings are dug as it goes down (Game.digMineStairs), so its plan alone never passes.
    if (why || typeId === 'mine') return why;
    const laid = new Map(plan.changes.map((c) => [`${c.x},${c.y},${c.z}`, c.next]));
    const world = this.world;
    const finished = { height: world.height, getBlock: (x, y, z) => laid.get(`${x},${y},${z}`) ?? world.getBlock(x, y, z) };
    const check = validateStructure(finished, region, typeId);
    return check.ok ? null : check.reason;
  }

  // ---- the age gate ----

  /** What Age 1 asks for before the border moves. */
  /**
   * What has to be true before the border moves out.
   *
   * Read off the age list rather than written here. This used to return an
   * empty array for every age but the first, and `ageComplete` required a
   * non-empty list — so finishing Age 1 advanced you to an age that could
   * never be finished, and five of the six rings were unreachable.
   */
  ageGoals() {
    const spec = ageOf(this.age);
    return (spec.goals ?? []).map((g) => {
      const have = g.structure ? this.structures.countOf(g.structure) : 0;
      const done = g.test ? g.test(this) : have >= (g.count ?? 1);
      return {
        id: g.structure ?? g.id,
        label: goalLabel(g, this.ring),
        done,
        // "Have four houses standing" is only useful alongside how many you
        // have. A single-count goal says it in the label already.
        progress: done ? null : g.progress ? g.progress(this) : g.structure && (g.count ?? 1) > 1 ? `${Math.min(have, g.count)}/${g.count}` : null,
      };
    });
  }

  /**
   * The stations you are close enough to use.
   *
   * A workshop is a place, not a permission: the recipes it unlocks are made
   * there, which is what makes where you put it a decision.
   */
  stationsNear(position, range = 7) {
    if (!position) return [];
    const found = new Set();
    for (const s of this.structures.list()) {
      const spec = STRUCTURES_BY_ID.get(s.type);
      if (!spec?.station || !s.valid) continue;
      const r = s.region;
      const dx = Math.max(r.minX - position.x, 0, position.x - (r.maxX + 1));
      const dy = Math.max(r.minY - position.y, 0, position.y - (r.maxY + 1));
      const dz = Math.max(r.minZ - position.z, 0, position.z - (r.maxZ + 1));
      if (Math.max(dx, dy, dz) <= range) {
        found.add(spec.station);
        // And how far it's built up, for recipes that ask a level of it.
        for (let t = 0; t <= (s.tier ?? 0); t++) found.add(`${spec.station}@${t}`);
      }
    }
    // And the stations that are a block, not a building — the wood mill
    // (#32): within a few blocks of one, you're at it.
    const bx = Math.floor(position.x), by = Math.floor(position.y), bz = Math.floor(position.z);
    for (let x = bx - BLOCK_STATION_REACH; x <= bx + BLOCK_STATION_REACH; x++) {
      for (let y = by - 2; y <= by + 3; y++) {
        for (let z = bz - BLOCK_STATION_REACH; z <= bz + BLOCK_STATION_REACH; z++) {
          if (this.world.hasChunk?.(x >> 4, z >> 4) === false) continue;
          const station = stationOf(this.world.getBlock(x, y, z));
          if (station) found.add(station);
        }
      }
    }
    return [...found];
  }

  /**
   * Sets a Helix from your bag down at x, y, z — its cabin floor there.
   * Returns { ok, reason, machine }. (The Plainer is worn now, not set
   * down: see items.js.)
   */
  placeMachine(x, y, z, yaw = 0) {
    if (!this.inventory.endless && !this.inventory.remove('helix', 1)) return { ok: false, reason: 'You have no Helix.' };
    const machine = { kind: 'helix', x, y, z, yaw };
    this.machines.push(machine);
    return { ok: true, machine };
  }

  /** Back into your bag: a Helix as a Helix, a Plainer parked by an older save as a Plainer. Returns { ok, reason, id }. */
  pickUpMachine(machine) {
    const i = this.machines.indexOf(machine);
    if (i === -1) return { ok: false, reason: 'It is not here.' };
    const id = machine.kind === 'helix' ? 'helix' : 'flying_machine';
    if (!this.inventory.endless && this.inventory.add(id, 1) > 0) return { ok: false, reason: 'Your bag is full.' };
    this.machines.splice(i, 1);
    return { ok: true, id };
  }

  /**
   * A steam engine from your bag set down on the rail at `at`, facing the way
   * you look (`look`, {x, z}). Returns { ok, reason, train }.
   */
  placeTrain(at, look) {
    const endless = this.inventory.endless;
    if (!endless && !this.inventory.has('locomotive', 1)) return { ok: false, reason: 'You have no steam engine.' };
    const r = this.trains.place(at, look);
    if (r.ok && !endless) this.inventory.remove('locomotive', 1);
    return r;
  }

  /** A rail car from your bag coupled on the back of `train`. Returns { ok, reason }. */
  coupleCar(train) {
    const endless = this.inventory.endless;
    if (!endless && !this.inventory.has('rail_car', 1)) return { ok: false, reason: 'You have no rail car.' };
    const r = this.trains.couple(train);
    if (r.ok && !endless) this.inventory.remove('rail_car', 1);
    return r;
  }

  /** Coal from your bag into the engine's bunker. Returns how much went in. */
  fuelTrain(train) {
    const have = this.inventory.endless ? 64 : this.inventory.countOf('coal');
    const n = this.trains.loadCoal(train, have);
    if (n && !this.inventory.endless) this.inventory.remove('coal', n);
    return n;
  }

  /**
   * The last car back into your bag, or with none left the engine — and the
   * coal still in its bunker with it. Returns { ok, reason, piece }.
   */
  pickUpTrain(train) {
    const piece = train.cars > 0 ? 'rail_car' : 'locomotive';
    // A car with goods in it stays on — empty it first, the same as a chest.
    const load = train.loads[train.cars - 1];
    if (piece === 'rail_car' && load?.slots.some(Boolean)) return { ok: false, reason: 'Empty the last car first.' };
    const back = { [piece]: 1, ...(piece === 'locomotive' && train.coal ? { coal: train.coal } : {}) };
    if (!this.inventory.endless) {
      for (const [id, n] of Object.entries(back)) {
        if (this.inventory.roomFor(id, n) < n) return { ok: false, reason: 'Your bag is full.' };
      }
      for (const [id, n] of Object.entries(back)) this.inventory.add(id, n);
    }
    this.trains.uncouple(train);
    return { ok: true, piece };
  }

  /** A Mining Drill from your bag, its middle on (x, y, z). Returns { ok, reason, drill }. */
  placeDrill(x, y, z, facing) {
    if (this.drills.list.length >= DRILLS_MAX) return { ok: false, reason: `${DRILLS_MAX} drills is the most one world holds.` };
    if (!this.inventory.endless && !this.inventory.remove('mining_drill', 1)) return { ok: false, reason: 'You have no Mining Drill.' };
    return { ok: true, drill: this.drills.place(x, y, z, facing) };
  }

  /** Back into your bag with its store and its coal, all of it or none. Returns { ok, reason }. */
  pickUpDrill(drill) {
    if (!this.drills.list.includes(drill)) return { ok: false, reason: 'It is not here.' };
    if (!this.inventory.endless) {
      const copy = new Inventory({ slots: this.inventory.size });
      copy.loadJSON(this.inventory.toJSON());
      const all = [...drill.store.slots.filter(Boolean), ...(drill.coal ? [{ id: 'coal', count: drill.coal }] : []), { id: 'mining_drill', count: 1 }];
      if (all.some((s) => copy.add(s.id, s.count, { wear: s.wear ?? 0, used: s.used ?? 0 }) > 0)) return { ok: false, reason: 'Your bag has no room for it and what is in its store.' };
      for (const s of all) this.inventory.add(s.id, s.count, { wear: s.wear ?? 0, used: s.used ?? 0 });
    }
    this.drills.remove(drill);
    return { ok: true };
  }

  /** AGE-6: a Winch from your bag. Returns { ok, reason, winch }. */
  placeWinch(x, y, z, facing) {
    if (this.winches.list.length >= WINCHES_MAX) return { ok: false, reason: `${WINCHES_MAX} winches is the most one world holds.` };
    if (!this.inventory.endless && !this.inventory.remove('winch', 1)) return { ok: false, reason: 'You have no Winch.' };
    return { ok: true, winch: this.winches.place(x, y, z, facing) };
  }
  /** Back into your bag with the rails and planks still in it, all of it or none. */
  pickUpWinch(w) {
    if (!this.winches.list.includes(w)) return { ok: false, reason: 'It is not here.' };
    const back = [['winch', 1], ['rail', w.rails], ['planks', w.planks]].filter(([, n]) => n > 0);
    if (!this.takeBack(back)) return { ok: false, reason: 'Your bag has no room for it and what is in it.' };
    this.winches.remove(w);
    return { ok: true };
  }
  /** Rails or planks from your bag into a winch, as many as fit. Returns how many. */
  fillWinch(w, id) {
    const key = id === 'rail' ? 'rails' : 'planks', max = id === 'rail' ? WINCH_RAILS : WINCH_PLANKS;
    const n = Math.min(max - w[key], this.inventory.endless ? Infinity : this.inventory.countOf(id));
    if (!(n > 0)) return 0;
    if (!this.inventory.endless) this.inventory.remove(id, n);
    w[key] += n;
    return n;
  }
  /** A Mine Cart from your bag onto a rail. Returns { ok, reason, cart }. */
  placeCart(at) {
    if (this.carts.list.length >= CARTS_MAX) return { ok: false, reason: `${CARTS_MAX} carts is the most one world holds.` };
    if (!this.inventory.endless && !this.inventory.has('mine_cart', 1)) return { ok: false, reason: 'You have no Mine Cart.' };
    const r = this.carts.place(at);
    if (r.ok && !this.inventory.endless) this.inventory.remove('mine_cart', 1);
    return r;
  }
  /** An empty cart back into your bag. */
  pickUpCart(cart) {
    if (cart.load?.slots.some(Boolean)) return { ok: false, reason: 'Empty the cart first.' };
    if (!this.takeBack([['mine_cart', 1]])) return { ok: false, reason: 'Your bag is full.' };
    this.carts.remove(cart);
    return { ok: true };
  }
  /** [[id, n]] into your bag, all of it or none. */
  takeBack(list) {
    if (this.inventory.endless) return true;
    const copy = new Inventory({ slots: this.inventory.size });
    copy.loadJSON(this.inventory.toJSON());
    if (list.some(([id, n]) => copy.add(id, n) > 0)) return false;
    for (const [id, n] of list) this.inventory.add(id, n);
    return true;
  }

  /** Coal from your bag into a drill, up to `max`. Returns how much went in. */
  coalDrill(drill, max = Infinity) {
    const n = Math.min(max, COAL_MAX - drill.coal, this.inventory.endless ? Infinity : this.inventory.countOf('coal'));
    if (!(n > 0)) return 0;
    if (!this.inventory.endless) this.inventory.remove('coal', n);
    drill.coal += n;
    return n;
  }

  /** The coal in its slot back into your bag, as much as fits. Returns how much. */
  uncoalDrill(drill) {
    const n = this.inventory.endless ? drill.coal : drill.coal - this.inventory.add('coal', drill.coal);
    drill.coal -= n;
    return n;
  }

  /** One slot of a drill's store into your bag, or all of them. Returns how many things. */
  emptyDrill(drill, slot = null) {
    let n = 0;
    drill.store.slots.forEach((s, i) => { if (s && (slot === null || slot === i)) n += drill.store.moveTo(this.inventory, i); });
    return n;
  }

  /** A tamed horse takes a cart: forty slots on wheels. Returns { ok, reason }. */
  hitchCart(m) {
    if (!m?.owned) return { ok: false, reason: 'Tame the horse first — fruit or carrots in your hand, then Place on it.' };
    if (m.cart) return { ok: false, reason: 'It already has a cart.' };
    if (!this.inventory.endless && !this.inventory.remove('cart', 1)) return { ok: false, reason: 'You have no cart.' };
    m.cart = true;
    m.inventory = new Inventory({ slots: CART_SLOTS, bus: this.bus });
    return { ok: true };
  }

  /** A wild horse, tamed with the fruit or carrots in your hand (`held`). Returns { ok, reason, item }. */
  tameHorse(m, held) {
    const spec = MOBS_BY_ID.get(m?.type);
    if (!spec?.tameWith || m.owned) return { ok: false, reason: 'That one is already yours.' };
    const item = spec.tameWith.includes(held) && (this.inventory.endless || this.inventory.countOf(held) > 0) ? held : null;
    if (!item) return { ok: false, reason: spec.tameWith.includes('raw_meat') ? 'Hold raw meat, then Place on it to tame it.' : 'Hold fruit or carrots, then Place on it to tame it.' };
    if (!this.inventory.endless) this.inventory.remove(item, 1);
    m.owned = true;
    m.fleeFor = 0;
    this.mounts.push(m);
    return { ok: true, item };
  }

  /**
   * What a storehouse is holding, as a line you can read.
   *
   * Used by the panel and by anything that wants to say how full one is
   * without walking its slots itself.
   */
  storeSummary(structure) {
    if (structure?.mineCart) {
      const store = structure.mineCart.load, used = store.slots.filter(Boolean).length;
      return { structure: null, mineCart: structure.mineCart, store, used, free: store.size - used, size: store.size, items: store.slots.reduce((n, s) => n + (s?.count ?? 0), 0), tier: { name: 'In the cart' } };
    }
    if (structure?.car) {
      const store = structure.car;
      const used = store.slots.filter(Boolean).length;
      const items = store.slots.reduce((n, s) => n + (s?.count ?? 0), 0);
      return { structure: null, car: true, store, used, free: store.size - used, size: store.size, items, tier: { name: 'In the car' } };
    }
    if (structure?.mount) {
      const store = structure.mount.inventory;
      if (!store) return null;
      const used = store.slots.filter(Boolean).length;
      const items = store.slots.reduce((n, s) => n + (s?.count ?? 0), 0);
      return { structure: null, mount: structure.mount, store, used, free: store.size - used, size: store.size, items, tier: { name: 'In the cart' } };
    }
    if (structure?.chest) {
      const { x, y, z } = structure.chest;
      const chest = this.chestAt(x, y, z);
      const store = chest.inventory;
      const used = store.slots.filter(Boolean).length;
      const items = store.slots.reduce((n, s) => n + (s?.count ?? 0), 0);
      const box = this.world.getBlock(x, y, z) >= STRONGBOX ? 'Strongbox' : 'Chest'; // UNDER-6
      return {
        structure: null, chest: true, grave: chest.grave, found: chest.found ? LOOT[chest.found]?.name : null, box, store, used, free: store.size - used, size: store.size, items,
        tier: { name: chest.grave ? 'In the chest' : box },
      };
    }
    if (structure?.shelf) {
      const { x, y, z } = structure.shelf;
      const store = this.shelves.get(chestKey(x, y, z));
      if (!store) return null;
      const used = store.slots.filter(Boolean).length;
      return { structure: null, shelf: true, store, used, free: store.size - used, size: store.size, items: store.slots.reduce((n, s) => n + (s?.count ?? 0), 0), tier: { name: 'Pantry Shelf' } };
    }
    const store = this.structures.storeFor(structure);
    if (!store) return null;
    const used = store.slots.filter(Boolean).length;
    const items = store.slots.reduce((n, s) => n + (s?.count ?? 0), 0);
    const tier = tierStatus(this.world, structure.region, structure.type, structure.tier ?? 0, { credit: structure.credit });
    // A granary has no shelves to run out of: one slot a kind, no limit (items/Granary.js).
    if (STRUCTURES_BY_ID.get(structure.type)?.granary) return { structure, store, used, free: Infinity, size: used, items, tier, granary: true };
    return { structure, store, used, free: store.size - used, size: store.size, items, tier };
  }

  // ---- evolving ----

  /**
   * What pressing Evolve would do, before it does it. Reported directly:
   * "can't seem to evolve any building even with the items in inventory."
   * A level's lights and chests had to be put inside the building, and a
   * claimed building is locked — so the lantern in your bag never counted,
   * and nothing said why. Now anything a level wants that Evolve can fit
   * (`fit`, see structures.js's want) is taken from your bag and put in:
   * lights hung from the ceiling, chests on the floor against a wall.
   * What's part of the walls — planks, windows, pillars — is still built
   * in by hand, with Change it, and the refusal says so.
   *
   * Returns { ok, reason } or { ok, changes } — the blocks to put in first
   * (empty if it already qualifies). Nothing is placed or spent here.
   */
  evolvePlan(structure, { dry = false, buyAll = false } = {}) {
    const spec = STRUCTURES_BY_ID.get(structure?.type);
    if (!hasLevels(spec)) return { ok: false, reason: 'Nothing here has a level to reach.' };
    const tier = structure.tier ?? 0;
    const credit = structure.credit ?? {};
    const status = tierStatus(this.world, structure.region, structure.type, tier, { credit });
    const next = spec.tiers[tier + 1];
    if (!next) return { ok: false, reason: 'It\'s at its top level.' };
    // A level paid for once (and lost to a broken wall) isn't paid for again.
    const cost = (structure.paidTo ?? 0) >= tier + 1 ? {} : (next.cost ?? {});
    if (status.canEvolve) {
      const short = this.sandbox ? {} : this.inventory.missing(cost);
      if (Object.keys(short).length) return { ok: false, reason: this.shortText(short), bill: cost, short };
      return { ok: true, changes: [], pay: {}, credit: {}, bill: cost };
    }

    const ctx = inspect(this.world, structure.region);
    ctx.credit = credit;
    const missing = (next.needs ?? []).filter((n) => !n.test(ctx));
    // Two ways to meet each need (asked for directly: "if I edit the
    // building and increase the blocks needed it should evolve, or else I
    // can just click evolve and it will use them from my inventory"). This
    // is the second: lights and chests are put in for real, from the bag,
    // where there's room; anything else — planks in the walls, room under
    // the roof, rock dug out — is taken from the bag instead of built, and
    // counted as built from then on (structure.credit).
    const changes = [];
    const pay = {};
    const owed = {};
    const taken = new Set();
    const spare = {};
    for (const need of missing) {
      let left = need.short(ctx);
      if (need.fit && !buyAll) {
        const kind = need.fit.includes('chest') || need.floor ? 'chest' : 'light';
        const spots = this.fitSpots(structure.region, kind, taken);
        for (const item of need.fit) {
          const have = this.sandbox ? left : this.inventory.countOf(item) - (spare[item] ?? 0);
          for (let i = 0; i < have && left > 0 && spots.length; i++) {
            const spot = spots.shift();
            taken.add(`${spot.x},${spot.y},${spot.z}`);
            changes.push({ ...spot, prev: AIR, next: ITEMS_BY_ID.get(item).block });
            spare[item] = (spare[item] ?? 0) + 1;
            left--;
          }
          if (left <= 0) break;
        }
        // No room for the rest (or none in the bag): those are bought too.
      }
      if (left > 0) {
        const item = need.fit ? need.fit[0] : need.item;
        pay[item] = (pay[item] ?? 0) + Math.ceil(left / (need.per ?? 1));
        owed[need.key ?? item] = (owed[need.key ?? item] ?? 0) + left;
      }
    }
    // Everything it takes at once — what goes in, what's bought, and the
    // level's own bill — so nothing is put in a building that can't then be
    // finished.
    const bill = { ...cost };
    for (const [id, n] of Object.entries(pay)) bill[id] = (bill[id] ?? 0) + n;
    for (const [id, n] of Object.entries(spare)) bill[id] = (bill[id] ?? 0) + n;
    const short = this.sandbox ? {} : this.inventory.missing(bill);
    if (Object.keys(short).length) return { ok: false, reason: this.shortText(short), bill, short };
    // Tried in place first: putting things in mustn't break the building (a
    // house's room is counted in empty cells) or still fall short. A panel
    // only asking whether the button should look ready (`dry`) skips it.
    if (dry || !changes.length) return { ok: true, changes, pay, credit: owed, bill };
    for (const c of changes) this.world.setBlock(c.x, c.y, c.z, c.next);
    const after = { ...credit };
    for (const [k, n] of Object.entries(owed)) after[k] = (after[k] ?? 0) + n;
    const stands = validateStructure(this.world, structure.region, structure.type).ok
      && tierStatus(this.world, structure.region, structure.type, tier, { credit: after }).canEvolve;
    for (const c of changes) this.world.setBlock(c.x, c.y, c.z, AIR);
    // Nowhere to put them without breaking it: they're bought instead.
    if (!stands) return this.evolvePlan(structure, { buyAll: true });
    return { ok: true, changes, pay, credit: owed, bill };
  }

  /**
   * Every station you have: the ones you've built (a claimed building with a
   * station, and its level) and the ones you're standing by (a wood mill, a
   * stone mill — blocks, so only near).
   */
  stationsOwned(position = null) {
    const out = new Set(position ? this.stationsNear(position) : []);
    for (const s of this.structures.list()) {
      const spec = STRUCTURES_BY_ID.get(s.type);
      if (!spec?.station || s.valid === false) continue;
      out.add(spec.station);
      for (let t = 0; t <= (s.tier ?? 0); t++) out.add(`${spec.station}@${t}`);
    }
    return [...out];
  }

  /**
   * Crafts what's short, out of what's in the bag — asked for directly: "a
   * craft button ... craft whatever items needed if I have materials in my
   * inventory. If something is missing we just don't craft it because it
   * can't be done."
   *
   * For each thing short, a recipe for it — at hand, or at a station you've
   * built — and, a step or two down, the parts that recipe needs. Each is
   * worked out on a copy of the bag first, and only made for real if it all
   * comes out: nothing is half-made, and nothing is made by eating something
   * else on the same list. What can't be made is left, and said.
   *
   * Returns { made: { item: n }, still: { item: n }, full: { item: n } }: `full` is the part of
   * `still` that had its materials and no slot to go in.
   */
  craftMissing(want, { position = null } = {}) {
    const atStations = this.stationsOwned(position);
    const made = {};
    const still = {};
    const full = {};
    let crowded = false; // a craft in this try found no slot
    const recipesFor = (id) => RECIPES
      .filter((r) => r.output.id === id && !r.study && !r.ring && !r.needs && (this.sandbox || r.age <= this.age)
        && this.crafting.atStation(r, atStations) && !this.crafting.hidden?.(r) && !this.crafting.locked?.(r))
      // The cheapest first: a mill's way before the bench's, if you have the mill.
      .sort((a, b) => cost(a) - cost(b));
    const cost = (r) => Object.values(r.inputs).reduce((t, n) => t + n, 0) / r.output.count;

    /**
     * Makes `n` of `id` in `inv` (a bag, real or a copy); whether it worked.
     * A part that's also on the list is made on top of what the list wants
     * of it (`held`), so making one thing never eats another.
     */
    const make = (craft, inv, id, n, depth, making, held) => {
      const short = n - inv.countOf(id);
      if (short <= 0) return true;
      if (depth > 3 || making.has(id)) return false;
      for (const r of recipesFor(id)) {
        const runs = Math.ceil(short / r.output.count);
        const before = inv.toJSON();
        const inner = new Set(making).add(id);
        const parts = Object.entries(r.inputs).every(([part, k]) => make(craft, inv, part, k * runs + (held[part] ?? 0), depth + 1, inner, held));
        // A recipe makes at most a batch at a time (planks, eight), so it's
        // pressed as many times as it takes — once used to make sixteen of
        // the twenty-five planks a house wanted and call that done.
        let left = parts ? runs : 0;
        while (left > 0) {
          const res = craft.craft(r.id, left, { atStations });
          if (res.full) crowded = true;
          const did = res.ok ? Math.round((res.made ?? 0) / r.output.count) : 0;
          if (did <= 0) break;
          left -= did;
        }
        if (parts && left <= 0) return true;
        inv.loadJSON(before);
      }
      return false;
    };

    for (const [id, n] of Object.entries(want)) {
      if (this.inventory.countOf(id) >= n) continue;
      // On a copy first, with the rest of the list held back.
      const copy = new Inventory({ slots: this.inventory.slots.length });
      copy.loadJSON(this.inventory.toJSON());
      const dry = new Crafting({ inventory: copy, world: this.world, hidden: this.crafting.hidden, locked: this.crafting.locked });
      const held = Object.fromEntries(Object.entries(want).filter(([other]) => other !== id && this.inventory.countOf(other) >= want[other]));
      crowded = false;
      const ok = make(dry, copy, id, n, 0, new Set(), held)
        && Object.entries(want).every(([other, k]) => other === id || this.inventory.countOf(other) < k || copy.countOf(other) >= k);
      if (!ok) {
        still[id] = n - this.inventory.countOf(id);
        if (crowded) full[id] = still[id];
        continue;
      }
      const had = this.inventory.countOf(id);
      make(this.crafting, this.inventory, id, n, 0, new Set(), held);
      made[id] = this.inventory.countOf(id) - had;
    }
    return { made, still, full };
  }

  /** "Needs 4 more planks and 2 more lanterns in your bag." */
  shortText(short) {
    return `Needs ${Object.entries(short).map(([id, n]) => `${n} more ${itemName(id).toLowerCase()}`).join(' and ')} in your bag.`;
  }

  /**
   * Where Evolve can put a light or a chest inside a building: empty cells
   * in its region, best first. A light hangs from a ceiling, or stands on a
   * post or a wall top; a chest goes on a floor against a wall. Never in a
   * doorway, never on a crop or in water.
   */
  fitSpots(region, kind, taken = new Set()) {
    const w = this.world;
    const solid = (id) => id !== AIR && !isFluid(id) && !cropOf(id);
    const out = [];
    const cx = (region.minX + region.maxX) / 2, cz = (region.minZ + region.maxZ) / 2;
    for (let y = region.minY; y <= region.maxY; y++) {
      for (let x = region.minX; x <= region.maxX; x++) {
        for (let z = region.minZ; z <= region.maxZ; z++) {
          if (w.getBlock(x, y, z) !== AIR || taken.has(`${x},${y},${z}`)) continue;
          const below = w.getBlock(x, y - 1, z), above = w.getBlock(x, y + 1, z);
          const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => w.getBlock(x + dx, y, z + dz));
          if ([...sides, below, above].some((id) => doorPart(id))) continue;
          if (below === FARMLAND_BLOCK || cropOf(below) || isFluid(below)) continue;
          const walls = sides.filter(solid).length;
          let score;
          if (kind === 'light') {
            if (solid(above) && y > region.minY && !solid(below)) score = 4;   // hung from a ceiling
            else if (solid(below)) score = walls ? 2 : 1;
            else continue;
          } else {
            if (!solid(below)) continue;
            score = 1 + walls;
          }
          const d = Math.hypot(x - cx, z - cz);
          out.push({ x, y, z, score: score * 100 + (kind === 'light' ? -d : d) });
        }
      }
    }
    return out.sort((a, b) => b.score - a.score).map(({ x, y, z }) => ({ x, y, z }));
  }

  // ---- the storage controller ----

  /**
   * Every storehouse's shelves, as one list (asked for directly: a block
   * "which will list all the Items available and allow search"). Broken
   * storehouses count too — what's on their shelves is still yours, the
   * same reading storedCount takes.
   *
   * Returns [{ id, count, stores }] — how many in all, and in how many
   * storehouses — sorted by name.
   */
  storeTotals() {
    const byId = new Map();
    for (const s of this.structures.structures) {
      if (!s.store) continue;
      const seen = new Set();
      for (const slot of s.store.slots) {
        if (!slot) continue;
        const row = byId.get(slot.id) ?? { id: slot.id, count: 0, stores: 0 };
        row.count += slot.count;
        if (!seen.has(slot.id)) { seen.add(slot.id); row.stores++; }
        byId.set(slot.id, row);
      }
    }
    return [...byId.values()].sort((a, b) => itemName(a.id).localeCompare(itemName(b.id)));
  }

  /** Individual shelves, including empty stores, for the placed interface. */
  storeDirectory() {
    return this.structures.structures.filter(s => s.store).map(s => {
      const counts = new Map();
      for (const slot of s.store.slots) if (slot) counts.set(slot.id, (counts.get(slot.id) ?? 0) + slot.count);
      const items = [...counts].map(([id,count]) => ({id,count})).sort((a,b) => itemName(a.id).localeCompare(itemName(b.id)));
      return { id:s.id, name:STRUCTURES_BY_ID.get(s.type)?.name ?? 'Store', structure:s, valid:s.valid, items, total:items.reduce((n,r)=>n+r.count,0) };
    });
  }

  /**
   * Takes a stack of something out of whichever storehouses hold it, into
   * the bag — up to one full stack, or one tool (each carries its own wear,
   * so tools move whole). Returns how many arrived.
   */
  takeFromStores(itemId, max = Infinity) {
    let want = isTool(itemId) ? 1 : Math.min(stackLimit(itemId), max);
    let moved = 0;
    for (const s of this.structures.structures) {
      if (!s.store || want <= 0) continue;
      const store = s.store;
      for (let i = 0; i < store.slots.length && want > 0; i++) {
        const slot = store.slots[i];
        if (!slot || slot.id !== itemId) continue;
        if (isTool(itemId)) {
          const n = store.moveTo(this.inventory, i);
          moved += n; want -= n;
          if (!n) return moved;
          continue;
        }
        const arrived = store.moveTo(this.inventory, i, want); // carries how far gone it is
        if (!arrived) return moved;
        moved += arrived; want -= arrived;
      }
    }
    return moved;
  }

  /**
   * Everything but your tools, out of the bag and onto whichever shelves
   * have room — the storehouse's "Put it all in", for all of them at once.
   * Returns { moved, stuck }.
   */
  /**
   * One stack from the bag into the storehouses, from the storage controller
   * (asked for directly: "the storage manager block, it would be nice to
   * have the ability to push things here too that would go to the
   * storages"). Onto shelves that already keep it first, so it joins its own
   * kind, then wherever there's room; a granary takes only what farms grow.
   * Returns how many went.
   */
  putInStores(i, max = Infinity) {
    const id = this.inventory.slots[i]?.id;
    if (!id) return 0;
    const stores = this.structures.stores().map((x) => x.store);
    const keeps = (store) => store.slots.some((s) => s?.id === id);
    let moved = 0;
    for (const store of [...stores.filter(keeps), ...stores.filter((s) => !keeps(s))]) {
      moved += this.inventory.moveTo(store, i, max - moved);
      if (!this.inventory.slots[i] || moved >= max) break;
    }
    return moved;
  }

  storeAllAway() {
    const stores = this.structures.stores().map((x) => x.store);
    let moved = 0, stuck = 0;
    this.inventory.slots.forEach((s, i) => {
      if (!s || isTool(s.id)) return;
      for (const store of stores) {
        moved += this.inventory.moveTo(store, i);
        if (!this.inventory.slots[i]) return;
      }
      stuck++;
    });
    return { moved, stuck };
  }

  /**
   * What a building comes with, handed over once it stands — a town hall's
   * storage controller (and a village's). Into the bag, or a storehouse if
   * the bag's full; if neither has room it waits, and is tried again every
   * few seconds until it fits (see tick).
   */
  payGifts() {
    for (const s of this.structures.structures) {
      const gives = s.owed;
      if (!gives) continue;
      if (!this.structures.deliver(gives)) continue;
      delete s.owed;
      this.bus?.emit('structure:gift', { structure: s, items: gives });
    }
  }

  /**
   * How a leveled building's ladder reads — a storehouse's shelves growing
   * or a quarry's face deepening are the same question here, with what each
   * level actually produces folded in for the ones that make something.
   * Null for a building with no `tiers` at all.
   */
  levelSummary(structure) {
    const spec = STRUCTURES_BY_ID.get(structure?.type);
    if (!hasLevels(spec)) return null;
    const status = tierStatus(this.world, structure.region, structure.type, structure.tier ?? 0, { credit: structure.credit });
    const rateOf = (tier) => {
      // A farm's or a pen's output is what's in it, not what the spec says.
      if (spec.fromCrops || spec.fromAnimals) return null;
      const produces = producesAt(spec, tier);
      return Object.keys(produces).length ? { produces, everySeconds: intervalAt(spec, tier) } : null;
    };
    return {
      ...status,
      rate: rateOf(status.tier),
      yield: yieldAt(spec, status.tier),
      next: status.next && { ...status.next, rate: rateOf(status.tier + 1), yield: yieldAt(spec, status.tier + 1) },
    };
  }

  /**
   * Whether you've done one of Age 1's lessons yet — and if it's in your bag
   * right now, that counts, and is remembered: wood (a tree broken), water
   * (a bucket filled), a pickaxe (made, of any metal).
   */
  noted(key) {
    if (this.firsts.has(key)) return true;
    const has = {
      wood: () => this.inventory.countOf('wood') > 0,
      water: () => this.inventory.countOf('bucket_water') > 0,
      pickaxe: () => this.inventory.slots.some((s) => s && (s.id === 'pickaxe' || s.id.startsWith('pickaxe_'))),
    }[key];
    if (!has?.()) return false;
    this.firsts.add(key);
    return true;
  }

  /**
   * Trains standing at a station (world/Passengers.js): fares paid into the
   * bag (a storehouse when it's full), and passengers on for the next.
   * Checked a few times a second, not every frame.
   */
  serveTrains(dt) {
    this.untilStations = (this.untilStations ?? 0) - dt;
    if (this.untilStations > 0 || !this.trains.list.length) return [];
    this.untilStations = 0.5;
    this.stations ??= stationsFor(this.world.gen ? placesOf(this.world.gen, this.territory.centreX, this.territory.centreZ, ['city'], 2400) : [], { x: this.territory.centreX, z: this.territory.centreZ });
    const made = serveStations(this.trains.list, this.stations, (t) => this.trains.pointAt(t, t.head - PART_LENGTH / 2), this.rand);
    for (const m of made) {
      if (m.fare > 0 && !this.inventory.endless) {
        const left = this.inventory.add('coin', m.fare);
        if (left > 0) this.structures.deliver({ coin: left });
      }
      this.bus?.emit('train:stop', m);
    }
    return made;
  }

  /**
   * Ticks off the book whatever's in your bag, on you or on your shelves, and
   * whatever passed through the bag since the last look (PLAY-36: a bench made
   * and set down in the same second used to be missed). Pays any
   * milestone that's been reached — coins into the bag (a storehouse if
   * it's full), the crown for the last. Not in a sandbox: its bag holds
   * everything already.
   */
  noteCollection() {
    if (this.sandbox) return null;
    const ids = this.inventory.slots.filter(Boolean).map((s) => s.id);
    for (const w of Object.values(this.worn)) if (w) ids.push(w.id);
    for (const { store } of this.structures.stores()) ids.push(...store.heldIds());
    if (this.inventory.had?.size) { ids.push(...this.inventory.had); this.inventory.had.clear(); }
    const fresh = this.collection.note(ids);
    const paid = this.collection.due();
    for (const m of paid) {
      const left = this.inventory.add('coin', m.coins);
      if (left > 0) this.structures.deliver({ coin: left });
      if (m.item && this.inventory.add(m.item, 1) > 0) this.structures.deliver({ [m.item]: 1 });
      this.bus?.emit('collection:milestone', { ...m, have: this.collection.have.size });
    }
    return { fresh, paid };
  }

  /** Which god's cube is yours to face: the other one from your ring's. */
  get otherGod() {
    return this.ring === 'black' ? 'white' : 'dark';
  }

  /**
   * Whether the way to the god's cube is open from your Sanctuary, and if not
   * why: after the big wars (the war won on the Sky path, the Sky Kingdom
   * brought down on the dark), and not once the god's beaten.
   */
  cubeRefuses() {
    if (this.sandbox) return 'Not in Creative.';
    if (!this.ring) return 'Forge a ring first.';
    if (this.ring === 'black' ? !this.skyFallen : this.war.stage !== 'won') {
      return this.ring === 'black' ? 'Bring down the Sky Kingdom first.' : 'Win the war against the Stone Kingdom first.';
    }
    if (this.cube.beaten) return this.otherGod === 'dark' ? 'The stone god is beaten. His cube is empty.' : 'The sky god is beaten. His cube is empty.';
    return null;
  }

  ageComplete() {
    const goals = this.ageGoals();
    return goals.length > 0 && goals.every((g) => g.done);
  }

  /** True once the last age's goals are met — there is nothing after this. */
  get won() {
    return this.age >= FINAL_AGE && this.ageComplete();
  }

  checkAgeAdvance() {
    // No ages to advance through in a sandbox — everything is already
    // available (see claimOptionsFor/blockAvailability), so there is nothing
    // for a goal list to be gating.
    if (this.sandbox) return null;
    if (!this.ageComplete()) return null;

    // The last age has no next ring. Finishing it finishes the game, which is
    // the one thing the border cannot express — once the war is over, too:
    // won, or never yours to fight (the Stone Ring).
    if (this.age >= FINAL_AGE) {
      if (this.war.atWar) return null;
      // On the Stone path the end is the Sky Kingdom's fall.
      if (this.ring === 'black' && !this.skyFallen) return null;
      if (!this.finished) {
        this.finished = true;
        // `told`: the path's ending was shown when the war was won, Ages ago — only the page now.
        const told = this.ended;
        this.ended = true;
        this.bus?.emit('duilt:won', { age: this.age, structures: this.structures.list().length, told });
      }
      return null;
    }

    const next = this.territory.advance();
    if (next) {
      // The new age's quests open now, so their counts start from here.
      this.questBoard();
      this.bus?.emit('duilt:age', {
        age: next.age, name: ageName(next.age, this.ring), size: next.size, intro: ageIntro(next.age, this.ring),
      });
      this.declareWar();
    }
    return next;
  }

  /**
   * The last ring reached: the Stone Kingdom has seen you, and it's coming
   * (asked for directly: attacked "even if we didn't craft the ring"). With
   * the Stone Ring already on your hand there's no war — you're the King's.
   */
  declareWar() {
    if (this.sandbox || this.age < WAR_AGE) return false;
    if (!this.war.declare(this.days, { ring: this.ring })) return false;
    this.bus?.emit('war:declared', { due: this.war.due });
    return true;
  }

  /** Where you are in the story — what the messengers and the hermit talk about (config/tales.js). */
  storyState() {
    const temples = this.structures.list().filter((s) => s.type === 'temple' && s.valid);
    return {
      age: this.age,
      temple: temples.length ? Math.max(...temples.map((s) => s.tier ?? 0)) : -1,
      ring: this.ring,
      sworn: this.army.sworn,
      skyFallen: this.skyFallen,
      war: this.war.stage,
      guardian: !!this.guardian,
      freed: this.skyPath.freed.size,
      settled: this.war.settled,
      skyAnswer: this.skyPath.answer,
      deep: !!librarySite(this.world?.gen),
    };
  }

  // ---- the Sky side's story (SkyPath.js) ----

  /** Whether you are on the Sky side: no Stone Ring, and the Sky Kingdom standing. */
  get skySide() {
    return !this.sandbox && this.ring !== 'black' && !this.skyFallen;
  }

  /** Whether it is time a fort was marked on your map: at war, with nobody freed yet. In Age 11 the next fort is marked for everybody (GameSiege). */
  fortDue() {
    return this.skySide && !this.skyPath.told && !this.skyPath.enough
      && this.war.atWar;
  }

  /** Whether the Stone King will talk: at war, with a fort's captives freed. */
  canParley() {
    return this.skySide && this.war.atWar && this.skyPath.freed.size >= CAPTIVES_WANTED;
  }

  /** What he asks, in gold ingots: less for each round you have beaten. */
  peacePrice() {
    return peacePrice(this.war.round);
  }

  makePeace() {
    if (!this.canParley()) return { ok: false, reason: 'The Stone King will not talk.' };
    const price = this.peacePrice();
    if (!this.inventory.has('gold', price)) return { ok: false, reason: `You need ${price} gold ingots.` };
    this.inventory.remove('gold', price);
    this.war.settle();
    return { ok: true, price };
  }

  /** An heirloom handed over in a living city: what you were given for it, or null with none to give. */
  returnHeirloom() {
    if (this.sandbox || !this.skyPath.carrying) return null;
    this.skyPath.returned++;
    return this.collect({ ...HEIRLOOM_REWARD });
  }

  /** Whether the Sky King is due: the war won, on the Sky side, and not answered yet. */
  skyVisitDue() {
    return this.skySide && this.war.stage === 'won' && this.skyPath.visitDue(this.days);
  }

  /** Your answer to him: 'returned' gives you the island to build on, 'stayed' his gift. */
  answerSkyKing(answer) {
    if (this.skyPath.answer || !['returned', 'stayed'].includes(answer)) return { ok: false, reason: 'He has his answer.' };
    if (answer === 'stayed') {
      if (Object.entries(STAY_GIFT).some(([id, n]) => this.inventory.roomFor(id, n) < n)) {
        return { ok: false, reason: 'Make room in your bag for his gift' };
      }
      this.collect({ ...STAY_GIFT });
    }
    this.skyPath.answer = answer;
    this.holdLand();
    return { ok: true };
  }

  /** A line of the story from `who` ('messenger' or 'hermit'), remembered as heard; null if a messenger has nothing new. */
  tale(who, again = 0) {
    const t = pickTale(who, this.storyState(), this.heard, again);
    if (t) this.heard.add(t.id);
    return t;
  }

  /** The Ten Rounds won: the Sky path's end, told whatever age you're at (once). */
  endWhitePath() {
    if (this.sandbox || this.ended) return false;
    this.ended = true;
    if (this.won) this.finished = true;
    this.bus?.emit('duilt:won', { path: 'white' });
    return true;
  }

  /**
   * The Sky King is down: the Sky Kingdom falls, and on the Stone path
   * that's the war you were sworn to (once only). Returns whether it fell now.
   */
  bringDownSky() {
    if (this.skyFallen) return false;
    this.skyFallen = true;
    this.skyWar.attack = null;
    this.holdLand();
    // The Stone path's end, whatever age you're at: the ending tells it.
    if (!this.sandbox && !this.ended) {
      this.ended = true;
      if (this.won) this.finished = true;
      this.bus?.emit('duilt:won', { path: 'dark' });
    }
    this.checkAgeAdvance();
    return true;
  }

  /**
   * Land beyond the border that is yours to build on: the Sky island, fallen
   * or given back to you, and the camp in the Past once you have been there.
   */
  holdLand() {
    const gen = this.world?.gen;
    if (!gen || this.sandbox) return;
    const held = [];
    if (this.skyFallen || this.skyPath.answer === 'returned') {
      const at = skyAt(gen);
      held.push({ x: at.x, z: at.z, r: ISLAND_R });
    }
    const camp = this.campSpot();
    if (this.time.pastVisited && camp) held.push(campLand(camp));
    const drawn = this.territory.camp;
    this.territory.held = held;
    if (!drawn !== !this.territory.camp) this.territory.rebuildFence();
  }

  /** PAST-1: where the machine stands in the Past. Chosen once and saved; a world that had been there keeps its old spot. */
  campSpot() {
    const gen = this.world?.gen;
    if (!gen?.biomes) return null;
    return this.time.camp ??= this.time.pastVisited ? oldSpot(gen) : campSpot(gen);
  }

  /** PAST-1: a working building of the camp, or null. */
  campBuilding(type) {
    return this.structures.list().find((s) => s.type === type && s.valid) ?? null;
  }

  // ---- the clock ----

  /**
   * Every place that holds food, with where it is kept (FOOD-1). 'loose' is
   * the only place so far; jars and cellars add 'jar' and 'cellar' later. A
   * Cauldron pot is left out: cooked food waiting in it does not age.
   */
  foodPlaces() {
    const out = [{ label: 'bag', place: 'loose', inventory: this.inventory }];
    for (const s of this.structures.structures) {
      if (s.store) out.push({ label: STRUCTURES_BY_ID.get(s.type)?.name ?? 'Storehouse', place: STRUCTURES_BY_ID.get(s.type)?.granary ? 'granary' : 'loose', inventory: s.store });
    }
    for (const [key, c] of this.chests) out.push({ label: 'chest', place: this.cellarOf(key) ? 'cellar' : 'loose', inventory: c.inventory });
    for (const [key, shelf] of this.shelves.map) out.push({ label: 'shelf', place: this.cellarOf(key) ? 'cellar' : 'loose', inventory: shelf }); // FOOD-6
    for (const t of this.trains.list) for (const load of t.loads) if (load) out.push({ label: 'train car', place: 'loose', inventory: load });
    for (const d of this.drills.list) out.push({ label: 'drill', place: 'loose', inventory: d.store }); // UNDER-7
    for (const c of this.carts.list) if (c.load) out.push({ label: 'mine cart', place: 'loose', inventory: c.load }); // AGE-6
    for (const inventory of this.jobs.hallSupplies.values()) out.push({ label: 'supplies', place: 'loose', inventory });
    return out;
  }

  /**
   * FOOD-7: whether the holder at "x,y,z" (a chest; shelves and jars use it
   * too) stands in a cellar, by `inCellar`. Cached per holder. An entry drops
   * when a block changes within CELLAR_WATCH of it (noteBlocksChanged) and is
   * rechecked once per game day. A holder in an unloaded chunk keeps its
   * last answer. Storehouses never ask: they never count.
   */
  cellarOf(key) {
    const day = Math.floor(this.days);
    const hit = this.cellarCache.get(key);
    if (hit && hit.day === day) return hit.in;
    const [x, y, z] = key.split(',').map(Number);
    const w = this.world;
    const known = (bx, bz) => !!w.getChunk(bx >> 4, bz >> 4, false);
    const found = inCellar((bx, by, bz) => w.getBlock(bx, by, bz), x, y, z, known);
    if (found === null) return hit?.in ?? false;
    this.cellarCache.set(key, { in: found, day });
    return found;
  }

  /** FOOD-10: chests standing in a cellar, as { x, y, z, inventory }. An unknown answer counts as no. */
  cellarChests() {
    const out = [];
    for (const [key, c] of this.chests) {
      if (c.grave || !c.inventory || this.cellarOf(key) !== true) continue;
      const [x, y, z] = key.split(',').map(Number);
      out.push({ x, y, z, inventory: c.inventory });
    }
    return out;
  }

  /** FOOD-7: forgets the cached answer of every holder near a block change. */
  noteBlocksChanged(changes) {
    if (!this.cellarCache.size || !changes?.length) return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const c of changes) {
      x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x);
      y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y);
      z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z);
    }
    const r = CELLAR_WATCH;
    for (const key of [...this.cellarCache.keys()]) {
      const [x, y, z] = key.split(',').map(Number);
      if (x >= x0 - r && x <= x1 + r && y >= y0 - r && y <= y1 + r && z >= z0 - r && z <= z1 + r) this.cellarCache.delete(key);
    }
  }

  /** FOOD-7: where the food in an open store is kept: 'cellar' for a chest in one, else 'loose'. */
  storePlace(target) {
    if (target?.granary) return 'granary'; // FOOD-9: fruit and cereal keep cellar life there
    const c = target?.chest ?? target?.shelf; // FOOD-6: a shelf in a cellar keeps jars cellar life
    return c && this.cellarOf(chestKey(c.x, c.y, c.z)) ? 'cellar' : 'loose';
  }

  /**
   * The spoil clock. Once per game hour of this world's days, every food slot
   * spends `elapsed days / its life` of its share (`used`). It runs on
   * `days`, which grows only while the game is open, so a closed world keeps
   * its food. A sandbox never spoils.
   */
  spoilFood() {
    if (this.sandbox || this.inventory.endless) { this.foodDay = this.days; return; }
    const dDays = this.days - this.foodDay;
    if (dDays < 0) { this.foodDay = this.days; return; }
    if (dDays < SPOIL_STEP_DAYS) return;
    this.foodDay = this.days;
    const gone = new Map(), where = new Set();
    const note = (id, count, label) => { gone.set(id, (gone.get(id) ?? 0) + count); where.add(label); };
    for (const { label, place, inventory } of this.foodPlaces()) {
      for (const bad of inventory.age(dDays, place)) note(bad.id, bad.count, label);
    }
    // Villagers' carried goods age too; a load that rots becomes Rotten Food in their hands.
    for (const a of this.jobs.assignments.values()) {
      const c = a.carrying;
      if (!c || !isFood(c.item)) continue;
      c.used = (c.used ?? 0) + dDays / lifeDays(c.item, 'loose');
      if (c.used >= 1 - 1e-9) { note(c.item, c.count, 'carried'); c.item = 'rotten_food'; delete c.used; }
    }
    // FOOD-5: food in placed jars. A jar that goes bad is emptied; its glass stays.
    for (const bad of this.jars.age(dDays, (key) => this.jarPlace(key))) note(bad.id, bad.count, 'jar');
    this.tellFoodTip();
    if (!gone.size) return;
    const names = [...gone].map(([id, n]) => `${n} ${itemName(id)}`);
    const shown = names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '');
    this.bus?.emit('toast', { kind: 'xp', title: 'Went bad', body: `${shown} (${[...where].join(', ')})` });
  }

  /**
   * Where a placed jar keeps its food: 'jar' (3 times the loose life), or 'cellar' when it stands
   * in one (100 to 200 days, no 3x on top; `cellarOf`, FOOD-7).
   */
  jarPlace(key) {
    return this.cellarOf(key) ? 'cellar' : 'jar';
  }

  /** FOOD-2: once per world, the first time any food has less than half its life left. */
  tellFoodTip() {
    if (this.foodTipTold) return;
    const amber = 1 - AMBER_LEFT;
    const found = this.foodPlaces().some(({ inventory }) => inventory.slots.some((s) => s && isFood(s.id) && (s.used ?? 0) >= amber));
    if (!found) return;
    this.foodTipTold = true;
    this.bus?.emit('toast', { kind: 'xp', title: 'Food goes bad', body: FOOD_TIP });
  }

  tick(dtSeconds, { resting = false, regen = false } = {}) {
    if (Math.floor(this.days) !== this.emergingPlaces.checkedDay) {
      const added = ensureEmergingPlaces(this);
      if (added.length) this.bus?.emit('places:emerged', { places: added });
    }
    this.checkMarketDay();
    this.spoilFood();
    this.serveTrains(dtSeconds);
    this.untilBook = (this.untilBook ?? 0) - dtSeconds;
    if (this.untilBook <= 0) { this.untilBook = 1; this.noteCollection(); }
    // A sandbox never gets hungry — hunger simply never ticks down from its
    // starting full value, which is also what keeps the HUD bar honest
    // without needing its own sandbox check: full is full.
    if (!this.sandbox) {
      this.hunger.tick(dtSeconds * this.skills.hungerRelief() * this.hardness.hunger * (1 - this.depths.power('bread')));
      this.hunger.exertion = Math.max(0, this.hunger.exertion - dtSeconds); // decays back to resting
      // Heals while you're fed, faster resting in a house.
      // IMP-45: the Dragon Axe held, you heal without eating, as fast as resting at home.
      this.health.tick(dtSeconds, { hungerRatio: regen ? 1 : this.hunger.ratio, resting: resting || regen });
      // A goal can be met with no block placed: a pickaxe made, a mine evolved,
      // armour put on, an egg hatched. A look a second notices them all.
      this.untilGoalLook = (this.untilGoalLook ?? 0) - dtSeconds;
      if (this.untilGoalLook <= 0) { this.untilGoalLook = 1; this.checkAgeAdvance(); }
    }

    // Drinks wear off.
    for (const name of Object.keys(this.boosts)) {
      this.boosts[name] -= dtSeconds;
      if (this.boosts[name] <= 0) {
        delete this.boosts[name];
        this.bus?.emit('duilt:boostEnded', { boost: name });
      }
    }

    this.workGraceStep();
    // Production is checked on a slow cadence; it's wall-clock based, so the
    // interval only decides how promptly you're told, not how much you get.
    this.settlers.tick(dtSeconds);
    this.jobs.tick(dtSeconds);
    // WIZ-5: each finished batch at a Magic Cauldron counts for the open brew quest.
    for (const done of this.stationWork.tick(dtSeconds)) if (done.recipe.station === 'magic_cauldron') this.magic.note('brew');
    this.handWork.tick(dtSeconds); // WORK-2
    this.fair.tick(dtSeconds); // AGE-6
    this.board.tick(dtSeconds); // AGE-8
    this.crucibles.tick(dtSeconds);
    this.kilnOvens.tick(dtSeconds);
    this.dehydrators.tick(dtSeconds); // PLAY-16
    this.cauldrons.tick(dtSeconds); // PLAY-19
    // Every couple of seconds: a spot whose station was broken gives its items back.
    this.sincePrune = (this.sincePrune ?? 0) + dtSeconds;
    if (this.sincePrune > 2) {
      this.sincePrune = 0;
      this.stationWork.prune((key, station) => this.spotStands(key, station));
      this.counters.prune((key) => this.spotStands(key, 'counter'));
      this.crucibles.prune((key) => this.spotStands(key, 'crucible'));
      this.kilnOvens.prune((key) => this.spotStands(key, 'kiln_oven'));
      this.dehydrators.prune((key) => this.spotStands(key, 'dehydrator')); // PLAY-16
      this.cauldrons.prune((key) => this.spotStands(key, 'cauldron')); // PLAY-19
      this.jars.prune((key) => this.jarStands(key)); // FOOD-5
      this.shelves.prune((key) => this.shelfStands(key)); // FOOD-6
      this.handWork.prune((id) => this.structures.list().some((x) => x.id === id)); // WORK-2
      this.checkWizard(); // WIZ-2
      if (this.magic.active && this.magic.current()?.kind === 'targets') this.placeTargets(); // WAND-2
    }

    const now = Date.now();
    // Running again after being put away, without having been told: the
    // time away still isn't paid for.
    if (this.awaySince != null) this.resumeClock(now);
    if (now - this.lastCollect > 5000) {
      this.lastCollect = now;
      this.structures.collect({
        now,
        worked: this.workedIds(),
        yieldMultiplier: this.skills.gatherYield(),
        bonusFor: (id) => this.settlers.bonusFor(id),
        producesFor: (s) => this.producesFor(s),
        taxRate: this.skyTaxRate(),
      });
      this.countAmber(); // PAST-1
      this.settlers.creditMade(this.structures.lastMade); // VIL-4: experience for what they made
      this.runFactories(now); // PLAY-11: after the other buildings
      this.countTaxes();
      this.payGifts();
    }
  }

  /** WORK-2: what one cycle of `s` makes, the table a hand-worked round is weighed from. */
  handProduces(s) {
    const spec = STRUCTURES_BY_ID.get(s.type), tier = s.tier ?? 0;
    let produces = spec.fromAnimals || spec.fromCrops ? scaleProduce(this.producesFor(s), yieldAt(spec, tier)) : producesAt(spec, tier);
    if (spec.woods && s.wood) produces = forestYield(produces, s.wood);
    return produces;
  }

  /**
   * MINI-1: a farm close-up ended with `kind` picked. `kind` must be sown in
   * `s.seeds` (it stays there). Gives 5 of its produce, fresh, and 1 new
   * seed, the seed to the bag first. Returns { ok, made, left | reason }.
   */
  farmRound(s, kind) {
    if (s?.type !== 'farm') return { ok: false, reason: 'Nothing to work by hand here.' };
    const crop = CROPS_BY_KIND.get(kind);
    if (!crop || !(s.seeds ?? []).includes(kind)) return { ok: false, reason: 'That crop is not sown in this farm.' };
    const seed = `seeds_${kind}`;
    const made = { [crop.produce]: FARM_ROUND_FOOD, [seed]: 1 };
    const bag = this.inventory;
    // All or none: the seed tries the bag first, then rides with the food into a store.
    const deliver = (payload) => {
      const snap = bag.slots.map((x) => x && { ...x });
      const { [seed]: _seed, ...food } = payload;
      const seedLeft = bag.add(seed, 1);
      if (this.structures.deliver(seedLeft > 0 ? { ...food, [seed]: 1 } : food)) return true;
      bag.slots = snap;
      bag.changed();
      return false;
    };
    const r = this.handWork.finishMade(s, made, { deliver });
    if (r.ok) this.bus?.emit('structure:produced', { gained: r.made });
    return r;
  }

  /** MINI-10: the goods the finished `kinds` make in pen `s` right now (the live "made" list; nothing is given). */
  penMade(s, kinds) {
    return penRoundProduce(s, this.herd, kinds ?? []);
  }

  /**
   * MINI-10: a pen close-up ended with the tasks of `kinds` done (chicken,
   * sheep, cow, pig). Gives what `penRoundProduce` says for the animals in the
   * pen now: each finished kind's share of one `penProduce` cycle, so all kinds
   * done pay exactly one cycle. Works with no villager. Goods go through
   * `structures.deliver` (food to cellar chests first). Returns { ok, made,
   * left } or { ok:false, reason, left? } (left only while the pen rests).
   */
  penRound(s, kinds) {
    if (s?.type !== 'pen') return { ok: false, reason: 'Nothing to work by hand here.' };
    const made = this.penMade(s, kinds);
    if (!Object.keys(made).length) {
      const st = this.handWork.status(s);
      return { ok: false, reason: st.ok ? 'No animals were tended.' : st.reason, ...(st.left ? { left: st.left } : {}) };
    }
    const r = this.handWork.finishMade(s, made);
    if (r.ok) this.bus?.emit('structure:produced', { gained: r.made });
    return r;
  }

  /**
   * MINI-1: a forest close-up ended with every log cut, the axe `toolId`
   * selected. Gives 10 logs of the forest's wood and charges 10 wear after
   * they land. Returns { ok, made, left, broke | reason }.
   */
  treeRound(s, toolId) {
    if (s?.type !== 'forest') return { ok: false, reason: 'Nothing to work by hand here.' };
    if (!isAxeItem(toolId) || !this.inventory.findTool(toolId)) return { ok: false, reason: 'You need an axe. Make a Stone Axe from wood and stone.' };
    const made = { [this.handWork.logOf(s)]: TREE_LOGS };
    const r = this.handWork.finishMade(s, made, { tool: { id: toolId, wear: TREE_LOGS } });
    if (!r.ok) return r;
    r.broke = r.tool === 'worn';
    if (r.broke) this.bus?.emit('toast', { kind: 'xp', title: `${itemName(toolId)} broke`, body: 'Worn out. Craft another' });
    this.bus?.emit('structure:produced', { gained: r.made });
    return r;
  }

  /**
   * MINI-16: a tavern game was finished with `gold` won (0 to 3, clamped).
   * `game` must be open at the tavern's level (darts at a Taproom, skittles at
   * an Inn, dice at a Great Hall). Pays the gold and rests gold x the item
   * rule (a round with no gold rests MIN_REST). A finished darts round of
   * `info.points` saves the drift level it opens and the Champion. Leave never
   * calls this: nothing is paid or rested. Returns { ok, made, left } or
   * { ok:false, reason, left? }; `champion` is true when darts made one.
   */
  tavernRound(s, game, gold, info = {}) {
    if (s?.type !== 'tavern') return { ok: false, reason: 'Nothing to work by hand here.' };
    if (!tavernUnlocked(s.tier ?? 0, game)) return { ok: false, reason: lockedText(game) };
    const n = Math.max(0, Math.min(TAVERN_MAX_GOLD, Math.round(Number(gold)) || 0));
    const r = this.handWork.finishMade(s, n ? { gold: n } : {}, { items: n });
    if (!r.ok) return r;
    if (n) this.bus?.emit('structure:produced', { gained: r.made });
    this.jobReady(this.board.played(n)); // AGE-8
    if (game === 'darts') {
      const after = dartsAfter(s.darts, Number(info.points) || 0);
      s.darts = after.state;
      r.champion = after.champion;
      if (r.champion) this.bus?.emit('toast', { kind: 'challenge', title: 'Champion', body: '9 points at the fastest drift' });
    }
    return r;
  }

  /** AGE-8: a job off the board is done, all but the walk to the barkeep. */
  jobReady(job) {
    if (job) this.bus?.emit('toast', { kind: 'challenge', title: 'A job is done', body: `The barkeep owes you ${this.board.coinsFor(job)} coins.` });
  }

  /**
   * AGE-6: a fair round ended with `score`. Tickets go in your bag, the best is
   * kept, and the card says both. Nothing rests: the next round can start at once.
   */
  fairRound(s, id, score) {
    if (s?.type !== 'fairground') return { ok: false, reason: 'That game is not played here.' };
    const r = this.fair.round(id, score, (item, n) => this.inventory.roomFor(item, n) >= n && this.inventory.add(item, n) === 0);
    if (!r.ok) return r;
    r.made = { ...(r.tickets ? { fair_ticket: r.tickets } : {}), ...(r.cup ? { [FAIR_CUP]: 1 } : {}) };
    const g = fairGame(id), next = g.at.find((n) => r.score < n);
    r.say = r.best ? `${r.score} points, your best yet.` : `${r.score} points. Your best is ${this.fair.best[id] ?? 0}.`;
    r.note = r.cup ? 'Three tickets at all three games: the cup is yours.' : r.short ? 'The stall is out of tickets for now.' : next ? g.at.indexOf(next) ? `${next} points win ${g.at.indexOf(next) + 1} tickets.` : `${next} points win 1 ticket.` : '';
    if (r.cup) this.bus?.emit('toast', { kind: 'challenge', title: 'Champion of the fair', body: 'You won the cup' });
    return r;
  }

  /**
   * MINI-12, MINI-13: a pickaxe round paid through `finishMade`: charges 1 wear an item
   * made after the goods land, rests `items` x secondsPerItem, and adds the card's tool
   * line (`toolId`, `wearLeft`). A refused round gives, wears and rests nothing.
   */
  pickaxeRound(s, toolId, made, { items, credit = null }) {
    if (!isPickaxeItem(toolId) || !this.inventory.findTool(toolId)) return { ok: false, reason: 'You need a pickaxe. Make a Stone Pickaxe from wood and stone.' };
    const wear = Object.values(made).reduce((n, v) => n + v, 0);
    const r = this.handWork.finishMade(s, made, { tool: { id: toolId, wear }, items, ...(credit ? { credit } : {}) });
    if (!r.ok) return r;
    r.toolId = toolId;
    r.wearLeft = r.tool === 'worn' ? 0 : Math.max(0, (ITEMS_BY_ID.get(toolId)?.durability ?? 0) - (this.inventory.findTool(toolId)?.slot.wear ?? 0));
    if (r.tool === 'worn') this.bus?.emit('toast', { kind: 'xp', title: `${itemName(toolId)} broke`, body: 'Worn out. Craft another' });
    this.bus?.emit('structure:produced', { gained: r.made });
    return r;
  }

  /**
   * MINI-12: a quarry close-up ended with all QUARRY_CRACKS cracks split, the
   * pickaxe `toolId` selected. Gives QUARRY_ROUND (8 stone, 1 each of white,
   * grey, orange and turquoise), wears the pickaxe 12, and rests 3 x
   * secondsPerItem (4:30 at tier 0). A round that is left never calls this.
   * Returns { ok, made, left, tool, toolId, wearLeft } or { ok:false, reason, left? }.
   */
  quarryRound(s, toolId) {
    if (s?.type !== 'quarry') return { ok: false, reason: 'Nothing to work by hand here.' };
    return this.pickaxeRound(s, toolId, { ...QUARRY_ROUND }, { items: QUARRY_CRACKS });
  }

  /**
   * MINI-13: a mine close-up ended with its `items` (3 ids from `HandWork.planItems`,
   * each one of what the mine makes) picked out and the pickaxe `toolId` selected.
   * Gives 1 of each, wears the pickaxe 3, rests 3 x secondsPerItem (5:00 at tier 0), and
   * saves `credit` (the plan's) so the long-run mix is unchanged. Returns as quarryRound.
   */
  mineRound(s, toolId, items, credit = null) {
    if (s?.type !== 'mine') return { ok: false, reason: 'Nothing to work by hand here.' };
    const table = this.handProduces(s);
    if (!Array.isArray(items) || items.length !== SWINGS || !items.every((id) => id in table)) return { ok: false, reason: 'Nothing was picked.' };
    const made = {};
    for (const id of items) made[id] = (made[id] ?? 0) + 1;
    return this.pickaxeRound(s, toolId, made, { items: items.length, credit });
  }

  /**
   * MINI-15: a temple's prayer was finished (3 verses, the hold). Pays one
   * devotion cycle at the temple's level (1, 1, 2, 2, 4) and rests one cycle
   * / 1.5, the time a villager would take. A prayer with no wrong candle
   * (`clean`, LAUNCH-34) pays half as much again, rounded up, for the same
   * rest. Returns { ok, made, left } or { ok:false, reason, left? }.
   */
  prayRound(s, clean = false) {
    if (s?.type !== 'temple') return { ok: false, reason: 'Nothing to work by hand here.' };
    const n = this.handProduces(s).devotion ?? 0;
    if (!(n > 0)) return { ok: false, reason: 'It makes nothing yet.' };
    const r = this.handWork.finishMade(s, { devotion: prayerPays(n, clean) }, { items: n });
    if (r.ok) this.bus?.emit('structure:produced', { gained: r.made });
    return r;
  }

  /** WORK-1: whether the old-world grace is still running. */
  get workGrace() {
    return this.workGraceUntil != null && this.days < this.workGraceUntil;
  }

  /**
   * WORK-1: the ids of the buildings with a villager at work, or null while
   * every building runs (a sandbox, or the grace for old worlds).
   */
  workedIds() {
    if (this.sandbox || this.workGrace) return null;
    return this.settlers.staffedIds();
  }

  /** The grace's one notice when it is first seen, and its end. */
  workGraceStep() {
    if (this.workGraceUntil == null) return;
    if (this.days >= this.workGraceUntil) {
      this.workGraceUntil = null;
      this.bus?.emit('toast', { kind: 'xp', title: 'Buildings need workers now', body: 'The grace is over. A building makes goods only while a villager works there.', duration: 12000 });
    } else if (!this.workGraceTold) {
      this.workGraceTold = true;
      this.bus?.emit('toast', { kind: 'xp', title: 'Buildings will need workers', body: `From now on a building makes goods only while a villager works there. For ${WORK_GRACE_DAYS} game days yours still run on their own. Build a Work Hall and houses so villagers move in.`, duration: 15000 });
    }
  }

  /**
   * The game put away — another app, the phone locked, the tab hidden: the
   * buildings' clocks stop until it's back (asked for directly: "game closed
   * no production"). Game calls these on the page's visibility.
   */
  pauseClock(now = Date.now()) {
    this.awaySince ??= now;
  }

  resumeClock(now = Date.now()) {
    if (this.awaySince == null) return;
    this.structures.skipAway(now - this.awaySince, { now });
    this.jobs.owe(now - this.awaySince);
    this.awaySince = null;
    this.lastCollect = now;
  }

  /** What the Sky Kingdom takes of what your buildings make: on the Stone path, after a lost attack, until it falls. */
  skyTaxRate() {
    if (this.sandbox || this.ring !== 'black') return 0;
    return this.skyWar.taxRate(this.skyFallen);
  }

  /** Adds up what the last payout lost to the Sky Kingdom. */
  countTaxes() {
    for (const n of Object.values(this.structures.lastTaxed ?? {})) this.skyWar.taxed += n;
  }

  /**
   * An attack on the Sky Kingdom lost: the tax goes up a step, and the
   * Stone King makes up some of the warriors lost in it. Returns what
   * SkyWar.lose says, or null if there was no attack on.
   */
  loseSkyAttack() {
    const r = this.skyWar.lose(this.army.active ? this.army.total : 0);
    if (!r) return null;
    if (this.army.sworn && r.replaced) this.army.total = Math.min(ARMY_SIZE, this.army.total + r.replaced);
    return r;
  }

  /**
   * A story moment, the first time it comes up in this world: its words, or
   * null if it's been told already (or there's no story here — a sandbox).
   */
  moment(id) {
    if (this.sandbox || !MOMENTS[id] || this.moments.includes(id)) return null;
    this.moments.push(id);
    return MOMENTS[id];
  }

  // ---- quests (config/quests.js) ----

  /** Counts a quest can ask about: 'hunt' (an animal), 'trade', 'evolve'. */
  note(kind, what = null) {
    if (kind in this.tally) this.tally[kind] += 1;
    if (kind === 'hunt' && what) this.huntedKinds.add(what);
  }

  /**
   * Every quest open to you now, with where it stands: { quest, done, ready,
   * progress: [{ label, have, need }] }. Opens a quest (its counts start from
   * here) the first time it's asked about at its age. None in a sandbox.
   */
  questBoard() {
    if (this.sandbox) return [];
    return QUESTS.filter((q) => q.age <= this.age).map((q) => {
      // Age 1's are open from the world's first moment, so they count from zero.
      const st = this.quests[q.id] ?? (this.quests[q.id] = { since: q.age === 1 ? { hunt: 0, trade: 0, evolve: 0 } : { ...this.tally }, done: false });
      const progress = this.questProgress(q, st);
      return { quest: q, done: st.done, ready: !st.done && progress.every((p) => p.have >= p.need), progress };
    });
  }

  questProgress(q, st) {
    const n = q.needs;
    if (n.deliver) {
      return Object.entries(n.deliver).map(([id, need]) => ({ label: itemName(id), item: id, have: Math.min(need, this.inventory.countOf(id)), need }));
    }
    if (n.claim) {
      const name = STRUCTURES_BY_ID.get(n.claim)?.name ?? n.claim;
      return [{ label: `Claim ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}`, have: this.structures.list().some((s) => s.type === n.claim && s.valid) ? 1 : 0, need: 1 }];
    }
    for (const [kind, words] of [['hunt', 'Animals hunted'], ['trade', 'Things bought'], ['evolve', 'Buildings evolved']]) {
      if (n[kind]) return [{ label: words, have: Math.min(n[kind], this.tally[kind] - (st.since[kind] ?? this.tally[kind])), need: n[kind] }];
    }
    if (n.find) {
      return [{ label: `Find ${FIND_WORDS[n.find] ?? n.find}`, have: this.foundPlaces().some((p) => p.kind === n.find) ? 1 : 0, need: 1 }];
    }
    return [];
  }

  /**
   * Hands a quest in: what it asked for out of your bag, its reward in. All
   * or nothing — a bag too full for the reward gives everything back and
   * says so, rather than eating either. Returns { ok, reason | quest }.
   */
  handInQuest(id) {
    const row = this.questBoard().find((r) => r.quest.id === id);
    if (!row) return { ok: false, reason: 'That quest isn\'t open.' };
    if (row.done) return { ok: false, reason: 'Already handed in.' };
    if (!row.ready) return { ok: false, reason: 'Not done yet.' };
    const q = row.quest;
    const asked = q.needs.deliver ?? {};
    if (!this.inventory.spend(asked)) return { ok: false, reason: 'Your bag changed — try again.' };
    const gives = q.reward.items ?? {};
    const fits = Object.entries(gives).every(([item, n]) => this.inventory.roomFor(item, n) >= n);
    if (!fits) {
      for (const [item, n] of Object.entries(asked)) this.inventory.add(item, n);
      return { ok: false, reason: 'Your bag is full — make room for the reward first.' };
    }
    for (const [item, n] of Object.entries(gives)) this.inventory.add(item, n);
    this.quests[id].done = true;
    this.bus?.emit('duilt:quest', { quest: q });
    return { ok: true, quest: q };
  }

  /**
   * The traders living in your markets (batch: "the trader ... a goblin
   * looking creature ... to start the market only has one trader, but
   * evolving it will lead to have more. As residents of the city"): one per
   * level of each market, standing about inside it. Worked out from the
   * market rather than saved — a market's level is who lives there — and
   * kept between frames so they stay where they stood.
   */
  marketTraders() {
    const cache = this._traders ?? (this._traders = new Map());
    const out = [];
    for (const s of this.structures.list()) {
      if (s.type !== 'market' || !s.valid) continue;
      const r = s.region;
      const key = `${s.tier ?? 0}:${r.minX},${r.minY},${r.minZ},${r.maxX},${r.maxY},${r.maxZ}`;
      let entry = cache.get(s.id);
      if (!entry || entry.key !== key) {
        entry = { key, people: this.placeTraders(s, tradersFor(s.tier ?? 0)) };
        cache.set(s.id, entry);
      }
      out.push(...entry.people);
    }
    return out;
  }

  /**
   * Spots to stand on inside a market, a couple of blocks apart: on a whole
   * floor block (not a counter), under the roof before out in the yard, and
   * nearest the middle first. A rug is somewhere to stand, too.
   */
  placeTraders(s, traders) {
    const r = s.region, w = this.world;
    const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
    const shape = (id) => BLOCKS_BY_ID.get(id)?.shape;
    const free = (id) => isClear(id) || shape(id) === 'rug';
    const ground = (id) => id !== AIR && id !== 11 && id !== 45 && !shape(id);
    const roofed = (x, y, z) => {
      for (let dy = 2; dy <= 6; dy++) if (w.getBlock(x, y + dy, z) !== AIR) return true;
      return false;
    };
    const spotsAt = [];
    for (let x = r.minX; x <= r.maxX; x++) {
      for (let z = r.minZ; z <= r.maxZ; z++) {
        // The ground floor only: never up on a ceiling, or on the roof.
        for (let y = r.minY; y <= Math.min(r.maxY, r.minY + 2); y++) {
          if (ground(w.getBlock(x, y - 1, z)) && free(w.getBlock(x, y, z)) && free(w.getBlock(x, y + 1, z))) {
            spotsAt.push({ x, y, z, inside: roofed(x, y, z), d: Math.hypot(x - cx, z - cz) });
            break;
          }
        }
      }
    }
    spotsAt.sort((a, b) => (b.inside - a.inside) || (a.d - b.d));
    const spots = [];
    for (const c of spotsAt) {
      if (spots.length >= traders.length) break;
      if (spots.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 2.5)) continue;
      spots.push(c);
    }
    return traders.slice(0, spots.length).map((t, i) => ({
      kind: 'trader',
      trader: t.id,
      name: t.name,
      x: spots[i].x + 0.5, y: spots[i].y, z: spots[i].z + 0.5,
      colour: t.coat,
      helm: t.cap,
      skin: GOBLIN_SKIN,
      facing: 0,
      marketId: s.id,
    }));
  }

  /**
   * Buys goods number `index` from a trader, for coins. Returns { ok, reason }
   * — and says what is short, the same as the bench does.
   */
  buyFrom(traderId, index) {
    const t = TRADERS_BY_ID.get(traderId);
    // Today's stall, its rare shelf included — as DuiltUI.showTrader draws it.
    const g = goodsFor(t, { day: this.days, age: this.sandbox ? Infinity : this.age })[index];
    if (!g) return { ok: false, reason: 'They have nothing like that.' };
    const [id, n, price] = g;
    const pays = t.currency ?? 'coin', have = this.inventory.countOf(pays); // PAST-2: Iris takes amber
    if (!this.sandbox && have < price) return { ok: false, reason: pays === 'amber' ? `Needs ${price - have} more amber.` : `Needs ${price - have} more coin${price - have === 1 ? '' : 's'}.` };
    if (this.inventory.roomFor(id, n) < n) return { ok: false, reason: 'Your bag is full — nowhere to put it.' };
    if (!this.sandbox) this.inventory.remove(pays, price);
    this.inventory.add(id, n);
    this.tally.trade += 1;
    this.tradedWith.add(traderId);
    this.bus?.emit('duilt:bought', { trader: traderId, itemId: id, count: n, price });
    return { ok: true, id, n, price, name: itemName(id) };
  }

  // ---- selling (PLAY-22/23) ----

  /** Coins a trader can still pay out today. One purse per trader across all markets; it refills when the game day turns. */
  purseLeft(traderId) {
    const day = Math.floor(this.days ?? 0);
    if (!this.purses || this.purses.day !== day) this.purses = { day, spent: {} };
    return Math.max(0, PURSE - (this.purses.spent[traderId] ?? 0));
  }

  /** Stock of an item in the bag and in every storehouse (broken ones too, as the storage controller reads them). */
  sellStock(itemId, { bag = true, stores = true } = {}) {
    let n = bag ? this.inventory.countOf(itemId) : 0;
    if (stores) for (const s of this.structures.structures) if (s.store) n += s.store.countOf(itemId);
    return n;
  }

  /** Takes exactly `n` of an item out of the storehouses, or nothing; returns `n` or 0. Not for tools. */
  takeFromStoresExact(itemId, n) {
    if (!(n > 0) || isTool(itemId)) return 0;
    const holders = this.structures.structures.filter((s) => s.store && s.store.countOf(itemId) > 0);
    if (holders.reduce((t, s) => t + s.store.countOf(itemId), 0) < n) return 0;
    let left = n;
    for (const s of holders) {
      if (left <= 0) break;
      left -= s.store.remove(itemId, Math.min(left, s.store.countOf(itemId)));
    }
    return n;
  }

  /** Puts coins somewhere: the bag if they fit, else the storehouses (then what room the bag has). All or nothing. */
  giveCoins(coins) {
    if (coins <= 0) return true;
    if (this.inventory.roomFor('coin', coins) >= coins) { this.inventory.add('coin', coins); return true; }
    return this.structures.deliver({ coin: coins });
  }

  /**
   * The core of every sale, hand or order: sells whole lots of an item to a
   * trader, up to what the source has and the purse covers.
   *   take: { count(), remove(n) -> () => undo }  where the goods come from
   *   room: (coins) => boolean                    false stops the sale before it starts (optional)
   * Coins go to the bag first, then the storehouses; if neither can hold
   * them, the goods go back. Returns { ok, n, coins, lots, short, reason }.
   */
  sellLots(traderId, itemId, lots, { take, room } = {}) {
    const t = TRADERS_BY_ID.get(traderId);
    const price = sellPrice(itemId);
    if (this.sandbox || this.inventory.endless) return { ok: false, n: 0, coins: 0, lots: 0, short: null, reason: 'Nothing to sell in Creative.' };
    if (!t || !price || !buysFor(t).some((r) => r[0] === itemId)) return { ok: false, n: 0, coins: 0, lots: 0, short: null, reason: `${t?.name ?? 'They'} do${t ? 'es' : ''} not buy that.` };
    const { lot, coins: per } = price;
    const have = take.count();
    const left = this.purseLeft(traderId);
    const byStock = Math.floor(have / lot);
    const byPurse = Math.floor(left / per);
    const want = Math.max(0, Math.floor(lots));
    if (byStock < 1) {
      const need = lot - have;
      return { ok: false, n: 0, coins: 0, lots: 0, short: 'stock', reason: `Needs ${need} more ${itemName(itemId).toLowerCase()} for a lot.` };
    }
    if (byPurse < 1) return { ok: false, n: 0, coins: 0, lots: 0, short: 'purse', reason: `${t.name} has no more coins today. Back tomorrow.` };
    const sold = Math.min(want, byStock, byPurse);
    if (sold < 1) return { ok: false, n: 0, coins: 0, lots: 0, short: null, reason: 'Nothing to sell.' };
    const short = sold < want ? (byPurse <= byStock ? 'purse' : 'stock') : null;
    const n = sold * lot, coins = sold * per;
    if (room && !room(coins)) return { ok: false, n: 0, coins: 0, lots: 0, short: 'room', reason: 'Nowhere to put the coins.' };
    const undo = take.remove(n);
    if (!undo) return { ok: false, n: 0, coins: 0, lots: 0, short: 'stock', reason: 'The goods are gone.' };
    if (!this.giveCoins(coins)) {
      undo();
      return { ok: false, n: 0, coins: 0, lots: 0, short: 'room', reason: 'Your bag and storehouses are full. Nowhere to put the coins.' };
    }
    this.purses.spent[traderId] = (this.purses.spent[traderId] ?? 0) + coins;
    this.tally.trade += 1;
    this.tradedWith.add(traderId);
    this.bus?.emit('duilt:sold', { trader: traderId, itemId, count: n, coins });
    const reason = short === 'purse' ? `${t.name} ran out of coins today.` : short === 'stock' ? 'Sold what there was.' : null;
    return { ok: true, n, coins, lots: sold, short, reason };
  }

  /**
   * Sells to a trader by hand, `lots` lots of an item, from the bag and then
   * the storehouses the storage controller reaches. A worn tool or armour
   * piece sells one at a time, the least worn first, for less as it wears.
   * Returns { ok, n, coins, lots, reason }, with the item's name in `name`.
   */
  sellTo(traderId, itemId, lots = 1) {
    const base = { name: itemName(itemId) };
    if (ITEMS_BY_ID.get(itemId)?.durability) return { ...base, ...this.sellWorn(traderId, itemId, lots) };
    const bag = this.inventory;
    const source = {
      count: () => this.sellStock(itemId),
      remove: (n) => {
        const fromBag = Math.min(bag.countOf(itemId), n);
        const fromStores = n - fromBag;
        if (fromStores > 0 && this.sellStock(itemId, { bag: false }) < fromStores) return null;
        if (fromBag) bag.remove(itemId, fromBag);
        if (fromStores && !this.takeFromStoresExact(itemId, fromStores)) { bag.add(itemId, fromBag); return null; }
        return () => {
          // Back to where it came from: the bag first, the rest on the shelves.
          let rest = bag.add(itemId, n);
          if (rest) this.structures.deliver({ [itemId]: rest });
        };
      },
    };
    return { ...base, ...this.sellLots(traderId, itemId, lots, { take: source }) };
  }

  /** Tools and armour: each piece for what its wear leaves of the price. */
  sellWorn(traderId, itemId, lots) {
    const t = TRADERS_BY_ID.get(traderId);
    const price = sellPrice(itemId);
    const fail = (reason, short = null) => ({ ok: false, n: 0, coins: 0, lots: 0, short, reason });
    if (this.sandbox || this.inventory.endless) return fail('Nothing to sell in Creative.');
    if (!t || !price || !buysFor(t).some((r) => r[0] === itemId)) return fail(`${t?.name ?? 'They'} do${t ? 'es' : ''} not buy that.`);
    const pieces = [];
    const add = (inv) => inv.slots.forEach((sl, i) => {
      if (sl?.id === itemId) pieces.push({ inv, i, coins: wornCoins(itemId, price.coins, sl.wear ?? 0), wear: sl.wear ?? 0 });
    });
    add(this.inventory);
    for (const s of this.structures.structures) if (s.store) add(s.store);
    pieces.sort((a, b) => b.coins - a.coins);
    const worth = pieces.filter((p) => p.coins >= 1);
    if (!worth.length) return fail(pieces.length ? 'Too worn to sell.' : `Needs 1 ${itemName(itemId).toLowerCase()}.`, 'stock');
    let left = this.purseLeft(traderId);
    if (left < worth[0].coins) return fail(`${t.name} has no more coins today. Back tomorrow.`, 'purse');
    const done = [];
    let coins = 0;
    for (const p of worth) {
      if (done.length >= Math.max(1, Math.floor(lots))) break;
      if (p.coins > left) continue;
      done.push(p); left -= p.coins; coins += p.coins;
    }
    const kept = done.map((p) => ({ ...p, slot: p.inv.slots[p.i] }));
    for (const p of kept) p.inv.slots[p.i] = null;
    for (const p of kept) p.inv.changed();
    if (!this.giveCoins(coins)) {
      for (const p of kept) { p.inv.slots[p.i] = p.slot; p.inv.changed(); }
      return fail('Your bag and storehouses are full. Nowhere to put the coins.', 'room');
    }
    this.purses.spent[traderId] = (this.purses.spent[traderId] ?? 0) + coins;
    this.tally.trade += 1;
    this.tradedWith.add(traderId);
    this.bus?.emit('duilt:sold', { trader: traderId, itemId, count: done.length, coins });
    const short = done.length < Math.floor(lots) ? 'purse' : null;
    return { ok: true, n: done.length, coins, lots: done.length, short, reason: short ? `${t.name} ran out of coins today.` : null };
  }

  // ---- standing sell orders (PLAY-23) ----

  /** The market structure with this id, or null. */
  marketOf(marketId) {
    const s = this.structures.list().find((x) => x.id === marketId);
    return s?.type === 'market' ? s : null;
  }

  /** A market's standing orders, in id order, for the panel. */
  sellOrders(marketId) {
    return [...(this.marketOf(marketId)?.orders ?? [])].sort((a, b) => a.id - b.id);
  }

  /** The most lots of an item one order can ask for: a full purse. */
  maxOrderLots(itemId) {
    const p = sellPrice(itemId);
    return p ? Math.max(0, Math.floor(PURSE / p.coins)) : 0;
  }

  /**
   * Sets a standing order at a market: every `every` (1 or 2) game days, sell
   * `lots` lots of `itemId` to `traderId` out of the storehouses. The first
   * run is `every` days from today. Returns { ok, order, reason }.
   */
  addSellOrder(marketId, traderId, itemId, lots, every) {
    if (this.sandbox || this.inventory.endless) return { ok: false, reason: 'Nothing to sell in Creative.' };
    const m = this.marketOf(marketId);
    if (!m) return { ok: false, reason: 'That is not a market.' };
    const tier = m.tier ?? 0;
    if (!tradersFor(tier).some((t) => t.id === traderId)) return { ok: false, reason: 'That trader does not live at this market yet.' };
    const t = TRADERS_BY_ID.get(traderId);
    if (!buysFor(t).some((r) => r[0] === itemId) || ITEMS_BY_ID.get(itemId)?.durability) return { ok: false, reason: `${t.name} does not buy that in an order.` };
    if (every !== 1 && every !== 2) return { ok: false, reason: 'Every day or every 2 days.' };
    const cap = this.maxOrderLots(itemId);
    if (!Number.isInteger(lots) || lots < 1 || lots > cap) return { ok: false, reason: `Between 1 and ${cap} lots.` };
    const slots = orderSlots(tier);
    m.orders ??= [];
    if (m.orders.length >= slots) return { ok: false, reason: `All ${slots} order slots are taken. Evolve the market for more.` };
    m.nextOrder = Math.max(m.nextOrder ?? 1, ...m.orders.map((o) => o.id + 1));
    const order = { id: m.nextOrder++, trader: traderId, item: itemId, lots, every, next: Math.floor(this.days) + every, last: null };
    m.orders.push(order);
    return { ok: true, order };
  }

  /** Cancels one standing order. */
  cancelSellOrder(marketId, orderId) {
    const m = this.marketOf(marketId);
    const i = m?.orders?.findIndex((o) => o.id === orderId) ?? -1;
    if (i < 0) return false;
    m.orders.splice(i, 1);
    return true;
  }

  /** What the day turn does: once when the whole game day changes. */
  checkMarketDay() {
    const day = Math.floor(this.days ?? 0);
    if (day <= (this.marketDay ?? 0)) return null;
    this.marketDay = day;
    return this.runSellOrders(day);
  }

  /**
   * Runs every standing order that is due on `day`, once each, market by
   * market and order by order. The purse refills first. Goods come from the
   * storehouses only; coins go to the bag, then the storehouses. Sells the
   * whole lots it can. Returns { sold: [{ marketId, trader, item, n, coins, short }] }.
   */
  runSellOrders(day) {
    const sold = [];
    if (this.sandbox || this.inventory.endless) return { sold };
    if (this.purses?.day !== day) this.purses = { day, spent: {} };
    for (const m of this.structures.list()) {
      if (m.type !== 'market' || !m.orders?.length) continue;
      for (const o of [...m.orders].sort((a, b) => a.id - b.id)) {
        if (o.next > day) continue;
        o.next = day + o.every;
        const row = { marketId: m.id, trader: o.trader, item: o.item, n: 0, coins: 0, short: null };
        if (!m.valid) row.short = 'broken';
        else if (!tradersFor(m.tier ?? 0).some((t) => t.id === o.trader)) row.short = 'gone';
        else {
          const stores = {
            count: () => this.sellStock(o.item, { bag: false }),
            remove: (n) => (this.takeFromStoresExact(o.item, n)
              ? () => { const left = this.inventory.add(o.item, n); if (left) this.structures.deliver({ [o.item]: left }); }
              : null),
          };
          const r = this.sellLots(o.trader, o.item, o.lots, { take: stores });
          row.n = r.n; row.coins = r.coins;
          row.short = r.ok ? r.short : (r.short ?? 'gone');
        }
        o.last = { day, lots: row.n ? Math.round(row.n / (sellPrice(o.item)?.lot || 1)) : 0, coins: row.coins, short: row.short };
        sold.push(row);
      }
    }
    if (sold.length) {
      const said = sold.filter((r) => r.n > 0).map((r) => `${r.n} ${itemName(r.item).toLowerCase()}`);
      const coins = sold.reduce((n, r) => n + r.coins, 0);
      const short = [...new Set(sold.filter((r) => r.short).map((r) => `${itemName(r.item)} order short.`))];
      const body = [said.length ? `Sold ${said.join(', ')} for ${coins} coin${coins === 1 ? '' : 's'}.` : '', ...short].filter(Boolean).join(' ');
      this.bus?.emit('toast', { kind: 'xp', title: 'Market', body });
      this.bus?.emit('market:sold', { day, sold });
    }
    return { sold };
  }

  /** After a load: drops orders that make no sense now, clamps the rest. */
  validateSellOrders() {
    const day = Math.floor(this.days ?? 0);
    for (const m of this.structures.structures) {
      if (m.type !== 'market') { delete m.orders; delete m.nextOrder; continue; }
      if (!Array.isArray(m.orders)) { delete m.orders; continue; }
      const slots = orderSlots(m.tier ?? 0);
      const seen = new Set();
      m.orders = m.orders.filter((o) => {
        const t = TRADERS_BY_ID.get(o?.trader);
        if (!t || !Number.isInteger(o.id) || seen.has(o.id) || !buysFor(t).some((r) => r[0] === o.item)) return false;
        if (ITEMS_BY_ID.get(o.item)?.durability) return false;
        seen.add(o.id);
        o.every = o.every === 1 ? 1 : 2;
        o.lots = Math.max(1, Math.min(this.maxOrderLots(o.item), Math.floor(Number(o.lots)) || 1));
        o.next = Math.max(day, Number.isFinite(o.next) ? Math.floor(o.next) : day);
        o.last = o.last && typeof o.last === 'object' ? o.last : null;
        return true;
      }).slice(0, slots);
      m.nextOrder = Math.max(Number.isInteger(m.nextOrder) ? m.nextOrder : 1, ...m.orders.map((o) => o.id + 1));
      if (!m.orders.length) { delete m.orders; delete m.nextOrder; }
    }
  }

  // ---- PLAY-11: the Factory ----

  /** Why a building waits for the story's end — the Factory (PLAY-11) — or null. */
  storyRefuses(spec) {
    if (!spec?.afterEnding || this.sandbox || endingFor(this)) return null;
    return 'Finish the war first: win it, or bring down the Sky Kingdom';
  }

  /** Takes every input out of the standing storehouses, or nothing. Returns an undo, or null. */
  takeAllFromStores(inputs) {
    const stores = this.structures.stores().map((x) => x.store);
    for (const [id, n] of Object.entries(inputs)) {
      if (stores.reduce((t, st) => t + st.countOf(id), 0) < n) return null;
    }
    const took = [];
    for (const [id, n] of Object.entries(inputs)) {
      let left = n;
      for (const st of stores) {
        if (left <= 0) break;
        const got = st.remove(id, Math.min(left, st.countOf(id)));
        if (got) took.push([st, id, got]);
        left -= got;
      }
    }
    return () => { for (const [st, id, n] of took) st.add(id, n); };
  }

  /** The Factory structure with this id, or null. */
  factoryOf(id) {
    const s = this.structures.list().find((x) => x.id === id);
    return s?.type === 'factory' ? s : null;
  }

  /** The machine kinds standing inside a structure's region. */
  machinesIn(s) {
    return factoryMachines(inspect(this.world, s.region));
  }

  /** A line for every machine kind inside, in panel order; lines whose machine is gone are dropped. */
  syncFactoryLines(s, present = this.machinesIn(s), now = Date.now()) {
    const had = new Map((s.lines ?? []).map((l) => [l.station, l]));
    s.lines = present.map((st) => had.get(st) ?? { station: st, recipe: null, at: now });
    return s.lines;
  }

  /**
   * The Factory panel's rows: each machine kind inside, its recipe, what it
   * makes a building day, and what it is short of in the storehouses.
   */
  factoryLines(id) {
    const s = this.factoryOf(id);
    if (!s) return null;
    const tier = s.tier ?? 0;
    const lines = this.syncFactoryLines(s);
    const stock = (item) => this.structures.stores().reduce((t, x) => t + x.store.countOf(item), 0);
    return {
      max: maxLines(tier),
      running: lines.filter((l) => l.recipe).length,
      rows: lines.map((l) => {
        const recipe = l.recipe ? RECIPES_BY_ID.get(l.recipe) : null;
        const short = recipe ? Object.entries(recipe.inputs).filter(([item, n]) => stock(item) < n)
          .map(([item, n]) => ({ item, n, have: stock(item) })) : [];
        const others = new Map(lines.filter((o) => o !== l && o.recipe)
          .map((o) => [RECIPES_BY_ID.get(o.recipe)?.output.id, MACHINE_NAMES[o.station] ?? o.station]));
        return {
          station: l.station, name: MACHINE_NAMES[l.station] ?? l.station, recipe: l.recipe,
          daily: recipe ? lineDaily(recipe, tier) : 0, output: recipe?.output.id ?? null,
          short, stalled: !!l.stalled,
          recipes: factoryRecipes(l.station).map((r) => ({
            id: r.id, name: r.name, output: r.output.id, count: r.output.count,
            stocked: Object.entries(r.inputs).every(([item, n]) => stock(item) >= n),
            takenBy: others.get(r.output.id) ?? null,
          })),
        };
      }),
    };
  }

  /** Sets one line's recipe (null turns it off). Returns { ok, reason }. */
  setFactoryLine(id, station, recipeId) {
    const s = this.factoryOf(id);
    if (!s) return { ok: false, reason: 'That is not a factory.' };
    const lines = this.syncFactoryLines(s);
    const line = lines.find((l) => l.station === station);
    if (!line) return { ok: false, reason: `There is no ${MACHINE_NAMES[station] ?? 'such machine'} inside.` };
    if (recipeId == null || recipeId === '') { line.recipe = null; line.waiting = null; line.stalled = false; return { ok: true }; }
    if (!isLineRecipe(station, recipeId)) return { ok: false, reason: `The ${MACHINE_NAMES[station]} line cannot make that.` };
    const out = RECIPES_BY_ID.get(recipeId).output.id;
    const twin = lines.find((l) => l !== line && l.recipe && RECIPES_BY_ID.get(l.recipe)?.output.id === out);
    if (twin) return { ok: false, reason: `The ${MACHINE_NAMES[twin.station]} line makes this.` };
    const max = maxLines(s.tier ?? 0);
    if (!line.recipe && lines.filter((l) => l.recipe).length >= max) return { ok: false, reason: `All ${max} lines are running. Evolve the Factory for more.` };
    if (line.recipe !== recipeId) { line.recipe = recipeId; line.at = Date.now(); line.waiting = null; line.stalled = false; }
    return { ok: true };
  }

  /** Runs every Factory's lines that are due: inputs from the storehouses, output to them, then the bag. */
  runFactories(now = Date.now()) {
    const made = {};
    const capMs = Math.min(8 * 3600_000, 2 * 86400_000 * this.structures.dayScale);
    for (const s of this.structures.list()) {
      if (s.type !== 'factory' || !s.valid || !s.lines?.some((l) => l.recipe)) continue;
      const present = this.machinesIn(s);
      this.syncFactoryLines(s, present, now);
      const r = runLines(s, {
        now, dayScale: this.structures.dayScale, capMs, present,
        take: (inputs) => this.takeAllFromStores(inputs),
        deliver: (out) => this.structures.deliver(out),
      });
      for (const [k, n] of Object.entries(r.made)) made[k] = (made[k] ?? 0) + n;
    }
    if (Object.keys(made).length) this.bus?.emit('structure:produced', { gained: made });
    return made;
  }

  /** After a load: lines only on factories, each with a known machine and a recipe it can run, or off. */
  validateFactoryLines() {
    for (const s of this.structures.structures) {
      if (s.type !== 'factory') { delete s.lines; continue; }
      if (s.lines != null) s.lines = cleanLines(s.lines);
      if (!s.lines?.length) delete s.lines;
    }
  }
  // PLAY-11 end

  /** IMP-33: which wood a forest grows ('oak', 'white' or 'dark'); white and dark from Age 3. */
  setForestWood(id, wood) {
    const s = this.structures.list().find((x) => x.id === id);
    const kind = FOREST_WOODS[wood];
    if (!s || !STRUCTURES_BY_ID.get(s.type)?.woods || !kind) return { ok: false, reason: 'Not a forest.' };
    if (!this.sandbox && this.age < kind.age) return { ok: false, reason: `${kind.name} forests come at Age ${kind.age}.` };
    s.wood = wood;
    return { ok: true };
  }

  /** What a building makes that depends on what's in it: a pen's animals, a farm's crops. */
  producesFor(s) {
    const spec = STRUCTURES_BY_ID.get(s.type);
    if (spec?.fromCrops) return farmProduce(s);
    if (s.type === 'dino_pen') {
      const amber = amberLeft(s, amberFrom(s, this.herd));
      return amber ? { amber } : {};
    }
    return penProduce(s, this.herd);
  }

  /** PAST-1: what the dinosaur pens have just given counts against today's 12. */
  countAmber() {
    for (const s of this.structures.list()) {
      const n = s.type === 'dino_pen' ? this.structures.lastMade?.[s.id] : 0;
      if (n > 0) noteAmber(s, n);
    }
  }

  /**
   * Pays for one compost: 1 Compost if the bag has one, else 2 Rotten Food
   * (FOOD-1). Returns whether it was paid.
   */
  payCompost() {
    if (this.inventory.remove('compost', 1)) return true;
    if (this.inventory.countOf('rotten_food') >= 2) return this.inventory.remove('rotten_food', 2) === 2;
    return false;
  }

  /** Apply one compost to a tracked, unripe crop. */
  compostCrop(x, y, z) {
    const planted = this.crops.planted.get(`${x},${y},${z}`);
    if (!planted) return { ok: false, reason: 'There is no growing crop here.' };
    if (Crops.stageAt(planted.at, Date.now()) >= RIPE) return { ok: false, reason: 'That crop is already ripe.' };
    if (!this.inventory.endless && !this.payCompost()) return { ok: false, reason: 'You have no compost or Rotten Food.' };
    this.crops.compost(x, y, z);
    return { ok: true };
  }

  /** FISH-2: one Bone Meal on what grows at (x, y, z): { ok, body, changes } or a reason. A tree or a plant shows it at the game's next look at them. */
  feedBones(world, x, y, z) {
    const today = this.days, crop = this.crops.planted.get(`${x},${y},${z}`), tree = this.saplings.get(x, y, z);
    const base = this.fruitPlants.baseOf(world, x, y, z), plant = base && this.fruitPlants.get(base.x, base.y, base.z);
    if (!crop && !tree && !plant) return null;
    if (crop && Crops.stageAt(crop.at, Date.now()) >= RIPE) return { ok: false, reason: 'That crop is already ripe.' };
    if (plant && this.fruitPlants.ripeOn(plant, today)) return { ok: false, reason: 'It has fruit on it already.' };
    if (!this.inventory.endless && !this.inventory.remove('bone_meal', 1)) return { ok: false, reason: 'You have no Bone Meal.' };
    if (crop) { this.crops.compost(x, y, z); return { ok: true, body: 'The crop is a stage further on', changes: this.crops.grow(world) }; }
    if (tree) { tree.at -= 1; return { ok: true, body: 'The young tree is a day further on', changes: [] }; }
    plant.at -= 1; if (plant.pickedAt != null) plant.pickedAt -= 1;
    return { ok: true, body: 'The plant is a day further on', changes: [] };
  }

  /** Add one compost to a farm, advancing each of its growing crops a stage. */
  compostFarm(s) {
    if (!s?.valid || !STRUCTURES_BY_ID.get(s.type)?.fromCrops) return { ok: false, reason: 'That is not a working farm.' };
    const now = Date.now();
    const hasGrowingCrops = [...this.crops.planted.values()].some((crop) => crop.farm === s.id && Crops.stageAt(crop.at, now) < RIPE);
    if (!hasGrowingCrops) return { ok: false, reason: 'This farm has no growing crops to compost.' };
    if (!this.inventory.endless && !this.payCompost()) return { ok: false, reason: 'You have no compost or Rotten Food.' };
    const count = this.crops.compostFarm(s.id, now);
    return { ok: true, count };
  }

  /**
   * Puts one seed into a farm (backlog batch 2): "put in one seed per crop
   * you want, up to 4 crops". A carrot seed in means carrots — and carrot
   * seeds — out. Takes the seed from your bag. Returns { ok, reason }.
   */
  sowFarm(s, kind) {
    const seeds = s.seeds ?? (s.seeds = []);
    if (!CROPS_BY_KIND.has(kind)) return { ok: false, reason: 'That isn\'t a crop' };
    if (seeds.includes(kind)) return { ok: false, reason: `It's already growing ${CROPS_BY_KIND.get(kind).name.toLowerCase()}` };
    const room = farmSeedSlots(s);
    if (seeds.length >= room) return { ok: false, reason: `This farm grows ${room} crops at most — take one out, or evolve it for another` };
    const id = `seeds_${kind}`;
    if (!this.inventory.endless && !this.inventory.remove(id, 1)) return { ok: false, reason: `You have no ${itemName(id).toLowerCase()}` };
    seeds.push(kind);
    this.bus?.emit('structure:sown', { structure: s, kind });
    return { ok: true };
  }

  /**
   * Every farm's crops, out in its soil (batch 3, #13): what's put in it
   * sown on its bare farmland, cut and resown when it pays out, pulled up
   * when it's taken out. Returns the cells changed. See Crops.tendFarm.
   */
  tendFarms(world = this.world, now = Date.now()) {
    const changes = [];
    for (const s of this.structures.structures) {
      if (!s.valid || !STRUCTURES_BY_ID.get(s.type)?.fromCrops) continue;
      changes.push(...tendFarm(world, this.crops, s, now));
    }
    return changes;
  }

  /**
   * Trains one soldier at a barracks, or a spear guard at a Garrison:
   * `unitId` comes from config/soldiers.js. Their food and
   * gear come out of your bag now; they join in TRAIN_DAYS, after anyone
   * already in line. A barracks holds as many as its level allows
   * (`soldierCap`: 10, 20, 40). Returns { ok, reason }.
   */
  trainSoldier(s, unitId) {
    const unit = UNITS_BY_ID.get(unitId);
    if (!unit) return { ok: false, reason: 'Nobody trains as that' };
    if (!['barracks', 'military'].includes(s?.type) || !s.valid) return { ok: false, reason: 'Only a standing barracks or Garrison trains soldiers' };
    if (s.type === 'military' && unitId !== 'shield_guard') return { ok: false, reason: 'A Garrison trains spear guards' };
    const t = this.defenders.barracks(s.id);
    const cap = Math.min(MAX_SOLDIERS, soldierCap(s));
    const room = cap - t.roster.length - t.queue.length - this.defenders.awayCount(s.id);  // PLAY-12: a company on the march keeps its bunks
    if (room <= 0) {
      const next = SOLDIER_CAPS[(s.tier ?? 0) + 1];
      return { ok: false, reason: `Full — ${cap} soldiers at most here${next ? `. Evolve it to hold ${next}` : ''}` };
    }
    const cost = unitCost(unit, this.inventory, this.research);  // PLAY-12: researched gear
    if (!cost.ok) return { ok: false, reason: `Needs ${cost.short.join(', ')}` };
    payForUnit(unit, this.inventory, this.research);
    this.defenders.order(s.id, unitId, this.days);
    this.bus?.emit('duilt:training', { structure: s, unit: unitId });
    return { ok: true, unit };
  }

  // --- PLAY-12 (docs/design/play-12.md): the War Hall and the march ----------

  /** A company's name: its building's name and number, "Barracks 1", "Garrison 2". */
  companyName(s) {
    const same = this.structures.list().filter((x) => x.type === s.type && (x.valid || x.id === s.id));
    const n = Math.max(0, same.findIndex((x) => x.id === s.id)) + 1;
    return `${s.type === 'military' ? 'Garrison' : 'Barracks'} ${n}`;
  }

  /** Every barracks and Garrison standing, in building order: the companies. */
  companies() {
    return this.structures.list().filter((x) => ['barracks', 'military'].includes(x.type) && x.valid);
  }

  /** Whether a War Hall stands. */
  hasWarHall() {
    return this.structures.list().some((x) => x.type === 'war_hall' && x.valid);
  }

  /** A rival city's name, or "Rival N" where the land is not loaded. */
  rivalName(id) {
    try { return rivalSites(this.world.gen)[id]?.name ?? `Rival ${id + 1}`; } catch { return `Rival ${id + 1}`; }
  }

  /**
   * What a march of building `s` on rival `rivalId` would come to now:
   * { ours, theirs, guards, forecast } — or null where there is no such rival.
   */
  marchForecast(s, rivalId) {
    const r = this.battle?.list[rivalId];
    if (!r) return null;
    const units = this.defenders.barracks(s.id).roster;
    const hungry = Math.min(units.length, this.defenders.hungry);
    const guards = this.battle.garrison(r);
    const ours = companyPower(units, this.research, hungry), theirs = cityPower(guards);
    return { ours, theirs, guards, forecast: forecast(ours, theirs, units.length) };
  }

  /**
   * The March order: building `s`'s whole company leaves for rival
   * `rivalId`'s city. Refused with a reason where it cannot go: no War Hall,
   * not a Battle world, one company already out, nobody to send, the city
   * already fallen. They fight when they arrive (tickMarches).
   */
  marchCompany(s, rivalId) {
    const refuse = (reason) => ({ ok: false, reason });
    if (!this.hasWarHall()) return refuse('Raise a War Hall first: it plans the marches');
    if (!this.battle) return refuse('Marches go to rival cities, and only a Battle world has them');
    if (!['barracks', 'military'].includes(s?.type) || !s.valid) return refuse('Only a standing barracks or Garrison sends a company');
    if (this.defenders.marches.length) return refuse('A company is already out: one march at a time');
    if (!this.defenders.barracks(s.id).roster.length) return refuse('Nobody here to send');
    const r = this.battle.list[rivalId];
    if (!r) return refuse('No such rival');
    if (this.battle.fallen(r, this.days)) return refuse(`${this.rivalName(rivalId)}'s city is yours until day ${Math.ceil(r.fallenUntil)}`);
    const m = this.defenders.march(s.id, rivalId, this.days, MARCH_DAYS);
    if (!m) return refuse('Nobody here to send');
    const reg = s.region;
    if (reg) m.at = { x: (reg.minX + reg.maxX) / 2, z: (reg.minZ + reg.maxZ) / 2 };
    this.bus?.emit('march:started', { of: m.of, company: this.companyName(s), rival: rivalId, rivalName: this.rivalName(rivalId), count: m.units.length, arrives: m.arrives });
    return { ok: true, march: m };
  }

  /** The battle, worked out by numbers when a company reaches the city. Sets the march's result. */
  fightMarch(m) {
    const r = this.battle?.list[m.rival];
    const s = this.structures.list().find((x) => String(x.id) === m.of);
    const company = s ? this.companyName(s) : 'The company';
    const rivalName = this.rivalName(m.rival);
    // The city fell to somebody else while they walked: they turn round.
    if (!r || this.battle.fallen(r, this.days)) {
      m.result = { won: false, lost: [], gold: 0, refused: true };
      this.bus?.emit('march:fought', { of: m.of, company, rivalName, won: false, refused: true, lost: 0, gold: 0 });
      return m.result;
    }
    const hungry = Math.min(m.units.length, this.defenders.hungry);
    const ours = companyPower(m.units, this.research, hungry), theirs = cityPower(this.battle.garrison(r));
    const out = resolveMarch(ours, theirs, m.units, this.research);
    let gold = 0;
    if (out.won) {
      gold = this.battle.conquer(r, this.days);
      this.collect({ gold });
    } else {
      r.strength = Math.min(RIVAL_MAX, r.strength + RIVAL_WON);
    }
    m.result = { won: out.won, lost: out.lost, gold, refused: false };
    m.units = survivors(m.units, out.lost);
    this.bus?.emit('march:fought', { of: m.of, company, rivalName, won: out.won, refused: false, lost: out.lost.length, gold, left: m.units.length });
    return m.result;
  }

  /**
   * A company back from the march. Its own building takes it; with that
   * broken or unclaimed, the survivors join the nearest barracks or
   * Garrison with room, and any that fit nowhere are lost.
   */
  marchHome(m) {
    const posts = this.companies();
    const own = posts.find((x) => String(x.id) === m.of);
    const company = own ? this.companyName(own) : 'The company';
    let left = m.units, placed = 0, to = own ?? null;
    if (own) {
      placed = this.defenders.bringHome(own.id, left, soldierCap(own));
      left = left.slice(placed);
    }
    if (left.length) {
      const dist = (x) => (m.at && x.region ? Math.hypot((x.region.minX + x.region.maxX) / 2 - m.at.x, (x.region.minZ + x.region.maxZ) / 2 - m.at.z) : 0);
      for (const x of posts.filter((p) => p !== own).sort((a, b) => dist(a) - dist(b))) {
        if (!left.length) break;
        const put = this.defenders.bringHome(x.id, left, soldierCap(x));
        if (put) { to ??= x; placed += put; left = left.slice(put); }
      }
    }
    this.bus?.emit('march:home', { of: m.of, company, placed, lost: left.length, to: to ? this.companyName(to) : null });
    return { placed, lost: left.length };
  }

  /** Moves the marches on: arrivals fight, homecomers go back to their posts. Called every frame. */
  tickMarches() {
    if (!this.defenders.marches.length) return;
    const { arrivals, homecomings } = this.defenders.tickMarches(this.days);
    for (const m of arrivals) this.fightMarch(m);
    for (const m of homecomings) this.marchHome(m);
  }
  // --- end PLAY-12 ---

  /** Takes a crop back out of a farm: it stops growing there, and its seed comes back. */
  unsowFarm(s, kind) {
    const seeds = s.seeds ?? [];
    const i = seeds.indexOf(kind);
    if (i < 0) return { ok: false, reason: 'It isn\'t growing that' };
    seeds.splice(i, 1);
    if (!this.inventory.endless) this.inventory.add(`seeds_${kind}`, 1);
    this.bus?.emit('structure:sown', { structure: s, kind });
    return { ok: true };
  }

  /**
   * LAUNCH-39: this Age's event if it is due, else null. Never in Creative. One you
   * said yes to without the things for it waits until you carry them: the feast used
   * to come back every three minutes to somebody with no food.
   */
  ageEventDue() {
    if (this.sandbox) return null;
    const event = this.ageEvents.next(this.age, this.days);
    return event && this.ageEvents.unpaid && !this.canAnswer(event.yes) ? null : event;
  }

  /** Whether you can pay for an answer ({ cost }) to an event. */
  canAnswer(choice) {
    return !!billFor(choice?.cost, this.inventory);
  }

  /**
   * An event answered with `choice` (its `yes` or `no`, or null for a storm
   * with neither): the cost goes, what it gives comes. { ok, gained } or
   * { ok: false, reason } with nothing changed.
   */
  answerAgeEvent(event, choice) {
    const bill = billFor(choice?.cost, this.inventory);
    if (!bill) return { ok: false, reason: 'You don\'t have that with you.' };
    this.inventory.spend(bill);
    const gained = choice?.gives ? this.collect(choice.gives) : {};
    if (choice?.mood) for (const p of this.settlers.people) if (Number.isFinite(p.mood)) p.mood = Math.min(100, p.mood + choice.mood);
    if (event.crops) for (const c of this.crops.planted.values()) this.crops.compost(c.x, c.y, c.z);
    this.ageEvents.finish(event.id);
    this.bus?.emit('duilt:ageEvent', { event, choice, gained });
    return { ok: true, gained };
  }

  /** The numbers of this world's difficulty. */
  get hardness() {
    return difficulty(this.difficulty);
  }

  // ---- health ----

  /**
   * Hurts you, unless this is a sandbox — nothing hurts in Creative. Returns
   * what was taken, in half-hearts.
   */
  hurt(amount, cause, opts) {
    if (this.sandbox) return 0;
    if (DODGE_CAUSES.has(cause) && this.dodging()) return 0;
    if (FOE_CAUSES.has(cause) && amount > 0) amount = Math.max(1, Math.round(amount * this.hardness.blows));
    if (HIT_CAUSES.has(cause)) amount = this.warded(this.absorb(amount));
    return this.health.hurt(amount, cause, opts);
  }

  /** Your Runes of the Wall (END-3): what is left of a part of a half heart comes off a later blow. */
  warded(amount) {
    const share = this.depths.power('ward');
    if (!share || amount <= 1) return amount;
    this.wardLeft = (this.wardLeft ?? 0) + amount * share;
    const off = Math.min(amount - 1, Math.floor(this.wardLeft));
    this.wardLeft -= off;
    return amount - off;
  }

  /** You have one more rune: a new heart comes full. */
  runesChanged() {
    const more = this.depths.power('heart') - this.health.extra;
    this.health.extra += more;
    if (more > 0) this.health.heal(more);
  }

  // ---- armour (Phase 7b) ----

  /** How many points of armour you have on. */
  armour() {
    let n = 0;
    for (const k of WEAR_SLOTS) n += ITEMS_BY_ID.get(this.worn[k]?.id)?.armour ?? 0;
    return n;
  }

  /**
   * A blow, through what you're wearing: smaller by your armour, and every
   * piece that took it a little more worn. A piece worn through falls apart.
   */
  absorb(amount) {
    // A shield in the left hand (IMP-23) turns a whole blow aside `block` of
    // the time; the blow still wears it.
    const shield = this.worn.offhand;
    const shieldSpec = ITEMS_BY_ID.get(shield?.id);
    if (shieldSpec?.block && (this.rand ?? Math.random)() < shieldSpec.block) {
      this.wearShield();
      this.bus?.emit('shield:blocked', { id: shieldSpec.id });
      return 0;
    }
    const points = this.armour();
    if (!points) return amount;
    for (const k of WEAR_SLOTS) {
      const piece = this.worn[k];
      const spec = ITEMS_BY_ID.get(piece?.id);
      if (!spec?.armour) continue;
      piece.wear += 1;
      if (piece.wear >= spec.durability) {
        this.worn[k] = null;
        this.bus?.emit('toast', { kind: 'xp', title: `${spec.name} fell apart`, body: 'Worn through — make another' });
      }
    }
    this.inventory.changed();
    return throughArmour(amount, points);
  }

  /** The shield on your arm took a blow: a little more worn, and gone when it is worn through. */
  wearShield() {
    const shield = this.worn.offhand, spec = ITEMS_BY_ID.get(shield?.id);
    if (!spec?.block) return;
    shield.wear += 1;
    if (shield.wear >= spec.durability) {
      this.worn.offhand = null;
      this.bus?.emit('toast', { kind: 'xp', title: `${spec.name} fell apart`, body: 'Worn through — make another' });
    }
    this.inventory.changed();
  }

  /**
   * Puts on what's in bag slot `index`, if it's something you wear. What was
   * already in that place comes off into the same slot, so it's a swap.
   */
  wear(index) {
    const inv = this.inventory;
    const s = inv.slots[index];
    const spec = ITEMS_BY_ID.get(s?.id);
    if (!spec?.wears) return { ok: false, reason: s ? `You can't wear ${spec?.name?.toLowerCase() ?? 'that'}.` : 'Nothing there.' };
    const undo = this.bagSnapshot();
    const was = this.worn[spec.wears];
    this.worn[spec.wears] = { id: s.id, wear: s.wear ?? 0 };
    inv.slots[index] = was ? { id: was.id, count: 1, wear: was.wear } : null;
    // A smaller backpack for a bigger one: what's in the slots going has to
    // fit in the ones staying, or it stays as it was.
    const fit = this.fitBag();
    if (!fit.ok) { this.restoreBag(undo); return { ok: false, reason: fit.reason }; }
    inv.changed();
    return { ok: true, slot: spec.wears, swapped: was?.id ?? null };
  }

  /** Takes off what's worn in `slot`, into the bag — if there's room for it. */
  takeOff(slot) {
    const piece = this.worn[slot];
    if (!piece) return { ok: false, reason: 'Nothing on there.' };
    const undo = this.bagSnapshot();
    this.worn[slot] = null;
    // A backpack off: its slots go with it, so what's in them — and the
    // backpack itself — has to fit in the rest of the bag first. Nothing is
    // ever dropped to make it fit.
    const fit = this.fitBag({ extra: slot === 'back' ? 1 : 0 });
    if (!fit.ok) { this.restoreBag(undo); return { ok: false, reason: fit.reason }; }
    if (this.inventory.add(piece.id, 1, { wear: piece.wear }) > 0) { this.restoreBag(undo); return { ok: false, reason: 'No room in your bag.' }; }
    this.inventory.changed();
    return { ok: true, id: piece.id };
  }

  /**
   * How many slots the bag has: forty, and what the backpack on your back
   * adds (backlog batch 3, #1).
   */
  bagSize() {
    return DEFAULT_SLOTS + (ITEMS_BY_ID.get(this.worn.back?.id)?.bagSlots ?? 0);
  }

  /**
   * Makes the bag the size the backpack says. Growing is free. Shrinking
   * moves whatever is in the slots that go into empty ones that stay — the
   * bag's before the hotbar's — and refuses, changing nothing, if there
   * aren't enough. A creative bag holds one of everything and is left alone.
   */
  fitBag({ extra = 0 } = {}) {
    const inv = this.inventory;
    if (inv.endless) return { ok: true };
    const to = this.bagSize(), s = inv.slots;
    if (s.length <= to && !extra) { inv.grow(to); return { ok: true }; }
    const out = [], free = [];
    for (let i = to; i < s.length; i++) if (s[i]) out.push(i);
    for (let i = PLAYABLE_SLOTS; i < to; i++) if (!s[i]) free.push(i);
    for (let i = 0; i < PLAYABLE_SLOTS; i++) if (!s[i]) free.push(i);
    if (out.length + extra > free.length) {
      const n = out.length + extra - free.length;
      return { ok: false, reason: `Your backpack is full — make room for ${n} more thing${n === 1 ? '' : 's'} in your bag first.` };
    }
    out.forEach((from, k) => { s[free[k]] = s[from]; s[from] = null; });
    if (s.length < to) inv.grow(to);
    s.length = to;
    inv.changed();
    return { ok: true };
  }

  /** What's worn and in the bag, to put back if a change can't be made. */
  bagSnapshot() {
    return { slots: this.inventory.slots.slice(), worn: { ...this.worn } };
  }

  restoreBag({ slots, worn }) {
    this.inventory.slots = slots;
    this.worn = worn;
  }

  /**
   * Who you'd pass for: a full set of one realm's armour (head, body and
   * legs) lets you walk among its people — see config/armour.js.
   */
  disguisedAs() {
    const realms = ['head', 'body', 'legs'].map((k) => ITEMS_BY_ID.get(this.worn[k]?.id)?.disguise ?? null);
    return realms[0] && realms.every((r) => r === realms[0]) ? realms[0] : null;
  }

  // ---- chests ----

  /**
   * A chest you found — one the world put there, never opened, with no
   * record of its own yet — filled with what it holds (see Loot.js). Does
   * nothing for a chest already opened or one you made. Returns what was in
   * it, or null.
   */
  unpackFound(x, y, z, kind, seed) {
    if (this.chests.has(chestKey(x, y, z))) return null;
    const chest = this.chestAt(x, y, z);
    const loot = lootFor(kind, x, y, z, seed);
    for (const [id, n] of Object.entries(loot)) chest.inventory.add(id, n);
    chest.found = LOOT[kind] ? kind : 'cave';
    return loot;
  }

  /**
   * UNDER-6: you have found the goblin town `id`. Kept once, in the save. The
   * first time for each it says `duilt:town` with { id, first }, where `first`
   * is true for the first town of all: the one that opens the goblins' recipes.
   * Returns whether the town was new to you.
   */
  foundTown(id) {
    if (!id || this.townsFound.includes(id)) return false;
    this.townsFound.push(String(id));
    this.bus?.emit('duilt:town', { id, first: this.townsFound.length === 1 });
    return true;
  }

  /**
   * The chest standing at (x, y, z) — its slots and whether it's the one
   * left where you fell — or null. A chest block with nothing recorded (put
   * down before chests had slots, or brought in some other way) gets its
   * slots on first asking, so every chest in the world opens.
   */
  chestAt(x, y, z, { create = true } = {}) {
    const key = chestKey(x, y, z);
    let chest = this.chests.get(key);
    if (!chest && create) {
      chest = { inventory: new Inventory({ slots: CHEST_SLOTS, bus: this.bus }), grave: false };
      this.chests.set(key, chest);
    }
    return chest ?? null;
  }

  /** Whether the chest at (x, y, z) has nothing in it — the rule for breaking one. */
  chestEmpty(x, y, z) {
    const chest = this.chests.get(chestKey(x, y, z));
    return !chest || chest.inventory.slots.every((s) => !s);
  }

  /** Forgets a chest that's been taken away. */
  removeChest(x, y, z) {
    this.chests.delete(chestKey(x, y, z));
    this.cellarCache.delete(chestKey(x, y, z));
  }

  /**
   * Death: everything you carry goes into a new chest at (x, y, z) —
   * requested directly, "when we die the chest appears in place with my
   * items" — except your tools, which stay with you so you can walk back
   * and dig for it. Returns how many things went in, or 0 when there was
   * nothing to leave (and no chest is made).
   */
  leaveGrave(x, y, z) {
    const bag = this.inventory.slots;
    const kept = [];
    for (let i = 0; i < bag.length; i++) if (bag[i] && !isTool(bag[i].id)) kept.push(i);
    if (!kept.length || this.inventory.endless) return 0;
    const grave = new Inventory({ slots: Math.max(CHEST_SLOTS, kept.length), bus: this.bus });
    let n = 0;
    kept.forEach((i, j) => {
      grave.slots[j] = { ...bag[i] };
      n += bag[i].count;
      bag[i] = null;
    });
    this.chests.set(chestKey(x, y, z), { inventory: grave, grave: true });
    this.inventory.changed();
    grave.changed();
    return n;
  }

  /**
   * The slots behind whatever the store screen has open: a storehouse's
   * shelves, or a chest (`{ chest: { x, y, z } }`).
   */
  containerFor(target) {
    // A horse's cart: forty slots that go where the horse goes.
    if (target?.mount) return target.mount.cart ? target.mount.inventory ?? null : null;
    // A train's car: a thousand slots on the rails.
    if (target?.car) return target.car;
    if (target?.mineCart) return target.mineCart.load; // AGE-6
    if (target?.chest) {
      const { x, y, z } = target.chest;
      return this.chestAt(x, y, z)?.inventory ?? null;
    }
    if (target?.shelf) return this.shelves.get(chestKey(target.shelf.x, target.shelf.y, target.shelf.z));
    return this.structures.storeFor(target);
  }

  /**
   * Drinks holy water (anything that `heals`: hearts back, now), or a beer,
   * a kombucha or a coffee (anything with a `boost`: better at something
   * for a few minutes — drinking another tops its time up, not doubles it).
   */
  drink(itemId) {
    const spec = ITEMS_BY_ID.get(itemId);
    if (!spec?.heals && !spec?.boost && !spec?.recall) return { ok: false, reason: `You can't drink ${spec?.name?.toLowerCase() ?? 'that'}.` };
    if (!this.inventory.has(itemId, 1)) return { ok: false, reason: 'You have none of that.' };
    if (spec.recall) { this.inventory.remove(itemId, 1); return { ok: true, recall: true }; }
    if (spec.boost) {
      this.inventory.remove(itemId, 1);
      // POT-1: a potion lasts its own time, longer at higher Magic levels; a beer or coffee, three minutes.
      const seconds = spec.boostSeconds ? this.magic.potionSeconds(spec.boostSeconds) : BOOSTS[spec.boost]?.seconds ?? BOOST_SECONDS;
      this.boosts[spec.boost] = seconds;
      return { ok: true, boost: spec.boost, seconds };
    }
    if (this.health.value >= this.health.max) return { ok: false, reason: 'You are not hurt.' };
    this.inventory.remove(itemId, 1);
    return { ok: true, healed: this.health.heal(spec.heals) };
  }

  /** Marks a place as found. Returns whether it was new. */
  discover(lm) {
    const key = `${lm.kind}@${lm.x},${lm.z}`;
    if (this.found.has(key)) return false;
    this.found.add(key);
    return true;
  }

  /** Marks a place as one you've taken from (Age 11, Conquest). Returns whether it was new. */
  raid(lm) {
    const key = `${lm.kind}@${lm.x},${lm.z}`;
    if (this.raided.has(key)) return false;
    this.raided.add(key);
    return true;
  }

  /** An egg set down at x, y, z (`type` the dinosaur in it), to hatch HATCH_DAYS on. */
  layEgg(x, y, z, type) {
    this.eggs = this.eggs.filter((e) => !(e.x === x && e.y === y && e.z === z));
    this.eggs.push({ x, y, z, type, laid: this.days });
  }

  /** Game days until the next egg hatches, or null with none set down. */
  hatchIn() {
    return this.eggs.length ? Math.max(0, HATCH_DAYS - (this.days - Math.min(...this.eggs.map((e) => e.laid)))) : null;
  }

  /** The eggs due to hatch now — taken off the list; Game brings them out. */
  hatchDue() {
    const due = this.eggs.filter((e) => this.days - e.laid >= HATCH_DAYS);
    if (due.length) this.eggs = this.eggs.filter((e) => !due.includes(e));
    return due;
  }

  /** The kinds of place you've taken from: 'city', 'ruined_city', 'tribe', 'outpost'. */
  raidedKinds() {
    return new Set([...this.raided].map((k) => k.split('@')[0]));
  }

  /** The places you've found, as { kind, x, z } — for the map. */
  /**
   * A point of interest marked on the map (owner, 15 November: "add interest
   * points to it"). Named by you, or "Point N"; fifty at most.
   */
  addPin(x, z, name = '') {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return { ok: false, reason: 'Nowhere to mark.' };
    if (this.pins.length >= MAX_PINS) return { ok: false, reason: `The map holds ${MAX_PINS} points. Remove one first.` };
    const pin = { x: Math.round(x), z: Math.round(z), name: String(name).trim().slice(0, PIN_NAME_MAX) || `Point ${this.pins.length + 1}` };
    this.pins.push(pin);
    return { ok: true, pin };
  }

  removePin(index) {
    return this.pins.splice(index, 1).length === 1;
  }

  foundPlaces() {
    return [...this.found].map((k) => {
      const [kind, at] = k.split('@');
      const [x, z] = at.split(',').map(Number);
      return { kind, x, z, raided: this.raided.has(k), ...(kind === 'outpost' && this.forts.holds({ x, z }) ? { mine: true } : {}) };
    });
  }

  /** LAUNCH-40: a place seen through a spyglass goes on the map. It is not found: age goals and secrets want you there. False when it is on the map already. */
  sight({ kind, x, z }) {
    const key = `${kind}@${x},${z}`;
    if (this.found.has(key) || this.sighted.has(key)) return false;
    this.sighted.add(key);
    return true;
  }

  /** Every place on your map, found or only seen from afar. */
  sightedKeys() {
    return new Set([...this.found, ...this.sighted]);
  }

  /** The places seen from afar and not walked to yet, for the map. */
  sightedPlaces() {
    return [...this.sighted].filter((k) => !this.found.has(k)).map((k) => {
      const [kind, at] = k.split('@'), [x, z] = at.split(',').map(Number);
      return { kind, x, z, sighted: true };
    });
  }

  /** WAND-3: whether the Wizard Hat is on your head. */
  wearsHat() {
    return this.worn.head?.id === HAT.item;
  }

  /** WAND-3: what the hat adds to a wand bolt: 0 without it. */
  hatMagicBonus() {
    return this.wearsHat() ? HAT.wandBonus : 0;
  }

  /** Whether something you're wearing carries upgrade `key` (playtest, P6). */
  wearing(key) {
    return Object.values(this.worn).some((w) => w && ITEMS_BY_ID.get(w.id)?.upgrade === key);
  }

  /** Whether Cloud Boots are on your feet (config/armour.js), upgraded or not. */
  cloudShod() {
    return ITEMS_BY_ID.get(this.worn.feet?.id)?.set === 'cloud';
  }

  /**
   * WIZ-2: the wizard moves in once a Wizard's Hut stands. Magic starts then,
   * with his home at the hut. Called every couple of seconds. Returns whether he just arrived.
   */
  checkWizard() {
    if (this.magic.active) return false;
    const hut = this.structures.list().find((s) => s.type === HUT && s.valid);
    if (!hut) return false;
    const spots = wizardSpots(this.world, hut.region);
    const arrived = this.magic.arrive({ ...spots.door, inside: spots.inside });
    if (arrived) {
      this.magic.targets = targetSpots(this.world, spots.door, hut.region);
      this.placeTargets();
      this.bus?.emit('wizard:arrived', { home: this.magic.home });
    }
    return arrived;
  }

  /** WAND-2: puts back any training target that has been broken, while a quest wants them. */
  placeTargets() {
    for (const t of this.magic.targets) if (isClear(this.world.getBlock(t.x, t.y, t.z))) this.world.setBlock(t.x, t.y, t.z, MAGIC_TARGET);
  }

  /** Whether a drink's boost is going: 'haste', 'strength' or 'speed'. */
  boosted(name) {
    return (this.boosts[name] ?? 0) > 0;
  }

  /** The ring you're wearing, if any: 'white' or 'black' — its effects only count while it's on. */
  ringWorn() {
    return ITEMS_BY_ID.get(this.worn.ring?.id)?.ring ?? null;
  }

  eat(itemId = null) {
    const id = itemId ?? this.hunger.bestFoodIn(this.inventory);
    if (!id) return { ok: false, reason: 'You have nothing to eat.' };
    // UNDER-4: a Zing is eaten for its eyes as much as its food, so a full stomach does not refuse it.
    const sees = ITEMS_BY_ID.get(id)?.seesDark;
    if (sees && this.inventory.has(id, 1) && this.hunger.full) {
      this.inventory.remove(id, 1);
      this.boosts.p_night = Math.max(this.boosts.p_night ?? 0, sees);
      return { ok: true, restored: 0, sees };
    }
    const r = this.hunger.eat(this.inventory, id);
    if (!r.ok || !sees) return r;
    this.boosts.p_night = Math.max(this.boosts.p_night ?? 0, sees);
    return { ...r, sees };
  }

  // ---- persistence ----

  /** The spot key for a placed station block, or a building. */
  static spotKey(at) {
    return at.structureId != null ? `s:${at.structureId}` : `${at.x},${at.y},${at.z}`;
  }

  /** Whether the block at "x,y,z" stands inside a valid Foundry (a crucible's heat). */
  inFoundry(key) {
    return this.inBuilding(key, 'foundry');
  }

  /** Whether the block at "x,y,z" stands inside a valid building of `type` ('foundry', 'kiln'). */
  inBuilding(key, type) {
    const [x, y, z] = key.split(',').map(Number);
    return this.structures.list().some((s) => s.valid && s.type === type
      && x >= s.region.minX && x <= s.region.maxX && y >= s.region.minY && y <= s.region.maxY && z >= s.region.minZ && z <= s.region.maxZ);
  }

  /** Whether the station a spot belongs to still stands. */
  /** FOOD-5: whether the jar recorded at `key` still stands. A chunk that is not loaded is assumed to. */
  jarStands(key) {
    const [x, y, z] = key.split(',').map(Number);
    if (![x, y, z].every(Number.isFinite)) return false;
    if (this.world.endless && !this.world.hasChunk(x >> 4, z >> 4)) return true;
    return this.world.getBlock(x, y, z) === JAR_BLOCK;
  }

  /** FOOD-6: whether the shelf recorded at `key` (its left half) still stands; keeps its facing in step with the block. */
  shelfStands(key) {
    const [x, y, z] = key.split(',').map(Number);
    if (![x, y, z].every(Number.isFinite)) return false;
    if (this.world.endless && !this.world.hasChunk(x >> 4, z >> 4)) return true;
    const id = this.world.getBlock(x, y, z), shelf = this.shelves.get(key);
    if (!(id >= SHELF && id < SHELF + 4)) return false;
    if (shelf) shelf.facing = id - SHELF;
    return true;
  }

  spotStands(key, station) {
    if (key.startsWith('s:')) {
      const s = this.structures.list().find((v) => String(v.id) === key.slice(2));
      return !!s?.valid && (STRUCTURES_BY_ID.get(s.type)?.station === station || (station === 'forge' && STRUCTURES_BY_ID.get(s.type)?.station === 'foundry'));
    }
    const [x, y, z] = key.split(',').map(Number);
    if (![x, y, z].every(Number.isFinite)) return false;
    // Not loaded: it may well stand; it is checked again once it is.
    if (this.world.endless && !this.world.hasChunk(x >> 4, z >> 4)) return true;
    return stationOf(this.world.getBlock(x, y, z)) === station;
  }

  toJSON() {
    return {
      inventory: this.inventory.toJSON(),
      territory: this.territory.toJSON(),
      structures: this.structures.toJSON(),
      hunger: this.hunger.toJSON(),
      health: this.health.toJSON(),
      worn: this.worn,
      ring: this.ring,
      research: this.research,
      studying: this.studying,
      armouryStudy: this.armouryStudy,  // PLAY-12
      skyFallen: this.skyFallen || undefined,
      ended: this.ended || undefined,
      finished: this.finished || undefined,
      skyGift: this.skyGift || undefined,
      skyPath: this.skyPath.toJSON(),
      // CRAFT-9 part 4: written by every save from now on, so the gift on load comes once.
      masonsBench: this.masonsBenchOwed ? undefined : true,
      guardian: this.guardian?.toJSON() ?? null,
      spawn: this.spawn,
      boosts: { ...this.boosts },
      magic: this.magic.toJSON() ?? undefined, // WIZ-4
      found: [...this.found],
      sighted: [...this.sighted],
      pins: this.pins.map((p) => ({ ...p })),
      emergingPlaces: emergingState(this.emergingPlaces),
      raided: [...this.raided],
      ...(this.battle ? { battle: this.battle.toJSON() } : {}),
      time: {
        pastVisited: this.time.pastVisited || undefined, back: this.time.back ?? undefined, hatched: this.time.hatched || undefined,
        penned: this.time.penned || undefined, camp: this.time.camp ?? undefined,
        futureVisited: this.time.futureVisited || undefined, futureKnown: this.time.futureKnown || undefined,
      },
      eggs: this.eggs,
      firsts: [...this.firsts],
      // Twelve ages, not six (config/ages.js) — so an older save's age is moved on load.
      agesVersion: AGES_VERSION,
      quests: this.quests,
      tally: this.tally,
      moments: this.moments,
      huntedKinds: [...this.huntedKinds],
      tradedWith: [...this.tradedWith],
      heard: [...this.heard],
      war: this.war.toJSON(),
      skyWar: this.skyWar.toJSON(),
      defenders: this.defenders.toJSON(),
      army: this.army.toJSON(),
      chests: [...this.chests].map(([key, c]) => ({ key, grave: c.grave || undefined, found: c.found, ...c.inventory.toJSON() })),
      skills: this.skills.toJSON(),
      settlers: this.settlers.toJSON(),
      jobs: this.jobs.toJSON(),
      // WORK-1: marks a save made with the rule; the grace of an old world is kept.
      staffedWork: true, workGraceUntil: this.workGraceUntil, workGraceTold: this.workGraceTold,
      stationWork: this.stationWork.toJSON(),
      handWork: this.handWork.toJSON(), // WORK-2
      fair: this.fair.toJSON(), // AGE-6
      board: this.board.toJSON(), // AGE-8
      practice: this.practice.toJSON(), // AGE-9
      forts: this.forts.toJSON(), // END-2
      depths: this.depths.toJSON(), // END-3
      counters: this.counters.toJSON(),
      crucibles: this.crucibles.toJSON(),
      kilnOvens: this.kilnOvens.toJSON(),
      dehydrators: this.dehydrators.toJSON(), // PLAY-16
      cauldrons: this.cauldrons.toJSON(), // PLAY-19
      pads: this.pads.toJSON(), // PAST-2
      movers: this.movers.toJSON(), // UNDER-4
      drills: this.drills.toJSON(), // UNDER-7
      winches: this.winches.toJSON(), // AGE-6
      carts: this.carts.toJSON(),
      fish: this.fish.toJSON(), // FISH-1
      sea: this.sea.toJSON(),
      lairs: this.lairs.toJSON(), // AGE-7
      ...(this.quietHands ? { quietHands: true } : {}),
      jars: this.jars.toJSON(), // FOOD-5
      shelves: this.shelves.toJSON(), // FOOD-6
      herd: herdToJSON(this.herd),
      machines: this.machines.map((m) => ({
        ...(m.kind ? { kind: m.kind } : {}),
        x: Math.round(m.x * 100) / 100, y: Math.round(m.y * 100) / 100, z: Math.round(m.z * 100) / 100,
        yaw: Math.round((m.yaw ?? 0) * 100) / 100,
      })),
      trains: this.trains.toJSON(),
      notices: this.notices.toJSON(),
      collection: this.collection.toJSON(),
      cube: { beaten: this.cube.beaten, stash: this.cube.stash, entered: this.cube.entered || undefined, stage: this.cube.stage || undefined, ...(this.cube.inside ? { inside: true, back: this.cube.back } : {}) },
      mounts: this.mounts.filter((m) => !m.dead).map((m) => ({
        type: m.type, x: Math.round(m.x * 100) / 100, y: Math.round(m.y * 100) / 100, z: Math.round(m.z * 100) / 100,
        facing: Math.round((m.facing ?? 0) * 100) / 100, owned: true, cart: !!m.cart, ...(m.follow ? { follow: true } : {}),
        ...(m.inventory ? { inventory: m.inventory.toJSON() } : {}),
      })),
      // The time of day, 0..1 — see render/DayCycle.js. Kept with the world
      // so night is still night when you come back to it.
      dayTime: this.dayTime,
      waiting: this.waiting,
      crops: this.crops.toJSON(),
      saplings: this.saplings.toJSON(),
      mushyLogs: this.mushyLogs.toJSON(), // PLAY-15
      fruitPlants: this.fruitPlants.toJSON(), // FRUIT-4
      turf: this.turf.toJSON(),
      days: this.days,
      foodDay: Math.round(this.foodDay * 10000) / 10000,
      foodTipTold: this.foodTipTold,
      difficulty: this.difficulty,
      dodgeTipTold: this.dodgeTipTold,
      tablets: this.tablets,
      vaultKeys: this.vaultKeys,
      vaultsOpened: this.vaultsOpened,
      tremor: this.tremor.cells ? { cells: this.tremor.cells, left: Math.round(this.tremor.left) } : null,
      fightTips: this.fightTips,
      townsFound: this.townsFound,
      ageEvents: this.ageEvents.toJSON(),
      purses: { day: this.purses.day, spent: { ...this.purses.spent } },
      marketDay: this.marketDay,
      savedAt: Date.now(),
    };
  }

  loadJSON(data) {
    if (!data) return;
    migrateSavedItems(data); // fruit -> apple, in every bag, chest and store
    this.inventory.loadJSON(data.inventory);
    // A save from before the twelve ages: the same land or more (OLD_AGE).
    const was = data.territory?.age ?? 1;
    this.territory.setAge(data.agesVersion >= AGES_VERSION ? was : OLD_AGE[was] ?? was);
    this.structures.loadJSON(data.structures);
    this.hunger.loadJSON(data.hunger);
    this.depths.loadJSON(data.depths); // END-3: before your health, which has a heart more for some runes
    this.health.loadJSON(data.health, this.depths.power('heart'));
    this.ring = data.ring === 'white' || data.ring === 'black' ? data.ring : null;
    // PLAY-12: engineering and the Armoury's pieces; unknown ids and anything not `true` are dropped.
    this.research = {};
    if (data.research && typeof data.research === 'object') {
      for (const id of RESEARCH_IDS) if (data.research[id] === true) this.research[id] = true;
    }
    const studyOf = (st, station) => (st && RECIPES_BY_ID.get(st.id)?.study && RECIPES_BY_ID.get(st.id).station === station
      && Number.isFinite(st.started) && Number.isFinite(st.days)
      ? { id: st.id, name: String(st.name ?? RECIPES_BY_ID.get(st.id).result), started: st.started, days: st.days } : null);
    this.studying = studyOf(data.studying, 'university');
    this.armouryStudy = studyOf(data.armouryStudy, 'armoury');
    this.skyFallen = data.skyFallen === true;
    this.skyGift = data.skyGift === true;
    this.skyPath.loadJSON(data.skyPath);
    const sp = data.spawn;
    this.spawn = sp && [sp.x, sp.y, sp.z].every(Number.isFinite) ? { x: sp.x, y: sp.y, z: sp.z } : null;
    this.found = new Set(Array.isArray(data.found) ? data.found.filter((k) => typeof k === 'string') : []);
    this.sighted = new Set(Array.isArray(data.sighted) ? data.sighted.filter((k) => /^[a-z_]+@-?\d+,-?\d+$/.test(k)) : []);
    this.pins = (Array.isArray(data.pins) ? data.pins : []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z) && typeof p.name === 'string')
      .slice(0, MAX_PINS).map((p) => ({ x: Math.round(p.x), z: Math.round(p.z), name: p.name.slice(0, PIN_NAME_MAX) }));
    this.raided = new Set(Array.isArray(data.raided) ? data.raided.filter((k) => typeof k === 'string') : []);
    this.battle = data.battle ? Rivals.fromJSON(data.battle) : null;
    const time = data.time ?? {};
    this.time = {
      pastVisited: time.pastVisited === true,
      back: time.back && Number.isFinite(time.back.x) ? { x: time.back.x, y: time.back.y, z: time.back.z } : null,
      hatched: Number.isInteger(time.hatched) ? time.hatched : 0,
      penned: Number.isInteger(time.penned) ? time.penned : 0,
      camp: Number.isFinite(time.camp?.x) && Number.isFinite(time.camp?.z) ? { x: time.camp.x, z: time.camp.z } : null,
      futureVisited: time.futureVisited === true,
      futureKnown: time.futureKnown === true,
    };
    this.holdLand();
    this.eggs = Array.isArray(data.eggs) ? data.eggs.filter((e) => Number.isFinite(e?.x) && typeof e.type === 'string' && Number.isFinite(e.laid)) : [];
    this.firsts = new Set(Array.isArray(data.firsts) ? data.firsts.filter((k) => typeof k === 'string') : []);
    this.quests = {};
    for (const [id, q] of Object.entries(data.quests ?? {})) {
      if (QUESTS_BY_ID.has(id) && q && typeof q === 'object') this.quests[id] = { since: { ...(q.since ?? {}) }, done: !!q.done };
    }
    this.tally = { hunt: 0, trade: 0, evolve: 0 };
    for (const k of Object.keys(this.tally)) if (Number.isFinite(data.tally?.[k])) this.tally[k] = data.tally[k];
    this.moments = Array.isArray(data.moments) ? data.moments.filter((id) => MOMENTS[id]) : [];
    this.huntedKinds = new Set(Array.isArray(data.huntedKinds) ? data.huntedKinds.filter((k) => typeof k === 'string') : []);
    this.tradedWith = new Set(Array.isArray(data.tradedWith) ? data.tradedWith.filter((k) => TRADERS_BY_ID.has(k)) : []);
    this.questBoard();
    this.heard = new Set(Array.isArray(data.heard) ? data.heard.filter((k) => TALES_BY_ID.has(k)) : []);
    this.magic.loadJSON(data.magic); // WIZ-4: an old save has none, and magic stays off
    this.boosts = {};
    for (const [name, left] of Object.entries(data.boosts ?? {})) if (BOOSTS[name] && Number.isFinite(left) && left > 0) this.boosts[name] = left;
    const gd = data.guardian;
    this.guardian = gd && (gd.ring === 'white' || gd.ring === 'black') && gd.home
      ? new Guardian({ world: this.world, ring: gd.ring, home: gd.home, state: gd })
      : null;
    for (const k of WEAR_SLOTS) {
      const w = data.worn?.[k];
      this.worn[k] = w && ITEMS_BY_ID.get(w.id)?.wears === k ? { id: w.id, wear: Number(w.wear) || 0 } : null;
    }
    // A backpack on: its slots come back with it (the saved bag has them too).
    if (!this.inventory.endless) this.inventory.grow(this.bagSize());
    this.masonsBenchGift(data.masonsBench === true);
    this.chests.clear();
    for (const c of Array.isArray(data.chests) ? data.chests : []) {
      if (typeof c?.key !== 'string') continue;
      const inventory = new Inventory({ slots: Math.max(CHEST_SLOTS, c.slots?.length ?? 0), bus: this.bus });
      inventory.loadJSON(c);
      this.chests.set(c.key, { inventory, grave: !!c.grave, ...(c.found ? { found: c.found } : {}) });
    }
    this.skills.loadJSON(data.skills);
    this.settlers.loadJSON(data.settlers);
    this.jobs.loadJSON(data.jobs);
    this.stationWork.loadJSON(data.stationWork);
    this.handWork.loadJSON(data.handWork); // WORK-2
    this.fair.loadJSON(data.fair); // AGE-6
    this.board.loadJSON(data.board); // AGE-8
    this.practice.loadJSON(data.practice); // AGE-9
    this.forts.loadJSON(data.forts, this.age >= 11 && (this.skyPath.enough || ['tribe', 'outpost'].some((k) => this.raidedKinds().has(k)))); // END-2
    this.counters.loadJSON(data.counters);
    this.crucibles.loadJSON(data.crucibles);
    this.kilnOvens.loadJSON(data.kilnOvens);
    this.dehydrators.loadJSON(data.dehydrators); // PLAY-16
    this.cauldrons.loadJSON(data.cauldrons); // PLAY-19
    this.pads.loadJSON(data.pads);
    this.movers.loadJSON(data.movers);
    this.drills.loadJSON(data.drills);
    this.winches.loadJSON(data.winches);
    this.carts.loadJSON(data.carts);
    this.fish.loadJSON(data.fish);
    this.sea.loadJSON(data.sea, this.days);
    this.lairs.loadJSON(data.lairs);
    this.quietHands = data.quietHands === true;
    this.jars.loadJSON(data.jars); // FOOD-5
    this.shelves.loadJSON(data.shelves); // FOOD-6
    // Plain records until Game's Mobs takes them in (Mobs.adopt) and gives
    // them legs again. A save from before ranching simply has none.
    this.herd = (data.herd ?? []).map((r) => ({ ...r }));
    this.machines = (data.machines ?? []).filter((m) => Number.isFinite(m?.x)).map((m) => ({ ...(m.kind === 'helix' ? { kind: 'helix' } : {}), x: m.x, y: m.y, z: m.z, yaw: m.yaw ?? 0 }));
    this.trains.loadJSON(data.trains);
    this.notices.loadJSON(data.notices);
    this.collection.loadJSON(data.collection);
    const cube = data.cube ?? {};
    this.cube = { beaten: cube.beaten === true, stash: cube.stash === true, entered: cube.entered === true || cube.beaten === true || cube.stash === true, ...([1, 2].includes(cube.stage) && cube.beaten !== true ? { stage: cube.stage } : {}) };
    // Saved inside the cube: you come back out where you went in (Game).
    if (cube.inside && cube.back && Number.isFinite(cube.back.x)) this.cube.back = { x: cube.back.x, y: cube.back.y, z: cube.back.z };
    this.mounts = (data.mounts ?? []).map((r) => {
      const m = { ...r, owned: true };
      if (r.cart) {
        m.inventory = new Inventory({ slots: CART_SLOTS, bus: this.bus });
        if (r.inventory) m.inventory.loadJSON(r.inventory);
      }
      return m;
    });
    this.dayTime = typeof data.dayTime === 'number' ? data.dayTime : null;
    this.waiting = Array.isArray(data.waiting) ? data.waiting.filter((w) => w?.region && w.type) : [];
    this.crops.loadJSON(data.crops);
    this.saplings.loadJSON(data.saplings);
    this.mushyLogs.loadJSON(data.mushyLogs); // PLAY-15
    this.fruitPlants.loadJSON(data.fruitPlants); // FRUIT-4 (older saves have none)
    this.turf.loadJSON(data.turf);
    this.days = Number.isFinite(data.days) ? data.days : 0;
    // An old save has no `foodDay`: the first pass adds nothing and its food loads fresh.
    this.foodDay = Number.isFinite(data.foodDay) ? Math.min(data.foodDay, this.days) : this.days;
    this.foodTipTold = data.foodTipTold === true;
    this.difficulty = difficulty(data.difficulty).id;
    this.dodgeTipTold = data.dodgeTipTold === true;
    for (const k of ['vaultKeys', 'vaultsOpened']) this[k] = Number.isSafeInteger(data[k]) && data[k] > 0 ? data[k] : 0;
    // A crack left open when the game was closed goes on closing.
    const cells = data.tremor?.cells;
    if (Array.isArray(cells) && cells.length < 200 && cells.every((c) => ['x', 'y', 'z', 'was', 'id'].every((k) => Number.isSafeInteger(c?.[k])))) Object.assign(this.tremor, { cells, left: Math.max(0, Number(data.tremor.left) || 0) });
    this.townsFound = Array.isArray(data.townsFound) ? [...new Set(data.townsFound)].filter((id) => typeof id === 'string') : [];
    this.tablets = Array.isArray(data.tablets) ? [...new Set(data.tablets)].filter((id) => TABLETS_BY_ID.has(id)) : [];
    this.fightTips = Array.isArray(data.fightTips) ? data.fightTips.filter((t) => typeof t === 'string') : [];
    this.ageEvents.loadJSON(data.ageEvents);
    // WORK-1: a save from before the rule has no mark: its buildings run on
    // their own for WORK_GRACE_DAYS more, with a notice. Later saves keep theirs.
    if (data.staffedWork === true) {
      this.workGraceUntil = Number.isFinite(data.workGraceUntil) ? data.workGraceUntil : null;
      this.workGraceTold = data.workGraceTold === true;
    } else {
      this.workGraceUntil = this.days + WORK_GRACE_DAYS;
      this.workGraceTold = false;
    }
    // A save from before selling has full purses; a stale day refills them (purseLeft).
    const pu = data.purses;
    this.purses = { day: Number.isFinite(pu?.day) ? pu.day : Math.floor(this.days), spent: {} };
    for (const [id, n] of Object.entries(pu?.spent ?? {})) if (TRADERS_BY_ID.has(id) && Number.isFinite(n) && n > 0) this.purses.spent[id] = Math.min(PURSE, n);
    this.marketDay = Number.isFinite(data.marketDay) ? data.marketDay : Math.floor(this.days);
    this.validateSellOrders();
    this.validateFactoryLines(); // PLAY-11
    this.emergingPlaces = emergingState(data.emergingPlaces ?? this.world.gen?.emergingPlaces);
    installEmergingPlaces(this.world.gen, this.emergingPlaces);
    this.war.loadJSON(data.war);
    this.skyWar.loadJSON(data.skyWar);
    // An older save has neither flag: a path at its end has had its ending told.
    this.ended = data.ended === true || !!endingFor(this);
    this.finished = data.finished === true;
    this.defenders.loadJSON(data.defenders, { battle: !!this.battle });  // PLAY-12: marches need rivals
    this.army.loadJSON(data.army);
    // A world already at the last age from before there was a war: it starts now.
    this.declareWar();
    // The time it was closed isn't paid for (asked for directly: "game closed
    // no production"): only what came due while it was open and wasn't
    // collected before it was saved.
    if (Number.isFinite(data.savedAt)) {
      this.structures.skipAway(Date.now() - data.savedAt);
      // Villager builds are the exception: they go on while the game is closed.
      this.jobs.owe(Date.now() - data.savedAt);
    }
    this.lastCollect = Date.now();
    const gained = this.structures.collect({
      now: Date.now(),
      worked: this.workedIds(),
      yieldMultiplier: this.skills.gatherYield(),
      producesFor: (s) => this.producesFor(s),
      taxRate: this.skyTaxRate(),
    });
    this.countAmber(); // PAST-1
    this.runFactories(Date.now()); // PLAY-11
    this.countTaxes();
    return gained;
  }
}

/** WORK-1: game days an old world's buildings still run without workers. */
export const WORK_GRACE_DAYS = 3;

export { ITEMS_BY_ID };

/**
 * Where the wizard stands: at the hut's door by day, inside by night. Finds a
 * door block in the region and takes the open cell on its far side from the
 * centre as outside; with no door found, the middle of the front edge.
 */
export function wizardSpots(world, r) {
  const cx = (r.minX + r.maxX) / 2 + 0.5, cz = (r.minZ + r.maxZ) / 2 + 0.5;
  const inside = { x: cx, y: r.minY + 1, z: cz };
  const open = (x, y, z) => isClear(world.getBlock(x, y, z)) && isClear(world.getBlock(x, y + 1, z));
  for (let x = r.minX; x <= r.maxX; x++) for (let y = r.minY; y <= r.maxY; y++) for (let z = r.minZ; z <= r.maxZ; z++) {
    const b = world.getBlock(x, y, z);
    if (b < 69 || b > 84) continue;
    const outs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => ({ x: x + dx, z: z + dz }))
      .filter((c) => open(c.x, y, c.z)).sort((a, b2) => Math.hypot(b2.x + 0.5 - cx, b2.z + 0.5 - cz) - Math.hypot(a.x + 0.5 - cx, a.z + 0.5 - cz));
    if (outs.length) return { door: { x: outs[0].x + 0.5, y, z: outs[0].z + 0.5 }, inside };
  }
  return { door: { x: cx, y: r.minY, z: r.minZ - 0.5 }, inside };
}

/**
 * WAND-2: three spots for training targets, a few blocks out from the hut's
 * door and side by side, each on the ground. Skips a spot with no ground.
 */
export function targetSpots(world, door, region) {
  const cx = (region.minX + region.maxX) / 2 + 0.5, cz = (region.minZ + region.maxZ) / 2 + 0.5;
  let ox = door.x - cx, oz = door.z - cz;
  const len = Math.hypot(ox, oz) || 1;
  ox /= len; oz /= len;
  const out = [];
  for (const side of [-3, 0, 3]) {
    const x = Math.floor(door.x + ox * 5 - oz * side), z = Math.floor(door.z + oz * 5 + ox * side);
    for (let y = Math.floor(door.y) + 3; y >= Math.floor(door.y) - 4; y--) {
      if (isClear(world.getBlock(x, y, z)) && !isClear(world.getBlock(x, y - 1, z))) { out.push({ x, y, z }); break; }
    }
  }
  return out;
}

function inRegion(r, x, y, z) {
  return x >= r.minX && x <= r.maxX && y >= r.minY && y <= r.maxY && z >= r.minZ && z <= r.maxZ;
}

function overlaps(a, b) {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY && a.minZ <= b.maxZ && a.maxZ >= b.minZ;
}

function grow(r, by) {
  return { minX: r.minX - by, maxX: r.maxX + by, minY: r.minY - by, maxY: r.maxY + by, minZ: r.minZ - by, maxZ: r.maxZ + by };
}
