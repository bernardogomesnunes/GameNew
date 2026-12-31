import * as THREE from 'three';
import { MOBS_BY_ID } from '../config/mobs.js';
import { wantedBeast } from '../config/board.js';
import { modelKit, Crowds } from './Models.js';
import { GAITS, beastPose, dinoPose, makePose, put } from './mobGaits.js';
import { deathPose, hurtFlash } from '../world/mobDeath.js';
import { PoofView } from './PoofView.js';

/**
 * The animals, drawn: a body, a head and four legs each, out of one unit
 * cube scaled per part — so every species shares three instanced meshes and
 * the whole lot is three draw calls, the same bargain SettlerView makes.
 *
 * The legs swing while an animal walks, its head drops while it grazes, it
 * flashes red when hit and tips over when it dies.
 */

const MAX = 48;
/** The most details any one animal has. */
const DETAIL_CAP = 22;
const EYE = 0x1e1a1c, EYE_WHITE = 0xf4f1ea, HORN = 0xd8cdb4, PINK = 0xe79a96;
const WOOL = 0xf7f4ee, WOOL_SHADE = 0xe6e0d2, PATCH = 0xf2ece4;

/**
 * What each animal has besides a body, a head and legs: [x, y, z, sx, sy,
 * sz, colour, tilt, onHead]. On the head, positions are from its middle
 * (+z its front); on the body, from the body's middle (+z the front, -z the
 * tail end). Sizes are in the head's (or body's) own units — see featuresOf.
 */
