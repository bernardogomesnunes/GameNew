// Draws block tiles flat, 3 by 3 so repeats show, for judging a recipe in a second without the game.
//   node tools/tile-sheet.mjs <out.png> [name,name,...]      names as in config/blocks.js; "Turf:top" for a top face
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import * as THREE from 'three';
import { tileFor, TILE_SIZE } from '../src/render/BlockTextures.js';
import { TILE_SCALE } from '../src/config/textures.js';
import { BLOCKS } from '../src/config/blocks.js';

const out = process.argv[2] ?? 'tiles.png';
const names = (process.argv[3] ?? 'Dirt,Stone,Cobblestone,Sand,Gravel,Brick,Stone Brick,Dark Stone,Dark Brick,White Stone,Sandstone,Sandstone Brick,Oak Planks,Turf:top,Iron Ore,Clay').split(',');
const T = TILE_SIZE, S = 3, REP = 3, GAP = 10, COLS = Math.min(names.length, 6), rows = Math.ceil(names.length / COLS), cell = T * S * REP + GAP;
const W = cell * COLS, H = cell * rows, px = Buffer.alloc(W * H * 3, 24);
const srgb = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
names.forEach((n, k) => {
  const [name, top] = n.split(':'), b = BLOCKS.find((x) => x.name === name), tile = b && tileFor(b.id, { top: !!top });
  if (!b) { console.log('no block', name); return; }
  const c = new THREE.Color(b.color), rgb = [c.r, c.g, c.b], ox = (k % COLS) * cell, oy = Math.floor(k / COLS) * cell;
  for (let y = 0; y < T * S * REP; y++) for (let x = 0; x < T * S * REP; x++) {
    const i = ((T - 1 - (Math.floor(y / S) % T)) * T + (Math.floor(x / S) % T)) * 4, o = ((oy + y) * W + ox + x) * 3; // a tile's row 0 is its foot
    for (let ch = 0; ch < 3; ch++) px[o + ch] = srgb(rgb[ch] * (tile ? (tile[i + ch] / 255) * TILE_SCALE : 1));
  }
});
const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(type, 4); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
const raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`${names.length} tiles in ${out}`);
