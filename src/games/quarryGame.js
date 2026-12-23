import * as THREE from 'three';
import { BLOCKS_BY_ID, WHITE_STONE, TURQUOISE_STONE, ORANGE_STONE, GREY_STONE, AIR } from '../config/blocks.js';
import { rockMesh, holeGeometry, crackCard, setCrack, hash } from '../render/RockView.js';
import { targetFrame, Glows } from '../render/gameKit.js';
import { yieldFor, QUARRY_ROUND, QUARRY_CRACKS } from '../duilt/HandWork.js';

/**
 * MINI-12: the quarry's 3D game (spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md,
 * section 2, with the owner's 12 December yields). A real 3 by 3 rock face from the quarry's region is
 * drawn at 1 block a cell in its own block tiles (render/RockView.js); one block at a time is lit and cracked, tap it until it splits, 3 blocks a
 * round. Needs a pickaxe selected. Pays QUARRY_ROUND only when the third block splits; Leave cancels.
 */

/** Cells the face is made of: stone, cobblestone and the four coloured stones. */
export const ROCK_IDS = new Set([3, 8, WHITE_STONE, TURQUOISE_STONE, ORANGE_STONE, GREY_STONE]);
/** The face is 3 by 3 and needs this many of its 9 cells to be solid rock with air in front. */
export const FACE = 3, FACE_MIN = 6;
const NORMALS = [{ x: 0, z: 1 }, { x: 0, z: -1 }, { x: 1, z: 0 }, { x: -1, z: 0 }];
/** How far the camera looks down on the face. */
const LOOK_DOWN = Math.PI / 10;

/**
 * Taps a block takes: Stone Pickaxe 3, Iron 2, Gold, Sky, Dark and Diamond 1
 * (any other pickaxe counts as a Stone Pickaxe).
 */
export function tapsFor(id) {
  if (id === 'pickaxe_iron') return 2;
  if (['pickaxe_gold', 'pickaxe_sky', 'pickaxe_dark', 'pickaxe_diamond'].includes(id)) return 1;
  return 3;
}

/**
 * A real rock face in the quarry's region, or null: a 3 by 3 patch in one
 * vertical plane, with at least FACE_MIN solid rock cells that have air in
 * front (the side facing the player). The one nearest `near` (the player,
 * else the region's centre) wins; ties go to the patch with more rock. With `deepest`
 * (the mine) the lowest patch wins first, then the nearest.
 * Returns { normal {x,z}, cells [{ x, y, z, id, i, j }] (i across, j up), center {x,y,z} } in world cells.
 */
export function findRockFace(world, region, near = null, { deepest = false } = {}) {
  const cx = near?.x ?? (region.minX + region.maxX + 1) / 2, cy = near?.y ?? (region.minY + region.maxY + 1) / 2, cz = near?.z ?? (region.minZ + region.maxZ + 1) / 2;
  let best = null, bestScore = Infinity;
  for (const n of NORMALS) {
    const alongX = n.z !== 0; // the plane runs along x when the face looks along z
    const [u0, u1] = alongX ? [region.minX, region.maxX] : [region.minZ, region.maxZ];
    const [w0, w1] = alongX ? [region.minZ, region.maxZ] : [region.minX, region.maxX];
    for (let w = w0; w <= w1; w++) {
      for (let u = u0; u + FACE - 1 <= u1; u++) {
        for (let y = region.minY; y + FACE - 1 <= region.maxY; y++) {
          const cells = [];
          for (let j = 0; j < FACE; j++) {
            for (let i = 0; i < FACE; i++) {
              const x = alongX ? u + i : w, z = alongX ? w : u + i, yy = y + j;
              const id = world.getBlock(x, yy, z);
              if (!ROCK_IDS.has(id) || world.getBlock(x + n.x, yy, z + n.z) !== AIR) continue;
              cells.push({ x, y: yy, z, id, i, j });
            }
          }
          if (cells.length < FACE_MIN) continue;
          const center = { x: (alongX ? u + FACE / 2 : w + 0.5), y: y + FACE / 2, z: (alongX ? w + 0.5 : u + FACE / 2) };
          const score = (deepest ? center.y * 1e4 : 0) + (center.x - cx) ** 2 + (center.y - cy) ** 2 + (center.z - cz) ** 2 - cells.length * 0.01;
          if (score >= bestScore) continue;
          bestScore = score;
          best = { normal: n, cells, center };
        }
      }
    }
  }
  return best;
}

