import { LEAF_IDS, TRUNK_IDS } from '../config/wildLand.js';
import { MOBS_BY_ID, mobsForBiome } from '../config/mobs.js';
import { tickBeast, hideStops, giveGround } from './CaveBeast.js';
import { BIOMES } from '../config/biomes.js';
import { isFluid } from '../config/blocks.js';
import { floatingAt, pasturesNear } from './skyPlains.js';
import { knock, drift, ease, turnTo, freeFall } from './bodies.js';
// How long a hit shows red, and a kill plays out (PLAY-4).
import { BITE_WINDUP } from '../config/fighting.js';
import { HURT_FLASH, DYING_TIME } from './mobDeath.js';

/**
 * The animals living around you: where they turn up, how they get about,
 * and what happens when you hit one.
 *
 * Nothing here is saved. Wild animals are scenery that happens to be
 * huntable — they turn up in the country around you, keep to their own
 * biome, and are forgotten once you've walked far enough away, the same way
 * far chunks are. That keeps the save format exactly as it was.
 *
 * Pure logic, no THREE: MobView draws `list`, Game routes the Break button
 * here through `pick` and `hit`.
 */

const CAP = 24;             // animals alive at once, all species together
const SPAWN_EVERY = 1.2;    // seconds between attempts to bring a herd in
const SPAWN_MIN = 24;       // never pop into view right beside you...
const SPAWN_MAX = 60;       // ...nor so far out you'll never meet them
const DESPAWN = 96;         // gone once you're this far away
// The animals round you change while you stay (owner, 24 December: the 24
// near home were the same ones for good, so a sheep or a horse might never
// come). Once a minute a herd you can't see moves on and another comes,
// a kind that isn't about before one that is.
const TURNOVER = 60;        // seconds between one herd leaving and the next
const TURNOVER_FULL = 0.6;  // only once the land is this full of the cap
const LEAVE_MIN = 36;       // a herd nearer than this stays
const HERD_SPREAD = 24;     // animals of a kind this close together go together
const IN_VIEW = 0.35;       // cosine of the half angle that counts as in front of you
const FROM_AFAR = 0.5;      // how often the newcomers come from country further off
const AFAR = [60, 260];     // and how far off that country is
const SCARE = 7;            // how close a skittish animal lets you come
const FLEE_TIME = 4;        // seconds of running after a scare or a hit
const GRAVITY = 22;
const LURE = 10;            // how far a farm animal notices food in your hand
const HEEL = 2;             // and how close it comes before it stops
const STEP = 1;             // the highest ledge an animal walks up
const DROP = 3;             // the furthest drop it will walk off
// Speed is gained and lost, not switched: blocks a second, each second, for
// something a person's weight. Heavier animals take longer both ways (WEIGH).
const ACCEL = 14, BRAKE = 18, WEIGH = 0.08;
const SLOWEST = 0.6;        // braking into a destination never drops below this
const TURN = 3, TURN_FAST = 9; // radians a second: at a walk, and running for it
const GIVE_UP = 2.5;        // seconds of getting no nearer before it goes somewhere else
const SWIM_SLOW = 0.6;      // how much of its speed an animal keeps in water

// Sky Cows (config/mobs.js `sky`), on the rocks of the Sky Plains and the Sky
// Kingdom's island (skyPlains.js pasturesNear): a cap of their own, so they
// never take an animal's place on the ground.
const SKY_EVERY = 2;        // seconds between looks at the pastures near you
const SKY_CAP = 16;         // Sky Cows alive at once
const SKY_REST = 180;       // seconds a pasture stays as it is after one is killed on it
const SKY_NEAR = 12;        // one may come this near you behind your back; in front of you, SPAWN_MIN
const SKY_FALLEN = 12;      // this far under its rock's grass it is gone
const GRASS = 1;

const LEAVES = new Set(LEAF_IDS);
/** The trunks of wild trees. */
const TRUNKS = new Set(TRUNK_IDS);

/** IMP-45: how often nests are looked at, how near you must be, and how long a fallen nest's dragon takes to come back. */
const NEST_EVERY = 3, NEST_NEAR = 160, NEST_RESPAWN_MS = 20 * 60 * 1000;
/** How long a breath of fire lasts on screen. */
export const BREATH_SECONDS = 1.2;
/** Your own dragon circles this close over you, this high. */
const PET_RADIUS = 7, PET_ALT = 7;

export class Mobs {
  /**
   * @param avoid  (x, z) => true where nothing should spawn: close to your
   *               buildings, so a herd doesn't appear between the houses.
   */
  constructor({ world, rand = Math.random, avoid = null, cap = CAP, onBite = null, onRear = null, onBreath = null, onPetBreath = null, onBurn = null }) {
    this.world = world;
    // POT-4: () => whether you are invisible: mobs ignore you until you hit them (`noticed`).
    this.unseen = null;
    // POT-7: (mob, drops) — a mob burnt to death.
    this.onBurn = onBurn;
    // (dragon, damage): a dragon's fire reaching you (IMP-45).
    this.onBreath = onBreath;
    // About to bite: seen and heard (config/fighting.js, BITE_WINDUP).
    this.onRear = onRear;
    // (your dragon, its foe, damage): your pet's fire reaching what came for you.
    this.onPetBreath = onPetBreath;
    /** IMP-45: the dragon nests, { key, x, y, z, type }, each keeping one dragon. */
    this.nests = [];
    /** LAND-7: (player) => the nests near, where the world has no list of them. */
    this.nestsNear = null;
    /** When each nest's dragon was last brought down (ms), so it is a while coming back. */
    this.nestSlain = new Map();
    this.sinceNests = NEST_EVERY;
    /** AGE-7: (beast, what it just did), for the sounds, the dust and the lair. */
    this.onBeast = null;
    /** AGE-7: () => whether your feet are off the ground: a beast's stomp goes under you. */
    this.inAir = null;
    // (mob, damage): a dinosaur's bite landing on you — Game hurts you for it.
    this.onBite = onBite;
    this.rand = rand;
    this.avoid = avoid;
    this.cap = cap;
    this.list = [];
    this.nextId = 1;
    this.sinceSpawn = SPAWN_EVERY;
    this.sinceTurnover = 0;
    this.sinceSky = SKY_EVERY;
    /** Sky pastures where a cow was killed, and the seconds each still rests. */
    this.skyRest = new Map();
  }

