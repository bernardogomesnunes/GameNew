import { language } from '../lang.js';
import { several } from '../lang/plural.js';
import { RECIPES } from '../config/recipes.js';
import { itemName } from '../config/items.js';
import { escapeHtml } from './html.js';
import { pieceTile } from './pieceTile.js';
import { meltSeconds, mouldFor, MAX_BATCHES, POUR_MIN, POUR_MAX } from '../duilt/Crucible.js';

/**
 * The words each kind of pot uses. CRAFT-9 part 6: the Kiln Oven fires and
 * is drawn where the crucible melts and is poured; it has no mould to pick.
 */
const WORDS = {
  // PLAY-19: the Cauldron simmers a meal and serves it into a bowl.
  cauldron: { station: 'cauldron', verb: 'Serve', ing: 'Simmering', state: 'simmering', done: 'cooked', load: 'Load what goes in the pot. It simmers on its own, also while you are away.',
    hold: 'Hold Serve and let go when the bowl is full', made: 'Served', short: 'Too little: it ran back into the pot. Hold longer.', over: 'Too much: it slopped over and was lost.', bar: 'How far the meal has cooked', gauge: 'How full the bowl is' },
  // PLAY-16: the Dehydrator dries like the Kiln fires: load, wait, draw out the tray.
  dehydrator: { station: 'dehydrator', verb: 'Take out', ing: 'Drying', state: 'drying', done: 'dried', load: 'Load mushrooms to dry. They dry on their own, also while you are away.',
    hold: 'Hold Take out and let go when the tray reaches the front', made: 'Taken out', short: 'Not out yet: the tray slid back in. Hold longer.', over: 'Too far: it tipped off the tray and was lost.', bar: 'How far the batch has dried', gauge: 'How far the tray is out' },
  crucible: { station: 'crucible', verb: 'Pour', ing: 'Melting', state: 'melting', done: 'molten', load: 'Load something to melt. It melts on its own, also while you are away.',
    hold: 'Hold Pour and let go when the mould is full', made: 'Poured', short: 'Too little: it ran back into the pot. Hold longer.', over: 'Too much: it spilt over and was lost.', bar: 'How far the batch has melted', gauge: 'How full the mould is' },
  kiln: { station: 'kiln_oven', verb: 'Draw', ing: 'Firing', state: 'firing', done: 'fired', load: 'Load clay or sand to fire. It fires on its own, also while you are away.',
    hold: 'Hold Draw and let go when the tray reaches the mouth', made: 'Drawn', short: 'Not out yet: the tray slid back in. Hold longer.', over: 'Too far: it fell off the tray and cracked.', bar: 'How far the batch has fired', gauge: 'How far the tray is out' },
};

/**
 * CRAFT3D-3: the buttons over the crucible close-up. What it can melt (a tap
 * loads as much as the bag pays for), the mould, Pour (hold, let go when it
 * is full), Take, and Leave; a line saying what is happening and what to do.
 */
/** "2 min" for a Cauldron's minutes, else seconds. */
function timeText(secs) {
  return secs >= 120 ? `${Math.round(secs / 60)} min` : `${secs} s`;
}

export class CrucibleBar {
  constructor({ root, view, crucibles, kind = 'crucible', age = () => Infinity, onLeave = () => {}, onPoured = () => {} }) {
    this.words = WORDS[kind] ?? WORDS.crucible;
    this.view = view;
    this.crucibles = crucibles;
    this.age = age;
    this.onLeave = onLeave;
    this.onPoured = onPoured;
    this.el = document.createElement('div');
    this.el.className = `counter-bar machine-bar crucible-bar${kind === 'kiln' || kind === 'dehydrator' ? ' kiln-bar' : ''}`;
    this.el.hidden = true;
    root.append(this.el);
    this.el.addEventListener('click', (e) => this.click(e));
    // Pour is held: down starts it, up (or the finger sliding off) pours.
    // The release is listened for on the window, so letting go anywhere
    // (off the button, off the bar) pours, and a hold can never stick.
    const release = () => { window.removeEventListener('pointerup', release, true); window.removeEventListener('pointercancel', release, true); this.pour(false); };
    this.el.addEventListener('pointerdown', (e) => {
      if (!e.target.closest?.('[data-pour]')) return;
      e.preventDefault();
      window.addEventListener('pointerup', release, true);
      window.addEventListener('pointercancel', release, true);
      this.pour(true);
    });
  }

  show() { this.el.hidden = false; this.said = ''; this.picked = null; this.render(); }
  hide() { this.el.hidden = true; }

