import * as THREE from 'three';
import { PenView, SWIPES, HOLD_SECONDS } from '../render/PenView.js';
import { penStage } from './penStage.js';

/**
 * MINI-14: the pen game on the building shell (render/BuildingGame.js), spec
 * docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md section 3.
 * One gesture per animal kind in the pen: tap the hen's nest twice (lift,
 * collect), swipe across the sheep 3 times, hold on the cow 1.5 s, tap the
 * pig's trough then the pig. The animals step about between tasks, so a tap
 * has to find them. Each finished task throws its product into the live made
 * list with a pop and the animal's voice. Every kind in the pen done pays
 * exactly one `penProduce` cycle (DuiltGame.penRound); there is no Take button:
 * a finished round pays, and Leave cancels with nothing given and no rest
 * (owner, 12 December). The real herd is not drawn while this is open.
 */
const PRODUCT = { chicken: 0xf5ecd0, sheep: 0xf4f4f0, cow: 0xe6efff, pig: 0xd9707a };
const STRAW = 0xe0bc5e, FEED = 0x8a9a3a;
/** Camera direction: from the player's side, 35 degrees up, so the back row is seen over the front one. */
const DIR = new THREE.Vector3(0, 0.62, 0.9);
/** Blocks a stroke must cover along x across the sheep to count. */
export const SWIPE_REACH = 0.45;
/** Seconds between milk drips while the cow is held. */
const DRIP = 0.3;

const kindOf = (target) => target?.userData?.kind ?? null;
const partOf = (target) => target?.userData?.part ?? null;

/** The kind's next target, the one the action button works: nest, sheep, cow, trough or pig. */
function litTarget(view, kind) {
  const a = view.animals.get(kind);
  if (kind === 'chicken') return a.nest.hit;
  if (kind === 'pig') return a.trough.fed ? a.hit : a.trough.hit;
  return a.hit;
}

/** The events a finished task raises: the product pops into the made list, the animal answers. */
function finished(view, kind) {
  return { fx: 'pop', at: view.spot(kind), color: PRODUCT[kind], voice: kind };
}

