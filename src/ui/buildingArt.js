import {
  AIR, BLOCKS_BY_ID, CHEST, shapeOf, roofStyle, roofPart, facingOf,
} from '../config/blocks.js';
import { cropBoxes, RIPE } from '../config/crops.js';
import { MOBS_BY_ID } from '../config/mobs.js';
import {
  boxesFor, boxColor, turn, fenceBoxes, wallBoxes, pillarBoxes, chimneyBoxes, windowBoxes, rugBoxes,
} from '../world/propShapes.js';
import { slopeGeometry, cornerOf, orient } from '../world/slopes.js';
import { tileFor, TILE_SIZE, tileValue } from '../render/BlockTextures.js';

/**
 * A building as a small pixel picture of itself.
 *
 * Asked for directly, about the emoji the Buildings list used: "This icons
 * for the buildings are off brand. Can we use pixelated 3d small versions of
 * the buildings?" Each picture is drawn from the ready-made design's own
 * blocks, with the shapes and tiles the world draws them with, so a design
 * that changes changes its picture too, and a new building needs no artwork.
 *
 * Every design has its door on its -z side, so it is seen from there: the
 * front on the left in the light, the -x side on the right in the shade, the
 * same light the block icons use (config/cubes.js).
 */

/** The picture's width and height, in its own pixels. */
export const ART_SIZE = 52;
/** Drawn this many times larger first, then averaged down. */
const OVER = 3;
/** Screen steps for one block: across, back, and up. */
const ACROSS = 1, BACK = 0.5, UP = 1.12;
const LIGHT = { top: 1.08, front: 0.86, side: 0.6 };
/** The line round the outside, the panels' own dark brown. */
const EDGE = [58, 36, 20];

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toByte = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
const linear = (hex) => [16, 8, 0].map((s) => toLinear(((hex >> s) & 255) / 255));

const isSolid = (id) => id != null && shapeOf(id) === 'cube' && !BLOCKS_BY_ID.get(id)?.transparent;
const isKind = (shape) => (id) => id != null && shapeOf(id) === shape;
const joinsFence = (id) => id != null && (isSolid(id) || /^(fence|gate|gate_open|wall)$/.test(shapeOf(id)));
const joinsWall = (id) => id != null && (isSolid(id) || /^(wall|gate|gate_open)$/.test(shapeOf(id)));

const GRASS = 1, FARMLAND = 21, LANTERN = 26, COPPER_ORE = 39, GOLD_ORE = 40;

/** An animal standing at (x, z), drawn from its own size and colours (config/mobs.js). */
function animal(id, x, z) {
  const m = MOBS_BY_ID.get(id), big = 1.5;
  const w = m.body.w * big / 2, l = m.body.l * big / 2, h = m.body.h * big, leg = m.leg * big, head = m.head * big / 2;
  const at = (x0, x1, y0, y1, z0, z1, color) => ({ minX: x + x0, maxX: x + x1, minY: y0, maxY: y1, minZ: z + z0, maxZ: z + z1, color });
  return [
    at(-w, w, leg, leg + h, -l, l, m.colour),
    at(-head, head, leg + h * 0.5, leg + h * 0.5 + head * 2, -l - head, -l + head, m.headColour),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => at(a * w * 0.65 - 0.1, a * w * 0.65 + 0.1, 0, leg, b * l * 0.7 - 0.1, b * l * 0.7 + 0.1, m.legColour)),
  ];
}

/**
 * Four designs show little of themselves from outside: a fence with nothing
 * in it, a square of soil, a pit, and a room under the ground. Their pictures
 * show them in use: `blocks` put in or taken out, and loose `boxes` on top.
 */
