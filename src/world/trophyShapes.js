import { FISH_SHAPES, GIANTS } from '../config/fish.js';

/**
 * FISH-2: a giant on the wall. Its own drawing (config/fish.js) on an oak
 * board, wider than its cell the way a Ledger Shelf is taller than one.
 * Facing 0: flat against the wall on its -z side, its head to the right.
 */
const BOARD = 0x6b4a2e, EDGE = 0x8a6440, WIDE = 1.7;

function trophy(fish) {
  const rows = FISH_SHAPES[fish.shape], w = Math.max(...rows.map((r) => r.length)), px = WIDE / w, x0 = 0.5 - WIDE / 2, top = 0.5 + rows.length * px / 2;
  const out = [
    { minX: 0.16, maxX: 0.84, minY: 0.5 - rows.length * px * 0.36, maxY: 0.5 + rows.length * px * 0.36, minZ: 0, maxZ: 0.06, color: BOARD },
    { minX: 0.1, maxX: 0.9, minY: 0.5 - rows.length * px * 0.28, maxY: 0.5 + rows.length * px * 0.28, minZ: 0, maxZ: 0.045, color: EDGE },
  ];
  rows.forEach((row, y) => {
    // Runs of one letter become one box; the body stands out from the wall further than the fins.
    for (let x = 0; x < row.length;) {
      const ch = row[x];
      let to = x + 1;
      while (to < row.length && row[to] === ch) to++;
      if (ch !== '.') {
        const rim = y < 3 || y > rows.length - 4, deep = ch === 'f' ? 0.11 : rim ? 0.17 : 0.22;
        out.push({ minX: x0 + x * px, maxX: x0 + to * px, minY: top - (y + 1) * px, maxY: top - y * px, minZ: 0.06, maxZ: deep + (ch === 'E' || ch === 'S' ? 0.012 : 0),
          color: fish.colours[ch === 'f' ? 'F' : ch] ?? 0x888888, ...(ch === 'G' ? { glow: true } : {}) });
      }
      x = to;
    }
  });
  return out;
}

export const TROPHY_SHAPES = Object.fromEntries(GIANTS.map((g) => [g.trophy, trophy(g)]));
