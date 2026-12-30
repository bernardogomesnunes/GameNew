import * as THREE from 'three';
import { frameSubject, clearFrame, lightRig, backdrop, disposeTree, sightCells, BACKDROPS } from './gameStage.js';
import { HeldTool } from './gameKit.js';
import { HitFx } from './HitFx.js';
import { GameBar, refusalText } from '../ui/GameBar.js';
import { isAxeItem, isPickaxeItem } from '../duilt/HandWork.js';

/** The camera layer a closed set is drawn on: the camera then sees only the set, not the world round it. */
const SET_LAYER = 5;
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
 * `near()` is the player's position (a module finds the nearest tree or face by it).
 * `makeBar(handlers)` builds the bottom bar (GameBar; a test passes a fake).
 */
export class BuildingGame {
  constructor({ scene, camera, uiRoot = null, game, world = null, remesh = () => {}, held = () => null, slots = () => [], selected = () => -1, select = () => {},
    onLeave = () => {}, onDone = () => {}, sound = null, near = () => null, haptics = () => true, reduceMotion = () => false, viewport = null, rand = Math.random, makeBar = null }) {
    Object.assign(this, { scene, camera, game, world, remesh, held, slots, selected, select, onLeave, onDone, sound, near, haptics, reduceMotion, rand });
    this.viewport = viewport ?? (() => ({ w: globalThis.innerWidth, h: globalThis.innerHeight }));
    this.ray = new THREE.Raycaster();
    const handlers = { onLeave: () => this.leave(), onAct: () => this.act(), onPick: (i) => this.pick(i), onHold: (on) => this.keyHold(on), onAgain: () => this.again() };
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
    this.tool = null; // the axe or pickaxe in hand, drawn beside the target
    this.hiding = false;
    this.barKey = '';
    this.holding = false;
    this.pointer = null;
    this.onResize = () => this.frame();
  }

  get handWork() { return this.game.handWork; }

  /** The world's animals are not drawn while a game is open: one that wandered in stood on the altar (MINI-19). */
  get hidesMobs() { return !!this.module; }

  /** Grass blades are left out too, but for a game played on the open ground (`module.grass`). */
  get hidesGrass() { return !!this.module && !this.module.grass; }

  /** The context a module's plan and finish get. */
  get ctx() { return { game: this.game, world: this.world, structure: this.structure, held: this.held(), rand: this.rand, near: this.near() }; }

  /**
   * Checks the building and plans the round. Returns { ok:true } or
   * { ok:false, reason, left? }, a refusal the panel shows with Start off.
   * Plans once per Start: a module's `plan` runs here, so a refusal never
   * opens the close-up and nothing is hidden, given or rested.
   */
  open(module, structure) {
    // A `free` module (the fair, AGE-6) needs no villager, no rest and no work done by hand.
    const st = module.free ? { ok: true } : this.handWork.status(structure);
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
    if (m.tool) this.tool = new HeldTool(group, this.camera, m.toolScale);
    this.result = null;
    this.bar.show(this.model());
    this.frame();
    if (m.closed) this.camera.layers.set(SET_LAYER); else this.clearSight();
    globalThis.addEventListener?.('resize', this.onResize);
    // The bar's height is only final once it is laid out: frame again on the next frame.
    globalThis.requestAnimationFrame?.(() => { if (this.stage) this.frame(); });
  }

  /** Hides world cells with World.hideBlocks for the round; `end` puts them back. */
  hide(cells) {
    if (!this.world) return;
    this.world.hideBlocks(cells);
    this.hiding = true;
    this.remesh();
  }

  /** Hides whatever of the world stands between the camera and the game. */
  clearSight() {
    if (!this.world?.getBlock) return;
    const cells = sightCells(this.world, this.camera, this.subject);
    if (cells.length) this.hide(cells);
  }

