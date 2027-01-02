import { WANDERERS, WANDERER_NAMES, GOBLIN_NAMES, NEWS, rollExplorerGifts } from '../config/wanderers.js';
import { FRUITS, ANY_FRUIT } from '../config/items.js';
import { STUN_SECONDS, BURN_SECONDS, BURN_DAMAGE, FREEZE_SECONDS, FREEZE_SLOW } from '../config/upgrades.js';
import { landmarksFor } from './landmarks.js';
import { nearestPlace, talkedOf, wildNear } from './wildPlaces.js';
import { groundAt, surfaceAt, isLoaded, bodyFits } from './Mobs.js';
import { knock, drift, freeFall } from './bodies.js';
import { FOES, SHIELD_FOES, FOE_SHIELD, ARCHER_BACK, BOSS_HP, BOSS_STAGGER_EVERY } from '../config/fighting.js';
import { GARRISON_DROPS, WATCH } from '../config/siege.js'; // END-2
import { t } from '../lang.js';

/**
 * The people out in the world who aren't yours.
 *
 * The hermit is at the hut and the bandits are at their camps whenever
 * you're near enough to see them; explorers cross the country now and then;
 * a messenger walks to your settlement every so often, says a line of news
 * and walks off again. None of it is saved — it's what makes the world feel
 * lived in past your own border.
 *
 * The bandits are the exception that asks something of you (Phase 6b,
 * chosen directly). From Age 2 on they're hostile: walk up to a camp and
 * they come for you, and most nights a few of them walk in from the camp's
 * direction to rob a storehouse — or you, if you have none. Hit one and it
 * fights back; hurt one badly and it runs. Before Age 2 they only watch,
 * unless you start it.
 *
 * Pure logic like Mobs: Game draws `list` with a SettlerView, the same
 * figures as your own settlers, and names whoever you point at.
 */

const TALL = 2;               // a person needs two blocks of headroom
/** A god's creatures (summon): how often, and how many at once in the hall. */
const SUMMON_EVERY = 14, MAX_MINIONS = 8;
const VISIT = 120;            // a landmark's people are about when you're this close...
const LEAVE = 160;            // ...and gone again past this
const EXPLORERS = 2;          // at most this many crossing at once
const EXPLORER_EVERY = [50, 130];
const MESSENGER_EVERY = [150, 300];
const LINGER = 6;             // seconds a messenger stays to say their piece

// Fighting (Phase 6b).
const LEASH = 32;
// No two blows quite alike (asked for: "make their attacks more random"):
// the time between them varies this much either way, a blow's weight by a
// quarter of it, and now and then one lands heavy — twice as hard, and it
// throws you back. The Sky King winds his up where you can see it.
export const BLOW_JITTER = 0.4;
export const HEAVY_CHANCE = 1 / 6;
/** How long a struck blow shows: the arms come down. */
export const STRIKE_SHOWS = 0.3;
const DEG = Math.PI / 180;
/** Within this of you, someone who comes to fight hand to hand is one of those round you (takeTurns). */
const ROUND_YOU = 7;
/** Somebody whose turn it is but who can't get to you gives it up after this. */
const TURN_LASTS = 2.5;
/** The royal guard: a fallen one's place is filled this long after, while the King lives. */
export const ROYAL_EVERY = 18;
/** How long someone who doesn't fight runs from you once struck. */
const FLEE_SECONDS = 6;             // a camp bandit won't chase you further than this from its fire
const HURT_FLASH = 0.3;       // seconds a struck figure shows red
const RECOVER_EVERY = 6;      // a bandit that got away heals a point this often
const RAID_CHANCE = 0.7;      // most nights, not every night
const RAID_FROM = 50;         // raiders turn up this far out from your settlement
const RAID_RANGE = 600;       // and only from a camp within this distance of it
const RAID_DELAY = [8, 40];   // seconds after dark before they show
const STEAL = 12;             // the most one raider carries off

// The Stone Kingdom's army (the Ten Rounds — config/war.js).
const ARMY_FROM = 30;         // they gather this far past your border...
const ARMY_SPREAD = 7;        // ...spread across this much of the road
/** An attacker who has come no nearer in this long is stranded (regroup)... */
const STRANDED = 12;
/** ...inside your land in this long: a stream bank two blocks high holds them there, and the round never ends... */
const STRANDED_HOME = 60;
const NOWHERE = [];
/** ...and is only moved where you are at least this far off. */
const UNSEEN = 24;
const ARROW_SPEED = 22;
const ARROW_GRAVITY = 9;
const ARROW_LIFE = 4;         // seconds an arrow flies, or stays stuck in a wall
const MOUNTED = 1.05;         // how high the Warlord sits on his beast

export class Wanderers {
  /**
   * @param home    () => { x, z } of your settlement, or null when there's
   *                nowhere for a messenger to go (a sandbox world).
   * @param onNews  (messenger, line) — called once when one arrives.
   * @param hostile () => whether bandits fight — Age 2 on, never in Creative.
   * @param night   () => whether it's dark enough for a raid.
   * @param stores  () => [{ structure, region }] storehouses worth robbing.
   * @param onAttack (bandit, halfHearts) — a blow lands on you.
   * @param onSteal  (bandit, structure) => { itemId: count } carried off.
   * @param onRaid   (direction, raiders) — a raid has set out.
   */
  constructor({
    world, rand = Math.random, home = null, onNews = null,
    hostile = () => false, night = () => false, stores = () => [],
    onAttack = null, onSteal = null, onRaid = null, kingdomHostile = () => false,
    buildings = () => [], inLand = () => false, onBatter = null, onThrow = null,
    foes = () => [], onFoe = null, villagers = () => [],
    sky = () => null, skyHostile = () => false, onSkyKing = null, onRoyal = null, onWindup = null, onMiss = null,
  }) {
    this.world = world;
    this.rand = rand;
    this.home = home;
    this.onNews = onNews;
    this.hostile = hostile;
    // Whether the Stone Kingdom's guards fight you on sight (Phase 7e).
    this.kingdomHostile = kingdomHostile;
    this.night = night;
    this.stores = stores;
    this.onAttack = onAttack;
    this.onSteal = onSteal;
    this.onRaid = onRaid;
    // The army's siege engines (Phase 7, Sky path): what they aim at, and
    // what they do to it — Game breaks the blocks.
    this.buildings = buildings;
    this.inLand = inLand;
    this.onBatter = onBatter;
    this.onThrow = onThrow;
    // Your soldiers (the barracks — world/Defenders.js): whoever's nearer
    // than you is who a raider fights.
    this.foes = foes;
    this.onFoe = onFoe;
    // Your villagers (duilt/Settlers.js): a round's attackers kill them too
    // (owner, 8 November: the raid "reaches the village and starts killing
    // everyone"). Their blows go through onFoe, like a soldier's.
    this.villagers = villagers;
    // The Sky Kingdom (world/skyKingdom.js): the island while it's there to
    // be visited — the Stone path, until it falls — whether its people fight
    // you, and word that its King is down.
    this.sky = sky;
    this.skyHostile = skyHostile;
    this.onSkyKing = onSkyKing;
    this.onRoyal = onRoyal;
    // A swing starting at you, and one that found nothing: (who, blow).
    this.onWindup = onWindup;
    this.onMiss = onMiss;
    // Those round you now, hand to hand, and how many of them have the turn to swing.
    this.near = [];
    this.turns = 0;
    this.mostTurns = FOES.swingers;
    this.keptTurns = 0;
    this.clock = 0;
    // When the next royal guard comes, by landmark (royalWatch).
    this.royalDue = new Map();
    // Archers' arrows in flight — { x, y, z, vx, vy, vz, from, age, stuck }.
    this.arrows = [];
    this.raidedTonight = false;
    this.untilRaid = null;
    this.landmarks = world.gen ? landmarksFor(world.gen) : [];
    // Burnt down by a fire sword, waiting for Game to pick up what they dropped.
    this.fallen = [];
    this.list = [];
    this.present = new Set();
    this.nextId = 1;
    // POT-4: () => whether you are invisible.
    this.unseen = null;
    // LAUNCH-30: (fort, i) => whether that captive has been freed.
    this.captiveFreed = null;
    // END-2: (fort) => whether you took it.
    this.fortHeld = null;
    // UNDER-6: () => the goblin town near you, as a place with people.
    this.towns = null;
    // LAUNCH-36: () => this world's difficulty (config/difficulty.js); null is Normal.
    this.hardness = null;
    this.untilExplorer = this.between(EXPLORER_EVERY) * 0.3;
    this.untilMessenger = this.between(MESSENGER_EVERY) * 0.5;
  }

  between([lo, hi]) {
    return lo + this.rand() * (hi - lo);
  }

