import { AT_ONCE, CALLS, FOES, GUARDIAN_HP, PLATES, RISE, SPIKES, TILES, TWIST, crowd, fierce, tough } from '../config/deepFloors.js';
import { WANDERERS } from '../config/wanderers.js';
import { BARS, tileCells, tileId } from './deepFloor.js';

/**
 * END-3: one floor under the library being played (config/deepFloors.js has the
 * numbers, world/deepFloor.js the rooms). Game gives it a frame at a time.
 *
 * Everything here counts from the floor's own corner. What it asks of the world:
 *   set(x, y, z, id)          a block
 *   foe(kind, at, extra)      somebody to fight, a person of Wanderers
 *   guardian(kind, at, extra) the one in the hall. It has `hp`, `most`, `dead`
 *   hurt(hits, how, from)     a trap on you
 *   on(what, data)            something to see or hear
 *
 * A room is `idle` until you walk in, then `on`, then `done`. A fight shuts its
 * doors till the last of them is down. Spikes and tiles go on as long as you are
 * in the room. The stones open their door when you have stood on them in order.
 */
export class FloorRun {
  constructor({ plan, set, foe, guardian, hurt = () => {}, on = () => {}, rand = Math.random }) {
    Object.assign(this, { plan, n: plan.n, set, foe, make: guardian, hurt, on, rand });
    this.rooms = [...plan.rooms, plan.hall];
    this.t = 0;
    this.room = null;
    this.foes = [];
    this.guard = null;
    this.stage = 'rooms'; // hall, won
    this.sore = 0;
    this.felled = 0;
    for (const q of this.rooms) {
      q.state = 'idle';
      if (q.trap === 'tiles') for (const t of q.tiles) { t.crack = 0; t.back = 0; }
      if (q.trap === 'plates') { q.order = this.order(q); q.at = 0; q.showing = -1; q.wait = 0; q.on = -1; q.since = 0; this.shut(q.doors.filter((d) => this.ahead(q, d))); }
    }
  }

  get twist() { return TWIST[this.plan.twist] ?? {}; }
  /** What whoever is down there has more of than on the first floor. */
  get strength() { return tough(this.n) * (this.twist.hp ?? 1); }
  get blows() { return fierce(this.n) * (this.twist.hits ?? 1); }

  /** Whether a door leads further in. */
  ahead(q, d) { return d.to === 'hall' || (!d.side_way && d.to.i > q.i); }
  shut(doors, shut = true) { for (const d of doors) for (const [x, y, z] of d.cells) this.set(x, y, z, shut ? BARS : 0); }

  roomAt(x, z, inside = 0) { return this.rooms.find((q) => Math.abs(x - q.x - 0.5) < q.hw + 0.5 - inside && Math.abs(z - q.z - 0.5) < q.hl + 0.5 - inside) ?? null; }

  /** @param you  { x, y, z, grounded, still } from the corner */
  tick(dt, you) {
    this.t += dt;
    this.sore = Math.max(0, this.sore - dt);
    const q = this.roomAt(you.x, you.z);
    if (q !== this.room) { this.room = q; if (q?.trap === 'plates') q.on = -1; }
    if (q?.state === 'idle' && this.roomAt(you.x, you.z, 1.3) === q) this.enter(q, you);
    // Fallen tiles come back wherever you wait for them.
    for (const o of this.rooms) for (const t of o.tiles ?? []) if (t.back > 0) { t.back -= dt; if (t.back <= 0) { this.lay(o, t, true); this.on('tileBack', t); } }
    if (!q) return;
    if (q.spikes) this.spikes(q, you);
    if (q.tiles) this.tiles(q, dt, you);
    if (q.plates && q.state === 'on') this.plates(q, dt, you);
    if (q.kind === 'fight' && q.state === 'on') this.waves(q, dt, you);
    if (q.kind === 'hall' && q.state === 'on') this.hall(q, dt, you);
  }

