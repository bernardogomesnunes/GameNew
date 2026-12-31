import * as THREE from 'three';

/** MINI-11: framing, light and backdrop shared by every building game (spec section 1). */

/** Margin kept between the subject and the screen edge, in pixels. */
export const FRAME_MARGIN = 16;
/** Camera direction when a module gives none: up 25 degrees, from the player's side (+z). */
export const DEFAULT_DIR = new THREE.Vector3(0, Math.sin(Math.PI / 7.2), Math.cos(Math.PI / 7.2));

/** Fog colour per backdrop name. */
export const BACKDROPS = {
  leaf: 0x9cb88a,
  dust: 0xc9b79a,
  deep: 0x231a14,
  candle: 0x5a4a6a,
  ember: 0x6a3e22,
};

/** Pixels kept between the subject and the edges when the camera is placed (a little over FRAME_MARGIN). */
const FIT_MARGIN = 20;

/** Where the box's corners land on a `w` x `h` screen, with no view offset: { minX, maxX, minY, maxY } in pixels, or null when a corner is behind the camera. */
function spread(camera, box, d, center, dir, { w, h }) {
  camera.position.copy(center).addScaledVector(dir, d);
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  const p = new THREE.Vector3(), tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), out = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    p.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    if (p.z > -0.3) return null;
    const k = h / 2 / tanV / -p.z, sx = w / 2 + p.x * k, sy = h / 2 - p.y * k;
    out.minX = Math.min(out.minX, sx); out.maxX = Math.max(out.maxX, sx);
    out.minY = Math.min(out.minY, sy); out.maxY = Math.max(out.maxY, sy);
  }
  return out;
}

/**
 * Puts `camera` on the line from the box centre along `dir` (default up 25
 * degrees from the player's side), as close as keeps all 8 corners of the box
 * inside the space above the bar, looking at the centre, and slides the picture
 * with a view offset so the box sits in the middle of that space. Fitting the
 * corners and not a sphere round them is what fills a phone's width with a wide,
 * flat subject. `clearFrame` undoes the offset. Returns the distance.
 */
export function frameSubject(camera, box, viewport, barPx, dir = DEFAULT_DIR) {
  const { w, h } = viewport;
  const center = box.getCenter(new THREE.Vector3()), to = dir.clone().normalize();
  const roomX = Math.max(1, w - 2 * FIT_MARGIN), roomY = Math.max(1, h - barPx - 2 * FIT_MARGIN);
  camera.aspect = w / h;
  const fits = (d) => { const s = spread(camera, box, d, center, to, viewport); return !!s && s.maxX - s.minX <= roomX && s.maxY - s.minY <= roomY; };
  let near = 0.5, far = 4;
  while (!fits(far) && far < 200) { near = far; far *= 1.6; }
  for (let i = 0; i < 22; i++) { const mid = (near + far) / 2; if (fits(mid)) far = mid; else near = mid; }
  const s = spread(camera, box, far, center, to, viewport);
  camera.setViewOffset(w, h, (s.minX + s.maxX) / 2 - w / 2, (s.minY + s.maxY) / 2 - (h - barPx) / 2, w, h);
  camera.updateMatrixWorld(true);
  return far;
}

export const clearFrame = (camera) => camera.clearViewOffset();

/** The box's 8 corners as pixel coordinates in a `w` x `h` screen, as the framed camera shows them. */
export function projectBox(camera, box, { w, h }) {
  camera.updateMatrixWorld(true);
  const out = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const p = new THREE.Vector3(x, y, z).project(camera);
    out.push({ x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h });
  }
  return out;
}

/** Whether every corner of `box` lies inside the usable area, `FRAME_MARGIN` from each edge and above the bar. */
export function fitsScreen(camera, box, viewport, barPx) {
  const { w, h } = viewport;
  return projectBox(camera, box, viewport).every((p) => p.x >= FRAME_MARGIN && p.x <= w - FRAME_MARGIN && p.y >= FRAME_MARGIN && p.y <= h - barPx - FRAME_MARGIN);
}

/**
 * How a scene is lit: a fill from above and below, and a key from the camera's
 * left. `day` adds to the world's own light only what the hour lacks: at noon a
 * touch, at midnight enough to work by. A closed set (BuildingGame) is drawn
 * without the world and its sun, so its mood is all the light there is but for
 * its lantern: `tavern` warm, `fair` warm and bright, `mine` dark, `chapel` dusk.
 */
