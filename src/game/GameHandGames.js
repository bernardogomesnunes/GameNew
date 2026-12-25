import { miniGames } from './miniGames.js';

/** The building games that run on the BuildingGame shell (MINI-11). Bound onto Game in Game.js. */

/**
 * The shell for this Game, made once and pointed at today's DuiltGame and world on every Start
 * (a new world has a new DuiltGame, as with every other machine).
 */
function shell(games) {
  this.buildingGame ??= new games.BuildingGame({ scene: this.scene, camera: this.camera, uiRoot: this.uiRoot, game: this.duilt, world: this.world,
    remesh: () => this.remeshDirty(), held: () => this.selectedItemId, slots: () => this.duilt.inventory.slots.slice(0, 9),
    selected: () => this.hotbarSelected(), select: (i) => this.selectHotbarSlot(i), near: () => this.player?.position ?? null,
    onLeave: () => this.endMachine(), onDone: () => { this.editedAt = Date.now(); }, sound: this.sound,
    haptics: () => true, reduceMotion: () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches });
  this.buildingGame.game = this.duilt;
  this.buildingGame.world = this.world;
  return this.buildingGame;
}

/** Opens the game `name` (games/all.js) on `structure`. A refusal is toasted like the panel says it; returns whether it opened. */
function startBuildingGame(name, structure, again) {
  const games = miniGames(this, again);
  if (!games) return false;
  const sh = shell.call(this, games);
  const r = sh.open(games[name], structure);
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
  return startBuildingGame.call(this, 'quarryGame', structure, () => this.startHandQuarry(structure));
}

/** MINI-13: the mine's 3D game. */
export function startHandMine(structure) {
  if (!this.duilt || structure?.type !== 'mine') return false;
  return startBuildingGame.call(this, 'mineGame', structure, () => this.startHandMine(structure));
}