  tick(dt, player) {
    this.list = this.list.filter((p) => !p.dead && !this.gone(p, player));
    for (const lm of this.placesBy(player)) {
      // Only the hut, the camps and the Stone Kingdom have anyone living in them.
      if (lm.kind !== 'hermit' && lm.kind !== 'camp' && lm.kind !== 'kingdom' && lm.kind !== 'tribe' && lm.kind !== 'city' && lm.kind !== 'outpost' && lm.kind !== 'rival' && lm.kind !== 'caravan' && lm.kind !== 'mossfolk') continue;
      if (!this.present.has(lm) && Math.hypot(lm.x - player.x, lm.z - player.z) < VISIT) this.populate(lm);
    }
    if (!this.nobody?.()) for (const lm of this.towns?.() ?? []) if (!this.present.has(lm)) this.populate(lm);
    const sky = this.sky();
    if (sky && !this.present.has(sky) && Math.hypot(sky.x - player.x, sky.z - player.z) < (sky.visit ?? VISIT)) this.populate(sky);
    this.royalWatch(dt);

    this.untilExplorer -= dt;
    if (this.untilExplorer <= 0) {
      this.untilExplorer = this.between(EXPLORER_EVERY);
      if (this.count('explorer') < EXPLORERS) this.sendExplorer(player);
    }
    const home = this.home?.();
    if (home) {
      this.untilMessenger -= dt;
      if (this.untilMessenger <= 0) {
        this.untilMessenger = this.between(MESSENGER_EVERY);
        if (!this.count('messenger')) this.sendMessenger(home);
      }
    }

    this.raids(dt, home);
    this.clock += dt;
    this.takeTurns(dt, player);

    for (const p of this.list) {
      if (p.open > 0) p.open = Math.max(0, p.open - dt);
      if (p.shieldDown > 0) p.shieldDown = Math.max(0, p.shieldDown - dt);
      if (p.floored > 0) p.floored = Math.max(0, p.floored - dt);
      if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - dt);
      if (p.strike > 0) p.strike = Math.max(0, p.strike - dt);
      if (p.fear > 0) p.fear = Math.max(0, p.fear - dt);
      if (this.suffer(p, dt)) continue;
      // END-1: the god in his cube has a mind of his own.
      // END-2: an archer up on a fort's tower stays there.
      if (p.mind) { p.mind(dt, player); continue; }
      if (p.fight) { p.fight.tick(p, p.frozen > 0 ? dt * FREEZE_SLOW : dt, player); continue; }
      // POT-8: frozen solid, it does nothing at all.
      if (p.frozenSolid) { p.target = null; p.speed = 0; continue; }
      // The showcase's people (world/showcase.js) stand where they were put,
      // facing the camera — a rider still in the saddle.
      if (p.still) { this.riding(p); continue; }
      // Frozen, everything it does runs slow.
      const t = p.frozen > 0 ? dt * FREEZE_SLOW : dt;
      // Stunned, it stands where it was struck: no thinking, no striking.
      if (!(p.stunned > 0)) this.think(p, t, player);
      // The Warlord rides: where his beast goes, he goes.
      if (this.riding(p)) continue;
      if (p.stunned > 0) { const was = p.speed; p.speed = 0; this.move(p, t); p.speed = was; } else this.move(p, t);
      if (p.raider || p.war) this.regroup(p, dt, player);
    }
    this.flyArrows(dt, player);
  }

  /** The places whose people may be about: the world's own list, and those that come of themselves near the player (wildPlaces.js). */
  placesBy(player) {
    if (this.nobody?.()) return NOWHERE; // END-3: down on a floor under the library
    const gen = this.world.gen;
    if (!gen?.shaped?.natural) return this.landmarks;
    const i = Math.floor(player.x / 16), j = Math.floor(player.z / 16);
    if (this.byI !== i || this.byJ !== j) { this.byI = i; this.byJ = j; this.byYou = wildNear(gen, i * 16 + 8, j * 16 + 8, VISIT + 16); }
    return [...this.landmarks, ...this.byYou];
  }

  /**
   * An attacker held up by the country (a river, a cliff, a pit) gets round
   * it. A round only ends when every one of them is dead, and one in three
   * never reached the village: they stood behind a river while you looked
   * for them. After STRANDED seconds no nearer they come out a little further
   * on, on dry ground, where you are too far off to see it. Inside your land
   * it takes STRANDED_HOME seconds, a short way at a time, and never past a
   * building of yours: a claimed wall stops them for good.
   */
  regroup(p, dt, player) {
    const home = p.settlement;
    if (!home || p.retreat || p.done || p.mount || p.stage === 'leaving' || p.perch != null) return;
    const dx = home.x - p.x, dz = home.z - p.z, d = Math.hypot(dx, dz);
    // Coming on, or in a fight: nothing to do.
    if (p.nearest == null || d < p.nearest - 1 || p.hurt > 0 || p.strike > 0 || p.winding || p.cooldown > 0) {
      p.nearest = Math.min(p.nearest ?? Infinity, d);
      p.heldUp = 0;
      p.stranded = 0;
      return;
    }
    p.heldUp += dt;
    if (p.heldUp < STRANDED || d < 12) return;
    p.heldUp = STRANDED / 2; // and if there is nowhere, again in a while
    const inside = this.inLand(p.x, p.z);
    p.stranded = inside ? (p.stranded ?? STRANDED / 2) + STRANDED / 2 : 0;
    if ((inside && p.stranded < STRANDED_HOME) || Math.hypot(player.x - p.x, player.z - p.z) < UNSEEN) return;
    const ux = dx / d, uz = dz / d;
    for (let on = 5; on <= (inside ? 9 : 25) && d - on >= 8; on += 4) {
      for (const side of [0, 4, -4, 8, -8]) {
        const x = Math.floor(p.x + ux * on - uz * side) + 0.5, z = Math.floor(p.z + uz * on + ux * side) + 0.5;
        if (Math.hypot(player.x - x, player.z - z) < UNSEEN || (inside ? this.behindWall(p, x, z) : this.inLand(x, z))) continue;
        const y = surfaceAt(this.world, Math.floor(x), Math.floor(z));
        if (y == null || !this.fits(p, x, z, y)) continue;
        p.x = x; p.y = y; p.z = z;
        p.vy = 0; p.kx = 0; p.kz = 0; p.detour = 0; p.target = null;
        p.nearest = Math.hypot(home.x - x, home.z - z);
        p.heldUp = 0;
        p.stranded = 0;
        return;
      }
    }
  }

  /** Whether a building of yours stands between someone and (x, z), or at it. */
  behindWall(p, x, z) {
    const list = this.buildings();
    for (let i = 1; i <= 10; i++) {
      const ax = p.x + ((x - p.x) * i) / 10, az = p.z + ((z - p.z) * i) / 10;
      if (list.some(({ region: r }) => ax >= r.minX && ax <= r.maxX + 1 && az >= r.minZ && az <= r.maxZ + 1)) return true;
    }
    return false;
  }

  // ---- struck by an upgraded sword (playtest, P6) -------------------------

  /**
   * Thunder stuns, fire sets burning, ice freezes. A fresh strike starts its
   * time again; it doesn't stack.
   */
  afflict(p, element, seconds = null) {
    if (!WANDERERS[p.kind]?.hp || p.dead) return;
    if (element === 'thunder') p.stunned = STUN_SECONDS;
    else if (element === 'fire') { p.burning = seconds ?? BURN_SECONDS; p.burnTick = 1; }
    // A potion's ice (`seconds` given) holds them where they stand; a sword's only slows.
    else if (element === 'ice') { p.frozen = seconds ?? FREEZE_SECONDS; if (seconds) { p.frozenSolid = true; p.target = null; p.speed = 0; } }
  }

  /**
   * The afflictions running down; a burn takes BURN_DAMAGE a second. One
   * that burns to death leaves its drops in `fallen`, for Game to collect.
   * Returns whether it died.
   */
  suffer(p, dt) {
    if (p.stunned > 0) p.stunned = Math.max(0, p.stunned - dt);
    if (p.frozen > 0) p.frozen = Math.max(0, p.frozen - dt);
    else p.frozenSolid = false;
    if (!(p.burning > 0)) return false;
    p.burning = Math.max(0, p.burning - dt);
    p.burnTick -= dt;
    if (p.burnTick > 0) return false;
    p.burnTick += 1;
    p.hp -= p.fight ? p.fight.takes(p, BURN_DAMAGE) : BURN_DAMAGE;
    p.hurt = HURT_FLASH;
    if (p.hp > 0) return false;
    p.dead = true;
    if (p.kind === 'sky_king') this.onSkyKing?.(p); // PLAY-47: burnt down, he fell and his kingdom did not
    const drops = this.rollDrops(this.dropsOf(p));
    for (const [id, n] of Object.entries(p.loot ?? {})) drops[id] = (drops[id] ?? 0) + n;
    this.fallen.push({ p, drops });
    return true;
  }

  // ---- raids --------------------------------------------------------------

  /**
   * Once a night, more often than not: a few bandits from the nearest camp
   * set out for your settlement a little after dark. Daylight resets it.
   */
  raids(dt, home) {
    if (!this.night()) {
      this.raidedTonight = false;
      this.untilRaid = null;
      return;
    }
    if (this.raidedTonight || !home || !this.hostile()) return;
    if (this.untilRaid == null) {
      if (this.rand() >= (this.hardness?.().raids ?? RAID_CHANCE)) { this.raidedTonight = true; return; }
      this.untilRaid = this.between(RAID_DELAY);
    }
    this.untilRaid -= dt;
    if (this.untilRaid > 0) return;
    if (this.sendRaid(home)) this.raidedTonight = true;
  }

  /** The nearest bandit camp to `home` that's close enough to raid from. */
  campNear(home) {
    if (this.world.gen?.shaped?.natural) return nearestPlace(this.world.gen, home.x, home.z, ['camp'], RAID_RANGE);
    let best = null, bestD = RAID_RANGE;
    for (const lm of this.landmarks) {
      if (lm.kind !== 'camp') continue;
      const d = Math.hypot(lm.x - home.x, lm.z - home.z);
      if (d < bestD) { best = lm; bestD = d; }
    }
    return best;
  }

  /**
   * Two or three raiders, RAID_FROM out from your settlement on the side
   * their camp is. Returns them, or null when there's no camp near enough
   * or the ground there isn't loaded yet (it tries again next frame).
   */
  sendRaid(home) {
    const camp = this.campNear(home);
    if (!camp) { this.raidedTonight = true; return null; }
    const d = Math.hypot(camp.x - home.x, camp.z - home.z) || 1;
    const from = Math.min(RAID_FROM, d);
    let ox = home.x + ((camp.x - home.x) / d) * from, oz = home.z + ((camp.z - home.z) / d) * from;
    let y = surfaceAt(this.world, Math.floor(ox), Math.floor(oz));
    // A broader river or pond can cover the projected point. Use a nearby
    // loaded shore rather than retrying the same water cell all night.
    if(y==null) {
      search: for(let r=4;r<=24;r+=4)for(let k=0;k<8;k++) {
        const a=k*Math.PI/4,x=ox+Math.cos(a)*r,z=oz+Math.sin(a)*r;
        const floor=surfaceAt(this.world,Math.floor(x),Math.floor(z));
        if(floor!=null){ox=x;oz=z;y=floor;break search;}
      }
    }
    if (y == null) return null;
    const n = Math.max(1, 2 + Math.floor(this.rand() * 2) + (this.hardness?.().raiders ?? 0));
    const raiders = [];
    for (let i = 0; i < n; i++) {
      let x = ox + (this.rand() - 0.5) * 4, z = oz + (this.rand() - 0.5) * 4;
      let floor=surfaceAt(this.world,Math.floor(x),Math.floor(z));
      if(floor==null){x=ox;z=oz;floor=y;}
      const p = this.person('bandit', x, floor, z, {
        raider: true, stage: 'coming', settlement: home, home: { x: ox, z: oz },
      });
      raiders.push(p);
      this.list.push(p);
    }
    this.onRaid?.(compass(ox - home.x, oz - home.z), raiders);
    return raiders;
  }

  // ---- the Stone Kingdom's army ------------------------------------------------

  /**
   * One round of the war (config/war.js): `who` is [kind, count], sent from
   * `towards` — the Stone Kingdom's side — `edge` blocks out from your
   * settlement plus a little. They gather on ground that's loaded, nearer in
   * if they must. Returns them, or null when there's nowhere loaded to stand
   * (it tries again next frame).
   */
  sendWarband(home, towards, edge, who, round, { from = ARMY_FROM } = {}) {
    const d0 = Math.hypot(towards.x - home.x, towards.z - home.z) || 1;
    const ux = (towards.x - home.x) / d0, uz = (towards.z - home.z) / d0;
    let ox = null, oz = null, y = null;
    for (let r = edge + from; r >= 24; r -= 8) {
      const x = home.x + ux * r, z = home.z + uz * r;
      if (!isLoaded(this.world, x, z)) continue;
      const top = surfaceAt(this.world, Math.floor(x), Math.floor(z));
      if (top == null) continue;
      ox = x; oz = z; y = top;
      break;
    }
    if (ox == null) return null;
    const band = [];
    let beast = null;
    for (const [kind, count] of who) {
      for (let i = 0; i < count; i++) {
        // Across the road, not down it: -uz, ux is sideways.
        const side = (this.rand() - 0.5) * 2 * ARMY_SPREAD, back = this.rand() * 4;
        let x = ox - uz * side - ux * back, z = oz + ux * side - uz * back;
        const spec = WANDERERS[kind];
        // Water or a tree there: with the middle of the band, and never at its height in a trunk.
        let floor = surfaceAt(this.world, Math.floor(x), Math.floor(z));
        if (floor == null) { x = ox; z = oz; floor = y; }
        const p = this.person(kind, x, floor, z, {
          war: true, round,
          // Who comes for your storehouses; the beast and the Warlord come for you.
          raider: !spec.siege && !spec.beast && kind !== 'warlord',
          stage: 'coming', settlement: home, home: { x: ox, z: oz },
          name: kind === 'warlord' ? 'Vorhak' : undefined,
        });
        // Engines and beasts are named for what they are, not like people.
        if (spec.siege || spec.beast) p.name = spec.one.replace(/^(an?|uma?|una?|the|o|el) /i, '').replace(/^./, (c) => c.toUpperCase());
        else if (!p.name) p.name = WANDERER_NAMES[Math.floor(this.rand() * WANDERER_NAMES.length)];
        if (spec.beast) beast = p;
        band.push(p);
      }
    }
    // The Warlord on his beast's back.
    const lord = band.find((p) => p.kind === 'warlord');
    if (lord && beast) { lord.mount = beast; beast.rider = lord; lord.x = beast.x; lord.z = beast.z; lord.y = beast.y + MOUNTED; }
    this.list.push(...band);
    return band;
  }

  /** Whether `p` is up on a beast that's still standing — then it moves with it. */
  riding(p) {
    const m = p.mount;
    if (!m) return false;
    if (m.dead) { p.mount = null; return false; }
    p.x = m.x; p.z = m.z; p.y = m.y + MOUNTED;
    p.facing = m.facing;
    return true;
  }

  /** An archer looses at you: aimed where you are, dropping a little on the way. `foe` when it is at a soldier of yours. */
  loose(p, player, foe = null) {
    const from = { x: p.x, y: p.y + 1.45, z: p.z };
    const dx = player.x - from.x, dy = player.y + 1.1 - from.y, dz = player.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    const t = d / ARROW_SPEED;
    this.arrows.push({
      x: from.x, y: from.y, z: from.z,
      vx: dx / t, vz: dz / t, vy: dy / t + 0.5 * ARROW_GRAVITY * t,
      from: p, age: 0, stuck: false, ...(foe ? { foe } : {}),
    });
  }

  /** Arrows on their way: into you, into a wall, or into the ground. */
  flyArrows(dt, player) {
    if (!this.arrows.length) return;
    const STEPS = 4, h = dt / STEPS;
    for (const a of this.arrows) {
      a.age += dt;
      if (a.stuck) continue;
      for (let i = 0; i < STEPS && !a.stuck && !a.done; i++) {
        a.vy -= ARROW_GRAVITY * h;
        a.x += a.vx * h; a.y += a.vy * h; a.z += a.vz * h;
        const f = a.foe;
        if (f && f.hp > 0 && Math.hypot(a.x - f.x, a.z - f.z) < 0.7 && a.y > f.y - 0.1 && a.y < f.y + 1.9) {
          a.done = true;
          this.onFoe?.(a.from, f, WANDERERS[a.from.kind]?.hits ?? 2);
        } else if (Math.hypot(a.x - player.x, a.z - player.z) < 0.55 && a.y > player.y - 0.1 && a.y < player.y + 1.9) {
          a.done = true;
          this.onAttack?.(a.from, Math.round((WANDERERS[a.from.kind]?.hits ?? 2) * (a.from.fierce ?? 1)));
        } else if (a.y < 0 || this.world.collisionBoxAt(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z))) {
          a.stuck = true;
        }
      }
    }
    this.arrows = this.arrows.filter((a) => !a.done && a.age < ARROW_LIFE);
  }

  /**
   * What a siege engine goes for: the nearest point of the nearest of your
   * buildings, or the middle of your settlement when there are none. One it
   * has already rolled to the middle of (`past`) is done with.
   */
  siegeGoal(p) {
    let best = null;
    for (const { region } of this.buildings()) {
      if (p.past?.includes(`${region.minX},${region.minY},${region.minZ}`)) continue;
      const x = Math.max(region.minX, Math.min(region.maxX + 1, p.x));
      const z = Math.max(region.minZ, Math.min(region.maxZ + 1, p.z));
      const d = Math.hypot(x - p.x, z - p.z);
      if (!best || d < best.d) best = { x, z, d, region };
    }
    if (best) return best;
    const s = p.settlement;
    return s ? { x: s.x, z: s.z, d: Math.hypot(s.x - p.x, s.z - p.z), region: null } : null;
  }

  /**
   * A battering ram rolls for your nearest building, and whatever stands in
   * its way inside your land — a wall, a gate, the building itself — it
   * beats on until it gives.
   */
  ram(p, dt, spec) {
    p.cooldown = Math.max(0, p.cooldown - dt);
    const goal = this.siegeGoal(p);
    if (!goal) { p.target = null; p.speed = 0; return; }
    // At the building: on into the middle of it.
    const r = goal.region;
    const to = goal.d < 1.2 && r ? { x: (r.minX + r.maxX + 1) / 2, z: (r.minZ + r.maxZ + 1) / 2 } : goal;
    const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1;
    // In the middle with nothing left in its way: on to the next one. A village has an open
    // crossing there, and a ram used to stop on it for good, so the round never ended.
    if (r && to !== goal && d <= 0.5) (p.past ??= []).push(`${r.minX},${r.minY},${r.minZ}`);
    const ax = Math.floor(p.x + (dx / d) * 0.9), az = Math.floor(p.z + (dz / d) * 0.9);
    const stuck = groundAt(this.world, ax + 0.5, az + 0.5, p.y, TALL) == null;
    const y0 = Math.floor(p.y);
    const cells = stuck && this.inLand(ax, az)
      ? [y0, y0 + 1, y0 + 2].filter((y) => this.world.collisionBoxAt(ax, y, az)).map((y) => ({ x: ax, y, z: az })) : [];
    // Held by water or a drop there is nothing to beat on: it used to stand at a stream
    // swinging at the air, and the round never ended. It goes round instead (regroup).
    if (cells.length) {
      p.target = null; p.speed = 0;
      p.facing = Math.atan2(dx, dz);
      if (p.cooldown > 0) return;
      p.cooldown = spec.every;
      p.swing = 0.35;
      this.onBatter?.(p, cells);
      return;
    }
    p.target = d > 0.3 ? to : null;
    p.speed = spec.speed;
  }

  /** A siege catapult: up to throwing distance of your buildings, then a stone every few seconds. */
  catapult(p, dt, spec) {
    p.cooldown = Math.max(0, p.cooldown - dt);
    const goal = this.siegeGoal(p);
    if (!goal) { p.target = null; p.speed = 0; return; }
    if (goal.d > spec.range) {
      p.target = { x: goal.x, z: goal.z };
      p.speed = spec.speed;
      return;
    }
    p.target = null; p.speed = 0;
    p.facing = Math.atan2(goal.x - p.x, goal.z - p.z);
    if (p.cooldown > 0) return;
    p.cooldown = spec.every;
    p.swing = 0.6;
    this.onThrow?.(p, { x: goal.x, z: goal.z });
  }

  // ---- fighting -----------------------------------------------------------

  /**
   * A blow from you, at (fromX, fromZ). Only a bandit can be fought; for
   * anyone else this is null and the swing goes on to whatever's behind.
   * Hitting one makes the whole camp angry, whatever the age.
   *
   * `you` is set for a blow of your own by hand: { charged }. Only those meet
   * a raised shield, and only those do more to somebody off balance.
   */
  hit(p, damage, fromX, fromZ, power = 1, you = null) {
    const spec = WANDERERS[p.kind];
    if (!spec?.hp) return null;
    if (you && this.shieldUp(p) && this.inFront(p, fromX, fromZ, FOE_SHIELD.arc)) {
      p.angry = true;
      p.noticed = true;
      if (you.charged) p.shieldDown = FOE_SHIELD.down;
      else {
        p.blocks = (p.blocks ?? 0) + 1;
        if (p.blocks >= FOE_SHIELD.blocks) { p.blocks = 0; p.shieldDown = FOE_SHIELD.down; }
        return { killed: false, drops: {}, blocked: true, dropped: p.shieldDown > 0 };
      }
    }
    if (you && this.offBalance(p)) damage *= FOES.openDamage;
    // In the middle of a swing they lean into it: a light blow hardly moves them.
    if (you && !you.charged && p.winding) power *= FOES.braced;
    if (p.fight && !(damage = p.fight.takes(p, damage))) return { killed: false, drops: {}, shrugged: true };
    if (p.spare) damage = Math.min(damage, p.hp - 1); // PLAY-47: his fight has not begun
    p.hp -= damage;
    p.hurt = HURT_FLASH;
    p.angry = true;
    p.noticed = true; // POT-4
    // Someone who doesn't fight runs for it.
    if (spec.flees) p.fear = Math.max(p.fear ?? 0, FLEE_SECONDS);
    p.detour = 0;
    if (p.landmark) for (const q of this.list) if (q.landmark === p.landmark && q.captive == null) q.angry = true;
    if (p.hp <= 0) {
      p.dead = true;
      if (p.kind === 'sky_king') this.onSkyKing?.(p);
      const drops = this.rollDrops(this.dropsOf(p));
      for (const [id, n] of Object.entries(p.loot ?? {})) drops[id] = (drops[id] ?? 0) + n;
      return { killed: true, drops };
    }
    // Knocked back along the blow with a small hop (bodies.js: about half a
    // block for a fist, `power` more for a sword) — not a siege engine or a
    // beast that size. It is carried out a frame at a time in move(), only
    // ever along the ground or down off it, never up a step: a blow used to
    // lift a bandit you'd trapped in a hole straight out over its edge
    // (reported: "locked one in a hole and when I beat them they go out of
    // the hole").
    if (spec.siege || spec.beast || spec.noKnock || p.mount) return { killed: false, drops: {} };
    knock(p, fromX, fromZ, power);
    return { killed: false, drops: {} };
  }

  /** Whether `p` holds a shield between you and them just now: not while they swing, and not once it is knocked down. */
  shieldUp(p) {
    return SHIELD_FOES.has(p.kind) && !p.winding && !(p.strike > 0) && !(p.shieldDown > 0) && !(p.open > 0)
      && !(p.stunned > 0) && !(p.frozen > 0) && !(p.fear > 0) && !!p.engaged;
  }

  /** Whether (x, z) is in the `arc` degrees `p` looks at. */
  inFront(p, x, z, arc) {
    const looks = p.faces ?? p.facing;
    if (looks == null) return true;
    const a = Math.atan2(x - p.x, z - p.z) - looks;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= (arc * DEG) / 2;
  }

  /** Off balance: after a heavy blow of their own, or thrown back by yours. */
  offBalance(p) { return p.open > 0 || p.floored > 0; }

  /**
   * Thrown off by a heavy blow or a parry: their swing is over, and for
   * `seconds` they do nothing. `floored` puts them on their back. The strong
   * ones shake it off at once if it was not long since the last time, unless
   * `sure`. Returns whether it took.
   */
  stagger(p, seconds, { floored = false, sure = false } = {}) {
    const spec = WANDERERS[p.kind];
    if (!spec?.hp || p.dead || spec.siege) return false;
    if ((spec.god || spec.hp >= BOSS_HP) && !sure) {
      if (this.clock - (p.staggeredAt ?? -Infinity) < BOSS_STAGGER_EVERY) return false;
      seconds *= 0.7;
    }
    p.staggeredAt = this.clock;
    p.winding = null; p.windup = 0; p.turn = 0;
    p.stunned = Math.max(p.stunned ?? 0, seconds);
    p.open = Math.max(p.open ?? 0, seconds);
    p.shieldDown = Math.max(p.shieldDown ?? 0, seconds);
    if (floored && !spec.god && !spec.beast && !p.mount) p.floored = Math.max(p.floored ?? 0, seconds);
    p.cooldown = Math.max(p.cooldown ?? 0, 0.3);
    return true;
  }

  /**
   * Who is round you, and whose turn it is. No more than FOES.swingers have
   * the turn at once (fewer on Calm); a strong one always gets one of them.
   * `engaged` was set by fight() a frame ago, for whoever came at you by hand.
   */
  takeTurns(dt, player) {
    this.near.length = 0;
    this.turns = 0;
    let boss = 0;
    for (const p of this.list) {
      const on = p.engaged && !p.dead && Math.abs(player.x - p.x) < ROUND_YOU && Math.abs(player.z - p.z) < ROUND_YOU;
      if (!on) { p.turn = 0; continue; }
      const spec = WANDERERS[p.kind];
      // The god in his cube takes no turns, and his helpers wait for theirs.
      if (p.fight) { this.near.push(p); boss = 1; p.around = Math.atan2(p.x - player.x, p.z - player.z); continue; }
      p.strong = !!spec.god || spec.hp >= BOSS_HP;
      if (p.turn > 0) {
        if (!p.winding) p.turn = Math.max(0, p.turn - dt);
        if (p.turn > 0) this.turns++;
      }
      if (p.strong) boss = 1;
      this.near.push(p);
    }
    this.mostTurns = this.hardness?.().swingers ?? FOES.swingers;
    this.keptTurns = boss;
  }

  /** Takes the turn to swing for `p`, if there is one going. */
  myTurn(p) {
    if (p.turn > 0) return true;
    if (this.turns >= this.mostTurns - (p.strong ? 0 : this.keptTurns)) return false;
    p.turn = TURN_LASTS;
    this.turns++;
    return true;
  }

  /**
   * Where `p` stands round you: `r` off, on the side they are on, a little
   * aside of whoever else is there. One at a time, that is a ring round you.
   */
  placeRound(p, player, d, r) {
    let push = 0;
    for (const q of this.near) {
      if (q === p) continue;
      const a = Math.atan2(Math.sin(p.around - q.around), Math.cos(p.around - q.around)), gap = FOES.apart * DEG - Math.abs(a);
      if (gap > 0) push += gap * (a === 0 ? (p.id < q.id ? -1 : 1) : Math.sign(a));
    }
    const straight = Math.abs(d - r) > 0.25;
    if (Math.abs(push) > 0.12) {
      const a = p.around + Math.max(-0.5, Math.min(0.5, push));
      const x = player.x + Math.sin(a) * r, z = player.z + Math.cos(a) * r, far = Math.hypot(x - p.x, z - p.z) || 1;
      // Never off into a wall or a drop to get there: then it is straight on.
      if (this.footing(p, p.x + ((x - p.x) / far) * 0.4, p.z + ((z - p.z) / far) * 0.4) != null) return { x, z };
    }
    return straight ? { x: player.x + Math.sin(p.around) * r, z: player.z + Math.cos(p.around) * r } : null;
  }

  /** The start of a swing at you: long enough to see, longer for a heavy one. */
  windUp(p, spec) {
    const b = this.blow(spec);
    // Fewer swing at once than there are round you, so those who do put more into it.
    const more = this.near.length - this.mostTurns;
    if (more > 0) b.hits = Math.floor(b.hits * Math.min(FOES.pressedMost, 1 + FOES.pressed * more) + this.rand());
    if (p.fierce) b.hits = Math.round(b.hits * p.fierce); // END-3
    p.winding = b;
    p.windup = p.windFor = b.heavy ? spec.windup ?? FOES.heavy : FOES.light[0] + this.rand() * (FOES.light[1] - FOES.light[0]);
    this.onWindup?.(p, b);
  }

  /**
   * A swing going on: they come on a step while a light one is in the air,
   * and stand planted for the end of a heavy one. It lands if you are still there.
   * `dy` is how far you are above them.
   */
  carryOnSwing(p, dt, player, spec, d, dy) {
    p.faces = p.facing = Math.atan2(player.x - p.x, player.z - p.z);
    const b = p.winding;
    if (d > spec.reach * 0.75 && (!b.heavy || (!spec.windup && p.windup > p.windFor / 2))) { p.target = { x: player.x, z: player.z }; p.speed = spec.run * FOES.step; }
    else { p.target = null; p.speed = 0; }
    p.windup -= dt;
    if (p.windup > 0) return;
    p.winding = null;
    p.windup = 0;
    p.turn = 0;
    p.strike = STRIKE_SHOWS;
    // The wind-up is part of the time between two blows, so they come as often as ever.
    p.cooldown = Math.max(0.1, this.nextBlow(spec) - (b.heavy && spec.windup ? 0 : p.windFor));
    if (b.heavy) { p.open = FOES.open; p.cooldown = Math.max(p.cooldown, FOES.open); }
    if (d <= spec.reach + (b.heavy ? FOES.heavySlack : FOES.slack) && dy) this.onAttack?.(p, b.hits, b);
    else this.onMiss?.(p, b);
  }

  /**
   * A god calls their creatures (world/godCube.js): three at a time from the
   * spots round the hall, every SUMMON_EVERY seconds — twice as often once
   * the god is hurt below half — while there are fewer than MAX_MINIONS.
   */
  summon(p, dt, spec) {
    p.summonIn = (p.summonIn ?? SUMMON_EVERY / 2) - dt * (p.hp < spec.hp / 2 ? 2 : 1);
    if (p.summonIn > 0) return;
    p.summonIn = SUMMON_EVERY;
    const lm = p.landmark;
    const alive = this.list.filter((q) => q.kind === spec.minion && q.landmark === lm && !q.dead).length;
    const spots = lm?.spawns ?? [];
    for (let i = 0; i < Math.min(3, MAX_MINIONS - alive) && spots.length; i++) {
      const at = spots[Math.floor(this.rand() * spots.length)];
      this.list.push(this.person(spec.minion, at.x, at.y, at.z, { landmark: lm, home: { x: at.x, z: at.z }, angry: true }));
    }
  }

  /**
   * A landmark's people, all of them angry at once — the tree tribe, when
   * you take from their chests. Returns how many saw it (the living ones
   * there now); none, and nobody minds.
   */
  anger(lm) {
    const there = this.list.filter((q) => q.landmark === lm && !q.dead && q.captive == null);
    for (const q of there) {
      q.angry = true;
      if (WANDERERS[q.kind]?.chases) q.perch = null;
      // Those who don't fight run from you.
      if (WANDERERS[q.kind]?.flees) q.fear = Math.max(q.fear ?? 0, FLEE_SECONDS);
    }
    return there.length;
  }

  /** A captive let go: out of the stockade, through the fort's gate, and away home. */
  release(p) {
    const lm = p.landmark;
    if (!lm) return;
    p.freed = true;
    p.landmark = null;
    p.route = [[-3.2, 2.5], [-3.2, 6.5], [0.5, 12.5], [0.5, 70]].map(([dx, dz]) => ({ x: lm.x + dx, z: lm.z + dz }));
    p.goal = p.route.shift();
  }

  /** Peace made: every one of `kind` lays off you. */
  calm(kind) {
    for (const p of this.list) if (p.kind === kind) { p.angry = false; p.target = null; p.speed = 0; }
  }

  /** A bandit losing its nerve for `seconds` — it breaks and runs (Phase 7d). */
  scare(p, seconds) {
    if (!WANDERERS[p.kind]?.hp) return;
    p.fear = Math.max(p.fear ?? 0, seconds);
  }

  /** What someone may drop. A fort's garrison carries small change: the prize is in the captain's chest (config/siege.js). */
  dropsOf(p) { return p.besieged ? GARRISON_DROPS : WANDERERS[p.kind].drops; }

  rollDrops(drops = {}) {
    const out = {};
    for (const [key, [lo, hi]] of Object.entries(drops)) {
      const n = lo + Math.floor(this.rand() * (hi - lo + 1));
      const id = key === ANY_FRUIT ? FRUITS[Math.floor(this.rand() * FRUITS.length)] : key;
      if (n > 0) out[id] = (out[id] ?? 0) + n;
    }
    return out;
  }

  count(kind) {
    return this.list.filter((p) => p.kind === kind).length;
  }

  gone(p, player) {
    if (p.still) return false;
    if (p.landmark) {
      // Back up on the grass, the town below is let go of.
      if (p.landmark.kind === 'goblin_town' ? (this.towns?.() ?? []).includes(p.landmark) :
        Math.hypot(p.landmark.x - player.x, p.landmark.z - player.z) <= (p.landmark.leave ?? LEAVE)) return false;
      this.present.delete(p.landmark);
      return true;
    }
    // The army doesn't melt away because you walked off: it's at your walls.
    if (p.war) return !!p.done;
    return p.done || Math.hypot(p.x - player.x, p.z - player.z) > LEAVE + 40;
  }

  person(kind, x, y, z, extra = {}) {
    const spec = WANDERERS[kind];
    const names = spec.goblin ? GOBLIN_NAMES : WANDERER_NAMES;
    return {
      id: this.nextId++, kind, x, y, z,
      name: names[Math.floor(this.rand() * names.length)],
      colour: spec.colours[Math.floor(this.rand() * spec.colours.length)],
      target: null, speed: 0, timer: this.rand() * 3, detour: 0, vy: 0,
      hp: spec.hp ?? null, hurt: 0, cooldown: 0,
      ...(spec.helm != null ? { helm: spec.helm } : {}),
      ...(spec.skin != null ? { skin: spec.skin } : {}),
      ...extra,
    };
  }

  // ---- arriving -----------------------------------------------------------

  /** The hermit at their door, or three or four bandits round their fire. */
  populate(lm) {
    if (!isLoaded(this.world, lm.x, lm.z)) return;
    this.present.add(lm);
    const home = { x: lm.x + 0.5, z: lm.z + 0.5 };
    if (lm.kind === 'kingdom') {
      // The King on his throne, a guard at every post (Phase 7e). The city's
      // floor is level, so they stand on it wherever they are.
      this.list.push(this.person('king', lm.king.x, lm.y + (lm.king.dy ?? 0), lm.king.z, { landmark: lm, home: { x: lm.king.x, z: lm.king.z }, name: 'the Stone King', facing: lm.king.facing }));
      for (const post of lm.posts) {
        this.list.push(this.person('guard', post.x, lm.y, post.z, { landmark: lm, home: { x: post.x, z: post.z }, post: post.role }));
      }
      return;
    }
    if (lm.kind === 'sky') {
      // The Sky King in his throne room, a guard at every post; all of
      // them up on the island's floor.
      this.list.push(this.person('sky_king', lm.king.x, lm.y + (lm.king.dy ?? 0), lm.king.z, { landmark: lm, home: { x: lm.king.x, z: lm.king.z }, name: 'the Sky King', facing: lm.king.facing }));
      for (const post of lm.posts) {
        this.list.push(this.person('sky_guard', post.x, post.y ?? lm.y, post.z, { landmark: lm, home: { x: post.x, z: post.z } }));
      }
      (lm.royal ?? []).forEach((post, i) => this.list.push(this.royalGuard(lm, post, i, post)));
      this.royalDue.delete(lm);
      return;
    }
    if (lm.kind === 'hermit') {
      this.list.push(this.person('hermit', lm.x + 0.5, lm.y, lm.z + 3.5, { landmark: lm, home }));
      return;
    }
    // END-2: a fort you took has your own watch in it.
    if (lm.kind === 'outpost' && this.fortHeld?.(lm)) {
      for (const [dx, dz] of WATCH) {
        const x = lm.x + 0.5 + dx, z = lm.z + 0.5 + dz;
        this.list.push(this.person('fort_watch', x, lm.y, z, { landmark: lm, home: { x, z } }));
      }
      return;
    }
    if (lm.kind === 'city' || lm.kind === 'outpost' || lm.kind === 'caravan' || lm.kind === 'mossfolk') {
      // Guards at the gates, merchants at their stalls, citizens in the streets.
      for (const at of lm.people ?? []) {
        if (at.captive != null && this.captiveFreed?.(lm, at.captive)) continue;
        const x = lm.x + at.dx, z = lm.z + at.dz, y = lm.y + at.dy;
        this.list.push(this.person(at.kind, x, y, z, { landmark: lm, home: { x, z }, ...(at.trader ? { trader: at.trader } : {}), ...(at.captive != null ? { captive: at.captive, facing: at.facing } : {}) }));
      }
      return;
    }
    if (lm.kind === 'goblin_town') {
      // On every storey of the rock (world/goblinTown.js). `perch`: nobody steps off their own floor.
      const from = Math.floor(this.rand() * GOBLIN_NAMES.length);
      for (const [i, at] of lm.people.entries()) {
        const x = lm.x + at.dx, z = lm.z + at.dz, y = lm.y + at.dy;
        this.list.push(this.person(at.kind, x, y, z, { landmark: lm, home: { x, z }, perch: y, name: at.name ?? GOBLIN_NAMES[(from + i) % GOBLIN_NAMES.length], ...(at.trader ? { trader: at.trader } : {}) }));
      }
      return;
    }
    if (lm.kind === 'rival') {
      // A rival's city (world/rivals.js): its garrison — as many as they're
      // strong — in their colour, and its citizens. Taken and not yet
      // rebuilt, nobody's guarding it.
      const st = this.rivalState?.(lm) ?? { garrison: 4, fallen: false, colour: null };
      let guards = st.fallen ? 0 : st.garrison;
      for (const at of lm.people ?? []) {
        if (at.kind === 'rival_guard' && guards-- <= 0) continue;
        const x = lm.x + at.dx, z = lm.z + at.dz, y = lm.y + at.dy;
        const p = this.person(at.kind, x, y, z, { landmark: lm, home: { x, z } });
        if (at.kind === 'rival_guard' && st.colour != null) p.colour = st.colour;
        this.list.push(p);
      }
      return;
    }
    if (lm.kind === 'tribe') {
      // Up on the decks and the tower, one at each perch. `perch` is the
      // floor they stand on: they never step below it (they never come down).
      for (const at of lm.perches ?? []) {
        const x = lm.x + at.dx, z = lm.z + at.dz, y = lm.y + at.dy;
        this.list.push(this.person('tribe', x, y, z, { landmark: lm, home: { x, z }, perch: y }));
      }
      return;
    }
    const n = 3 + Math.floor(this.rand() * 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.rand() * 0.5;
      const x = lm.x + 0.5 + Math.cos(a) * 3, z = lm.z + 0.5 + Math.sin(a) * 3;
      const y = surfaceAt(this.world, Math.floor(x), Math.floor(z)) ?? lm.y;
      this.list.push(this.person('bandit', x, y, z, { landmark: lm, home }));
    }
  }

  /** A royal guard for post `i` beside the King, standing at `at`. */
  royalGuard(lm, post, i, at) {
    return this.person('royal_guard', at.x, lm.y + (at.dy ?? 0), at.z, { landmark: lm, home: { x: post.x, z: post.z }, post: i, name: 'a royal guard' });
  }

  /**
   * Two royal guards at the King's side, always, while he lives (asked
   * for directly): a fallen one's place is filled ROYAL_EVERY seconds
   * later by another, marching in from the palace door.
   */
  royalWatch(dt) {
    for (const lm of this.present) {
      if (lm.kind !== 'sky' || !lm.royal?.length) continue;
      const king = this.list.find((p) => p.landmark === lm && p.kind === 'sky_king');
      if (!king || king.dead) continue;
      const guards = this.list.filter((p) => p.landmark === lm && p.kind === 'royal_guard' && !p.dead);
      if (guards.length >= lm.royal.length) { this.royalDue.delete(lm); continue; }
      const due = (this.royalDue.get(lm) ?? ROYAL_EVERY) - dt;
      if (due > 0) { this.royalDue.set(lm, due); continue; }
      this.royalDue.delete(lm);
      const i = lm.royal.findIndex((_, k) => !guards.some((g) => g.post === k));
      const p = this.royalGuard(lm, lm.royal[i], i, lm.palaceDoor ?? lm.royal[i]);
      this.list.push(p);
      this.onRoyal?.(p);
    }
  }

  /** Someone crossing the country, on a line that passes near you. */
  sendExplorer(player) {
    const a = this.rand() * Math.PI * 2;
    const x = player.x + Math.cos(a) * 70, z = player.z + Math.sin(a) * 70;
    const y = surfaceAt(this.world, Math.floor(x), Math.floor(z));
    if (y == null) return null;
    const on = a + Math.PI + (this.rand() - 0.5) * 0.7;
    const goal = { x: player.x + Math.cos(on) * 110, z: player.z + Math.sin(on) * 110 };
    const p = this.person('explorer', x, y, z, { goal, gifts: rollExplorerGifts(this.rand) });
    this.list.push(p);
    return p;
  }

  /** Someone walking in to your settlement with news. */
  sendMessenger(home) {
    // From dry ground: by a lake or the sea, the first way tried is often water.
    let x, z, y = null;
    for (let tries = 0, a = this.rand() * Math.PI * 2; y == null && tries < 12; tries++, a += Math.PI / 6) {
      x = home.x + Math.cos(a) * 60; z = home.z + Math.sin(a) * 60;
      y = surfaceAt(this.world, Math.floor(x), Math.floor(z));
    }
    if (y == null) return null;
    const p = this.person('messenger', x, y, z, { goal: { x: home.x, z: home.z }, stage: 'coming', settlement: home });
    this.list.push(p);
    return p;
  }

  /** The places people here know of. */
  talkedOf(at) {
    const gen = this.world.gen;
    return gen?.shaped?.natural ? [...this.landmarks, ...talkedOf(gen, Math.round(at.x), Math.round(at.z))] : this.landmarks;
  }

  /** One line of news, pointing the way to somewhere real when there is one. */
  newsFrom(home) {
    const known = this.talkedOf(home), lm = known.length && this.rand() < 0.75
      ? known[Math.floor(this.rand() * known.length)]
      : null;
    const lines = lm ? (NEWS[lm.kind] ?? NEWS.quiet) : NEWS.quiet;
    const line = lines[Math.floor(this.rand() * lines.length)];
    return lm ? line.replace('{dir}', compass(lm.x - home.x, lm.z - home.z)) : line;
  }

  // ---- behaving -----------------------------------------------------------

  think(p, dt, player) {
    const spec = WANDERERS[p.kind];
    // Set again below by whoever comes at you by hand this frame.
    p.engaged = false;
    p.faces = null;
    // Called off — the round lost, or the war over: home the way they came.
    if (p.retreat) {
      p.mount = null;
      p.target = p.home;
      p.speed = spec.run ?? spec.speed;
      // Out of sight over the hills soon enough, whether they reach it or not.
      p.retreating = (p.retreating ?? 0) + dt;
      if (p.retreating > 25 || Math.hypot(p.home.x - p.x, p.home.z - p.z) < 3) p.done = true;
      return;
    }
    if (spec.siege === 'ram') return this.ram(p, dt, spec);
    if (spec.siege === 'catapult') return this.catapult(p, dt, spec);
    const fights = p.besieged || spec.hollow || p.kind === 'bandit' || p.kind === 'guard' || p.kind === 'tribe' || p.kind === 'city_guard' || p.kind === 'goblin_guard' || spec.garrison || spec.sky || p.war
      || spec.god || p.kind === 'shade' || p.kind === 'seraph';
    if (fights) p.cooldown = Math.max(0, p.cooldown - (spec.god && p.hp < spec.hp / 2 ? dt * 1.6 : dt));
    if (spec.god && !p.dead) this.summon(p, dt, spec);
    // Up on his beast, the Warlord only swings: the beast does the going.
    if (p.mount && !p.mount.dead) {
      const d = Math.hypot(player.x - p.x, player.z - p.z), level = Math.abs(player.y - (p.y - MOUNTED)) < 2.5;
      if (p.winding) this.carryOnSwing(p, dt, player, spec, d - 0.6, level);
      else if (d <= spec.reach + 0.6 && level && p.cooldown <= 0) this.windUp(p, spec);
      return;
    }
    if (p.detour > 0) { p.detour -= dt; return; }
    if (fights && this.fight(p, dt, player, spec)) return;
    // The King doesn't leave his throne.
    if (p.kind === 'king' || p.kind === 'sky_king') { p.target = null; p.speed = 0; return; }
    // Nor a merchant their stall, nor a goblin keeper theirs, unless they're running from you.
    if ((p.kind === 'merchant' || (spec.goblin && !spec.speed)) && !(p.fear > 0)) { p.target = null; p.speed = 0; return; }
    // Struck, someone who doesn't fight runs from you.
    if (spec.flees && p.fear > 0) {
      const dx = p.x - player.x, dz = p.z - player.z;
      const d = Math.hypot(dx, dz) || 1;
      p.target = { x: p.x + (dx / d) * 6, z: p.z + (dz / d) * 6 };
      p.speed = spec.run;
      return;
    }

    if (p.kind === 'hermit' || p.kind === 'bandit' || p.kind === 'guard' || p.kind === 'sky_guard' || p.kind === 'royal_guard' || p.kind === 'tribe'
      || p.kind === 'citizen' || p.kind === 'fort_watch' || p.kind === 'futurian' || p.kind === 'city_guard' || spec.goblin || spec.garrison || spec.god || spec.hollow || p.kind === 'shade' || p.kind === 'seraph') {
      const dx = p.x - player.x, dz = p.z - player.z;
      const d = Math.hypot(dx, dz) || 1;
      // Bandits don't come to you — not yet. They back off and watch.
      if (spec.wary && d < spec.wary) {
        p.target = this.withinRoam(p, p.x + (dx / d) * 3, p.z + (dz / d) * 3);
        p.speed = spec.speed;
        return;
      }
      p.timer -= dt;
      if (p.timer > 0) return;
      p.timer = 3 + this.rand() * 5;
      if (this.rand() < 0.5) { p.target = null; p.speed = 0; return; }
      const a = this.rand() * Math.PI * 2, r = this.rand() * spec.roam;
      p.target = { x: p.home.x + Math.cos(a) * r, z: p.home.z + Math.sin(a) * r };
      p.speed = spec.speed * 0.7;
      return;
    }

    if (p.kind === 'messenger' && p.stage === 'lingering') {
      p.linger -= dt;
      if (p.linger > 0) return;
      const a = this.rand() * Math.PI * 2;
      p.goal = { x: p.x + Math.cos(a) * 150, z: p.z + Math.sin(a) * 150 };
      p.stage = 'leaving';
    }

    // Nowhere to be going (someone of a landmark this hasn't been taught):
    // they stand, rather than the whole tick falling over.
    if (!p.goal) { p.target = null; p.speed = 0; return; }
    p.target = p.goal;
    p.speed = spec.speed;
    if (Math.hypot(p.goal.x - p.x, p.goal.z - p.z) > (p.route ? 0.8 : 3)) return;
    if (p.route?.length) { p.goal = p.route.shift(); return; }
    if (p.kind === 'messenger' && p.stage === 'coming') {
      p.stage = 'lingering';
      p.linger = LINGER;
      p.target = null;
      p.speed = 0;
      this.onNews?.(p, this.newsFrom(p.settlement));
      return;
    }
    p.done = true;
  }

  /**
   * What a bandit does about you, when it's anything at all: run if it's
   * badly hurt, come at you if it's hostile and you're near, and on a raid,
   * make for a storehouse and then for home. Returns whether that decided
   * the bandit's move this frame; false leaves it to the camp's idling.
   */
  fight(p, dt, player, spec) {
    // POT-4: invisible, you are not seen until you hit them (raids and wars go on).
    if (!p.noticed && !p.raider && !p.war && this.unseen?.()) return false;
    const dx = player.x - p.x, dz = player.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    const hostile = this.hostileOf(p);

    // Badly hurt, or frightened (the black guardian — scare()): it runs.
    // A round's attackers fight to the end (owner, 8 November: the round
    // ends only when every one of them is dead); frightened, they fall back
    // and come again.
    if ((p.hp <= spec.fleeBelow && !p.war) || p.fear > 0) {
      if (d > spec.aggro * 2) {
        // Got away. A camp bandit licks its wounds; a raider goes home —
        // with whatever it took, if it took anything.
        if (p.war) return false;
        if (p.raider) { p.done = true; p.escaped = hasLoot(p); return true; }
        p.recover = (p.recover ?? 0) + dt;
        if (p.recover >= RECOVER_EVERY) { p.recover = 0; p.hp += 1; }
        return false;
      }
      p.target = { x: p.x - (dx / d) * 6, z: p.z - (dz / d) * 6 };
      p.speed = spec.run;
      return true;
    }

    // A swing on its way: you see it coming, and can step back or aside.
    if (p.winding) {
      p.engaged = true;
      this.carryOnSwing(p, dt, player, spec, d, Math.abs(player.y - p.y) < 2);
      return true;
    }

    const leashed = p.landmark && Math.hypot(player.x - p.home.x, player.z - p.home.z) > (spec.leash ?? LEASH);
    // Bolder in the dark: they come from further off.
    const aggro = spec.aggro * (this.night() ? 1.6 : 1);
    // An archer keeps its distance and shoots.
    if (hostile && spec.shoots && d < spec.shoots && Math.abs(player.y - p.y) < (spec.shootsDown ?? 6)) {
      const keep = spec.standOff;
      // With you right on top of it, it runs: a moment at a time, and then it has to breathe.
      p.backing = d < ARCHER_BACK.near && !(p.backing > 0) && !(p.backing < 0) ? ARCHER_BACK.run : p.backing;
      if (p.backing > 0) { p.backing -= dt; if (p.backing <= 0) p.backing = -ARCHER_BACK.rest; } else if (p.backing < 0) p.backing = Math.min(0, p.backing + dt);
      p.target = d < keep - 2 ? { x: p.x - (dx / d) * 4, z: p.z - (dz / d) * 4 }
        : d > keep + 2 ? { x: player.x - (dx / d) * keep, z: player.z - (dz / d) * keep } : null;
      p.speed = p.backing > 0 ? spec.run ?? spec.speed : spec.speed;
      if (!p.target) p.facing = Math.atan2(dx, dz);
      if (p.cooldown <= 0) { p.cooldown = spec.every; this.loose(p, player); }
      return true;
    }
    // One of your soldiers nearer than you is who it fights.
    let foe = null, fd = d;
    if (hostile && (p.war || p.raider || spec.sky || p.besieged)) {
      for (const f of this.foes()) {
        if (f.hp <= 0) continue;
        const e = Math.hypot(f.x - p.x, f.z - p.z);
        if (e < fd && Math.abs(f.y - p.y) < 4) { fd = e; foe = f; }
      }
      // A round's attackers go for any villager; a raiding bandit, only for
      // the ones who have taken up arms against it (VIL-6, `fighting`).
      if (p.war || p.raider) for (const f of this.villagers()) {
        if (f.hp <= 0 || (!p.war && !f.fighting)) continue;
        const e = Math.hypot(f.x - p.x, f.z - p.z);
        if (e < fd && Math.abs(f.y - p.y) < 4) { fd = e; foe = f; }
      }
    }
    if (foe && fd < aggro) {
      const fx = foe.x - p.x, fz = foe.z - p.z, stand = spec.reach * 0.75;
      p.target = fd > stand ? { x: foe.x - (fx / fd) * stand, z: foe.z - (fz / fd) * stand } : null;
      p.speed = spec.run;
      if (fd <= spec.reach && p.cooldown <= 0) {
        p.cooldown = this.nextBlow(spec);
        p.strike = STRIKE_SHOWS;
        this.onFoe?.(p, foe, this.blow(spec).hits);
      }
      return true;
    }
    if (hostile && !leashed && d < aggro && Math.abs(player.y - p.y) < 4) {
      p.engaged = true;
      p.speed = spec.run;
      // From afar, straight at you.
      p.around = Math.atan2(-dx, -dz);
      if (d > ROUND_YOU) { p.target = { x: player.x, z: player.z }; return true; }
      p.faces = p.facing = Math.atan2(dx, dz);
      // Up to just inside striking reach, not into your face, and round you:
      // a few at a time, while the rest wait their turn a step further off.
      const mine = p.cooldown <= 0 ? this.myTurn(p) : p.turn > 0;
      const waits = !mine && this.near.length > this.mostTurns;
      p.target = this.placeRound(p, player, d, waits ? Math.max(FOES.ring, spec.reach + 0.8) : spec.reach * 0.75);
      if (mine && p.cooldown <= 0 && d <= spec.reach + (spec.windup ? 0 : FOES.from) && Math.abs(player.y - p.y) < 2) this.windUp(p, spec);
      return true;
    }
    if (p.landmark && p.angry && leashed && !p.besieged) {
      // You've gone; back to the fire, and they calm down by morning.
      if (!this.night()) p.angry = false;
    }

    // The beast, and the Warlord on foot: they've come for you, wherever you are.
    if (p.war && !p.raider) {
      p.target = { x: player.x, z: player.z };
      p.speed = spec.speed;
      return true;
    }
    if (!p.raider) return false;
    // A raid: to a storehouse (or to you, if there isn't one), then away.
    // The army doesn't wait for dark, or go home at dawn.
    const daylight = !this.night() && !p.war;
    // A round's attackers, once they have robbed a storehouse (or found
    // none): through the village after whoever is left, you included, until
    // they are killed (owner, 8 November).
    if (p.war && p.stage === 'rampage') {
      const v = this.nearestVictim(p, player);
      p.target = { x: v.x, z: v.z };
      p.speed = spec.run;
      return true;
    }
    if (p.stage === 'coming') {
      const store = this.nearestStore(p);
      if (!store && !this.stores().length) {
        if (p.war) { p.stage = 'rampage'; return true; }
        p.target = { x: player.x, z: player.z };
        p.speed = spec.speed;
        if (daylight) p.stage = 'leaving';
        return true;
      }
      if (store && store.d < 2.5) {
        p.loot = this.onSteal?.(p, store.structure) ?? {};
        p.stage = p.war ? 'rampage' : 'leaving';
      } else if (store) {
        p.target = store.at;
        p.speed = spec.speed;
      }
      if (daylight) p.stage = 'leaving';
      return true;
    }
    // Leaving: back the way they came, and gone once they're out there.
    p.target = p.home;
    p.speed = spec.run;
    if (Math.hypot(p.home.x - p.x, p.home.z - p.z) < 3) { p.done = true; p.escaped = hasLoot(p); }
    return true;
  }

  /** Who a rampaging attacker goes after: the nearest villager or soldier standing, else you. */
  nearestVictim(p, player) {
    let best = player, bd = Math.hypot(player.x - p.x, player.z - p.z);
    for (const list of [this.villagers(), this.foes()]) {
      for (const f of list) {
        if (!(f.hp > 0)) continue;
        const e = Math.hypot(f.x - p.x, f.z - p.z);
        if (e < bd) { bd = e; best = f; }
      }
    }
    return best;
  }

  /** One blow's weight, never quite the same twice: { hits, heavy }. */
  blow(spec) {
    const spread = Math.max(1, Math.round(spec.hits * 0.25));
    const hits = Math.max(1, spec.hits + Math.round((this.rand() * 2 - 1) * spread));
    const heavy = this.rand() < HEAVY_CHANCE;
    return { hits: heavy ? hits * 2 : hits, heavy };
  }

  /** How long until the next blow: about `every`, give or take BLOW_JITTER. */
  nextBlow(spec) {
    return spec.every * (1 - BLOW_JITTER + this.rand() * 2 * BLOW_JITTER);
  }

  /** Whether `p` fights you: its own side's say, or because you struck it. */
  hostileOf(p) {
    if (p.war || p.angry) return true;
    // A rival's garrison: on sight, while their city stands.
    if (WANDERERS[p.kind]?.garrison) return !(this.rivalState?.(p.landmark)?.fallen);
    // The tree people and a city's people leave you be, unless you've struck
    // one or robbed them.
    if (p.kind === 'tribe' || WANDERERS[p.kind]?.neutral) return false;
    if (p.kind === 'guard') return this.kingdomHostile(p);
    if (WANDERERS[p.kind]?.sky) return this.skyHostile();
    return this.hostile();
  }

  /** The storehouse nearest a raider: the closest point of it, and how far. */
  nearestStore(p) {
    let best = null;
    for (const { structure, region } of this.stores()) {
      const x = Math.max(region.minX, Math.min(region.maxX + 1, p.x));
      const z = Math.max(region.minZ, Math.min(region.maxZ + 1, p.z));
      const d = Math.hypot(x - p.x, z - p.z);
      if (!best || d < best.d) best = { structure, at: { x, z }, d };
    }
    return best;
  }

  /** Whether all of `p` fits standing at (x, z) on ground at footY (Mobs.bodyFits). */
  fits(p, x, z, footY) {
    // A siege engine goes by its middle, through the one-block breach its
    // own ram knocked in a wall.
    return bodyFits(this.world, x, z, footY, 1.8, WANDERERS[p.kind]?.siege ? 0.05 : undefined);
  }

  /** A point pulled back inside a landmark's roaming circle. */
  withinRoam(p, x, z) {
    const r = WANDERERS[p.kind].roam;
    const dx = x - p.home.x, dz = z - p.home.z, d = Math.hypot(dx, dz);
    return d <= r ? { x, z } : { x: p.home.x + (dx / d) * r, z: p.home.z + (dz / d) * r };
  }

  /**
   * Somewhere to stand at (x, z), and room for the whole of them there —
   * not just their middle — so nobody walks through the side of a wall.
   */
  footing(p, x, z) {
    const g = groundAt(this.world, x, z, p.y, TALL);
    // Up a tree, never a step below the floor they stand on.
    if (g != null && p.perch != null && g < p.perch - 0.6) return null;
    return g != null && this.fits(p, x, z, g) ? g : null;
  }

  move(p, dt) {
    if (p.way && p.target) p.target = p.way(p, p.target.x, p.target.z); // END-2: round a fort's walls
    // Thrown by a blow (hit): carried back a little way first.
    if (p.kx || p.kz) drift(this.world, p, dt, TALL, WANDERERS[p.kind]?.siege ? 0.05 : undefined, p.perch != null ? p.perch - 0.6 : -Infinity);
    if (p.target && p.speed > 0) {
      const dx = p.target.x - p.x, dz = p.target.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.2) {
        if (p.detour <= 0 && !p.goal) { p.target = null; p.speed = 0; }
      } else {
        const step = Math.min(dist, p.speed * (p.pace ?? 1) * dt);
        let nx = p.x + (dx / dist) * step, nz = p.z + (dz / dist) * step;
        let ground = this.footing(p, nx, nz);
        if (ground == null && Math.abs(dx) > step) {
          const g = this.footing(p, p.x + Math.sign(dx) * step, p.z);
          if (g != null) { nx = p.x + Math.sign(dx) * step; nz = p.z; ground = g; }
        }
        if (ground == null && Math.abs(dz) > step) {
          const g = this.footing(p, p.x, p.z + Math.sign(dz) * step);
          if (g != null) { nx = p.x; nz = p.z + Math.sign(dz) * step; ground = g; }
        }
        if (ground == null) {
          // Something in the way: step off at an angle for a moment and try again.
          const a = Math.atan2(dx, dz) + (this.rand() < 0.5 ? 1 : -1) * (Math.PI / 3 + this.rand() * 0.6);
          p.target = { x: p.x + Math.sin(a) * 5, z: p.z + Math.cos(a) * 5 };
          p.detour = 2;
          if (!p.goal) p.timer = 0;
        } else {
          p.x = nx;
          p.z = nz;
          if (ground > p.y) { p.y = ground; p.vy = 0; }
        }
      }
    }
    const ground = groundAt(this.world, p.x, p.z, p.y, TALL);
    // Over a pit deeper than they can see the bottom of, they fall into it.
    if (ground == null) { if (p.perch == null) freeFall(this.world, p, dt); return; }
    if (p.y <= ground && !(p.vy > 0)) { p.y = ground; p.vy = 0; return; }
    p.vy = (p.vy ?? 0) - 22 * dt;
    p.y = Math.max(ground, p.y + p.vy * dt);
  }
}

/** Whether a raider is carrying anything off. */
function hasLoot(p) {
  return !!p.loot && Object.values(p.loot).some((n) => n > 0);
}

/** Which way (dx, dz) points, as a word: north is -z, east is +x. */
export function compass(dx, dz) {
  const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const a = (Math.atan2(dx, -dz) + Math.PI * 2) % (Math.PI * 2);
  return t(names[Math.round(a / (Math.PI / 4)) % 8]);
}
