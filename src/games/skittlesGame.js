import * as THREE from 'three';
import { roomAnchor, buildRoom } from './tavernRoom.js';
import { Kit, LOOKS, look, barrel, Shadows } from '../render/gameKit.js';
import { pixelled } from '../render/pixelRound.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { BALLS, PINS, BALL_Z, BALL_R, FRONT_Z, LANE_HALF, PIN_SPOTS, roll, skittlesGold } from './skittlesRules.js';

/**
 * MINI-16b: skittles, the Inn's game, on the building shell (render/BuildingGame.js),
 * spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 4
 * and owner decisions 3 and 4 (section 7).
 *
 * A short lane in the tavern room and 9 pins in a diamond. 2 balls. A tap on the
 * lane aims the ball (left or right sets the line, depth sets the power; the
 * Roll button rolls down the middle at the pins' heart). Pins knocked by the
 * ball knock their neighbours (skittlesRules.roll). Gold is floor(pins / 3):
 * 9 pins pay 3 gold (DuiltGame.tavernRound). Leave cancels: nothing is paid or
 * rested (owner, 12 December).
 */
/** Seconds the ball takes down the lane, and the beat after the last pin falls before the card. */
export const ROLL_TIME = 0.8, SETTLE = 0.7;
const LAST_Z = FRONT_Z - 1.6;
const PIN_COLOR = 0xf3e6c8;

/** A turned pin, 0.72 high, painted: a red band at the neck and one round the belly. Standing on y = 0. */
function pinGeometry() {
  const p = [[0.0001, 0], [0.075, 0], [0.1, 0.05], [0.135, 0.19], [0.12, 0.31], [0.07, 0.43], [0.052, 0.5], [0.075, 0.58], [0.078, 0.63], [0.05, 0.69], [0.0001, 0.715]];
  const smooth = new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(26).map((v) => new THREE.Vector2(Math.max(0.0001, v.x), v.y));
  const k = new Kit();
  k.shape(new THREE.LatheGeometry(smooth, 12), null, [0, 0, 0], { paint: (x, y) => ((y > 0.42 && y < 0.53) || (y > 0.2 && y < 0.25) ? 0xc8372d : y < 0.03 ? 0xb8a37c : PIN_COLOR) });
  return k.geometry();
}

/** The ball: dark polished wood with a pale band and two finger holes. */
function ballGeometry() {
  const k = new Kit(), r = BALL_R;
  k.shape(new THREE.SphereGeometry(r, 20, 14), null, [0, 0, 0], { paint: (x, y) => (Math.abs(y) < r * 0.16 ? 0xe2b04a : 0x7c3524) });
  for (const x of [-0.3, 0.3]) k.shape(new THREE.CircleGeometry(r * 0.13, 10), 0x1c0f0b, [x * r, r * 0.45, r * 0.85], { rot: [-0.5, x * 0.4, 0] });
  return k.geometry();
}