  pour(on) {
    const r = this.view.holdPour(on);
    if (!r) return;
    const w = this.words;
    const say = r.result === 'made' ? `${w.made}: ${r.made.count} ${itemName(r.made.id).toLowerCase()}.`
      : r.result === 'short' ? w.short
        : r.result === 'spilt' ? w.over : '';
    this.onPoured(r);
    // What came of the pour stays on the bar until the next tap, also when a
    // batch melts (or fires) meanwhile and the bar is drawn again.
    this.said = say;
    this.render(say);
  }

  /** Moves the gauge to the mould's level (1.25 is the far end; full is at 80%). */
  showLevel(level) {
    const el = this.el.querySelector('[data-pour-level]');
    if (el) el.style.width = `${Math.min(100, level * 80)}%`;
  }

  /**
   * The melting bar (owner, 9 November: "the crucible needs progress bar on
   * the melting"): how far the batch in the fire has got, and the seconds
   * left. Called every frame; it only touches two elements.
   */
  showMelt() {
    const key = this.view.key, s = key ? this.crucibles.state(key) : null;
    const bar = this.el.querySelector('[data-melt-bar]'), left = this.el.querySelector('[data-melt-left]');
    if (!s || !bar) return;
    const recipe = RECIPES.find((r) => r.id === s.recipeId);
    bar.style.width = `${Math.round(s.progress * 100)}%`;
    if (left) left.textContent = this.leftText(s, recipe);
  }

  /** Time left on the batch in the fire. The Cauldron says minutes: "Simmering, 3 min left" (FOOD-4). */
  leftText(s, recipe) {
    const secs = Math.ceil((1 - s.progress) * meltSeconds(recipe));
    return this.words.station === 'cauldron' ? `${Math.max(1, Math.ceil(secs / 60))} min left` : `${secs} s`;
  }

  recipes() {
    return RECIPES.filter((r) => r.station === this.words.station && r.age <= this.age());
  }

  render(note = this.said ?? '') {
    if (this.el.hidden) return;
    const key = this.view.key, s = key ? this.crucibles.state(key) : null;
    const recipe = s ? RECIPES.find((r) => r.id === s.recipeId) : null;
    // Owner, 1 December: the Cauldron's tiles gave no feedback but the line on
    // top. "I expect to click on one, and have a button below 'cook meal' that
    // is disabled If I don't have the items." So a tap there picks a meal, and
    // Cook meal loads it; the other pots still load on the tap.
    const picking = this.picks();
    if (picking && s && !this.picked) this.picked = s.recipeId;
    const tiles = this.recipes().map((r) => {
      const other = s && s.recipeId !== r.id;
      // Still working on another kind: the tile stays off and says what is going on.
      const busy = other && s.waiting;
      // The Cauldron's tiles only pick; its Cook meal button names what is missing.
      const short = !picking && !busy ? this.shortText(r) : '';
      const why = busy ? this.crucibles.busyReason?.(key) ?? '' : short || (other ? `Takes out the ${this.goods(s, recipe)} ${itemName(recipe.output.id).toLowerCase().replace(/ mushroom$/, '')} first.` : '');
      const takes = Object.entries(r.inputs).map(([id, n]) => `${n} ${itemName(id).toLowerCase()}`).join(' + ');
      return pieceTile({ id: r.output.id, count: r.output.count, sub: `${takes} · ${timeText(meltSeconds(r))}`, attrs: `data-${picking ? 'pick' : 'load'}="${escapeHtml(r.id)}"`,
        cls: busy || short ? 'cant' : '', disabled: !!(busy || short), pressed: picking && this.picked === r.id, why });
    }).join('');
    const cook = picking ? this.cookHtml(s) : '';
    const w = this.words, poured = recipe && mouldFor(recipe), moulds = poured === 'ingot' || poured === 'coin';
    const state = !s ? w.load
      : `${s.waiting} ${w.state}, ${s.molten} ${w.done}${s.out ? `, ${s.out} ${itemName(recipe.output.id).toLowerCase()} ready` : ''}.`
        + (poured && (s.molten || s.loose) ? ` ${w.hold} (${Math.round(POUR_MIN * 100)} to ${Math.round(POUR_MAX * 100)}%).` : '');
    const melting = s?.waiting ? `<div class="melt-row"><span class="melt-name">${w.ing} ${escapeHtml(itemName(recipe.output.id).toLowerCase())}</span>
        <div class="research-bar melt-bar" role="progressbar" aria-label="${w.bar}"><i data-melt-bar style="width:${Math.round(s.progress * 100)}%"></i></div>
        <b data-melt-left>${this.leftText(s, recipe)}</b></div>` : '';
    this.el.innerHTML = `<p class="counter-say">${escapeHtml(note ? `${note} ${state}` : state)}</p>
      ${melting}
      ${poured ? `<div class="pour-gauge" aria-label="${w.gauge}"><i class="pour-window" style="left:${POUR_MIN * 80}%;width:${(POUR_MAX - POUR_MIN) * 80}%"></i><i class="pour-level" data-pour-level style="width:0%"></i></div>` : ''}
      <div class="counter-pieces">${tiles}</div>
      ${cook}
      <div class="counter-actions">
        ${moulds ? `<button class="secondary" data-mould="ingot" ${s.mould === 'ingot' ? 'aria-pressed="true"' : ''}>Ingot mould</button>
        <button class="secondary" data-mould="coin" ${s.mould === 'coin' ? 'aria-pressed="true"' : ''}>Coin mould</button>` : ''}
        ${s?.out ? '<button class="primary" data-take>Take</button>' : ''}
        <button class="secondary" data-leave>Leave</button>
      </div>
      ${poured ? `<button class="primary machine-action" data-pour ${this.view.canPour() ? '' : 'disabled'}>${w.verb} (hold)</button>` : ''}`;
  }

