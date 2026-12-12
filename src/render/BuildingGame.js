import * as THREE from 'three';
import { frameSubject, clearFrame, lightRig, backdrop, disposeTree, BACKDROPS } from './gameStage.js';
import { HitFx } from './HitFx.js';
import { GameBar, refusalText } from '../ui/GameBar.js';
import { isAxeItem, isPickaxeItem } from '../duilt/HandWork.js';

const TOOL_TEST = { axe: isAxeItem, pickaxe: isPickaxeItem };

/**
 * MINI-11: the one close-up machine every building game runs inside (spec
 * docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md). It is a
 * CloseUp machine (start, end, update, pointerDown/Move/Up, barEl, key), so
 * `Game.openMachine` needs no change. A game is a plain module object (see
 * src/games/blockGame.js); the shell owns the camera, light, backdrop, bar,
 * feedback and clean-up, the module owns the picture and the rules.
 *
 * Leave cancels (owner, 12 December): it pays nothing, starts no rest, wears
 * no tool, and the game can start again at once. Only a round the module
 * calls done is paid, through `module.finish`, and that starts the rest.
 *
 * `game` is the DuiltGame, `held()` the selected hotbar item id, `slots()`
 * the 9 hotbar slots, `selected()` the selected index, `select(i)` picks one.
 * `makeBar(handlers)` builds the bottom bar (GameBar; a test passes a fake).
 */
export class BuildingGame {
  constructor({ scene, camera, uiRoot = null, game, world = null, remesh = () => {}, held = () => null, slots = () => [], selected = () => -1, select = () => {}, near = () => null,
    onLeave = () => {}, onDone = () => {}, sound = null, haptics = () => true, reduceMotion = () => false, viewport = null, rand = Math.random, makeBar = null }) {
    Object.assign(this, { scene, camera, game, world, remesh, held, slots, selected, select, near, onLeave, onDone, sound, haptics, reduceMotion, rand });
    this.viewport = viewport ?? (() => ({ w: globalThis.innerWidth, h: globalThis.innerHeight }));
    this.ray = new THREE.Raycaster();
    const handlers = { onLeave: () => this.leave(), onAct: () => this.act(), onPick: (i) => this.pick(i) };
    this.bar = (makeBar ?? ((h) => new GameBar({ root: uiRoot, ...h })))(handlers);
    this.barEl = this.bar.el;
    this.module = null;
    this.structure = null;
    this.round = null;
    this.result = null;
    this.stage = null;
    this.fx = null;
    this.subject = null;
    this.restoreFog = null;
    this.hiding = false;
    this.barKey = '';
    this.onResize = () => this.frame();
  }

  get handWork() { return this.game.handWork; }

  /** The context a module's plan and finish get. */
  get ctx() { return { game: this.game, world: this.world, structure: this.structure, held: this.held(), near: this.near(), rand: this.rand }; }

  /**
   * Checks the building and plans the round. Returns { ok:true } or
   * { ok:false, reason, left? }, a refusal the panel shows with Start off.
   * Plans once per Start: a module's `plan` runs here, so a refusal never
   * opens the close-up and nothing is hidden, given or rested.
   */
  open(module, structure) {
    const st = this.handWork.status(structure);
    if (!st.ok) return { ok: false, reason: st.reason, ...(st.left ? { left: st.left } : {}) };
    this.structure = structure;
    this.module = module;
    const round = module.plan(this.ctx);
    if (round?.refuse) { this.module = null; return { ok: false, reason: round.refuse }; }
    this.round = round;
    this.result = null;
    return { ok: true };
  }

  /** CloseUp calls this once `open` said ok: builds the stage, frames, shows the bar. */
  start() {
    this.release();
    const m = this.module;
    const group = new THREE.Group();
    group.name = `building-game-${m.kind}`;
    this.scene.add(group);
    this.stage = { group, scene: this.scene, camera: this.camera, world: this.world, center: new THREE.Vector3(), hide: (cells) => this.hide(cells) };
    this.subject = m.build(this.stage, this.round);
    this.subject.getCenter(this.stage.center);
    this.fx = new HitFx({ group, camera: this.camera, sound: this.sound, haptics: this.haptics, reduceMotion: this.reduceMotion });
    this.result = null;
    this.bar.show(this.model());
    this.frame();
    globalThis.addEventListener?.('resize', this.onResize);
  }

  /** Hides world cells with World.hideBlocks for the round; `end` puts them back. */
  hide(cells) {
    if (!this.world) return;
    this.world.hideBlocks(cells);
    this.hiding = true;
    this.remesh();
  }

  /** Frames the subject above the bar, then lights it and sets the fog. */
  frame() {
    if (!this.stage || !this.subject) return;
    const vp = this.viewport();
    const barPx = this.bar.height ?? 0;
    this.distance = frameSubject(this.camera, this.subject, vp, barPx, this.round?.dir ?? this.module.dir, { tight: !!this.module.tight });
    // The rig and fog follow the camera: rebuild them on every frame call.
    for (const l of this.lights ?? []) { l.target?.removeFromParent(); l.removeFromParent(); l.dispose?.(); }
    this.lights = lightRig(this.stage, { extra: this.round?.pointLight ?? this.module.pointLight ?? null });
    this.restoreFog?.();
    this.restoreFog = backdrop(this.scene, this.module.backdrop, this.distance);
    this.fogColor = BACKDROPS[this.module.backdrop] ?? null;
  }

