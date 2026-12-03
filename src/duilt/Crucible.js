import { RECIPES_BY_ID } from '../config/recipes.js';
import { itemName } from '../config/items.js';

/**
 * CRAFT3D-3: the foundry's crucible. Load a recipe's batches; each melts on
 * its own (only while a foundry heats it), one at a time; then each molten
 * batch is poured into the ingot or coin mould by hand. Charcoal is burnt,
 * not poured. Keyed by the block's position ("x,y,z"), saved with the world.
 * Nothing here draws; render/CrucibleView.js turns a held Pour into a level.
 *
 * CRAFT-9 part 6: the Kiln Oven is the same pot with another station. Clay
 * or sand is loaded, fires on its own (only inside a kiln), and each fired
 * batch is drawn out on the tray by hand: the same window, the same rule.
 * Its mould is always 'tray'.
 */
export const POUR_MIN = 0.90, POUR_MAX = 1.05, MAX_BATCHES = 16;

/** Seconds one batch takes to melt (or burn, or fire): ore 45, coins 25, charcoal 30; a kiln recipe says its own. */
export function meltSeconds(recipe) {
  if (recipe.seconds) return recipe.seconds;
  if (recipe.output.id === 'coal') return 30;
  if (recipe.output.id === 'coin') return 25;
  return 45;
}

// PLAY-14..21: stations whose ware is always one fixed mould; their ware is
// solid, so a broken one hands it over whole. The Cauldron's meals are poured into a bowl.
/** Portions in one filled Glass Jar (FOOD-4). */
export const JAR_FILL = 4;

export const STATION_MOULD = { kiln_oven: 'tray', dehydrator: 'tray', cauldron: 'bowl' };
const STATION_NAMES = { crucible: 'crucible', kiln_oven: 'Kiln Oven', dehydrator: 'Dehydrator', cauldron: 'Cauldron' };

/** Which mould a recipe pours into, or null when it is not poured. */
export function mouldFor(recipe) {
  if (STATION_MOULD[recipe.station]) return STATION_MOULD[recipe.station];
  if (recipe.output.id === 'coal') return null;
  return recipe.output.id === 'coin' ? 'coin' : 'ingot';
}

const bill = (recipe, n) => Object.fromEntries(Object.entries(recipe.inputs).map(([id, k]) => [id, k * n]));

export class Crucibles {
  /**
   * @param bag     () => the Inventory to pay from and give to
   * @param deliver (payload) => whether a storehouse took it
   * @param heated  (key) => whether a valid foundry stands round this crucible
   */
  constructor({ station = 'crucible', bag, deliver = () => false, heated = () => true }) {
    /** 'crucible', 'kiln_oven', 'dehydrator' or 'cauldron': only that station's recipes are loaded here. */
    this.station = station;
    this.bag = bag;
    this.deliver = deliver;
    this.heated = heated;
    /** key → { recipeId, waiting, progress, molten, mould, out } */
    this.pots = new Map();
    /** key → { [itemId]: n }: what a broken crucible still owes, tried again at each prune. */
    this.owed = new Map();
  }

  state(key) {
    const p = this.pots.get(key);
    return p ? { ...p } : null;
  }

  /** Puts in as many batches of `recipeId` as the bag pays for, up to MAX_BATCHES in all. */
  load(key, recipeId, batches = 1) {
    const recipe = RECIPES_BY_ID.get(recipeId);
    if (!recipe || recipe.station !== this.station) return { ok: false, reason: `That is not made in a ${STATION_NAMES[this.station] ?? 'crucible'}.` };
    let p = this.pots.get(key);
    const other = p && p.recipeId !== recipeId;
    if (other && p.waiting) return { ok: false, reason: this.busyReason(key) };
    const room = MAX_BATCHES - (p && !other ? p.waiting + p.molten : 0);
    let n = Math.min(batches, room);
    const bag = this.bag();
    while (n > 0 && !bag.hasAll(bill(recipe, n))) n--;
    if (n <= 0) return { ok: false, reason: room <= 0 ? 'The pot is full.' : 'Not enough in your bag.' };
    // Finished goods of another kind are taken out first (to the bag, else a storehouse).
    let took = 0;
    if (other) {
      const r = this.clear(key);
      if (!r.ok) return r;
      took = r.moved;
      p = this.pots.get(key);
    }
    if (!bag.spend(bill(recipe, n))) return { ok: false, reason: 'Your bag changed. Try again.' };
    if (p) p.waiting += n;
    else this.pots.set(key, { recipeId, waiting: n, progress: 0, molten: 0, loose: 0, mould: mouldFor(recipe) ?? 'ingot', out: 0 });
    return { ok: true, batches: n, took };
  }

