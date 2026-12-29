import * as THREE from 'three';
import { lookColours } from '../config/avatar.js';
import { heldGeometryFor, heldCubeFor } from './heldModel.js';
import { ITEMS_BY_ID } from '../config/items.js';

/**
 * What you hold, in first person (playtest, P7): drawn in your right hand
 * at the bottom right of the screen — a sword, a tool, the bucket, a fruit,
 * the block you're about to place — or your bare fist when there's nothing.
 * It bobs as you walk (more at a run), drifts a little as you breathe, lags
 * behind a jump and dips as you land, and swings when you strike or place.
 * Empty-handed, you see your fist and the cuff of your sleeve.
 *
 * It hangs off the camera, so it goes wherever you look.
 */

/** How far a held tool leans away from you, in radians — as your avatar holds one. */
const HOLD_TIP = -0.6;
/**
 * And how far it's turned in towards the middle of the screen: straight
 * ahead, a blade seen from behind its own haft is edge on and all but
 * hidden — a stick. A little turn shows its face and still points it ahead.
 */
const HOLD_TURN = 0.4;
/** How far in front of the eye the hand is held. */
const REACH = 0.62;

export class HandView {
  constructor(scene, camera) {
    if (!camera.parent) scene.add(camera);
    this.camera = camera;
    this.group = new THREE.Group();
    camera.add(this.group);
    this.item = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.item.scale.setScalar(0.3);
    // Turned first, then tipped: the quarter-turn about the haft puts the
    // blade ahead of you, and the tip leans the whole thing away from you.
    this.item.rotation.order = 'XYZ';
    this.group.add(this.item);
    // A plain block, textured like its icon (heldCubeFor) — the item mesh's
    // boxes can only be flat colours.
    this.cube = new THREE.Mesh(new THREE.BufferGeometry(), []);
    this.cube.rotation.order = 'XYZ';
    this.cube.visible = false;
    this.group.add(this.cube);
    this.fistMat = new THREE.MeshLambertMaterial({ color: 0xe0b48e });
    this.fist = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.2).translate(0, 0, -0.07), this.fistMat);
    this.sleeveMat = new THREE.MeshLambertMaterial({ color: 0x4a7a8a });
    this.fist.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.22).translate(0, 0, 0.14), this.sleeveMat));
    const knuckles = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.035, 0.03).translate(0, 0.03, -0.165), this.fistMat);
    this.fist.add(knuckles);
    this.fist.position.set(0.04, -0.04, 0.08);
    this.fist.rotation.set(0.25, -0.15, 0);
    this.group.add(this.fist);
    // The left hand (IMP-23): a shield, low on the left, its painted face
    // turned away from you towards what comes at you; you see its back, the
    // boards and the grip in your fist (owner, 9 November: "it should be
    // showing the back of it").
    this.left = new THREE.Group();
    camera.add(this.left);
    this.shield = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.shield.scale.setScalar(0.3);
    this.shield.rotation.set(-0.12, Math.PI - 0.12, -0.06);
    this.left.add(this.shield);
    this.left.visible = false;
    this.offKey = undefined;
    this.phase = 0;
    this.swing = 0;
    this.key = undefined;
    this.clock = 0;
    this.lag = 0;     // how far the hand trails a jump or a fall
    this.land = 0;    // a dip on coming down
    this.wasAir = false;
  }

  /** A blow turned aside by the shield: it jerks up and back for a moment. */
  block() {
    this.blocked = 1;
  }

  /**
   * Strike or place: a quick chop down and back. In a chain (GameFight) the
   * second blow comes across from the other side (1) and the third is a big
   * one (2); 3 is a charged blow and 4 a sweep all the way round.
   */
  strike(kind = 0) {
    this.swing = 1;
    this.stroke = kind;
  }

  /**
   * `draw` (0..1) is how far a bow is drawn: it comes up in front of you and
   * in towards the middle, upright, with an arrow on the string pulled back
   * as far as you've drawn it.
   */
  update(dt, player, { held = {}, look, visible, draw = 0, offhand = null, charge = 0, guard = false, open = false }) {
    this.group.visible = visible;
    this.left.visible = visible && !!offhand && !(draw > 0);
    if (offhand !== this.offKey) {
      this.offKey = offhand;
      const geo = offhand ? heldGeometryFor({ itemId: offhand }) : null;
      if (geo) this.shield.geometry = geo;
      else this.left.visible = false;
    }
    if (!visible) return;
    const key = held.itemId ?? held.blockId ?? null;
    if (key !== this.key) {
      this.key = key;
      const cube = heldCubeFor(held);
      const geo = cube ? null : heldGeometryFor(held);
      this.item.visible = !!geo;
      this.cube.visible = !!cube;
      this.fist.visible = !geo && !cube;
      if (geo) this.item.geometry = geo;
      if (cube) { this.cube.geometry = cube.geometry; this.cube.material = cube.materials; }
      // A tool or a sword is held the way your avatar holds it in third
      // person (asked for directly: "the blade should be pointing front
      // like in the third person, not facing right"): the handle in your
      // fist, the head up and leaning away from you, and its blade (always
      // -x, see heldModel.js) turned a quarter round to face ahead, into
      // the screen. Anything else — a block, food, a bucket — sits upright.
      const pointing = ITEMS_BY_ID.get(held.itemId)?.kind === 'tool' && held.itemId !== 'rope' && held.itemId !== 'bucket' && held.itemId !== 'bucket_water';
      if (pointing) this.item.rotation.set(HOLD_TIP, -Math.PI / 2 + HOLD_TURN, 0);
      else this.item.rotation.set(0.1, 0.35, 0.15);
      // A block sits smaller in the hand than a sword is long.
      this.item.scale.setScalar(pointing ? 0.34 : held.itemId === 'rope' ? 0.17 : held.itemId ? 0.24 : 0.18);
      this.cube.rotation.copy(this.item.rotation);
      this.cube.scale.setScalar(0.18);
    }
    const colours = lookColours(look);
    this.fistMat.color.setHex(colours.skin);
    this.sleeveMat.color.setHex(colours.shirt);

    // Bob with your stride, side to side and up and down.
    const v = player.velocity ?? { x: 0, z: 0 };
    const speed = player.flying ? 0 : Math.hypot(v.x, v.z);
    this.phase += dt * speed * 1.9;
    const bob = Math.min(1, speed / 4.3) * (1 + 0.5 * Math.min(1, Math.max(0, (speed - 4.6) / 2.5)));
    const stroke = this.stroke ?? 0;
    this.swing = Math.max(0, this.swing - dt * (stroke === 4 ? 1.7 : stroke >= 2 ? 3.2 : 4.2));
    // Quick into the blow, slower coming back from it.
    const chop = this.swing > 0 ? Math.sin(Math.pow(1 - this.swing, 0.7) * Math.PI) : 0;
    // Breathing; trailing a jump and a fall; a dip on landing.
    this.clock += dt;
    const breathe = Math.sin(this.clock * 1.6) * 0.004;
    const air = !player.flying && !player.swimming && player.grounded === false;
    this.lag += (Math.max(-0.045, Math.min(0.045, air ? -(v.y ?? 0) * 0.006 : 0)) - this.lag) * Math.min(1, dt * 10);
    if (this.wasAir && !air) this.land = 1;
    this.wasAir = air;
    this.land = Math.max(0, this.land - dt * 5);
    const drift = breathe + this.lag - Math.sin(this.land * Math.PI) * 0.03;
    // Low and to the right of the middle — worked out from what the
    // camera can see, so a tall phone screen doesn't push it out of sight.
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * REACH;
    const halfW = halfH * this.camera.aspect;
    // Drawn, the bow comes up and in, steadier the further it's pulled.
    const pull = Math.max(0, Math.min(1, draw));
    const settle = 1 - pull * 0.7;
    this.group.position.set(
      halfW * (0.62 - 0.4 * pull) + Math.sin(this.phase) * 0.025 * bob * settle,
      -halfH * (0.62 - 0.3 * pull) - Math.abs(Math.cos(this.phase)) * 0.03 * bob * settle - chop * 0.08 + drift * settle,
      -REACH + chop * 0.06 + pull * 0.08,
    );
    this.group.rotation.set(-chop * 0.9, chop * 0.25, pull * 0.25 - chop * 0.15);
    if (stroke === 1) this.group.rotation.set(-chop * 0.55, -chop * 0.5, chop * 0.95);
    else if (stroke === 2 || stroke === 3) { this.group.rotation.set(-chop * 1.35, chop * 0.3, -chop * 0.3); this.group.position.z -= chop * 0.12; }
    else if (stroke === 4 && chop > 0) { this.group.rotation.set(-0.9 * chop, (this.swing - 0.5) * 2.6 * chop, 1.15 * chop); this.group.position.x -= (1 - this.swing) * 0.5 * chop; }
    // A blow being charged: drawn back over the shoulder, and shaking once it is ready.
    this.back = (this.back ?? 0) + (charge - (this.back ?? 0)) * Math.min(1, dt * 14);
    if (this.back > 0.01) {
      const k = this.back, shake = charge >= 1 ? Math.sin(this.clock * 70) * 0.006 : 0;
      this.group.position.x += 0.06 * k + shake; this.group.position.y += 0.1 * k; this.group.position.z += 0.1 * k;
      this.group.rotation.x += 0.75 * k; this.group.rotation.z -= 0.3 * k;
    }
    // Behind the shield, or thrown open, the weapon hangs low.
    this.up = (this.up ?? 0) + ((guard ? 1 : 0) - (this.up ?? 0)) * Math.min(1, dt * 22);
    this.lost = (this.lost ?? 0) + ((open ? 1 : 0) - (this.lost ?? 0)) * Math.min(1, dt * 12);
    this.group.position.y -= 0.06 * this.up + 0.14 * this.lost;
    // The shield, low on the left, bobbing with your stride the other way,
    // and jerking up towards the middle when it turns a blow aside.
    this.blocked = Math.max(0, (this.blocked ?? 0) - dt * 4);
    const jerk = Math.sin(this.blocked * Math.PI);
    this.left.position.set(
      -halfW * (0.78 - 0.18 * jerk) - Math.sin(this.phase) * 0.02 * bob,
      -halfH * (0.9 - 0.3 * jerk) - Math.abs(Math.cos(this.phase)) * 0.025 * bob + drift,
      -REACH + jerk * 0.05,
    );
    // Up before you while you guard (clear of the cross on a tall screen); down and aside when the guard is broken.
    this.left.position.x += halfW * (halfW < halfH ? 0.28 : 0.52) * this.up - halfW * 0.1 * this.lost;
    this.left.position.y += halfH * 0.44 * this.up - halfH * 0.35 * this.lost;
    this.left.position.z += 0.06 * this.up;
    this.left.rotation.set(0, -0.12 * this.up, 0.5 * this.lost);
    // The arrow on the string, its tail coming back towards you as you draw.
    if (!this.nocked) {
      this.nocked = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.42), new THREE.MeshLambertMaterial({ color: 0x9a7a52 }));
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.05), new THREE.MeshLambertMaterial({ color: 0x8a8f96 }));
      tip.position.z = -0.23;
      const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.04, 0.08), new THREE.MeshLambertMaterial({ color: 0xe6e0d2 }));
      fletch.position.z = 0.18;
      this.nocked.add(shaft, tip, fletch);
      this.group.add(this.nocked);
    }
    this.nocked.visible = pull > 0;
    if (pull > 0) this.nocked.position.set(-0.02, 0.06, 0.02 + pull * 0.14);
  }
}
