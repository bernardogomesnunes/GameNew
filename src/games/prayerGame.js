import * as THREE from 'three';
import { buildChapel, candleGeometry } from '../render/ChapelSet.js';
import { Glows, Shadows, falloff, flameGeometry } from '../render/gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { prayerPays } from '../duilt/HandWork.js';

/**
 * MINI-15: the temple's praying game on the building shell (render/BuildingGame.js),
 * spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 4.
 *
 * An altar in a chapel at dusk (render/ChapelSet.js) with 5 candles set in an
 * arc in front of it.
 * Three verses: the candles light in an order (3, then 4, then 5), then dim;
 * tap them in the same order. A wrong candle puts the verse out and it is
 * shown again. After verse 3, hold Pray for 2
 * seconds while light rises from the altar. A finished round pays one cycle of
 * the temple's tier as devotion (DuiltGame.prayRound), and half as much again
 * with no wrong candle (LAUNCH-34). Leave cancels: nothing is paid or rested
 * (owner, 12 December).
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
/** How high each candle's stand is: the outer ones taller, so all 5 are seen past each other. */
const STANDS = [0.52, 0.3, 0.1, 0.3, 0.52];
/** A candle's wick above its stand, and seconds between the sparks that rise while Pray is held. */
const WICK = 0.42, SPARK = 0.12;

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
  mood: 'chapel',
  closed: true,
  dir: new THREE.Vector3(0, 0.32, 1),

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
    const cx = altar.x + 0.5, cz = altar.z + 0.5, y = altar.y;
    const spots = STANDS.map((up, i) => { const c = candleSpot(i); return { x: c.x, y: up + WICK + 0.1, z: c.z + 0.12 }; });
    const set = buildChapel(altar.id, spots);
    for (const m of [set.mesh, set.lit, set.rays]) { m.position.set(cx, y, cz); stage.group.add(m); }
    round.rays = set.rays;
    round.camera = stage.camera;
    // What a tap or the Pray button holds at the end: the altar's body.
    round.altarMesh = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 0.95), new THREE.MeshBasicMaterial({ visible: false }));
    round.altarMesh.position.set(cx, y + 0.52, cz - 0.25);
    stage.group.add(round.altarMesh);
    const flameGeo = flameGeometry(0.24), shade = new Shadows(stage.group, CANDLES, { opacity: 0.5 });
    round.glows = new Glows(stage.group, CANDLES, stage.camera);
    for (let i = 0; i < CANDLES; i++) {
      const spot = spots[i];
      const body = new THREE.Mesh(candleGeometry(STANDS[i], i + 1), gameMaterial());
      body.position.set(cx + spot.x, y, cz + spot.z);
      body.userData.candle = i;
      const flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: FLAME_OFF, vertexColors: true, fog: false }));
      flame.position.set(body.position.x, y + STANDS[i] + WICK - 0.01, body.position.z);
      stage.group.add(body, flame);
      shade.set(i, body.position.x, y + 0.045, body.position.z, 0.62);
      round.candles.push(body);
      round.flames.push(flame);
    }
    // The light that rises from the altar while Pray is held: a soft glow that grows and brightens.
    round.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: falloff(1.6), color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    round.halo.position.set(cx, y + 1.35, cz - 0.1);
    round.halo.renderOrder = 4;
    stage.group.add(round.halo);
    round.center = new THREE.Vector3(cx, y + 0.9, cz + 0.4);
    this.paint(round);
    return new THREE.Box3(new THREE.Vector3(cx - 1.45, y, cz - 0.6), new THREE.Vector3(cx + 1.45, y + 1.7, cz + 1.6));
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
    // Sparks rise from the altar as the light does.
    round.spark = (round.spark ?? 0) + seconds;
    if (round.spark < SPARK || !round.halo) return null;
    round.spark = 0;
    return { fx: 'spark', at: round.halo.position.clone().setY(round.halo.position.y - 0.25), color: 0xffe08a, silent: true };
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
      // An unlit candle shows only the ember on its wick; a lit one leans and flickers.
      const t = round.time * 9 + i * 1.7, live = on ? 1 : dead ? 0.35 : 0.16;
      f.scale.set(live * (1 + 0.1 * Math.sin(t * 1.3)), live * (1 + 0.16 * Math.sin(t) + 0.06 * Math.sin(t * 2.7)), live);
      f.rotation.z = on ? 0.08 * Math.sin(t * 0.7) : 0;
      const body = round.candles[i];
      body.material.emissive.setHex(on ? 0x5a3410 : 0x000000);
      round.glows.set(i, { x: f.position.x, y: f.position.y + 0.12, z: f.position.z + 0.05 }, on ? 1.45 + 0.06 * Math.sin(t) : dead ? 0.5 : 0, on ? 0xffb04a : 0xff5a2a, on ? 0.62 - 0.27 * (round.held / HOLD_SECONDS) : 0.3);
    });
    const k = round.held / HOLD_SECONDS;
    round.halo.material.opacity = 0.42 * k;
    round.halo.scale.setScalar(0.8 + 3.4 * k);
    if (round.camera) round.halo.quaternion.copy(round.camera.quaternion);
    round.rays.material.opacity = 0.28 + 0.05 * Math.sin(round.time * 0.8) + 0.3 * k;
  },

  made: (round) => (round.phase === 'done' ? { devotion: prayerPays(round.devotion, !round.mistakes) } : {}),
  progress: (round) => (round.verses.slice(0, round.verse).reduce((n, v) => n + v.length, 0) + round.entered + round.held) / PRAYER_STEPS,
  done: (round) => round.phase === 'done',
  finish: (ctx, round) => ctx.game.prayRound(ctx.structure, !round.mistakes),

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
