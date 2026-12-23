import * as THREE from 'three';
import { TreeView, TREE_WOODS, TIP_SECONDS } from '../render/TreeView.js';
import { forestTree } from './forestTree.js';
import { TREE_LOGS } from '../duilt/HandWork.js';
import { ITEMS_BY_ID } from '../config/items.js';

/**
 * MINI-14: the forest game on the building shell (render/BuildingGame.js),
 * spec docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md,
 * section 3. The real tree from the forest's region, an axe in hand (MINI-5),
 * its blocks hidden in the world while the round is open (MINI-8), 10 logs and
 * 10 wear for a finished round. Leave cancels: nothing is paid, worn or
 * rested (owner, 12 December). The rules are DuiltGame.treeRound.
 *
 * The four forest upgrades:
 *  1. Aim notch: a tap on the lit log's pale notch counts double.
 *  2. Felling: the last log tips away in 0.6 s behind a 0.3 block stump, and
 *     the canopy drops 30 leaf particles when it comes down.
 *  3. The canopy sways 0.05 blocks for 0.2 s on every hit.
 *  4. Live wear: the tray's axe wear bar drops on every hit.
 */

/** Hits a log takes with each axe; any other axe counts as a Stone Axe. */
export const hitsFor = (id) => (id === 'dragon_axe' ? 1 : 2);
/** A tap on the notch counts as this many plain hits. */
export const NOTCH_WEIGHT = 2;
/** Leaf cubes the canopy sheds as it drops: 4 bursts of 8 leave about 30 in flight. */
export const LEAF_BURSTS = 4;

const GOLD = 0xffe08a;

export const treeGame = {
  kind: 'tree',
  title: 'Chop wood', verb: 'Chop', backdrop: null,
  tool: 'axe',
  toolScale: 1.25,
  grass: true, // a tree stands on the open ground
  dir: new THREE.Vector3(0, 0.3, 1),

  plan(ctx) {
    const { structure } = ctx;
    const tree = forestTree(ctx.world, structure.region, structure.wood ?? 'oak', ctx.near);
    if (!tree) return { refuse: 'No standing tree here to cut.' };
    return { tree, view: null, logId: ctx.game.handWork.logOf(structure), tool: null, queue: [], landed: false };
  },

  /** Hides the world's tree, draws the real one, and returns the box the camera frames: the trunk with the canopy's core. */
  build(stage, round) {
    const { tree } = round;
    stage.hide([...tree.logs, ...tree.leaves]);
    round.view = new TreeView({ scene: stage.group, camera: stage.camera, wood: tree.wood });
    round.view.start(`${tree.x},${tree.y},${tree.z}`, tree);
    const top = tree.logs[0];
    return new THREE.Box3(
      new THREE.Vector3(tree.x - 1, tree.y, tree.z - 1),
      new THREE.Vector3(tree.x + 2, Math.max(top.y + 1, round.view.canopyBox.max.y), tree.z + 2),
    );
  },

  /** Where the axe is drawn: at the cut in the lit log. */
  toolAt: (round) => (round.view?.litLog ? round.view.notch.position : null),

  /** The lit log first (the action button hits it plain), then the notch, then the other standing logs. */
  targets(round) {
    const v = round.view;
    if (!v?.litLog) return [];
    return [v.litLog, v.notch, ...v.logs.filter((m, i) => i !== v.lit && !v.felled[i])];
  },

  hit(round, target, tool, point) {
    const v = round.view;
    if (v.swinging || v.done) return null;
    if (!target) return { fx: 'miss', at: point ?? v.litCentre(new THREE.Vector3()) };
    const wood = TREE_WOODS[round.tree.wood], notch = target === v.notch;
    v.setHitsPerBlock(hitsFor(tool));
    const lit = v.litLog;
    const r = v.hit(notch ? NOTCH_WEIGHT : 1);
    if (!r.ok) return null;
    if (r.done || r.felled) round.tool = tool;
    const at = point?.clone() ?? v.litCentre(new THREE.Vector3());
    const crown = v.crownAt(new THREE.Vector3());
    const evs = [];
    if (!r.felled) {
      evs.push({ fx: 'chip', at, color: wood.log, sound: 'wood', mesh: lit });
      if (notch) evs.push({ fx: 'pop', at: at.clone(), color: GOLD, silent: true });
      if (v.canopyFall < 0) evs.push({ fx: 'pop', at: crown, color: wood.leaf, silent: true });
      return evs;
    }
    // A log goes: the heavy crack and a puff of bark.
    evs.push({ fx: 'crack', at, color: wood.log, sound: 'wood', mesh: lit });
    evs.push({ fx: 'pop', at: at.clone(), color: wood.log, silent: true });
    if (r.index === 0) {
      // The canopy comes down: leaves from four corners of the crown.
      const b = v.canopyBox;
      for (let k = 0; k < LEAF_BURSTS; k++) {
        const p = new THREE.Vector3(k % 2 ? b.max.x - 1 : b.min.x + 1, crown.y - (k > 1 ? 1 : 0), k > 1 ? b.max.z - 1 : b.min.z + 1);
        evs.push({ fx: 'pop', at: p, color: k % 2 ? wood.leaf : 0xa8d870, silent: true });
      }
    }
    if (r.done) round.queue.push({ after: TIP_SECONDS, ev: { fx: 'crack', at: new THREE.Vector3(round.tree.x + 0.5, round.tree.y + 0.3, round.tree.z - 0.6), color: wood.log, sound: 'dirt' } });
    return evs;
  },

  update(round, dt) {
    const v = round.view;
    v.update(dt);
    // The lit log glows a little so the eye finds it.
    v.logs.forEach((m, i) => m.material.emissive.setHex(i === v.lit && !v.felled[i] ? 0x241804 : 0));
    for (const q of round.queue) q.after -= dt;
  },

  /** Events due on the round's own clock: the felled trunk landing. */
  drain(round) {
    const due = round.queue.filter((q) => q.after <= 0);
    if (!due.length) return [];
    round.queue = round.queue.filter((q) => q.after > 0);
    return due.map((q) => q.ev);
  },

  /** The logs cut so far, shown live; paid only when the round finishes. */
  made(round) {
    const v = round.view;
    const cut = v ? v.felled.filter(Boolean).length : 0;
    const n = Math.round((TREE_LOGS * cut) / round.tree.logs.length);
    return n ? { [round.logId]: n } : {};
  },

  progress: (round) => round.view?.progress ?? 0,

  done: (round) => !!round.view?.settled,

  /** Wear the axe shows so far: its share of the round's 10, charged for real only at the end. */
  wear: (round) => Math.round(TREE_LOGS * (round.view?.progress ?? 0)),

  finish(ctx, round) {
    const r = ctx.game.treeRound(ctx.structure, round.tool);
    if (!r.ok) return r;
    const max = ITEMS_BY_ID.get(round.tool)?.durability;
    const slot = ctx.game.inventory.findTool(round.tool)?.slot;
    return { ...r, toolId: round.tool, wearLeft: slot && max != null ? Math.max(0, max - slot.wear) : null };
  },

  hint(round, tool) {
    if (round.view?.done) return 'Timber!';
    return hitsFor(tool) > 1 ? 'Tap the lit log. The pale notch hits twice as hard.' : 'Tap the lit log.';
  },
};
