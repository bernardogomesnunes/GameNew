import * as THREE from 'three';
import { BLOCKS_BY_ID } from '../config/blocks.js';
import { ITEMS_BY_ID } from '../config/items.js';
import { SWINGS } from '../duilt/HandWork.js';
import { findRockFace, CRACK_SEGMENTS } from './quarryGame.js';

/**
 * MINI-13: the mine's 3D game (spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md,
 * section 2). A real 3 by 3 rock wall from the mine's region (deepest first) is drawn at 1 block a cell.
 * 3 of its blocks are ore: the round's 3 items, picked at Start by the building's credit rule
 * (`HandWork.planItems`), so the long-run mix is unchanged. Tap each ore block until it comes out. Needs a
 * pickaxe selected. Pays 1 item a block only when the third is out; Leave cancels.
 */

/** Items a round makes. */
export const ORE_BLOCKS = SWINGS;
/** How much harder than plain rock each item is: 0 coal, stone, copper; 1 iron and gold; 2 the three gems. */
export const HARDNESS = { coal: 0, stone: 0, copper_ore: 0, iron_ore: 1, gold_ore: 1, diamond: 2, sunstone: 2, nightstone: 2 };
/** Vein colours, brighter than the dull item colours so the ore reads on the wall. */
const VEIN = { copper_ore: 0xd98c5a, coal: 0x1c1b1e, iron_ore: 0xc9a79a, gold_ore: 0xf2cc4a, diamond: 0x7fe6f2, sunstone: 0xffd76a, nightstone: 0x7a5ad0, stone: 0xd9d6cf };
const GLOWS = new Set(['diamond', 'sunstone', 'nightstone']);
const LOOK_DOWN = Math.PI / 7.2;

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
  tight: true,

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
    const n = new THREE.Vector3(face.normal.x, 0, face.normal.z);
    stage.hide(face.cells);
    const geo = new THREE.BoxGeometry(0.97, 0.97, 0.97);
    const panel = new THREE.BoxGeometry(0.62, 0.62, 0.14);
    round.dark = new THREE.MeshStandardMaterial({ color: 0x4a4540, flatShading: true, roughness: 1 });
    face.cells.forEach((c, k) => {
      const base = new THREE.Color(BLOCKS_BY_ID.get(c.id)?.color ?? 0xbab8b3);
      base.multiplyScalar(0.72).offsetHSL(0, 0, ((((c.x * 7 + c.y * 13 + c.z * 5) % 5) - 2) * 0.012));
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: base, flatShading: true, roughness: 0.95 }));
      mesh.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
      mesh.userData = { k, home: mesh.position.clone() };
      stage.group.add(mesh);
      round.blocks[k] = mesh;
    });
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    for (const p of round.picks) {
      const cell = round.blocks[p.k];
      p.base = cell;
      const glow = GLOWS.has(p.item);
      const color = VEIN[p.item] ?? ITEMS_BY_ID.get(p.item)?.color ?? 0xcccccc;
      const vein = new THREE.Mesh(p.item === 'stone' ? new THREE.BoxGeometry(0.74, 0.74, 0.3) : panel,
        new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, emissive: glow ? color : 0x000000, emissiveIntensity: glow ? 0.5 : 0 }));
      vein.quaternion.copy(q);
      vein.position.copy(cell.position).addScaledVector(n, 0.5 + (p.item === 'stone' ? 0.0 : 0.02));
      stage.group.add(vein);
      p.vein = vein;
    }
    // The crack: thin dark bars, moved to the ore block being hit.
    const bar = new THREE.BoxGeometry(1, 0.07, 0.03);
    const mat = new THREE.MeshBasicMaterial({ color: 0x1b1612 });
    const crack = new THREE.Group();
    CRACK_SEGMENTS.forEach(([x, y, len, rot]) => {
      const seg = new THREE.Mesh(bar, mat);
      seg.scale.x = len; seg.position.set(x, y, 0); seg.rotation.z = rot;
      crack.add(seg);
    });
    crack.quaternion.copy(q);
    crack.visible = false;
    stage.group.add(crack);
    round.crack = crack;
    // A prop beam across the top with a lantern on a chain: the round's one point light.
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, flatShading: true });
    const right = new THREE.Vector3(face.normal.z, 0, -face.normal.x);
    const top = face.center.y + 1.5, front = new THREE.Vector3(face.center.x, 0, face.center.z).addScaledVector(n, 0.5 + 0.7);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 0.22), wood);
    beam.quaternion.copy(q);
    beam.position.set(front.x, top + 0.62, front.z);
    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), wood);
    const lanternAt = new THREE.Vector3(front.x, top + 0.22, front.z).addScaledVector(right, -0.9);
    chain.position.set(lanternAt.x, top + 0.42, lanternAt.z);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), new THREE.MeshBasicMaterial({ color: 0xffc870 }));
    lantern.position.copy(lanternAt);
    stage.group.add(beam, chain, lantern);
    round.pointLight = { at: lanternAt.clone().addScaledVector(n, 0.3), color: 0xffb060, intensity: 1.6, distance: 9, flicker: 0.18 };
    for (const p of round.picks) this.refresh(round, p);
    return new THREE.Box3(
      new THREE.Vector3(face.center.x - (face.normal.z ? 1.5 : 0.5), face.center.y - 1.5, face.center.z - (face.normal.z ? 0.5 : 1.5)),
      new THREE.Vector3(face.center.x + (face.normal.z ? 1.5 : 0.5), face.center.y + 1.5, face.center.z + (face.normal.z ? 0.5 : 1.5)));
  },

  /** Puts the crack on `p`'s block and shows as many bars as it has had hits. */
  refresh(round, p, tool = round.tool) {
    if (!p.base) return;
    const n = new THREE.Vector3(round.face.normal.x, 0, round.face.normal.z);
    round.crack.visible = !p.done && p.hits > 0;
    if (!round.crack.visible) return;
    round.crack.position.copy(p.base.userData.home).addScaledVector(n, 0.5 + 0.17);
    const need = tapsFor(tool ?? 'pickaxe', p.item);
    const shown = Math.max(1, Math.ceil((CRACK_SEGMENTS.length * p.hits) / need));
    round.crack.children.forEach((seg, i) => { seg.visible = i < shown; });
  },

  targets: (round) => round.picks.filter((p) => !p.done).map((p) => p.base),

  hit(round, target, tool, point) {
    const p = round.picks.find((x) => x.base === target && !x.done);
    if (round.picked >= ORE_BLOCKS) return null;
    if (!p) return { fx: 'miss', at: point ?? new THREE.Vector3(round.at.x, round.at.y, round.at.z) };
    round.tool = tool;
    p.hits++;
    const n = new THREE.Vector3(round.face.normal.x, 0, round.face.normal.z);
    const at = p.base.userData.home.clone().addScaledVector(n, 0.55);
    const color = p.vein.material.color.getHex();
    if (p.hits < tapsFor(tool, p.item)) { this.refresh(round, p, tool); return { fx: 'chip', at, color, sound: 'stone', mesh: p.vein }; }
    // The block comes out: its vein goes, the hole is a dark recess in the rock.
    p.done = true;
    round.picked++;
    p.base.material.dispose();
    p.base.material = round.dark;
    p.base.scale.setScalar(0.9);
    p.base.position.copy(p.base.userData.home).addScaledVector(n, -0.3);
    p.vein.visible = false;
    round.crack.visible = false;
    return { fx: 'crack', at, color, sound: 'stone' };
  },

  update(round, dt) {
    round.t = (round.t ?? 0) + dt;
    // Ore veins pulse faintly so they read as the targets.
    for (const p of round.picks) {
      if (p.done) continue;
      const base = GLOWS.has(p.item) ? 0.5 : 0;
      p.vein.material.emissive.setHex(GLOWS.has(p.item) ? p.vein.material.color.getHex() : 0x3a2a08);
      p.vein.material.emissiveIntensity = base + 0.25 + 0.2 * Math.sin(round.t * 4 + p.k);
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