  /** Whether this pot picks first and loads on a button: the Cauldron. */
  picks() {
    return this.words.station === 'cauldron';
  }

  /** What the picked meal still needs from the bag, as "1 potato, 2 raw meat", or '' when the bag has it all. */
  missing(recipe) {
    const bag = this.crucibles.bag?.();
    if (!bag) return '';
    return Object.entries(recipe.inputs).filter(([id, n]) => bag.countOf(id) < n)
      .map(([id, n]) => `${n - bag.countOf(id)} ${itemName(id).toLowerCase()}`).join(', ');
  }

  /** Finished ware waiting in the pot: the tray's batches count whole at the solid stations. */
  goods(s, recipe) {
    const solid = this.words.station === 'kiln_oven' || this.words.station === 'dehydrator';
    return s.out + (solid ? s.molten * recipe.output.count + s.loose : 0);
  }

  /** "Need 4 red mushrooms, you have 3" for each input the bag is short of, or '' when it has them all. */
  shortText(recipe) {
    const bag = this.crucibles.bag?.();
    if (!bag) return '';
    const plural = (id, n) => { const name = itemName(id).toLowerCase(); if (language !== 'en') return n === 1 ? name : several(name); return n === 1 || name.endsWith('s') ? name : `${name}s`; };
    return Object.entries(recipe.inputs).filter(([id, n]) => bag.countOf(id) < n)
      .map(([id, n]) => `Need ${n} ${plural(id, n)}, you have ${bag.countOf(id)}`).join('; ');
  }

  /** The Cook meal button under the tiles: disabled until a meal is picked and the bag has what it takes. */
  cookHtml(s) {
    const recipe = this.picked ? RECIPES.find((r) => r.id === this.picked) : null;
    if (!recipe) return '<div class="cook-row"><button class="primary" data-cook disabled>Cook meal</button><small>Pick a meal above.</small></div>';
    const short = this.missing(recipe);
    const busy = s && s.recipeId !== recipe.id;
    const full = s && s.waiting + s.molten >= MAX_BATCHES;
    const why = busy ? 'Finish what is in the pot first.' : full ? 'The pot is full.' : short ? `Missing: ${short}.` : `${itemName(recipe.output.id)}, ${timeText(meltSeconds(recipe))}.`;
    const off = busy || full || !!short;
    return `<div class="cook-row"><button class="primary" data-cook ${off ? 'disabled' : ''}>Cook meal</button><small>${escapeHtml(why)}</small></div>`;
  }

  click(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const key = this.view.key;
    this.said = '';
    if (b.dataset.pick) { this.picked = b.dataset.pick; this.render(); }
    else if ('cook' in b.dataset) {
      const r = this.crucibles.load(key, this.picked, 1);
      this.render(r.ok ? `${r.took ? `Took out ${r.took}. ` : ''}Cooking ${itemName(RECIPES.find((x) => x.id === this.picked).output.id).toLowerCase()}.` : r.reason);
    } else if (b.dataset.load) {
      const r = this.crucibles.load(key, b.dataset.load, MAX_BATCHES);
      this.render(r.ok ? `${r.took ? `Took out ${r.took}. ` : ''}Loaded ${r.batches}.` : r.reason);
    } else if (b.dataset.mould) { this.crucibles.setMould(key, b.dataset.mould); this.render(); }
    else if ('take' in b.dataset) { const n = this.crucibles.take(key); this.render(n ? `Took ${n}.` : 'No room in your bag or a storehouse.'); }
    else if ('leave' in b.dataset) this.onLeave();
  }
}
