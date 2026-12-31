import * as THREE from 'three';
import { SETTLERS } from '../config/settlers.js';
import { BANDS } from '../config/mood.js'; // PLAY-13
import { SKINS, HAIRS } from '../config/avatar.js';
import { WANDERERS } from '../config/wanderers.js';
import { outfitOf, JOB_OUTFITS, STALL_OUTFITS } from '../config/outfits.js';
import { modelKit, Crowds } from './Models.js';
import { makePose, makeState, posePerson, traitsOf, GEAR_BOW, ATTACK_TIME, DRAW_TIME } from './personPose.js';

/**
 * The settlers, drawn.
 *
 * A population you can only read as a number on a panel is a spreadsheet. The
 * point of them is looking up from what you are building and seeing somebody
 * walking to the quarry, so they are figures in the world — two boxes, a coat
 * colour each, facing where they are going.
 *
 * Two instanced meshes for the lot of them, because a settlement of thirty is
 * sixty draw calls done the naive way and this is a game that has to hold up
 * on a phone.
 */

export const MAX = 64;
/**
 * The small parts of a person (docs/history/plan-look-and-sound.md, section 5: "faces:
 * eyes and a mouth ... hands ... outfits that say who they are ... a weapon or
 * tool in hand"), all one instanced mesh, this many slots a person. A part
 * someone hasn't got is scaled to nothing.
 */
const SLOTS = 19;
const EYE_L = 0, EYE_R = 1, MOUTH = 2, HAND_L = 3, HAND_R = 4, BOOT_L = 5, BOOT_R = 6, BELT = 7,
  HAT = 8, HAT_EXTRA = 9, PLUME = 10, CAPE = 11, BEARD = 12, GEAR = 13, GEAR_2 = 14, EAR_L = 15, EAR_R = 16, SHIELD = 17, SHIELD_BOSS = 18;
const EYE = 0x231c22, BOOT = 0x3a2a20, BELT_LEATHER = 0x2e2620, STEEL = 0xc9ced6, WOOD = 0x6b4a2e, GOLD = 0xe8c04f;
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);
const HEAD_PARTS = new Set([EYE_L, EYE_R, MOUTH, HAT, HAT_EXTRA, PLUME, BEARD, EAR_L, EAR_R]);
const HURT_RED = new THREE.Color(0xd23a2a);   // beds run out long before this; the cap is just for the buffer
const WINDUP_GLOW = new THREE.Color(0xfff6d8);
const FROST = new THREE.Color(0x9fe6ff), EMBER = new THREE.Color(0xff7a3a), SPARK = new THREE.Color(0xffe066);

/** A model is two blocks tall; a person here is SETTLERS.build.height. */
const TURN = Math.PI;
/** VIL-1: how far, as a share of a person's height, a lying body sits above the bed's surface. */
const LIE_LIFT = 0.1;
const SETTLER_LOOKS = 6, CITIZEN_LOOKS = 4, GOBLIN_LOOKS = 3;
/** How high somebody stands: a person's height, or their kind's own (a goblin's, config/wanderers.js). */
const tallOf = (p) => (WANDERERS[p.kind]?.tall ?? SETTLERS.build.height) * (p.size ?? 1);

/**
 * Which model draws a person (render/Models.js, tools/mobs/folk.py and people.py). Their
 * kind, mostly; but among the strangers (`role` 'wanderers') a soldier or an
 * archer is the Stone Kingdom's, and settlers and citizens come in several
 * looks, one per person.
 */
/** Where a model's torso, head and right arm sit, in their bones' frames, for work clothes. */
function fitOf(kit) {
  const box = (name) => {
    const i = kit.bones.findIndex((b) => b.name === name);
    const g = kit.bones[i]?.geometry;
    if (i < 0 || !g) return null;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    return { i, minY: min.y, maxY: max.y, h: max.y - min.y, w: max.x - min.x, d: max.z - min.z, cx: (min.x + max.x) / 2, cz: (min.z + max.z) / 2 };
  };
  const body = box('body'), head = box('head'), arm = box('arm_r');
  return body && head && arm ? { body, head, arm } : null;
}

/** How long a model's legs are, as a share of a person's (0.75 of a block): shorter ones sink less in a stride. */
function legsOf(kit) {
  return kit.legs ??= (kit.bones.find((b) => b.name === 'leg_l')?.position.y ?? 0.75) / 0.75;
}

export function personModel(p, role, who = personHash(p)) {
  const k = p.kind;
  if (!k || k === 'settler') return who % SETTLER_LOOKS ? `settler_${who % SETTLER_LOOKS}` : 'settler';
  if (k === 'sky_visitor') return 'sky_king';
  if (k === 'sky_escort') return 'royal_guard';
  if (k === 'citizen' || k === 'captive') return who % CITIZEN_LOOKS ? `citizen_${who % CITIZEN_LOOKS}` : 'citizen';
  if (k === 'goblin_miner') return who % GOBLIN_LOOKS ? `goblin_miner_${who % GOBLIN_LOOKS}` : k;
  if (role === 'wanderers' && k === 'soldier') return 'warrior';
  if (role === 'wanderers' && k === 'archer') return 'stone_archer';
  return k;
}

/** A number that's the same for a person every frame — from their name, or where they began. */
function personHash(p) {
  if (p._hash != null) return p._hash;
  const key = p.name ?? p.id ?? `${Math.round(p.x)},${Math.round(p.z)}`;
  let h = 2166136261;
  for (let i = 0; i < String(key).length; i++) h = Math.imul(h ^ String(key).charCodeAt(i), 16777619);
  return (p._hash = h >>> 0);
}

