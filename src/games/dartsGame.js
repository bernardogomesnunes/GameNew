import * as THREE from 'three';
import { roomAnchor, buildRoom, lambert } from './tavernRoom.js';
import { DARTS, BOARD, LEVELS, sightAt, pointsAt, dartsGold, levelOf } from './dartsRules.js';

/**
 * MINI-16a: darts, the tavern's first game, on the building shell
 * (render/BuildingGame.js), spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md
 * section 4 and owner decisions 3 and 4 (section 7).
 *
 * A board on the tavern room's back wall and a sight that drifts across it on a
 * figure of eight. A tap, or the Throw button, sends the dart to where the
 * sight is now. 3 darts: bull 3 points, inner ring 2, outer ring 1, off 0. Gold
 * is round(points / 3), 9 points pay 3 gold (DuiltGame.tavernRound). The drift
 * is slow, quick or fast; a round of 6 or more opens the next, and 9 at the
 * fastest makes a Champion. Leave cancels: nothing is paid or rested (owner,
 * 12 December).
 */
/** Seconds a dart takes to cross the room, and the beat after the last one lands before the card. */
export const FLIGHT = 0.14, SETTLE = 0.5;
/** The board's centre above the floor, and how far its face stands from the wall. */
const BOARD_Y = 2.1, FACE = 0.12;

const RING_COLORS = { edge: 0x2a1c14, outer: 0xe8d8b0, inner: 0x2f7a3a, bull: 0xc0392b };