const IN_USE = {
  pen: (blocks) => ({
    blocks: [...blocks, ...blocks.flatMap((b) => (b.dx > 0 ? [] : Array.from({ length: 6 }, (_, x) => ({ dx: x, dy: -1, dz: b.dz, type: GRASS }))))],
    boxes: [...animal('sheep', 1.9, 2), ...animal('pig', 4, 2.2), ...animal('cow', 2.9, 4.1)],
  }),
  mine: (blocks) => ({
    blocks: blocks.map((b) => (b.dz === 5 && b.dx === 2 && b.dy === 2 || b.dx === 5 && b.dz === 2 && b.dy === 1 ? { ...b, type: GOLD_ORE }
      : b.dz === 5 && b.dx === 3 && b.dy === 1 || b.dx === 5 && b.dz === 3 && b.dy === 2 ? { ...b, type: COPPER_ORE } : b)),
  }),
  // The lid and the two near walls off, and something on the floor.
  cellar: (blocks) => ({
    blocks: [
      ...blocks.filter((b) => b.dy === 0 || (b.dy < 4 && b.dx > 0 && b.dz > 0)),
      ...[[1, 5], [2, 5], [4, 5], [5, 4], [5, 2]].map(([dx, dz]) => ({ dx, dy: 1, dz, type: CHEST })),
      { dx: 5, dy: 1, dz: 5, type: LANTERN },
    ],
  }),
};

/** The boxes a shaped block is drawn with, joined to what is beside it as the world joins it. */
function boxesAt(id, at) {
  const shape = shapeOf(id);
  const sides = (test) => ({ px: test(at(1, 0, 0)), nx: test(at(-1, 0, 0)), pz: test(at(0, 0, 1)), nz: test(at(0, 0, -1)) });
  const above = at(0, 1, 0), below = at(0, -1, 0);
  switch (shape) {
    case 'window': return turn(windowBoxes({ below: below === id, above: above === id }), facingOf(id));
    case 'pillar': return pillarBoxes({ base: !isKind(shape)(below), capital: !isKind(shape)(above) });
    case 'chimney': return chimneyBoxes({ top: !isKind(shape)(above) });
    case 'wall': return wallBoxes({ ...sides(joinsWall), up: isKind(shape)(above) });
    case 'fence': case 'gate': case 'gate_open': return fenceBoxes(shape, sides(joinsFence));
    case 'rug': return rugBoxes(sides(isKind(shape)));
    default: return turn(boxesFor(shape), facingOf(id));
  }
}

/**
 * Draws a design into RGBA bytes, `size` pixels square.
 *
 * @param design  a ready-made design: `blocks` of { dx, dy, dz, type }
 */
