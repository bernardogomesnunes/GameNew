import * as THREE from 'three';
import { Kit, LOOKS, look, Shadows } from '../render/gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { FAIR_BASE, buildTent, showPrize, tentAnchor } from './fairTent.js';
import { HOOPS, POSTS, sideAt, farAt, caught } from './fairRules.js';
import { ticketsFor } from '../config/fair.js';

/**
 * AGE-6: hoops, the first fair game, on the building shell. 6 posts on 3
 * steps, 4 hoops. The ring of light runs from side to side: a tap stops it.
 * Then it runs away from you and back: a second tap throws the hoop there. It
 * turns gold over a post it would catch.
 */
/** Seconds a hoop is in the air, the beat before the next, and the one before the card. */
export const FLY = 0.55, REST = 0.35, SETTLE = 0.6;
const STEP = [{ z: -0.75, y: 0.62 }, { z: -1.35, y: 0.92 }, { z: -1.95, y: 1.22 }], DEEP = 0.6, HALF = 1.15;
const POST_H = 0.36, HAND = { y: 1.05, z: 0.75 };
const PAINT = [0x4f9a58, 0x3f78b8, 0xc8443a];

/** The height of the ground under a hoop at `z`: the steps, or the shelf in front of them. */
export function groundAt(z) {
  for (let i = STEP.length - 1; i >= 0; i--) if (z <= STEP[i].z + DEEP / 2) return STEP[i].y;
  return 0.42;
}

/** A hoop lying flat: painted red and cream in turn. */
function hoopGeometry() {
  const k = new Kit();
  k.shape(new THREE.TorusGeometry(0.15, 0.03, 6, 20), null, [0, 0, 0], { rot: [Math.PI / 2, 0, 0], paint: (x, y) => (Math.floor((Math.atan2(y, x) / (Math.PI * 2) + 1) * 8) % 2 ? 0xf6ead0 : 0xd8483e) });
  return k.geometry();
}

