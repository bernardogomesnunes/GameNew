import * as THREE from 'three';
import { SUNSTONE_ORE, NIGHTSTONE_ORE, COAL_ORE, DIAMOND_ORE } from '../config/blocks.js';
import { ITEMS_BY_ID } from '../config/items.js';
import { SWINGS } from '../duilt/HandWork.js';
import { rockMesh, holeGeometry, crackCard, setCrack } from '../render/RockView.js';
import { buildTunnel, nuggetGeometry } from '../render/MineSet.js';
import { targetFrame, Glows } from '../render/gameKit.js';
import { gameMaterial } from '../world/ChunkMesher.js';
import { findRockFace } from './quarryGame.js';

/**
 * MINI-13: the mine's 3D game (spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md,
 * section 2). A real 3 by 3 rock wall from the mine's region (deepest first) is drawn at 1 block a cell.
 * 3 of its blocks are ore: the round's 3 items, picked at Start by the building's credit rule
 * (`HandWork.planItems`), so the long-run mix is unchanged. Tap each ore block until it comes out. Needs a
 * pickaxe selected. The face is worked in a lantern-lit gallery (render/MineSet.js). Pays 1 item a block only when the third is out; Leave cancels.
 */

/** Items a round makes. */
export const ORE_BLOCKS = SWINGS;
/** How much harder than plain rock each item is: 0 coal, stone, copper; 1 iron and gold; 2 the three gems. */
export const HARDNESS = { coal: 0, stone: 0, copper_ore: 0, iron_ore: 1, gold_ore: 1, diamond: 2, sunstone: 2, nightstone: 2 };
/** Vein colours, brighter than the dull item colours so the ore reads on the wall. */
const VEIN = { copper_ore: 0xd98c5a, coal: 0x3a3942, iron_ore: 0xc9a79a, gold_ore: 0xf2cc4a, diamond: 0x7fe6f2, sunstone: 0xffd76a, nightstone: 0x7a5ad0, stone: 0xd9d6cf };
const GLOWS = new Set(['diamond', 'sunstone', 'nightstone']);
/** The block each item is dug from: the world's own ore blocks. */
const ORE_BLOCK = { coal: COAL_ORE, copper_ore: 39, iron_ore: 38, gold_ore: 40, diamond: DIAMOND_ORE, sunstone: SUNSTONE_ORE, nightstone: NIGHTSTONE_ORE, stone: 8 };
const LOOK_DOWN = Math.PI / 20;
/** Seconds a freed ore takes to fly out of its hole. */
const FLY = 0.45;

/**
 * Taps an ore block takes: a Stone Pickaxe 3 for coal, stone and copper, 4 for iron and gold, 5 for diamond,
 * sunstone and nightstone; an Iron Pickaxe or any better one takes 1 less each (2, 3, 4).
 */
export function tapsFor(tool, item) {
  const base = tool === 'pickaxe' ? 3 : 2;
  return base + (HARDNESS[item] ?? 0);
}