export function drawBuilding(design, size = ART_SIZE) {
  const cells = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  // A design digs with air (the mine, the cellar): nothing to draw there.
  const solid = design.blocks.filter((b) => b.type !== AIR);
  const { blocks = solid, boxes = [] } = IN_USE[design.structure]?.(solid) ?? {};
  for (const b of blocks) cells.set(key(b.dx, b.dy, b.dz), b.type);

  // Every face to draw: its corners, its light, and its colour or tile.
  const faces = [];
  const box = (x, y, z, b, light, colour, id = null) => {
    const x0 = x + b.minX, x1 = x + b.maxX, y0 = y + b.minY, y1 = y + b.maxY, z0 = z + b.minZ, z1 = z + b.maxZ;
    const lit = b.glow ? { top: 1.2, front: 1.2, side: 1.2 } : LIGHT;
    if (light.top) faces.push({ pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], light: lit.top, colour, id, uv: 'xz', top: true });
    if (light.front) faces.push({ pts: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], light: lit.front, colour, id, uv: 'xy' });
    if (light.side) faces.push({ pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], light: lit.side, colour, id, uv: 'zy' });
  };
  const ALL = { top: true, front: true, side: true };
  const CELL = { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 };

  for (const { dx: x, dy: y, dz: z, type: id } of blocks) {
    const spec = BLOCKS_BY_ID.get(id);
    if (!spec) continue;
    const at = (ax, ay, az) => cells.get(key(x + ax, y + ay, z + az));
    const shape = shapeOf(id), base = spec.color ?? 0x888888;
    if (shape === 'cube') {
      // Bare soil is a brown square, so it is shown with its crop up, a row of each.
      if (id === FARMLAND && at(0, 1, 0) == null) for (const b of cropBoxes(['carrot', 'cabbage'][x % 2], RIPE)) box(x, y + 1, z, b, ALL, b.color);
      box(x, y, z, CELL, { top: !isSolid(at(0, 1, 0)), front: !isSolid(at(0, 0, -1)), side: !isSolid(at(-1, 0, 0)) }, base, id);
      continue;
    }
    if (shape === 'stair' || shape.startsWith('roof')) {
      const kind = (n) => (n == null ? null : shapeOf(n) === 'stair' ? 'stair' : roofPart(n)?.kind ?? null);
      const mine = kind(id);
      const corner = /ridge|peak/.test(shape) ? null
        : cornerOf(mine, facingOf(id), (ax, az) => { const n = at(ax, 0, az); return kind(n) ? { kind: kind(n), facing: facingOf(n) } : null; });
      const below = at(0, -1, 0), filled = isSolid(below);
      const g = slopeGeometry(shape, facingOf(id), corner, { filled, style: roofStyle(roofPart(id)?.mat) });
      for (const b of g.boxes) box(x, y, z, b, ALL, base);
      for (const f of g.faces) {
        const { pts, n } = orient(f.pts, f.out);
        // Only what turns towards the picture: up, to the front, or to the side.
        if (!n || n[1] * (2 * BACK / UP) - n[0] - n[2] <= 1e-3) continue;
        const [nx, ny, nz] = n;
        const light = (LIGHT.top * ny * ny + LIGHT.front * nz * nz + LIGHT.side * nx * nx) * (f.tone ?? 1);
        const colour = f.color === 'below' ? BLOCKS_BY_ID.get(below)?.color ?? base : f.color ?? base;
        // The bed lies under its tiles, a hair further off.
        faces.push({ pts: pts.map(([a, b, c]) => [x + a, y + b - (f.bed ? 0.02 : 0), z + c]), light, colour });
      }
      continue;
    }
    for (const b of boxesAt(id, at)) box(x, y, z, b, ALL, boxColor(b, base));
  }
  for (const b of boxes) box(0, 0, 0, b, ALL, b.color);

  // Fitted to the picture, with a pixel left all round for the line.
  const project = ([x, y, z]) => [(z - x) * ACROSS, -(x + z) * BACK - y * UP, y - x - z];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of faces) {
    f.at = f.pts.map(project);
    for (const [px, py] of f.at) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  }
  const big = size * OVER, scale = ((size - 2) * OVER) / Math.max(x1 - x0, y1 - y0, 1e-6);
  const ox = big / 2 - ((x0 + x1) / 2) * scale, oy = big - OVER - y1 * scale;
  const tall = (y1 - y0) * scale;
  const lift = tall < big - 2 * OVER ? (big - 2 * OVER - tall) / 2 : 0;

  const depth = new Float32Array(big * big).fill(-Infinity);
  const light = new Float32Array(big * big * 3);
  for (const f of faces) {
    const rgb = linear(f.colour);
    const tile = f.id != null ? tileFor(f.id, { top: !!f.top }) : null;
    const s = f.at.map(([px, py, d]) => [ox + px * scale, oy - lift + py * scale, d]);
    for (let k = 1; k + 1 < s.length; k++) {
      const [a, b, c] = [s[0], s[k], s[k + 1]], [pa, pb, pc] = [f.pts[0], f.pts[k], f.pts[k + 1]];
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(area) < 1e-6) continue;
      const left = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), right = Math.min(big - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const topY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), low = Math.min(big - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let py = topY; py <= low; py++) {
        for (let px = left; px <= right; px++) {
          const qx = px + 0.5, qy = py + 0.5;
          const wb = ((qx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (qy - a[1])) / area;
          const wc = ((b[0] - a[0]) * (qy - a[1]) - (qx - a[0]) * (b[1] - a[1])) / area;
          const wa = 1 - wb - wc;
          if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
          const d = wa * a[2] + wb * b[2] + wc * c[2], o = py * big + px;
          if (d <= depth[o]) continue;
          depth[o] = d;
          let r = rgb[0], g = rgb[1], bl = rgb[2];
          if (tile) {
            const p = (i) => wa * pa[i] + wb * pb[i] + wc * pc[i];
            const u = p(f.uv === 'zy' ? 2 : 0), v = p(f.uv === 'xz' ? 2 : 1);
            const tx = Math.min(TILE_SIZE - 1, Math.floor((u - Math.floor(u)) * TILE_SIZE));
            const ty = Math.min(TILE_SIZE - 1, Math.floor((v - Math.floor(v)) * TILE_SIZE));
            const t = (ty * TILE_SIZE + tx) * 4;
            r *= tileValue(tile[t]); g *= tileValue(tile[t + 1]); bl *= tileValue(tile[t + 2]);
          }
          light[o * 3] = r * f.light; light[o * 3 + 1] = g * f.light; light[o * 3 + 2] = bl * f.light;
        }
      }
    }
  }

  // Averaged down: a pixel is in or out, never half there.
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let n = 0, r = 0, g = 0, b = 0;
      for (let j = 0; j < OVER; j++) {
        for (let i = 0; i < OVER; i++) {
          const o = (y * OVER + j) * big + x * OVER + i;
          if (depth[o] === -Infinity) continue;
          n++; r += light[o * 3]; g += light[o * 3 + 1]; b += light[o * 3 + 2];
        }
      }
      if (n * 2 < OVER * OVER) continue;
      out.set([toByte(r / n), toByte(g / n), toByte(b / n), 255], (y * size + x) * 4);
    }
  }
  // The dark line round the outside, so a pale building reads on pale paper.
  const filled = (x, y) => x >= 0 && y >= 0 && x < size && y < size && out[(y * size + x) * 4 + 3] === 255;
  const edge = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) edge.push((y * size + x) * 4);
    }
  }
  for (const o of edge) out.set([...EDGE, 254], o);
  return { size, data: out };
}

