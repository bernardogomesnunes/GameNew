import { isSpyglass } from '../config/blocks.js';
import { PLACE_NAMES } from '../world/landmarks.js';
import { sightsFrom } from '../world/sights.js';
import { SightView } from '../render/SightView.js';
import { SpyglassUI } from '../ui/Spyglass.js';
import { wayTo } from './GameTremor.js';
import { lessMotion } from './GameFight.js';

/**
 * Looking through a spyglass (LAUNCH-40). The land past your border is closed
 * until Age 10, and this is the first look at what is out there: from Age 4
 * you see the cities, camps and nests round you, and hold one in the middle to
 * put it on your map. It does not count as found: that takes walking there.
 */

/** How much of your view the glass keeps, in degrees up and down: wide, then close. */
export const GLASS_FOV = [20, 7];
/** Seconds a place is held in the middle before it is on your map. */
export const HOLD_SECONDS = 0.9;
/** The glass sees this share of the way to where the land fades out. */
const REACH = 0.88;
/** Nothing nearer than this shows in the glass: the rail, the roof and the trees round the tower are too close to see. */
const CLEAR_FROM = 44;
/** Seconds the first line says which button does what. */
const TIP_SECONDS = 4, SAID_SECONDS = 4;
/** Move this far and you have left it. */
const LEFT = 0.6;
const lower = (name) => name[0].toLowerCase() + name.slice(1);
export const sightName = (kind) => (kind === 'sky_plains' ? 'The Sky Plains' : PLACE_NAMES[kind] ?? kind);

export function lookThrough(hit) {
  if (this.glass || !this.world?.gen) return;
  const p = this.player.position;
  this.sightView ??= new SightView(this.scene);
  this.spyglassUI ??= new SpyglassUI(this.uiRoot);
  this.glass = { x: hit.x, y: hit.y, z: hit.z, at: { x: p.x, y: p.y, z: p.z }, zoom: 0, view: this.player.view, held: null, heldFor: 0, sights: null, open: 0, near: this.camera.near, said: null, saidFor: 0 };
  this.player.view = 'first';
  this.digTarget = null;
  this.breaking = this.placing = false;
  this.spyglassUI.open();
  this.ui.setActionLabels('Zoom', 'Let go');
  this.sound?.click?.();
}

export function putGlassAway() {
  const g = this.glass;
  if (!g) return;
  this.glass = null;
  this.player.view = g.view;
  this.player.lookScale = 1;
  this.camera.near = g.near;
  this.camera.fov = 0; // so setZoom has the picture worked out again
  this.setZoom(1);
  this.scene.fog.near = this.horizon * 0.35;
  this.spyglassUI?.close();
  this.sightView?.clear();
  this.ui?.setActionLabels(...this.ui.defaultActionLabels());
}

export function zoomGlass() {
  if (this.glass) this.glass.zoom = (this.glass.zoom + 1) % GLASS_FOV.length;
}

/** Each frame at the glass. `dt` in seconds. */
export function tickGlass(dt) {
  const g = this.glass;
  if (!g) return;
  const p = this.player.position;
  if (!this.isPlaying || this.sleeping || !isSpyglass(this.world.getBlock(g.x, g.y, g.z))
    || Math.hypot(p.x - g.at.x, p.y - g.at.y, p.z - g.at.z) > LEFT) return void this.putGlassAway();
  // In smoothly, or at once where the player asked for less motion.
  const want = GLASS_FOV[g.zoom], now = this.camera.fov;
  const fov = lessMotion() || Math.abs(want - now) < 0.05 ? want : now + (want - now) * (1 - Math.exp(-9 * dt));
  this.camera.near = CLEAR_FROM;
  this.camera.fov = 0;
  this.setZoom(fov / (this.controls?.fov ?? 75));
  this.player.lookScale = fov / (this.controls?.fov ?? 75);
  // The far land is hazed from a third of the way out. Through the glass it is clear for most of it.
  this.scene.fog.near = this.horizon * 0.72;

  const eye = this.player.eyePosition();
  g.sights ??= sightsFrom(this.world.gen, eye, this.horizon * REACH);
  this.sightView.update(g.sights, this.renderDistance - 40);

  const d = this.duilt, look = this.player.lookDirection();
  const on = d?.sightedKeys?.() ?? new Set(), key = (s) => `${s.kind}@${s.x},${s.z}`;
  // What is in the middle: the place nearest the line you look along.
  let best = null, off = Math.max(1.1, fov * 0.13) * Math.PI / 180;
  for (const s of g.sights) {
    const x = s.x - eye.x, y = (s.y + s.top) / 2 - eye.y, z = s.z - eye.z, far = Math.hypot(x, y, z);
    const a = Math.acos(Math.min(1, (x * look.x + y * look.y + z * look.z) / far)) - Math.atan(s.place.half * 0.6 / far);
    if (a < off) { off = a; best = s; }
  }
  if (best !== g.held) { g.held = best; g.heldFor = 0; }
  if (best && d && !on.has(key(best))) {
    g.heldFor += dt;
    if (g.heldFor >= HOLD_SECONDS && d.sight(best)) {
      on.add(key(best));
      // Said in the glass: a message over the picture would cover the place itself.
      g.said = `You sighted ${lower(sightName(best.kind))}, ${Math.round(best.far)} blocks to the ${wayTo(best.x - eye.x, best.z - eye.z)}. It's on your map now.`;
      g.saidFor = SAID_SECONDS;
      this.sound?.chime();
    }
  }
  const marks = g.sights.map((s) => ({
    x: s.x + 0.5, y: s.top + 2, z: s.z + 0.5, far: s.far, name: sightName(s.kind), known: on.has(key(s)), held: s === g.held ? g.heldFor / HOLD_SECONDS : 0,
  }));
  this.camera.updateMatrixWorld();
  const left = g.sights.filter((s) => !on.has(key(s))).length;
  g.open += dt;
  g.saidFor -= dt;
  const line = g.saidFor > 0 ? g.said
    : g.open < TIP_SECONDS && g.sights.length ? (this.ui.isTouch ? 'Tap to zoom. Move to stop looking.' : 'Click to zoom. Right click to stop looking.')
    : !g.sights.length ? 'Hills all round. Stand higher to see further.'
    : left ? `Look at a place to put it on your map · ${left} left` : 'Every place in sight is on your map';
  this.spyglassUI.update(marks, this.camera, line);
}
