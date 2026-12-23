import * as THREE from 'three';
import { Kit, LOOKS, look, hall, roomLight, lantern, barrel, mug, bottle, Glows } from '../render/gameKit.js';

/**
 * MINI-16, MINI-19: the tavern room every tavern game is played in: a closed
 * room of planks and dark beams with a wainscot, a shelf of bottles, barrels,
 * and hanging lanterns. It stands above the tavern's roof so
 * the real building's walls never stand between the camera and the game, and it
 * is closed all round, so nothing of the world shows in it. Shared by darts, skittles
 * and dice: 1 mesh for the room, 1 for everything lit, 1 for the lamps' glow.
 */
export const ROOM = { w: 6.4, h: 4.4 };

/** Where the room stands: the middle of the tavern's region, 8 blocks above its top. */
export function roomAnchor(structure) {
  const r = structure.region;
  return { x: (r.minX + r.maxX + 1) / 2, y: r.maxY + 8, z: (r.minZ + r.maxZ + 1) / 2 };
}

const GLASS = [0x3f7f5a, 0x7a3b52, 0xa8682c, 0x3d5f8c, 0x5c8a3a];

/**
 * Builds the room into `stage.group` with its floor top at `anchor.y` and the
 * back wall at `anchor.z - back`, `depth` long (the camera stands inside).
 * `lamps` are lanterns { x, z, y? } from the anchor; `shelf` is the height of the
 * bottle shelf, `waist` of the dark boards, on the back wall (null none); `barrels` where barrels stand
 * [x, z, stacked]. `dress(kit, lit)` adds a game's own furniture, in room space
 * with the anchor at the origin. Returns { light, glows, mesh }: `light` is the
 * point light for the shell, hung at the first lamp.
 */
export function buildRoom(stage, anchor, { w = ROOM.w, h = ROOM.h, back = 1.6, depth = 14, lamps = [{ x: 1.7, z: -0.6 }], shelf = null, waist = 1.05, barrels = [], dress = null } = {}) {
  const k = new Kit(), lit = new Kit();
  const at = { x: 0, y: 0, z: -back };
  hall(k, at, { w, h, depth }, { floor: LOOKS.darkPlank(), wall: look(7, 0xb98a5c), side: look(7, 0xa97a4e), ceiling: LOOKS.deepPlank() });
  const beam = LOOKS.beam(), dark = LOOKS.deepPlank();
  // Wainscot: dark boards to waist height with a rail on top, and a skirting.
  k.box(dark, [w, waist, 0.08], [0, waist / 2, -back + 0.04], { ao: 0.3, cells: true });
  k.box(beam, [w, 0.1, 0.16], [0, waist + 0.03, -back + 0.08]);
  k.box(beam, [w, 0.14, 0.14], [0, 0.07, -back + 0.07]);
  for (const s of [-1, 1]) {
    k.box(dark, [0.08, waist, depth], [s * (w / 2 - 0.04), waist / 2, -back + depth / 2], { ao: 0.3, cells: true });
    k.box(beam, [0.16, 0.1, depth], [s * (w / 2 - 0.08), waist + 0.03, -back + depth / 2]);
    k.box(beam, [0.3, h, 0.3], [s * (w / 2 - 0.15), h / 2, -back + 0.15], { ao: 0.1 });
    for (let z = 3; z < depth; z += 3) k.box(beam, [0.2, h, 0.28], [s * (w / 2 - 0.1), h / 2, -back + z], { ao: 0.1 });
  }
  k.box(beam, [w, 0.3, 0.26], [0, h - 0.15, -back + 0.13]);
  for (let z = 1.6; z < depth; z += 1.6) k.box(beam, [w, 0.26, 0.28], [0, h - 0.13, -back + z], { ao: 0.1 });
  if (shelf != null) {
    k.box(LOOKS.darkPlank(), [2.9, 0.08, 0.36], [0, shelf, -back + 0.2]);
    for (const x of [-1.2, 0, 1.2]) k.box(beam, [0.1, 0.22, 0.26], [x, shelf - 0.14, -back + 0.14]);
    [-1.3, -1.08, -0.84, 0.22, 0.44, 0.68, 1.24].forEach((x, i) => bottle(k, [x, shelf + 0.04, -back + 0.2], GLASS[i % GLASS.length], 0.95 + 0.2 * ((i * 7) % 3) / 2));
    [-0.5, -0.2, 0.96].forEach((x) => mug(k, [x, shelf + 0.04, -back + 0.2], 0.95, false));
  }
  for (const [x, z, stacked] of barrels) {
    barrel(k, [x, 0, z]);
    if (stacked) barrel(k, [x, 0.95, z], 0.8, 0.3);
  }
  const glassAt = lamps.map((l) => lantern(k, lit, [l.x, l.y ?? h - 0.26, l.z], l.drop ?? 0.5, l.s ?? 1.1));
  dress?.(k, lit);
  k.bake(roomLight(at, { w, h }, glassAt.map((g) => ({ at: g, reach: 6.5 })), { base: 0.6, corner: 0.55, gain: 1 }));
  const mesh = k.mesh(), glass = lit.mesh({ lit: false });
  for (const m of [mesh, glass]) { m.position.set(anchor.x, anchor.y, anchor.z); stage.group.add(m); }
  const glows = new Glows(stage.group, glassAt.length, stage.camera);
  const world = glassAt.map((g) => g.clone().add(new THREE.Vector3(anchor.x, anchor.y, anchor.z)));
  // The lanterns' light breathes a little; the game's update calls this with its clock.
  const glow = (t) => world.forEach((p, i) => glows.set(i, p, 2.3 + 0.08 * Math.sin(t * 7 + i * 2), 0xffa552, 0.42 + 0.04 * Math.sin(t * 11 + i)));
  glow(0);
  return { mesh, glow, light: { at: world[0].clone().add(new THREE.Vector3(0, -0.1, 0.5)), color: 0xffb468, intensity: 1.7, distance: 11, flicker: 0.05 } };
}