  /** Why a pot that is still working on one kind refuses another: "Drying lilac now." */
  busyReason(key) {
    const p = this.pots.get(key);
    if (!p) return '';
    const word = { kiln_oven: 'Firing', dehydrator: 'Drying', cauldron: 'Simmering' }[this.station] ?? 'Melting';
    return `${word} ${itemName(RECIPES_BY_ID.get(p.recipeId).output.id).toLowerCase().replace(/^dried /, '').replace(/ mushroom$/, '')} now.`;
  }

  /**
   * Takes every finished ware out of a pot with nothing left to work on: to the bag, else a
   * storehouse, as Take does. The Kiln Oven's and Dehydrator's ware is solid, so what waits on
   * the tray counts too; a crucible's or Cauldron's molten batch needs its pour or serve first.
   * { ok: true, moved } when the pot is empty after, else { ok: false, reason }.
   */
  clear(key) {
    const p = this.pots.get(key);
    if (!p) return { ok: true, moved: 0 };
    const name = itemName(RECIPES_BY_ID.get(p.recipeId).output.id).toLowerCase();
    if (p.waiting) return { ok: false, reason: this.busyReason(key) };
    if (STATION_MOULD[this.station] && this.station !== 'cauldron') {
      p.out += p.molten * RECIPES_BY_ID.get(p.recipeId).output.count + p.loose;
      p.molten = 0; p.loose = 0;
    }
    if (p.molten || p.loose) return { ok: false, reason: `Finish the ${name} first.` };
    const moved = this.take(key);
    if (this.pots.get(key)) return { ok: false, reason: `Take out the ${name} first.` };
    return { ok: true, moved };
  }

  /** Melting goes on, one batch at a time in each heated pot. */
  tick(dt) {
    if (!(dt > 0)) return;
    for (const [key, p] of this.pots) {
      if (!p.waiting || !this.heated(key)) continue;
      const recipe = RECIPES_BY_ID.get(p.recipeId);
      p.progress += dt / meltSeconds(recipe);
      while (p.progress >= 1 && p.waiting > 0) {
        p.progress -= 1;
        p.waiting--;
        if (mouldFor(recipe)) p.molten++;
        else p.out += recipe.output.count;
      }
      if (!p.waiting) p.progress = 0;
    }
  }

  setMould(key, mould) {
    const p = this.pots.get(key);
    if (p && (mould === 'ingot' || mould === 'coin')) p.mould = mould;
  }

  /**
   * Pours one molten batch, the mould filled to `level` (1 is full): in the
   * window it is made; short, it runs back; over, it spills and is lost.
   */
  pour(key, level) {
    const p = this.pots.get(key);
    if (!p?.molten && !p?.loose) return { result: 'none' };
    const recipe = RECIPES_BY_ID.get(p.recipeId);
    if (mouldFor(recipe) !== p.mould) return { result: 'none' };
    if (level < POUR_MIN) return { result: 'short' };
    // FOOD-4: portions a jar left over are served first, as one serving.
    const count = p.loose || recipe.output.count;
    if (p.loose) p.loose = 0; else p.molten--;
    if (level > POUR_MAX) { this.forgetIfEmpty(key); return { result: 'spilt' }; }
    const made = { id: recipe.output.id, count };
    p.out += made.count;
    this.take(key);
    return { result: 'made', made };
  }

  /** Cooked portions waiting in the pot: leftovers first, then every finished batch. */
  portions(key) {
    const p = this.pots.get(key);
    if (!p || !mouldFor(RECIPES_BY_ID.get(p.recipeId))) return 0;
    return p.loose + p.molten * RECIPES_BY_ID.get(p.recipeId).output.count;
  }

  /** Whole minutes until the batch in the fire is done, or 0 when nothing simmers. */
  minutesLeft(key) {
    const p = this.pots.get(key);
    if (!p?.waiting) return 0;
    return Math.max(1, Math.ceil((1 - p.progress) * meltSeconds(RECIPES_BY_ID.get(p.recipeId)) / 60));
  }