const FEATURES = {
  deer: (s) => [ears(s, 0.3, 0.45), antler(s, -1), antler(s, 1), tail(s, 0.12, 0.2, 0xf2ede4), snout(s, 0.45, 0.35, s.headColour)],
  rabbit: (s) => [[-0.18, 0.6, -0.05, 0.14, 0.8, 0.1, s.headColour, -0.2, true], [0.18, 0.6, -0.05, 0.14, 0.8, 0.1, s.headColour, -0.2, true], tail(s, 0.3, 0.3, 0xffffff), snout(s, 0.4, 0.3, PINK)],
  boar: (s) => [ears(s, 0.25, 0.25), snout(s, 0.55, 0.45, 0x4a3a30), tusk(s, -1), tusk(s, 1), tail(s, 0.08, 0.35, s.colour)],
  goat: (s) => [horn(s, -1), horn(s, 1), [0, -0.55, 0.35, 0.18, 0.35, 0.12, 0xcfc8ba, 0, true], ears(s, 0.3, 0.2), tail(s, 0.1, 0.18, s.colour)],
  // Lumpy wool, in two whites, over a dark face (the look revamp, section 5).
  sheep: (s) => [[-0.55, 0.15, 0, 0.3, 0.14, 0.18, s.headColour, 0, true], [0.55, 0.15, 0, 0.3, 0.14, 0.18, s.headColour, 0, true], tail(s, 0.14, 0.2, s.colour),
    [-0.3, 0.42, 0.22, 0.42, 0.32, 0.36, WOOL, 0, false], [0.3, 0.42, -0.2, 0.42, 0.32, 0.36, WOOL_SHADE, 0, false],
    [0.3, 0.38, 0.26, 0.36, 0.28, 0.3, WOOL_SHADE, 0, false], [-0.3, 0.38, -0.26, 0.36, 0.28, 0.3, WOOL, 0, false],
    [0, 0.5, 0, 0.5, 0.26, 0.42, WOOL, 0, false], [0, 0.32, 0.46, 0.6, 0.4, 0.14, WOOL_SHADE, 0, false]],
  // Patches on its sides and back, and an udder.
  cow: (s) => [horn(s, -1, 0.5), horn(s, 1, 0.5), ears(s, 0.25, 0.2), snout(s, 0.6, 0.4, PINK), tail(s, 0.06, 0.7, s.colour), [0, -0.25, -0.5, 0.12, 0.18, 0.12, 0x3a2a20, 0, false],
    [0.505, 0.08, 0.18, 0.03, 0.5, 0.32, PATCH, 0, false], [-0.505, -0.05, -0.22, 0.03, 0.44, 0.28, PATCH, 0, false],
    [0.12, 0.505, -0.12, 0.4, 0.03, 0.3, PATCH, 0, false], [0, -0.56, -0.24, 0.32, 0.14, 0.2, PINK, 0, false]],
  // A snout with nostrils.
  pig: (s) => [ears(s, 0.3, 0.22), snout(s, 0.5, 0.4, 0xd88a84), tail(s, 0.1, 0.16, s.colour),
    [-0.1, -0.15, 0.685, 0.08, 0.1, 0.03, 0x8a4a48, 0, true], [0.1, -0.15, 0.685, 0.08, 0.1, 0.03, 0x8a4a48, 0, true]],
  // Comb and wattle, a beak, a tail, and wings.
  // The dinosaurs (config/mobs.js): a raptor's long stiff tail, a crest and
  // claws; a triceratops' frill and three horns; a long-neck's tail.
  raptor: (s) => [[0, 0.1, -1.0, 0.45, 0.35, 1.0, s.colour, 0.08, false], [0, 0.55, -0.05, 0.12, 0.35, 0.5, 0xb84a2a, 0, true],
    snout(s, 0.55, 0.38, s.headColour), [-0.45, -0.35, 0.35, 0.15, 0.28, 0.12, s.legColour, 0.6, false], [0.45, -0.35, 0.35, 0.15, 0.28, 0.12, s.legColour, 0.6, false]],
  trike: (s) => [[0, 0.55, -0.45, 1.5, 1.1, 0.14, 0xb59a6a, -0.25, true], horn(s, -1, 0.9), horn(s, 1, 0.9),
    [0, -0.05, 0.62, 0.14, 0.45, 0.14, HORN, 1.0, true], snout(s, 0.5, 0.4, 0x8a7a5a), tail(s, 0.22, 0.9, s.colour)],
  // Spines down its back, a gold crown, a long tail.
  basilisk: (s) => [[0, 0.1, -0.95, 0.4, 0.45, 0.9, s.colour, 0.06, false],
    [0, 0.62, 0.3, 0.12, 0.3, 0.08, 0x9a8a3a, 0, false], [0, 0.62, 0.05, 0.12, 0.36, 0.08, 0x9a8a3a, 0, false], [0, 0.62, -0.2, 0.12, 0.3, 0.08, 0x9a8a3a, 0, false],
    [-0.3, 0.6, -0.05, 0.14, 0.45, 0.14, 0xe0b440, -0.3, true], [0.3, 0.6, -0.05, 0.14, 0.45, 0.14, 0xe0b440, -0.3, true], [0, 0.68, -0.1, 0.14, 0.55, 0.14, 0xe0b440, -0.2, true],
    snout(s, 0.6, 0.4, s.headColour)],
  longneck: (s) => [[0, 0.05, -0.85, 0.22, 0.2, 0.9, s.colour, 0.12, false], snout(s, 0.55, 0.4, s.headColour)],
  chicken: (s) => [[0, -0.05, 0.6, 0.3, 0.2, 0.35, 0xe0a64a, 0, true], [0, 0.6, 0.05, 0.12, 0.3, 0.45, 0xd23a2a, 0, true], [0, -0.35, 0.45, 0.12, 0.25, 0.12, 0xd23a2a, 0, true], [0, 0.35, -0.55, 0.6, 0.7, 0.35, s.colour, -0.5, false],
    [-0.53, 0.05, -0.05, 0.1, 0.62, 0.72, 0xe8e2d6, 0, false], [0.53, 0.05, -0.05, 0.1, 0.62, 0.72, 0xe8e2d6, 0, false]],
};
const ears = (s, size, up) => [[-0.42, up, -0.1, size, size, 0.1, s.headColour], [0.42, up, -0.1, size, size, 0.1, s.headColour]].map((e) => [...e, 0, true]);
const antler = (s, side) => [side * 0.28, 0.85, -0.1, 0.08, 0.9, 0.08, 0x8a6a4a, -0.35, true];
const horn = (s, side, len = 0.7) => [side * 0.25, 0.6, -0.15, 0.12, len, 0.12, HORN, -0.7, true];
const tusk = (s, side) => [side * 0.22, -0.2, 0.75, 0.08, 0.22, 0.08, 0xf2ede4, 0.3, true];
const snout = (s, w, h, colour) => [0, -0.15, 0.55, w, h, 0.25, colour, 0, true];
const tail = (s, w, len, colour) => [0, 0.25, -0.5, w, len, w, colour, -0.6, false];

