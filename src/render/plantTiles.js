import * as THREE from 'three';
import { WILD_PLANTS } from '../config/wildLand.js';

/**
 * The pictures of the wild plants (LAND-2): one of 32 by 32 pixels each, painted
 * here in the plant's own colours. Four cells to a row of one small texture, which
 * every plant in the world shares (world/plantMesh.js). Rows run up: 0 is the ground.
 */
const N = 32, ACROSS = 4, DOWN = Math.ceil(WILD_PLANTS.length / ACROSS);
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
