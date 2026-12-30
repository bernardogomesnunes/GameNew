import * as THREE from 'three';
import { WILD_PLANTS } from '../config/wildLand.js';

/**
 * The pictures of the wild plants (LAND-2): one of 32 by 32 pixels each, painted
 * here in the plant's own colours. Eight cells to a row of one small texture, which
 * every plant in the world shares (world/plantMesh.js). Rows run up: 0 is the ground.
 */
const N = 32, ACROSS = 8, DOWN = 4;
export const PLANT_SHEET = { across: ACROSS, down: DOWN };

function hash01(a, b, salt) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** One picture being painted: a colour for each pixel, or -1. Two empty pixels stay round it. */
class Sheet {
  constructor(salt) { this.px = new Int32Array(N * N).fill(-1); this.salt = salt; }
  r(n) { return hash01(n, 7, this.salt); }
  dot(x, y, c) { x = Math.round(x); y = Math.round(y); if (x > 1 && x < N - 2 && y >= 0 && y < N - 2) this.px[y * N + x] = c; }
  /** A blade or a stem from (x, 0), `high` tall and leaning `lean` across by its tip: lighter towards the tip. */
  blade(x, high, lean, tones, wide = 1) {
    for (let y = 0; y < high; y++) {
      const t = y / high, at = x + lean * t * t, c = tones[Math.min(tones.length - 1, Math.floor(t * tones.length))];
      this.dot(at, y, c);
      if (wide > 1 && t < 0.62) this.dot(at + (lean < 0 ? -1 : 1), y, tones[Math.max(0, Math.floor(t * tones.length) - 1)]);
    }
    return [x + lean, high];
  }
  /** A round of pixels, lit at the top left and dark at the bottom right. */
  blob(cx, cy, r, tones) {
    for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) {
      if (x * x + y * y > r * r + 0.4) continue;
      const lit = (y - x) / (r * 2 || 1) + 0.5;
      this.dot(cx + x, cy + y, tones[Math.min(tones.length - 1, Math.max(0, Math.floor(lit * tones.length)))]);
    }
  }
  line(x0, y0, x1, y1, tones) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let k = 0; k <= n; k++) this.dot(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, tones[Math.min(tones.length - 1, Math.floor((k / n) * tones.length))]);
  }
}

const GREENS = [0x3f6b3c, 0x558a46, 0x6fa552, 0x93c266], OLIVE = [0x5d6b3c, 0x7a8a4a, 0x9aa55c], DRY = [0xa98842, 0xc9a551, 0xe2c26c, 0xf3dc94];

/** Blades across the picture's foot. */
function grass(s, count, high, tones, lean = 7) {
  for (let k = 0; k < count; k++) {
    const x = 5 + (22 * (k + s.r(k))) / count;
    s.blade(x, high * (0.55 + 0.5 * s.r(k + 40)), (s.r(k + 80) - 0.5) * 2 * lean, tones, s.r(k + 120) < 0.35 ? 2 : 1);
  }
}
/** Puffballs: a big one and small ones round it, a hole in the top of each and spores over it. */
function puffs(s, tones) {
  grass(s, 7, 7, GREENS.slice(0, 2), 4);
  for (const [x, y, r] of [[16, 9, 6.4], [6.5, 5, 3.6], [25, 5.5, 4], [21, 3, 2.4]]) {
    s.blob(x, y, r, tones);
    for (let k = 0; k < r * 2; k++) s.dot(x + (s.r(k * 7 + x) - 0.5) * r * 1.3, y + (s.r(k * 11 + x) - 0.4) * r * 1.2, 0xfff4e4);
    if (r > 3) { s.dot(x, y + r - 1, tones[0]); s.dot(x + 1, y + r - 1, tones[0]); }
  }
  for (let k = 0; k < 9; k++) s.dot(10 + 13 * s.r(k + 60), 18 + 10 * s.r(k + 80), tones[2 + (k & 1)]);
}
/** Stems with something at the top of each. */
function stems(s, count, low, high, tones, head, lean = 5) {
  for (let k = 0; k < count; k++) {
    const x = 6 + (20 * (k + 0.2 + 0.6 * s.r(k + 200))) / count;
    const [hx, hy] = s.blade(x, low + (high - low) * s.r(k + 240), (s.r(k + 280) - 0.5) * 2 * lean, tones);
    head(hx, hy, k);
  }
}