/** An animal's details, scaled to it: on the head in head units, on the body in body units. */
function featuresOf(spec, m) {
  const list = (FEATURES[spec.id] ?? (() => []))(spec);
  const hd = spec.head, { w, h, l } = spec.body;
  const out = [];
  // Rounder (the look revamp, section 5): a second box on the body and on the
  // head, narrower and taller, takes the corners off the silhouette.
  out.push([0, 0, 0, w * 0.86, h * 1.12, l * 0.9, spec.colour, 0, false]);
  out.push([0, 0, 0, hd * 0.84, hd * 1.1, hd * 0.86, spec.headColour, 0, true]);
  // Eyes, on every one: either side of the head, towards the front — a dark
  // pupil on a white.
  for (const side of [-1, 1]) {
    out.push([side * hd * 0.5, hd * 0.12, hd * 0.2, hd * 0.06, hd * 0.18, hd * 0.2, EYE_WHITE, 0, true]);
    out.push([side * hd * 0.52, hd * 0.11, hd * 0.24, hd * 0.06, hd * 0.12, hd * 0.11, EYE, 0, true]);
  }
  for (const [x, y, z, sx, sy, sz, colour, tilt, onHead] of list) {
    out.push(onHead
      ? [x * hd, y * hd, z * hd, sx * hd, sy * hd, sz * hd, colour, tilt, true]
      : [x * w, y * h, z * l, sx * w, sy * h, sz * l, colour, tilt, false]);
  }
  return out;
}
const HURT_COLOUR = new THREE.Color(0xd9534f);
const ICE_COLOUR = new THREE.Color(0x9fe6ff), EMBER_COLOUR = new THREE.Color(0xff7a3a);
/** Where the legs stand, [x side, z side, which way it swings]: four at the corners, or a bird's two. */
const CORNER_LEGS = [[-1, -1, 1], [1, 1, 1], [1, -1, -1], [-1, 1, -1]];
const BIRD_LEGS = [[-1, 0, 1], [1, 0, -1], null, null];
const NO_LEG = new THREE.Matrix4().makeScale(0, 0, 0);
/**
 * A dragon's wings, neck, jaw and tail (tools/mobs/dragons.py's bones). In
 * the air its wings beat (slower for the big one), the tips trailing the arm
 * so the stroke ripples out to them; climbing it beats harder, sinking it
 * holds them out in a glide. Its tail waves up and down behind it, each part
 * after the one before, and its neck rolls with the beat. On the ground the
 * wings fold back along its sides and it walks, the tail swinging side to
 * side. Now and then it opens its jaw in a roar.
 */
/** Models built with a jointed neck, jaw and three-part tail (tools/mobs/dinos.py). */
const CHAINED = new Set(['raptor', 'trike', 'longneck']);

export { dinoPose };

export function dragonPose(pose, m, now, phase, look, nod) {
  const big = m.type === 'elder_dragon';
  const air = m.airborne && m.dying <= 0;
  const t = now + phase;
  if (air) {
    const climb = m.climb ?? 0;
    const glide = climb < -1.5 ? 1 : 0;
    const rate = (big ? 3.2 : 4.6) * (climb > 1 ? 1.25 : 1);
    const beat = Math.sin(t * rate);
    const amp = (big ? 0.62 : 0.75) * (1 - glide * 0.85);
    const arm = beat * amp + glide * 0.12;
    const tip = Math.sin(t * rate - 0.9) * amp * 0.75 + glide * 0.08;
    pose.wing_r = [0, 0, arm];
    pose.wing_l = [0, 0, -arm];
    pose.wingtip_r = [0, 0, tip];
    pose.wingtip_l = [0, 0, -tip];
    for (let i = 0; i < 3; i++) pose[`tail${i}`] = [Math.sin(t * rate * 0.5 - i * 0.8) * 0.12, Math.sin(t * 0.7 - i * 0.6) * 0.08, 0];
    pose.neck0 = [-0.15 + Math.sin(t * rate - 1.4) * 0.05, look * 0.4, 0];
    pose.neck1 = [0.25 + Math.sin(t * rate - 1.8) * 0.05, look * 0.4, 0];
    pose.head = [-0.1, look * 0.3, 0];
    // In the air every leg is drawn up under it.
    for (const k of ['leg_fl', 'leg_fr', 'leg_bl', 'leg_br', 'leg_l', 'leg_r']) pose[k] = [-0.6, 0, 0];
  } else {
    const fold = 1.15;
    pose.wing_r = [0, -fold, -0.45];
    pose.wing_l = [0, fold, 0.45];
    pose.wingtip_r = [0, -2.2, 0.3];
    pose.wingtip_l = [0, 2.2, -0.3];
    const sway = Math.sin((m.stride ?? 0) * 1.6 + t * 0.6);
    for (let i = 0; i < 3; i++) pose[`tail${i}`] = [0.05, Math.sin(t * 0.9 - i * 0.7) * 0.18 + sway * 0.1, 0];
    pose.neck0 = [nod, look * 0.5, 0];
    pose.neck1 = [nod * 0.5, look * 0.5, 0];
    pose.head = [nod, look * 0.4, 0];
  }
  // A roar now and then: the jaw drops for a second every ten or so.
  const roar = Math.max(0, Math.sin(t * 0.55) - 0.92) / 0.08;
  // Breathing fire (IMP-47), its mouth is wide open for as long as the fire lasts.
  pose.jaw = [m.breathing > 0 ? 0.6 : Math.min(1, roar) * 0.55, 0, 0];
}

