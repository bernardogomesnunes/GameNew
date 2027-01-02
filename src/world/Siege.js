import { groundAt } from './Mobs.js';
import { soldierPower } from '../duilt/marchBattle.js';
import { TRUNK_IDS, LEAF_IDS } from '../config/wildLand.js';
import { CAPTAIN, FORT, GATE, MEN, MOST_OF, RAM, TOWER, captainOf, garrisonOf } from '../config/siege.js';

/**
 * END-2: the siege of one fort (config/siege.js has the numbers). Game gives it
 * a frame at a time and draws what is here; it says what happened with
 * `on(what, data)`. `stage` is where it stands:
 *
 *   ram      your men push the ram to the gate, under the towers' arrows
 *   gate     the ram, your men and you beat on the gate
 *   yard     the gate is down, and the garrison meets you
 *   captain  he is out of the keep, and nobody else comes but whom he calls
 *   won      they are all down
 *
 * `men` are soldiers of your barracks (world/Defenders.js fights them): they are
 * given a post here each frame, and a way round the walls. The garrison are
 * Wanderers' own people, with `besieged` set.
 */
const NONE = [];
const TALL = 2, HALF = FORT.wall + 1;
const within = (x, z, r) => Math.abs(x) < r && Math.abs(z) < r;

const TRUNK = new Set(TRUNK_IDS), LEAF = new Set(LEAF_IDS);
/** The road your men clear to the gate: half its width, how far it runs from the fort's middle, and how high they look for a trunk. */
const ROAD = { half: 5, to: FORT.wall + RAM.from + 14, up: 8 };
/** A tree's own blocks lie this near the trunk it was found by. */
const TREE = { trunk: 3, crown: 6, most: 1800 };

/**
 * The trees on the road to a fort's gate, felled whole: a ram needs the way
 * free, and so does whoever wants to see the fight. A trunk without a crown is
 * somebody's post or wall and stays. Returns how many trees fell.
 */
export function clearRoad(world, fort) {
  let felled = 0;
  for (let dz = FORT.wall + 2; dz <= ROAD.to; dz++) for (let dx = -ROAD.half; dx <= ROAD.half; dx++) {
    const x = fort.x + dx, z = fort.z + dz;
    for (let y = fort.y - 10; y <= fort.y + ROAD.up; y++) if (TRUNK.has(world.getBlock(x, y, z)) && fell(world, x, y, z)) { felled++; break; }
  }
  return felled;
}

function fell(world, x0, y0, z0) {
  const seen = new Set(), wood = [], crown = [];
  const near = (x, y, z, r) => Math.abs(x - x0) <= r && Math.abs(z - z0) <= r && y >= y0 - 6 && y < y0 + 40;
  let edge = [[x0, y0, z0]];
  seen.add(`${x0},${y0},${z0}`);
  while (edge.length && seen.size < TREE.most) {
    const next = [];
    for (const [x, y, z] of edge) {
      const trunk = TRUNK.has(world.getBlock(x, y, z));
      (trunk ? wood : crown).push([x, y, z]);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        // Leaves lead on by their sides only, and never to another tree's trunk.
        if (!trunk && Math.abs(a) + Math.abs(b) + Math.abs(c) !== 1) continue;
        const x1 = x + a, y1 = y + b, z1 = z + c, k = `${x1},${y1},${z1}`, id = world.getBlock(x1, y1, z1);
        if (seen.has(k) || !(LEAF.has(id) ? near(x1, y1, z1, TREE.crown) : trunk && TRUNK.has(id) && near(x1, y1, z1, TREE.trunk))) continue;
        seen.add(k); next.push([x1, y1, z1]);
      }
    }
    edge = next;
  }
  if (crown.length < 6) return false;
  for (const [x, y, z] of [...wood, ...crown]) world.setBlock(x, y, z, 0);
  return true;
}