  /**
   * @param lure  whether you're holding something a farm animal will follow
   * @param look  { x, z }: the way you face, so no herd comes or goes in front of you
   */
  tick(dt, player, { lure = false, look = null } = {}) {
    // Your own animals (penId) are never forgotten, however far you go; nor
    // are the showcase's (`still` — world/showcase.js), which stand where
    // they were put and do nothing at all, so a picture of them is the same
    // picture every time.
    // Nor are horses you've tamed (`owned`, see Game.tameHorse).
    const list = this.list;
    let kept = 0;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      // A Sky Cow whose rock was dug from under it: never one walking the ground.
      if (m.skyTop != null && m.y < m.skyTop - SKY_FALLEN && !(m.dying > 0)) continue;
      if (!m.dead && (m.penId || m.owned || m.still || m.led || Math.hypot(m.x - player.x, m.z - player.z) < DESPAWN)) list[kept++] = m;
    }
    list.length = kept;
    const quiet = !!this.nobody?.(); // END-3: down on a floor nothing wild comes
    this.sinceNests += dt;
    if (this.sinceNests >= NEST_EVERY && !quiet) { this.sinceNests = 0; this.tendNests(player); }
    this.sinceSpawn += dt;
    if (this.sinceSpawn >= SPAWN_EVERY && !quiet && this.wild() < this.cap) {
      this.sinceSpawn = 0;
      this.trySpawn(player);
    }
    this.sinceSky += dt;
    if (this.sinceSky >= SKY_EVERY && !quiet) { this.tendSky(this.sinceSky, player, look); this.sinceSky = 0; }
    this.sinceTurnover += dt;
    if (this.sinceTurnover >= TURNOVER && !quiet) { this.sinceTurnover = 0; this.turnOver(player, look); }
    for (const m of this.list) {
      if (m.still) continue;
      // POT-7/8: a burn eats a hit point a second; ice holds it where it stands.
      if (this.suffer(m, dt)) continue;
      // One killed while frozen topples like any other.
      if (m.frozen > 0 && !(m.dying > 0)) { m.target = null; m.speed = 0; continue; }
      // Being ridden: where it goes is where you go (Game.tickRide).
      if (m.ridden) continue;
      if (m.lair) { tickBeast(this, m, dt, player); continue; } // AGE-7
      if (MOBS_BY_ID.get(m.type)?.flies) { this.fly(m, dt, player); continue; }
      this.think(m, dt, player, lure);
      this.move(m, dt);
    }
  }

  /**
   * IMP-45: a nest near you that has no dragon gets its own back, circling
   * over it, unless that dragon fell less than NEST_RESPAWN_MS ago.
   */
  tendNests(player, now = Date.now()) {
    for (const n of this.nestsNear?.(player) ?? this.nests) {
      if (Math.hypot(n.x - player.x, n.z - player.z) > NEST_NEAR) continue;
      if (this.list.some((m) => m.nest === n.key && !m.dead)) continue;
      if (now - (this.nestSlain.get(n.key) ?? -Infinity) < NEST_RESPAWN_MS) continue;
      const spec = MOBS_BY_ID.get(n.type);
      if (!spec?.flies) continue;
      const d = this.make(spec, n.x + 0.5, n.y + spec.flies.alt, n.z + 0.5);
      d.home = { x: n.x + 0.5, z: n.z + 0.5 };
      d.nest = n.key;
      d.airborne = true;
      this.list.push(d);
    }
  }

  /**
   * Sky Cows for the floating land near you: each rock has a small herd, and
   * the kingdom's island one round you. Only on grass, and only on land that
   * is really in the sky, so there is never one on the ground.
   */
  tendSky(dt, player, look = null) {
    for (const [key, left] of this.skyRest) {
      if (left > dt) this.skyRest.set(key, left - dt); else this.skyRest.delete(key);
    }
    if (!(this.cap > 0)) return 0;
    const herds = pasturesNear(this.world.gen, player.x, player.z, SPAWN_MAX);
    if (!herds.length) return 0;
    const spec = MOBS_BY_ID.get('sky_cow'), here = this.list.filter((m) => m.skyTop != null && !m.dead);
    let room = SKY_CAP - here.length, made = 0;
    for (const p of herds) {
      const want = Math.min(room, p.most - here.filter((m) => m.pasture === p.key).length);
      if (want < 2 || this.skyRest.has(p.key)) continue;
      let lead = null, n = 0;
      for (let i = 0; i < 16 && n < want; i++) {
        const a = this.rand() * Math.PI * 2, d = Math.sqrt(this.rand()) * p.r;
        const x = Math.floor(lead ? lead.x + (this.rand() - 0.5) * 8 : p.x + Math.cos(a) * d) + 0.5;
        const z = Math.floor(lead ? lead.z + (this.rand() - 0.5) * 8 : p.z + Math.sin(a) * d) + 0.5;
        if (this.avoid?.(Math.floor(x), Math.floor(z)) || !this.loaded(x, z)) continue;
        const land = floatingAt(this.world.gen, Math.floor(x), Math.floor(z));
        if (!land) continue;
        const away = Math.hypot(x - player.x, land.top - (player.y ?? land.top), z - player.z);
        if (away < SPAWN_MIN && !(look && away >= SKY_NEAR && !this.inView(x, z, player, look))) continue;
        const y = this.groundAt(x, z, land.top, spec);
        if (y == null || this.world.getBlock(Math.floor(x), Math.ceil(y) - 1, Math.floor(z)) !== GRASS) continue;
        const m = this.make(spec, x, y, z);
        m.skyTop = land.top;
        m.pasture = p.key;
        this.list.push(m);
        lead ??= m;
        n++;
      }
      room -= n;
      made += n;
    }
    return made;
  }

  /** How many wild animals are about. The cap doesn't count yours, nor the sky's. */
  wild() {
    let n = 0;
    for (const m of this.list) if (!m.penId && !m.owned && m.skyTop == null && !m.lair && !m.wanted) n++;
    return n;
  }

  /**
   * Takes in the herd a save came back with: plain records get the rest of
   * what a live animal needs, and join the list as the very same objects
   * DuiltGame.herd holds — so saving reads where they've actually got to.
   */
  adopt(herd) {
    for (const r of herd ?? []) {
      if (this.list.includes(r)) continue;
      const spec = MOBS_BY_ID.get(r.type);
      if (!spec) continue;
      const fresh = this.make(spec, r.x, r.y, r.z);
      for (const [k, v] of Object.entries(fresh)) if (!(k in r) || k === 'id') r[k] = v;
      this.list.push(r);
    }
  }

  // ---- arriving -----------------------------------------------------------

  /** Whether (x, z) is in front of you, by the way you face. Without one, everything is. */
  inView(x, z, player, look) {
    if (!look) return true;
    const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz) || 1, l = Math.hypot(look.x, look.z) || 1;
    return (dx * look.x + dz * look.z) / (d * l) > IN_VIEW;
  }

  /**
   * One herd moves on and another comes. The one that goes is of the kind
   * there is most of, out of your sight, and doing nothing with you: not
   * hurt, hunting, burning, yours, or a dragon at its nest. Returns
   * { left, came } or null when nothing could go.
   */
  turnOver(player, look = null) {
    if (!(this.cap > 0) || this.wild() < this.cap * TURNOVER_FULL) return null;
    const about = this.kindsAbout();
    const free = this.list.filter((m) => {
      const spec = MOBS_BY_ID.get(m.type);
      return spec && !spec.flies && !spec.sky && !m.nest && !m.lair && !m.wanted && !m.penId && !m.owned && !m.still && !m.ridden && !m.follow && !m.led && !m.tugged && !m.chasing
        && !m.dead && !(m.dying > 0) && !(m.angryFor > 0) && !(m.burning > 0) && !(m.frozen > 0) && m.hp >= spec.hp
        && Math.hypot(m.x - player.x, m.z - player.z) > LEAVE_MIN && !(look && this.inView(m.x, m.z, player, look));
    });
    if (!free.length) return null;
    const most = Math.max(...free.map((m) => about.get(m.type)));
    const lead = free.find((m) => about.get(m.type) === most);
    const going = new Set(free.filter((m) => m.type === lead.type && Math.hypot(m.x - lead.x, m.z - lead.z) <= HERD_SPREAD)
      .slice(0, MOBS_BY_ID.get(lead.type).herd[1]));
    this.list = this.list.filter((m) => !going.has(m));
    const kinds = this.rand() < FROM_AFAR ? this.kindsAfar(player) : null;
    let came = 0;
    for (let i = 0; i < 16 && !came; i++) came = this.trySpawn(player, { look, kinds: i < 8 ? kinds : null, not: lead.type });
    return { left: going.size, came };
  }

  /** How many wild animals of each kind are about. */
  kindsAbout() {
    const n = new Map();
    for (const m of this.list) if (!m.penId && !m.owned && !m.still) n.set(m.type, (n.get(m.type) ?? 0) + 1);
    return n;
  }

  /**
   * The kinds you can keep or ride that live in the country further off and
   * aren't here: a home deep in a forest still gets a visit from the sheep
   * of the plains beyond it. Null when there are none.
   */
  kindsAfar(player) {
    const gen = this.world.gen;
    if (!gen?.biomeIndexAt) return null;
    const about = this.kindsAbout(), kinds = new Set();
    for (let i = 0; i < 12; i++) {
      const a = this.rand() * Math.PI * 2, r = AFAR[0] + this.rand() * (AFAR[1] - AFAR[0]);
      const biome = BIOMES[gen.biomeIndexAt(Math.floor(player.x + Math.cos(a) * r), Math.floor(player.z + Math.sin(a) * r))]?.id;
      for (const spec of mobsForBiome(biome)) if ((spec.farm || spec.id === 'horse') && !about.has(spec.id)) kinds.add(spec);
    }
    return kinds.size ? [...kinds] : null;
  }

  /**
   * One try at bringing a herd in somewhere out of sight but not too far.
   *
   * @param kinds  only these, wherever they land; else what lives there
   * @param not    a kind that has just left
   */
  trySpawn(player, { look = null, kinds = null, not = null } = {}) {
    const a = this.rand() * Math.PI * 2;
    const r = SPAWN_MIN + this.rand() * (SPAWN_MAX - SPAWN_MIN);
    const x = Math.floor(player.x + Math.cos(a) * r);
    const z = Math.floor(player.z + Math.sin(a) * r);
    if (this.avoid?.(x, z) || !this.loaded(x, z)) return 0;
    if (look && this.inView(x, z, player, look)) return 0;
    const biome = BIOMES[this.world.biomeIndex(x, z)]?.id;
    const spec = this.choose((kinds ?? mobsForBiome(biome)).filter((k) => k.id !== not));
    if (!spec) return 0;
    const ground = this.surfaceAt(x, z);
    if (ground == null) return 0;

    const [lo, hi] = spec.herd;
    const want = Math.min(lo + Math.floor(this.rand() * (hi - lo + 1)), this.cap - this.wild());
    let made = 0;
    for (let i = 0; i < want * 3 && made < want; i++) {
      const hx = x + 0.5 + (i ? (this.rand() - 0.5) * 6 : 0);
      const hz = z + 0.5 + (i ? (this.rand() - 0.5) * 6 : 0);
      if (this.avoid?.(Math.floor(hx), Math.floor(hz))) continue;
      const y = i ? this.groundAt(hx, hz, ground, spec) : ground;
      if (y == null) continue;
      // A flier comes in on the wing, high over where it will circle.
      if (spec.flies) {
        const d = this.make(spec, hx, y + spec.flies.alt, hz);
        d.home = { x: hx, z: hz };
        d.airborne = true;
        this.list.push(d);
        made++;
        continue;
      }
      this.list.push(this.make(spec, hx, y, hz));
      made++;
    }
    return made;
  }

  make(spec, x, y, z) {
    return {
      id: this.nextId++, type: spec.id, x, y, z, vy: 0,
      facing: this.rand() * Math.PI * 2, hp: spec.hp,
      target: null, speed: 0, timer: this.rand() * 2,
      grazing: false, fleeFor: 0, hurt: 0, dying: 0, dead: false, stride: 0,
      // How fast it is really going (`speed` is how fast it means to), which
      // way, and what a blow has left it carrying (bodies.js).
      pace: 0, hx: 0, hz: 0, kx: 0, kz: 0, swimming: false,
    };
  }

  /**
   * POT-7 and POT-8: set a mob burning ('fire', `seconds`) or freeze it in place
   * ('ice', `seconds`): it does not move or think until it thaws. A fresh touch
   * starts the time again.
   */
  afflict(m, element, seconds) {
    if (m.dead || m.dying > 0 || m.owned || m.still) return;
    if (m.lair) seconds *= 0.4; // AGE-7: too big to burn or freeze for long
    if (element === 'fire') { m.burning = seconds; m.burnTick = 1; }
    else if (element === 'ice') { m.frozen = seconds; m.target = null; m.speed = 0; }
  }

  /** The afflictions running down; a burn takes 1 hit point a second. Returns whether it died of it. */
  suffer(m, dt) {
    if (m.frozen > 0) m.frozen = Math.max(0, m.frozen - dt);
    if (!(m.burning > 0) || m.dying > 0) return false;
    m.burning = Math.max(0, m.burning - dt);
    m.burnTick -= dt;
    if (m.burnTick > 0) return false;
    m.burnTick += 1;
    m.hp -= 1;
    m.hurt = HURT_FLASH;
    if (m.hp > 0) return false;
    if (m.nest) this.nestSlain.set(m.nest, Date.now());
    if (m.pasture) this.skyRest.set(m.pasture, SKY_REST);
    if (m.lair) this.onBeast?.(m, 'fell');
    m.dying = DYING_TIME;
    m.target = null;
    m.speed = 0;
    this.onBurn?.(m, this.rollDrops(MOBS_BY_ID.get(m.type)));
    return true;
  }

  /** A species picked by weight, or null for a biome nothing lives in. */
  choose(options) {
    if (!options.length) return null;
    // A kind that is about already is less likely to come again.
    const about = this.kindsAbout(), weigh = (o) => (o.weight ?? 1) / (1 + (about.get(o.id) ?? 0));
    let total = 0;
    for (const o of options) total += weigh(o);
    let roll = this.rand() * total;
    for (const o of options) {
      roll -= weigh(o);
      if (roll < 0) return o;
    }
    return options[options.length - 1];
  }

  /**
   * Whether an animal's mouth can get to you: nothing solid on the line from
   * its head to your chest. Without it a raptor bit through a wall.
   */
  reaches(m, player, spec) {
    const y0 = m.y + Math.min(2, spec.leg + spec.body.h * 0.6), y1 = player.y + 1.1;
    const dx = player.x - m.x, dy = y1 - y0, dz = player.z - m.z;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.2));
    for (let i = 1; i < n; i++) {
      const t = i / n, x = m.x + dx * t, y = y0 + dy * t, z = m.z + dz * t;
      const box = this.world.collisionBoxAt(Math.floor(x), Math.floor(y), Math.floor(z));
      if (box && y >= box.minY && y <= box.maxY) return false;
    }
    return true;
  }

  // ---- ground -------------------------------------------------------------

  /** Whether something solid stands at a point, from knee to head of a beast there (AGE-7). */
  rockAt(x, y, z) {
    return [1, 2].some((o) => !!this.world.collisionBoxAt(Math.floor(x), Math.floor(y + 0.1) + o, Math.floor(z)));
  }

  /** Whether a column's chunk already exists — never generate one by looking. */
  loaded(x, z) {
    return isLoaded(this.world, x, z);
  }

  /** Where a herd first lands at a column — see surfaceAt below. */
  surfaceAt(x, z) {
    return surfaceAt(this.world, x, z);
  }

  /** Where an animal of this species would stand — see groundAt below. */
  groundAt(x, z, fromY, spec, swim = 0) {
    return groundAt(this.world, x, z, fromY, Math.max(1, Math.ceil(spec.leg + spec.body.h)), swim);
  }

  /**
   * Where this animal can go next, which for one that swims (`spec.swims`)
   * includes water — when it has a reason to cross (running, hunting,
   * following you) or is in it already. One at a wander keeps to the land.
   */
  footing(m, x, z, spec) {
    const swim = spec.swims && (m.swimming || m.fleeFor > 0 || m.chasing || m.follow) ? spec.swims : 0;
    return this.groundAt(x, z, m.y + (m.swimming ? swim : 0), spec, swim);
  }

  // ---- behaving -----------------------------------------------------------

  think(m, dt, player, lure = false) {
    const spec = MOBS_BY_ID.get(m.type);
    m.hurt = Math.max(0, m.hurt - dt);
    if (m.dying > 0) {
      m.dying -= dt;
      if (m.dying <= 0) m.dead = true;
      return;
    }
    const dx = m.x - player.x, dz = m.z - player.z;
    const d = Math.hypot(dx, dz) || 1;

    // A hunter (the raptor) comes for you when you come near, and keeps on
    // until you've got well away; something that `charges` (a triceratops)
    // only once you've struck it, for a while. Either bites when it's close.
    // Never one of yours.
    m.biteIn = Math.max(0, (m.biteIn ?? 0) - dt);
    if (m.angryFor > 0) m.angryFor -= dt;
    const unseen = !m.noticed && this.unseen?.();
    // PAST-1: on the rope or led by it, Game moves it (game/GameCamp.js); and
    // a hunter leaves you be in a pen, or while you stand in a watched camp.
    if (m.tugged || m.led) { m.chasing = false; m.grazing = false; return; }
    const attack = m.owned || m.penId || player.y == null || unseen ? null
      : spec.hunts && !this.warded?.(player.x, player.z) && (d < spec.hunts.aggro || (m.chasing && d < spec.hunts.give)) ? spec.hunts
      : spec.charges && m.angryFor > 0 ? spec.charges : null;
    if (attack && Math.abs(m.y - player.y) < 3) {
      m.chasing = true;
      m.grazing = false;
      m.fleeFor = 0;
      // Round whatever stopped it (a trunk, a boulder) before coming on again.
      if (m.detour > 0 && d > attack.reach && m.target) { m.detour -= dt; m.speed = spec.run; return; }
      if (d > attack.reach * (m.wanted ? 0.92 : 0.8)) {
        // The same target each frame, moved: a chase makes no garbage.
        if (m.target) { m.target.x = player.x; m.target.z = player.z; } else m.target = { x: player.x, z: player.z };
        m.speed = spec.run;
      } else { m.target = null; m.speed = 0; m.facing = turnTo(m.facing, Math.atan2(-dx, -dz), TURN_FAST * dt); }
      // It rears back first (config/fighting.js), and bites if you are still there.
      if (m.biteWind > 0) {
        m.biteWind -= dt;
        if (m.biteWind <= 0) {
          m.biteWind = 0;
          m.biteIn = Math.max(0, attack.every - BITE_WINDUP);
          if (d <= attack.reach + 0.5 && this.reaches(m, player, spec)) this.onBite?.(m, attack.damage);
        }
      } else if (d <= attack.reach && m.biteIn <= 0 && this.reaches(m, player, spec)) {
        m.biteWind = BITE_WINDUP;
        this.onRear?.(m);
      }
      // AGE-8: a wanted beast is big enough to fill your eyes, so it keeps its head out of them.
      if (m.wanted) giveGround(this, m, dt, player, spec, 5, attack.reach - 0.5);
      m.timer = 0;
      return;
    }
    m.chasing = false;
    m.biteWind = 0;

    // Your own horse doesn't bolt from you.
    if (spec.skittish && !m.owned && !unseen && d < SCARE && m.fleeFor <= 0) m.fleeFor = FLEE_TIME * 0.6;
    if (m.fleeFor > 0) {
      m.fleeFor -= dt;
      m.grazing = false;
      // Straight away from you, re-aimed every beat so it doesn't run in a
      // line while you circle it.
      if (!m.target || m.timer <= 0) {
        const away = Math.atan2(dx, dz) + (this.rand() - 0.5) * 0.9;
        m.target = { x: m.x + Math.sin(away) * 8, z: m.z + Math.cos(away) * 8 };
        m.timer = 0.8;
      }
      m.speed = spec.run;
      m.timer -= dt;
      return;
    }

    // A dinosaur of yours you've whistled to follow: Game leads it
    // (Game.tickPack) — to you, or at whatever's coming for you.
    if (m.owned && m.follow) return;
    // Your horse waits where you left it: grazing, never wandering off.
    if (m.owned) { m.target = null; m.speed = 0; m.grazing = true; return; }

    // Food in your hand: a farm animal comes to heel and follows you — this
    // is how you get one into a pen.
    if (lure && spec.farm && d < LURE) {
      m.grazing = false;
      if (d > HEEL) {
        m.target = { x: player.x + (dx / d) * (HEEL - 0.4), z: player.z + (dz / d) * (HEEL - 0.4) };
        m.speed = spec.walk * 1.6;
      } else {
        m.target = null;
        m.speed = 0;
        m.facing = turnTo(m.facing, Math.atan2(-dx, -dz), TURN_FAST * dt);
      }
      m.timer = 0;
      return;
    }

    // A roaming timer chooses how long to graze or when to pick the next
    // destination; it must not expire halfway through a destination. Some
    // routes take longer than the old random 3–7 second timer, which made
    // think() replace the target and visibly stop an animal mid-walk.
    if (m.target && m.speed > 0) return;
    m.timer -= dt;
    if (m.timer > 0) return;
    if (this.rand() < 0.45) {
      m.target = null;
      m.speed = 0;
      m.grazing = true;
      m.timer = 2 + this.rand() * 4;
    } else {
      const a = this.rand() * Math.PI * 2, r = 2 + this.rand() * 5;
      m.target = { x: m.x + Math.sin(a) * r, z: m.z + Math.cos(a) * r };
      // Loose herds stay in sight of one another without marching as a
      // single unit. Only reconsider this at a roaming decision; food,
      // fear, combat and owned animals have already taken priority above.
      if (spec.herd[1] > 1) {
        let companion = null, nearest = 20;
        for (const other of this.list) {
          if (other === m || other.type !== m.type || other.dead || other.dying > 0 ||
              other.owned || other.still || other.penId !== m.penId || Math.abs(other.y - m.y) > 3) continue;
          const distance = Math.hypot(other.x - m.x, other.z - m.z);
          if (distance < nearest) { companion = other; nearest = distance; }
        }
        // One it can't get to (across a cliff or a river) is left for now:
        // heading for it again at once held an animal shaking at the edge.
        if (companion && nearest > 7 && !m.balked) {
          const travel = Math.min(r, nearest - 4);
          m.target = { x: m.x + (companion.x - m.x) / nearest * travel,
            z: m.z + (companion.z - m.z) / nearest * travel };
        }
      }
      m.balked = false;
      m.speed = spec.walk;
      m.grazing = false;
      m.timer = 3 + this.rand() * 4;
    }
  }

  move(m, dt) {
    const spec = MOBS_BY_ID.get(m.type);
    // Thrown by a blow (hit): carried on a little way, whatever it was doing.
    if (m.kx || m.kz) drift(this.world, m, dt, Math.max(1, Math.ceil(spec.leg + spec.body.h)), Math.min(0.28, spec.radius), -Infinity, spec.swims ?? 0);
    if (m.dying > 0) { m.pace = 0; return this.fall(m, dt, spec); }
    const weigh = 1 + spec.mass * WEIGH;
    if (m.target && m.speed > 0) {
      const dx = m.target.x - m.x, dz = m.target.z - m.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.15) {
        m.target = null;
        m.speed = 0;
        // The route is complete; make the next roaming decision now. The
        // decision itself may choose a normal grazing pause.
        m.timer = 0;
      } else if (this.held(m, dist, dt)) {
        m.target = null;
        m.speed = 0;
        m.balked = true;
        m.timer = 0.4 + this.rand() * 0.8;
      } else {
        // Up to speed and down again over a few steps, not in one frame: it
        // brakes into where it's going, goes slower in water, and slower
        // still while it is facing the wrong way — it turns, then goes.
        const aim = Math.atan2(dx, dz) - m.facing;
        const top = m.speed * (m.swimming ? SWIM_SLOW : 1) * Math.max(0.3, Math.cos(aim));
        const want = Math.min(top, Math.max(SLOWEST, Math.sqrt(2 * (BRAKE / weigh) * dist)));
        const pace = m.pace ?? 0;
        m.pace = ease(pace, want, (want > pace ? ACCEL : BRAKE) / weigh, dt);
        const step = Math.min(dist, m.pace * dt);
        let nx = m.x + (dx / dist) * step, nz = m.z + (dz / dist) * step;
        let ground = this.footing(m, nx, nz, spec);
        // Blocked head-on: slide along whatever's in the way, one axis at a
        // time, rather than stopping dead against it. It's what lets an
        // animal being led work its way along a fence to the gate. Only while
        // there is a whole step to go that way: one more took it past, the
        // next back again, and it trod on the spot against the wall for good.
        if (ground == null && Math.abs(dx) > step) {
          const g = this.footing(m, m.x + Math.sign(dx) * step, m.z, spec);
          if (g != null) { nx = m.x + Math.sign(dx) * step; nz = m.z; ground = g; }
        }
        if (ground == null && Math.abs(dz) > step) {
          const g = this.footing(m, m.x, m.z + Math.sign(dz) * step, spec);
          if (g != null) { nx = m.x; nz = m.z + Math.sign(dz) * step; ground = g; }
        }
        // Turn along the actual movement (including sliding round a fence),
        // taking the shortest arc across +/- PI rather than snapping.
        if (step > 1e-6) {
          m.facing = turnTo(m.facing, Math.atan2(nx - m.x, nz - m.z), (m.fleeFor > 0 || m.chasing ? TURN_FAST : TURN) * dt);
        }
        if (ground == null && (m.chasing || m.follow || m.led)) {
          // Coming for you and something's in the way: off to one side a
          // few steps, then at you again (see think) — a raptor in the
          // jungle would otherwise stand against the first trunk for good.
          // The same way round each time, so it doesn't dither.
          m.detourSide ??= this.rand() < 0.5 ? 1 : -1;
          const a = Math.atan2(dx, dz) + m.detourSide * Math.PI * 0.42;
          m.target = { x: m.x + Math.sin(a) * 5, z: m.z + Math.cos(a) * 5 };
          m.detour = 1;
          m.pace = 0;
        } else if (ground == null) {
          // A wall, a cliff, water, or unmade land: give up on that way, stand
          // a moment, and choose another. Running, it chooses at once.
          m.target = null;
          m.speed = 0;
          m.balked = true;
          m.timer = m.fleeFor > 0 ? 0 : 0.4 + this.rand() * 0.8;
          m.pace = 0;
        } else {
          if (step > 1e-6) { m.hx = (nx - m.x) / step; m.hz = (nz - m.z) / step; }
          m.x = nx;
          m.z = nz;
          m.stride += step;
          // Up a step at once; down off one is a fall, and so is into water.
          if (ground > m.y && !m.swimming) { m.y = ground; m.vy = 0; }
        }
      }
    } else if (m.pace > 0) {
      // Nowhere to go any more: it doesn't stop dead, it pulls up.
      m.pace = ease(m.pace, 0, BRAKE / weigh, dt);
      const step = m.pace * dt;
      const nx = m.x + m.hx * step, nz = m.z + m.hz * step;
      const ground = step > 1e-6 ? this.footing(m, nx, nz, spec) : null;
      if (ground == null || ground > m.y + 0.01) m.pace = 0;
      else { m.x = nx; m.z = nz; m.stride += step; }
    }
    this.fall(m, dt, spec);
  }

  /**
   * Whether one out for a wander has been getting no nearer: two that met
   * head on pushed each other to a standstill and walked on the spot for
   * minutes, since a walk ended only on arriving.
   */
  held(m, dist, dt) {
    if (m.chasing || m.follow || m.led || m.tugged || m.owned || m.fleeFor > 0) { m.wentFor = null; return false; }
    if (m.wentFor !== m.target || dist < m.closest - 0.2) { m.wentFor = m.target; m.closest = dist; m.heldFor = 0; return false; }
    m.heldFor += dt;
    return m.heldFor > GIVE_UP;
  }

  /**
   * A dragon (config/mobs.js `flies`): circles its home high over the ground,
   * rising and falling a little, banking into the turn. Every so often it
   * comes down somewhere near to rest, then takes off again; a blow sends it
   * straight back up and further off. `airborne`, `bank` and `climb` are for
   * MobView: wings beating, folded or held out in a glide.
   */
  fly(m, dt, player) {
    const spec = MOBS_BY_ID.get(m.type), f = spec.flies;
    m.hurt = Math.max(0, m.hurt - dt);
    if (m.dying > 0) {
      m.dying -= dt;
      m.airborne = false;
      this.fall(m, dt, spec);
      if (m.dying <= 0) m.dead = true;
      return;
    }
    m.home ??= { x: m.x, z: m.z };
    // Your own dragon circles over you, close and low, and never lands far off.
    if (m.owned && player) { m.home = { x: player.x, z: player.z }; m.fleeFor = 0; m.timer = Math.max(m.timer, 5); if (!m.airborne) m.airborne = true; }
    m.flightT = (m.flightT ?? this.rand() * 100) + dt;
    m.timer -= dt;
    if (m.fleeFor > 0) {
      // Struck: up and away, then a new home further off.
      m.fleeFor -= dt;
      m.timer = Math.max(m.timer, 20);
      if (!m.airborne) { m.airborne = true; m.vy = 0; }
      // A dragon with a nest keeps to it.
      if (!m.nest) m.home = { x: m.home.x + (m.x - player.x) * 0.02, z: m.home.z + (m.z - player.z) * 0.02 };
    }
    // IMP-45: fire at whoever comes near. It turns to you and breathes, and
    // the flames (`breathing`, drawn by FireBreathView) reach you at once.
    m.breathIn = Math.max(0, (m.breathIn ?? spec.breath?.every ?? 0) - dt);
    m.breathing = Math.max(0, (m.breathing ?? 0) - dt);
    // Yours breathes at what came for you (m.foe, from Game.tickPetDragons), never at you.
    const at = m.owned ? m.foe : player;
    const reach = spec.breath && at ? Math.hypot(at.x - m.x, (at.y ?? m.y) - m.y, at.z - m.z) : Infinity;
    if (m.owned && at && spec.breath && reach <= spec.breath.range * 1.5 && m.breathIn <= 0) {
      m.breathIn = spec.breath.every * 0.6;
      m.breathing = BREATH_SECONDS;
      m.breathAt = { x: at.x, y: (at.y ?? m.y) + 1, z: at.z };
      this.onPetBreath?.(m, at, spec.breath.damage * 2);
    } else if (!m.owned && spec.breath && m.airborne && reach <= spec.breath.range && m.breathIn <= 0) {
      m.breathIn = spec.breath.every;
      m.breathing = BREATH_SECONDS;
      m.breathAt = { x: player.x, y: player.y + 1, z: player.z };
      this.onBreath?.(m, spec.breath.damage);
    }
    if (!m.airborne) {
      // Resting on the ground; off again when the rest is over.
      m.speed = 0;
      m.bank = 0; m.climb = 0;
      this.fall(m, dt, spec);
      if (m.timer <= 0) { m.airborne = true; m.timer = 40 + this.rand() * 40; }
      return;
    }
    const ground = surfaceAt(this.world, Math.floor(m.x), Math.floor(m.z));
    const landing = m.timer <= 0 && m.fleeFor <= 0;
    // Round the home, a little wider and narrower as it goes.
    const r = (m.owned ? PET_RADIUS : f.radius) * (0.85 + 0.15 * Math.sin(m.flightT * 0.13 + m.id));
    const ang = Math.atan2(m.x - m.home.x, m.z - m.home.z) + (f.speed / r) * dt * (m.id % 2 ? 1 : -1);
    const tx = m.home.x + Math.sin(ang) * r, tz = m.home.z + Math.cos(ang) * r;
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz) || 1;
    const step = Math.min(d, f.speed * dt * (landing ? 0.6 : 1));
    const heading = m.breathing > 0 && m.breathAt ? Math.atan2(m.breathAt.x - m.x, m.breathAt.z - m.z) : Math.atan2(dx, dz);
    const turn = Math.atan2(Math.sin(heading - m.facing), Math.cos(heading - m.facing));
    const maxTurn = 1.6 * dt;
    m.facing += Math.max(-maxTurn, Math.min(maxTurn, turn));
    m.x += Math.sin(m.facing) * step;
    m.z += Math.cos(m.facing) * step;
    m.stride += step;
    m.speed = f.speed;
    m.bank = Math.max(-0.6, Math.min(0.6, turn * 1.4));
    // Height: over the ground below by `alt`, a slow swell; down to it to land.
    const alt = m.owned ? PET_ALT : f.alt;
    const want = landing ? (ground ?? m.y) : (ground ?? m.y - alt) + alt + Math.sin(m.flightT * 0.4 + m.id) * (m.owned ? 1 : 3);
    const dy = Math.max(-6 * dt, Math.min(4 * dt, want - m.y));
    m.y += dy;
    m.climb = dy / Math.max(1e-3, dt);
    if (landing && ground != null && m.y - ground < 0.3) {
      m.y = ground;
      m.airborne = false;
      m.timer = 10 + this.rand() * 15;
      m.home = { x: m.x, z: m.z };
    }
  }

  /**
   * Settles onto whatever is under it — a block dug away drops it down, and
   * one that swims comes to rest afloat, its back out of the water.
   */
  fall(m, dt, spec) {
    const swim = spec.swims ?? 0;
    const ground = this.groundAt(m.x, m.z, m.y + (m.swimming ? swim : 0), spec, swim) ?? this.dugOut(m, spec, swim);
    if (swim) {
      m.swimming = ground != null && isFluid(this.world.getBlock(Math.floor(m.x), Math.floor(ground), Math.floor(m.z)));
      // Afloat it bobs to its level, up as well as down.
      if (m.swimming && m.y < ground) { m.y = Math.min(ground, m.y + 3 * dt); m.vy = 0; return; }
    }
    if (ground == null) { if (!freeFall(this.world, m, dt)) m.vy = 0; return; }
    if (m.vy <= 0 && m.y <= ground) { m.y = ground; m.vy = 0; return; }
    m.vy -= GRAVITY * dt;
    m.y += m.vy * dt;
    if (m.y <= ground) { m.y = ground; m.vy = 0; }
  }

  /**
   * Nowhere to stand, because it is inside something: a swimmer that came up
   * under the lip of the next pool of a stream, or an animal a block was put
   * on. The first place over it with room, three blocks up at most, or null.
   */
  dugOut(m, spec, swim) {
    const bx = Math.floor(m.x), by = Math.floor(m.y + 0.05), bz = Math.floor(m.z);
    const box = this.world.collisionBoxAt?.(bx, by, bz);
    // A fence or a shut gate is taller than its block: over one is out of the pen.
    if (!box || box.maxY < m.y + 0.05 || box.maxY > by + 1) return null;
    for (let up = 1; up <= 3; up++) {
      const g = this.groundAt(m.x, m.z, by + up, spec, swim);
      if (g != null && g > m.y) return g;
    }
    return null;
  }

  // ---- hunting ------------------------------------------------------------

  /**
   * The nearest live animal along a look ray within reach, as { mob, t }
   * with t the distance along the ray, or null.
   */
  pick(origin, dir, maxDistance) {
    let best = null;
    for (const m of this.list) {
      // The horse you're sat on is never what you're aiming at.
      if (m.dying > 0 || m.dead || m.ridden) continue;
      const spec = MOBS_BY_ID.get(m.type);
      // An upright box around the whole animal, as wide as it is long so
      // which way it faces doesn't matter — generous, which is the point:
      // an animal you have to hit dead centre is one you never catch.
      const half = Math.max(spec.body.w, spec.body.l + spec.head * 0.6) / 2 + 0.1;
      const t = rayBox(origin, dir,
        m.x - half, m.y, m.z - half,
        m.x + half, m.y + spec.leg + spec.body.h + spec.head * 0.5, m.z + half);
      if (t != null && t <= maxDistance && (!best || t < best.t)) best = { mob: m, t };
    }
    return best;
  }

  /**
   * One blow from (fromX, fromZ). It runs either way; at zero it topples
   * and this hands back what it left behind.
   */
  hit(m, damage, fromX, fromZ, power = 1) {
    const spec = MOBS_BY_ID.get(m.type);
    if (m.lair) { damage = hideStops(this, m, damage); power *= 0.3; } // AGE-7
    m.hp -= damage;
    m.hurt = HURT_FLASH;
    m.noticed = true; // POT-4: it knows you now, invisible or not
    m.grazing = false;
    // Thrown back along the blow with a hop, by its size (bodies.js): a
    // chicken flies, a triceratops barely shifts. `power` is 1 for a fist,
    // more for a sword. One you're sat on stays under you.
    if (!m.ridden && !m.still) knock(m, fromX, fromZ, power, spec.mass);
    if (m.hp <= 0) {
      if (m.nest) this.nestSlain.set(m.nest, Date.now());
      if (m.pasture) this.skyRest.set(m.pasture, SKY_REST);
      if (m.lair) this.onBeast?.(m, 'fell');
      m.dying = DYING_TIME;
      m.target = null;
      m.speed = 0;
      return { killed: true, drops: this.rollDrops(spec) };
    }
    if (m.lair) return { killed: false, drops: {} };
    // A dinosaur that fights back turns on you instead of running.
    if ((spec.hunts || spec.charges) && !m.owned) {
      m.angryFor = spec.charges?.for ?? 10;
      m.chasing = true;
      m.timer = 0;
      return { killed: false, drops: {} };
    }
    m.fleeFor = FLEE_TIME;
    m.timer = 0;
    return { killed: false, drops: {} };
  }

  rollDrops(spec) {
    const out = {};
    for (const [id, [lo, hi]] of Object.entries(spec.drops)) {
      const n = lo + Math.floor(this.rand() * (hi - lo + 1));
      if (n > 0) out[id] = n;
    }
    for (const [id, chance] of Object.entries(spec.rare ?? {})) if (this.rand() < chance) out[id] = 1;
    return out;
  }
}