/**
 * Which model draws an animal: its species. The Sky Cow's is the moon_cow
 * file, cream with glowing teal runes, a blanket and a crystal floating over
 * its head. No cow on the ground is ever drawn as one (owner, 29 December).
 */
export function mobModel(m) {
  return m.type === 'sky_cow' ? 'moon_cow' : MOBS_BY_ID.get(m.type)?.like ?? m.type;
}

/** A model faces -z; an animal here faces +z. */
const TURN = new THREE.Matrix4().makeRotationY(Math.PI);
const PLAIN = [1, 1, 1];
const HURT_TINT = new THREE.Color(1, 0.22, 0.2);
const ICE_TINT = new THREE.Color(0.55, 0.85, 1), EMBER_TINT = new THREE.Color(1, 0.5, 0.2);

export class MobView {
  constructor(scene) {
    this.scene = scene;
    // Instance colour only reaches the shader with vertexColors on, and then
    // a geometry with no colour attribute renders black — see SettlerView.
    const cube = new THREE.BoxGeometry(1, 1, 1);
    cube.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cube.attributes.position.count * 3).fill(1), 3));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.bodies = new THREE.InstancedMesh(cube, mat, MAX);
    this.heads = new THREE.InstancedMesh(cube, mat, MAX);
    this.legs = new THREE.InstancedMesh(cube, mat, MAX * 4);
    // The rest of each animal (playtest, P3: "All mobs need remodelling for
    // more detailed visuals"): eyes, a snout or beak, ears, horns or antlers,
    // a tail — see FEATURES. One more instanced mesh for all of it.
    this.details = new THREE.InstancedMesh(cube, mat, MAX * DETAIL_CAP);
    for (const m of [this.bodies, this.heads, this.legs, this.details]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
    this._base = new THREE.Matrix4();
    this._part = new THREE.Matrix4();
    this._tmp = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this._one = new THREE.Quaternion();
    // Each species' model (render/Models.js), once loaded: drawn in place of
    // the boxes above.
    this.crowds = new Crowds(scene, MAX);
    this._turned = new THREE.Matrix4();
    this._tint = new THREE.Color();
    this._pose = makePose();
    this.poof = new PoofView(scene);
  }

  update(mobs) {
    const n = Math.min(mobs.length, MAX);
    const now = performance.now() / 1000;
    this.poof.update(now * 1000);
    this.bodies.count = n;
    this.heads.count = n;
    this.legs.count = n * 4;
    let d = 0;
    this.crowds.begin();
    if (!n) { this.details.count = 0; this.crowds.end(); return; }

    for (let i = 0; i < n; i++) {
      const m = mobs[i];
      const spec = MOBS_BY_ID.get(m.type);
      const { w, h, l } = spec.body;
      const leg = spec.leg, head = spec.head;
      // Give a stopped animal a little life without confusing grazing with
      // idling: grazing already has its own lowered-head pose and stays still.
      const idle = m.speed <= 0 && !m.grazing && m.dying <= 0;
      const phase = (m.id ?? i) * 2.399;
      const look = idle ? Math.sin(now * 1.15 + phase) * 0.16 : 0;
      const nod = idle ? Math.sin(now * 1.8 + phase * 1.7) * 0.035 : 0;
      // Dying (PLAY-4): topples onto its side, lies red, then shrinks into
      // the ground with a puff of dust.
      const death = deathPose(m.dying);
      const roll = death ? death.roll : 0;
      if (death?.fading && !m.poofed) {
        m.poofed = true;
        this.poof.burst(m.x, m.y, m.z, Math.max(spec.body.w, spec.body.l));
      }
      // A dragon in the air leans into its turns and tips its nose up or
      // down with its climb (Mobs.fly).
      const air = spec.flies && m.airborne && m.dying <= 0;
      this._e.set(air ? Math.max(-0.35, Math.min(0.35, -(m.climb ?? 0) * 0.06)) : 0, m.facing, roll + (air ? -(m.bank ?? 0) : 0), 'YXZ');
      this._q.setFromEuler(this._e);
      const k = death ? Math.max(0.001, death.scale) : 1;
      this._base.compose(this._v.set(m.x, m.y - (death?.sink ?? 0), m.z), this._q, this._s.set(k, k, k));

      const flash = death ? Math.max(death.flash, hurtFlash(m.hurt)) : hurtFlash(m.hurt);
      // POT-7/8: an ember glow while it burns, an icy blue while it is frozen.
      this._ice = m.frozen > 0 ? 0.6 : 0;
      this._burn = m.burning > 0 ? 0.3 + 0.25 * Math.abs(Math.sin(now * 11)) : 0;

      // A beast of the caves is drawn by LairView (AGE-7).
      if (spec.lair) {
        this.bodies.setMatrixAt(i, NO_LEG);
        this.heads.setMatrixAt(i, NO_LEG);
        for (let k = 0; k < 4; k++) this.legs.setMatrixAt(i * 4 + k, NO_LEG);
        continue;
      }

      // Its model, if that has loaded: the boxes for this one are put away.
      const kit = modelKit(mobModel(m)) ?? modelKit(m.type);
      if (kit) {
        const pose = this._pose;
        pose.lift = 0;
        if (spec.flies) {
          const swing = m.speed > 0 ? Math.sin(m.stride * (5 / Math.max(0.3, leg + 0.2))) * 0.55 : 0;
          put(pose, 'body', 0, 0, 0);
          put(pose, 'leg_fl', swing, 0, 0); put(pose, 'leg_br', swing, 0, 0); put(pose, 'leg_l', swing, 0, 0);
          put(pose, 'leg_fr', -swing, 0, 0); put(pose, 'leg_bl', -swing, 0, 0); put(pose, 'leg_r', -swing, 0, 0);
          dragonPose(pose, m, now, phase, look, nod);
        } else if (CHAINED.has(m.type)) dinoPose(pose, m, now, phase, look, nod, 0, spec);
        else if (GAITS[m.type]) {
          // Its gait, the bob of its body, its neck, ears and tail (render/mobGaits.js).
          beastPose(pose, m, spec, now, phase, look, nod);
          if (m.type === 'sky_cow') put(pose, 'crystal', 0, (now + phase) * 0.8, 0);   // over its head, turning
        }
        // The bob of a trot, the leap of a gallop or a hop: the whole animal, off the ground.
        if (pose.lift && !(m.dying > 0)) this._base.elements[13] += pose.lift;
        this._turned.multiplyMatrices(this._base, TURN);
        const wanted = spec.wanted ? wantedBeast(m.type) : null; // AGE-8
        if (wanted) this._turned.scale(this._s.setScalar(wanted.size));
        const base = flash ? this._tint.copy(HURT_TINT).lerp(this._c.set(1, 1, 1), 1 - flash) : (wanted || this._ice || this._burn ? this._tint.setRGB(...(wanted?.tint ?? PLAIN)) : null);
        if (base && this._ice) base.lerp(ICE_TINT, this._ice);
        if (base && this._burn) base.lerp(EMBER_TINT, this._burn);
        this.crowds.get(kit).add(this._turned, pose, base);
        this.bodies.setMatrixAt(i, NO_LEG);
        this.heads.setMatrixAt(i, NO_LEG);
        for (let k = 0; k < 4; k++) this.legs.setMatrixAt(i * 4 + k, NO_LEG);
        continue;
      }

      // body
      this.local(0, leg + h / 2, 0, w, h, l);
      this.bodies.setMatrixAt(i, this._part);
      this.bodies.setColorAt(i, this.tint(spec.colour, flash));

      // head: at the front, dropped to the ground while grazing — or, on a
      // neck (a long-neck's), carried up and out ahead of the body.
      const neck = spec.neck;
      const hy = m.grazing ? Math.max(head / 2, leg * 0.5) : leg + h * 0.85 + (neck?.up ?? 0) + nod;
      const hz = l / 2 + head * (m.grazing ? 0.25 : 0.3) + (neck?.out ?? 0);
      const headX = look * head * 0.3;
      this.local(headX, hy, hz, head, head, head);
      this.heads.setMatrixAt(i, this._part);
      this.heads.setColorAt(i, this.tint(spec.headColour, flash));

      // The neck, from the top of the body's front to the head.
      if (neck && d < MAX * DETAIL_CAP) {
        const by = leg + h * 0.8, bz = l / 2 * 0.75;
        const dy = hy - by, dz = hz - bz, len = Math.hypot(dy, dz);
        this._part.makeTranslation(headX * 0.6, (by + hy) / 2, (bz + hz) / 2);
        this._part.multiply(this._tmp.makeRotationX(Math.atan2(dz, dy)));
        this._part.multiply(this._tmp.makeScale(neck.w, len, neck.w));
        this._part.premultiply(this._base);
        this.details.setMatrixAt(d, this._part);
        this.details.setColorAt(d, this.tint(spec.colour, flash));
        d++;
      }
      // The details, each placed off the head (h: true) or the body.
      for (const [x, y, z, sx, sy, sz, colour, tilt, onHead] of featuresOf(spec, m)) {
        if (d >= MAX * DETAIL_CAP) break;
        const oy = onHead ? hy : leg + h / 2, oz = onHead ? hz : 0;
        this._part.makeTranslation(x + (onHead ? headX : 0), oy + y, oz + z);
        if (tilt) this._part.multiply(this._tmp.makeRotationX(tilt));
        this._part.multiply(this._tmp.makeScale(sx, sy, sz));
        this._part.premultiply(this._base);
        this.details.setMatrixAt(d, this._part);
        this.details.setColorAt(d, this.tint(colour, flash));
        d++;
      }

      // legs: pivot at the hip, diagonal pairs swinging together. Birds
      // stand on two, side by side under the middle, swinging in turn; the
      // other two slots are drawn at zero size.
      const lw = Math.max(0.06, Math.min(w, l) * 0.2);
      const swing = m.speed > 0 ? Math.sin(m.stride * (5 / Math.max(0.3, leg + 0.2))) * 0.55 : 0;
      const corners = spec.legs === 2 ? BIRD_LEGS : CORNER_LEGS;
      for (let k = 0; k < 4; k++) {
        if (!corners[k]) {
          this.legs.setMatrixAt(i * 4 + k, NO_LEG);
          continue;
        }
        const [sx, sz, dir] = corners[k];
        this._part.makeTranslation(sx * (w / 2 - lw / 2) * (spec.legs === 2 ? 0.5 : 1), leg, sz * (l / 2 - lw / 2));
        this._part.multiply(this._tmp.makeRotationX(swing * dir));
        this._part.multiply(this._tmp.makeTranslation(0, -leg / 2, 0));
        this._part.multiply(this._tmp.makeScale(lw, leg, lw));
        this._part.premultiply(this._base);
        this.legs.setMatrixAt(i * 4 + k, this._part);
        this.legs.setColorAt(i * 4 + k, this.tint(spec.legColour, flash));
      }
    }
    this.details.count = d;
    this.crowds.end();
    for (const m of [this.bodies, this.heads, this.legs, this.details]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  /** A box in the animal's own space, placed into the world by the base matrix. */
  local(x, y, z, sx, sy, sz) {
    this._part.compose(this._v.set(x, y, z), this._one, this._s.set(sx, sy, sz));
    this._part.premultiply(this._base);
  }

  tint(hex, flash) {
    this._c.setHex(hex);
    if (flash) this._c.lerp(HURT_COLOUR, flash);
    if (this._ice) this._c.lerp(ICE_COLOUR, this._ice);
    if (this._burn) this._c.lerp(EMBER_COLOUR, this._burn);
    return this._c;
  }

  setVisible(on) {
    for (const m of [this.bodies, this.heads, this.legs, this.details]) m.visible = on;
    this.crowds.setVisible(on);
    this.poof.setVisible(on);
  }
}