  /** Frames the subject above the bar, then lights it and sets the fog. */
  frame() {
    if (!this.stage || !this.subject) return;
    const vp = this.viewport();
    const barPx = this.bar.height ?? 0;
    this.distance = frameSubject(this.camera, this.subject, vp, barPx, this.round?.dir ?? this.module.dir);
    // The rig and fog follow the camera: rebuild them on every frame call.
    for (const l of this.lights ?? []) { l.target?.removeFromParent(); l.removeFromParent(); l.dispose?.(); }
    this.lights = lightRig(this.stage, { extra: this.round?.pointLight ?? this.module.pointLight ?? null, mood: this.module.mood });
    if (this.module.closed) this.stage.group.traverse((o) => o.layers.enable(SET_LAYER));
    this.restoreFog?.();
    this.restoreFog = backdrop(this.scene, this.module.backdrop, this.distance);
    this.fogColor = BACKDROPS[this.module.backdrop] ?? null;
  }

  /** The hit event, played: particles, flash, shake, sound and haptic. */
  play(ev) {
    this.fx?.play(ev);
    if (ev.voice) this.sound?.animal?.(ev.voice); // a pen animal's task is done: its voice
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

  /** A tap at normalised device coordinates: the nearest target is hit, or the one the module chooses. Returns the hit event or null. */
  tap(ndcX, ndcY) {
    if (!this.round || this.result || this.module.done(this.round)) return null;
    if (this.wrongTool) { this.bar.flash?.(); return null; }
    this.camera.updateMatrixWorld(true);
    this.stage.group.updateMatrixWorld(true); // meshes added since the last frame
    this.ray.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const hits = this.ray.intersectObjects(this.module.targets(this.round), false);
    const hit = this.module.choose?.(this.round, hits) ?? hits[0]; // `choose`: a tap may mean something behind the nearest
    return this.strike(hit?.object ?? null, hit?.point ?? null);
  }

  /** The action button: the same as a tap on the lit target (the first target). */
  act() {
    if (!this.round || this.result || this.module.done(this.round)) return null;
    if (this.wrongTool) { this.bar.flash?.(); return null; }
    // A game of gestures (swipe, hold) says what the button does for a player who cannot aim.
    if (this.module.act) {
      const evs = [this.module.act(this.round)].flat().filter(Boolean);
      this.raised(evs, null);
      return evs[0] ?? null;
    }
    const target = this.module.targets(this.round)[0] ?? null;
    return this.strike(target, target ? target.getWorldPosition(new THREE.Vector3()) : null);
  }

  /**
   * The module's `hit` returns one event, a list of them (a chip and a leaf
   * pop), or null. Each is played; the first is returned.
   */
  strike(target, point) {
    const evs = [this.module.hit(this.round, target, this.held(), point)].flat().filter(Boolean);
    for (const ev of evs) {
      ev.at ??= point ?? this.stage.center;
      ev.mesh ??= target;
      this.play(ev);
    }
    if (evs.length) this.tool?.swing();
    this.refreshBar();
    return evs[0] ?? null;
  }

  /** The nearest module target under normalised device coordinates, { object, point } or null. */
  aim(x, y) {
    this.camera.updateMatrixWorld(true);
    this.stage.group.updateMatrixWorld(true);
    this.ray.setFromCamera({ x, y }, this.camera);
    return this.ray.intersectObjects(this.module.targets(this.round), false)[0] ?? null;
  }

  /** Plays the events a module raised (one, a list, or none) at the aimed point. */
  raised(evs, hit) {
    for (const ev of [evs].flat().filter(Boolean)) {
      ev.at ??= hit?.point ?? this.stage.center;
      ev.mesh ??= hit?.object ?? null;
      this.play(ev);
    }
    this.refreshBar();
  }

  /** True while a pointer may drag or hold: a round is open and not over. */
  get live() {
    return !!this.round && !this.result && !this.module.done(this.round) && !this.wrongTool;
  }

  pointerDown(x, y) {
    // A module that is holdable now (the prayer's last step) takes the press as a hold.
    if (this.module?.holdable?.(this.round) && !this.result) { this.holding = true; return; }
    this.pointer = { x, y, target: null, held: 0 };
    this.tap(x, y);
  }

  /** A press that moves: `module.drag(round, target, tool, point)` (the watering can). */
  pointerMove(x, y) {
    const p = this.pointer;
    if (!p) return;
    p.x = x;
    p.y = y;
    if (!this.module?.drag || !this.live) return;
    const hit = this.aim(x, y);
    this.raised(this.module.drag(this.round, hit?.object ?? null, this.held(), hit?.point ?? null), hit);
  }

  /** The press ends: `module.release(round)` lets a hold start over. */
  pointerUp() {
    this.holding = false;
    if (!this.pointer) return;
    this.pointer = null;
    if (this.round) this.module.release?.(this.round);
  }

  /** A press that stays: `module.hold(round, target, seconds, point)` each frame, seconds on the same target (the cow). */
  holdTick(dt) {
    const p = this.pointer;
    if (!p || !this.module.hold || !this.live) return;
    const hit = this.aim(p.x, p.y), target = hit?.object ?? null;
    if (target !== p.target) { p.target = target; p.held = 0; this.module.release?.(this.round); }
    p.held += dt;
    this.raised(this.module.hold(this.round, target, p.held, hit?.point ?? null), hit);
  }

  /** Space or the action button held (MINI-15): feeds `module.hold` every update while it lasts. */
  keyHold(on) {
    this.holding = !!on && !!this.module?.holdable?.(this.round) && !this.result;
  }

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
      tool: m.tool ? { slots: this.toolSlots(), selected: this.selected() } : null,
      verb: m.verbOf?.(r) ?? m.verb,
      actOff: this.result != null || m.done(r),
      result: this.result,
    };
  }

  /**
   * The tray's slots with the round's wear so far shown on the selected tool
   * (`module.wear(round)`), so the wear bar drops on every hit. Display only:
   * the wear is charged when the round finishes, never on Leave.
   */
  toolSlots() {
    const slots = this.slots(), sel = this.selected(), w = this.module.wear?.(this.round) ?? 0;
    if (!w || this.result) return slots;
    return slots.map((s, i) => (i === sel && s ? { ...s, wear: (s.wear ?? 0) + w } : s));
  }

  refreshBar(force = false) {
    const model = this.model();
    const key = JSON.stringify([model.hint, Math.round(model.progress * 100), model.made, model.tool?.selected, model.tool?.slots.map((s) => s?.wear), model.actOff, model.verb, model.result]);
    if (!force && key === this.barKey) return;
    this.barKey = key;
    this.bar.render(model);
  }

  update(dt) {
    if (!this.round || !this.stage) return;
    if (this.holding && this.module.hold && !this.result) {
      const ev = this.module.hold(this.round, null, dt);
      if (ev) this.play(ev);
    }
    this.holdTick(dt);
    this.module.update(this.round, dt);
    this.holdAir();
    this.flicker(dt);
    if (this.tool) {
      this.tool.set(this.wrongTool ? null : this.held());
      this.tool.update(dt, this.result ? null : this.module.toolAt?.(this.round) ?? null);
    }
    // Events a module raises on its own clock (a tree landing): played like a hit's.
    for (const ev of this.module.drain?.(this.round) ?? []) { ev.at ??= this.stage.center; this.play(ev); }
    this.fx?.update(dt);
    if (!this.result && this.module.done(this.round)) this.complete();
    this.refreshBar();
  }

  /** The day cycle sets the fog's colour every frame; the game's own is put back after it. */
  holdAir() {
    if (this.fogColor != null && this.scene.fog) this.scene.fog.color.setHex(this.fogColor);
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

  /** Another round of the same game, from the result card of a `free` module. */
  again() {
    const { module, structure } = this;
    if (!this.result || !module?.free) return false;
    this.release();
    this.pointer = null;
    this.barKey = '';
    const r = this.open(module, structure);
    if (!r.ok) { this.leave(); return false; }
    this.start();
    return true;
  }

  /** The refusal line as the bar shows it: "Nothing was given. {reason}" and "{m:ss} left." while resting. */
  refusal(r) {
    return refusalText(r.reason, r.left);
  }

  /** Removes every mesh and light, disposes what the round made, restores hidden blocks, fog and the camera view offset. */
  release() {
    globalThis.removeEventListener?.('resize', this.onResize);
    this.holding = false;
    this.fx?.dispose();
    this.fx = null;
    if (this.stage) disposeTree(this.stage.group);
    this.stage = null;
    this.tool = null;
    this.lights = null;
    this.restoreFog?.();
    this.restoreFog = null;
    this.fogColor = null;
    clearFrame(this.camera);
    this.camera.layers.set(0);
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
    this.pointer = null;
  }
}