export const penGame = {
  kind: 'pen',
  title: 'Tend the animals', verb: 'Tend', backdrop: null,
  tool: null,
  dir: DIR,

  plan(ctx) {
    const { structure, game } = ctx;
    const at = penStage(structure, game.herd ?? []);
    if (!at.kinds.length) return { refuse: 'No animals in the pen.' };
    return { at, kinds: at.kinds, view: null, swipe: null, dripAt: 0, made: (kinds) => game.penMade(structure, kinds), rand: ctx.rand };
  },

  build(stage, round) {
    round.view = new PenView({ scene: stage.group, rand: round.rand });
    round.view.start(round.at, round.kinds);
    return round.view.box;
  },

  /** The next step of every undone animal first (the action button works the first), then every other thing a tap can find. */
  targets(round) {
    const v = round.view;
    if (!v?.active) return [];
    const undone = v.kinds.filter((k) => !v.animals.get(k).done);
    const lit = undone.map((k) => litTarget(v, k));
    // The hen is tended at her nest and the pig at its trough first, so their own hit boxes are left out until then:
    // a box standing in front of a nest or a neighbour must not catch its tap.
    const open = (m) => {
      const a = v.animals.get(kindOf(m));
      if (a.done || partOf(m) !== 'animal') return !a.done;
      return a.kind !== 'chicken' && (a.kind !== 'pig' || a.trough.fed);
    };
    return [...lit, ...v.meshes.filter((m) => !lit.includes(m) && open(m))];
  },

  /**
   * The nest or the trough under the finger, even with an animal walked in
   * front of it: a tap does nothing to the sheep and the cow, so they only
   * swallowed the tap that was meant for the nest.
   */
  choose(round, hits) {
    return hits.find((h) => partOf(h.object) !== 'animal' && !(partOf(h.object) === 'trough' && round.view.animals.get('pig')?.trough.fed)) ?? null;
  },

  hit(round, target, tool, point) {
    const v = round.view;
    if (!target) return { fx: 'miss', at: point ?? v.group.position };
    const kind = kindOf(target), part = partOf(target);
    if (!kind || v.animals.get(kind).done) return null;
    const mesh = target.parent; // the straw or the trough itself flashes, not its hit box
    if (part === 'nest') {
      const r = v.tapNest();
      if (r === 'lift') return [{ fx: 'chip', at: v.spot('chicken'), color: STRAW, sound: 'grass', mesh }, { fx: 'pop', at: v.spot('chicken'), color: PRODUCT.chicken, silent: true }];
      if (r === 'collect') return [{ fx: 'chip', at: v.spot('chicken'), color: STRAW, sound: 'grass', mesh }, finished(v, 'chicken')];
      return null;
    }
    if (part === 'trough') {
      if (!v.feed()) return null;
      const at = v.animals.get('pig').trough.base.getWorldPosition(new THREE.Vector3()).setY(v.group.position.y + 0.45);
      return [{ fx: 'chip', at, color: FEED, sound: 'dirt', mesh }, { fx: 'pop', at, color: FEED, silent: true }];
    }
    // The animal itself.
    if (kind === 'pig') {
      if (v.tapPig()) return finished(v, 'pig');
      return { fx: 'miss', at: point ?? v.spot('pig') };
    }
    // A sheep is swiped and a cow held: a plain tap on them does nothing.
    return null;
  },

  /** A stroke across the sheep: once it has gone SWIPE_REACH along x over the fleece, it counts. */
  drag(round, target, tool, point) {
    const v = round.view;
    if (kindOf(target) !== 'sheep' || partOf(target) !== 'animal' || !point || v.animals.get('sheep').done) return null;
    const s = round.swipe ??= { x0: point.x, counted: false };
    if (s.counted || Math.abs(point.x - s.x0) < SWIPE_REACH) return null;
    s.counted = true;
    return shear(v, point);
  },

  /** A press on the cow: seconds held so far; milk drips as it fills and the last of it finishes the task. */
  hold(round, target, seconds, point) {
    const v = round.view;
    if (kindOf(target) !== 'cow' || partOf(target) !== 'animal') {
      if (v.holding) v.release();
      return null;
    }
    const done = v.milk(seconds);
    if (done) return finished(v, 'cow');
    if (seconds - round.dripAt >= DRIP) {
      round.dripAt = seconds;
      return { fx: 'pop', at: point ?? v.spot('cow'), color: PRODUCT.cow, silent: true };
    }
    return null;
  },

  /** The hand is lifted: the stroke ends and a half-milked cow starts over. */
  release(round) {
    round.swipe = null;
    round.dripAt = 0;
    round.view.release();
  },

  /** The action button, for a player who cannot aim: the next step of the first undone animal. */
  act(round) {
    const v = round.view;
    const kind = v.kinds.find((k) => !v.animals.get(k).done);
    if (!kind) return null;
    if (kind === 'sheep') return shear(v, v.spot('sheep'));
    if (kind === 'cow') return v.pump() ? finished(v, 'cow') : { fx: 'pop', at: v.spot('cow'), color: PRODUCT.cow, silent: true };
    return penGame.hit(round, litTarget(v, kind), null, null);
  },

  update(round, dt) {
    round.view.update(dt);
  },

  /** The goods the finished tasks make, shown live and paid only when the round finishes. */
  made(round) {
    const v = round.view;
    return v && v.doneKinds.length ? round.made(v.doneKinds) : {};
  },

  progress: (round) => round.view?.fraction ?? 0,

  done: (round) => !!round.view?.done,

  finish(ctx, round) {
    return ctx.game.penRound(ctx.structure, round.view.doneKinds);
  },

  hint(round) {
    const v = round.view;
    // The task the player has begun first, else the first one undone.
    const open = v.kinds.filter((k) => !v.animals.get(k).done);
    const kind = open.find((k) => v.animals.get(k).step > 0 || v.animals.get(k).progress > 0) ?? open[0];
    if (!kind) return 'All done.';
    const a = v.animals.get(kind);
    if (kind === 'chicken') return a.step === 0 ? 'Tap the nest to lift the straw.' : 'Tap the nest again to collect the egg.';
    if (kind === 'sheep') return `Swipe across the sheep. ${SWIPES - a.step} to go.`;
    if (kind === 'cow') return `Hold on the cow for ${HOLD_SECONDS} s.`;
    return a.trough.fed ? 'Tap the pig.' : 'Tap the trough to fill it.';
  },
};

/** One stroke across the sheep: wool flies, and the third one finishes it. */
function shear(v, at) {
  const r = v.swipe();
  if (!r) return null;
  const evs = [{ fx: 'chip', at, color: PRODUCT.sheep, sound: 'grass', mesh: null }];
  if (r === 'done') evs.push(finished(v, 'sheep'));
  else evs.push({ fx: 'pop', at: v.spot('sheep'), color: PRODUCT.sheep, silent: true });
  return evs;
}
