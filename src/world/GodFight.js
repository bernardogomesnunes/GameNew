import { STAGES, GOD, MOVES, HAS, RING, CHANGE, SLAB, HELPERS } from '../config/godFight.js';
import { WANDERERS } from '../config/wanderers.js';
import { CUBE_SIZE } from './godCube.js';
import { CubeFloor, fallsAt, slabAt, slabMiddle, PILLAR_X, PILLAR_Z } from './cubeFloor.js';
import { turnTo } from './bodies.js';

/**
 * END-1: what the god does in his cube. Wanderers gives him a frame at a time
 * (tick), and asks what a blow of yours takes off him (takes). `mood` is what
 * he is at, and `t` how long it still is:
 *
 *   wake    a roar, as you come in
 *   hunt    coming at you, and choosing a move
 *   swing, slam, crouch, stones, lines, charge, orb   the wind-up of one
 *   air     in a leap; `run` in a charge
 *   stun    open to every blow
 *   change  between two stages: nothing hurts him, and the floor falls
 *
 * What is in the air or on the floor goes on by itself: `rings` (slams),
 * `drops` (what falls from the roof), `beams` (the cracks of the last stage)
 * and `balls` (the sky god's light). The floor is its own (cubeFloor.js).
 *
 * `hurt(hits, how, from)` is a blow on you, `on(what, data)` everything there
 * is to see and hear, `call(n, spots)` brings his helpers. Pure: no blocks, no picture.
 */