const PAINT = {
  fern(s) {
    // Fronds arching out of one root, each with leaflets down both sides.
    for (let k = 0; k < 9; k++) {
      const side = (k - 4) / 4, reach = side * 13, high = 27 - 15 * side * side - 4 * s.r(k), tones = [0x3d7040, 0x4f8d49, 0x68a956];
      let px = 16, py = 0;
      for (let q = 1; q <= 14; q++) {
        const t = q / 14, x = 16 + reach * t, y = high * Math.sin(t * (1.9 + 0.25 * Math.abs(side)));
        s.line(px, py, x, y, [tones[0]]);
        const w = (1 - t) * 4 + 1;
        if (q > 2) for (const d of [-1, 1]) s.line(x, y, x + d * w * 0.7, y - w * 0.55 + (d > 0 ? 0.5 : 0), [tones[1], tones[2]]);
        px = x; py = y;
      }
    }
  },
  grass(s) { grass(s, 17, 25, GREENS); },
  golden(s) {
    grass(s, 13, 20, DRY.slice(0, 3));
    stems(s, 7, 19, 27, DRY.slice(1, 3), (x, y) => { for (let q = 0; q < 6; q++) { s.dot(x, y - q, q & 1 ? DRY[2] : DRY[3]); if (q > 0 && q < 5) s.dot(x + (q & 1 ? 1 : -1), y - q, DRY[1]); } });
  },
  poppies(s) {
    grass(s, 11, 13, GREENS.slice(0, 3));
    stems(s, 6, 13, 26, GREENS.slice(0, 2), (x, y, k) => {
      s.blob(x, y, 2.4 + 0.6 * s.r(k), [0xa8281f, 0xd63a2a, 0xef5a41, 0xff7a5a]);
      s.dot(x, y - 1, 0x2b1a1c); s.dot(x + 1, y - 1, 0x3a2222);
    });
  },
  lavender(s) {
    grass(s, 9, 11, [0x6d8260, 0x879c74, 0xa3b48c], 6);
    stems(s, 9, 18, 28, [0x6d8260, 0x879c74], (x, y) => {
      for (let q = 0; q < 10; q++) { const c = [0x6b4fae, 0x8767c8, 0xa88ae0, 0xc5adf0][(q * 7 + Math.round(x)) & 3]; s.dot(x, y - q, c); if (q > 0 && q % 3 !== 2) s.dot(x + (q % 2 ? 1 : -1), y - q, c); }
    }, 7);
  },
  daisies(s) {
    grass(s, 12, 13, GREENS.slice(0, 3));
    stems(s, 6, 12, 26, GREENS.slice(0, 2), (x, y) => {
      for (const [a, b] of [[-2, 0], [2, 0], [0, 2], [0, -2], [-1, 1], [1, 1], [-1, -1], [1, -1], [-1, 0], [1, 0], [0, 1], [0, -1]]) s.dot(x + a, y + b, Math.abs(a) + Math.abs(b) > 1 && b < 0 ? 0xdcd6cc : 0xfdf9ee);
      s.dot(x, y, 0xf2bf3c);
    });
  },
  heather(s) {
    for (let k = 0; k < 15; k++) {
      const [x, y] = s.blade(8 + k * 1.15, 13 + 12 * s.r(k), (k - 7) * 0.9, [0x5a5a3e, 0x6f7a4c]);
      for (let q = 0; q < 10; q++) { const c = [0x8e4a7c, 0xb4659c, 0xd488b8, 0xe9aacb][Math.floor(s.r(k * 20 + q) * 4)]; s.dot(x - ((k - 7) * 0.9 * q) / 18, y - q, c); if (s.r(k * 31 + q) < 0.6) s.dot(x - ((k - 7) * 0.9 * q) / 18 + 1, y - q, c); }
    }
  },
  broom(s) {
    for (let k = 0; k < 13; k++) {
      const lean = (k - 6) * 1.7, [x, y] = s.blade(16 + (k - 6) * 0.5, 17 + 12 * s.r(k), lean, [0x45663a, 0x5c8446, 0x739c50]);
      for (let q = 0; q < 8; q++) if (s.r(k * 13 + q) < 0.85) { const bx = x + (s.r(k * 17 + q) - 0.5) * 5, by = y - q * 1.8; s.dot(bx, by, q & 1 ? 0xf6cf33 : 0xffe36a); s.dot(bx + 1, by, 0xe0ac1e); }
    }
  },
  hydrangea(s) {
    // A bush of broad leaves with round heads of flowers on it.
    for (let k = 0; k < 26; k++) { const a = s.r(k) * Math.PI, d = 4 + 9 * s.r(k + 50); s.blob(16 + Math.cos(a) * d, 3 + Math.sin(a) * d * 1.2, 2.2, [0x2f6238, 0x3f7d43, 0x57994d]); }
    const TONES = [[0x5b7fcf, 0x7b9ee6, 0x9dbcf4, 0xc3d6fb], [0x8a72cf, 0xa78fe2, 0xc5b1f0, 0xddd0f8], [0xcf7fb0, 0xe69fc6, 0xf4bfd9, 0xfbdbe8]];
    [[9, 16, 4], [22, 17, 4.2], [16, 24, 4.4], [5, 9, 2.8], [27, 9, 2.8], [15, 12, 3.4]].forEach(([x, y, r], k) => {
      const tones = TONES[k % 5 === 2 ? 1 : k === 4 ? 2 : 0];
      s.blob(x, y, r, tones);
      for (let q = 0; q < 7; q++) s.dot(x + (s.r(k * 9 + q) - 0.5) * r * 1.5, y + (s.r(k * 11 + q) - 0.5) * r * 1.5, tones[q & 1 ? 3 : 0]);
    });
  },
  reeds(s) {
    grass(s, 11, 27, [0x5f7a45, 0x7e9753, 0xa3b368], 4);
    stems(s, 4, 23, 28, [0x7e9753, 0xa3b368], (x, y) => { for (let q = 1; q < 8; q++) { s.dot(x, y - q, 0x7a4e30); s.dot(x + 1, y - q, 0x5e3a24); } s.dot(x, y, 0xc9b77c); }, 2);
  },
  agave(s) {
    // Thick grey-green swords from one root, each with a dark point.
    for (let k = 0; k < 11; k++) {
      const a = Math.PI * (0.06 + 0.088 * k), len = 14 + 11 * Math.sin(a) + 2 * s.r(k), dx = Math.cos(a), dy = Math.sin(a);
      for (let q = 0; q < len; q++) {
        const t = q / len, w = 2.1 * (1 - t) + 0.3, x = 16 + dx * q, y = dy * q + 1 - Math.abs(dx) * t * t * 3;
        for (let v = -w; v <= w; v++) s.dot(x - dy * v, y + dx * v, t > 0.93 ? 0x5a3a34 : v > w * 0.35 ? 0x5f8a78 : v < -w * 0.35 ? 0xaccbb2 : 0x82ab94);
      }
    }
  },
  rockrose(s) {
    for (let k = 0; k < 24; k++) { const a = s.r(k) * Math.PI, d = 3 + 10 * s.r(k + 50); s.blob(16 + Math.cos(a) * d * 1.05, 2 + Math.sin(a) * d * 1.3, 1.7, [0x47603c, 0x5f7c4a, 0x7f9a60]); }
    for (let k = 0; k < 7; k++) {
      const x = 6 + 20 * s.r(k + 90), y = 9 + 14 * s.r(k + 110) * (1 - Math.abs(x - 16) / 24);
      s.blob(x, y, 2.4, [0xd8cfc4, 0xf6efe6, 0xfffaf2]);
      s.dot(x, y, 0xf0b93a); s.dot(x + 1, y + 1, 0x8e2f45); s.dot(x - 1, y - 1, 0x8e2f45); s.dot(x + 1, y - 1, 0x8e2f45);
    }
  },
  sunflower(s) {
    s.blade(16, 23, 0, [0x4c7a3a, 0x5f9446, 0x74ab52], 2);
    s.blade(9, 13, -2, GREENS.slice(0, 2)); 
    for (const [y, d] of [[7, 1], [10, -1], [14, 1], [17, -1]]) for (let q = 1; q < 8; q++) for (let v = 0; v < 3 - Math.abs(q - 4) / 2; v++) s.dot(16 + d * q, y + q * 0.35 - v, v ? 0x4c7a3a : 0x6fa552);
    for (let k = 0; k < 22; k++) { const a = (k / 22) * Math.PI * 2; for (let q = 2; q < 7; q++) s.dot(16 + Math.cos(a) * q, 23 + Math.sin(a) * q, k & 1 ? 0xf0a51e : 0xffd04a); }
    s.blob(16, 23, 2.6, [0x4a2c1a, 0x6b4224, 0x85562f]);
  },
  vine(s) {
    // A trellis: a post, two wires, and a vine along it with grapes.
    for (let y = 0; y < 29; y++) { s.dot(15, y, 0x8a6a48); s.dot(16, y, 0x6f5338); }
    for (const y of [13, 24]) for (let x = 2; x < 30; x++) s.dot(x, y, 0x9a8468);
    s.line(9, 0, 12, 13, [0x5e4632]); s.line(12, 13, 6, 24, [0x5e4632]); s.line(23, 0, 20, 13, [0x5e4632]); s.line(20, 13, 26, 24, [0x5e4632]);
    for (let k = 0; k < 30; k++) { const x = 3 + 26 * s.r(k), y = 13 + 14 * s.r(k + 60); s.blob(x, y, 1.9, [0x47713a, 0x5f9446, 0x80b257]); }
    for (const [x, y] of [[6, 14], [12, 12], [20, 13], [26, 15], [9, 21], [23, 20]]) for (const [a, b] of [[0, 0], [1, 0], [2, 0], [0, -1], [1, -1], [2, -1], [1, -2], [1, -3]]) s.dot(x + a, y + b, (a + b) & 1 ? 0x6a3f86 : 0x8f5cab);
  },
  bluebells(s) {
    grass(s, 12, 14, [0x3d6b45, 0x53894f, 0x6ca45c]);
    stems(s, 8, 15, 27, [0x4c7a48, 0x649454], (x, y, k) => {
      // Bells hanging down one side of a nodding stem.
      const d = s.r(k + 7) < 0.5 ? -1 : 1;
      for (let q = 0; q < 5; q++) { const bx = x + d * (q < 2 ? 1 : 0) + (q & 1 ? d : 0), by = y - q * 2; s.dot(bx, by, 0x8f9ff0); s.dot(bx, by - 1, 0x6474d6); s.dot(bx + d, by - 1, 0x4d5bbd); }
    }, 4);
  },
  foxglove(s) {
    for (let k = 0; k < 16; k++) { const a = s.r(k) * Math.PI, d = 3 + 8 * s.r(k + 50); s.blob(16 + Math.cos(a) * d, 2 + Math.sin(a) * d * 0.6, 1.8, [0x3f6b3c, 0x558a46, 0x76a45c]); }
    stems(s, 3, 26, 29, [0x558a46, 0x6fa552], (x, y, k) => {
      for (let q = 0; q < 17; q++) {
        const w = Math.min(3, 0.6 + q * 0.2), row = q % 3;
        for (let v = -w; v <= w; v++) if (row !== 2 || Math.abs(v) < 1) s.dot(x + v, y - q, row === 0 ? 0xd98cc0 : Math.abs(v) > 1.4 ? 0x9a4a86 : (v + k) & 1 ? 0xf0c4de : 0xbd66a4);
      }
    }, 2);
  },
  daffodils(s) {
    grass(s, 14, 18, [0x4c7d4a, 0x639a57, 0x82b56a], 4);
    stems(s, 5, 15, 25, [0x639a57, 0x82b56a], (x, y) => {
      for (const [a, b] of [[-3, 0], [-2, 0], [-2, 1], [-1, 2], [0, 3], [0, 2], [1, 2], [2, 1], [2, 0], [3, 0], [-2, -1], [-1, -2], [1, -2], [2, -1], [0, -2]]) s.dot(x + a, y + b, b < 0 ? 0xe6c33a : 0xfbe778);
      s.blob(x, y, 1.2, [0xd9861e, 0xf0a42c, 0xf8bc48]);
    }, 3);
  },
  iris(s) {
    for (let k = 0; k < 10; k++) s.blade(8 + 16 * (k + 0.5) / 10, 19 + 9 * s.r(k), (s.r(k + 20) - 0.5) * 9, [0x44704a, 0x5c8c56, 0x7ba866], 2);
    stems(s, 4, 22, 27, [0x5c8c56, 0x7ba866], (x, y) => {
      s.blob(x, y, 1.4, [0xd9a51e, 0xf4cf38, 0xffe778]);
      for (const d of [-1, 1]) { s.line(x + d, y, x + d * 3, y - 1, [0xf4cf38]); s.line(x + d * 3, y - 1, x + d * 4, y - 3, [0xe0b028]); }
      s.line(x, y + 1, x, y + 3, [0xffe778]); s.dot(x, y - 1, 0x8a5a24);
    }, 3);
  },
  redpuff(s) { puffs(s, [0x9c3340, 0xc04b58, 0xdc6f78, 0xf0a0a0]); },
  lilacpuff(s) { puffs(s, [0x7a58ac, 0x9a78cc, 0xb898e2, 0xd8c4f4]); },
  palepuff(s) { puffs(s, [0xb8a484, 0xd6c6a6, 0xeadfc6, 0xfcf6e6]); },
  lily(s) {
    // Seen from above: round pads with a notch cut in each, and a flower on one.
    [[11, 11, 7.4, 0.6], [22, 19, 6, 3.4], [9, 23, 4.4, 5]].forEach(([cx, cy, r, notch], k) => {
      for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
        const d = Math.hypot(x, y), a = Math.abs(((Math.atan2(y, x) - notch + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (d > r || (a < 0.3 && d > 1)) continue;
        s.dot(cx + x, cy + y, d > r - 1.1 ? 0x8cb868 : (Math.floor(Math.atan2(y, x) * 2.6) & 1) && d > 1.5 ? 0x4f8a4e : 0x64a05a);
      }
      if (k === 0) { for (let q = 0; q < 10; q++) { const a = (q / 10) * Math.PI * 2; for (let v = 1; v < (q & 1 ? 3.4 : 4.6); v++) s.dot(cx + Math.cos(a) * v, cy + Math.sin(a) * v, v > 2.5 ? 0xf6c4dc : 0xfdeaf3); } s.blob(cx, cy, 1, [0xf0b93a, 0xf8d25c]); }
    });
  },
  drybush(s) {
    const twig = (x, y, a, len, deep) => {
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
      s.line(x, y, nx, ny, deep > 2 ? [0x7a5a3a, 0x8e6c46] : [0xa3835a, 0xc2a272]);
      if (deep > 0) for (const d of [-1, 1]) twig(nx, ny, a + d * (0.3 + 0.35 * s.r(deep * 13 + d + Math.round(nx * 7))), len * 0.72, deep - 1);
    };
    for (let k = 0; k < 4; k++) twig(16, 0, Math.PI * (0.2 + 0.2 * k), 8.5, 3);
  },
  pear(s) {
    // Flat round joints, one growing out of another, with dots of spines and red fruit.
    const G = [0x4f7a4c, 0x6b9a5c, 0x8cb872];
    [[16, 5, 5.2], [10, 13, 4.6], [22, 13, 4.8], [15, 17, 4], [7, 22, 3.6], [24, 22, 3.8], [15, 25, 3]].forEach(([x, y, r], k) => {
      s.blob(x, y, r, G);
      for (let q = 0; q < 6; q++) s.dot(x + (s.r(k * 9 + q) - 0.5) * r * 1.5, y + (s.r(k * 11 + q) - 0.5) * r * 1.5, 0xe4e6bc);
    });
    for (const [x, y] of [[5, 26], [9, 26], [23, 27], [27, 25], [14, 28], [17, 28], [26, 17]]) { s.dot(x, y, 0xd8485a); s.dot(x + 1, y, 0xb02f48); s.dot(x, y + 1, 0xf08a7a); }
  },
  aloe(s) {
    for (let k = 0; k < 11; k++) {
      const a = Math.PI * (0.08 + 0.084 * k), len = 12 + 4 * Math.sin(a) + 2 * s.r(k), dx = Math.cos(a), dy = Math.sin(a);
      for (let q = 0; q < len; q++) { const w = 1.4 * (1 - q / len) + 0.2; for (let v = -w; v <= w; v++) s.dot(16 + dx * q - dy * v, dy * q + dx * v, v > 0.4 ? 0x5f8a62 : v < -0.4 ? 0xa4c492 : 0x7fa878); }
    }
    for (const [x, h] of [[15, 29], [19, 24]]) { s.blade(x, h - 8, 0, [0x7a6a4c]); for (let q = 0; q < 10; q++) for (let v = -1; v <= 1; v++) if (q > 7 ? v === 0 : (q + v) % 3 !== 2) s.dot(x + v, h - q, q < 4 ? 0xe85a34 : q < 7 ? 0xf2843c : 0xf8b25a); }
  },
  bramble(s) {
    for (let k = 0; k < 7; k++) { const side = (k - 3) / 3; let px = 16, py = 0; for (let q = 1; q <= 10; q++) { const t = q / 10, x = 16 + side * 13 * t, y = (18 - 5 * Math.abs(side)) * Math.sin(t * 2.4); s.line(px, py, x, y, [0x6b3f44]); if (q > 1) for (const d of [-1, 1]) s.blob(x + d * 1.4, y + d * 1.2, 1.3, [0x38603a, 0x4d7a45, 0x6d9a58]); px = x; py = y; } }
    for (let k = 0; k < 9; k++) { const x = 5 + 22 * s.r(k + 90), y = 6 + 12 * s.r(k + 110); s.blob(x, y, 1.1, k % 3 ? [0x2c1c3c, 0x46305e, 0x7a68a0] : [0x9a2f44, 0xc04a5a, 0xe08a8a]); }
  },
  gentian(s) {
    for (let k = 0; k < 16; k++) { const a = s.r(k) * Math.PI, d = 3 + 9 * s.r(k + 50); s.blob(16 + Math.cos(a) * d, 2 + Math.sin(a) * d * 0.8, 1.6, [0x47703e, 0x5f8f4c, 0x83ae62]); }
    for (let k = 0; k < 7; k++) {
      const x = 5 + 3.6 * k, y = 12 + 9 * s.r(k + 30);
      s.line(x, 4, x, y - 2, [0x5f8f4c]);
      for (const [a, b] of [[-2, 1], [2, 1], [0, 2], [-1, -1], [1, -1], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, -1]]) s.dot(x + a, y + b, b > 0 ? 0x5c86ec : 0x2f4fb4);
      s.dot(x, y, 0xe8f0ff);
    }
  },
  cotton(s) {
    grass(s, 12, 18, [0x5d7a4c, 0x7d9a5c, 0xa3b878], 5);
    stems(s, 7, 18, 27, [0x7d9a5c, 0xa3b878], (x, y, k) => { s.blob(x, y, 2 + 0.7 * s.r(k), [0xd0c8b8, 0xf0ebde, 0xfffcf4]); s.dot(x - 1, y - 3, 0xe4dccb); s.dot(x + 1, y - 3, 0xd0c8b8); });
  },
};

const painted = new Map();
/** One plant's picture: 32 by 32 RGBA bytes, row 0 at the ground. An empty pixel has the plant's own middling colour. */
export function plantPicture(id) {
  if (painted.has(id)) return painted.get(id);
  const spec = WILD_PLANTS.find((p) => p.id === id);
  if (!spec) return null;
  const s = new Sheet(id * 131);
  PAINT[spec.kind](s);
  const out = new Uint8Array(N * N * 4), mean = [0, 0, 0];
  let n = 0;
  for (const c of s.px) if (c >= 0) { mean[0] += c >> 16; mean[1] += (c >> 8) & 255; mean[2] += c & 255; n++; }
  for (let i = 0; i < N * N; i++) {
    const c = s.px[i];
    out[i * 4] = c < 0 ? mean[0] / n : c >> 16;
    out[i * 4 + 1] = c < 0 ? mean[1] / n : (c >> 8) & 255;
    out[i * 4 + 2] = c < 0 ? mean[2] / n : c & 255;
    out[i * 4 + 3] = c < 0 ? 0 : 255;
  }
  painted.set(id, out);
  return out;
}

const boxed = new Map();
/** The plant in the hand: its picture at half the detail, each run of pixels a thin box. */
export function plantBoxes(id) {
  if (boxed.has(id)) return boxed.get(id);
  const px = plantPicture(id), out = [], M = N / 2, S = 1 / M;
  const colourAt = (x, y) => { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((y * 2 + b) * N + x * 2 + a) * 4; if (px[i + 3]) return (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; } return -1; };
  for (let y = 0; y < M; y++) for (let x = 0; x < M;) {
    const c = colourAt(x, y);
    let to = x + 1;
    if (c >= 0) { while (to < M && colourAt(to, y) === c) to++; out.push({ minX: x * S, maxX: to * S, minY: y * S, maxY: (y + 1) * S, minZ: 0.47, maxZ: 0.53, color: c }); }
    x = to;
  }
  boxed.set(id, out);
  return out;
}

let sheet = null;
/** All of them as one texture. */
export function plantTexture() {
  if (sheet) return sheet;
  const w = N * ACROSS, h = N * DOWN, data = new Uint8Array(w * h * 4);
  WILD_PLANTS.forEach((p, k) => {
    const tile = plantPicture(p.id), ox = (k % ACROSS) * N, oy = Math.floor(k / ACROSS) * N;
    for (let y = 0; y < N; y++) data.set(tile.subarray(y * N * 4, (y + 1) * N * 4), ((oy + y) * w + ox) * 4);
  });
  sheet = new THREE.DataTexture(data, w, h);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.magFilter = THREE.NearestFilter;
  sheet.minFilter = THREE.NearestMipmapLinearFilter;
  sheet.generateMipmaps = true;
  sheet.needsUpdate = true;
  return sheet;
}
/** Where one plant's picture lies in it: [u, v] of its lower left corner. */
export function plantCell(id) {
  const k = WILD_PLANTS.findIndex((p) => p.id === id);
  return [(k % ACROSS) / ACROSS, Math.floor(k / ACROSS) / DOWN];
}