export const quarryGame = {
  kind: 'quarry',
  title: 'Chip stone', verb: 'Chip', backdrop: null,
  tool: 'pickaxe',

  plan(ctx) {
    const s = ctx.structure;
    const face = findRockFace(ctx.world, s.region, ctx.near ?? null);
    if (!face) return { refuse: 'No open rock face here. Dig into the rock first.' };
    const n = face.normal;
    const horizontal = new THREE.Vector3(n.x, 0, n.z);
    // Which cells are split, in the order they are lit: 3 distinct, picked at random.
    const pool = face.cells.map((c, k) => k);
    const order = [];
    for (let k = 0; k < QUARRY_CRACKS; k++) order.push(pool.splice(Math.floor(ctx.rand() * pool.length) % pool.length, 1)[0]);
    return {
      face, order, lit: 0, hits: 0, cracks: 0, tool: null,
      at: { x: face.center.x, y: face.center.y, z: face.center.z },
      dir: horizontal.clone().multiplyScalar(Math.cos(LOOK_DOWN)).setY(Math.sin(LOOK_DOWN)),
      blocks: [], crack: null,
    };
  },

  build(stage, round) {
    const { face } = round;
    const n = round.out = new THREE.Vector3(face.normal.x, 0, face.normal.z);
    const q = round.turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    stage.hide(face.cells);
    face.cells.forEach((c, k) => {
      const mesh = rockMesh(c.id, 0.95 + 0.1 * hash(c.x + c.z, c.y));
      mesh.quaternion.copy(q);
      // Hewn rock: no two blocks stand quite flush.
      mesh.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5).addScaledVector(n, 0.02 + 0.09 * hash(c.x + c.z, c.y, 3));
      mesh.userData = { k, id: c.id, split: false, home: mesh.position.clone(), color: BLOCKS_BY_ID.get(c.id)?.color ?? 0xbab8b3 };
      stage.group.add(mesh);
      round.blocks[k] = mesh;
    });
    // On the lit block: the crack, the gold corners every game marks its target with, and a warm glow behind them.
    round.crack = crackCard();
    round.frame = targetFrame(1.02);
    for (const m of [round.crack, round.frame]) { m.quaternion.copy(q); stage.group.add(m); }
    round.glow = new Glows(stage.group, 1, stage.camera);
    round.glow.mesh.renderOrder = 1; // under the crack, so the crack stays dark on it
    this.light(round);
    return new THREE.Box3(
      new THREE.Vector3(face.center.x - (face.normal.z ? 1.5 : 0.5), face.center.y - 1.5, face.center.z - (face.normal.z ? 0.5 : 1.5)),
      new THREE.Vector3(face.center.x + (face.normal.z ? 1.5 : 0.5), face.center.y + 1.5, face.center.z + (face.normal.z ? 0.5 : 1.5)));
  },

  /** The middle of the lit block's front. */
  front(round, out = 0.5) {
    return round.blocks[round.order[round.lit]].userData.home.clone().addScaledVector(round.out, out);
  },

  /** Where the pickaxe is drawn: at the lit block, put away once the round is over. */
  toolAt(round) { return this.done(round) ? null : this.front(round, 0.55); },

  /** Puts the crack and the gold corners on the lit block, the crack as far as its hits have run it. */
  light(round) {
    const mesh = round.blocks[round.order[round.lit]];
    if (!round.crack) return;
    round.crack.visible = round.frame.visible = !!mesh && !this.done(round);
    if (!mesh) return;
    round.crack.position.copy(this.front(round, 0.505));
    round.frame.position.copy(this.front(round, 0.53));
    setCrack(round.crack, 0.4 + (0.6 * round.hits) / tapsFor(round.tool ?? 'pickaxe'));
  },

  targets: (round) => (round.cracks >= QUARRY_CRACKS ? [] : [round.blocks[round.order[round.lit]]]),

  hit(round, target, tool, point) {
    const lit = round.blocks[round.order[round.lit]];
    if (round.cracks >= QUARRY_CRACKS) return null;
    if (!target || target !== lit) return { fx: 'miss', at: point ?? lit.position.clone() };
    round.tool = tool;
    round.hits++;
    const need = tapsFor(tool);
    const at = lit.position.clone().addScaledVector(new THREE.Vector3(round.face.normal.x, 0, round.face.normal.z), 0.5);
    const color = lit.userData.color;
    round.knock = 1;
    if (round.hits < need) { this.light(round); return { fx: 'chip', at, color, sound: 'stone', mesh: lit }; }
    // The block splits: a hollow with its rubble is left in the rock.
    round.hits = 0;
    round.cracks++;
    lit.geometry.dispose();
    lit.geometry = holeGeometry(lit.userData.id, 1, lit.userData.k + 1);
    lit.material.emissive.setHex(0);
    lit.userData.split = true;
    lit.scale.setScalar(0.98);
    lit.position.copy(lit.userData.home);
    if (round.lit < QUARRY_CRACKS - 1) round.lit++;
    this.light(round);
    return { fx: 'crack', at, color, sound: 'stone' };
  },

  update(round, dt) {
    round.t = (round.t ?? 0) + dt;
    const lit = round.blocks[round.order[round.lit]];
    const on = lit && round.cracks < QUARRY_CRACKS && !lit.userData.split;
    const beat = 0.5 + 0.5 * Math.sin(round.t * 5);
    round.glow.set(0, this.front(round, 0.6), on ? 1.9 : 0, 0xffb84a, 0.12 + 0.1 * beat);
    if (!on) return;
    round.frame.scale.setScalar(1 + 0.025 * beat);
    // A hit knocks the block back a little; it settles forward again.
    round.knock = Math.max(0, (round.knock ?? 0) - dt * 8);
    lit.position.copy(lit.userData.home).addScaledVector(round.out, -0.06 * round.knock);
  },

  made: (round) => yieldFor(QUARRY_ROUND, round.cracks),
  progress: (round) => (round.cracks + Math.min(0.99, round.hits / tapsFor(round.tool ?? 'pickaxe'))) / QUARRY_CRACKS,
  done: (round) => round.cracks >= QUARRY_CRACKS,

  finish(ctx, round) {
    return ctx.game.quarryRound(ctx.structure, ctx.held);
  },

  hint(round, tool) {
    if (round.cracks >= QUARRY_CRACKS) return 'Done.';
    const left = Math.max(1, tapsFor(tool ?? round.tool) - round.hits);
    return `Tap the glowing crack. ${left} ${left === 1 ? 'hit' : 'hits'} to split it.`;
  },
};