/**
 * Your best for a siege, from every barracks: [{ unit, of }], the strongest
 * first. PLAY-49: `king` warriors of the Stone King's thousand make up the rest.
 */
export function muster(trained, research = null, king = 0) {
  const all = Object.entries(trained).flatMap(([of, t]) => t.roster.map((unit) => ({ unit, of, power: soldierPower(unit, research) })))
    .sort((a, b) => b.power - a.power);
  const had = {}, out = [];
  for (const m of all) {
    if (out.length >= MEN) break;
    if ((had[m.unit] ?? 0) >= (MOST_OF[m.unit] ?? MEN)) continue;
    had[m.unit] = (had[m.unit] ?? 0) + 1;
    out.push({ unit: m.unit, of: m.of });
  }
  for (let i = 0; i < king && out.length < MEN; i++) out.push({ unit: 'warrior', of: 'army' });
  return out;
}

/**
 * The way from `a` to `b` round a fort's walls and keep, both from its middle:
 * `b` itself, or where to go first.
 */
export function wayRound(a, b) {
  const inA = within(a.x, a.z, HALF), inB = within(b.x, b.z, HALF);
  if (inA !== inB) {
    const line = Math.abs(a.x) < 1.1;
    if (inB) return line && a.z < FORT.wall + 3.6 ? { x: 0, z: FORT.wall - 2 } : { x: 0, z: FORT.wall + 3 };
    return line && a.z > FORT.wall - 2.6 ? { x: 0, z: FORT.wall + 3 } : { x: 0, z: FORT.wall - 2 };
  }
  if (!inA) return b;
  const K = FORT.keep + 1, crosses = (p, q) => {
    const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.4);
    for (let i = 1; i < n; i++) if (within(p.x + ((q.x - p.x) * i) / n, p.z + ((q.z - p.z) * i) / n, K)) return true;
    return false;
  };
  if (within(a.x, a.z, K) || within(b.x, b.z, K) || !crosses(a, b)) return b;
  // Round the keep by a corner, or by two of them.
  const C = K + 0.7, corners = [[-C, -C], [C, -C], [C, C], [-C, C]].map(([x, z]) => ({ x, z }));
  let best = b, len = Infinity;
  corners.forEach((c, i) => {
    if (crosses(a, c)) return;
    const first = Math.hypot(c.x - a.x, c.z - a.z);
    for (const e of [c, corners[(i + 1) % 4], corners[(i + 3) % 4]]) {
      if (crosses(c, e) || crosses(e, b)) continue;
      const l = first + Math.hypot(e.x - c.x, e.z - c.z) + Math.hypot(b.x - e.x, b.z - e.z);
      // At a corner already, the way goes on from it.
      if (l < len) { len = l; best = first > 0.5 ? c : e === c ? b : e; }
    }
  });
  return best;
}

export class Siege {
  /**
   * @param fort     the landmark
   * @param held     how many forts you hold already
   * @param men      [{ unit, of }] who come (muster)
   * @param defenders world/Defenders.js: its `sent` are these men
   * @param wanderers world/Wanderers.js: the garrison is put on its list
   */
  constructor({ world, fort, held = 0, men, defenders, wanderers, on = () => {}, rand = Math.random }) {
    Object.assign(this, { world, fort, held, defenders, wanderers, on, rand });
    this.x = fort.x + 0.5; this.z = fort.z + 0.5; this.y = fort.y;
    this.size = garrisonOf(held);
    this.stage = 'ram';
    this.gate = { hp: GATE.hp, max: GATE.hp };
    this.boards = [-1, 0, 1].map((dx) => ({ gate: true, x: this.x + dx, y: this.y, z: this.z + FORT.wall + 0.7, get dead() { return false; } }));
    this.captain = null;
    this.called = 0;
    this.t = 0;
    this.away = 0;
    this.approach = this.lane();
    const start = this.approach.at(-1);
    this.ram = { id: 'siege_ram', kind: 'ram', x: this.x, y: start.y, z: start.z, facing: Math.PI, target: null, swing: 0, hurt: 0, hp: 1, still: true };
    this.cooldown = 1;
    this.brought = men.length;
    this.men = this.place(men);
    defenders.sent = this.men;
    this.garrison = this.post();
  }