  /** The hit event, played: particles, flash, shake, sound and haptic. */
  play(ev) {
    this.fx?.play(ev);
  }

  pick(i) {
    if (this.result || !(i >= 0 && i < 9)) return false;
    this.select(i);
    this.refreshBar(true);
    return true;
  }

  /** True when the module needs a tool and the one in hand is not it. */
  get wrongTool() {
    const need = this.module?.tool;
    if (!need) return false;
    const id = this.held();
    return !(TOOL_TEST[need]?.(id) && this.game.inventory?.findTool?.(id));
  }

  /** A tap at normalised device coordinates: the nearest target is hit. Returns the hit event or null. */
  tap(ndcX, ndcY) {
    if (!this.round || this.result || this.module.done(this.round)) return null;
    if (this.wrongTool) { this.bar.flash?.(); return null; }
    this.camera.updateMatrixWorld(true);
    this.ray.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const hit = this.ray.intersectObjects(this.module.targets(this.round), false)[0];
    return this.strike(hit?.object ?? null, hit?.point ?? null);
  }

  /** The action button: the same as a tap on the lit target (the first target). */
  act() {
    if (!this.round || this.result || this.module.done(this.round)) return null;
    if (this.wrongTool) { this.bar.flash?.(); return null; }
    const target = this.module.targets(this.round)[0] ?? null;
    return this.strike(target, target ? target.getWorldPosition(new THREE.Vector3()) : null);
  }

  strike(target, point) {
    const ev = this.module.hit(this.round, target, this.held(), point);
    if (ev) {
      ev.at ??= point ?? this.stage.center;
      ev.mesh ??= target;
      this.play(ev);
    }
    this.refreshBar();
    return ev ?? null;
  }

  pointerDown(x, y) { this.tap(x, y); }
  pointerMove() {}
  pointerUp() {}

  /** Keys 1 to 9 pick a hotbar slot, Space and Enter act. */
  key(code, down) {
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (m) { if (down) this.pick(Number(m[1]) - 1); return true; }
    if (down && (code === 'Space' || code === 'Enter')) { this.act(); return true; }
    return false;
  }

  /** What the bar shows now. */
  model() {
    const m = this.module, r = this.round;
    return {
      hint: this.result ? '' : this.wrongTool ? (m.tool === 'pickaxe' ? 'Select your pickaxe.' : 'Select your axe.') : m.hint(r, this.held()),
      progress: m.progress(r),
      made: m.made(r),
      tool: m.tool ? { slots: this.slots(), selected: this.selected() } : null,
      verb: m.verb,
      actOff: this.result != null || m.done(r),
      result: this.result,
    };
  }

  refreshBar(force = false) {
    const model = this.model();
    const key = JSON.stringify([model.hint, Math.round(model.progress * 100), model.made, model.tool?.selected, model.actOff, model.result]);
    if (!force && key === this.barKey) return;
    this.barKey = key;
    this.bar.render(model);
  }

  update(dt) {
    if (!this.round || !this.stage) return;
    this.module.update(this.round, dt);
    // The day cycle copies the sky colour into the fog every frame; the backdrop colour is put back after it.
    if (this.fogColor != null && this.scene.fog) this.scene.fog.color.setHex(this.fogColor);
    this.flicker(dt);
    this.fx?.update(dt);
    if (!this.result && this.module.done(this.round)) this.complete();
    this.refreshBar();
  }

  /** A point light with `flicker` (the mine's lantern) wavers around its intensity; still under reduced motion. */
  flicker(dt) {
    const pl = this.round?.pointLight ?? this.module?.pointLight;
    const light = this.lights?.[2];
    if (!pl?.flicker || !light) return;
    this.flickerT = (this.flickerT ?? 0) + dt;
    const wave = this.reduceMotion() ? 0 : Math.sin(this.flickerT * 17) * 0.5 + Math.sin(this.flickerT * 29 + 1) * 0.5;
    light.intensity = (pl.intensity ?? 1.2) * (1 + pl.flicker * wave);
  }

  /** The round is over: pays through the module, glows, shows the result card. */
  complete() {
    this.result = this.module.finish(this.ctx, this.round);
    if (this.result.ok) { this.play({ fx: 'glow', at: this.stage.center }); this.onDone(this.result); }
    this.refreshBar(true);
  }

  /**
   * Leave: cancels the round. Nothing is given, worn or rested, whatever the
   * made list shows, and the game can start again at once. After the result
   * card it only closes.
   */
  leave() {
    this.onLeave();
  }

  /** The refusal line as the bar shows it: "Nothing was given. {reason}" and "{m:ss} left." while resting. */
  refusal(r) {
    return refusalText(r.reason, r.left);
  }

  /** Removes every mesh and light, disposes what the round made, restores hidden blocks, fog and the camera view offset. */
  release() {
    globalThis.removeEventListener?.('resize', this.onResize);
    this.fx?.dispose();
    this.fx = null;
    if (this.stage) disposeTree(this.stage.group);
    this.stage = null;
    this.lights = null;
    this.restoreFog?.();
    this.restoreFog = null;
    this.fogColor = null;
    clearFrame(this.camera);
    if (this.hiding) {
      this.world.restoreHidden();
      this.hiding = false;
      this.remesh();
    }
  }

  end() {
    this.release();
    this.bar.hide();
    this.round = null;
    this.result = null;
    this.barKey = '';
  }
}