export const skittlesGame = {
  kind: 'skittles',
  title: 'Skittles', verb: 'Roll', backdrop: 'ember',
  tool: null,
  mood: 'tavern',
  closed: true,
  // Down the lane from behind the ball, high enough to see the diamond.
  dir: new THREE.Vector3(0, 0.62, 1),
  pointLight: null,

  plan(ctx) {
    const { structure } = ctx;
    if (structure?.type !== 'tavern') return { refuse: 'Nothing to work by hand here.' };
    return {
      anchor: roomAnchor(structure), rand: ctx.rand ?? Math.random,
      standing: PIN_SPOTS.map(() => true), down: 0, balls: 0, shots: [],
      t: 0, cool: 0, settle: 0, anim: null,
      lane: null, marker: null, ball: null, pins: [],
    };
  },

  build(stage, round) {
    const { anchor } = round;
    const ax = anchor.x, ay = anchor.y, az = anchor.z, mid = -0.65, long = 6.6;
    round.room = buildRoom(stage, anchor, {
      w: 5, back: 4.5, depth: 15, shelf: 2.3,
      lamps: [{ x: -1.15, z: -3.3, drop: 0.7 }, { x: 1.15, z: -3.3, drop: 0.7 }],
      barrels: [[-1.85, -3.85, true], [1.85, -3.85, true], [-1.95, -2.9], [1.95, -2.9]],
      dress(k) {
        // The lane: 8 long boards, pale and dark in turn, between two gutters and two rails.
        const n = 8, bw = (LANE_HALF * 2) / n;
        for (let i = 0; i < n; i++) k.box(look(7, [0xe2b57e, 0xd4a26a, 0xdcae76][i % 3]), [bw - 0.012, 0.03, long], [-LANE_HALF + bw * (i + 0.5), 0.015, mid], { ao: 0, turn: true, cells: true });
        for (const s of [-1, 1]) {
          k.box(LOOKS.deepPlank(), [0.24, 0.02, long], [s * (LANE_HALF + 0.12), 0.01, mid], { ao: 0 });
          k.box(LOOKS.beam(), [0.12, 0.2, long + 0.1], [s * (LANE_HALF + 0.3), 0.1, mid], { ao: 0.35 });
          k.box(LOOKS.beam(), [0.2, 0.62, 0.2], [s * (LANE_HALF + 0.3), 0.31, mid - long / 2]);
        }
        // The backstop: a padded board behind the pins. The foul line and three arrows to aim by.
        k.box(look(7, 0x7a2f2a), [LANE_HALF * 2 + 0.5, 0.55, 0.12], [0, 0.3, mid - long / 2 - 0.02], { ao: 0.45 });
        k.box(LOOKS.brass, [LANE_HALF * 2 + 0.5, 0.05, 0.16], [0, 0.6, mid - long / 2 - 0.02]);
        k.box(0x8c2f26, [LANE_HALF * 2, 0.008, 0.05], [0, 0.032, BALL_Z - 0.3], { ao: 0 });
        for (const x of [-0.5, 0, 0.5]) for (const s of [-1, 1]) k.box(0x8c4a2c, [0.05, 0.008, 0.2], [x + s * 0.05, 0.032, 0.35 - Math.abs(x) * 0.5], { rot: [0, s * 0.6, 0], ao: 0 });
      },
    });
    this.pointLight = round.room.light;
    // What a tap on the lane meets: a clear sheet over the boards.
    round.lane = new THREE.Mesh(new THREE.BoxGeometry(LANE_HALF * 2, 0.02, long), new THREE.MeshBasicMaterial({ visible: false }));
    round.lane.position.set(ax, ay + 0.02, az + mid);
    stage.group.add(round.lane);
    // Where the Roll button aims: the middle of the diamond.
    round.marker = new THREE.Mesh(pixelled(new THREE.TorusGeometry(0.145, 0.025)), new THREE.MeshBasicMaterial({ color: 0xffd75a, transparent: true, opacity: 0.8, fog: false, depthWrite: false }));
    round.marker.rotation.x = -Math.PI / 2;
    round.marker.position.set(ax, ay + 0.04, az + LAST_Z + 0.4);
    stage.group.add(round.marker);
    round.ball = new THREE.Mesh(ballGeometry(), gameMaterial());
    stage.group.add(round.ball);
    const geo = pinGeometry(), mat = gameMaterial();
    for (const spot of PIN_SPOTS) {
      const pivot = new THREE.Group();
      pivot.position.set(ax + spot.x, ay + 0.03, az + spot.z);
      pivot.add(new THREE.Mesh(geo, mat));
      stage.group.add(pivot);
      round.pins.push({ pivot, fall: null });
    }
    round.shade = new Shadows(stage.group, PINS + 1, { opacity: 0.55 });
    this.place(round);
    this.shadows(round);
    return new THREE.Box3(new THREE.Vector3(ax - 1.2, ay, az - 3.6), new THREE.Vector3(ax + 1.2, ay + 0.75, az + 2.1));
  },

  /** A soft shadow under every standing pin and the ball; a pin's goes as it falls. */
  shadows(round) {
    const { anchor } = round, y = anchor.y + 0.036;
    round.pins.forEach((p, i) => round.shade.set(i, p.pivot.position.x, y, p.pivot.position.z, p.pivot.visible && !(p.fall?.ang > 0.3) ? 0.5 : 0));
    round.shade.set(PINS, round.ball.position.x, y, round.ball.position.z, round.ball.visible ? BALL_R * 3.4 : 0);
  },

  /** The marker first (the Roll button taps it), then the lane. */
  targets: (round) => [round.marker, round.lane],

  hit(round, target, tool, point) {
    if (round.cool > 0 || round.balls >= BALLS || !point) return null;
    const { anchor } = round;
    const r = roll(point.x - anchor.x, point.z - anchor.z, round.standing, round.rand);
    if (!r.ok) return null;
    round.balls++;
    round.cool = ROLL_TIME + 0.9;
    round.anim = { t: 0, r, ball: round.balls };
    // The nearer a pin is down the line, the sooner it falls; knock-ons come a beat after.
    r.fell.forEach((i, k) => {
      const p = PIN_SPOTS[i];
      const along = Math.max(0, Math.min(1, (BALL_Z - p.z) / (BALL_Z - r.to.z)));
      round.standing[i] = false;
      round.pins[i].fall = { t: -(along * ROLL_TIME + 0.05 * k), ang: 0, dx: p.x * 0.5 + (r.to.x - r.from.x) * 0.15, dz: -1 };
    });
    round.down += r.fell.length;
    const n = r.fell.length;
    const at = new THREE.Vector3(anchor.x, anchor.y + 0.3, anchor.z + FRONT_Z - 0.8);
    if (!n) return { fx: 'miss', at: new THREE.Vector3(anchor.x + r.to.x, anchor.y + 0.1, anchor.z + r.to.z) };
    return { fx: n >= 4 ? 'crack' : 'chip', at, color: PIN_COLOR, sound: 'wood' };
  },

  update(round, dt) {
    round.t += dt;
    round.cool = Math.max(0, round.cool - dt);
    const a = round.anim;
    if (a) {
      a.t += dt;
      const k = Math.min(1, a.t / ROLL_TIME);
      round.ball.position.set(round.anchor.x + a.r.from.x + (a.r.to.x - a.r.from.x) * k, round.anchor.y + BALL_R + 0.03, round.anchor.z + a.r.from.z + (a.r.to.z - a.r.from.z) * k);
      round.ball.rotation.x -= dt * 22;
      // The pins that fell on the last roll are cleared once everything has stopped.
      if (round.cool === 0) {
        round.pins.forEach((p, i) => { if (p.fall && !round.standing[i]) p.pivot.visible = false; });
        round.anim = null;
        this.place(round);
      }
    }
    for (const p of round.pins) {
      if (!p.fall) continue;
      p.fall.t += dt;
      if (p.fall.t <= 0) continue;
      p.fall.ang = Math.min(Math.PI / 2, p.fall.ang + dt * (2.5 + p.fall.ang * 9)); // slow to tip, quick to land
      const len = Math.hypot(p.fall.dx, p.fall.dz) || 1;
      p.pivot.quaternion.setFromAxisAngle(new THREE.Vector3(p.fall.dz / len, 0, -p.fall.dx / len), p.fall.ang);
    }
    const beat = 0.5 + 0.5 * Math.sin(round.t * 5);
    round.marker.visible = !round.anim && !this.finished(round);
    round.marker.material.opacity = 0.55 + 0.35 * beat;
    round.marker.scale.setScalar(1 + 0.12 * beat);
    this.shadows(round);
    round.room.glow(round.t);
    if (this.finished(round) && !round.anim) round.settle += dt;
  },

  /** Puts the ball back at the start of the lane. */
  place(round) {
    if (!round.ball || round.anim) return;
    round.ball.position.set(round.anchor.x, round.anchor.y + BALL_R + 0.03, round.anchor.z + BALL_Z);
    round.ball.visible = round.balls < BALLS && round.down < PINS;
  },

  finished: (round) => round.balls >= BALLS || round.down >= PINS,

  made: (round) => (skittlesGold(round.down) > 0 ? { gold: skittlesGold(round.down) } : {}),
  progress: (round) => (round.down >= PINS ? 1 : round.balls / BALLS),
  done(round) { return this.finished(round) && !round.anim && round.settle >= SETTLE; },
  finish: (ctx, round) => ctx.game.tavernRound(ctx.structure, 'skittles', skittlesGold(round.down), { pins: round.down }),

  hint(round) {
    if (this.finished(round)) return `${round.down} pins down.`;
    return `Ball ${round.balls + 1} of ${BALLS}. ${round.down} of ${PINS} pins down. Tap the lane: left or right aims, deeper hits harder.`;
  },
};
