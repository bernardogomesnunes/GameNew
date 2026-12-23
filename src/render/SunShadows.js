import * as THREE from 'three';

/**
 * Shadows cast by the sun (owner, 23 December: "textures lights and overall
 * look and feel of the world ... things are not connecting well"). Without
 * them a house, a tree and a fence stand on the grass with nothing joining
 * them to it.
 *
 * The world hardly moves, so its shadow is a picture taken now and then, not
 * every frame: the depth of the blocks near you as the sun sees them, taken
 * again when you have walked a few blocks, the sun has crept on, or a block
 * changed, and never more than a few times a second. Between those a frame
 * only reads it.
 *
 * Only the chunks cast. An animal or a person would leave its shadow behind
 * between two pictures, so they stand in the shade without throwing any.
 */

/** Half the width of the ground covered, in blocks, and the picture's width in pixels, by device. */
export const SHADOW_REACH = { coarse: 44, fine: 64 };
export const SHADOW_SIZE = { coarse: 1536, fine: 2048 };
/** Walking this far, or the sun turning this much (radians), takes a new picture. */
const MOVED = 5, TURNED = 0.007;
/** The shortest time between two pictures: after a block changed, and otherwise. */
const EDIT_MS = 120, IDLE_MS = 400;
/** The sun lower than this throws no shadow: they would be longer than the picture. */
const LOWEST = 0.1;
/** Seconds of slow play before the shadows go (tooSlow). */
export const SLOW_S = 8;
/** How much of the sun a shadow takes away at most: a little always finds its way in. */
const STRENGTH = 0.86;

let patched = false;
/** Shadows fade out toward the edge of the picture; three would stop them on a line across the grass. */
function fadeEdges() {
  if (patched) return;
  patched = true;
  THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll(
    'return mix( 1.0, shadow, shadowIntensity );',
    `vec2 rim = abs( shadowCoord.xy - 0.5 ) * 2.0;
			return mix( 1.0, shadow, shadowIntensity * ( 1.0 - smoothstep( 0.72, 1.0, max( rim.x, rim.y ) ) ) );`);
}

export class SunShadows {
  constructor(renderer, scene, sun, { coarse = false } = {}) {
    fadeEdges();
    Object.assign(this, { renderer, sun });
    this.reach = coarse ? SHADOW_REACH.coarse : SHADOW_REACH.fine;
    this.size = coarse ? SHADOW_SIZE.coarse : SHADOW_SIZE.fine;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    scene.add(sun.target);
    const s = sun.shadow, r = this.reach;
    Object.assign(s.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 260 });
    s.camera.updateProjectionMatrix();
    s.mapSize.set(this.size, this.size);
    s.bias = -0.0006;
    s.normalBias = 0.05;
    s.radius = 1.6;
    s.autoUpdate = false;
    this.centre = new THREE.Vector3(Infinity, 0, 0);
    this.dir = new THREE.Vector3();
    this.took = -Infinity;
    this.changes = -1;
    this.taken = 0;
    this.enabled = false;
    this.set(true);
  }

  /** The graphics setting: off gives the world as it was, at no cost. */
  set(on) {
    if (this.enabled === !!on) return;
    this.enabled = !!on;
    this.renderer.shadowMap.enabled = this.enabled;
    this.sun.castShadow = this.enabled;
    this.took = -Infinity;
    this.centre.x = Infinity;
  }

  /** True once the game has been slow for SLOW_S seconds on end with the resolution already at its lowest (automatic quality only). */
  tooSlow(dt, quality) {
    const slow = this.enabled && quality?.enabled && quality.index === 0 && quality.frameMs > 34;
    this.slow = slow ? (this.slow ?? 0) + Math.min(dt, 0.5) : 0;
    return this.slow > SLOW_S;
  }

  /** True when the picture no longer fits where you stand, the hour or the blocks. */
  stale(eye, dir, changes, now) {
    const wait = now - this.took;
    if (changes !== this.changes) return wait >= EDIT_MS;
    if (wait < IDLE_MS) return false;
    return this.centre.distanceToSquared(eye) > MOVED * MOVED || this.dir.angleTo(dir) > TURNED;
  }

  /**
   * @param eye     where you are
   * @param dir     toward the sun, unit length
   * @param changes a number that changes when any chunk near you is built again
   */
  update(eye, dir, changes = 0, now = performance.now()) {
    const s = this.sun.shadow;
    s.intensity = this.enabled ? STRENGTH * THREE.MathUtils.smoothstep(dir.y, LOWEST, LOWEST + 0.12) : 0;
    if (!this.enabled || dir.y < LOWEST) { this.place(eye, dir); return false; }
    if (!this.stale(eye, dir, changes, now)) { this.place(this.centre, this.dir); return false; }
    this.centre.copy(eye);
    this.dir.copy(dir);
    this.changes = changes;
    this.took = now;
    this.taken++;
    this.place(this.centre, this.dir);
    s.needsUpdate = true;
    this.renderer.shadowMap.needsUpdate = true;
    return true;
  }

  /**
   * Puts the sun over `at`. While a picture is in use the sun stays where it
   * was taken from: the shadow is looked up with the light's own place.
   */
  place(at, dir) {
    this.sun.target.position.copy(at);
    this.sun.position.copy(at).addScaledVector(dir, 130);
    this.sun.target.updateMatrixWorld();
  }
}
