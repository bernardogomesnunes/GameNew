import * as THREE from 'three';
import { roomAnchor, buildRoom } from './tavernRoom.js';
import { Kit, LOOKS, look, barrel, mug, Shadows } from '../render/gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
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

const RING_COLORS = { edge: 0x1d1a1e, outer: 0xf0e0ba, inner: 0x2f8a48, bull: 0xd23a2e };
/** The board is 20 slices, in the order round a real one, the top slice first. */
const NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** 3 by 5 digits, a row of bits each from the top. */
const DIGITS = { 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 7, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 1, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7] };

/** The board is a mosaic, this many squares to a block. */
const SQUARE = 1 / 32;

/** Squares facing +z at height `z`, out to radius `far`: `color(r, angle)` for each, or null for none. Every square is a shade of its own. */
function mosaic(kit, far, z, color) {
  const n = Math.ceil(far / SQUARE);
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
    const x = (i + 0.5) * SQUARE, y = (j + 0.5) * SQUARE, c = color(Math.hypot(x, y), Math.atan2(y, x));
    if (c == null) continue;
    const shade = [0.93, 1, 1.05][Math.abs((i * 73 + j * 151 + i * j * 7) % 3)];
    const hex = [16, 8, 0].reduce((s, b) => s | (Math.min(255, Math.round(((c >> b) & 255) * shade)) << b), 0);
    kit.box(hex, [SQUARE, SQUARE, 0.012], [x, y, z], { ao: 0, skip: [0, 1, 2, 3, 5] });
  }
}

/** A flat ring from radius `r0` to `r1`, its 20 slices painted turn about in colours `a` and `b`, with a wire round its rim. */
function slices(kit, r0, r1, a, b, z, wire = 0xd6d9df) {
  mosaic(kit, r1, z, (r, t) => (r > r1 || r <= r0 ? null : r > r1 - SQUARE ? wire : Math.floor((t + Math.PI / 20 + Math.PI * 4) / (Math.PI / 10)) % 2 ? a : b));
}

/** The board's face without its two scoring middles: rim, number ring, outer slices. Facing +z, middle at the origin. */
function boardKit() {
  const k = new Kit(), wire = 0xd6d9df;
  k.shape(new THREE.CylinderGeometry(BOARD.edge + 0.16, BOARD.edge + 0.2, FACE + 0.02, 40), look(7, 0x6a3f26), [0, 0, -FACE / 2 - 0.01], { rot: [Math.PI / 2, 0, 0], rep: [8, 0.4] });
  k.shape(new THREE.CylinderGeometry(BOARD.edge + 0.1, BOARD.edge + 0.1, FACE, 40), RING_COLORS.edge, [0, 0, -FACE / 2 + 0.01], { rot: [Math.PI / 2, 0, 0] });
  slices(k, BOARD.inner, BOARD.outer, 0x3a3640, RING_COLORS.outer, 0.014);
  for (let i = 0; i < 20; i++) {
    // The numbers stand upright round the rim, as blocks.
    const b = Math.PI / 2 - i * (Math.PI / 10), text = String(NUMBERS[i]), px = 0.023, cx = Math.cos(b) * (BOARD.edge - 0.03), cy = Math.sin(b) * (BOARD.edge - 0.03);
    [...text].forEach((ch, n) => DIGITS[ch].forEach((row, y) => { for (let x = 0; x < 3; x++) if (row & (4 >> x)) k.box(0xf2ead8, [px, px, 0.012], [cx + (n * 4 + x - (text.length * 4 - 2) / 2) * px, cy + (2 - y) * px, 0.02], { ao: 0, skip: [0, 1, 2, 3, 5] }); }));
  }
  return k;
}

/** A dart along z, its point at the origin and its flights toward +z. */
function dartGeometry() {
  const k = new Kit(), flight = 0xe23b34;
  k.shape(new THREE.CylinderGeometry(0.006, 0.018, 0.16, 6), LOOKS.steel, [0, 0, 0.08], { rot: [-Math.PI / 2, 0, 0] });
  k.shape(new THREE.CylinderGeometry(0.036, 0.03, 0.2, 8), LOOKS.brass, [0, 0, 0.24], { rot: [Math.PI / 2, 0, 0] });
  for (const z of [0.18, 0.24, 0.3]) k.shape(new THREE.CylinderGeometry(0.041, 0.041, 0.02, 8), 0xa87a2c, [0, 0, z], { rot: [Math.PI / 2, 0, 0] });
  k.shape(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 6), 0x2b2a30, [0, 0, 0.43], { rot: [Math.PI / 2, 0, 0] });
  for (const r of [Math.PI / 4, -Math.PI / 4]) {
    k.box(flight, [0.24, 0.014, 0.16], [0, 0, 0.55], { rot: [0, 0, r], ao: 0 });
    k.box(0xf7efdf, [0.24, 0.016, 0.035], [0, 0, 0.57], { rot: [0, 0, r], ao: 0 });
  }
  return k.geometry();
}