export const hoopsGame = {
  ...FAIR_BASE,
  kind: 'hoops', title: 'Hoops', verb: 'Stop',
  dir: new THREE.Vector3(0, 0.62, 1),
  verbOf: (r) => (r.phase === 'far' ? 'Throw' : 'Stop'),

  plan(ctx) {
    if (ctx.structure?.type !== 'fairground') return { refuse: 'That game is not played here.' };
    return { anchor: tentAnchor(ctx.structure), t: 0, phase: 'side', x: 0, z: 0, points: 0, thrown: 0, on: POSTS.map(() => 0), shots: [], fly: null, wait: 0, settle: 0, hoops: [], ring: null, line: null, lane: null };
  },

  build(stage, round) {
    const { anchor } = round, { x: ax, y: ay, z: az } = anchor;
    round.room = buildTent(stage, anchor, {
      w: 5.2, h: 3.9, back: 2.9, cloth: 'red', lamps: [{ x: -1.6, z: -1.1, drop: 0.55 }, { x: 1.6, z: -1.1, drop: 0.55 }],
      dress(k) {
        // Three steps with a painted edge, and the shelf hoops fall on in front of them.
        const wood = [look(7, 0xc79a63), look(7, 0xb98a56), look(7, 0xa97c4c)];
        k.box(LOOKS.darkPlank(), [HALF * 2 + 0.3, 0.42, 0.6], [0, 0.21, -0.15], { ao: 0.35 });
        STEP.forEach((s, i) => {
          k.box(wood[i], [HALF * 2, s.y, DEEP], [0, s.y / 2, s.z], { ao: 0.25, cells: true });
          k.box(PAINT[i], [HALF * 2 + 0.02, 0.07, 0.03], [0, s.y - 0.035, s.z + DEEP / 2 + 0.012], { ao: 0 });
        });
        for (const s of [-1, 1]) k.box(LOOKS.beam(), [0.12, 1.55, 1.95], [s * (HALF + 0.08), 0.775, -1.3], { ao: 0.25 });
        // The posts: a painted foot, a pale stick, a knob. 1, 2 or 3 bands say what each is worth.
        for (const p of POSTS) {
          const c = PAINT[p.points - 1];
          k.shape(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 12), c, [p.x, p.y + 0.025, p.z]);
          k.shape(new THREE.CylinderGeometry(0.036, 0.04, POST_H, 8), 0xf0dfb8, [p.x, p.y + 0.05 + POST_H / 2, p.z]);
          for (let i = 0; i < p.points; i++) k.shape(new THREE.CylinderGeometry(0.044, 0.044, 0.03, 8), c, [p.x, p.y + POST_H - 0.01 - i * 0.06, p.z]);
          k.shape(new THREE.SphereGeometry(0.065, 10, 8), LOOKS.brass, [p.x, p.y + POST_H + 0.09, p.z]);
        }
        // The prize shelf behind, to say what it is all for.
        k.box(LOOKS.darkPlank(), [3.6, 0.09, 0.42], [0, 2.02, -2.66]);
        for (const x of [-1.5, 0, 1.5]) k.box(LOOKS.beam(), [0.1, 0.26, 0.3], [x, 1.87, -2.7]);
        [['plush_bear', -1.35], ['goldfish_bowl', -0.68], ['fair_cup', 0], ['windmill_toy', 0.68], ['plush_bear', 1.35]].forEach(([id, x]) => showPrize(k, id, [x, 2.065, -2.62], 0.62));
        // The counter you throw from, at the foot of the picture.
        k.box(LOOKS.plank(), [HALF * 2 + 0.9, 0.09, 0.42], [0, 0.72, HAND.z + 0.1]);
        k.box(look(817), [HALF * 2 + 0.8, 0.7, 0.3], [0, 0.35, HAND.z + 0.1], { ao: 0.3 });
      },
    });
    this.pointLight = round.room.light;
    const geo = hoopGeometry();
    for (let i = 0; i < HOOPS; i++) {
      const m = new THREE.Mesh(geo, gameMaterial());
      m.position.set(ax - 0.95 + i * 0.03, ay + 0.8 + i * 0.055, az + HAND.z + 0.08);
      stage.group.add(m);
      round.hoops.push(m);
    }
    // The ring of light on the steps, and the line it runs along.
    const ring = new Kit();
    ring.shape(new THREE.TorusGeometry(0.15, 0.028, 4, 20), 0xffffff, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
    round.ring = ring.mesh({ lit: false, transparent: true, fog: false, depthTest: false });
    round.ring.renderOrder = 5;
    round.line = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.02, 0.09), new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.75, fog: false, depthTest: false }), 9);
    round.line.frustumCulled = false;
    round.line.renderOrder = 4;
    stage.group.add(round.ring, round.line);
    round.lane = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 0.1), new THREE.MeshBasicMaterial({ visible: false }));
    round.lane.position.set(ax, ay + 1.5, az + HAND.z - 0.4);
    stage.group.add(round.lane);
    round.shade = new Shadows(stage.group, HOOPS, { opacity: 0.4 });
    this.place(round);
    return new THREE.Box3(new THREE.Vector3(ax - HALF - 0.1, ay + 0.55, az - 2.3), new THREE.Vector3(ax + HALF + 0.1, ay + 1.95, az + HAND.z + 0.2));
  },

  /** A tap anywhere counts: the ring of light aims, not the finger. */
  targets: (round) => [round.lane],

  hit(round) {
    if (round.fly || round.wait > 0 || round.thrown >= HOOPS) return null;
    const { anchor } = round, i = round.thrown;
    if (round.phase === 'side') {
      round.x = sideAt(round.t, i);
      round.phase = 'far';
      round.t = 0;
      return { fx: 'spark', at: new THREE.Vector3(anchor.x + round.x, anchor.y + 0.7, anchor.z - 0.45), color: 0xfff0b0 };
    }
    const z = farAt(round.t, i), post = caught(round.x, z), mesh = round.hoops[i];
    const p = POSTS[post], to = p ? new THREE.Vector3(p.x, p.y + 0.09 + round.on[post] * 0.055, p.z) : new THREE.Vector3(round.x, groundAt(z) + 0.03, z);
    round.fly = { mesh, t: 0, post, from: mesh.position.clone(), to: to.add(new THREE.Vector3(anchor.x, anchor.y, anchor.z)) };
    round.shots.push({ x: round.x, z, post });
    round.thrown++;
    round.phase = 'side';
    return null;
  },

  update(round, dt) {
    round.t += dt;
    round.wait = Math.max(0, round.wait - dt);
    const f = round.fly;
    if (f) {
      f.t = Math.min(FLY, f.t + dt);
      const k = f.t / FLY, m = f.mesh;
      m.position.lerpVectors(f.from, f.to, k);
      m.position.y += Math.sin(k * Math.PI) * 0.75;
      m.rotation.set(-0.5 * Math.sin(k * Math.PI), k * 9, 0);
      if (k >= 1) this.land(round, f);
    }
    // A hoop that caught rattles down its post; one that missed rocks and lies still.
    for (const h of round.hoops) if (h.userData.rock > 0) {
      h.userData.rock = Math.max(0, h.userData.rock - dt);
      const r = h.userData.rock;
      h.rotation.set(r * 0.5 * Math.sin(r * 40), h.rotation.y, r * 0.5 * Math.cos(r * 34));
    }
    round.room?.glow(round.t);
    if (round.thrown >= HOOPS && !round.fly) round.settle += dt;
    this.place(round);
  },

  land(round, f) {
    round.fly = null;
    round.wait = REST;
    round.t = 0;
    f.mesh.userData.rock = 0.45;
    const p = POSTS[f.post], at = f.to.clone();
    if (p) { round.on[f.post]++; round.points += p.points; }
    (round.events ??= []).push(p ? { fx: p.points === 3 ? 'crack' : 'chip', at: at.setY(at.y + 0.2), color: PAINT[p.points - 1], sound: 'wood' } : { fx: 'miss', at });
  },
  drain(round) { const out = round.events ?? []; round.events = null; return out; },

  /** Where the ring and its line are now. */
  place(round) {
    if (!round.ring) return;
    const { anchor } = round, aim = !round.fly && round.thrown < HOOPS && round.wait <= 0, far = round.phase === 'far';
    const x = far ? round.x : sideAt(round.t, round.thrown), z = far ? farAt(round.t, round.thrown) : -0.42;
    round.ring.visible = round.line.visible = aim;
    round.ring.position.set(anchor.x + x, anchor.y + groundAt(z) + 0.05, anchor.z + z);
    round.ring.material.color.setHex(far && caught(x, z) >= 0 ? 0xffc53a : 0xffffff);
    round.ring.scale.setScalar(far && caught(x, z) >= 0 ? 1.18 : 1);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 9; i++) { const lz = -0.45 - i * 0.215; round.line.setMatrixAt(i, m.makeTranslation(anchor.x + x, anchor.y + groundAt(lz) + 0.03, anchor.z + lz)); }
    round.line.instanceMatrix.needsUpdate = true;
    // The next hoop is held up, ready.
    const next = round.hoops[round.thrown];
    if (next && aim) { next.position.set(anchor.x + x, anchor.y + HAND.y, anchor.z + HAND.z - 0.12); next.rotation.set(0.35, 0, 0); }
    round.hoops.forEach((h, i) => round.shade.set(i, h.position.x, anchor.y + groundAt(h.position.z - anchor.z) + 0.012, h.position.z, i < round.thrown ? 0.42 : 0));
  },

  /** For the picture tool and the tests: where the line is, and whether the ring is over a post. */
  sideNow: (round) => sideAt(round.t, round.thrown),
  ringGold: (round) => round.phase === 'far' && caught(round.x, farAt(round.t, round.thrown)) >= 0,

  made: (round) => (ticketsFor('hoops', round.points) ? { fair_ticket: ticketsFor('hoops', round.points) } : {}),
  progress: (round) => round.thrown / HOOPS,
  done: (round) => round.thrown >= HOOPS && round.settle >= SETTLE,
  finish: FAIR_BASE.finishAs('hoops'),
  hint(round) {
    if (round.thrown >= HOOPS) return `${round.points} points.`;
    const say = `Hoop ${round.thrown + 1} of ${HOOPS}. ${round.points} points.`;
    return round.phase === 'far' ? `${say} Tap when the ring turns gold.` : `${say} Tap to stop the line on a post.`;
  },
};
