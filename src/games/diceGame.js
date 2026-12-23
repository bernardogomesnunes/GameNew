import * as THREE from 'three';
import { roomAnchor, buildRoom } from './tavernRoom.js';
import { Kit, LOOKS, look, roundedBox, mug, flameGeometry, Shadows, Glows } from '../render/gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { DICE, rollDice, reroll, total, diceGold } from './diceRules.js';

/**
 * MINI-16c: dice, the Great Hall's game, on the building shell (render/BuildingGame.js),
 * spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 4
 * and owner decisions 3 and 4 (section 7).
 *
 * A felt table in the tavern room: your 3 dice in front, the barkeep's 3 across
 * from you. Tap the table (or Roll) to roll. Then tap any dice to hold them and
 * Roll again: the others are rerolled, once. The barkeep rolls his 3 and the
 * totals are compared. Beat him and gold is the number of your dice at 4 or
 * more (diceRules.diceGold, DuiltGame.tavernRound). Leave cancels: nothing is
 * paid or rested (owner, 12 December).
 */
/** Seconds a roll tumbles, and the beat after the barkeep's dice stop before the card. */
export const TUMBLE = 0.7, SETTLE = 0.9;
const SIZE = 0.5;
/** The face of each value, as the outward normal of the box side that shows it (3 on +x, 4 on -x, 1 on +y, 6 on -y, 2 on +z, 5 on -z). */
const FACE = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
/** Where the pips of each value sit on its face, -1 to 1 across and up. */
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };

/** A bone die with rounded edges and sunk round pips, the 1 in red. `ink` is the pips' colour. */
function dieGeometry(bone, ink) {
  const k = new Kit(), half = SIZE / 2, up = new THREE.Vector3(0, 0, 1);
  k.shape(roundedBox(SIZE, SIZE, SIZE, SIZE * 0.16, 3), bone);
  for (const [v, n] of Object.entries(FACE)) {
    const q = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(...n)), e = new THREE.Euler().setFromQuaternion(q), rot = [e.x, e.y, e.z];
    const r = v === '1' ? 0.085 : 0.052;
    for (const [px, py] of PIPS[v]) {
      const at = (z) => new THREE.Vector3(px * SIZE * 0.25, py * SIZE * 0.25, half + z).applyQuaternion(q).toArray();
      k.shape(new THREE.CircleGeometry(r * 1.16, 14), 0xcdbf9f, at(0.002), { rot });
      k.shape(new THREE.CircleGeometry(r, 14), v === '1' ? 0xc22d24 : ink, at(0.004), { rot });
    }
  }
  return k.geometry();
}

/** The orientation that shows `value` on top. */
const showing = (value) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...FACE[value]), new THREE.Vector3(0, 1, 0));