  enter(q, you) {
    q.state = 'on';
    q.from = q.doors.reduce((a, d) => (Math.hypot(d.x - you.x, d.z - you.z) < Math.hypot(a.x - you.x, a.z - you.z) ? d : a));
    if (q.kind === 'fight') {
      const k = this.twist;
      q.left = crowd(this.n) * (k.more ?? 1);
      q.once = k.once ?? AT_ONCE;
      q.next = 0.5;
      q.total = 0;
      this.shut(q.doors);
      this.on('shut', q);
    } else if (q.kind === 'hall') {
      this.stage = 'hall';
      this.shut(q.doors);
      const kind = this.plan.guardian, hp = Math.round((GUARDIAN_HP[kind] ?? 150) * this.strength);
      this.guard = this.make(kind, this.plan.throne, { hp, fierce: this.blows, pace: this.twist.pace ?? 1 });
      this.called = 0;
      this.on('guardian', { kind, guard: this.guard });
    } else {
      if (q.kind !== 'trap') q.state = 'done';
      if (q.trap === 'plates') q.wait = 1.1;
      this.on(q.trap ?? q.kind, q);
    }
  }

  // ---- those who come for you ------------------------------------------------

  /** Who can come on this floor for what is left of a room, the likely ones more often. */
  pick(left) {
    const archers = this.plan.twist === 'archers';
    const can = Object.entries(FOES).filter(([, f]) => f.from <= this.n && f.cost <= left + 0.5);
    if (archers && this.rand() < 0.5) return 'hollow_archer';
    let sum = can.reduce((s, [, f]) => s + f.share, 0) * this.rand();
    for (const [kind, f] of can) { sum -= f.share; if (sum <= 0) return kind; }
    return 'hollow';
  }

  /** One of them, up out of the floor at a spot not too near you. */
  raise(q, kind, you) {
    const free = q.spots.filter((s) => Math.hypot(s.x - you.x, s.z - you.z) > 4 && !this.foes.some((p) => !p.dead && Math.hypot(p.lx - s.x, p.lz - s.z) < 1.4));
    const at = free.length ? free[Math.floor(this.rand() * free.length)] : q.spots[Math.floor(this.rand() * q.spots.length)];
    if (!at) return null;
    const hp = Math.max(4, Math.round((WANDERERS[kind].hp ?? 20) * this.strength));
    const p = this.foe(kind, at, { hp, most: hp, fierce: this.blows, pace: this.twist.pace ?? 1, rising: RISE });
    p.lx = at.x; p.lz = at.z;
    this.foes.push(p);
    this.on('rise', at);
    return p;
  }

  count() { this.foes = this.foes.filter((p) => { if (p.dead) this.felled++; return !p.dead && !p.done; }); return this.foes.length; }

  waves(q, dt, you) {
    q.next -= dt;
    const up = this.count();
    if (q.left >= 0.75 && q.next <= 0 && up < q.once) {
      const kind = this.pick(q.left);
      if (this.raise(q, kind, you)) { q.left -= FOES[kind].cost; q.total++; }
      // The first few together, then one at a time as they fall.
      q.next = q.total < 3 ? 0.35 : up > 2 ? 2.2 : 0.8;
    }
    if (q.left < 0.75 && !this.foes.length) { q.state = 'done'; this.shut(q.doors, false); this.on('clear', q); }
  }

  hall(q, dt, you) {
    const g = this.guard;
    this.count();
    if (g.dead || g.dying > 0) {
      q.state = 'done';
      this.stage = 'won';
      // Whoever it called goes with it.
      for (const p of this.foes) p.done = true;
      this.foes = [];
      this.shut(q.doors, false);
      return this.on('won', { guard: g, kind: this.plan.guardian });
    }
    // A captain and a beast call when they are hurt. The Keeper has his own time for it (world/KeeperFight.js).
    if (this.plan.guardian === 'keeper' || this.called >= CALLS.at.length || g.hp > (g.most ?? g.hp) * CALLS.at[this.called]) return;
    this.called++;
    this.call(CALLS.come[Math.min(CALLS.come.length - 1, Math.floor(this.n / 4))], you);
    this.on('calls', g);
  }

  /** So many of them round the hall. */
  call(come, you, most = 5) {
    for (let i = 0; i < come && this.foes.length < most; i++) this.raise(this.plan.hall, this.rand() < 0.3 && this.n > 2 ? 'hollow_archer' : 'hollow', you);
  }

  // ---- the traps ---------------------------------------------------------------

  /** Seconds from one time a spike is up to the next: shorter further down. */
  get beat() { return Math.max(SPIKES.least, SPIKES.every - this.n * 0.05); }
  /** How far a group of spikes is out, 0 to 1, or less than 0 while its warning shows. */
  spikeOut(phase) {
    const T = this.beat, s = (this.t + (phase * T) / 3) % T;
    if (s < SPIKES.up) return Math.min(1, s * 9) * Math.min(1, (SPIKES.up - s) * 6);
    return s > T - SPIKES.warn ? -(s - (T - SPIKES.warn)) / SPIKES.warn : 0;
  }

