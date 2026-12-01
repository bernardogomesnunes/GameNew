import { SoilView } from './SoilView.js';
import { SoilBar } from '../ui/SoilBar.js';

/**
 * MINI-3: the farm game as a close-up machine (render/CloseUp.js). Pick a
 * crop sown in the farm, tap to plant, wait 3 s, tap to pick. The rules
 * (5 fresh produce, 1 new seed, the rest) are DuiltGame.farmRound; this is
 * the glue between the picture (SoilView) and the buttons (SoilBar).
 * A tap anywhere on the picture, or Space, does the current step.
 */
export class SoilMachine {
  constructor({ scene, camera, uiRoot, game, onLeave, onDone }) {
    this.view = new SoilView({ scene, camera });
    this.game = game; // the DuiltGame
    this.onDone = onDone;
    this.bar = new SoilBar({ root: uiRoot, machine: this, onLeave });
    this.barEl = this.bar.el;
    this.structure = null;
    this.at = null;
    this.kind = null;
    this.result = null;
  }

  /** The crops this farm has sown (never the bag's seeds). */
  get sown() {
    return this.structure?.seeds ?? [];
  }

  /** 'pick' (no crop chosen), 'plant', 'grow', 'ripe', 'pull' or 'result'. */
  get step() {
    if (this.result) return 'result';
    if (this.view.done) return 'pull';
    if (this.view.ripe) return 'ripe';
    if (this.view.stage >= 0 || this.view.phase === 'dropping') return 'grow';
    return this.kind ? 'plant' : 'pick';
  }

  use(structure) {
    this.structure = structure;
  }

  start(key, at) {
    this.at = at;
    this.result = null;
    this.kind = this.sown.length === 1 ? this.sown[0] : null;
    this.view.start(at, this.kind ?? this.sown[0]);
    this.bar.show();
  }

  end() {
    this.view.end();
    this.bar.hide();
    this.result = null;
    this.kind = null;
  }

  /** Picks the crop to plant, before the seed goes in. */
  choose(kind) {
    if (this.result || !this.sown.includes(kind) || this.view.phase !== 'idle') return false;
    this.kind = kind;
    this.view.start(this.at, kind);
    this.bar.render();
    return true;
  }

  /** The step in front of you: plant, or pick when ripe. Anything else does nothing. */
  act() {
    if (this.result) return false;
    if (this.view.phase === 'idle') {
      if (!this.kind || !this.view.plant()) return false;
      this.bar.render();
      return true;
    }
    if (this.view.pick()) { this.bar.render(); return true; }
    return false;
  }

  update(dt) {
    if (!this.view.active) return;
    const before = this.step;
    this.view.update(dt);
    if (this.view.done && !this.result) {
      this.result = this.game.farmRound(this.structure, this.kind);
      if (this.result.ok) this.onDone?.(this.result);
    }
    if (this.step !== before) this.bar.render();
    else this.bar.tick();
  }

  pointerDown() { this.act(); }
  keyDown() { this.act(); }
}