export const diceGame = {
  kind: 'dice',
  title: 'Dice', verb: 'Roll', backdrop: 'ember',
  tool: null,
  mood: 'tavern',
  closed: true,
  // Down at the table from the player's side.
  dir: new THREE.Vector3(0, 0.95, 0.72),
  pointLight: null,

  plan(ctx) {
    const { structure } = ctx;
    if (structure?.type !== 'tavern') return { refuse: 'Nothing to work by hand here.' };
    return {
      anchor: roomAnchor(structure), rand: ctx.rand ?? Math.random,
      // ready (no roll yet), tumble, hold (choose, then Roll again), reveal (barkeep), done
      phase: 'ready', rolls: 0, mine: [1, 1, 1], theirs: [1, 1, 1], held: [false, false, false], rolling: [false, false, false],
      t: 0, settle: 0, tray: null, dice: [], barkeep: [], spin: [],
    };
  },

  build(stage, round) {
    const { anchor } = round;
    const ax = anchor.x, ay = anchor.y, az = anchor.z;
    round.room = buildRoom(stage, anchor, {
      back: 3.2, depth: 12, shelf: 1.9, barrels: [[-2.5, -2.6, true], [2.5, -2.6, true]],
      lamps: [{ x: -1.3, z: -2.2, drop: 0.7 }, { x: 1.3, z: -2.2, drop: 0.7 }],
      dress(k, lit) {
        // The table: planks, a raised rail with brass corners, felt with a gold line, four turned legs.
        k.box(LOOKS.darkPlank(), [3.3, 0.14, 3.5], [0, 0.88, 0], { ao: 0.2 });
        for (const s of [-1, 1]) {
          k.box(LOOKS.beam(), [0.2, 0.2, 3.5], [s * 1.55, 0.99, 0], { ao: 0.2 });
          k.box(LOOKS.beam(), [2.9, 0.2, 0.2], [0, 0.99, s * 1.65], { ao: 0.2 });
          for (const z of [-1, 1]) {
            k.box(LOOKS.brass, [0.23, 0.22, 0.23], [s * 1.55, 0.99, z * 1.65], { ao: 0.2 });
            k.box(LOOKS.beam(), [0.24, 0.85, 0.24], [s * 1.4, 0.42, z * 1.5], { ao: 0.4 });
          }
          k.box(0xd9b65a, [2.6, 0.004, 0.02], [0, 0.993, s * 1.36], { ao: 0 });
          k.box(0xd9b65a, [0.02, 0.004, 2.72], [s * 1.3, 0.993, 0], { ao: 0 });
        }
        // The line between you and the barkeep.
        k.box(0xd9b65a, [2.6, 0.004, 0.025], [0, 0.993, -0.06], { ao: 0 });
        for (const x of [-0.12, 0, 0.12]) k.box(0xd9b65a, [0.06, 0.005, 0.06], [x, 0.994, -0.06], { rot: [0, Math.PI / 4, 0], ao: 0 });
        // On it: a mug each, a stack of the house's coins, a leather cup.
        mug(k, [1.08, 0.99, 1.16], 1.05);
        mug(k, [-1.06, 0.99, -1.18], 1.05);
        for (let i = 0; i < 9; i++) k.shape(new THREE.CylinderGeometry(0.085, 0.085, 0.032, 12), i % 2 ? 0xf0c04a : 0xd9a437, [0.98 + (i > 5 ? 0.2 : 0) + ((i * 7) % 3) * 0.006, 1.006 + (i > 5 ? i - 6 : i) * 0.033, -1.16 + (i > 5 ? 0.1 : 0)]);
        k.shape(new THREE.CylinderGeometry(0.2, 0.16, 0.36, 14, 1, true), look(4, 0x8a4f30), [-1.02, 1.17, 1.12], { rep: [3, 0.5] });
        k.shape(new THREE.CylinderGeometry(0.17, 0.14, 0.3, 14), 0x2a1710, [-1.02, 1.14, 1.12]);
        for (const y of [1.02, 1.33]) k.shape(new THREE.TorusGeometry(y > 1.2 ? 0.2 : 0.17, 0.018, 6, 18), 0xc98f4a, [-1.02, y, 1.12], { rot: [Math.PI / 2, 0, 0] });
        // Two stools drawn up on the near side.
        for (const x of [-0.75, 0.75]) {
          k.shape(new THREE.CylinderGeometry(0.36, 0.34, 0.1, 14), LOOKS.barrel(), [x, 0.62, 2.35], { rep: [1, 1] });
          for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.box(LOOKS.beam(), [0.07, 0.6, 0.07], [x + lx, 0.3, 2.35 + lz], { ao: 0.4 });
        }
        // A candle in a dish at the back.
        k.shape(new THREE.CylinderGeometry(0.17, 0.13, 0.05, 14), LOOKS.brass, [0, 1.015, -1.2]);
        k.shape(new THREE.CylinderGeometry(0.06, 0.065, 0.24, 10), 0xf6ecd2, [0, 1.15, -1.2]);
      },
    });
    this.pointLight = round.room.light;
    round.tray = new THREE.Mesh(new Kit().box(look(1, 0x2f7d4c), [2.9, 0.04, 3.1], [0, 0, 0], { rep: 0.7, ao: 0 }).geometry(), gameMaterial());
    round.tray.position.set(ax, ay + 0.97, az);
    stage.group.add(round.tray);
    round.flame = new THREE.Mesh(flameGeometry(0.17), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    round.flame.position.set(ax, ay + 1.27, az - 1.2);
    stage.group.add(round.flame);
    round.glows = new Glows(stage.group, 1 + DICE, stage.camera);
    round.shade = new Shadows(stage.group, DICE * 2 + 4, { opacity: 0.6 });
    [[1.08, 1.16, 0.6], [-1.06, -1.18, 0.6], [1.03, -1.13, 0.6], [-1.02, 1.12, 0.75]].forEach(([x, z, w], i) => round.shade.set(DICE * 2 + i, ax + x, ay + 0.996, az + z, w));
    this.surface = ay + 0.99 + SIZE / 2;
    const mk = (list, z, mine) => {
      const geo = mine ? dieGeometry(0xfaf3e0, 0x231d1b) : dieGeometry(0x9c3a34, 0xf6ead2);
      for (let i = 0; i < DICE; i++) {
        const d = new THREE.Mesh(geo, gameMaterial());
        d.userData.die = mine ? i : -1;
        d.position.set(ax + (i - 1) * 0.8, this.surface, az + z);
        d.quaternion.copy(showing(1));
        stage.group.add(d);
        list.push(d);
        round.spin.push({ axis: new THREE.Vector3(1, 0.4 - i * 0.3, 0.2 + i * 0.3).normalize(), turns: 0, from: d.quaternion.clone() });
      }
    };
    mk(round.dice, 0.55, true);
    mk(round.barkeep, -0.65, false);
    round.barkeep.forEach((d) => { d.scale.setScalar(0.9); });
    round.home = [...round.dice, ...round.barkeep].map((d) => d.position.clone());
    this.paint(round);
    return new THREE.Box3(new THREE.Vector3(ax - 1.62, ay + 0.85, az - 1.6), new THREE.Vector3(ax + 1.62, ay + 1.35, az + 1.6));
  },

  /** The table first (the Roll button rolls it), then your dice (a tap holds one). */
  targets: (round) => [round.tray, ...round.dice],

  hit(round, target, tool, point) {
    const at = point ?? round.dice[0].position;
    if (round.phase !== 'ready' && round.phase !== 'hold') return null;
    const die = target?.userData?.die;
    if (die != null && die >= 0) {
      if (round.phase !== 'hold') return null;
      round.held[die] = !round.held[die];
      this.paint(round);
      return { fx: 'pop', at: round.dice[die].position.clone().setY(this.surface + SIZE * 0.7), color: round.held[die] ? 0xffd34a : 0xcccccc };
    }
    if (target !== round.tray) return null;
    if (round.phase === 'ready') {
      round.mine = rollDice(round.rand);
      round.rolling = [true, true, true];
    } else {
      round.mine = reroll(round.mine, round.held, round.rand);
      round.rolling = round.held.map((h) => !h);
      round.held = [false, false, false];
      this.paint(round);
    }
    round.rolls++;
    round.phase = 'tumble';
    round.t = 0;
    return { fx: 'pop', at: new THREE.Vector3(round.tray.position.x, round.tray.position.y + 0.2, round.tray.position.z), color: 0xf4ecd8 };
  },

  update(round, dt) {
    round.clock = (round.clock ?? 0) + dt;
    this.air(round);
    if (round.phase === 'tumble' || round.phase === 'reveal') {
      round.t += dt;
      const k = Math.min(1, round.t / TUMBLE);
      const dice = round.phase === 'tumble' ? round.dice : round.barkeep;
      const faces = round.phase === 'tumble' ? round.mine : round.theirs;
      dice.forEach((d, i) => {
        if (round.phase === 'tumble' && !round.rolling[i]) return;
        this.tumble(round, d, i + (round.phase === 'tumble' ? 0 : DICE), faces[i], k);
      });
      if (k >= 1) {
        if (round.phase === 'tumble') {
          round.held = [false, false, false];
          if (round.rolls >= 2) { round.phase = 'reveal'; round.theirs = rollDice(round.rand); round.t = 0; }
          else round.phase = 'hold';
        } else round.phase = 'settle';
        round.t = 0;
        this.paint(round);
      }
    } else if (round.phase === 'settle') {
      round.settle += dt;
      if (round.settle >= SETTLE) round.phase = 'done';
    }
  },

  /** The candle's flame, the light round a held die, and the shadows, which shrink as a die leaves the felt. */
  air(round) {
    const t = round.clock ?? 0, f = round.flame;
    round.room.glow(t);
    f.scale.set(1 + 0.08 * Math.sin(t * 13), 1 + 0.12 * Math.sin(t * 9) + 0.05 * Math.sin(t * 23), 1);
    round.glows.set(0, { x: f.position.x, y: f.position.y + 0.08, z: f.position.z }, 1.3, 0xffa552, 0.5 + 0.05 * Math.sin(t * 17));
    round.dice.forEach((d, i) => round.glows.set(1 + i, d.position, round.held[i] && round.phase === 'hold' ? 1.35 : 0, 0xffc23a, 0.4 + 0.12 * Math.sin(t * 5)));
    [...round.dice, ...round.barkeep].forEach((d, i) => { const up = Math.max(0, d.position.y - this.surface); round.shade.set(i, d.position.x + 0.03, this.surface - SIZE / 2 + 0.006, d.position.z + 0.04, SIZE * 1.75 * (1 - up * 0.45)); });
  },

  /** One die mid-tumble: spins to its face, bouncing on the felt. */
  tumble(round, d, slot, value, k) {
    const home = round.home[slot];
    const ease = 1 - (1 - k) * (1 - k);
    const s = round.spin[slot];
    const final = showing(value);
    const spin = new THREE.Quaternion().setFromAxisAngle(s.axis, (1 - ease) * Math.PI * 4);
    d.quaternion.copy(final).premultiply(spin);
    d.position.set(home.x, home.y + Math.abs(Math.sin(k * Math.PI * 2.5)) * 0.55 * (1 - k), home.z);
    if (k >= 1) { d.quaternion.copy(final); d.position.copy(home); }
  },

  /** Held dice sit lit and raised; the rest rest. */
  paint(round) {
    round.dice.forEach((d, i) => {
      const held = round.held[i] && round.phase === 'hold';
      d.material.emissive.setHex(held ? 0x4a3300 : 0x000000);
      d.position.y = round.home[i].y + (held ? 0.18 : 0);
    });
  },

  finished: (round) => round.phase === 'done',
  made(round) { const g = round.phase === 'done' ? diceGold(round.mine, round.theirs) : 0; return g ? { gold: g } : {}; },
  progress: (round) => (round.phase === 'done' ? 1 : round.phase === 'settle' || round.phase === 'reveal' ? 0.85 : round.rolls / 3),
  done: (round) => round.phase === 'done',
  finish: (ctx, round) => ctx.game.tavernRound(ctx.structure, 'dice', diceGold(round.mine, round.theirs), { mine: round.mine, theirs: round.theirs }),

  hint(round) {
    switch (round.phase) {
      case 'ready': return 'Tap the table to roll your 3 dice.';
      case 'tumble': return 'Rolling.';
      case 'hold': return `You have ${total(round.mine)}. Tap dice to hold them, then Roll the rest once more.`;
      case 'reveal': return 'The barkeep rolls.';
      default: return `You ${total(round.mine)}, barkeep ${total(round.theirs)}. ${total(round.mine) > total(round.theirs) ? 'You win.' : 'He wins.'}`;
    }
  },
};