export const dartsGame = {
  kind: 'darts',
  title: 'Darts', verb: 'Throw', backdrop: 'ember',
  tool: null,
  // Nearly square on to the board, a little above it.
  dir: new THREE.Vector3(0, 0.14, 1),
  pointLight: null,

  plan(ctx) {
    const { structure } = ctx;
    if (structure?.type !== 'tavern') return { refuse: 'Nothing to work by hand here.' };
    const level = levelOf(structure.darts);
    return {
      anchor: roomAnchor(structure), level, speed: LEVELS[level].speed,
      t: 0, points: 0, thrown: 0, shots: [], flying: [], cool: 0, settle: 0,
      board: null, bullMesh: null, innerMesh: null, sight: null, darts: [],
    };
  },

  build(stage, round) {
    const { anchor } = round;
    this.pointLight = buildRoom(stage, anchor);
    const cx = anchor.x, cy = anchor.y + BOARD_Y, wallZ = anchor.z - 1.6;
    round.face = wallZ + FACE;
    round.centre = new THREE.Vector3(cx, cy, round.face);
    // The board: stacked discs, each a little proud of the one under it.
    const disc = (r, h, color, z) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), lambert(color));
      m.rotation.x = Math.PI / 2;
      m.position.set(cx, cy, z);
      stage.group.add(m);
      return m;
    };
    round.board = disc(BOARD.edge, FACE, RING_COLORS.edge, wallZ + FACE / 2);
    disc(BOARD.outer, 0.02, RING_COLORS.outer, round.face + 0.01);
    round.innerMesh = disc(BOARD.inner, 0.04, RING_COLORS.inner, round.face + 0.02);
    round.bullMesh = disc(BOARD.bull, 0.06, RING_COLORS.bull, round.face + 0.03);
    // The sight: a ring with a dot, in front of the board.
    round.sight = new THREE.Group();
    const lit = new THREE.MeshBasicMaterial({ color: 0xfff4c8, depthTest: false, transparent: true, opacity: 0.95 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.115, 24), lit);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.02, 8), lit);
    ring.renderOrder = dot.renderOrder = 5;
    round.sight.add(ring, dot);
    round.sight.position.set(cx, cy, round.face + 0.12);
    stage.group.add(round.sight);
    // 3 darts, built once and parked out of sight until thrown.
    const shaft = new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), flight = new THREE.BoxGeometry(0.14, 0.02, 0.1);
    const steel = lambert(0xb8bcc2), red = lambert(0xc0392b);
    for (let i = 0; i < DARTS; i++) {
      const d = new THREE.Group();
      const s = new THREE.Mesh(shaft, steel);
      s.rotation.x = Math.PI / 2;
      const f = new THREE.Mesh(flight, red);
      f.position.z = 0.2;
      d.add(s, f);
      d.visible = false;
      stage.group.add(d);
      round.darts.push(d);
    }
    this.place(round);
    return new THREE.Box3(new THREE.Vector3(cx - 1.35, cy - 1.35, wallZ - 0.1), new THREE.Vector3(cx + 1.35, cy + 1.35, wallZ + 0.7));
  },

  /** The board is the one target; a tap anywhere throws, as the sight, not the finger, aims. */
  targets: (round) => [round.board],

  hit(round, target, tool, point) {
    if (round.thrown >= DARTS || round.cool > 0) return null;
    const { x, y } = sightAt(round.t, round.speed);
    const pts = pointsAt(x, y);
    const at = new THREE.Vector3(round.centre.x + x, round.centre.y + y, round.face + 0.03);
    const dart = round.darts[round.thrown];
    round.shots.push({ x, y, points: pts });
    round.points += pts;
    round.thrown++;
    round.cool = FLIGHT;
    round.flying.push({ dart, t: 0, from: new THREE.Vector3(round.centre.x + x * 0.4, round.centre.y - 1.5, round.face + 2.6), to: at });
    dart.visible = true;
    // The shell plays the event now: the flight is 0.14 s, short enough to read as one throw.
    return this.landing(round, pts, at);
  },

  /** What the board does when a dart lands: the bull cracks, the rings chip, a miss is a thud in the wall. */
  landing(round, pts, at) {
    if (pts === 3) return { fx: 'crack', at, color: RING_COLORS.bull, sound: 'wood', mesh: round.bullMesh };
    if (pts === 2) return { fx: 'chip', at, color: 0x4fae5c, sound: 'wood', mesh: round.innerMesh };
    if (pts === 1) return { fx: 'chip', at, color: RING_COLORS.outer, sound: 'wood' };
    return { fx: 'miss', at };
  },

  update(round, dt) {
    round.t += dt;
    round.cool = Math.max(0, round.cool - dt);
    for (const f of [...round.flying]) {
      f.t = Math.min(FLIGHT, f.t + dt);
      const k = f.t / FLIGHT;
      f.dart.position.lerpVectors(f.from, f.to, k);
      if (k >= 1) {
        round.flying.splice(round.flying.indexOf(f), 1);
        f.dart.position.z += 0.1; // the shaft stands out of the board
      } else f.dart.position.y += Math.sin(k * Math.PI) * 0.35;
    }
    if (round.thrown >= DARTS && !round.flying.length) round.settle += dt;
    this.place(round);
  },

  /** Puts the sight where the drift has it, hides it once the last dart is thrown. */
  place(round) {
    if (!round.sight) return;
    const { x, y } = sightAt(round.t, round.speed);
    round.sight.position.x = round.centre.x + x;
    round.sight.position.y = round.centre.y + y;
    round.sight.visible = round.thrown < DARTS;
  },

  made: (round) => (dartsGold(round.points) > 0 ? { gold: dartsGold(round.points) } : {}),
  progress: (round) => round.thrown / DARTS,
  done: (round) => round.thrown >= DARTS && round.settle >= SETTLE,
  finish: (ctx, round) => ctx.game.tavernRound(ctx.structure, 'darts', dartsGold(round.points), { points: round.points }),

  hint(round) {
    if (round.thrown >= DARTS) return `${round.points} points.`;
    const lvl = LEVELS[round.level].name;
    return `Dart ${round.thrown + 1} of ${DARTS}. ${round.thrown ? `${round.points} points. ` : ''}Tap when the sight is on the bull. ${lvl} drift.`;
  },
};