/** Whether a column's chunk already exists — never generate one by looking. */
export function isLoaded(world, x, z) {
  return world.hasChunk(Math.floor(x) >> 4, Math.floor(z) >> 4);
}

/**
 * The ground at the top of a column, or null for water, treetops, a tree's
 * trunk, or a column not generated yet. Where something walking first lands.
 *
 * The search starts 8 blocks over the land, which in a tall tree is inside
 * its trunk: animals and raiders were put there, in the wood, for good.
 */
export function surfaceAt(world, x, z) {
  if (!isLoaded(world, x, z)) return null;
  const land = world.surfaceHeight(x, z) | 0;
  const start = Math.min(world.height - 1, land + 8);
  for (let y = start; y >= 0; y--) {
    const id = world.getBlock(x, y, z);
    if (id === 0) continue;
    if (isFluid(id) || LEAVES.has(id)) return null;
    // A log lying on the ground can be stood on; a trunk or a bough cannot.
    if (TRUNKS.has(id) && y > land) return null;
    const box = world.collisionBoxAt(x, y, z);
    if (!box) continue;
    return world.collisionBoxAt(x, y + 1, z) ? null : box.maxY;
  }
  return null;
}

/**
 * Where something `tall` blocks high would stand at (x, z) coming from
 * height `fromY`: a step up of one at most, a drop of three at most,
 * headroom for its body, and never into water — unless it swims, `swim`
 * blocks deep. Null means it can't go there. A fence or a shut gate is too tall to step (World.collisionBoxAt);
 * an open gate has nothing in the way at all.
 */
