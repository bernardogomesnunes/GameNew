import * as THREE from 'three';
import { Kit, LOOKS, look, blockMesh, Shadows } from '../render/gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { FAIR_BASE, buildTent, flags, showPrize, tentAnchor } from './fairTent.js';
import { BLOWS, RINGS, lightAt, blowPoints } from './fairRules.js';
import { ticketsFor } from '../config/fair.js';

/**
 * AGE-6: ring the bell, the third fair game, on the building shell. A light
 * runs up and down the tower. Tap when it is at the top: the mallet comes down
 * and the puck flies as high as the light was. 3 blows, each light faster than
 * the last; a blow is worth up to 100.
 */
export const SWING = 0.16, RISE = 0.5, HANG = 0.55, SETTLE = 0.5;
const LAMPS = 24, FOOT = 0.62, TOP = 3.55, LAMP_X = 0.33;
const LEVELS = [0x4f9a58, 0x4f9a58, 0x3f78b8, 0x3f78b8, 0xeab83c, 0xe8843a, 0xc8443a];

export const bellGame = {
  ...FAIR_BASE,
  kind: 'bell', title: 'Ring the Bell', verb: 'Strike',
  dir: new THREE.Vector3(0.1, 0.12, 1),

  plan(ctx) {
    if (ctx.structure?.type !== 'fairground') return { refuse: 'That game is not played here.' };
    return { anchor: tentAnchor(ctx.structure), t: 0, clock: 0, points: 0, blows: [], swing: null, ring: 0, settle: 0, events: [], lamps: null };
  },

  build(stage, round) {
    const { anchor } = round, { x: ax, y: ay, z: az } = anchor;
    round.room = buildTent(stage, anchor, {
      w: 5.6, h: 5.1, back: 1.9, cloth: 'red', lamps: [{ x: -1.45, z: -0.7, drop: 0.7 }, { x: 1.45, z: -0.7, drop: 0.7 }], string: false,
      dress(k) {
        flags(k, -2.8, 0, 4.75, -1.4, { sag: 0.35 });
        flags(k, 0, 2.8, 4.75, -1.4, { sag: 0.35 });
        // The tower: a dark board, a brass edge, 7 painted plates that go from green to red.
        k.box(LOOKS.deepPlank(), [1.0, 4.1, 0.16], [0, 2.05, -0.55], { ao: 0.15, cells: true, turn: true });
        for (const s of [-1, 1]) k.box(LOOKS.brass, [0.07, 4.1, 0.2], [s * 0.52, 2.05, -0.55], { ao: 0.1 });
        LEVELS.forEach((c, i) => {
          const y = FOOT + ((TOP - FOOT) * (i + 0.5)) / LEVELS.length;
          k.box(c, [0.3, 0.36, 0.03], [-0.24, y, -0.46], { ao: 0.12 });
          k.box(0xf7ecd0, [0.2, 0.05, 0.02], [-0.24, y, -0.44], { ao: 0 });
          k.box(0xf7ecd0, [0.12, 0.05, 0.02], [-0.24, y + 0.09, -0.44], { ao: 0 });
        });
        // The groove the puck runs in, and the row of lamps' dark sockets.
        k.box(0x1f1613, [0.13, TOP - FOOT + 0.35, 0.03], [0.06, (TOP + FOOT) / 2 + 0.05, -0.465], { ao: 0 });
        k.box(0x2b1d16, [0.17, TOP - FOOT + 0.2, 0.03], [LAMP_X, (TOP + FOOT) / 2, -0.465], { ao: 0 });
        // The crown over the bell, and the foot with its sprung pad.
        k.box(look(7, 0xa8382e), [1.35, 0.14, 0.4], [0, 4.16, -0.5]);
        for (let i = 0; i < 5; i++) k.box(LOOKS.brass, [0.14, 0.14 + (i % 2 ? 0 : 0.12), 0.14], [-0.52 + i * 0.26, 4.3 + (i % 2 ? 0 : 0.06), -0.45], { ao: 0 });
        k.box(LOOKS.beam(), [1.5, 0.3, 1.0], [0, 0.15, -0.3], { ao: 0.3 });
        k.box(LOOKS.iron, [0.5, 0.05, 0.5], [0.06, 0.325, 0.0]);
        // Two prizes and a barrel of mallets, so the tent is not bare.
        showPrize(k, 'plush_bear', [-1.75, 0, -1.0], 1.0);
        showPrize(k, 'carousel_horse', [1.8, 0, -1.1], 1.15);
      },
    });
    this.pointLight = round.room.light;
    round.lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.095, 0.075, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), LAMPS);
    round.lamps.frustumCulled = false;
    const m = new THREE.Matrix4();
    for (let i = 0; i < LAMPS; i++) { round.lamps.setMatrixAt(i, m.makeTranslation(ax + LAMP_X, ay + this.height(i / (LAMPS - 1)), az - 0.435)); round.lamps.setColorAt(i, new THREE.Color(0x3a2c22)); }
    round.puck = blockMesh(0xd8483e, [0.19, 0.12, 0.12], [ax + 0.06, ay + FOOT, az - 0.42]);
    round.pad = blockMesh(0xc8443a, [0.36, 0.09, 0.36], [ax + 0.06, ay + 0.395, az]);
    // The bell: a stepped round of brass with a dark lip.
    const bell = new Kit();
    bell.shape(new THREE.CylinderGeometry(0.09, 0.17, 0.12, 14), LOOKS.brass, [0, 0.16, 0]);
    bell.shape(new THREE.CylinderGeometry(0.17, 0.2, 0.14, 14), 0xeabf55, [0, 0.03, 0]);
    bell.shape(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 14), 0xa87a2c, [0, -0.06, 0]);
    bell.box(LOOKS.iron, [0.06, 0.08, 0.06], [0, 0.26, 0]);
    round.bell = new THREE.Mesh(bell.geometry(), gameMaterial());
    round.bell.position.set(ax + 0.06, ay + 3.86, az - 0.28);
    // The mallet turns about the hands at its end.
    const mallet = new Kit();
    mallet.box(look(7, 0xc79a63), [0.07, 0.95, 0.07], [0, 0.48, 0], { ao: 0.1 });
    mallet.box(look(7, 0x8a5230), [0.24, 0.24, 0.44], [0, 1.0, 0], { ao: 0.15 });
    for (const z of [-0.2, 0.2]) mallet.box(LOOKS.brass, [0.26, 0.26, 0.05], [0, 1.0, z], { ao: 0 });
    round.mallet = new THREE.Mesh(mallet.geometry(), gameMaterial());
    round.mallet.position.set(ax + 0.95, ay + 0.55, az + 0.25);
    round.mallet.rotation.order = 'YXZ';
    round.mark = blockMesh(0xffd75a, [0.12, 0.05, 0.05], [0, 0, 0], { ao: 0 }, { lit: false });
    round.mark.visible = false;
    round.wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ visible: false }));
    round.wall.position.set(ax, ay + 2.4, az + 0.6);
    stage.group.add(round.lamps, round.puck, round.pad, round.bell, round.mallet, round.mark, round.wall);
    round.shade = new Shadows(stage.group, 3, { opacity: 0.5 });
    [[-1.75, -1.0, 1.1], [1.8, -1.1, 1.3], [0, -0.2, 2]].forEach(([x, z, w], i) => round.shade.set(i, ax + x, ay + 0.012, az + z, w));
    this.place(round);
    return new THREE.Box3(new THREE.Vector3(ax - 0.85, ay, az - 0.6), new THREE.Vector3(ax + 1.0, ay + 4.45, az + 0.2));
  },

  /** The height above the floor of level 0 to 1. */
  height: (level) => FOOT + (TOP - FOOT) * level,
  targets: (round) => [round.wall],

  hit(round) {
    if (round.swing || round.blows.length >= BLOWS) return null;
    round.swing = { t: 0, level: lightAt(round.t, round.blows.length), hit: false };
    return null;
  },

  update(round, dt) {
    round.clock += dt;
    const s = round.swing, { anchor } = round;
    if (!s) round.t += dt;
    else {
      s.t += dt;
      if (!s.hit && s.t >= SWING) {
        s.hit = true;
        round.events.push({ fx: 'chip', at: new THREE.Vector3(anchor.x + 0.06, anchor.y + 0.45, anchor.z), color: 0xd8a060, sound: 'wood' });
      }
      if (s.hit && !s.top && s.t >= SWING + RISE * s.level) {
        s.top = true;
        const p = blowPoints(s.level), at = new THREE.Vector3(anchor.x + 0.06, anchor.y + this.height(s.level), anchor.z - 0.3);
        round.points += p;
        round.blows.push(p);
        round.best = Math.max(round.best ?? 0, s.level);
        if (s.level >= RINGS) { round.ring = 1; round.events.push({ fx: 'glow', at: at.setY(anchor.y + 3.86) }); } else round.events.push({ fx: 'spark', at, color: 0xffd75a });
      }
      if (s.t >= SWING + RISE * s.level * 2 + HANG) { round.swing = null; round.t = 0; }
    }
    round.ring = Math.max(0, round.ring - dt * 0.8);
    round.room?.glow(round.clock);
    if (round.blows.length >= BLOWS && !round.swing) round.settle += dt;
    this.place(round);
  },
  drain(round) { const out = round.events; round.events = []; return out; },

  place(round) {
    if (!round.lamps) return;
    const { anchor, swing: s } = round, over = round.blows.length >= BLOWS && !s, c = new THREE.Color();
    const light = s ? s.level : over ? -1 : lightAt(round.t, round.blows.length), n = light * (LAMPS - 1);
    for (let i = 0; i < LAMPS; i++) {
      const near = Math.max(0, 1 - Math.abs(i - n) / 2.2), top = i / (LAMPS - 1) >= RINGS;
      round.lamps.setColorAt(i, c.setHex(top ? 0x6a3a24 : 0x3a2c22).lerp(new THREE.Color(top ? 0xff5a3a : 0xffe08a), s && !s.hit ? near * 0.8 : near));
    }
    round.lamps.instanceColor.needsUpdate = true;
    // Up fast and slowing, then down as it came.
    let level = 0;
    if (s?.hit) { const k = Math.max(0, Math.min(2, (s.t - SWING) / Math.max(0.05, RISE * s.level))); level = s.level * (1 - (1 - k) ** 2); }
    round.puck.position.y = anchor.y + this.height(level) + 0.02;
    const press = s?.hit ? Math.max(0, 1 - (s.t - SWING) * 7) : 0;
    round.pad.position.y = anchor.y + 0.395 - press * 0.06;
    round.bell.rotation.z = Math.sin(round.clock * 38) * 0.22 * round.ring;
    // Raised over the shoulder, down on the pad, and slowly back.
    const back = s ? (s.t < SWING ? (s.t / SWING) ** 2 : Math.max(0, 1 - (s.t - SWING - 0.12) / 0.5)) : 0, k = Math.max(0, Math.min(1, back));
    round.mallet.rotation.set(-0.15 + 0.15 * k, 0.28, 0.25 + 1.24 * k);
    round.mark.visible = !!round.best;
    if (round.best) round.mark.position.set(anchor.x + 0.06 - 0.16, anchor.y + this.height(round.best), anchor.z - 0.42);
  },

  made: (round) => (ticketsFor('bell', round.points) ? { fair_ticket: ticketsFor('bell', round.points) } : {}),
  progress: (round) => round.blows.length / BLOWS,
  done: (round) => round.blows.length >= BLOWS && round.settle >= SETTLE,
  finish: FAIR_BASE.finishAs('bell'),
  hint(round) {
    if (round.blows.length >= BLOWS) return `${round.points} points.`;
    const last = round.blows.at(-1);
    return `Blow ${round.blows.length + 1} of ${BLOWS}. ${round.points} points. ${last === 100 ? 'It rang!' : 'Tap when the light is at the top.'}`;
  },
};