  local(p) { return { x: p.x - this.x, z: p.z - this.z }; }
  inside(p) { return within(p.x - this.x, p.z - this.z, HALF - 0.4) && p.y > this.y - 3 && p.y < this.y + 12; }

  /** The ground the ram rolls over, from the gate outwards, as far as it is clear: [{ z, y }]. */
  lane() {
    const out = [];
    let y = this.y;
    for (let k = RAM.stop; k <= RAM.from; k += 0.5) {
      const z = this.z + FORT.wall + 0.5 + k, g = groundAt(this.world, this.x, z, y, TALL);
      if (g == null || Math.abs(g - y) > 1.01) { if (out.length) break; out.push({ z, y }); continue; }
      y = g;
      out.push({ z, y });
    }
    return out;
  }

  /** Your men behind the ram, each on ground of their own. */
  place(men) {
    const spots = [], start = this.approach.at(-1);
    for (let k = -1; k < 14 && spots.length < men.length + 6; k++) for (const dx of [-1.6, 1.6, -3.2, 3.2, 0, -4.8, 4.8]) {
      if (k < 1.5 && Math.abs(dx) < 1.5) continue;
      const x = this.x + dx, z = start.z + 1 + k * 1.3, y = groundAt(this.world, x, z, start.y + 1, TALL);
      if (y != null && Math.abs(y - start.y) <= 4) spots.push({ x, y, z });
    }
    return men.map((m, i) => {
      const at = spots[i] ?? { x: this.x + (i % 2 ? 1.6 : -1.6), y: start.y, z: start.z };
      const s = this.defenders.person(this.defenders.stats(m.unit)?.kind ?? 'soldier', { x: at.x - 0.5, y: at.y, z: at.z - 0.5 }, m.of, m.unit);
      s.sent = true; s.hold = true; s.roam = 0; s.slot = -1;
      s.way = (p, x, z) => this.way(p, x, z);
      s.facing = Math.PI;
      return s;
    });
  }

  way(p, x, z) {
    // The gate is shut: nobody goes through it.
    if (this.stage === 'ram' || this.stage === 'gate') return { x, z };
    const to = wayRound(this.local(p), { x: x - this.x, z: z - this.z });
    return { x: this.x + to.x, z: this.z + to.z };
  }

  /** One of the garrison, set down at (dx, dz) from the middle. */
  soldier(kind, dx, dy, dz, extra = {}) {
    const x = this.x + dx, z = this.z + dz;
    const p = this.wanderers.person(kind, x, this.y + dy, z, { landmark: this.fort, home: { x, z }, besieged: this, facing: 0, ...extra });
    this.wanderers.list.push(p);
    return p;
  }