export function groundAt(world, x, z, fromY, tall, swim = 0) {
  if (!isLoaded(world, x, z)) return null;
  const bx = Math.floor(x), bz = Math.floor(z);
  const base = Math.floor(fromY);
  for (let y = base + STEP; y >= base - DROP; y--) {
    const box = world.collisionBoxAt(bx, y, bz);
    if (!box) {
      if (isFluid(world.getBlock(bx, y, bz))) {
        // A swimmer floats `swim` below the top of the water (fromY is that
        // top while it swims) — but not up a waterfall.
        if (!swim || y + 1 > fromY + STEP + 0.01) return null;
        return y + 1 - swim;
      }
      continue;
    }
    if (LEAVES.has(world.getBlock(bx, y, bz))) return null;
    if (box.maxY > fromY + STEP + 0.01) return null;
    for (let h = y + 1; h <= y + tall; h++) {
      if (world.collisionBoxAt(bx, h, bz)) return null;
    }
    return box.maxY;
  }
  return null;
}

/** Half a person's width — see bodyFits. */
export const BODY_HALF = 0.28;

/**
 * Whether a whole body fits standing at (x, z) with its feet at `footY`:
 * every corner of it clear of anything solid from its feet to the top of
 * its head. groundAt only asks about the middle of someone, so on its own
 * it let half a person walk into a wall or round a corner through the
 * stone (reported: they "cross some blocks").
 */