// PLAY-13: bubble size and lift in blocks, and the band colours (config/mood.js).
const ASK_BUBBLE = '#f2c14e'; // VIL-2
const BUBBLE = { size: 0.8, lift: 0.55 };
const BUBBLE_BANDS = Object.fromEntries(BANDS.filter((b) => b.colour).map((b) => [b.id, b.colour]));

/** A 2 by 3 atlas of 64 px cells: a white bubble to tint, with a dark icon. Cell 0 a bowl, cell 1 a crossed hammer. */
function bubbleAtlas() {
  if (typeof document === 'undefined') {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  }
  const c = document.createElement('canvas');
  c.width = 128; c.height = 192;
  const g = c.getContext('2d');
  const bubble = (ox, oy) => {
    g.fillStyle = '#fff'; g.strokeStyle = '#2a2018'; g.lineWidth = 3;
    g.beginPath(); g.arc(ox + 32, oy + 28, 24, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(ox + 24, oy + 48); g.lineTo(ox + 32, oy + 62); g.lineTo(ox + 40, oy + 48); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(ox + 26, oy + 47); g.lineTo(ox + 38, oy + 47); g.strokeStyle = '#fff'; g.stroke();
    g.strokeStyle = '#2a2018';
  };
  // The canvas is drawn top-down; texture v runs bottom-up, so the first row of cells is the bottom third.
  const row = (r) => (2 - r) * 64;
  bubble(0, row(0)); bubble(64, row(0));
  bubble(0, row(1)); // VIL-2: a wrapped gift
  g.fillStyle = '#2a2018'; g.strokeStyle = '#2a2018'; g.lineWidth = 4; g.lineCap = 'round';
  // Bowl.
  g.beginPath(); g.moveTo(16, row(0) + 24); g.lineTo(48, row(0) + 24); g.arc(32, row(0) + 24, 16, 0, Math.PI); g.closePath(); g.fill();
  // VIL-2: gift box with a ribbon and a bow.
  { const oy = row(1);
    g.fillRect(19, oy + 22, 26, 18);
    g.strokeStyle = '#fff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(32, oy + 22); g.lineTo(32, oy + 40); g.moveTo(19, oy + 30); g.lineTo(45, oy + 30); g.stroke();
    g.beginPath(); g.arc(27, oy + 18, 5, 0, Math.PI * 2); g.arc(37, oy + 18, 5, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#2a2018'; g.lineWidth = 4; }
  // Crossed hammers.
  const ox = 64, oy = row(0);
  g.beginPath(); g.moveTo(ox + 20, oy + 40); g.lineTo(ox + 44, oy + 16); g.moveTo(ox + 44, oy + 40); g.lineTo(ox + 20, oy + 16); g.stroke();
  g.fillRect(ox + 14, oy + 10, 14, 8); g.fillRect(ox + 36, oy + 10, 14, 8);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class SettlerView {
  constructor(scene, role = 'settlers') {
    this.scene = scene;
    this.role = role;
    const { height, width } = SETTLERS.build;
    // Legs, a body, a head with hair, and two arms (playtest, P3: "people
    // ... with arms and legs that swing as they walk").
    const legH = height * 0.4, bodyH = height * 0.32, headH = height * 0.28;

    /**
     * An instanced colour only reaches the shader when the material has
     * vertexColors on — and with that on, a geometry carrying no colour
     * attribute renders black. So each box gets a plain white one for the
     * instance colour to multiply into. Without the attribute they came out
     * black silhouettes; without vertexColors, all the same grey.
     */
    const box = (w, h, d) => {
      const g = new THREE.BoxGeometry(w, h, d);
      const white = new Float32Array(g.attributes.position.count * 3).fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(white, 3));
      return g;
    };
    const mat = () => new THREE.MeshLambertMaterial({ vertexColors: true });
    this.bodies = new THREE.InstancedMesh(box(width, bodyH, width * 0.62), mat(), MAX);
    this.heads = new THREE.InstancedMesh(box(width * 0.72, headH, width * 0.72), mat(), MAX);
    this.hair = new THREE.InstancedMesh(box(width * 0.76, headH * 0.32, width * 0.76), mat(), MAX);
    // A limb is a unit box, scaled and swung per instance: two legs, two arms.
    this.limbs = new THREE.InstancedMesh(box(1, 1, 1), mat(), MAX * 4);
    // A soft shadow on the ground under each of them: what makes a figure
    // read as standing in the world rather than pasted over it.
    const shadowGeo = new THREE.CircleGeometry(width * 0.62, 14).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(shadowGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }), MAX);
    this.shadows.renderOrder = 1;
    this.parts = new THREE.InstancedMesh(box(1, 1, 1), mat(), MAX * SLOTS);
    this.meshes = [this.bodies, this.heads, this.hair, this.limbs, this.shadows, this.parts];
    for (const m of this.meshes) {
      m.frustumCulled = false;
      m.castShadow = false;
      m.count = 0;
      scene.add(m);
    }
    this.legH = legH;
    this.bodyH = bodyH;
    this.headH = headH;
    this.width = width;
    this._m = new THREE.Matrix4();
    this._t = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._pos = new THREE.Vector3();
    this._scale = new THREE.Vector3(1, 1, 1);
    this._colour = new THREE.Color();
    this._size = new THREE.Vector3();
    // Each kind's model, once loaded, drawn in place of the boxes.
    this.crowds = new Crowds(scene, MAX);
    this.makeBubbles(scene); // PLAY-13
    this._modelScale = new THREE.Vector3().setScalar(height / 2);
    this._sizeScale = new THREE.Vector3();
    this._tint = new THREE.Color();
    // One pose and one state for the lot, refilled per person (render/personPose.js).
    this._pose = makePose();
    this._state = makeState();
    this._last = null;
  }

  /** Redraws every settler where they now are. Called each frame. */
  update(people) {
    const n = Math.min(people.length, MAX);
    const now = performance.now() / 1000;
    const dt = this._last == null ? 0 : Math.min(0.1, Math.max(0, now - this._last));
    this._last = now;
    for (const m of this.meshes) m.count = m === this.limbs ? n * 4 : m === this.parts ? n * SLOTS : n;
    this.updateBubbles(people, n); // PLAY-13
    this.crowds.begin();
    if (!n) { this.crowds.end(); return; }
    const { legH, bodyH, headH, width } = this;
    const height = legH + bodyH + headH;

    for (let i = 0; i < n; i++) {
      const p = people[i];
      // Face the way they are walking, turning there over a few frames
      // (IMP-16: "natural movements"); standing still keeps the heading.
      // With no target, whoever moves them (an archer aiming) owns the heading.
      if (!p.target) p._heading = null;
      else {
        const dx = p.target.x - p.x, dz = p.target.z - p.z;
        if (dx || dz) p._heading = Math.atan2(dx, dz);
      }
      // Somebody fighting you keeps their eyes on you, whichever way they step.
      if (p.faces != null) p._heading = p.faces;
      if (p._heading != null) {
        if (p.facing == null) p.facing = p._heading;
        const turn = Math.atan2(Math.sin(p._heading - p.facing), Math.cos(p._heading - p.facing));
        p.facing += Math.abs(turn) < 0.02 ? turn : turn * 0.25;
      }
      // How far they've walked, for the swing of their arms and legs.
      const moved = p._lx == null ? 0 : Math.hypot(p.x - p._lx, p.z - p._lz);
      p._lx = p.x; p._lz = p.z;
      const walking = moved > 0.002;
      p._walk = (p._walk ?? 0) + Math.min(moved, 0.5);
      if (walking) p._stride = Math.min(1, (p._stride ?? 0) + 0.15);
      else if ((p._stride ?? 0) > 0) {
        // Stopping: they finish the step they are in, so both legs come
        // together straight (IMP-16: "they need to stop with both legs
        // straight"), instead of freezing mid-stride while it fades.
        const phase = p._walk * 5, next = Math.ceil(phase / Math.PI) * Math.PI;
        const left = next - phase;
        if (left < 0.08) { p._walk = next / 5; p._stride = 0; }
        else p._walk += Math.min(left, 0.35) / 5;
      }
      const swing = Math.sin(p._walk * 5) * 0.6 * (p._stride ?? 0);
      // A villager at either end of their route is resting, not frozen: keep
      // their legs settling straight and let them glance around occasionally.
      const idle = !p.target && !(p.windup > 0 && p.winding) && !(p.strike > 0);
      const idleHead = idle ? Math.sin(now * 1.1 + (personHash(p) % 1000) * 2.399) * width * 0.07 : 0;

      // VIL-1: asleep, on their back along the bed (p.lie 0..1, p.lieDir the way the head lies).
      // Knocked flat (Wanderers.stagger): the same, on their back away from who did it, and up again.
      const inBed = p.lie > 0 && !!p.lieDir;
      if (p.floored > 0 || p._down > 0) p._down = Math.max(0, Math.min(1, (p._down ?? 0) + (p.floored > 0.3 ? dt * 6 : -dt * 3.5)));
      const lieT = inBed ? Math.min(1, p.lie) : p._down ?? 0, lieA = lieT * lieT * (3 - 2 * lieT);
      const realY = p.y;
      if (lieA > 0) p.y += lieA * LIE_LIFT * height;
      const blend = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * lieA;
      const bedYaw = lieA > 0 ? (inBed ? Math.atan2(p.lieDir.x, p.lieDir.z) : (p.facing ?? 0) + Math.PI) : 0;
      this._e.set(-lieA * Math.PI / 2, lieA > 0 ? blend(p.facing ?? 0, bedYaw + Math.PI) : p.facing ?? 0, 0, 'YXZ');
      this._q.setFromEuler(this._e);
      const base = this._m;

      const place = (mesh, x, y, z) => {
        this._pos.set(x, y, z).applyQuaternion(this._q);
        base.compose(this._pos.set(p.x + this._pos.x, p.y + this._pos.y, p.z + this._pos.z), this._q, this._scale);
        mesh.setMatrixAt(i, base);
      };
      place(this.bodies, 0, legH + bodyH / 2, 0);
      if (lieA > 0) this.shadows.setMatrixAt(i, NOTHING); else place(this.shadows, 0, 0.03, 0);

      // Their model, if it has loaded: posed, and the boxes put away. A model
      // faces -z, so it's turned round, and a turn about x is the other way.
      const kit = modelKit(personModel(p, this.role));
      const raised = p.windup > 0 && p.winding ? -2.7 : p.strike > 0 ? -1.6 * (p.strike / 0.3) : null;
      if (kit) {
        const traits = traitsOf(kit.id);
        const winding = p.windup > 0 && !!p.winding;
        // A blow starts when Wanderers set `strike`, or when a defender's
        // `cooldown` jumps back up (Defenders keep no `strike`).
        const cd = p.cooldown ?? 0;
        if ((p.strike > 0 && !(p._ls > 0)) || cd > (p._cd ?? cd) + 0.05) { p._atk = 0; p._heavy = !!p._wound; }
        p._ls = p.strike ?? 0; p._cd = cd; p._wound = winding && !!p.winding.heavy;
        if (p._atk >= 0) { p._atk += dt / ATTACK_TIME; if (p._atk >= 1) p._atk = -1; }
        const pace = dt > 0 ? moved / dt : 0;
        p._run = (p._run ?? 0) + (Math.min(1, Math.max(0, (pace - 2.4) / 2.2)) - (p._run ?? 0)) * 0.2;
        const st = this._state;
        st.phase = p._walk * 5;
        st.stride = p._stride ?? 0;
        st.run = p._run;
        st.now = now;
        st.seed = (personHash(p) % 1000) * 0.00628;
        st.idle = idle;
        st.tool = p.atWork && !p.target && p.job ? JOB_OUTFITS[p.job]?.tool ?? null : null;
        st.attack = p._atk >= 0 ? p._atk : -1;
        st.heavy = !!p._heavy;
        st.windup = winding;
        st.light = winding && !p.winding.heavy;
        st.draw = traits.gear === GEAR_BOW && cd > 0 && cd < DRAW_TIME && !walking && (p.foe === undefined || p.foe) ? 1 - cd / DRAW_TIME : 0;
        st.hurt = p.hurt > 0 ? Math.min(1, p.hurt / 0.3) : 0;
        st.stunned = p.stunned > 0;
        st.frozen = p.frozen > 0;
        const pose = posePerson(this._pose, st, traits);
        this._e.set(lieA * Math.PI / 2, lieA > 0 ? blend((p.facing ?? 0) + TURN, bedYaw) : (p.facing ?? 0) + TURN, 0, 'YXZ');
        this._q.setFromEuler(this._e);
        // The hips sink as the legs swing out, so the feet stay on the ground.
        const size = p.size ?? 1; // the god in his cube is over twice as tall (END-1)
        base.compose(this._pos.set(p.x, p.y - pose.drop * legsOf(kit) * this._modelScale.y * size * (kit.bones[0]?.scale.y ?? 1), p.z), this._q,
          size === 1 ? this._modelScale : this._sizeScale.copy(this._modelScale).multiplyScalar(size));
        const crowd = this.crowds.get(kit);
        crowd.add(base, pose, this.modelTint(p));
        for (const mesh of [this.bodies, this.heads, this.hair]) mesh.setMatrixAt(i, NOTHING);
        for (let k = 0; k < 4; k++) this.limbs.setMatrixAt(i * 4 + k, NOTHING);
        for (let k = 0; k < SLOTS; k++) this.parts.setMatrixAt(i * SLOTS + k, NOTHING);
        if (p.job && JOB_OUTFITS[p.job]) this.workClothes(i, crowd, kit, JOB_OUTFITS[p.job]);
        else if (STALL_OUTFITS[p.trader]) this.workClothes(i, crowd, kit, STALL_OUTFITS[p.trader]);
        p.y = realY;
        continue;
      }
      place(this.heads, idleHead, legH + bodyH + headH / 2, 0);
      place(this.hair, idleHead, legH + bodyH + headH * 0.86, -width * 0.02);

      // Limbs: each hangs from its joint and swings about it.
      const limb = (k, x, top, len, w, angle) => {
        this._pos.set(x, top, 0).applyQuaternion(this._q);
        base.compose(this._pos.set(p.x + this._pos.x, p.y + this._pos.y, p.z + this._pos.z), this._q, this._scale);
        base.multiply(this._t.makeRotationX(angle));
        base.multiply(this._t.makeTranslation(0, -len / 2, 0));
        base.multiply(this._t.makeScale(w, len, w));
        this.limbs.setMatrixAt(i * 4 + k, base);
      };
      const lw = width * 0.36, aw = width * 0.26;
      limb(0, -width * 0.24, legH, legH, lw, swing);
      limb(1, width * 0.24, legH, legH, lw, -swing);
      // Arms: swinging as they walk; raised overhead winding up a heavy
      // blow (the Sky King's — Wanderers.fight), and brought down striking.
      limb(2, -width * 0.64, legH + bodyH * 0.95, bodyH * 0.95, aw, raised ?? -swing * 0.8);
      limb(3, width * 0.64, legH + bodyH * 0.95, bodyH * 0.95, aw, raised ?? swing * 0.8);

      // Coat, trousers a shade darker, a face of their own, and hair.
      const coat = this.coatColour(p);
      this.bodies.setColorAt(i, coat);
      this.limbs.setColorAt(i * 4 + 2, coat);
      this.limbs.setColorAt(i * 4 + 3, coat);
      this._colour.copy(coat).offsetHSL(0, -0.1, -0.18);
      this.limbs.setColorAt(i * 4, this._colour);
      this.limbs.setColorAt(i * 4 + 1, this._colour);
      const who = personHash(p);
      // Their own skin, if they have one — a market's goblin traders are green.
      this._colour.setHex(p.skin ?? SKINS[who % SKINS.length]);
      if (p.hurt > 0) this._colour.lerp(HURT_RED, 0.5);
      this.heads.setColorAt(i, this._colour);
      // A soldier's helm (or an archer's hood) where hair would be.
      const hairHex = HAIRS[(who >> 3) % HAIRS.length];
      this._colour.setHex(p.helm ?? hairHex);
      this.hair.setColorAt(i, this._colour);

      this.dressUp(i, p, who, hairHex, { limbArm: [-width * 0.64, width * 0.64], limbLeg: [-width * 0.24, width * 0.24], swing, raised, idleHead });
      p.y = realY;
    }

    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.crowds.end();
  }

  /** The same flashes as coatColour, over a model's own colours: null when there are none. */
  /**
   * A villager at work, on their own model (config/outfits.js JOB_OUTFITS):
   * a vest over the torso in the job's colour, the job's hat, and its tool in
   * the right hand. Placed on the bones the crowd has just posed, so they
   * move with the body, head and arm.
   */
  workClothes(i, crowd, kit, o) {
    const fit = kit._fit ??= fitOf(kit);
    if (!fit) return;
    const parts = this.parts, at = i * SLOTS, m = this._m, t = this._t;
    const put = (slot, bone, x, y, z, sx, sy, sz, hex) => {
      m.copy(crowd.mats[bone]).multiply(t.makeTranslation(x, y, z)).multiply(t.makeScale(sx, sy, sz));
      parts.setMatrixAt(at + slot, m);
      parts.setColorAt(at + slot, this._colour.setHex(hex));
    };
    const b = fit.body, h = fit.head, a = fit.arm;
    // The vest: a shell just outside the torso, from the belt to the chest.
    put(CAPE, b.i, b.cx, b.minY + b.h * 0.55, b.cz, b.w * 1.06, b.h * 0.62, b.d * 1.12, o.vest);
    // The hat.
    const top = h.maxY, hw = h.w, hd = h.d, hat = o.hatColour ?? 0x5a4030;
    if (o.hat === 'straw') {
      put(HAT, h.i, h.cx, top + 0.06, h.cz, hw * 0.92, 0.12, hd * 0.92, hat);
      put(HAT_EXTRA, h.i, h.cx, top + 0.01, h.cz, hw * 1.7, 0.03, hd * 1.7, hat);
    } else if (o.hat === 'helm') {
      put(HAT, h.i, h.cx, top + 0.05, h.cz, hw * 1.08, 0.14, hd * 1.08, hat);
      put(HAT_EXTRA, h.i, h.cx, top - 0.01, h.cz - hd * 0.5, hw * 1.08, 0.03, hd * 0.3, hat);
    } else if (o.hat === 'hood') {
      put(HAT, h.i, h.cx, top - h.h * 0.35, h.cz + hd * 0.08, hw * 1.12, h.h * 0.85, hd * 1.02, hat);
    } else {
      put(HAT, h.i, h.cx, top + 0.04, h.cz, hw * 1.04, 0.1, hd * 1.04, hat);
      put(HAT_EXTRA, h.i, h.cx, top + 0.0, h.cz - hd * 0.6, hw * 0.9, 0.025, hd * 0.4, hat);
    }
    // The tool, held in the right hand: a handle down from the hand and its head.
    const hand = a.minY + 0.06;
    const WOODEN = 0x7a5232, IRON = 0x8a8f96;
    const tool = {
      axe: [0.55, IRON, [0.05, 0.16, 0.18]],
      hoe: [0.9, IRON, [0.05, 0.05, 0.2]],
      pick: [0.6, IRON, [0.05, 0.06, 0.34]],
      hammer: [0.45, IRON, [0.12, 0.1, 0.18]],
      tongs: [0.5, 0x3a3a3a, [0.04, 0.12, 0.06]],
      staff: [1.1, WOODEN, [0.09, 0.09, 0.09]],
      sack: [0, 0xc8b48a, [0.26, 0.3, 0.2]],
      ledger: [0, 0x6b2f2a, [0.06, 0.28, 0.2]],
      mug: [0, 0xb08a5a, [0.12, 0.14, 0.12]],
    }[o.tool];
    if (!tool) return;
    const [len, hex, [sx, sy, sz]] = tool;
    if (len > 0) {
      // Gripped in the middle, upright in the hand, its working end on top.
      // A model faces -z: the tool is held out in front of the hand.
      const front = a.cz - a.d / 2 - 0.05;
      put(GEAR, a.i, a.cx, hand, front, 0.08, len, 0.08, WOODEN);
      put(GEAR_2, a.i, a.cx, hand + len / 2 - sy * 0.75, front - sz * 0.75 + 0.06, sx * 1.5, sy * 1.5, sz * 1.5, hex);
    } else {
      put(GEAR, a.i, a.cx, hand - sy * 0.5, a.cz - a.d / 2 - sz * 0.7, sx * 1.5, sy * 1.5, sz * 1.5, hex);
    }
  }

  modelTint(p) {
    if (!(p.hurt > 0 || (p.windup > 0 && p.winding) || p.frozen > 0 || p.burning > 0 || p.stunned > 0)) return null;
    const c = this._tint.set(1, 1, 1);
    if (p.hurt > 0) c.lerp(HURT_RED, 0.55);
    // A heavy blow on its way glows; a light one only as it starts.
    if (p.windup > 0 && p.winding) c.lerp(WINDUP_GLOW, p.winding.heavy ? 0.55 : p.windup > (p.windFor ?? 0) - 0.15 ? 0.3 : 0);
    if (p.frozen > 0) c.lerp(FROST, 0.55);
    if (p.burning > 0) c.lerp(EMBER, 0.3 + 0.25 * Math.abs(Math.sin(performance.now() / 90)));
    if (p.stunned > 0 && !(p.open > 0) && Math.sin(performance.now() / 45) > 0.2) c.lerp(SPARK, 0.65);
    return c;
  }

  /**
   * The small parts: a face, hands and boots, a belt, and what they wear and
   * carry for who they are (config/outfits.js). Everything is placed in the
   * person's own frame — +z is the way they face — and the hands, boots and
   * what's in the hand follow the swing of the limb they're on.
   */
  dressUp(i, p, who, hairHex, { limbArm, limbLeg, swing, raised, idleHead = 0 }) {
    const { legH, bodyH, headH, width } = this;
    const o = outfitOf(p) ?? {};
    const parts = this.parts, base = this._m, at = i * SLOTS;
    const headW = width * 0.72, hc = legH + bodyH + headH / 2, front = headW / 2;
    const skin = p.skin ?? SKINS[who % SKINS.length];
    const put = (slot, x, y, z, sx, sy, sz, hex) => {
      if (HEAD_PARTS.has(slot)) x += idleHead;
      this._pos.set(x, y, z).applyQuaternion(this._q);
      base.compose(this._pos.set(p.x + this._pos.x, p.y + this._pos.y, p.z + this._pos.z), this._q, this._size.set(sx, sy, sz));
      parts.setMatrixAt(at + slot, base);
      parts.setColorAt(at + slot, this._colour.setHex(hex));
    };
    // On a limb: from its joint, swung, then down it by dy and out by dz.
    const onLimb = (slot, x, top, angle, dy, dz, sx, sy, sz, hex) => {
      this._pos.set(x, top, 0).applyQuaternion(this._q);
      base.compose(this._pos.set(p.x + this._pos.x, p.y + this._pos.y, p.z + this._pos.z), this._q, this._scale);
      base.multiply(this._t.makeRotationX(angle));
      base.multiply(this._t.makeTranslation(0, dy, dz));
      base.multiply(this._t.makeScale(sx, sy, sz));
      parts.setMatrixAt(at + slot, base);
      parts.setColorAt(at + slot, this._colour.setHex(hex));
    };
    const none = (slot) => parts.setMatrixAt(at + slot, NOTHING);

    // The face: two eyes and a mouth on the front of the head.
    const eyeY = hc + headH * 0.04;
    put(EYE_L, -headW * 0.2, eyeY, front + 0.006, 0.07, 0.075, 0.02, EYE);
    put(EYE_R, headW * 0.2, eyeY, front + 0.006, 0.07, 0.075, 0.02, EYE);
    this._colour.setHex(skin).offsetHSL(0, 0.05, -0.22);
    put(MOUTH, 0, hc - headH * 0.24, front + 0.006, 0.13, 0.03, 0.02, this._colour.getHex());

    // Hands at the ends of the arms, boots at the ends of the legs.
    const armTop = legH + bodyH * 0.95, armLen = bodyH * 0.95, aw = width * 0.26, lw = width * 0.36;
    const armL = raised ?? -swing * 0.8, armR = raised ?? swing * 0.8;
    onLimb(HAND_L, limbArm[0], armTop, armL, -armLen - 0.03, 0, aw * 1.15, 0.1, aw * 1.15, skin);
    onLimb(HAND_R, limbArm[1], armTop, armR, -armLen - 0.03, 0, aw * 1.15, 0.1, aw * 1.15, skin);
    onLimb(BOOT_L, limbLeg[0], legH, swing, -legH + 0.06, 0.03, lw * 1.12, 0.12, lw * 1.4, BOOT);
    onLimb(BOOT_R, limbLeg[1], legH, -swing, -legH + 0.06, 0.03, lw * 1.12, 0.12, lw * 1.4, BOOT);
    put(BELT, 0, legH + bodyH * 0.12, 0, width * 1.04, 0.06, width * 0.66, o.hat === 'crown' ? GOLD : BELT_LEATHER);

    // What's on their head: a hat hides the hair under it.
    const hatHex = o.hatColour ?? p.helm ?? 0x6d6a73;
    const top = hc + headH / 2;
    if (o.hat) this.hair.setMatrixAt(i, NOTHING);
    if (o.hat === 'crown') {
      // A band, and its points standing up from it (two crossed bars, so
      // they show from every side).
      put(HAT, 0, top + headH * 0.08, 0, headW * 1.08, headH * 0.24, headW * 1.08, o.hatColour ?? GOLD);
      put(HAT_EXTRA, 0, top + headH * 0.3, 0, headW * 1.08, headH * 0.22, headW * 0.22, o.hatColour ?? GOLD);
      put(PLUME, 0, top + headH * 0.3, 0, headW * 0.22, headH * 0.22, headW * 1.08, o.hatColour ?? GOLD);
    } else if (o.hat === 'helm') {
      // Down over the eyes behind a visor, or up above them.
      const low = o.visor ? hc - headH * 0.22 : hc + headH * 0.14, high = top + headH * 0.1;
      put(HAT, 0, (low + high) / 2, 0, headW * 1.12, high - low, headW * 1.12, hatHex);
      if (o.visor) put(HAT_EXTRA, 0, eyeY, headW * 0.56 + 0.008, headW * 0.82, 0.05, 0.02, EYE);
      else put(HAT_EXTRA, 0, low + 0.02, headW * 0.5, headW * 0.9, 0.04, headW * 0.14, hatHex);
    } else if (o.hat === 'hood') {
      // Over the head and behind it, the face showing in front.
      put(HAT, 0, hc + headH * 0.1, -headW * 0.1, headW * 1.26, headH * 1.2, headW * 1.06, hatHex);
      put(HAT_EXTRA, 0, legH + bodyH * 0.9, -width * 0.05, width * 1.1, bodyH * 0.22, width * 0.72, hatHex);
    } else if (o.hat === 'wizard') {
      // A wide brim, and a cone of three narrowing blocks leaning back.
      put(HAT, 0, top + headH * 0.04, 0, headW * 1.7, headH * 0.1, headW * 1.7, hatHex);
      put(HAT_EXTRA, 0, top + headH * 0.5, -headW * 0.03, headW * 0.95, headH * 0.9, headW * 0.95, hatHex);
      put(PLUME, 0, top + headH * 1.2, -headW * 0.1, headW * 0.5, headH * 0.7, headW * 0.5, hatHex);
    } else if (o.hat === 'cap') {
      put(HAT, 0, top + headH * 0.02, 0, headW * 1.06, headH * 0.24, headW * 1.06, hatHex);
      put(HAT_EXTRA, 0, top - headH * 0.06, front + headW * 0.12, headW * 0.9, 0.03, headW * 0.3, hatHex);
    } else { none(HAT); none(HAT_EXTRA); }
    if (o.plume) put(PLUME, 0, top + headH * 0.42, -headW * 0.05, 0.07, headH * 0.6, headW * 0.7, o.plume);
    else if (o.hat !== 'crown' && o.hat !== 'wizard') none(PLUME);

    // A cape down the back.
    if (o.cape) {
      const capeH = bodyH + legH * 0.75;
      put(CAPE, 0, legH + bodyH - capeH / 2, -width * 0.34 - 0.025, width * 0.96, capeH, 0.04, o.cape);
    } else none(CAPE);

    // A goblin's ears, out to the sides and up, and a long nose where a
    // beard would go (the market's traders — config/traders.js).
    if (o.ears) {
      this._colour.setHex(skin).offsetHSL(0, 0, -0.06);
      const ear = this._colour.getHex();
      put(EAR_L, -headW * 0.68, hc + headH * 0.12, -headW * 0.05, headW * 0.42, headH * 0.16, 0.07, ear);
      put(EAR_R, headW * 0.68, hc + headH * 0.12, -headW * 0.05, headW * 0.42, headH * 0.16, 0.07, ear);
    } else { none(EAR_L); none(EAR_R); }
    // A beard: theirs always, or one man in four among everybody else.
    const beard = o.beard ?? (!o.hat && ((who >> 5) % 4 === 0) ? hairHex : null);
    if (o.nose) {
      this._colour.setHex(skin).offsetHSL(0, 0.04, -0.1);
      put(BEARD, 0, hc - headH * 0.06, front + 0.07, 0.1, 0.11, 0.16, this._colour.getHex());
    } else if (beard != null) put(BEARD, 0, hc - headH * 0.32, front + 0.015, headW * 0.82, headH * 0.4, 0.06, beard);
    else none(BEARD);

    // What's in the right hand, swinging with the arm.
    const hand = -armLen - 0.03;
    if (o.gear === 'sword') {
      onLimb(GEAR, limbArm[1], armTop, armR, hand, 0.34, 0.045, 0.09, 0.62, o.gearColour ?? STEEL);
      onLimb(GEAR_2, limbArm[1], armTop, armR, hand, 0.04, 0.2, 0.05, 0.05, o.gearColour ?? GOLD);
    } else if (o.gear === 'spear') {
      onLimb(GEAR, limbArm[1], armTop, armR, hand + 0.45, 0, 0.045, 1.7, 0.045, WOOD);
      onLimb(GEAR_2, limbArm[1], armTop, armR, hand + 1.36, 0, 0.09, 0.2, 0.09, o.gearColour ?? STEEL);
    } else if (o.gear === 'staff') {
      onLimb(GEAR, limbArm[1], armTop, armR, hand + 0.4, 0, 0.06, 1.55, 0.06, WOOD);
      onLimb(GEAR_2, limbArm[1], armTop, armR, hand + 1.2, 0, 0.11, 0.11, 0.11, 0x8a6a48);
    } else if (o.gear === 'bow') {
      onLimb(GEAR, limbArm[1], armTop, armR, hand, 0.06, 0.05, 0.95, 0.06, 0x7a5232);
      onLimb(GEAR_2, limbArm[1], armTop, armR, hand, -0.05, 0.012, 0.88, 0.012, 0xe8e2d0);
    } else { none(GEAR); none(GEAR_2); }
    if (o.shield) {
      onLimb(SHIELD, limbArm[0], armTop, armL, -armLen * 0.55, 0.1, width * 0.46, bodyH * 0.72, width * 0.14, 0x8f4d33);
      put(SHIELD_BOSS, -width * 0.64, legH + bodyH * 0.55, width * 0.18, width * 0.16, width * 0.16, 0.05, 0xc9a85d);
    } else { none(SHIELD); none(SHIELD_BOSS); }
  }

  /** A person's coat colour this frame: their own, flashing when struck. */
  coatColour(p) {
    const c = this._coat ?? (this._coat = new THREE.Color());
    c.setHex(p.colour);
    // Struck: a flash of red, the same as a hunted animal.
    if (p.hurt > 0) c.lerp(HURT_RED, 0.7);
    // Winding up a heavy blow: a white glow builds, so you see it coming.
    // A heavy blow on its way glows; a light one only as it starts.
    if (p.windup > 0 && p.winding) c.lerp(WINDUP_GLOW, p.winding.heavy ? 0.55 : p.windup > (p.windFor ?? 0) - 0.15 ? 0.3 : 0);
    // Struck by an upgraded sword (playtest, P6): frost blue, a burning
    // flicker, or the crackle of a stun.
    if (p.frozen > 0) c.lerp(FROST, 0.65);
    if (p.burning > 0) c.lerp(EMBER, 0.35 + 0.3 * Math.abs(Math.sin(performance.now() / 90)));
    if (p.stunned > 0 && !(p.open > 0) && Math.sin(performance.now() / 45) > 0.2) c.lerp(SPARK, 0.75);
    return c;
  }

  /** The settler nearest a look ray, for naming whoever you point at. */
  pick(people, origin, direction, maxDistance = 12) {
    return this.pickAt(people, origin, direction, maxDistance)?.person ?? null;
  }

  /** The same, with how far along the ray they are — for hitting one. */
  pickAt(people, origin, direction, maxDistance = 12) {
    // Aim at the chest rather than the feet, and allow a person's width of
    // slack: a figure you have to hit dead centre is one you never name.
    let best = null, bestT = Infinity;
    for (const p of people) {
      const dx = p.x - origin.x, dy = (p.y + tallOf(p) * 0.6) - origin.y, dz = p.z - origin.z;
      const t = dx * direction.x + dy * direction.y + dz * direction.z;
      if (t < 0 || t > maxDistance) continue;
      // How far the settler sits off the line of sight at their closest point.
      const off = Math.hypot(dx - direction.x * t, dy - direction.y * t, dz - direction.z * t);
      if (off < 1.1 * (p.size ?? 1) && t < bestT) { bestT = t; best = p; }
    }
    return best ? { person: best, t: bestT } : null;
  }

  // PLAY-13: thought bubbles over the heads of villagers at Grumbling or worse.
  // One instanced plane for all of them: one draw call, and none while everyone
  // is Content. The icon is a cell of one canvas atlas, picked per instance.
  makeBubbles(scene) {
    this.bubbles = null;
    if (this.role !== 'settlers') return;
    const texture = bubbleAtlas();
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 cell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = (mapTransform * vec3(uv * vec2(0.5, 1.0 / 3.0) + cell, 1.0)).xy;\n#endif');
    };
    const geometry = new THREE.PlaneGeometry(BUBBLE.size, BUBBLE.size);
    this._cells = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
    geometry.setAttribute('cell', this._cells);
    const mesh = new THREE.InstancedMesh(geometry, material, MAX);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.renderOrder = 3;
    mesh.count = 0;
    mesh.visible = false;
    mesh.onBeforeRender = (renderer, sc, camera) => this.faceCamera(camera);
    scene.add(mesh);
    this.bubbles = mesh;
    this._bubbleAt = new Float32Array(MAX * 3);
    this.meshes.push(mesh);
  }

  /** Who gets a bubble: Grumbling or worse, in the colour of the band, the icon by reason. */
  updateBubbles(people, n) {
    const mesh = this.bubbles;
    if (!mesh) return;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const p = people[i];
      // A mood bubble first; otherwise a gold gift bubble for an open ask (VIL-2), not while asleep.
      const band = BUBBLE_BANDS[p.band], asking = !band && !!p.ask && !(p.lie > 0);
      if ((!band && !asking) || !Number.isFinite(p.y)) continue;
      this._colour.set(band ?? ASK_BUBBLE);
      mesh.setColorAt(k, this._colour);
      if (asking) this._cells.setXY(k, 0, 1 / 3); else this._cells.setXY(k, p.hungry ? 0 : 0.5, 0);
      this._bubbleAt[k * 3] = p.x;
      this._bubbleAt[k * 3 + 1] = p.y + SETTLERS.build.height + BUBBLE.lift;
      this._bubbleAt[k * 3 + 2] = p.z;
      k++;
    }
    mesh.count = k;
    mesh.visible = k > 0;
    this._cells.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.faceCamera(null);
  }

  /** Turns every bubble to look at the camera (called as the mesh is drawn). */
  faceCamera(camera) {
    const mesh = this.bubbles;
    if (!mesh || !mesh.count) return;
    if (camera) this._q.copy(camera.quaternion); else this._q.identity();
    for (let i = 0; i < mesh.count; i++) {
      this._pos.set(this._bubbleAt[i * 3], this._bubbleAt[i * 3 + 1], this._bubbleAt[i * 3 + 2]);
      this._m.compose(this._pos, this._q, this._scale);
      mesh.setMatrixAt(i, this._m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  setVisible(on) {
    for (const m of this.meshes) m.visible = on && (m !== this.bubbles || m.count > 0);
    this.crowds.setVisible(on);
  }

  dispose() {
    this.crowds.dispose();
    for (const m of this.meshes) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.map?.dispose(); // PLAY-13
      m.material.dispose();
    }
  }
}
