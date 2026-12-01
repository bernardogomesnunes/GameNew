import * as THREE from 'three';
import { TreeView, FALL_SECONDS } from './TreeView.js';
import { TreeBar } from '../ui/TreeBar.js';
import { isAxeItem } from '../duilt/HandWork.js';

/** Hits a block takes with each axe; any other axe counts as a Stone Axe. */
const hitsFor = (id) => (id === 'dragon_axe' ? 1 : 2);

/**
 * MINI-5: the forest game as a close-up machine (render/CloseUp.js). The
 * round opens holding the selected hotbar item. Chopping works only with an
 * axe selected; the lit log takes 2 hits with a Stone Axe, 1 with the Dragon
 * Axe. The rules (10 logs, wear 10, the rest, whatever the tree's log count; a log takes 2 taps with a Stone Axe and 1 with the Dragon Axe) are DuiltGame.treeRound; this
 * is the glue between the picture (TreeView) and the buttons (TreeBar).
 *
 * `held()` is the selected item id, `slots()` the 9 hotbar slots, `selected()`
 * the selected hotbar index (or -1), `select(i)` picks a hotbar slot.
 */
export class TreeMachine {
  constructor({ scene, camera, uiRoot, game, world, remesh = () => {}, held, slots, selected, select, onLeave, onDone }) {
    this.scene = scene;
    this.camera = camera;
    this.game = game; // the DuiltGame
    this.world = world;
    this.remesh = remesh;
    this.hidden = [];
    this.held = held;
    this.slots = slots;
    this.selected = selected;
    this.select = select;
    this.onDone = onDone;
    this.view = null;
    this.ray = new THREE.Raycaster();
    this.bar = new TreeBar({ root: uiRoot, machine: this, onLeave });
    this.barEl = this.bar.el;
    this.structure = null;
    this.result = null;
    this.tool = null;
    this.settle = 0;
  }

  /** Whether the item in hand can chop: an axe that is in the bag. */
  get hasAxe() {
    const id = this.held();
    return isAxeItem(id) && !!this.game.inventory.findTool(id);
  }

  /** 'chop', 'wait' (the last log is falling) or 'result'. */
  get step() {
    if (this.result) return 'result';
    return this.view?.done ? 'wait' : 'chop';
  }

  get left() {
    return this.view?.remaining ?? 0;
  }

  use(structure) {
    this.structure = structure;
    this.view?.end();
    this.view = new TreeView({ scene: this.scene, camera: this.camera, wood: structure.wood ?? 'oak' });
  }

  /**
   * Opens the round on `tree` (GameStructures.forestTree). The world's own
   * logs and leaves there are set to air while the round is open, so the view
   * is the only picture of the tree, and put back by end().
   */
  start(key, tree) {
    this.restore();
    this.result = null;
    this.tool = null;
    this.settle = 0;
    this.hide(tree);
    this.view.start(key, tree);
    this.bar.show();
  }

  /**
   * Hides the tree's blocks (air, not marked as a player's edit: nothing is
   * lost, because end() always puts them back; no forest or sapling code
   * ever plants a tree in the cleared spot, so the chopped tree would
   * otherwise stay gone for good).
   */
  hide(tree) {
    if (!this.world) return;
    this.hidden = [...tree.logs, ...tree.leaves].map((c) => ({ x: c.x, y: c.y, z: c.z, id: this.world.getBlock(c.x, c.y, c.z) }));
    for (const c of this.hidden) this.world.setBlock(c.x, c.y, c.z, 0, { byHand: false });
    this.remesh();
  }

  /** Puts every hidden block back as it was, on Leave, at the end of the round, or when another round opens. */
  restore() {
    if (!this.hidden.length) return;
    for (const c of this.hidden) this.world.setBlock(c.x, c.y, c.z, c.id, { byHand: false });
    this.hidden = [];
    this.remesh();
  }

  end() {
    this.restore();
    this.view?.end();
    this.bar.hide();
    this.result = null;
  }

  /** Picks hotbar slot `i` in the tray, the same selection the game uses outside. */
  pick(i) {
    if (this.result || !(i >= 0 && i < 9)) return false;
    this.select(i);
    this.bar.render();
    return true;
  }

  /** One tap on the lit log. Without an axe in hand nothing is hit and the hint flashes. */
  act() {
    if (this.result || !this.view?.active || this.view.done) return false;
    if (!this.hasAxe) { this.bar.flash(); return false; }
    const id = this.held();
    this.view.setHitsPerBlock(hitsFor(id));
    const r = this.view.hit();
    if (!r.ok) return false;
    if (r.done) this.tool = id;
    this.bar.render();
    return true;
  }

  update(dt) {
    if (!this.view?.active) return;
    this.view.update(dt);
    // The lit log glows; the rest are plain.
    this.view.logs.forEach((m, i) => m.material.emissive.setHex(i === this.view.lit && !this.view.felled[i] ? 0x5a4410 : 0));
    if (this.view.done && !this.result) {
      // The last log lands before the round ends.
      this.settle += dt;
      if (this.settle >= FALL_SECONDS) {
        this.result = this.game.treeRound(this.structure, this.tool);
        if (this.result.ok) this.onDone?.(this.result);
        this.bar.render();
      }
    }
  }

  /** Only a tap on a log still standing hits; leaves and sky do nothing. */
  pointerDown(x, y) {
    if (this.result || !this.view?.active) return;
    this.camera.updateMatrixWorld(true);
    this.ray.setFromCamera({ x, y }, this.camera);
    if (this.view.pickLog(this.ray)) this.act();
  }

  keyDown() { this.act(); }

  /** Keys 1 to 9 pick a hotbar slot. */
  key(code, down) {
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (!m) return false;
    if (down) this.pick(Number(m[1]) - 1);
    return true;
  }
}
