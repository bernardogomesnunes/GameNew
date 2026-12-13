import * as THREE from 'three';
import { roomAnchor, buildRoom, lambert } from './tavernRoom.js';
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
/** BoxGeometry builds its sides in this order: +x, -x, +y, -y, +z, -z. */
const SIDE_VALUE = [3, 4, 1, 6, 2, 5];

/** The atlas of 6 faces, 3 across and 2 down, or null where there is no canvas (a test in node). */
function pipAtlas() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 192; c.height = 128;
  const g = c.getContext('2d');
  const spots = { 1: [[0.5, 0.5]], 2: [[0.28, 0.28], [0.72, 0.72]], 3: [[0.28, 0.28], [0.5, 0.5], [0.72, 0.72]], 4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
    5: [[0.28, 0.28], [0.72, 0.28], [0.5, 0.5], [0.28, 0.72], [0.72, 0.72]], 6: [[0.28, 0.25], [0.72, 0.25], [0.28, 0.5], [0.72, 0.5], [0.28, 0.75], [0.72, 0.75]] };
  for (let v = 1; v <= 6; v++) {
    const x = ((v - 1) % 3) * 64, y = Math.floor((v - 1) / 3) * 64;
    g.fillStyle = '#f4ecd8'; g.fillRect(x, y, 64, 64);
    g.strokeStyle = '#c9bd9c'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, 61, 61);
    g.fillStyle = v === 1 ? '#b3261e' : '#1c1a18';
    for (const [px, py] of spots[v]) { g.beginPath(); g.arc(x + px * 64, y + py * 64, v === 1 ? 9 : 6.5, 0, Math.PI * 2); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A die box whose 6 sides sample the atlas cell of their value. */
function dieGeometry() {
  const geo = new THREE.BoxGeometry(SIZE, SIZE, SIZE);
  const uv = geo.attributes.uv;
  SIDE_VALUE.forEach((v, side) => {
    const col = (v - 1) % 3, row = Math.floor((v - 1) / 3);
    for (let i = 0; i < 4; i++) {
      const k = side * 4 + i;
      uv.setXY(k, (col + uv.getX(k)) / 3, (1 - row + uv.getY(k)) / 2);
    }
  });
  return geo;
}

/** The orientation that shows `value` on top. */
const showing = (value) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...FACE[value]), new THREE.Vector3(0, 1, 0));

export const diceGame = {
  kind: 'dice',
  title: 'Dice', verb: 'Roll', backdrop: 'ember',
  tool: null,
  // Down at the table from the player's side.
  dir: new THREE.Vector3(0, 0.95, 0.6),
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
    this.pointLight = buildRoom(stage, anchor, { back: 3.2, depth: 12 });
    const ax = anchor.x, ay = anchor.y, az = anchor.z;
    const wood = lambert(0x6b4426), felt = lambert(0x2f6b3d);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 2.8), wood);
    top.position.set(ax, ay + 0.9, az);
    round.tray = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.04, 2.4), felt);
    round.tray.position.set(ax, ay + 0.97, az);
    const legGeo = new THREE.BoxGeometry(0.2, 0.9, 0.2);
    stage.group.add(top, round.tray);
    for (const [x, z] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]]) {
      const leg = new THREE.Mesh(legGeo, wood);
      leg.position.set(ax + x, ay + 0.45, az + z);
      stage.group.add(leg);
    }
    const atlas = pipAtlas();
    const geo = dieGeometry();
    this.surface = ay + 0.99 + SIZE / 2;
    const mk = (list, z, mine) => {
      for (let i = 0; i < DICE; i++) {
        const mat = new THREE.MeshLambertMaterial({ color: mine ? 0xffffff : 0xe8d8d0, map: atlas ?? null });
        const d = new THREE.Mesh(geo, mat);
        d.userData.die = mine ? i : -1;
        d.position.set(ax + (i - 1) * 0.85, this.surface, az + z);
        d.quaternion.copy(showing(1));
        stage.group.add(d);
        list.push(d);
        round.spin.push({ axis: new THREE.Vector3(1, 0.4, 0.2).normalize(), turns: 0, from: d.quaternion.clone() });
      }
    };
    mk(round.dice, 0.55, true);
    mk(round.barkeep, -0.65, false);
    round.barkeep.forEach((d) => { d.scale.setScalar(0.9); });
    round.home = [...round.dice, ...round.barkeep].map((d) => d.position.clone());
    this.paint(round);
    return new THREE.Box3(new THREE.Vector3(ax - 1.7, ay + 0.8, az - 1.4), new THREE.Vector3(ax + 1.7, ay + 1.7, az + 1.4));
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
      return { fx: 'pop', at: round.dice[die].position.clone(), color: round.held[die] ? 0xffd34a : 0xcccccc };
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
      d.material.emissive.setHex(held ? 0x6b5200 : 0x000000);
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