export function bodyFits(world, x, z, footY, tall = 1.8, half = BODY_HALF) {
  // From the knee up: anything lower is a step their feet go up, the way
  // the middle of them does (groundAt), and a corner over the next step up
  // must not stop them climbing it.
  const from = footY + STEP + 0.01, top = footY + tall;
  const y0 = Math.floor(from), y1 = Math.floor(top - 0.01);
  const x0 = Math.floor(x - half), x1 = Math.floor(x + half);
  const z0 = Math.floor(z - half), z1 = Math.floor(z + half);
  // The four corners, each column once: a body inside one block is one column.
  for (let bx = x0; ; bx = x1) {
    for (let bz = z0; ; bz = z1) {
      for (let y = y0; y <= y1; y++) {
        const box = world.collisionBoxAt(bx, y, bz);
        if (box && box.maxY > from && box.minY < top) return false;
      }
      if (bz === z1) break;
    }
    if (bx === x1) break;
  }
  return true;
}

/** Distance along a ray to where it enters a box, or null if it misses. */
export function rayBox(o, d, minX, minY, minZ, maxX, maxY, maxZ) {
  let tmin = 0, tmax = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const oo = axis === 0 ? o.x : axis === 1 ? o.y : o.z, dd = axis === 0 ? d.x : axis === 1 ? d.y : d.z;
    const lo = axis === 0 ? minX : axis === 1 ? minY : minZ, hi = axis === 0 ? maxX : axis === 1 ? maxY : maxZ;
    if (Math.abs(dd) < 1e-9) {
      if (oo < lo || oo > hi) return null;
      continue;
    }
    let t1 = (lo - oo) / dd, t2 = (hi - oo) / dd;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return tmin;
}
