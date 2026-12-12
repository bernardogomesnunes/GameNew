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

/** Distance at which a sphere of radius `r` fits both fields of view with a 10% margin. */
export function fitDistance(camera, r, { w, h }, barPx) {
  const half = THREE.MathUtils.degToRad(camera.fov) / 2;
  const u = Math.max(1, h - barPx);
  const fovU = 2 * Math.atan(Math.tan(half) * (u / h));
  const fovH = 2 * Math.atan(Math.tan(half) * (w / h));
  return (r / Math.sin(Math.min(fovU, fovH) / 2)) * 1.1;
}

/**
 * Puts `camera` on the line from the box centre along `dir` (default up 25
 * degrees from the player's side) at the fitting distance, looking at the
 * centre, and lifts the picture by half the bar with a view offset so the
 * subject centres in the space above the bar. `clearFrame` undoes the offset.
 * Returns the distance.
 */
export function frameSubject(camera, box, viewport, barPx, dir = DEFAULT_DIR) {
  const { w, h } = viewport;
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const d = fitDistance(camera, sphere.radius, viewport, barPx);
  camera.aspect = w / h;
  camera.position.copy(sphere.center).addScaledVector(dir.clone().normalize(), d);
  camera.lookAt(sphere.center);
  camera.setViewOffset(w, h, 0, barPx / 2, w, h);
  camera.updateMatrixWorld(true);
  return d;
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
 * One hemisphere light and one directional light from camera left and up,
 * added to `stage.group`. The world's day and night light is left alone.
 * `extra` adds a point light (mine, tavern) at `extra.at`.
 */
export function lightRig(stage, { extra = null } = {}) {
  const { group, camera } = stage;
  const lights = [new THREE.HemisphereLight(0xfff4e0, 0x4a3d30, 0.9), new THREE.DirectionalLight(0xffffff, 0.8)];
  const sun = lights[1];
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  sun.position.copy(camera.position).addScaledVector(right, -4).addScaledVector(up, 5);
  sun.target.position.copy(stage.center ?? new THREE.Vector3());
  group.add(sun.target);
  if (extra) {
    const p = new THREE.PointLight(extra.color ?? 0xffb060, extra.intensity ?? 1.2, extra.distance ?? 8);
    p.position.copy(extra.at);
    lights.push(p);
  }
  for (const l of lights) group.add(l);
  return lights;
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
