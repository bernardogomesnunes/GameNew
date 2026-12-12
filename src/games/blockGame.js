import * as THREE from 'three';

/**
 * MINI-11a: the shell's test module. One block, tapped TAPS times, makes one
 * item per tap. It exists to prove the shell (framing, bar, feedback, budget,
 * clean-up) before a real game is moved onto it; no building uses it.
 */
export const TAPS = 3;

export const blockGame = {
  kind: 'block',
  title: 'Tap the block', verb: 'Tap', backdrop: 'dust',
  tool: null,
  plan(ctx) {
    if (ctx.structure?.noBlock) return { refuse: 'No block here to tap.' };
    return { taps: 0, mesh: null, items: [] };
  },
  build(stage, round) {
    round.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9a9a92 }));
    round.mesh.position.set(0, 0.5, 0);
    stage.group.add(round.mesh);
    return new THREE.Box3().setFromObject(round.mesh);
  },
  targets: (round) => [round.mesh],
  hit(round, target) {
    if (!target) return { fx: 'miss', at: new THREE.Vector3(0, 0.5, 0) };
    round.taps++;
    return { fx: round.taps >= TAPS ? 'crack' : 'chip', at: target.position.clone(), color: 0x9a9a92, sound: 'stone' };
  },
  update() {},
  made: (round) => (round.taps ? { stone: round.taps } : {}),
  progress: (round) => round.taps / TAPS,
  done: (round) => round.taps >= TAPS,
  finish(ctx, round) {
    return ctx.game.handWork.finishMade(ctx.structure, { stone: round.taps }, { items: round.taps });
  },
  hint: (round) => (round.taps >= TAPS ? 'Done.' : 'Tap the block.'),
};
