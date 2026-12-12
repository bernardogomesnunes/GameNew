import { BuildingGame } from '../render/BuildingGame.js';
import { quarryGame } from '../games/quarryGame.js';
import { mineGame } from '../games/mineGame.js';

/** The building games that run on the BuildingGame shell (MINI-11). Bound onto Game in Game.js. */

/**
 * The shell for this Game, made once and pointed at today's DuiltGame and world on every Start
 * (a new world has a new DuiltGame, as with every other machine).
 */
function shell() {
  this.buildingGame ??= new BuildingGame({ scene: this.scene, camera: this.camera, uiRoot: this.uiRoot, game: this.duilt, world: this.world,
    remesh: () => this.remeshDirty(), held: () => this.selectedItemId, slots: () => this.duilt.inventory.slots.slice(0, 9),
    selected: () => this.hotbarSelected(), select: (i) => this.selectHotbarSlot(i), near: () => this.player?.position ?? null,
    onLeave: () => this.endMachine(), onDone: () => { this.editedAt = Date.now(); }, sound: this.sound,
    haptics: () => true, reduceMotion: () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches });
  this.buildingGame.game = this.duilt;
  this.buildingGame.world = this.world;
  return this.buildingGame;
}

/** Opens `module` on `structure`. A refusal is toasted like the panel says it; returns whether it opened. */
function startBuildingGame(module, structure) {
  const sh = shell.call(this);
  const r = sh.open(module, structure);
  if (!r.ok) {
    this.ui.toast({ kind: 'xp', title: 'Nothing was given', body: `${r.reason}${r.left ? ` ${Math.floor(r.left / 60)}:${String(r.left % 60).padStart(2, '0')} left.` : ''}` });
    return false;
  }
  this.openMachine(sh, sh.round.at);
  return true;
}

/** MINI-12: the quarry's 3D game. */
export function startHandQuarry(structure) {
  if (!this.duilt || structure?.type !== 'quarry') return false;
  return startBuildingGame.call(this, quarryGame, structure);
}

/** MINI-13: the mine's 3D game. */
export function startHandMine(structure) {
  if (!this.duilt || structure?.type !== 'mine') return false;
  return startBuildingGame.call(this, mineGame, structure);
}