  /** Those who were about in the fort go to their places, the captives stay where they are. */
  post() {
    const w = this.wanderers;
    w.present.add(this.fort);
    w.list = w.list.filter((p) => p.landmark !== this.fort || p.captive != null);
    const out = [];
    // The two towers by the gate first.
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]].slice(0, this.size.archers)) {
      const p = this.soldier('archer', sx * FORT.wall, FORT.tower, sz * (FORT.wall + 1), { aloft: true, name: 'a tower archer' });
      p.mind = (dt, player) => this.archer(p, dt, player);
      p.cooldown = 1.5 + this.rand() * 2;
      out.push(p);
    }
    for (let i = 0; i < this.size.guards; i++) {
      // Eight abreast behind the gate, three deep: the strip between the gate and the keep.
      const side = i % 2 ? 1 : -1, n = i % 8;
      out.push(this.soldier('guard', side * (1.2 + (n >> 1) * 1.6), 0, 7.6 - (i >> 3) * 1.2, { held: true, way: (p, x, z) => this.way(p, x, z) }));
    }
    return out;
  }

  /** An archer on a tower: at whoever is nearest under them, you or one of yours. */
  archer(p, dt, player) {
    p.cooldown -= dt;
    p.target = null; p.speed = 0;
    let to = player, d = Math.hypot(player.x - p.x, player.z - p.z), mine = null;
    for (const s of this.men) {
      if (s.hp <= 0) continue;
      const e = Math.hypot(s.x - p.x, s.z - p.z);
      if (e < d) { d = e; to = mine = s; }
    }
    if (d > TOWER.range) return;
    p.facing = Math.atan2(to.x - p.x, to.z - p.z);
    if (p.cooldown > 0) return;
    p.cooldown = TOWER.every * (0.8 + this.rand() * 0.4);
    this.wanderers.loose(p, to, mine);
  }

  get standing() { return this.garrison.filter((p) => !p.dead && !p.aloft && p !== this.captain).length; }
  get archers() { return this.garrison.filter((p) => !p.dead && p.aloft).length; }
  get alive() { return this.men.filter((s) => s.hp > 0).length; }
  /** What of the fight is left, 0 to 1, for the bar. */
  get left() {
    if (this.stage === 'captain') return this.captain ? Math.max(0, this.captain.hp) / this.captain.most : 0;
    if (this.stage === 'yard') return Math.max(0, Math.min(1, this.standing / this.size.guards));
    return this.stage === 'won' ? 0 : Math.max(0, this.gate.hp / this.gate.max);
  }

  /** What your men may go for besides the garrison: the gate, once the ram is there. */
  get targets() { return this.stage === 'gate' ? this.boards : NONE; }

  /** A blow on the gate: from `who`, 'soldier', 'stone', 'ram' or 'you'. */
  batter(damage, who, at = null) {
    if (this.stage !== 'gate' && this.stage !== 'ram') return false;
    const n = who === 'stone' ? GATE.stone : who === 'ram' ? damage : damage * GATE[who];
    this.gate.hp -= n;
    this.on('gate', { who, at, left: Math.max(0, this.gate.hp) / this.gate.max });
    if (this.gate.hp <= 0) this.breach();
    return true;
  }

  breach() {
    this.gate.hp = 0;
    this.stage = 'yard';
    this.rouse();
    this.on('breach');
  }

  /** The garrison comes for you. */
  rouse() {
    for (const p of this.garrison) if (p.held) { p.held = false; p.angry = true; p.noticed = true; }
  }

  tick(dt, player) {
    if (this.stage === 'won') return;
    this.t += dt;
    if (this.stage === 'ram') this.roll(dt, player);
    else if (this.stage === 'gate') this.beat(dt);
    // Over the wall on your own: they have seen you.
    if (this.garrison.some((p) => p.held) && this.inside(player)) { this.rouse(); this.on('climbed'); }
    if (this.stage === 'yard' && !this.captain && this.standing <= CAPTAIN.left) this.comesOut();
    if (this.captain && !this.captain.dead) this.calls();
    this.orders();
    // Those still up on the towers give in when nobody is left below.
    if (this.captain?.dead && !this.garrison.some((p) => !p.dead && !p.aloft)) { this.stage = 'won'; this.on('won'); }
    else if (this.captain?.dead && !this.told) { this.told = true; this.on('captainDown'); }
  }

  /** The ram goes as fast as there are hands on it, yours too. */
  roll(dt, player) {
    const r = this.ram, stop = this.approach[0].z;
    let hands = 0;
    for (const s of [...this.men, player]) if ((s.hp == null || s.hp > 0) && Math.hypot(s.x - r.x, s.z - r.z) < RAM.near) hands++;
    this.hands = hands;
    if (!hands) return;
    r.z = Math.max(stop, r.z - (RAM.slow + RAM.each * Math.min(RAM.most, hands)) * dt);
    const at = this.approach[Math.max(0, Math.min(this.approach.length - 1, Math.round((r.z - stop) / 0.5)))];
    r.y += (at.y - r.y) * Math.min(1, dt * 6);
    if (r.z <= stop + 1e-6) { this.stage = 'gate'; this.on('arrived'); }
  }

  beat(dt) {
    this.cooldown -= dt;
    if (this.cooldown > 0 || !this.men.some((s) => s.hp > 0 && Math.hypot(s.x - this.ram.x, s.z - this.ram.z) < RAM.near + 2)) return;
    this.cooldown = RAM.every;
    this.ram.swing = 0.35;
    this.batter(RAM.hits, 'ram', this.boards[1]);
  }

  comesOut() {
    const p = this.captain = this.soldier('fort_captain', 0, 0, FORT.keep + 1.7, { name: captainOf(this.fort.x, this.fort.z), angry: true, noticed: true, way: (q, x, z) => this.way(q, x, z) });
    p.hp = p.most = this.size.captain;
    this.garrison.push(p);
    this.stage = 'captain';
    this.on('captain', p);
  }

  /** Hurt so far, the captain calls more of them out of the keep. */
  calls() {
    const c = this.captain;
    if (this.called >= CAPTAIN.at.length || c.hp > c.most * CAPTAIN.at[this.called]) return;
    this.called++;
    for (let i = 0; i < CAPTAIN.calls; i++) this.garrison.push(this.soldier('guard', (i - 1) * 1.3, 0, FORT.keep + 1.7, { angry: true, noticed: true, way: (p, x, z) => this.way(p, x, z) }));
    this.on('calls', c);
  }

  /** Where each of your men is to be this frame. */
  orders() {
    const r = this.ram, gate = this.z + FORT.wall + 0.5;
    let hand = 0, bow = 0, crew = 0;
    for (const s of this.men) {
      if (s.hp <= 0) continue;
      const u = this.defenders.stats(s.unit);
      let x, z;
      if (u?.siege) { x = this.x + (crew++ ? -5.5 : 5.5); z = Math.min(gate + 17, this.approach.at(-1).z + 1); }
      else if (u?.ranged) { const i = bow++; x = this.x + (i % 2 ? -1 : 1) * (2.6 + (i >> 1) * 1.4); z = this.stage === 'ram' || this.stage === 'gate' ? Math.min(gate + 13, r.z + 3.5) : gate + 3.5; }
      else if (this.stage === 'ram' || this.stage === 'gate') { const i = hand++; x = this.x + (i % 2 ? -1 : 1) * (1.45 + ((i >> 1) % 2) * 0.9); z = r.z + (i >> 2) * 1.2 - 0.5; }
      else {
        const foe = this.nearestFoe(s);
        x = foe?.x ?? this.x + (hand % 2 ? -4 : 4); z = foe?.z ?? this.z + 6.5; hand++;
      }
      s.post.x = x; s.post.z = z;
      if (!s.stroll || s.via) continue;
      const to = this.way(s, x, z);
      s.stroll.x = to.x; s.stroll.z = to.z; s.stroll.best = null;
    }
  }

  /** Whom else the captain's blow on `man` lands on. */
  swept(man) {
    const c = this.captain;
    return this.men.filter((s) => s !== man && s.hp > 0 && Math.hypot(s.x - c.x, s.z - c.z) < CAPTAIN.sweep);
  }

  nearestFoe(s) {
    let best = null, d = Infinity;
    for (const p of this.garrison) {
      if (p.dead || p.aloft || p.held) continue;
      const e = Math.hypot(p.x - s.x, p.z - s.z);
      if (e < d) { d = e; best = p; }
    }
    return best;
  }

  /** Over, won or not: the men are off the field and the garrison off the list. */
  end() {
    this.defenders.sent = [];
    const w = this.wanderers;
    w.list = w.list.filter((p) => !p.besieged);
    w.present.delete(this.fort);
  }
}
