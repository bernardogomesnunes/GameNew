import * as THREE from 'three';
import { BLOCKS } from '../config/blocks.js';

/**
 * MINI-15: the temple's praying game on the building shell (render/BuildingGame.js),
 * spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 4.
 *
 * The temple's real altar block with 5 candles set in an arc in front of it.
 * Three verses: the candles light in an order (3, then 4, then 5), then dim;
 * tap them in the same order. A wrong candle puts the verse out and it is
 * shown again, with no penalty but time. After verse 3, hold Pray for 2
 * seconds while light rises from the altar. A finished round pays one cycle of
 * the temple's tier as devotion (DuiltGame.prayRound). Leave cancels: nothing
 * is paid or rested (owner, 12 December).
 */
export const CANDLES = 5;
/** Candles in each verse. */
export const VERSES = [3, 4, 5];
/** Seconds the last step is held. */
export const HOLD_SECONDS = 2;
/** Seconds each candle shows lit, the dark gap after it, the pause before a verse, and how long a wrong candle stays out. */
export const SHOW_ON = 0.55, SHOW_GAP = 0.2, LEAD = 0.6, OUT_SECONDS = 0.9;
/** Blocks the temple counts as its altar (config/structures.js ALTARS: marble table, gold block, vase, urn). */
export const ALTAR_IDS = [32, 13, 180, 181];
/** What the bar's progress counts: every candle tap is 1, the hold is HOLD_SECONDS. */
export const PRAYER_STEPS = VERSES.reduce((a, b) => a + b, 0) + HOLD_SECONDS;

const FLAME_ON = 0xffd34a, FLAME_OFF = 0x3a3340, FLAME_OUT = 0x8a4a2a;

/** `n` distinct candle indexes in a random order; `rand` gives 0 to 1. */
export function verseSequence(rand, n) {
  const pool = Array.from({ length: CANDLES }, (_, i) => i);
  const seq = [];
  for (let i = 0; i < n; i++) seq.push(pool.splice(Math.min(pool.length - 1, Math.floor(rand() * pool.length)), 1)[0]);
  return seq;
}

/**
 * The altar cell { x, y, z, id } to pray at: an altar block in the region,
 * the one nearest the region's middle. With no altar in view (or no world)
 * the middle of the region's floor, id 32.
 */
export function findAltar(world, region) {
  const mx = (region.minX + region.maxX) / 2, mz = (region.minZ + region.maxZ) / 2;
  let best = null, bestD = Infinity;
  if (world) {
    for (let y = region.minY; y <= region.maxY; y++) {
      for (let x = region.minX; x <= region.maxX; x++) {
        for (let z = region.minZ; z <= region.maxZ; z++) {
          const id = world.getBlock(x, y, z);
          if (!ALTAR_IDS.includes(id)) continue;
          const d = (x - mx) ** 2 + (z - mz) ** 2 + (y - region.minY) * 4;
          if (d < bestD) { bestD = d; best = { x, y, z, id }; }
        }
      }
    }
  }
  return best ?? { x: Math.floor(mx), y: region.minY, z: Math.floor(mz), id: 32, bare: true };
}

/** Where candle `i` stands, relative to the altar's centre: an arc of 5 across the front (+z), 1.25 blocks out. */
export function candleSpot(i) {
  const a = (Math.PI / 180) * (20 + (140 / (CANDLES - 1)) * i);
  return { x: Math.cos(a) * 1.25, z: Math.sin(a) * 1.25 };
}

