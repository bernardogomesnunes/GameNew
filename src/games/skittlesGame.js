import * as THREE from 'three';
import { roomAnchor, buildRoom, lambert } from './tavernRoom.js';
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
const PIN_COLOR = 0xe9dcc0, BALL_COLOR = 0x2c2a30;

const pinGeometry = () => new THREE.LatheGeometry([[0.05, 0], [0.085, 0.12], [0.06, 0.3], [0.045, 0.38], [0.06, 0.45], [0.04, 0.52], [0.0, 0.54]].map(([x, y]) => new THREE.Vector2(x, y)), 8);

export const skittlesGame = {
  kind: 'skittles',
  title: 'Skittles', verb: 'Roll', backdrop: 'ember',
  tool: null,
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
    this.pointLight = buildRoom(stage, anchor, { back: 4.6, depth: 18 });
    const ax = anchor.x, ay = anchor.y, az = anchor.z;
    const slab = (color, w, d, x, z, y = 0.01) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), lambert(color));
      m.position.set(ax + x, ay + y, az + z);
      stage.group.add(m);
      return m;
    };
    round.lane = slab(0xc79a62, LANE_HALF * 2, 6.6, 0, -0.65);
    for (const x of [-1, 1]) slab(0x3a2616, 0.28, 6.6, x * (LANE_HALF + 0.14), -0.65);
    // Where the Roll button aims: the middle of the diamond.
    round.marker = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.14, 20), new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0.55 }));
    round.marker.rotation.x = -Math.PI / 2;
    round.marker.position.set(ax, ay + 0.03, az + LAST_Z + 0.4);
    stage.group.add(round.marker);
    round.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 12, 8), lambert(BALL_COLOR));
    stage.group.add(round.ball);
    const geo = pinGeometry(), mat = lambert(PIN_COLOR);
    for (const spot of PIN_SPOTS) {
      const pivot = new THREE.Group();
      pivot.position.set(ax + spot.x, ay + 0.02, az + spot.z);
      pivot.add(new THREE.Mesh(geo, mat));
      stage.group.add(pivot);
      round.pins.push({ pivot, fall: null });
    }
    this.place(round);
    return new THREE.Box3(new THREE.Vector3(ax - 1.35, ay, az - 3.75), new THREE.Vector3(ax + 1.35, ay + 0.7, az + 2.2));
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
      round.ball.position.set(round.anchor.x + a.r.from.x + (a.r.to.x - a.r.from.x) * k, round.anchor.y + BALL_R, round.anchor.z + a.r.from.z + (a.r.to.z - a.r.from.z) * k);
      round.ball.rotation.x -= dt * 9;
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
      p.fall.ang = Math.min(Math.PI / 2, p.fall.ang + dt * 7);
      const len = Math.hypot(p.fall.dx, p.fall.dz) || 1;
      p.pivot.quaternion.setFromAxisAngle(new THREE.Vector3(p.fall.dz / len, 0, -p.fall.dx / len), p.fall.ang);
    }
    if (this.finished(round) && !round.anim) round.settle += dt;
  },

  /** Puts the ball back at the start of the lane. */
  place(round) {
    if (!round.ball || round.anim) return;
    round.ball.position.set(round.anchor.x, round.anchor.y + BALL_R, round.anchor.z + BALL_Z);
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
