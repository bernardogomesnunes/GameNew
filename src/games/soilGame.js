import * as THREE from 'three';
import { SoilView, PLOTS, BED_HEIGHT } from '../render/SoilView.js';
import { farmSoilCell } from './farmSoil.js';
import { CROPS_BY_KIND } from '../config/crops.js';

/**
 * MINI-14: the farm game on the building shell (render/BuildingGame.js), spec
 * docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 3.
 * 5 holes in a raised bed. Pick a crop (seed packets, only when the
 * farm has sown more than one; never the bag's seeds), tap each hole to drop a
 * seed, drag the watering can across the bed (watered plants ripen in 2 s,
 * dry ones in 3 s), pull the weed if one sprouts (1 round in 5; the bed grows
 * 1 s slower until it is out), then pick plant by plant. Each pick adds 1 food
 * to the made list and the fifth also drops the seed: 5 food and 1 seed, as
 * before. Leave cancels: nothing is paid and no rest starts (owner, 12 December).
 * The rules are DuiltGame.farmRound.
 */
export const WEED_CHANCE = 0.2;
const WATER = 0x6ab8ff, GOLD = 0xffe08a, SOIL = 0x7a4d2c, LEAFY = 0x6ea653;
/** Camera direction: from the player's side, 42 degrees up, so every hole is seen. */
const DIR = new THREE.Vector3(0, 0.72, 0.8);

const plotOf = (round, target) => (target?.userData?.plot != null ? target.userData.plot : -1);
const above = (view, i, lift = 0.5) => new THREE.Vector3(view.group.position.x + view.plots[i].x, view.group.position.y + BED_HEIGHT + lift, view.group.position.z + view.plots[i].z);

export const soilGame = {
  kind: 'soil',
  title: 'Work the soil', verb: 'Plant', backdrop: null,
  tool: null,
  dir: DIR,

  plan(ctx) {
    const { structure, world } = ctx;
    const kinds = (structure.seeds ?? []).filter((k) => CROPS_BY_KIND.has(k));
    if (!kinds.length) return { refuse: 'Sow a seed in the farm first.' };
    const at = farmSoilCell(world, structure.region);
    return { at, kinds, view: null, weed: ctx.rand() < WEED_CHANCE, pickedFirst: false };
  },

  /** Hides what stands on the bed's cells, draws the bed, and returns the box the camera frames. */
  build(stage, round) {
    const { at } = round;
    const cells = [];
    for (let dx = -2; dx <= 2; dx++) for (let dz = -1; dz <= 1; dz++) {
      const c = { x: at.x + dx, y: at.y + 1, z: at.z + dz };
      if (stage.world?.getBlock(c.x, c.y, c.z)) cells.push(c);
    }
    if (cells.length) stage.hide(cells);
    round.view = new SoilView({ scene: stage.group });
    round.view.start({ at, kinds: round.kinds, weed: round.weed });
    round.view.glowOn(stage.camera);
    return round.view.box;
  },

  /** What a tap can reach, in priority order: the weed, ripe plants, packets, empty holes, dry plants, wet plants. */
  targets(round) {
    const v = round.view;
    if (!v?.active) return [];
    const by = (phase) => v.plots.filter((p) => p.phase === phase).map((p) => p.block);
    const out = [];
    if (v.weedOn) out.push(v.weedMesh);
    out.push(...by('ripe'), ...v.packets);
    if (v.kind) out.push(...by('empty'));
    out.push(...v.plots.filter((p) => p.phase === 'growing' && !p.watered).map((p) => p.block), ...v.plots.filter((p) => p.phase === 'growing' && p.watered).map((p) => p.block));
    return out;
  },

  hit(round, target, tool, point) {
    const v = round.view;
    if (!target) return { fx: 'miss', at: point ?? v.group.getWorldPosition(new THREE.Vector3()) };
    if (target === v.weedMesh) {
      if (!v.pullWeed()) return null;
      return [{ fx: 'crack', at: target.getWorldPosition(new THREE.Vector3()), color: 0x4f7a2c, sound: 'grass', mesh: null },
        { fx: 'pop', at: target.getWorldPosition(new THREE.Vector3()), color: 0x8cc463, silent: true }];
    }
    if (target.userData.kind) {
      const at = target.getWorldPosition(new THREE.Vector3());
      if (!v.choose(target.userData.kind)) return null;
      return { fx: 'pop', at, color: v.crop.crop };
    }
    const i = plotOf(round, target);
    if (i < 0) return { fx: 'miss', at: point ?? target.getWorldPosition(new THREE.Vector3()) };
    const p = v.plots[i];
    if (p.phase === 'empty') {
      if (!v.sow(i)) return null;
      return { fx: 'chip', at: above(v, i, 0.4), color: SOIL, sound: 'dirt', mesh: p.block };
    }
    if (p.phase === 'ripe') {
      if (!v.pick(i)) return null;
      const food = v.picked;
      const evs = [
        { fx: 'chip', at: above(v, i, 0.3), color: v.crop.leaf, sound: 'grass', mesh: p.block },
        { fx: 'pop', at: above(v, i, 0.7), color: v.crop.crop, silent: true },
      ];
      if (food === PLOTS) evs.push({ fx: 'pop', at: above(v, i, 0.9), color: GOLD, silent: true });
      return evs;
    }
    if (p.phase === 'growing') return soilGame.drag(round, target);
    return null;
  },

  /** The watering can: a press that moves over a dry plant that is growing waters it. */
  drag(round, target) {
    const v = round.view;
    const i = plotOf(round, target);
    if (i < 0 || !v.water(i)) return null;
    return { fx: 'pop', at: above(v, i, 0.6), color: WATER, sound: 'dirt' };
  },

  update(round, dt) {
    round.view.update(dt);
  },

  /** The goods picked so far, shown live and paid only when the round finishes: 1 food a pick, the seed with the fifth. */
  made(round) {
    const v = round.view;
    const n = v ? v.picked : 0;
    if (!n || !v.crop) return {};
    return { [v.crop.produce]: n, ...(n >= PLOTS ? { [`seeds_${v.kind}`]: 1 } : {}) };
  },

  /** The grow bar follows the slowest plant (MINI-7). */
  progress: (round) => round.view?.progress ?? 0,

  done: (round) => !!round.view?.done,

  finish(ctx, round) {
    return ctx.game.farmRound(ctx.structure, round.view.kind);
  },

  /** The button says what it does next. */
  verbOf(round) {
    const v = round.view;
    if (!v?.active) return 'Plant';
    return v.weedOn ? 'Pull' : v.choosing ? 'Choose' : v.plots.some((p) => p.phase === 'ripe') ? 'Pick' : !v.allSown ? 'Plant' : v.plots.some((p) => p.phase === 'growing' && !p.watered) ? 'Water' : 'Wait';
  },

  hint(round) {
    const v = round.view;
    if (v.choosing) return 'Tap a seed packet to choose the crop.';
    if (v.weedOn) return 'A weed! Tap it to pull it. Until then every plant grows 1 s slower.';
    if (v.plots.some((p) => p.phase === 'ripe')) return 'Tap each glowing plant to pick it.';
    if (!v.allSown) return `Tap a hole to drop a seed. ${PLOTS - v.sown} to go.`;
    return 'Drag across the bed to water it. Wet plants ripen sooner.';
  },
};