export const MOODS = {
  day: { fill: [0xfff4e0, 0x6a5a48, 0.9], key: [0xfff1da, 0.8] },
  tavern: { fill: [0xfff0dc, 0x8a6448, 1.75], key: [0xffe6c4, 1.35] },
  mine: { fill: [0xc6c0e0, 0x51465a, 0.95], key: [0xffdcb0, 0.8] },
  fair: { fill: [0xfff4e2, 0x9a7656, 1.85], key: [0xffeed2, 1.3] },
  chapel: { fill: [0xc3bdf5, 0x5a5078, 1.2], key: [0xffe6c4, 0.8] },
};
/** The world's light at noon (ambient, sun and hemisphere, render/DayCycle.js), which the `day` mood measures against. */
const NOON = 3.42;

/**
 * One hemisphere light and one directional light from camera left and up,
 * added to `stage.group`, as `mood` (MOODS) says. `extra` adds a point light
 * (mine, tavern) at `extra.at`.
 */
export function lightRig(stage, { extra = null, mood = 'day' } = {}) {
  const { group, camera, scene } = stage;
  const m = MOODS[mood] ?? MOODS.day;
  const lit = m !== MOODS.day || !scene ? 0 : scene.children.reduce((n, l) => n + (l.isLight ? l.intensity : 0), 0) / NOON;
  const k = 1 - 0.75 * Math.min(1, lit);
  const lights = [new THREE.HemisphereLight(m.fill[0], m.fill[1], m.fill[2] * k), new THREE.DirectionalLight(m.key[0], m.key[1] * k)];
  const sun = lights[1];
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  sun.position.copy(camera.position).addScaledVector(right, -4).addScaledVector(up, 5);
  sun.target.position.copy(stage.center ?? new THREE.Vector3());
  group.add(sun.target);
  if (extra) {
    const p = new THREE.PointLight(extra.color ?? 0xffb060, extra.intensity ?? 1.2, extra.distance ?? 8, extra.decay ?? 1);
    p.position.copy(extra.at);
    lights.push(p);
  }
  for (const l of lights) group.add(l);
  return lights;
}

/**
 * The world's blocks standing between the camera and the box: what the shell
 * hides so a roof, a pillar or a hedge never covers the game. Lines run from the
 * camera to a grid of points over the box; cells inside the box are left alone.
 */
export function sightCells(world, camera, box, { steps = 6, from = camera.position } = {}) {
  const found = new Map(), end = new THREE.Vector3(), dir = new THREE.Vector3(), p = new THREE.Vector3();
  const size = box.getSize(new THREE.Vector3()), keep = box.clone().expandByScalar(-0.01);
  for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps; j++) for (let k = 0; k <= 1; k++) {
    // A little inside the box, so a line to its edge never grazes the blocks beside it.
    end.set(box.min.x + 0.06 + ((size.x - 0.12) * i) / steps, box.min.y + 0.06 + ((size.y - 0.12) * j) / steps, box.min.z + 0.06 + (size.z - 0.12) * k);
    dir.copy(end).sub(from);
    const len = dir.length();
    dir.divideScalar(len);
    for (let t = 0.2; t < len - 0.1; t += 0.3) {
      p.copy(from).addScaledVector(dir, t);
      if (keep.containsPoint(p)) break;
      const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z), key = `${x},${y},${z}`;
      if (found.has(key)) continue;
      found.set(key, world.getBlock(x, y, z) ? { x, y, z } : null);
    }
  }
  return [...found.values()].filter(Boolean);
}

/**
 * Near fog in the building's colour: starts 6 blocks past the subject, ends
 * 14. Returns a function that puts the scene's earlier fog back.
 */
export function backdrop(scene, name, distance = 0) {
  const before = scene.fog;
  const color = BACKDROPS[name];
  if (color != null) scene.fog = new THREE.Fog(color, distance + 6, distance + 14);
  return () => { scene.fog = before; };
}

/** Disposes every geometry and material (and its textures) under `root`, then detaches it. */
export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose?.();
    for (const m of [o.material].flat()) {
      if (!m) continue;
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose?.();
    }
  });
  root.removeFromParent();
}
