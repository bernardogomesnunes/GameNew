import * as THREE from 'three';

/**
 * MINI-16: the tavern room every tavern game is played in, a cut-away corner of
 * plank walls, a floor, two barrels and a lantern, set above the tavern's roof
 * so the walls of the real building never stand between the camera and the
 * game. Shared by darts, skittles and dice: same wood, same light, same fog
 * (backdrop `ember`), 8 meshes and 4 materials.
 */
export const ROOM = { w: 9, d: 7, h: 5 };

/** Where the room stands: the middle of the tavern's region, 8 blocks above its top. */
export function roomAnchor(structure) {
  const r = structure.region;
  return { x: (r.minX + r.maxX + 1) / 2, y: r.maxY + 8, z: (r.minZ + r.maxZ + 1) / 2 };
}

const COLORS = { floor: 0x8a5a33, wall: 0x5a3a24, barrel: 0x7a4a26, hoop: 0x2d2a28, lantern: 0xffd27a };

/**
 * Builds the room into `stage.group` with its floor top at `anchor.y` and the
 * back wall at `anchor.z - back`. Returns the point light the module hands the
 * shell as `pointLight` (above the middle of the room).
 */
export function buildRoom(stage, anchor, { back = 1.6, depth = ROOM.d } = {}) {
  const { w, h } = ROOM, d = depth;
  const mats = Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, k === 'lantern' ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })]));
  const box = (m, sx, sy, sz, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mats[m]);
    mesh.position.set(anchor.x + x, anchor.y + y, anchor.z + z);
    stage.group.add(mesh);
    return mesh;
  };
  box('floor', w, 0.3, d, 0, -0.15, d / 2 - back);
  box('wall', w, h, 0.3, 0, h / 2, -back - 0.15);
  box('wall', 0.3, h, d, -w / 2 - 0.15, h / 2, d / 2 - back);
  box('wall', 0.3, h, d, w / 2 + 0.15, h / 2, d / 2 - back);
  const barrelGeo = new THREE.CylinderGeometry(0.34, 0.3, 0.8, 10), hoopGeo = new THREE.CylinderGeometry(0.355, 0.355, 0.07, 10);
  for (const x of [-w / 2 + 0.7, w / 2 - 0.7]) {
    const b = new THREE.Mesh(barrelGeo, mats.barrel);
    b.position.set(anchor.x + x, anchor.y + 0.4, anchor.z - back + 0.6);
    const hoop = new THREE.Mesh(hoopGeo, mats.hoop);
    hoop.position.set(b.position.x, anchor.y + 0.4, b.position.z);
    stage.group.add(b, hoop);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.lantern);
  lamp.position.set(anchor.x + 1.9, anchor.y + h - 1.2, anchor.z - back + 0.5);
  stage.group.add(lamp);
  return { at: lamp.position.clone().add(new THREE.Vector3(0, -0.2, 1.2)), color: 0xffb060, intensity: 1.1, distance: 10 };
}

/** A flat (Lambert) material for a game's own pieces. */
export const lambert = (color) => new THREE.MeshLambertMaterial({ color });