  /**
   * FOOD-4: one empty Glass Jar from the bag is filled with up to JAR_FILL portions of the
   * cooked meal. A batch the jar splits leaves its rest in `loose`. Cooked food in the pot does
   * not age, so the jar starts fresh. Returns { ok, jarId, portions } or { ok: false, reason }.
   */
  fillJar(key) {
    const p = this.pots.get(key), bag = this.bag();
    if (!p || !this.portions(key)) {
      const m = this.minutesLeft(key);
      return { ok: false, reason: `Nothing cooked yet.${m ? ` ${m} minute${m === 1 ? '' : 's'} left.` : ''}` };
    }
    if (!bag.has('jar')) return { ok: false, reason: 'You need an empty Glass Jar.' };
    const recipe = RECIPES_BY_ID.get(p.recipeId), jarId = `jar_${recipe.output.id}`;
    const portions = Math.min(JAR_FILL, this.portions(key));
    if (bag.remove('jar', 1) !== 1) return { ok: false, reason: 'Your bag changed. Try again.' };
    if (bag.roomFor(jarId, portions) < portions) {
      bag.add('jar', 1);
      return { ok: false, reason: 'No room in your bag for the jar.' };
    }
    let need = portions;
    const fromLoose = Math.min(p.loose, need);
    p.loose -= fromLoose; need -= fromLoose;
    while (need > 0) {
      p.molten--;
      const n = recipe.output.count, use = Math.min(n, need);
      need -= use; p.loose += n - use;
    }
    bag.add(jarId, portions);
    this.forgetIfEmpty(key);
    return { ok: true, jarId, portions };
  }

  /** What waits in the mould goes to the bag, else a storehouse. How many moved. */
  take(key) {
    const p = this.pots.get(key);
    if (!p?.out) return 0;
    const id = RECIPES_BY_ID.get(p.recipeId).output.id, bag = this.bag();
    let moved = Math.min(p.out, bag.endless ? p.out : bag.roomFor(id, p.out));
    if (moved > 0) bag.add(id, moved);
    if (p.out - moved > 0 && this.deliver({ [id]: p.out - moved })) moved = p.out;
    p.out -= moved;
    this.forgetIfEmpty(key);
    return moved;
  }

  forgetIfEmpty(key) {
    const p = this.pots.get(key);
    if (p && !p.waiting && !p.molten && !p.out && !p.loose) this.pots.delete(key);
  }

  /** Gives `items` to the bag, else a storehouse; what neither takes is returned. */
  giveBack(items) {
    const bag = this.bag(), rest = {};
    for (const [id, n] of Object.entries(items)) {
      const fits = bag.endless ? n : Math.min(n, bag.roomFor(id, n));
      if (fits > 0) bag.add(id, fits);
      if (n - fits > 0) rest[id] = n - fits;
    }
    return Object.keys(rest).length && !this.deliver(rest) ? rest : null;
  }

  /**
   * Broken crucibles give back their unmelted inputs and waiting outputs; the
   * molten is lost. A broken Kiln Oven also gives back what was fired and not
   * yet drawn: fired ware is solid, so it is handed over whole.
   */
  prune(stands) {
    for (const [key, p] of [...this.pots]) {
      if (stands(key)) continue;
      const recipe = RECIPES_BY_ID.get(p.recipeId), items = {};
      for (const [id, n] of Object.entries(bill(recipe, p.waiting))) if (n > 0) items[id] = n;
      const whole = p.out + (STATION_MOULD[this.station] ? p.molten * recipe.output.count + p.loose : 0);
      if (whole) items[recipe.output.id] = (items[recipe.output.id] ?? 0) + whole;
      this.pots.delete(key);
      const rest = this.giveBack(items);
      if (rest) this.owed.set(key, rest);
    }
    for (const [key, items] of [...this.owed]) {
      const rest = this.giveBack(items);
      if (rest) this.owed.set(key, rest); else this.owed.delete(key);
    }
  }

  toJSON() {
    return [...this.pots].map(([key, p]) => ({ key, ...p })).concat([...this.owed].map(([key, owed]) => ({ key, owed })));
  }

  loadJSON(list) {
    this.pots.clear(); this.owed.clear();
    const int = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
    for (const p of Array.isArray(list) ? list : []) {
      if (typeof p?.key !== 'string') continue;
      if (p.owed && typeof p.owed === 'object') { this.owed.set(p.key, Object.fromEntries(Object.entries(p.owed).filter(([, n]) => int(n) > 0))); continue; }
      const recipe = RECIPES_BY_ID.get(p.recipeId);
      if (recipe?.station !== this.station) continue;
      const mould = STATION_MOULD[recipe.station] ?? (p.mould === 'coin' ? 'coin' : 'ingot');
      this.pots.set(p.key, { recipeId: p.recipeId, waiting: Math.min(int(p.waiting), MAX_BATCHES), molten: Math.min(int(p.molten), MAX_BATCHES), loose: int(p.loose),
        progress: Number.isFinite(p.progress) ? Math.min(Math.max(p.progress, 0), 0.999) : 0, mould, out: int(p.out) });
    }
  }
}
