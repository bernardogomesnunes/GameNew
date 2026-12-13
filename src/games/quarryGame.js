import * as THREE from 'three';
import { BLOCKS_BY_ID, WHITE_STONE, TURQUOISE_STONE, ORANGE_STONE, GREY_STONE, AIR } from '../config/blocks.js';
import { yieldFor, QUARRY_ROUND, QUARRY_CRACKS } from '../duilt/HandWork.js';

/**
 * MINI-12: the quarry's 3D game (spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md,
 * section 2, with the owner's 12 December yields). A real 3 by 3 rock face from the quarry's region is
 * drawn at 1 block a cell; one block at a time is lit and cracked, tap it until it splits, 3 blocks a
 * round. Needs a pickaxe selected. Pays QUARRY_ROUND only when the third block splits; Leave cancels.
 */

/** Cells the face is made of: stone, cobblestone and the four coloured stones. */
export const ROCK_IDS = new Set([3, 8, WHITE_STONE, TURQUOISE_STONE, ORANGE_STONE, GREY_STONE]);
/** The face is 3 by 3 and needs this many of its 9 cells to be solid rock with air in front. */
export const FACE = 3, FACE_MIN = 6;
const NORMALS = [{ x: 0, z: 1 }, { x: 0, z: -1 }, { x: 1, z: 0 }, { x: -1, z: 0 }];
/** How far the camera looks down on the face. */
const LOOK_DOWN = Math.PI / 7.2;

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

export const CRACK_SEGMENTS = [[-0.18, 0.22, 0.34, 0.5], [0.04, 0.02, 0.34, -0.6], [-0.1, -0.2, 0.3, 0.3], [0.2, -0.32, 0.26, -0.9]];

export const quarryGame = {
  kind: 'quarry',
  title: 'Chip stone', verb: 'Chip', backdrop: 'dust',
  tool: 'pickaxe',
  tight: true,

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
    const n = new THREE.Vector3(face.normal.x, 0, face.normal.z);
    stage.hide(face.cells);
    const geo = new THREE.BoxGeometry(0.97, 0.97, 0.97);
    const dark = new THREE.MeshStandardMaterial({ color: 0x5a544e, flatShading: true, roughness: 1 });
    round.dark = dark;
    face.cells.forEach((c, k) => {
      const base = new THREE.Color(BLOCKS_BY_ID.get(c.id)?.color ?? 0xbab8b3);
      // A little tone drift so the face reads as separate rock, not one flat colour.
      base.multiplyScalar(0.82).offsetHSL(0, 0, ((((c.x * 7 + c.y * 13 + c.z * 5) % 5) - 2) * 0.012));
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: base, flatShading: true, roughness: 0.95 }));
      mesh.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
      mesh.userData = { k, split: false, home: mesh.position.clone(), color: base.getHex() };
      stage.group.add(mesh);
      round.blocks[k] = mesh;
    });
    // The crack: thin dark bars on the lit block's front, shown one more per hit.
    const bar = new THREE.BoxGeometry(1, 0.07, 0.03);
    const mat = new THREE.MeshBasicMaterial({ color: 0x1b1612 });
    const crack = new THREE.Group();
    CRACK_SEGMENTS.forEach(([x, y, len, rot]) => {
      const seg = new THREE.Mesh(bar, mat);
      seg.scale.x = len;
      seg.position.set(x, y, 0);
      seg.rotation.z = rot;
      crack.add(seg);
    });
    crack.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    stage.group.add(crack);
    round.crack = crack;
    this.light(round);
    return new THREE.Box3(
      new THREE.Vector3(face.center.x - (face.normal.z ? 1.5 : 0.5), face.center.y - 1.5, face.center.z - (face.normal.z ? 0.5 : 1.5)),
      new THREE.Vector3(face.center.x + (face.normal.z ? 1.5 : 0.5), face.center.y + 1.5, face.center.z + (face.normal.z ? 0.5 : 1.5)));
  },

  /** Puts the crack on the lit block and shows as many bars as it has had hits (at least one). */
  light(round) {
    const mesh = round.blocks[round.order[round.lit]];
    if (!round.crack) return;
    round.crack.visible = !!mesh && !this.done(round);
    if (!mesh) return;
    const n = round.face.normal;
    round.crack.position.copy(mesh.position).addScaledVector(new THREE.Vector3(n.x, 0, n.z), 0.5 + 0.02);
    const need = tapsFor(round.tool ?? 'pickaxe');
    const shown = Math.max(1, Math.ceil((CRACK_SEGMENTS.length * round.hits) / need));
    round.crack.children.forEach((seg, i) => { seg.visible = i < shown; });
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
    if (round.hits < need) { this.light(round); return { fx: 'chip', at, color, sound: 'stone', mesh: lit }; }
    // The block splits: it drops a chunk and goes dark, set back into the rock.
    round.hits = 0;
    round.cracks++;
    lit.material.dispose();
    lit.material = round.dark;
    lit.userData.split = true;
    lit.scale.setScalar(0.9);
    lit.position.copy(lit.userData.home).addScaledVector(new THREE.Vector3(round.face.normal.x, 0, round.face.normal.z), -0.3);
    if (round.lit < QUARRY_CRACKS - 1) round.lit++;
    this.light(round);
    return { fx: 'crack', at, color, sound: 'stone' };
  },

  update(round, dt) {
    round.t = (round.t ?? 0) + dt;
    const lit = round.blocks[round.order[round.lit]];
    if (!lit || round.cracks >= QUARRY_CRACKS || lit.userData.split) return;
    // The lit block pulses a warm glow, like the tree's lit log.
    lit.material.emissive.setHex(0x9a7418).multiplyScalar(0.65 + 0.35 * Math.sin(round.t * 5));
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
