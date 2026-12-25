import { SETTLERS } from '../config/settlers.js';
import { ITEMS_BY_ID } from '../config/items.js';
import { TAVERN_GAME_IDS } from '../config/tavern.js';

/**
 * WORK-2: working a building yourself, before villagers come.
 *
 * Five games, one per kind of building, all 3D close-ups (MINI-3, MINI-5,
 * MINI-10, MINI-12, MINI-13; docs/design/minigames-3d.md and the building
 * games spec). `finishMade` ends a finished round, and the building then
 * rests. A round that is left pays nothing and rests nothing.
 *
 * The rest is what keeps it fair: it lasts as long as a worker, with their
 * bonus, would take to make the same number of items (SWINGS, 3, in a full
 * round). Hand work is never faster than a villager at that building, and
 * it is refused while a villager works there.
 */
export const SWINGS = 3;
/** Logs a finished forest round makes, and the wear it charges the axe. */
export const TREE_LOGS = 10;
/** What a prayer pays: a temple's load, and half as much again (rounded up) with no wrong candle. */
export const prayerPays = (load, clean) => load + (clean ? Math.ceil(load / 2) : 0);
/** Shortest rest after a round, in seconds, even for a round with no hit. */
export const MIN_REST = 5;

/**
 * MINI-12 (owner, 12 December): what a finished quarry round pays, 3 cracks of
 * the rock face: 8 stone and 1 each of white, grey, orange and turquoise stone.
 * `yieldFor(QUARRY_ROUND, n)` is the live made list after n cracks.
 */
export const QUARRY_ROUND = { stone: 8, stone_white: 1, stone_grey: 1, stone_orange: 1, stone_turquoise: 1 };
/** Cracks a quarry round takes (the rock face's lit blocks). */
export const QUARRY_CRACKS = 3;

/**
 * Each game: the building it works, its verb and `closeUp`, the machine that
 * plays it. A game may have `yields`, the goods a full round makes (see
 * `yieldFor`); the mine's items come from the building's produce table.
 */
export const HAND_GAMES = {
  forest: { id: 'wood', verb: 'Chop', title: 'Chop wood', tool: 'axe', closeUp: 'tree' },
  quarry: { id: 'quarry', verb: 'Chip', title: 'Chip stone', tool: 'pickaxe', closeUp: 'quarry', yields: QUARRY_ROUND },
  mine: { id: 'mine', verb: 'Pick', title: 'Pick ore', tool: 'pickaxe', closeUp: 'mine' },
  farm: { id: 'farm', verb: 'Plant', title: 'Work the soil', closeUp: 'soil' },
  pen: { id: 'pen', verb: 'Tend', title: 'Tend the animals', closeUp: 'pen' },
  tavern: { id: 'tavern', verb: 'Throw', title: 'Tavern games', closeUp: 'tavern', games: TAVERN_GAME_IDS }, // MINI-16
  temple: { id: 'pray', verb: 'Pray', title: 'Pray', closeUp: 'prayer' },
};

/** An axe: the item the forest game's tool needs (glyph axe, fast on wood). */
export const isAxeItem = (id) => { const it = ITEMS_BY_ID.get(id); return it?.glyph === 'axe' && it.effectiveness?.wood === 'fast'; };

/** A pickaxe: the item the quarry and mine games need (glyph pickaxe, any metal). */
export const isPickaxeItem = (id) => ITEMS_BY_ID.get(id)?.glyph === 'pickaxe';

/** The game for a building type, or null when it has none. */
export const gameFor = (type) => HAND_GAMES[type] ?? null;

/** MINI-18: the line a panel shows where a building has no hand game, and why. */
export const HAND_NONE = {
  kiln: 'No mini game here. Fire brick and glass at the Kiln Oven inside.',
  townhall: 'No mini game here. A clerk collects its coins and gold.',
  village: 'No mini game here. A farmer makes its wood, food and seeds.',
  market: 'No mini game here. It makes no goods of its own.',
};

/** Goods for `hits` finished blocks of a game with `yields`: each count scales by hits / SWINGS, rounded. */
export function yieldFor(yields, hits) {
  const made = {};
  for (const [id, full] of Object.entries(yields)) {
    const n = Math.round((full * hits) / SWINGS);
    if (n > 0) made[id] = n;
  }
  return made;
}