export const dartsGame = {
  kind: 'darts',
  title: 'Darts', verb: 'Throw', backdrop: 'ember',
  tool: null,
  mood: 'tavern',
  closed: true,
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
    const cx = anchor.x, cy = anchor.y + BOARD_Y, wallZ = anchor.z - 1.6;
    round.room = buildRoom(stage, anchor, {
      waist: 0.62,
      lamps: [{ x: 1.52, z: -0.75, drop: 0.35, s: 0.95 }, { x: -1.52, z: -0.75, drop: 0.35, s: 0.95 }],
      dress(k) {
        // Behind the board: a square of dark boards in a frame, so a stray dart finds wood.
        k.box(LOOKS.deepPlank(), [2.9, 2.75, 0.05], [0, BOARD_Y, -1.6 + 0.025], { ao: 0.1 });
        for (const s of [-1, 1]) k.box(LOOKS.beam(), [0.1, 2.85, 0.1], [s * 1.45, BOARD_Y, -1.55]);
        for (const y of [-1, 1]) k.box(LOOKS.beam(), [3, 0.1, 0.1], [0, BOARD_Y + y * 1.4, -1.55]);
        // Under it: a barrel table with two mugs, a stool and a stack of barrels.
        barrel(k, [-1.0, 0, -0.55], 0.72, 0.34);
        k.shape(new THREE.CylinderGeometry(0.46, 0.46, 0.07, 16), LOOKS.darkPlank(), [-1.0, 0.75, -0.55], { rep: [1, 1] });
        mug(k, [-1.13, 0.785, -0.48], 0.9);
        mug(k, [-0.83, 0.785, -0.62], 0.9);
        barrel(k, [1.25, 0, -0.95], 0.95, 0.4);
        barrel(k, [0.55, 0, -1.08], 0.8, 0.33);
      },
    });
    this.pointLight = round.room.light;
    round.shade = new Shadows(stage.group, 4, { opacity: 0.55 });
    [[-1, -0.55, 1.3], [1.25, -0.95, 1.4], [0.55, -1.08, 1.15]].forEach(([x, z, w], i) => round.shade.set(i, anchor.x + x, anchor.y + 0.012, anchor.z + z, w));
    round.face = wallZ + FACE;
    round.centre = new THREE.Vector3(cx, cy, round.face);
    const put = (kit, z = round.face) => { const m = kit.mesh(); m.position.set(cx, cy, z); stage.group.add(m); return m; };
    round.board = put(boardKit());
    // The two scoring middles are their own meshes, so each can light up when it is hit.
    const inner = new Kit(), bull = new Kit();
    slices(inner, BOARD.bull, BOARD.inner, 0xb8352c, RING_COLORS.inner, 0.03);
    bull.shape(new THREE.CylinderGeometry(BOARD.bull, BOARD.bull, 0.045, 24), RING_COLORS.bull, [0, 0, 0.03], { rot: [Math.PI / 2, 0, 0] });
    bull.shape(new THREE.CylinderGeometry(BOARD.bull * 0.42, BOARD.bull * 0.42, 0.05, 20), 0xffd34a, [0, 0, 0.034], { rot: [Math.PI / 2, 0, 0] });
    round.innerMesh = put(inner);
    round.bullMesh = put(bull);
    // The sight: a bright ring with four ticks and a dot, always in front.
    const eye = new Kit(), gold = 0xfff0b0;
    eye.shape(new THREE.TorusGeometry(0.13, 0.014, 6, 28), gold);
    eye.shape(new THREE.CircleGeometry(0.026, 12), 0xff5a4a, [0, 0, 0.002]);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) eye.box(gold, x ? [0.09, 0.022, 0.01] : [0.022, 0.09, 0.01], [x * 0.185, y * 0.185, 0], { ao: 0 });
    round.sight = eye.mesh({ lit: false, depthTest: false, transparent: true, fog: false });
    round.sight.renderOrder = 5;
    round.sight.position.set(cx, cy, round.face + 0.12);
    stage.group.add(round.sight);
    // 3 darts, built once and parked out of sight until thrown.
    const geo = dartGeometry();
    for (let i = 0; i < DARTS; i++) {
      const d = new THREE.Mesh(geo, gameMaterial());
      d.scale.setScalar(1.35);
      d.visible = false;
      stage.group.add(d);
      round.darts.push(d);
    }
    this.place(round);
    return new THREE.Box3(new THREE.Vector3(cx - 1.25, cy - 1.25, wallZ), new THREE.Vector3(cx + 1.25, cy + 1.25, wallZ + 0.4));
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
      f.dart.rotation.set(0.12 * k, 0, k * 2.5);
      if (k >= 1) {
        round.flying.splice(round.flying.indexOf(f), 1);
        f.dart.rotation.set(0.16, (f.to.x - round.centre.x) * 0.18, 2.5);
        f.shiver = 0.35;
        round.stuck = f;
      } else f.dart.position.y += Math.sin(k * Math.PI) * 0.35;
    }
    // A dart that has just stuck shivers and stills.
    if (round.stuck?.shiver > 0) {
      round.stuck.shiver -= dt;
      round.stuck.dart.rotation.x = 0.16 + 0.12 * Math.max(0, round.stuck.shiver) * Math.sin(round.t * 70);
    }
    round.room?.glow(round.t);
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