export const prayerGame = {
  kind: 'prayer',
  title: 'Pray', verb: 'Pray', backdrop: 'candle',
  tool: null,

  plan(ctx) {
    const { structure, game, world } = ctx;
    const devotion = game.handWork.produces(structure).devotion ?? 0;
    if (!(devotion > 0)) return { refuse: 'It makes nothing yet.' };
    const rand = ctx.rand ?? Math.random;
    return {
      altar: findAltar(world, structure.region), devotion,
      verses: VERSES.map((n) => verseSequence(rand, n)),
      verse: 0, entered: 0, phase: 'show', t: -LEAD, out: 0, held: 0, heldNow: false, mistakes: 0, time: 0,
      candles: [], flames: [], halo: null,
    };
  },

  build(stage, round) {
    const { altar } = round;
    if (!altar.bare) stage.hide([altar]);
    const cx = altar.x + 0.5, cz = altar.z + 0.5, y = altar.y;
    const block = BLOCKS.find((b) => b.id === altar.id);
    const stone = new THREE.MeshLambertMaterial({ color: block?.color ?? 0xece4d3 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.8), stone);
    base.position.set(cx, y + 0.275, cz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), stone);
    top.position.set(cx, y + 0.65, cz);
    round.altarMesh = top;
    stage.group.add(base, top);
    const wax = new THREE.MeshLambertMaterial({ color: 0xf1e8d2 });
    const bodyGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.5, 10), flameGeo = new THREE.SphereGeometry(0.1, 8, 6);
    for (let i = 0; i < CANDLES; i++) {
      const spot = candleSpot(i);
      const body = new THREE.Mesh(bodyGeo, wax);
      body.position.set(cx + spot.x, y + 0.25, cz + spot.z);
      body.userData.candle = i;
      const flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: FLAME_OFF }));
      flame.position.set(body.position.x, y + 0.6, body.position.z);
      flame.scale.setScalar(0.6);
      stage.group.add(body, flame);
      round.candles.push(body);
      round.flames.push(flame);
    }
    // The light that rises from the altar while Pray is held: one soft sphere that grows and brightens.
    round.halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), new THREE.MeshBasicMaterial({ color: FLAME_ON, transparent: true, opacity: 0, depthWrite: false }));
    round.halo.position.set(cx, y + 1.1, cz);
    round.halo.scale.setScalar(0.2);
    stage.group.add(round.halo);
    round.center = new THREE.Vector3(cx, y + 0.6, cz);
    this.paint(round);
    return new THREE.Box3(new THREE.Vector3(cx - 1.55, y, cz - 0.6), new THREE.Vector3(cx + 1.55, y + 1.6, cz + 1.75));
  },

  /** The candle to tap next first (the Pray button taps it), then the others; the altar while praying. */
  targets(round) {
    if (round.phase === 'input') {
      const want = round.verses[round.verse][round.entered];
      return [round.candles[want], ...round.candles.filter((_, i) => i !== want)];
    }
    return round.phase === 'pray' ? [round.altarMesh] : [];
  },

  hit(round, target, tool, point) {
    if (round.phase !== 'input') return null;
    const i = target?.userData?.candle;
    if (i == null) return { fx: 'miss', at: point ?? round.center };
    const at = round.flames[i].position.clone();
    if (i !== round.verses[round.verse][round.entered]) {
      round.mistakes++;
      round.phase = 'out';
      round.out = 0;
      this.paint(round);
      return { fx: 'miss', at };
    }
    round.entered++;
    const ev = { fx: 'pop', at, color: FLAME_ON, sound: 'chime' };
    if (round.entered >= VERSES[round.verse]) {
      round.verse++;
      round.entered = 0;
      round.t = -LEAD;
      round.phase = round.verse >= VERSES.length ? 'pray' : 'show';
    }
    this.paint(round);
    return ev;
  },

  /** Pray is held (the altar, the button or Space): the light rises; letting go lets it fall back. */
  holdable: (round) => round?.phase === 'pray',
  hold(round, target, seconds) {
    if (round.phase !== 'pray') return null;
    round.heldNow = true;
    round.held = Math.min(HOLD_SECONDS, round.held + seconds);
    if (round.held >= HOLD_SECONDS) round.phase = 'done';
    this.paint(round);
    return null;
  },

  update(round, dt) {
    round.time += dt;
    if (round.phase === 'show') {
      round.t += dt;
      if (round.t >= VERSES[round.verse] * (SHOW_ON + SHOW_GAP)) { round.phase = 'input'; round.entered = 0; }
    } else if (round.phase === 'out') {
      round.out += dt;
      if (round.out >= OUT_SECONDS) { round.phase = 'show'; round.entered = 0; round.t = -LEAD; }
    } else if (round.phase === 'pray' && !round.heldNow) round.held = Math.max(0, round.held - dt * 2);
    round.heldNow = false;
    this.paint(round);
  },

  /** Sets every flame and the halo to what the phase shows. */
  paint(round) {
    if (!round.flames.length) return;
    const seq = round.verse < VERSES.length ? round.verses[round.verse] : [];
    let showing = -1;
    if (round.phase === 'show' && round.t >= 0) {
      const step = Math.floor(round.t / (SHOW_ON + SHOW_GAP));
      if (round.t - step * (SHOW_ON + SHOW_GAP) < SHOW_ON) showing = seq[step] ?? -1;
    }
    round.flames.forEach((f, i) => {
      let on = i === showing;
      if (round.phase === 'input') on = seq.slice(0, round.entered).includes(i);
      if (round.phase === 'pray' || round.phase === 'done') on = true;
      const dead = round.phase === 'out';
      f.material.color.setHex(on ? FLAME_ON : dead ? FLAME_OUT : FLAME_OFF);
      f.scale.setScalar(on ? 1 : 0.6);
    });
    const k = round.held / HOLD_SECONDS;
    round.halo.material.opacity = 0.55 * k;
    round.halo.scale.setScalar(0.2 + 1.3 * k);
  },

  made: (round) => (round.phase === 'done' ? { devotion: round.devotion } : {}),
  progress: (round) => (round.verses.slice(0, round.verse).reduce((n, v) => n + v.length, 0) + round.entered + round.held) / PRAYER_STEPS,
  done: (round) => round.phase === 'done',
  finish: (ctx, round) => ctx.game.prayRound(ctx.structure),

  hint(round) {
    switch (round.phase) {
      case 'show': return `Watch verse ${round.verse + 1} of ${VERSES.length}.`;
      case 'input': return `Light them in the same order. ${round.entered} of ${VERSES[round.verse]}.`;
      case 'out': return 'Wrong candle. It goes out. Watch again.';
      case 'pray': return 'Hold Pray while the light rises.';
      default: return 'Done.';
    }
  },
};
