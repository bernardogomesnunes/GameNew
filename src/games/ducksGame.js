import * as THREE from 'three';
import { Kit, LOOKS, look } from '../render/gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { FAIR_BASE, buildTent, scallops, showPrize, tentAnchor } from './fairTent.js';
import { CORKS, DUCKS_A_ROW, BELTS, GOLD, DUCK_SECONDS, DOWN_SECONDS, SEEN, duckX, duckAt, duckPoints } from './fairRules.js';
import { ticketsFor } from '../config/fair.js';

/**
 * AGE-6: tin ducks, the second fair game, on the building shell. 3 rows of
 * ducks ride belts behind painted waves. A tap sends a cork where you tapped,
 * and it takes FLIGHT seconds to get there, so a quick duck needs a little lead.
 * 10 corks, 30 seconds. The higher rows are faster and worth more; the gold
 * duck is worth 5.
 */
export const FLIGHT = 0.16, SETTLE = 0.6;
const DEPTH = [-1.0, -1.3, -1.6], FLIP = 0.14;
const WAVE = [0x3f86b8, 0x3777a8, 0x2f6896], DUCK = [0xf0c24a, 0xe8944a, 0xe06a52];

/** A tin duck facing +x, 0.5 long, its middle at the origin, a stick under it. Painted flat, as tin ones are. */
function duckGeometry(body, gold = false) {
  const k = new Kit(), d = 0.1, dark = gold ? 0xb8821e : 0x8a5a2c;
  k.box(0x6d6f78, [0.04, 0.3, 0.04], [0, -0.28, -0.02]);
  k.box(body, [0.36, 0.16, d], [-0.03, -0.09, 0], { ao: 0.1 });
  k.box(body, [0.28, 0.06, d], [-0.03, -0.19, 0], { ao: 0 });
  k.box(body, [0.1, 0.08, d], [-0.22, 0, 0], { ao: 0 });
  k.box(body, [0.17, 0.18, d], [0.13, 0.08, 0], { ao: 0 });
  k.box(body, [0.11, 0.05, d], [0.12, 0.19, 0], { ao: 0 });
  k.box(0xf07a2a, [0.1, 0.05, d * 0.8], [0.26, 0.06, 0], { ao: 0 });
  k.box(0x241c1c, [0.035, 0.04, d + 0.012], [0.17, 0.11, 0], { ao: 0 });
  k.box(dark, [0.17, 0.05, d + 0.02], [-0.06, -0.07, 0], { ao: 0 });
  k.box(dark, [0.1, 0.04, d + 0.02], [-0.09, -0.115, 0], { ao: 0 });
  if (gold) k.box(0xfff4c0, [0.05, 0.05, d + 0.02], [0.1, 0.15, 0], { ao: 0 });
  return k.geometry();
}

/** The pop gun: a wooden stock and a brass barrel, along -z, its muzzle at z = -0.62. */
function gunGeometry() {
  const k = new Kit(), wood = look(7, 0x8a5230);
  k.box(wood, [0.1, 0.13, 0.46], [0, -0.05, 0.16], { ao: 0.2 });
  k.box(wood, [0.09, 0.2, 0.14], [0, -0.14, 0.34], { ao: 0.2 });
  k.box(LOOKS.brass, [0.08, 0.08, 0.6], [0, 0.02, -0.3], { ao: 0.1 });
  for (const z of [-0.12, -0.55]) k.box(0xa87a2c, [0.105, 0.105, 0.05], [0, 0.02, z], { ao: 0 });
  k.box(0xc79a63, [0.055, 0.055, 0.05], [0, 0.02, -0.62], { ao: 0 });
  k.box(0xc8443a, [0.03, 0.06, 0.03], [0, 0.09, -0.54], { ao: 0 });
  return k.geometry();
}

