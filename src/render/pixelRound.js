import * as THREE from 'three';

/**
 * MINI-PIXEL. Owner: "keeping the pixelated elements (we are lacking that in
 * some mini games, that are too realistic)". The mini games are built of the
 * world's own block tiles, but their barrels, candles, pins and balls were
 * smooth and round. Here every round shape three makes is cut again out of
 * small cubes: 16 to a block for a barrel, 32 for a mug or a candle.
 *
 * `Kit.shape` (gameKit.js) sends every geometry through `pixelled`, so a new
 * game gets the same look without asking for it.
 */

/** How big a cube, for a shape this far from its middle to its rim. */
const cube = (r) => (r >= 0.17 ? 1 / 16 : r >= 0.06 ? 1 / 32 : Math.max(0.004, r));

/** What is solid: { r, y0, y1, solid(d, y), flat } with d the way out from the y axis; null for anything not round. */
function roundOf(geo) {
  const p = geo.parameters;
  geo.computeBoundingBox();
  const b = geo.boundingBox, y0 = b.min.y, y1 = b.max.y;
  switch (geo.type) {
    case 'CylinderGeometry': case 'ConeGeometry': {
      const top = p.radiusTop ?? 0, foot = p.radiusBottom ?? p.radius, r = Math.max(top, foot);
      // A band with no ends goes round something of its own size: a hair wider, so the two do not fight.
      return { r, wide: p.openEnded ? 1.05 : 1, y0, y1, same: Math.abs(top - foot) < cube(r) * 0.5, solid: (d, y) => d <= foot + (top - foot) * ((y - y0) / (y1 - y0)) };
    }
    case 'LatheGeometry': {
      const P = p.points;
      // In and out by how many times the outline is crossed on the way out: a cup is hollow.
      return { r: Math.max(...P.map((v) => v.x)), y0, y1, solid: (d, y) => {
        let n = 0;
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1], c = P[i];
          if ((a.y <= y) !== (c.y <= y) && a.x + (c.x - a.x) * ((y - a.y) / (c.y - a.y)) > d) n++;
        }
        return n % 2 === 1;
      } };
    }
    case 'SphereGeometry': case 'IcosahedronGeometry': {
      const r = b.max.x, whole = (p.thetaLength ?? Math.PI) > 3, h = whole ? (y1 - y0) / 2 : p.radius, mid = whole ? (y0 + y1) / 2 : 0;
      return { r, y0, y1, solid: (d, y) => (d / r) ** 2 + ((y - mid) / h) ** 2 <= 1 };
    }
    case 'CapsuleGeometry': {
      const half = (p.height ?? p.length) / 2;
      return { r: p.radius, y0, y1, solid: (d, y) => Math.hypot(d, Math.max(0, Math.abs(y) - half)) <= p.radius };
    }
    default: return null;
  }
}