export const mineGame = {
  kind: 'mine',
  title: 'Pick ore', verb: 'Pick', backdrop: 'deep',
  tool: 'pickaxe',
  mood: 'mine',
  closed: true,

  plan(ctx) {
    const s = ctx.structure;
    const face = findRockFace(ctx.world, s.region, ctx.near ?? null, { deepest: true });
    if (!face) return { refuse: 'No rock wall here to work.' };
    const n = face.normal;
    const { items, credit } = ctx.game.handWork.planItems(s, ORE_BLOCKS);
    // Which cells hold the ore: 3 distinct, picked at random.
    const pool = face.cells.map((c, k) => k);
    const picks = items.map((item) => ({ k: pool.splice(Math.floor(ctx.rand() * pool.length) % pool.length, 1)[0], item, hits: 0, done: false, base: null, vein: null }));
    return {
      face, items, credit, picks, picked: 0, tool: null,
      at: { x: face.center.x, y: face.center.y, z: face.center.z },
      dir: new THREE.Vector3(n.x, 0, n.z).multiplyScalar(Math.cos(LOOK_DOWN)).setY(Math.sin(LOOK_DOWN)),
      blocks: [], crack: null,
    };
  },

  build(stage, round) {
    const { face } = round;
    const n = round.out = new THREE.Vector3(face.normal.x, 0, face.normal.z);
    const right = new THREE.Vector3(face.normal.z, 0, -face.normal.x), up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const mid = new THREE.Vector3(face.center.x, face.center.y, face.center.z);
    /** A point of the set (across, up, toward the camera from the middle of the face) in the world. */
    const at = (v) => mid.clone().addScaledVector(right, v.x).addScaledVector(up, v.y).addScaledVector(n, v.z);
    stage.hide(face.cells);
    const set = buildTunnel();
    for (const m of [set.mesh, set.glass]) { m.position.copy(mid); m.quaternion.copy(q); stage.group.add(m); }
    face.cells.forEach((c, k) => {
      const ore = round.picks.find((p) => p.k === k), id = ore ? ORE_BLOCK[ore.item] ?? c.id : c.id;
      const mesh = rockMesh(id, ore ? 1 : 0.86);
      mesh.quaternion.copy(q);
      mesh.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
      mesh.userData = { k, id, home: mesh.position.clone() };
      stage.group.add(mesh);
      round.blocks[k] = mesh;
    });
    round.glows = new Glows(stage.group, ORE_BLOCKS + 1, stage.camera);
    round.lamp = at(set.lamp);
    for (const p of round.picks) {
      p.base = round.blocks[p.k];
      const vein = new THREE.Mesh(nuggetGeometry(p.k + 1, GLOWS.has(p.item)), gameMaterial({ color: VEIN[p.item] ?? ITEMS_BY_ID.get(p.item)?.color ?? 0xcccccc }));
      vein.quaternion.copy(q);
      vein.position.copy(p.base.position).addScaledVector(n, 0.5);
      stage.group.add(vein);
      p.vein = vein;
      p.fly = 0;
    }
    // The crack on the ore block being hit, and the gold corners on the one to hit next.
    round.crack = crackCard();
    round.crack.visible = false;
    round.frame = targetFrame(1.02);
    for (const m of [round.crack, round.frame]) { m.quaternion.copy(q); stage.group.add(m); }
    round.pointLight = { at: round.lamp.clone().addScaledVector(n, 0.5), color: 0xffa850, intensity: 2.6, distance: 9, flicker: 0.14 };
    for (const p of round.picks) this.refresh(round, p);
    const x = new THREE.Vector3(Math.abs(right.x), 0, Math.abs(right.z)).multiplyScalar(1.54), z = new THREE.Vector3(Math.abs(n.x), 0, Math.abs(n.z)).multiplyScalar(0.5);
    return new THREE.Box3(mid.clone().sub(x).sub(z).setY(mid.y - 1.5), mid.clone().add(x).add(z).setY(mid.y + 2.1));
  },

  /** The block the action button works: the first not picked. */
  next: (round) => round.picks.find((p) => !p.done) ?? null,

  /** Where the pickaxe is drawn: at the ore last hit while it lasts, else at the next. */
  toolAt(round) {
    const p = round.last && !round.last.done ? round.last : this.next(round);
    return p ? p.base.userData.home.clone().addScaledVector(round.out, 0.62) : null;
  },

  /** Puts the crack on `p`'s block, as far as its hits have run it. */
  refresh(round, p, tool = round.tool) {
    if (!p.base) return;
    round.crack.visible = !p.done && p.hits > 0;
    if (!round.crack.visible) return;
    round.crack.position.copy(p.base.userData.home).addScaledVector(round.out, 0.505);
    setCrack(round.crack, 0.15 + (0.85 * p.hits) / tapsFor(tool ?? 'pickaxe', p.item));
  },

  targets: (round) => round.picks.filter((p) => !p.done).map((p) => p.base),

  hit(round, target, tool, point) {
    const p = round.picks.find((x) => x.base === target && !x.done);
    if (round.picked >= ORE_BLOCKS) return null;
    if (!p) return { fx: 'miss', at: point ?? new THREE.Vector3(round.at.x, round.at.y, round.at.z) };
    round.tool = tool;
    round.last = p;
    p.shake = 1;
    p.hits++;
    const n = new THREE.Vector3(round.face.normal.x, 0, round.face.normal.z);
    const at = p.base.userData.home.clone().addScaledVector(n, 0.55);
    const color = p.vein.material.color.getHex();
    if (p.hits < tapsFor(tool, p.item)) { this.refresh(round, p, tool); return { fx: 'chip', at, color, sound: 'stone', mesh: p.vein }; }
    // The ore comes out: it flies from the rock and leaves a hollow with its rubble.
    p.done = true;
    round.picked++;
    p.base.geometry.dispose();
    p.base.geometry = holeGeometry(p.base.userData.id, 1, p.k + 1);
    round.crack.visible = false;
    return { fx: 'crack', at, color, sound: 'stone' };
  },

  update(round, dt) {
    round.t = (round.t ?? 0) + dt;
    round.glows.set(ORE_BLOCKS, round.lamp, 2.6 + 0.12 * Math.sin(round.t * 9), 0xffa04a, 0.5);
    round.picks.forEach((p, i) => {
      const gem = GLOWS.has(p.item), beat = 0.5 + 0.5 * Math.sin(round.t * 4 + p.k), home = p.base.userData.home;
      p.shake = Math.max(0, (p.shake ?? 0) - dt * 6);
      if (p.done) {
        p.fly = Math.min(1, p.fly + dt / FLY);
        p.vein.visible = p.fly < 1;
        p.vein.position.copy(home).addScaledVector(round.out, 0.5 + 2.2 * p.fly).setY(home.y + 1.1 * Math.sin(p.fly * Math.PI) * (1 - p.fly * 0.4));
        p.vein.scale.setScalar(1 - 0.75 * p.fly * p.fly);
        round.glows.set(i, p.vein.position, p.fly < 1 ? 1.4 : 0, VEIN[p.item] ?? 0xffffff, 0.5 * (1 - p.fly));
        return;
      }
      // Each hit works the ore a little further out of the rock.
      p.vein.position.copy(home).addScaledVector(round.out, 0.5 + (0.12 * p.hits) / tapsFor(round.tool ?? 'pickaxe', p.item));
      p.base.position.copy(home).addScaledVector(round.out, -0.05 * p.shake);
      p.vein.material.emissive.copy(p.vein.material.color);
      p.vein.material.emissiveIntensity = (gem ? 0.45 : 0.1) + (gem ? 0.3 : 0.12) * beat;
      round.glows.set(i, p.vein.position, gem ? 1.7 : 1.3, VEIN[p.item] ?? 0xffffff, (gem ? 0.28 : 0.09) + 0.1 * beat);
    });
    const next = this.next(round);
    round.frame.visible = !!next;
    if (next) {
      round.frame.position.copy(next.base.userData.home).addScaledVector(round.out, 0.53);
      round.frame.scale.setScalar(1 + 0.025 * Math.sin(round.t * 5));
    }
  },

  made(round) {
    const made = {};
    for (const p of round.picks) if (p.done) made[p.item] = (made[p.item] ?? 0) + 1;
    return made;
  },
  progress: (round) => round.picks.reduce((n, p) => n + (p.done ? 1 : Math.min(0.99, p.hits / tapsFor(round.tool ?? 'pickaxe', p.item))), 0) / ORE_BLOCKS,
  done: (round) => round.picked >= ORE_BLOCKS,

  finish(ctx, round) {
    return ctx.game.mineRound(ctx.structure, ctx.held, round.items, round.credit);
  },

  hint(round, tool) {
    if (round.picked >= ORE_BLOCKS) return 'Done.';
    const left = ORE_BLOCKS - round.picked;
    return `Tap an ore block to pick it out. ${left} ${left === 1 ? 'block' : 'blocks'} left.`;
  },
};