export const ducksGame = {
  ...FAIR_BASE,
  kind: 'ducks', title: 'Tin Ducks', verb: 'Shoot',
  dir: new THREE.Vector3(0, 0.1, 1),

  plan(ctx) {
    if (ctx.structure?.type !== 'fairground') return { refuse: 'That game is not played here.' };
    return { anchor: tentAnchor(ctx.structure), t: 0, points: 0, shots: 0, hits: 0, corks: [], down: new Map(), aim: { x: 0, y: BELTS[1].y, z: DEPTH[1] }, settle: 0, ducks: [], bands: [], events: [] };
  },

  build(stage, round) {
    const { anchor } = round, { x: ax, y: ay, z: az } = anchor;
    round.room = buildTent(stage, anchor, {
      w: 6.4, h: 4, back: 2.3, cloth: 'blue', lamps: [{ x: -1.5, z: 0.2, drop: 0.45 }, { x: 1.5, z: 0.2, drop: 0.45 }], string: false,
      dress(k) {
        // Night painted on the board behind, with square stars.
        k.box(0x2c3f66, [5.4, 3.2, 0.06], [0, 1.6, -2.2], { ao: 0.25 });
        for (let i = 0; i < 26; i++) { const s = [0.035, 0.05, 0.07][i % 3]; k.box(0xffe9b0, [s, s, 0.02], [-2.2 + ((i * 37) % 45) / 10, 0.9 + ((i * 53) % 21) / 10, -2.16], { ao: 0 }); }
        // Each belt is a board of painted waves the ducks swim behind.
        BELTS.forEach((b, r) => {
          const z = DEPTH[r] + 0.1, top = b.y - 0.2;
          for (let i = 0; i < 18; i++) {
            const x = -2.55 + i * 0.3, crest = i % 2 ? 0.05 : 0;
            k.box(WAVE[r], [0.3, 0.26 + crest, 0.05], [x, top - 0.13 + crest / 2, z], { ao: 0.2 });
            if (crest) k.box(0xd8eef4, [0.2, 0.03, 0.055], [x, top + crest - 0.015, z], { ao: 0 });
          }
          k.box(LOOKS.darkPlank(), [5.4, 0.1, 0.16], [0, top - 0.31, z - 0.02]);
        });
        // The frame: painted sides the ducks come out of, and a scalloped top.
        for (const s of [-1, 1]) {
          k.box(look(817), [0.95, 3.4, 0.12], [s * (SEEN + 0.42), 1.7, -0.78], { ao: 0.2 });
          k.box(LOOKS.brass, [0.07, 3.4, 0.16], [s * (SEEN - 0.06), 1.7, -0.76], { ao: 0.1 });
        }
        k.box(look(7, 0xa8382e), [5.8, 0.42, 0.14], [0, 3.1, -0.76]);
        scallops(k, -2.05, 2.05, 2.9, -0.7, 0xc8443a, { w: 0.293, h: 0.26 });
        for (let i = 0; i < 9; i++) k.box(LOOKS.brass, [0.09, 0.09, 0.05], [-1.8 + i * 0.45, 3.1, -0.68], { ao: 0 });
        // The counter with its cloth, a tin of corks and two prizes.
        k.box(LOOKS.plank(), [5.2, 0.09, 0.5], [0, 0.6, 0.55]);
        k.box(look(818), [5.1, 0.6, 0.4], [0, 0.3, 0.55], { ao: 0.3 });
        k.shape(new THREE.CylinderGeometry(0.13, 0.12, 0.2, 10), 0xc8443a, [1.15, 0.74, 0.5]);
        for (let i = 0; i < 6; i++) k.box(0xd0a46c, [0.05, 0.06, 0.05], [1.09 + (i % 3) * 0.06, 0.86 + (i % 2) * 0.02, 0.46 + (i % 2) * 0.07], { ao: 0 });
        showPrize(k, 'plush_bear', [-1.6, 0.645, 0.55], 0.62);
      },
    });
    this.pointLight = round.room.light;
    const at = (x, y, z) => [ax + x, ay + y, az + z];
    const gold = duckGeometry(0xffcc33, true);
    for (let row = 0; row < BELTS.length; row++) {
      const geo = duckGeometry(DUCK[row]);
      for (let i = 0; i < DUCKS_A_ROW; i++) {
        const pivot = new THREE.Group(), m = new THREE.Mesh(row === GOLD.row && i === GOLD.i ? gold : geo, gameMaterial());
        // It tips back about its foot when it is hit.
        m.position.y = 0.43;
        m.scale.x = Math.sign(BELTS[row].speed);
        m.material.side = THREE.DoubleSide;
        pivot.add(m);
        stage.group.add(pivot);
        round.ducks.push({ row, i, pivot, mesh: m, flip: 0 });
      }
      // What a tap on this row meets, at the row's own depth.
      const band = new THREE.Mesh(new THREE.PlaneGeometry(SEEN * 2, 0.65), new THREE.MeshBasicMaterial({ visible: false }));
      band.position.set(...at(0, BELTS[row].y + 0.03, DEPTH[row]));
      stage.group.add(band);
      round.bands.push(band);
    }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ visible: false }));
    wall.position.set(...at(0, 1.6, -2.1));
    stage.group.add(wall);
    round.bands.push(wall);
    round.gun = new THREE.Mesh(gunGeometry(), gameMaterial());
    round.gun.position.set(...at(0.35, 0.98, 0.75));
    round.gun.scale.setScalar(1.25);
    const sight = new Kit();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sight.box(0xfff0b0, x ? [0.12, 0.03, 0.01] : [0.03, 0.12, 0.01], [x * 0.2, y * 0.2, 0], { ao: 0 });
    round.sight = sight.mesh({ lit: false, depthTest: false, transparent: true, fog: false });
    round.sight.renderOrder = 5;
    stage.group.add(round.gun, round.sight);
    const cork = new Kit();
    cork.box(0xe0b67c, [0.09, 0.09, 0.12], [0, 0, 0], { ao: 0 });
    const corkGeo = cork.geometry();
    round.pool = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(corkGeo, gameMaterial()); m.visible = false; stage.group.add(m); return m; });
    this.place(round);
    return new THREE.Box3(new THREE.Vector3(ax - SEEN - 0.05, ay + 0.55, az - 1.6), new THREE.Vector3(ax + SEEN + 0.05, ay + 3.2, az - 0.6));
  },

  targets: (round) => round.bands,
  over: (round) => round.shots >= CORKS || round.t >= DUCK_SECONDS,

  hit(round, target, tool, point) {
    if (!point || this.over(round) || round.corks.length >= round.pool.length) return null;
    const { anchor } = round, row = round.bands.indexOf(target);
    // From your hand it is the tapped point; from the button or Space the sight stays where it was.
    round.aim = { x: point.x - anchor.x, y: point.y - anchor.y, z: row >= 0 && row < BELTS.length ? DEPTH[row] : -2.1 };
    return this.shoot(round);
  },
  act(round) { return this.over(round) || round.corks.length >= round.pool.length ? null : this.shoot(round); },

  shoot(round) {
    const { anchor, aim } = round, mesh = round.pool.find((m) => !m.visible);
    round.shots++;
    const from = new THREE.Vector3(0, 0.02, -0.62).applyMatrix4(this.point(round).matrixWorld), to = new THREE.Vector3(anchor.x + aim.x, anchor.y + aim.y, anchor.z + aim.z);
    mesh.visible = true;
    round.corks.push({ mesh, t: 0, from, to, x: aim.x, y: aim.y });
    round.kick = 0.12;
    return { fx: 'pop', at: from.clone(), color: 0xf0e4cc, scale: 0.5 };
  },

  /** Turns the gun to the aim. */
  point(round) {
    const { gun, anchor, aim } = round;
    gun.lookAt(2 * gun.position.x - anchor.x - aim.x, 2 * gun.position.y - anchor.y - aim.y, 2 * gun.position.z - anchor.z - aim.z);
    gun.updateMatrixWorld(true);
    return gun;
  },

  update(round, dt) {
    const over = this.over(round);
    round.t += dt;
    round.kick = Math.max(0, (round.kick ?? 0) - dt);
    for (const [k, n] of round.down) { if (n - dt <= 0) round.down.delete(k); else round.down.set(k, n - dt); }
    for (const c of [...round.corks]) {
      c.t = Math.min(FLIGHT, c.t + dt);
      c.mesh.position.lerpVectors(c.from, c.to, c.t / FLIGHT);
      if (c.t < FLIGHT) continue;
      c.mesh.visible = false;
      round.corks.splice(round.corks.indexOf(c), 1);
      const d = duckAt(c.x, c.y, round.t, (row, i) => round.down.has(`${row},${i}`));
      if (!d) { round.events.push({ fx: 'miss', at: c.to }); continue; }
      const gold = d.row === GOLD.row && d.i === GOLD.i, duck = round.ducks[d.row * DUCKS_A_ROW + d.i];
      round.down.set(`${d.row},${d.i}`, DOWN_SECONDS);
      round.points += duckPoints(d.row, d.i);
      round.hits++;
      round.events.push({ fx: gold ? 'crack' : 'chip', at: c.to, color: gold ? 0xffcc33 : DUCK[d.row], sound: 'stone', mesh: duck.mesh });
    }
    round.room?.glow(round.t);
    if (over && !round.corks.length) round.settle += dt;
    this.place(round, dt);
  },
  drain(round) { const out = round.events; round.events = []; return out; },

  place(round, dt = 0) {
    const { anchor } = round;
    for (const d of round.ducks) {
      const x = duckX(d.row, d.i, round.t), lies = round.down.has(`${d.row},${d.i}`);
      d.flip = Math.max(0, Math.min(1, d.flip + (lies ? dt / FLIP : -dt / (FLIP * 2))));
      d.pivot.position.set(anchor.x + x, anchor.y + BELTS[d.row].y - 0.38 + 0.03 * Math.sin(round.t * 5 + d.i * 2), anchor.z + DEPTH[d.row]);
      d.pivot.rotation.x = -d.flip * 1.45;
      d.pivot.visible = Math.abs(x) < SEEN + 0.4;
    }
    if (!round.gun) return;
    this.point(round).translateZ(0);
    round.gun.position.z = anchor.z + 0.75 + round.kick * 0.8;
    round.sight.position.set(anchor.x + round.aim.x, anchor.y + round.aim.y, anchor.z + round.aim.z + 0.12);
    round.sight.visible = !this.over(round);
  },

  made: (round) => (ticketsFor('ducks', round.points) ? { fair_ticket: ticketsFor('ducks', round.points) } : {}),
  progress: (round) => Math.max(round.shots / CORKS, round.t / DUCK_SECONDS),
  done(round) { return this.over(round) && !round.corks.length && round.settle >= SETTLE; },
  finish: FAIR_BASE.finishAs('ducks'),
  hint(round) {
    if (this.over(round)) return `${round.points} points.`;
    const say = `${CORKS - round.shots} corks, ${Math.ceil(DUCK_SECONDS - round.t)} seconds. ${round.points} points.`;
    return round.shots ? say : `${say} Tap a duck. Aim a little ahead of the quick ones.`;
  },
};
