import * as THREE from 'three';
import { PenView, PEN_TASKS } from './PenView.js';
import { PenBar } from '../ui/PenBar.js';

/**
 * MINI-10: the pen game as a close-up machine (render/CloseUp.js). Tap the hen,
 * the sheep or the pig; hold on the cow until the bar fills. Take ends the round
 * and pays what the finished tasks made. The rules (each task's share of one
 * pen cycle, the rest) are DuiltGame.penRound; this is the glue between the
 * picture (PenView) and the buttons (PenBar). The real herd is not drawn while
 * it is open (`hidesMobs`), so only the close-up animals show.
 *
 * `at` is { x, y, z, kinds } (GameStructures.penStage).
 */
export class PenMachine {
  constructor({ scene, camera, uiRoot, game, onLeave, onDone }) {
    this.camera = camera;
    this.view = new PenView({ scene, camera });
    this.game = game; // the DuiltGame
    this.onDone = onDone;
    this.hidesMobs = true;
    this.bar = new PenBar({ root: uiRoot, machine: this, onLeave });
    this.barEl = this.bar.el;
    this.ray = new THREE.Raycaster();
    this.structure = null;
    this.result = null;
    this.made = {};
  }

  use(structure) {
    this.structure = structure;
  }

  start(key, at) {
    this.result = null;
    this.made = {};
    this.view.start(at, at.kinds ?? []);
    this.bar.show();
  }

  end() {
    this.view.end();
    this.bar.hide();
    this.result = null;
    this.made = {};
  }

  /** What the finished tasks have made so far, from the same rules the round pays by. */
  refreshMade() {
    this.made = this.game.penMade?.(this.structure, this.view.doneKinds) ?? {};
  }

  /** The task of `kind`: a tap finishes it, a press on the cow starts the hold. Returns whether anything changed. */
  press(kind) {
    if (this.result || !PEN_TASKS[kind]) return false;
    const changed = PEN_TASKS[kind].hold ? this.view.hold(kind, true) : this.view.tap(kind);
    if (changed) this.refresh();
    return changed;
  }

  /** The hand is lifted: a half-finished milking starts over. */
  release() {
    if (this.view.holding) { this.view.release(); this.bar.render(); }
  }

  refresh() {
    this.refreshMade();
    this.bar.render();
  }

  /** Ends the round and delivers. Needs one finished task. */
  take() {
    if (this.result || !this.view.doneKinds.length) return false;
    this.view.release();
    this.result = this.game.penRound(this.structure, this.view.doneKinds);
    if (this.result.ok) this.onDone?.(this.result);
    this.bar.render();
    return true;
  }

  update(dt) {
    if (!this.view.active) return;
    const before = this.view.doneKinds.length;
    this.view.update(dt);
    if (this.view.doneKinds.length !== before) this.refresh();
    else this.bar.tick();
  }

  /** A press on an animal does its task; anything else does nothing. */
  pointerDown(x, y) {
    if (this.result || !this.view.active) return;
    this.camera.updateMatrixWorld(true);
    this.ray.setFromCamera({ x, y }, this.camera);
    const kind = this.view.pick(this.ray);
    if (kind) this.press(kind);
  }

  pointerUp() { this.release(); }
}
