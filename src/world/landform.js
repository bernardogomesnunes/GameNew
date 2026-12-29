// SPIKE: land shaped by its rivers. Not for main.
import { createNoise2D } from 'simplex-noise';
import { mountainRangeAt } from './mountainRanges.js';
const CELL = 118, SEA = 100;
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), sm = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
function rnd(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function h2(x, z, s) { let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export class Landform {
  constructor(seed, biomes) {
    this.seed = seed | 0; this.map = biomes;
    this.cont = createNoise2D(rnd(seed + 11)); this.hill = createNoise2D(rnd(seed + 12)); this.rug = createNoise2D(rnd(seed + 13)); this.fine = createNoise2D(rnd(seed + 14)); this.mesa = createNoise2D(rnd(seed + 15));
    this.nodes = new Map(); this.edges = new Map(); this.tiles = new Map();
  }
  // The broad lie of the land, smooth: what water runs down.
  broad(x, z) {
    const c = this.cont(x * 0.00095, z * 0.00095) * 0.72 + this.cont(x * 0.0023 + 50, z * 0.0023) * 0.28;
    const cx = x - this.map.centreX, cz = z - this.map.centreZ, home = 1 - sm((Math.hypot(cx, cz) - 60) / 240);
    let e = c < -0.42 ? 97 - 30 * sm((-0.42 - c) / 0.25) : 97 + 32 * Math.pow((c + 0.42) / 1.42, 0.95);
    e = lerp(e, 107 + cx * 0.012, home);
    return e;
  }
  uplift(x, z) {
    const cx = x - this.map.centreX, cz = z - this.map.centreZ, far = sm((Math.hypot(cx, cz) - 210) / 260); if (!far) return 0;
    // Long belts, not blobs: the middle of a slow field's zero line. Ridges inside them, bent so none runs straight.
    const wx = this.hill(x * 0.0021 + 9, z * 0.0021) * 70, wz = this.hill(x * 0.0021, z * 0.0021 + 31) * 70;
    const belt = 1 - Math.abs(this.rug((x + wx) * 0.00062 + 77, (z + wz) * 0.00062)) / 0.24; if (belt <= 0) return 0;
    const m = sm(belt * 1.25) * sm((this.mesa(x * 0.0006 + 5, z * 0.0006) + 0.45) / 0.5) * far; if (!m) return 0;
    const r = (f, o) => { const v = 1 - Math.abs(this.hill((x + wx * 0.6) * f + o, (z + wz * 0.6) * f)); return v * v; };
    const a = r(0.0036, 3), b = r(0.0085, 8), c = r(0.021, 15);
    return m * (12 + 62 * a * (0.55 + 0.45 * b) + 9 * b * a + 5 * c * a);
  }
  rugged(x, z) { const cx = x - this.map.centreX, cz = z - this.map.centreZ; return sm((this.rug(x * 0.0016, z * 0.0016) + 0.35) / 1.0) * sm((Math.hypot(cx, cz) - 90) / 150); }
  node(i, j) {
    const k = i * 65536 + j; let n = this.nodes.get(k);
    if (!n) { const x = (i + 0.22 + 0.56 * h2(i, j, this.seed ^ 1)) * CELL, z = (j + 0.22 + 0.56 * h2(i, j, this.seed ^ 2)) * CELL;
      n = { i, j, x, z, up: this.uplift(x, z), e: 0 }; n.e = this.broad(x, z) + n.up * 0.72 + h2(i, j, this.seed ^ 3) * 2.2; this.nodes.set(k, n); }
    return n;
  }
  down(n) {
    if (n.down !== undefined) return n.down;
    if (n.e <= SEA - 4) return n.down = null;
    let best = null;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const m = this.node(n.i + a, n.j + b); if (m.e >= n.e) continue;
      if (m.e < 86) continue;
      if (a && b) { const p = this.node(n.i + a, n.j), q = this.node(n.i, n.j + b); if (m.e >= Math.min(p.e, q.e)) continue; }
      if (!best || m.e < best.e) best = m; }
    return n.down = best;
  }
  flow(n) {
    if (n.flow !== undefined) return n.flow;
    let f = 0.55 + 0.9 * h2(n.i, n.j, this.seed ^ 5) + Math.min(1.5, n.up * 0.05);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const m = this.node(n.i + a, n.j + b); if (m.e > n.e && this.down(m) === n) f += this.flow(m); }
    return n.flow = f;
  }
  /** Where the water stands at a node: never above the land, and a lake or the sea at the end. */
  stand(n) { return n.s ??= Math.max(SEA, Math.round(n.e - 2)); }
  dir(n) { if (n.dir) return n.dir; const d = this.down(n); let x = 0, z = 0; if (d) { x = d.x - n.x; z = d.z - n.z; }
    let up = null; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const m = this.node(n.i + a, n.j + b); if (m.e > n.e && this.down(m) === n && (!up || this.flow(m) > this.flow(up))) up = m; }
    if (up) { x += n.x - up.x; z += n.z - up.z; } const l = Math.hypot(x, z) || 1; return n.dir = [x / l, z / l]; }
  edge(n) {
    if (n.edge !== undefined) return n.edge;
    const d = this.down(n), f = this.flow(n); if (!d || f < 1.75 || n.e < SEA) return n.edge = null;
    const [ax, az] = this.dir(n), [bx, bz] = this.down(d) ? this.dir(d) : [(d.x - n.x) / CELL, (d.z - n.z) / CELL], L = Math.hypot(d.x - n.x, d.z - n.z), pts = [], N = 26;
    const s0 = this.stand(n), s1 = Math.min(s0, this.stand(d)), drop = s0 - s1, turns = 1 + Math.floor(h2(n.i, n.j, this.seed ^ 7) * 2), side = h2(n.i, n.j, this.seed ^ 8) < 0.5 ? 1 : -1;
    const amp = Math.min(20, L * 0.13) * (drop > 14 ? 0.35 : 1) * side, w0 = this.half(f), w1 = this.half(Math.min(this.flow(d), f * 1.4));
    // Big drops fall in one or two places, small ones step down along the way.
    const falls = drop >= 34 ? [[0.3, 0.42], [0.62, 0.4]] : drop >= 9 ? [[0.35 + 0.3 * h2(n.i, n.j, this.seed ^ 9), 0.72]] : [];
    for (let k = 0; k <= N; k++) { const t = k / N, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, e = t3 - t2, T = L * 0.85;
      let x = a * n.x + b * ax * T + c * d.x + e * bx * T, z = a * n.z + b * az * T + c * d.z + e * bz * T;
      const m = Math.sin(t * Math.PI * 2 * turns) * amp * Math.sin(Math.PI * t), ux = (d.x - n.x) / L, uz = (d.z - n.z) / L; x += -uz * m; z += ux * m;
      pts.push([x, z, t]); }
    let rest = drop; const steps = []; for (const [t, part] of falls) { const q = Math.round(drop * part); steps.push([t, q]); rest -= q; }
    for (let q = 1; q <= rest; q++) steps.push([(q - 0.5) / rest, 1]);
    steps.sort((p, q) => p[0] - q[0]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return n.edge = { pts, s0, s1, steps, w0, w1, x0, x1, z0, z1, f, drop };
  }
  half(f) { return Math.min(11, 1.1 + 1.35 * Math.sqrt(f)); }
  lake(n) { if (n.lake !== undefined) return n.lake; const f = this.flow(n); if (this.down(n) || n.e <= SEA - 4 || f < 2) return n.lake = null; return n.lake = { x: n.x, z: n.z, s: this.stand(n), r: Math.min(62, 16 + 7 * Math.sqrt(f)) }; }
  near(x, z) {
    const tx = Math.floor(x / 32), tz = Math.floor(z / 32), k = tx * 65536 + tz; let t = this.tiles.get(k);
    if (!t) { t = { edges: [], lakes: [] }; const ci = Math.floor((tx * 32 + 16) / CELL), cj = Math.floor((tz * 32 + 16) / CELL), R = 110;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const n = this.node(ci + i, cj + j), e = this.edge(n), l = this.lake(n);
        if (e && e.x0 - R < tx * 32 + 32 && e.x1 + R > tx * 32 && e.z0 - R < tz * 32 + 32 && e.z1 + R > tz * 32) t.edges.push(e);
        if (l && Math.abs(l.x - tx * 32 - 16) < l.r + R && Math.abs(l.z - tz * 32 - 16) < l.r + R) t.lakes.push(l); }
      if (this.tiles.size > 4000) this.tiles.clear(); this.tiles.set(k, t); }
    return t;
  }
  at(x, z) {
    if (this.lx === x && this.lz === z && this.lh === this.map.centreX * 7 + this.map.centreZ) return this.last;
    this.lx = x; this.lz = z; this.lh = this.map.centreX * 7 + this.map.centreZ; if (this.hx !== this.lh) { this.hx = this.lh; this.nodes.clear(); this.tiles.clear(); }
    return this.last = this.column(x, z);
  }
  column(x, z) {
    const rug = this.rugged(x, z), up = this.uplift(x, z), wob = this.fine(x * 0.03, z * 0.03);
    let T = this.broad(x, z) + up;
    const roll = this.hill(x * 0.0065, z * 0.0065) * 0.7 + this.hill(x * 0.017, z * 0.017) * 0.3;
    T += (2 + 17 * rug) * (roll * 0.5 + 0.35) + this.fine(x * 0.05, z * 0.05) * (0.35 + 1.6 * rug);
    // Tablelands: the hills cut into flat steps with cliffs between.
    const mesa = sm((this.mesa(x * 0.0021, z * 0.0021) - 0.25) / 0.2) * rug;
    if (mesa > 0) { const S = 9, q = T / S, f = q - Math.floor(q), st = (Math.floor(q) + sm((f - 0.72) / 0.28)) * S; T = lerp(T, st, mesa); }
    const N = this.near(x, z); let wsum = 0, lsum = 0, inv = 1, best = null, bd = 1e9;
    for (const e of N.edges) {
      let d = 1e9, seg = 0, u = 0;
      for (let k = 0; k < e.pts.length - 1; k++) { const p = e.pts[k], q = e.pts[k + 1], dx = q[0] - p[0], dz = q[1] - p[1], v = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)), c = Math.hypot(x - p[0] - dx * v, z - p[1] - dz * v); if (c < d) { d = c; seg = k; u = v; } }
      const t = (seg + u) / (e.pts.length - 1); let s = e.s0; for (const [at, q] of e.steps) if (t >= at) s -= q; else break;
      const w = lerp(e.w0, e.w1, t) * (1 + 0.18 * wob), V = w * 2 + 34 + 26 * (1 - rug), i = clamp(1 - Math.max(0, d - w) / V); if (i <= 0) continue;
      const g = d < w ? 1e6 * (1 + w - d) : i * i / (1.0001 - i); wsum += g; lsum += g * s; inv *= 1 - sm(i * 1.12); if (d - w < bd) { bd = d - w; best = { s, d, w }; }
    }
    for (const l of N.lakes) {
      const a = Math.atan2(z - l.z, x - l.x), w = l.r * (1 + 0.16 * Math.sin(a * 3 + l.x) + 0.1 * Math.sin(a * 5 + l.z) + 0.05 * wob), d = Math.hypot(x - l.x, z - l.z), i = clamp(1 - Math.max(0, d - w) / 46); if (i <= 0) continue;
      const g = d < w ? 1e6 * (1 + w - d) : i * i / (1.0001 - i); wsum += g; lsum += g * l.s; inv *= 1 - sm(i * 1.12); if (d - w < bd) { bd = d - w; best = { s: l.s, d, w: w }; }
    }
    let h = T, water = 0;
    if (wsum) { const lev = lsum / wsum, floor = lev + 0.6 + Math.max(0, bd) * 0.045; h = lerp(Math.max(T, floor), floor, 1 - inv);
      if (bd < 0) { const deep = Math.min(6, 1.4 + 0.75 * -bd); h = best.s - deep; water = best.s; } else h = Math.max(h, best.s + (bd < 1.5 ? 0 : 0.51), 0); }
    if (T < SEA + 3 && !water) h = Math.min(h, T < SEA ? T : lerp(SEA, h, (T - SEA) / 3 + 0.2));
    let spot = null, d = Math.hypot(x - 35, z - 118) + wob * 2;
    if (d < 44) { const L = 106; h = lerp(L, h, sm((d - 26) / 18)); water = 0; spot = ['spring', d];
      if (d < 9) { h = L - Math.min(9, 1 + (9 - d) * 1.6); water = L; } else if (d < 21) h = L - 1 + (d > 15 ? 0 : 0), water = d < 15 ? L : 0; }
    d = Math.hypot(x - 235, z - 205);
    if (d < 105 && !water) { const w = sm((105 - d) / 45), r = Math.abs(this.fine(x * 0.024, z * 0.024)), r2 = Math.abs(this.fine(x * 0.06 + 9, z * 0.06)), up2 = 34 * sm((0.34 - r) / 0.14) * (0.65 + 0.35 * sm((0.5 - r2) / 0.2)); h = lerp(h, 105 + up2 + 6 * (this.hill(x * 0.02, z * 0.02) * 0.5 + 0.5) * (up2 > 20 ? 1 : 0), w); if (w > 0.5) spot = ['candy', w]; }
    d = Math.hypot((x + 158) * 1.0, (z - 62) * 0.8);
    if (d < 52) { // six-sided columns
      const S = 3.4, q = x / S, r = z / (S * 0.866), rj = Math.round(r), qi = Math.round(q - (rj & 1) / 2), cx = (qi + (rj & 1) / 2) * S, cz = rj * S * 0.866, c = Math.hypot(cx + 158, (cz - 62) * 0.8), v = h2(qi, rj, 77);
      const top = 100 + 27 * sm((46 - c) / 26) * (0.8 + 0.2 * v) + v * 3; if (c < 50 && top > h) { h = top; water = 0; spot = ['basalt', v]; } }
    d = Math.hypot(x - 122, (z - 40) * 0.8); if (d < 75) spot = ['wood', d];
    return { h: Math.max(8, Math.min(188, Math.round(h))), water: water && water > Math.round(h) ? water : 0, rug, up, mesa, spot };
  }
}