// ---- on the page -------------------------------------------------------------------

/** Each design's finished picture, kept for as long as the design is. */
const pictures = new WeakMap();
/** How long one frame may spend drawing (ms). All 33 at once would hold the panel up for half a second. */
const FRAME_MS = 6;
let round = 0;

function pictureOf(design) {
  let url = pictures.get(design);
  if (!url) {
    const { size, data } = drawBuilding(design);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d').putImageData(new ImageData(data, size, size), 0, 0);
    url = canvas.toDataURL();
    pictures.set(design, url);
  }
  return url;
}

/** The picture's place in a list: drawn already, or left for fillPictures. */
export function pictureHtml(design, id) {
  if (!design) return '';
  const url = pictures.get(design);
  return `<img class="building-art" width="${ART_SIZE}" height="${ART_SIZE}" alt="" ${url ? `src="${url}"` : `data-art="${id}"`}>`;
}

/**
 * Draws the pictures still missing under `root`, the ones on the screen
 * first, a few a frame. A newer call takes over from an older one.
 */
export function fillPictures(root, designFor) {
  const mine = ++round;
  const waiting = [...root.querySelectorAll('img[data-art]')];
  if (!waiting.length) return;
  const onScreen = (img) => { const r = img.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  const step = () => {
    if (mine !== round || !root.isConnected) return;
    const until = performance.now() + FRAME_MS;
    do {
      const next = Math.max(0, waiting.findIndex(onScreen));
      const [img] = waiting.splice(next, 1);
      if (!img) return;
      const design = designFor(img.dataset.art);
      if (design && img.isConnected) { img.src = pictureOf(design); img.removeAttribute('data-art'); }
    } while (performance.now() < until);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