/** "5 stone and 2 white stone": goods as text, a count of 1 plain. `name(id)` gives the display name. */
export function describeMade(made, name = (id) => id) {
  const parts = Object.entries(made).map(([id, n]) => `${n} ${String(name(id)).toLowerCase()}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? '';
}

/**
 * The state of everyone's hand work: how long each building rests, and the
 * weighted pick that decides which item a round makes.
 *
 * `produces(s)` the goods table one cycle of building `s` makes now ({} for
 * none), `cycleSeconds(s)` how many real seconds that cycle takes,
 * `staffed(s)` whether a villager works there, `deliver(payload)` puts goods
 * in a store or the bag and says whether they fit.
 */
export class HandWork {
  constructor({ produces, cycleSeconds, staffed = () => false, deliver, hasAxe = null, hasPickaxe = null, useTool = null }) {
    Object.assign(this, { produces, cycleSeconds, staffed, deliver, hasAxe, hasPickaxe, useTool });
    /** structure id -> { left: seconds of rest, credit: { item: n } } */
    this.state = new Map();
  }

  /** Seconds a worker would take for one item at `s`, bonus counted. */
  secondsPerItem(s) {
    const total = Object.values(this.produces(s)).reduce((n, v) => n + v, 0);
    if (!(total > 0)) return Infinity;
    return this.cycleSeconds(s) / (total * (1 + SETTLERS.workBonus));
  }

  left(s) {
    return Math.ceil(this.state.get(s.id)?.left ?? 0);
  }

  /**
   * { ok, reason, left, game } whether `s` can be worked by hand now. A
   * forest also needs an axe in the bag; a quarry or mine that is a close-up
   * game (MINI-11b) needs a pickaxe, the same way. The bar games before them
   * need none.
   */
  status(s) {
    const game = gameFor(s?.type);
    if (!game || !s.valid) return { ok: false, reason: 'Nothing to work by hand here.', game: null };
    if (this.staffed(s)) return { ok: false, reason: s.type === 'temple' ? 'A villager prays here.' : 'A villager works here.', game };
    if (!Object.keys(this.produces(s)).length) return { ok: false, reason: s.type === 'farm' ? 'Sow a seed in the farm first.' : s.type === 'pen' ? 'No animals in the pen.' : 'It makes nothing yet.', game };
    if (s.type === 'forest' && this.hasAxe && !this.hasAxe()) return { ok: false, reason: 'You need an axe. Make a Stone Axe from wood and stone.', game };
    if ((s.type === 'quarry' || s.type === 'mine') && this.hasPickaxe && !this.hasPickaxe()) return { ok: false, reason: 'You need a pickaxe. Make a Stone Pickaxe from wood and stone.', game };
    const left = this.left(s);
    if (left > 0) return { ok: false, reason: 'Resting.', left, game };
    return { ok: true, left: 0, game };
  }

  /** How much of the rest has passed, 0 to 1 (1 when not resting). */
  restFraction(s) {
    const left = this.state.get(s.id)?.left ?? 0;
    const total = this.fullRest(s);
    return left > 0 && total > 0 ? Math.max(0, Math.min(1, 1 - left / total)) : 1;
  }

  /** Seconds a full round of SWINGS items rests (4:30 for a quarry and 5:00 for a mine at tier 0). */
  fullRest(s) {
    return Math.max(MIN_REST, Math.round(SWINGS * this.secondsPerItem(s)));
  }

  /**
   * MINI-1, MINI-11b: a close-up game was finished with `made` goods. Re-checks
   * the building, delivers (`deliver` overrides the default store-then-bag
   * delivery), charges `tool` = { id, wear } and starts the rest. `items`, the
   * count of items the round made (quarry, mine, tavern), rests
   * max(MIN_REST, round(items x secondsPerItem)); without it the rest is a
   * full round. `credit`, from `planItems`, replaces the building's saved
   * credit, and only when this pays. Nothing is given, worn, rested or
   * credited on a refusal, and a game that is left before it finishes never
   * calls this at all (owner, 12 December: Leave cancels).
   * Returns { ok, made, left, tool } or { ok:false, reason }. `tool` in the
   * result is useTool's answer ('worn' when it broke).
   */
  finishMade(s, made, { tool = null, deliver = null, credit = null, items = null } = {}) {
    const st = this.status(s);
    if (!st.ok) return { ok: false, reason: st.reason === 'A villager works here.' ? 'A villager works here now.' : st.reason === 'A villager prays here.' ? 'A villager prays here now.' : st.reason, ...(st.left ? { left: st.left } : {}) };
    if (!(deliver ?? this.deliver)(made)) return { ok: false, reason: 'No room for it in your bag or a storehouse.' };
    const worn = tool && this.useTool ? this.useTool(tool.id, tool.wear) : null;
    const left = items == null ? this.fullRest(s) : Math.max(MIN_REST, Math.round(items * this.secondsPerItem(s)));
    const entry = this.state.get(s.id) ?? { left: 0, credit: {} };
    this.state.set(s.id, { left, credit: credit ? { ...credit } : entry.credit });
    return { ok: true, made, left, tool: worn };
  }

  /**
   * MINI-11b: the `n` items a round will make at `s`, picked now by the same
   * weighted credit rule the bar mine used, so the long-run mix is unchanged.
   * Returns { items: [id, ...], credit } and saves nothing; pass `credit` to
   * `finishMade` and it is saved only if the round pays.
   */
  planItems(s, n) {
    const table = this.produces(s);
    const total = Object.values(table).reduce((t, v) => t + v, 0);
    const credit = { ...(this.state.get(s.id)?.credit ?? {}) };
    const items = [];
    if (!(total > 0)) return { items, credit };
    for (let i = 0; i < n; i++) {
      for (const [id, v] of Object.entries(table)) credit[id] = (credit[id] ?? 0) + v;
      const pick = Object.keys(table).reduce((a, b) => (credit[b] > credit[a] ? b : a));
      credit[pick] -= total;
      items.push(pick);
    }
    return { items, credit };
  }

  /** The log a forest makes: whatever it grows most of, oak, white or dark wood. */
  logOf(s) {
    const table = this.produces(s);
    return Object.keys(table).reduce((a, b) => (table[b] > table[a] ? b : a));
  }

  tick(dt) {
    if (!(dt > 0)) return;
    for (const [id, e] of this.state) if (e.left > 0) e.left = Math.max(0, e.left - dt);
  }

  /** Forget buildings that are gone (`alive(id)`). */
  prune(alive) {
    for (const id of [...this.state.keys()]) if (!alive(id)) this.state.delete(id);
  }

  toJSON() {
    return [...this.state].map(([id, e]) => ({ id, left: Math.round(e.left), credit: { ...e.credit } }));
  }

  loadJSON(list) {
    this.state.clear();
    for (const e of Array.isArray(list) ? list : []) {
      if (!Number.isSafeInteger(e?.id) || !Number.isFinite(e.left)) continue;
      const credit = {};
      for (const [k, v] of Object.entries(e.credit ?? {})) if (Number.isFinite(v)) credit[k] = v;
      this.state.set(e.id, { left: Math.max(0, Math.min(e.left, 3600)), credit });
    }
  }
}