const TURN = 5, DEG = Math.PI / 180, MIDDLE = CUBE_SIZE / 2;
const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class GodFight {
  constructor({ site, kind, stage = 0, rand = Math.random, hurt = () => {}, on = () => {}, call = () => 0, take, put }) {
    Object.assign(this, { site, kind, rand, hurt, on, call });
    this.stage = Math.max(0, Math.min(STAGES - 1, stage));
    this.floor = new CubeFloor({ stage: this.stage, take, put });
    this.y = site.y + 1;
    this.rings = []; this.drops = []; this.beams = []; this.balls = [];
    this.pillars = new Set(); // the broken ones
    this.ready = Object.fromEntries(Object.keys(MOVES).map((k) => [k, 2]));
    this.rest = 0;
    this.helpIn = HELPERS.first;
    this.mood = 'wake'; this.t = GOD.wake;
    this.last = null;
    this.blocked = 0;
    this.started = false;
  }

  get max() { return WANDERERS[this.kind].hp; }
  /** The health he goes no lower than in this stage: what ends it. */
  get low() { return Math.round(this.max * (STAGES - 1 - this.stage) / STAGES); }
  get high() { return Math.round(this.max * (STAGES - this.stage) / STAGES); }
  get safe() { return this.mood === 'wake' || this.mood === 'change'; }
  get own() { return this.kind === 'dark_god' ? 'charge' : 'orb'; }

  /** What a blow of `damage` takes off him: none between stages, and never past the end of one. */
  takes(p, damage) {
    if (this.safe || this.mood === 'air') return 0;
    return this.stage >= STAGES - 1 ? damage : Math.max(0, Math.min(damage, p.hp - this.low));
  }

  // ---- where he can stand --------------------------------------------------

  local(x, z) { return { x: x - this.site.x, z: z - this.site.z }; }

  /** Whether all of him has floor under it at (x, z), and no pillar, wall or altar in it. */
  free(x, z) {
    const l = this.local(x, z), b = GOD.body;
    if (l.x < 1 + b || l.z < 1 + b || l.x > CUBE_SIZE - 1 - b || l.z > CUBE_SIZE - 1 - b) return false;
    if (l.z < 13 + b && Math.abs(l.x - MIDDLE - 0.5) < 6.6 + b) return false;
    if (this.pillarAt(x, z, b)) return false;
    for (const ox of [-b, b]) for (const oz of [-b, b]) if (!this.floor.solid(l.x + ox, l.z + oz)) return false;
    return true;
  }

  /** The standing pillar within `b` of (x, z): { key, x, z }, or null. */
  pillarAt(x, z, b) {
    const l = this.local(x, z);
    for (const px of PILLAR_X) {
      if (Math.abs(l.x - px - 0.5) > 0.5 + b) continue;
      for (const pz of PILLAR_Z) {
        const key = `${px},${pz}`;
        if (Math.abs(l.z - pz - 0.5) <= 0.5 + b && !this.pillars.has(key)) return { key, x: px, z: pz };
      }
    }
    return null;
  }

  go(p, x, z, speed, dt) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return true;
    const s = Math.min(d, speed * dt), ux = dx / d, uz = dz / d;
    p.target = { x, z };
    for (const [ox, oz] of [[ux * s, uz * s], [Math.sign(ux) * s, 0], [0, Math.sign(uz) * s]]) {
      if ((ox || oz) && this.free(p.x + ox, p.z + oz)) { p.x += ox; p.z += oz; return true; }
    }
    p.target = null;
    return false;
  }

  /** A place he can land, as near (x, z) as there is one. */
  landing(x, z) {
    if (this.free(x, z)) return { x, z };
    for (let r = 1; r <= 14; r++) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, tx = x + Math.sin(a) * r, tz = z + Math.cos(a) * r;
      if (this.free(tx, tz)) return { x: tx, z: tz };
    }
    return { x: this.site.x + MIDDLE, z: this.site.z + MIDDLE };
  }

  // ---- a frame ---------------------------------------------------------------

  tick(p, dt, player) {
    this.p = p; this.you = player;
    p.vy = 0; p.kx = p.kz = 0; p.target = null; p.engaged = !this.safe; p.size = GOD.size;
    this.floor.tick(dt, (i) => this.under(i, p));
    this.goOn(dt, player);
    if (p.dead) return;
    this.t = Math.max(0, this.t - dt);
    this.rest = Math.max(0, this.rest - dt);
    for (const k in this.ready) this.ready[k] = Math.max(0, this.ready[k] - dt);
    const dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz) || 1;

    // Down to the end of a stage: whatever he was at, he breaks it off.
    if (!this.safe && this.mood !== 'air' && this.stage < STAGES - 1 && p.hp <= this.low) return this.change(p);
    // Thrown off by a parry or a heavy blow. In the air, in a charge or between stages he is not.
    if (p.stunned > 0) {
      if (this.safe || this.mood === 'air' || this.mood === 'run') { p.stunned = 0; p.open = 0; }
      else if (this.mood !== 'stun') this.to(p, 'stun', p.stunned);
    }
    this.help(dt);
    const face = (rate = TURN) => { p.facing = turnTo(p.facing ?? 0, Math.atan2(dx, dz), rate * dt); p.faces = p.facing; };
    if (this.mood !== 'air') p.y = this.y;

    switch (this.mood) {
      case 'wake': face(2); if (!this.started) { this.started = true; this.on('wake'); } if (!this.t) this.to(p, 'hunt'); break;
      case 'hunt': face(); this.hunt(p, dt, player, d); break;
      case 'stun': p.faces = p.facing; if (!this.t) { p.stunned = 0; this.to(p, 'hunt'); this.rest = 0.5; } break;
      case 'swing': {
        face(this.t > 0.25 ? 3.2 : 0.8);
        if (this.t) break;
        const m = MOVES.swing, off = Math.abs(near(Math.atan2(dx, dz) - p.facing));
        const hit = d <= m.reach + 0.4 && off <= m.arc * DEG / 2 && Math.abs((player.y ?? this.y) - this.y) < 3;
        p.strike = 0.3;
        this.on(hit ? 'swing' : 'miss');
        if (hit) this.hurt(m.hurts, 'swing', p);
        if (--this.left > 0) { this.wind(p, 'swing', m.wind * 0.8); break; }
        this.done(p, 'swing', 0.5);
        break;
      }
      case 'slam':
        face(1.5);
        if (this.t) break;
        p.strike = 0.3;
        for (let i = 0; i < MOVES.slam.rings[this.stage]; i++) this.rings.push({ x: p.x, z: p.z, r: RING.from, wait: i * MOVES.slam.apart, met: false });
        this.on('slam', { x: p.x, z: p.z });
        this.done(p, 'slam', 0.9);
        break;
      case 'crouch': face(4); if (!this.t) this.up(p, this.after ? this.aside(p, player) : null); break;
      case 'air': this.fly(p, dt); break;
      case 'charge':
        if (this.t > 0.3) face(4);
        if (!this.t) { this.mood = 'run'; this.t = MOVES.charge.most; this.met = false; this.on('charge'); }
        break;
      case 'run': this.run(p, dt, player); break;
      case 'orb':
        face(4);
        if (this.t) break;
        p.strike = 0.3;
        this.balls.push({ x: p.x + Math.sin(p.facing) * 2, y: this.y + 1.6, z: p.z + Math.cos(p.facing) * 2, vx: Math.sin(p.facing), vz: Math.cos(p.facing), life: MOVES.orb.life, back: false });
        this.on('orb', { x: p.x, z: p.z });
        this.done(p, 'orb', 0.4);
        break;
      case 'stones': face(2); if (!this.t) { this.rain = { left: MOVES.stones.count[this.stage], t: 0 }; this.on('cast'); this.done(p, 'stones', 0); } break;
      case 'lines':
        // He stands while the cracks run out from him, and gets his breath after them.
        if (this.t) break;
        p.strike = 0.3;
        this.done(p, 'lines', 0);
        this.open(p, MOVES.lines.rest);
        break;
      case 'change': this.between(p, dt); break;
    }
  }

  to(p, mood, t = 0) { if (mood === 'stun') this.after = null; this.mood = mood; this.t = t; p.winding = null; p.windup = 0; }

  /** A wind-up you can see: both arms up. */
  wind(p, mood, seconds) {
    this.mood = mood; this.t = seconds;
    p.winding = { hits: 0, heavy: true }; p.windup = p.windFor = seconds;
    this.on('wind', { mood, seconds });
  }

  done(p, move, more) {
    this.ready[move] = MOVES[move].every;
    this.rest = GOD.rest[this.stage] + more;
    this.last = move;
    this.to(p, 'hunt');
  }

  /** Off his balance for `seconds`: every blow lands harder (Wanderers.offBalance). */
  open(p, seconds) {
    p.stunned = seconds; p.open = seconds;
    this.to(p, 'stun', seconds);
    this.on('stun', { seconds });
  }

  under(i, p) {
    const m = slabMiddle(i), l = this.local(p.x, p.z);
    return Math.abs(m.x - l.x) < 2 + GOD.body && Math.abs(m.z - l.z) < 2 + GOD.body;
  }

  hunt(p, dt, player, d) {
    p.engaged = true;
    const far = d - GOD.stand;
    if (far > 0.3) {
      const ok = this.go(p, player.x, player.z, d > 12 ? GOD.run : GOD.walk, dt);
      this.blocked = ok ? Math.max(0, this.blocked - dt) : this.blocked + dt;
    } else if (d < GOD.stand - 0.9) {
      this.go(p, p.x - (player.x - p.x), p.z - (player.z - p.z), GOD.walk * 0.7, dt);
    }
    if (this.rest > 0) return;
    const can = this.choices(d);
    if (!can.length) return;
    // A stage begins with what is new in it.
    if (this.fresh && can.includes(this.fresh)) { const move = this.fresh; this.fresh = null; return this.begin(p, move, player); }
    const other = can.filter((m) => m !== this.last || m === 'swing'), pick = other.length ? other : can;
    this.begin(p, pick[Math.floor(this.rand() * pick.length)], player);
  }

  /** The moves that would do something from `d` away, each as many times as it is likely. */
  choices(d) {
    const has = HAS[this.stage], out = [], is = (m) => has.includes(m) && !this.ready[m];
    if (is('swing') && d <= MOVES.swing.reach) out.push('swing', 'swing', 'swing');
    if (is('slam') && d <= MOVES.slam.within) out.push('slam', 'slam');
    if (is('leap') && (d >= MOVES.leap.from || this.blocked > GOD.stuck || (this.stage && d > 7))) out.push('leap');
    const own = this.own, m = MOVES[own];
    if (is(own) && d <= m.to) out.push(own, own, own);
    if (is('stones') && !this.rain) out.push('stones', 'stones');
    if (is('lines') && d <= MOVES.lines.long - 2) out.push('lines', 'lines', 'lines');
    return out;
  }

  begin(p, move, player) {
    const m = MOVES[move];
    // Too near you for his own move: off to one side in a leap, and it comes from there.
    if (move === this.own && Math.hypot(player.x - p.x, player.z - p.z) < m.from) { this.after = move; return this.wind(p, 'crouch', MOVES.leap.wind * 0.7); }
    if (move === 'swing') this.left = m.times[this.stage];
    if (move === 'leap') return this.wind(p, 'crouch', m.wind);
    this.wind(p, move, m.wind);
    if (move === 'lines') {
      const at = Math.atan2(player.x - p.x, player.z - p.z);
      for (let i = 0; i < m.count; i++) this.beams.push({ x: p.x, z: p.z, a: at + (i * Math.PI * 2) / m.count, t: m.wind, of: m.wind, long: m.long, wide: m.wide });
    }
  }

  // ---- the leap ---------------------------------------------------------------

  /** Somewhere to leap to with room between you: the way he faces away from, or as near that as the floor allows. */
  aside(p, player) {
    const a = Math.atan2(p.x - player.x, p.z - player.z);
    let best = null, far = 0;
    for (let k = 0; k < 12; k++) {
      const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, x = player.x + Math.sin(b) * MOVES.back, z = player.z + Math.cos(b) * MOVES.back;
      if (this.free(x, z)) return { x, z };
      const at = this.landing(x, z), d = Math.hypot(at.x - player.x, at.z - player.z);
      if (d > far) { far = d; best = at; }
    }
    return best;
  }

  up(p, to = null) {
    this.blocked = 0;
    const m = MOVES.leap, you = this.you, a = Math.atan2(p.x - you.x, p.z - you.z);
    const d = Math.hypot(you.x - p.x, you.z - p.z), reach = Math.min(1, m.most / (d || 1));
    // On you, a step short: standing still under him is what it punishes.
    const at = to ?? this.landing(p.x + (you.x + Math.sin(a) * 0.8 - p.x) * reach, p.z + (you.z + Math.cos(a) * 0.8 - p.z) * reach);
    this.jump = { x0: p.x, z0: p.z, x1: at.x, z1: at.z, t: 0, home: !!to && !this.after };
    if (!to) this.drops.push({ x: at.x, z: at.z, r: m.r, t: m.air, of: m.air, how: 'leap' });
    this.to(p, 'air');
    this.on('leap', { x: p.x, z: p.z });
  }

  fly(p, dt) {
    const j = this.jump, m = MOVES.leap;
    j.t = Math.min(1, j.t + dt / m.air);
    p.x = j.x0 + (j.x1 - j.x0) * j.t; p.z = j.z0 + (j.z1 - j.z0) * j.t;
    p.y = this.y + Math.sin(j.t * Math.PI) * m.high;
    p.faces = p.facing = Math.atan2(j.x1 - j.x0, j.z1 - j.z0) || p.facing;
    if (j.t < 1) return;
    p.y = this.y; p.strike = 0.3;
    this.on('land', { x: p.x, z: p.z, r: m.r });
    if (j.home) return this.stand(p);
    if (this.after) { const move = this.after; this.after = null; return this.wind(p, move, MOVES[move].wind); }
    if (this.stage) this.rings.push({ x: p.x, z: p.z, r: RING.from, wait: 0.15, met: false });
    this.done(p, 'leap', 0.4);
  }

  // ---- the stone god's charge ----------------------------------------------------

  run(p, dt, player) {
    const m = MOVES.charge, ux = Math.sin(p.facing), uz = Math.cos(p.facing);
    p.faces = p.facing;
    p.target = { x: p.x + ux * 4, z: p.z + uz * 4 };
    for (let left = m.speed * dt; left > 0; left -= 0.25) {
      const s = Math.min(0.25, left), x = p.x + ux * s, z = p.z + uz * s;
      const post = this.pillarAt(x, z, GOD.body);
      if (post) {
        this.pillars.add(post.key);
        this.on('pillar', { x: post.x, z: post.z, ux, uz });
        this.done(p, 'charge', 0);
        return this.open(p, m.stun);
      }
      if (!this.free(x, z)) {
        const l = this.local(x, z), edge = l.x > 2.2 && l.z > 2.2 && l.x < CUBE_SIZE - 2.2 && l.z < CUBE_SIZE - 2.2 && !this.floor.solid(l.x + ux, l.z + uz);
        this.on(edge ? 'halt' : 'crash', { x: p.x + ux, z: p.z + uz });
        this.done(p, 'charge', 0);
        return this.open(p, edge ? m.edge : m.wall);
      }
      p.x = x; p.z = z;
      if (!this.met && Math.hypot(player.x - x, player.z - z) < m.wide && Math.abs((player.y ?? this.y) - this.y) < 2.6) {
        this.met = true;
        this.hurt(m.hurts, 'charge', p);
      }
    }
    if (!this.t) { this.on('halt', { x: p.x, z: p.z }); this.done(p, 'charge', 0); this.open(p, m.edge); }
  }

  // ---- between two stages ------------------------------------------------------------

  change(p) {
    p.hp = this.low; p.stunned = 0; p.open = 0;
    this.balls = []; this.beams = []; this.rain = null; this.drops = []; this.after = null;
    this.stage++;
    this.on('change', { stage: this.stage });
    this.up(p, { x: this.site.x + MIDDLE, z: this.site.z + MIDDLE });
  }

  /** Down in the middle of the hall: his arms go up, and the floor begins to go. */
  stand(p) {
    this.wind(p, 'change', CHANGE.lasts);
    this.floor.settle(this.stage);
    const list = fallsAt(this.stage);
    // Sixteen by sixteen at a time: every slab of a part has the same moment.
    list.forEach((i, n) => this.floor.crack(i, CHANGE.crack + CHANGE.falls * (Math.floor(n / 14) * 14) / list.length));
    this.on('falls', { slabs: list.length });
  }

  between(p, dt) {
    p.facing = (p.facing ?? 0) + dt * 0.8; p.faces = p.facing;
    p.windup = Math.max(0.05, this.t);
    if (this.t) return;
    this.to(p, 'hunt');
    this.rest = 0.6;
    for (const k in this.ready) this.ready[k] = Math.min(this.ready[k], 1);
    this.helpIn = 0;
    this.fresh = this.stage === 1 ? 'stones' : 'lines';
    this.on('stage', { stage: this.stage });
  }

  help(dt) {
    if (this.safe) return;
    this.helpIn -= dt;
    if (this.helpIn > 0) return;
    this.helpIn = HELPERS.every;
    this.call(HELPERS.come[this.stage], HELPERS.most[this.stage]);
  }

  // ---- what is in the air and on the floor -----------------------------------------------

  goOn(dt, you) {
    const foot = (you.y ?? this.y) - this.y;
    if (this.rain) {
      this.rain.t -= dt;
      if (this.rain.t <= 0) {
        this.rain.t = MOVES.stones.beat;
        // One on you, the next a little way off: running straight on is as bad as standing.
        const a = this.rand() * Math.PI * 2, off = this.rain.left % 2 ? 0 : 1.5 + this.rand() * 3;
        this.drops.push({ x: you.x + Math.sin(a) * off, z: you.z + Math.cos(a) * off, r: MOVES.stones.r, t: MOVES.stones.fall, of: MOVES.stones.fall, how: 'stone' });
        if (--this.rain.left <= 0) this.rain = null;
      }
    }
    if (this.drops.length) this.drops = this.drops.filter((s) => {
      s.t -= dt;
      if (s.t > 0) return true;
      if (Math.hypot(you.x - s.x, you.z - s.z) <= s.r + 0.2 && foot > -1 && foot < 4) this.hurt(s.how === 'leap' ? MOVES.leap.hurts : MOVES.stones.hurts, s.how, s);
      if (s.how === 'stone') { this.on('stone', s); if (this.stage === STAGES - 1) this.smash(s.x, s.z); }
      return false;
    });
    if (this.rings.length) this.rings = this.rings.filter((r) => {
      if (r.wait > 0) { r.wait -= dt; return true; }
      const was = r.r;
      r.r += RING.speed * dt;
      const d = Math.hypot(you.x - r.x, you.z - r.z);
      if (!r.met && d > was - RING.thick && d < r.r + RING.thick && foot > -1 && foot < RING.over) { r.met = true; this.hurt(RING.hurts, 'ring', r); }
      return r.r < RING.to;
    });
    if (this.beams.length) {
      let struck = false, went = false;
      this.beams = this.beams.filter((b) => {
        b.t -= dt;
        if (b.t > 0) return true;
        went = true;
        const dx = you.x - b.x, dz = you.z - b.z, ux = Math.sin(b.a), uz = Math.cos(b.a), on = dx * ux + dz * uz, side = Math.abs(dx * uz - dz * ux);
        if (!struck && on > 0 && on < b.long && side < b.wide / 2 + 0.2 && foot > -1 && foot < 3) { struck = true; this.hurt(MOVES.lines.hurts, 'line', b); }
        this.on('line', b);
        for (let k = 7; k < b.long; k += 9) this.smash(b.x + ux * k, b.z + uz * k);
        return false;
      });
      if (went) this.on('lines');
    }
    if (this.balls.length) this.balls = this.balls.filter((b) => this.ball(b, dt, you));
  }

  /** A slab of the last stage's floor, struck: it falls, and comes back. */
  smash(x, z) {
    const l = this.local(x, z), i = slabAt(l.x, l.z);
    if (i >= 0 && this.floor.crack(i, SLAB.crack, SLAB.back)) this.on('crack', { i });
  }

  ball(b, dt, you) {
    const m = MOVES.orb, p = this.p;
    b.life -= dt;
    const to = b.back ? p : you, dx = to.x - b.x, dz = to.z - b.z, d = Math.hypot(dx, dz) || 1;
    // It bends towards you slowly, so a step aside at the end gets by it.
    const a = b.back ? Math.atan2(dx, dz) : turnTo(Math.atan2(b.vx, b.vz), Math.atan2(dx, dz), 1.5 * dt), v = b.back ? m.back : m.speed;
    b.vx = Math.sin(a); b.vz = Math.cos(a);
    b.x += b.vx * v * dt; b.z += b.vz * v * dt;
    if (b.back) {
      if (p.dead) return false;
      if (d > 1.6 + v * dt) return true;
      this.on('orbHome', b);
      if (!this.safe && this.mood !== 'air') {
        p.hp = Math.max(1, p.hp - this.takes(p, m.harm)); p.hurt = 0.3;
        this.open(p, m.stun);
      }
      return false;
    }
    if (d < m.r && Math.abs((you.y ?? this.y) + 0.9 - b.y) < 1.8) { this.on('orbHit', b); this.hurt(m.hurts, 'orb', b); return false; }
    if (b.life <= 0 || this.pillarAt(b.x, b.z, 0.4)) { this.on('orbOut', b); return false; }
    return true;
  }

  /** You strike: the ball in front of you goes back to him. `yaw` is where you look. */
  strikeBall(you, yaw) {
    for (const b of this.balls) {
      const dx = b.x - you.x, dz = b.z - you.z, d = Math.hypot(dx, dz);
      if (b.back || d > MOVES.orb.reach) continue;
      if (d > 0.8 && Math.abs(near(Math.atan2(-dx, -dz) - yaw)) > 0.9) continue;
      b.back = true;
      this.on('orbBack', b);
      return true;
    }
    return false;
  }

  /** He is down: nothing of his goes on, and the floor comes back. */
  end(seconds = 4) {
    this.rings = []; this.drops = []; this.beams = []; this.balls = []; this.rain = null;
    this.mood = 'over';
    this.floor.mend(seconds);
  }
}