  spikes(q, you) {
    if (this.sore > 0 || you.y > 1.7) return;
    const x = Math.floor(you.x), z = Math.floor(you.z), s = q.spikes.find((c) => c.x === x && c.z === z);
    if (!s || this.spikeOut(s.phase) < 0.6) return;
    this.sore = SPIKES.again;
    this.hurt(SPIKES.hurts, 'spikes', null);
    this.on('stung', { x: you.x, z: you.z });
  }

  tiles(q, dt, you) {
    const x = Math.floor(you.x), z = Math.floor(you.z);
    for (const t of q.tiles) {
      if (t.back > 0 || t.gone) continue;
      if (t.crack > 0) {
        t.crack -= dt;
        if (t.crack <= 0) { this.lay(q, t, false); t.back = TILES.back; this.on('tile', { t, q }); }
      } else if (you.grounded && you.y > 0.8 && x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1 && !q.ledge(x, z)) { t.crack = TILES.holds; this.on('crack', t); }
    }
    if (you.y > 1 - TILES.fall) return;
    this.hurt(TILES.hurts, 'pit', null);
    this.on('fell', { ...this.doorstep(q, q.from ?? q.doors[0]) });
  }

  lay(q, t, there) { for (const [x, y, z] of tileCells(q, t)) this.set(x, y, z, there ? tileId(this.plan.made, t) : 0); }

  /** Just inside a door. */
  doorstep(q, d) { return { x: d.x + 0.5 + Math.sign(q.x - d.x) * (d.side === 'e' || d.side === 'w' ? 1 : 0), y: 1, z: d.z + 0.5 + Math.sign(q.z - d.z) * (d.side === 'n' || d.side === 's' ? 1 : 0) }; }

  /** The stones in the order they light up: never the same one twice running. */
  order(q) {
    const out = [], n = Math.min(PLATES.most, PLATES.first + Math.floor((this.n - 1) / 4));
    while (out.length < n) { const i = Math.floor(this.rand() * q.plates.length); if (i !== out.at(-1)) out.push(i); }
    return out;
  }

  /** Which stone is lit: while they are shown, and the one you have just stood on. */
  lit(q) {
    if (q.showing >= 0) return q.lit ? q.order[q.showing] : -1;
    return q.glow > 0 ? q.on : -1;
  }

  plates(q, dt, you) {
    q.glow = Math.max(0, (q.glow ?? 0) - dt);
    if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0) { q.showing = 0; q.clock = 0; q.lit = true; this.on('note', { i: 0, plate: q.plates[q.order[0]] }); } return; }
    if (q.showing >= 0) {
      q.clock += dt;
      if (q.lit && q.clock > PLATES.show) { q.lit = false; q.clock = 0; }
      else if (!q.lit && q.clock > PLATES.rest) {
        q.showing++; q.clock = 0; q.lit = true;
        if (q.showing >= q.order.length) { q.showing = -1; q.at = 0; q.since = 0; q.idle = 0; this.on('yours', q); }
        else this.on('note', { i: q.showing, plate: q.plates[q.order[q.showing]] });
      }
      return;
    }
    const i = you.y < 1.6 ? q.plates.findIndex((p) => Math.abs(you.x - p.x - 0.5) < 1.5 && Math.abs(you.z - p.z - 0.5) < 1.5) : -1;
    q.idle = (q.idle ?? 0) + dt;
    if (q.idle > PLATES.again) { q.wait = 0.4; q.at = 0; return; }
    if (i !== q.over) { q.over = i; q.since = 0; }
    // Only a stop counts, so you may walk over the others.
    if (i < 0 || i === q.on) { if (i < 0) q.on = -1; return; }
    if (!you.still) { q.since = 0; return; }
    q.since += dt;
    if (q.since < PLATES.stand) return;
    q.on = i; q.glow = 0.5; q.idle = 0;
    if (i !== q.order[q.at]) {
      q.at = 0; q.wait = 1.3; q.on = i;
      this.hurt(PLATES.hurts, 'plate', null);
      return this.on('wrong', { plate: q.plates[i] });
    }
    this.on('note', { i: q.at, plate: q.plates[i], yours: true });
    if (++q.at < q.order.length) return;
    q.state = 'done';
    this.shut(q.doors.filter((d) => this.ahead(q, d)), false);
    this.on('solved', q);
  }
}