/** The faces of a set of cells, runs of them joined into one. `has(i, j, k)`, `n` = [nx, ny, nz], `at(axis, i)` a grid line. */
function skin(has, n, at, { joinY = true, sides = null } = {}) {
  const pos = [], nor = [], uv = [], mid = [], index = [];
  for (let axis = 0; axis < 3; axis++) for (const sign of [1, -1]) {
    const dir = axis * 2 + (sign > 0 ? 0 : 1);
    if (sides && !sides.includes(dir)) continue;
    // Runs go along `a`, then grow along `b` while the next row is the same.
    const a = axis === 0 ? 2 : 0, b = axis === 1 ? 2 : 1, cell = [0, 0, 0];
    const open = (s, i, j) => { cell[axis] = s; cell[a] = i; cell[b] = j; if (!has(...cell)) return false; cell[axis] = s + sign; return cell[axis] < 0 || cell[axis] >= n[axis] || !has(...cell); };
    for (let s = 0; s < n[axis]; s++) {
      const done = new Uint8Array(n[a] * n[b]);
      for (let j = 0; j < n[b]; j++) for (let i = 0; i < n[a]; i++) {
        if (done[j * n[a] + i] || !open(s, i, j)) continue;
        let w = 1, h = 1;
        while (i + w < n[a] && !done[j * n[a] + i + w] && open(s, i + w, j)) w++;
        if (joinY || b !== 1) grow: while (j + h < n[b]) { for (let x = 0; x < w; x++) if (done[(j + h) * n[a] + i + x] || !open(s, i + x, j + h)) break grow; h++; }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) done[(j + y) * n[a] + i + x] = 1;
        const face = at(axis, sign > 0 ? s + 1 : s), a0 = at(a, i), a1 = at(a, i + w), b0 = at(b, j), b1 = at(b, j + h), base = pos.length / 3;
        for (const [p, q] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]) {
          const v = [0, 0, 0];
          v[axis] = face; v[a] = p; v[b] = q;
          pos.push(...v);
          nor.push(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0);
          mid.push(axis === 0 ? face : a === 0 ? (a0 + a1) / 2 : 0, axis === 1 ? face : b === 1 ? (b0 + b1) / 2 : 0, axis === 2 ? face : a === 2 ? (a0 + a1) / 2 : (b0 + b1) / 2);
          // The tile at the world's own size, its boards upright on the sides.
          if (axis === 1) uv.push(v[0], v[2]); else uv.push(v[1], v[a]);
        }
        // Which way round is the front depends on the axis.
        const front = (axis === 2) === (sign > 0);
        index.push(...(front ? [base, base + 1, base + 2, base, base + 2, base + 3] : [base, base + 2, base + 1, base, base + 3, base + 2]));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('mid', new THREE.Float32BufferAttribute(mid, 3));
  g.setIndex(index);
  g.pixels = true;
  return g;
}

/** Cells of solid stuff in a box of `size` round the middle, from `solid(x, y, z)`, `px` a cell. */
export function cells(size, middle, px, solid, opts) {
  const n = size.map((s) => Math.max(1, Math.round(s / px))), step = size.map((s, i) => s / n[i]), from = size.map((s, i) => middle[i] - s / 2);
  const at = (axis, i) => from[axis] + i * step[axis], on = new Uint8Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) if (solid(at(0, i + 0.5), at(1, j + 0.5), at(2, k + 0.5))) on[(k * n[1] + j) * n[0] + i] = 1;
  return skin((i, j, k) => on[(k * n[1] + j) * n[0] + i] === 1, n, at, opts);
}

/** `geo` cut out of cubes, or null when it is not a round shape. `painted` keeps every row of cubes apart, so a colour by height stays sharp. */
export function pixelled(geo, painted = false) {
  const p = geo.parameters;
  if (!p || geo.pixels) return null;
  const opts = { joinY: !painted };
  if (geo.type === 'CircleGeometry') {
    const r = p.radius, px = Math.min(cube(r), r / 2);
    return cells([2 * r, 2 * r, px], [0, 0, -px / 2], px, (x, y) => Math.hypot(x, y) <= r, { sides: [4] });
  }
  if (geo.type === 'TorusGeometry') {
    const R = p.radius + p.tube, t = 2 * p.tube, px = Math.max(t * 0.75, cube(R) / 2);
    // One cube thick all the way round: a cell is in when the middle line of the ring runs through it.
    return cells([2 * R, 2 * R, t], [0, 0, 0], px, (x, y) => Math.abs(Math.hypot(x, y) - p.radius) <= Math.max(px * 0.62, p.tube) && (p.arc > 6 || (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2) <= p.arc), opts);
  }
  if (geo.type === 'RoundedBoxGeometry') {
    const { width: w, height: h, depth: d } = p, least = Math.min(w, h, d), px = least / 8, r = p.radius;
    const over = (v, size) => Math.max(0, Math.abs(v) - (size / 2 - r));
    return cells([w, h, d], [0, 0, 0], px, (x, y, z) => Math.hypot(over(x, w), over(y, h), over(z, d)) <= r, opts);
  }
  const s = roundOf(geo);
  if (!s) return null;
  const px = cube(s.r), wide = 2 * s.r * (s.wide ?? 1), k = s.wide ?? 1, high = s.y1 - s.y0;
  return cells([wide, high, wide], [0, (s.y0 + s.y1) / 2, 0], s.same ? Math.max(px, 1e-6) : px, (x, y, z) => s.solid(Math.hypot(x, z) / k, y), opts);
}
