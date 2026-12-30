import * as THREE from 'three';
import { Kit, LOOKS, look, hall, roomLight, lantern, Glows } from '../render/gameKit.js';
import { TENT_RED, TENT_BLUE } from '../config/blocks.js';
import { FAIR_SHAPES } from '../world/fairShapes.js';

/**
 * AGE-6: the tent the three fair games are played in, a closed set like the
 * tavern's room (tavernRoom.js): walls and roof of striped cloth, turf for a
 * floor, poles, a scalloped edge, strings of flags and lanterns. One mesh for
 * the tent, one for everything lit, one for the lamps' glow.
 */
export const CLOTH = { red: TENT_RED, blue: TENT_BLUE };
const CREAM = 0xf3e6c8, FLAG = [0xc8443a, 0xeab83c, 0x3f78b8, 0x4f9a58];

/** Where the tent stands: over the middle of the fairground, 8 blocks above its top. */
export function tentAnchor(structure) {
  const r = structure.region;
  return { x: (r.minX + r.maxX + 1) / 2, y: r.maxY + 8, z: (r.minZ + r.maxZ + 1) / 2 };
}

/** A string of flags from `x0` to `x1` at height `y`, sagging `sag` in the middle. */
export function flags(k, x0, x1, y, z, { sag = 0.25, step = 0.3, s = 1 } = {}) {
  const n = Math.max(2, Math.round((x1 - x0) / step)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + w * (i + 0.5), top = y - sag * Math.sin(Math.PI * ((i + 0.5) / n));
    k.box(0xd8c8a0, [w, 0.02, 0.02], [x, top, z], { ao: 0 });
    [[0.2, 0.07], [0.14, 0.06], [0.08, 0.05]].reduce((t, [fw, fh]) => { k.box(FLAG[i % 4], [fw * s, fh * s, 0.015], [x, t - (fh * s) / 2, z], { ao: 0 }); return t - fh * s; }, top - 0.01);
  }
}

/** The scalloped edge of a tent roof along x at height `y`: red or blue and cream tongues in turn. */
export function scallops(k, x0, x1, y, z, color, { w = 0.3, h = 0.3 } = {}) {
  const n = Math.round((x1 - x0) / w), step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + step * (i + 0.5), c = i % 2 ? CREAM : color;
    k.box(c, [step, h * 0.6, 0.05], [x, y - h * 0.3, z], { ao: 0 });
    k.box(c, [step * 0.7, h * 0.22, 0.05], [x, y - h * 0.71, z], { ao: 0 });
    k.box(c, [step * 0.36, h * 0.18, 0.05], [x, y - h * 0.91, z], { ao: 0 });
  }
}

/** A pane of glass as its 4 upright edges, so what is behind it shows: the kit has no see-through boxes. */
const edges = (b) => (b.pane ? [0, 1].flatMap((i) => [0, 1].map((j) => { const t = 0.05, x = i ? b.maxX - t : b.minX, z = j ? b.maxZ - t : b.minZ; return { ...b, minX: x, maxX: x + t, minZ: z, maxZ: z + t }; })) : [b]);
/** A prize from the stall, for show: one of FAIR_SHAPES standing on `at`. */
export const showPrize = (k, id, at, scale = 0.6) => k.boxes(FAIR_SHAPES[id].flatMap(edges), at, { scale, ao: 0.08 });

/**
 * Builds the tent into `stage.group`, floor top at `anchor.y`, back wall `back`
 * behind the anchor. `cloth` is 'red' or 'blue'. `dress(kit, lit)` adds a
 * game's own furniture, in tent space with the anchor at the origin.
 * Returns { mesh, glow, light } as buildRoom does.
 */
export function buildTent(stage, anchor, { w = 6, h = 4.2, back = 2.4, depth = 14, cloth = 'red', lamps = [{ x: -1.8, z: -0.6 }, { x: 1.8, z: -0.6 }], string = true, dress = null } = {}) {
  const k = new Kit(), lit = new Kit(), at = { x: 0, y: 0, z: -back }, id = CLOTH[cloth], dye = cloth === 'red' ? 0xc8443a : 0x3f78b8;
  hall(k, at, { w, h, depth }, { floor: look(1), wall: look(id), side: look(id), ceiling: look(id) });
  // Poles in the corners with a brass knob, a rail along the foot of the cloth, and the roof's scalloped edges.
  const pole = LOOKS.beam();
  for (const s of [-1, 1]) {
    k.box(pole, [0.16, h, 0.16], [s * (w / 2 - 0.1), h / 2, -back + 0.1], { ao: 0.15 });
    k.box(pole, [0.1, 0.12, depth], [s * (w / 2 - 0.05), 0.06, -back + depth / 2]);
    for (let z = 3.2; z < depth; z += 3.2) k.box(pole, [0.14, h, 0.14], [s * (w / 2 - 0.08), h / 2, -back + z], { ao: 0.15 });
  }
  k.box(pole, [w, 0.12, 0.1], [0, 0.06, -back + 0.05]);
  scallops(k, -w / 2, w / 2, h, -back + 0.12, dye);
  if (string) { flags(k, -w / 2, 0, h - 0.34, -back + 0.35); flags(k, 0, w / 2, h - 0.34, -back + 0.35); }
  const glassAt = lamps.map((l) => lantern(k, lit, [l.x, l.y ?? h, l.z], l.drop ?? 0.6, l.s ?? 1.1));
  dress?.(k, lit);
  k.bake(roomLight(at, { w, h }, glassAt.map((g) => ({ at: g, reach: 7.5, color: [1, 0.86, 0.62] })), { base: 0.78, corner: 0.4, gain: 0.7 }));
  const mesh = k.mesh(), glass = lit.mesh({ lit: false });
  for (const m of [mesh, glass]) { m.position.set(anchor.x, anchor.y, anchor.z); stage.group.add(m); }
  const glows = new Glows(stage.group, glassAt.length, stage.camera);
  const world = glassAt.map((g) => g.clone().add(new THREE.Vector3(anchor.x, anchor.y, anchor.z)));
  const glow = (t) => world.forEach((p, i) => glows.set(i, p, 2.1 + 0.08 * Math.sin(t * 6 + i * 2), 0xffb562, 0.36 + 0.03 * Math.sin(t * 9 + i)));
  glow(0);
  return { mesh, glow, light: { at: world[0].clone().add(new THREE.Vector3(0, -0.1, 0.5)), color: 0xffc888, intensity: 1.5, distance: 11, flicker: 0.04 } };
}

/** What every fair module shares: free to play again at once, closed in its tent, paid through DuiltGame.fairRound. */
export const FAIR_BASE = {
  backdrop: 'ember', mood: 'fair', closed: true, free: true, tool: null, pointLight: null,
  finishAs: (id) => (ctx, round) => ctx.game.fairRound(ctx.structure, id, round.points),
};
