import { CROPS_BY_KIND } from '../config/crops.js';
import { ITEMS_BY_ID, itemName } from '../config/items.js';
import { itemIcon } from '../config/cubes.js';
import { escapeHtml } from './html.js';

/** The prompt for each step of the farm game. */
const PROMPT = {
  pick: 'Pick a crop to plant.',
  plant: 'Tap the soil to plant.',
  grow: 'Growing...',
  ripe: 'Tap to pick.',
  pull: 'Picking...',
};

/** "5 potatoes", "1 potato": the item's name, singular when n is 1. */
const counted = (id, n) => {
  const name = itemName(id).toLowerCase();
  return `${n} ${n === 1 ? name.replace(/ies$/, 'y').replace(/oes$/, 'o').replace(/([^s])s$/, '$1') : name}`;
};

const restText = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

/** The card for a round that paid nothing: says so, and why, never the bare reason. */
export const refusal = (r) => `Nothing was given. ${r.reason === 'Resting.' ? `The farm is still resting${r.left ? `, ${restText(r.left)} left` : ''}.` : r.reason}`;

/**
 * MINI-3: the buttons over the soil close-up. Chips for the crops sown in
 * the farm, the line saying what to do, one big button that does the same as
 * a tap on the picture, Leave, and at the end the result card.
 */
export class SoilBar {
  constructor({ root, machine, onLeave = () => {} }) {
    this.machine = machine;
    this.onLeave = onLeave;
    this.el = document.createElement('div');
    this.el.className = 'counter-bar machine-bar soil-bar';
    this.el.hidden = true;
    root.append(this.el);
    this.el.addEventListener('click', (e) => this.click(e));
  }

  show() { this.el.hidden = false; this.render(); }
  hide() { this.el.hidden = true; }

  /** Fills the growth bar from the view's clock; called every frame. */
  tick() {
    const fill = this.el.querySelector('[data-soil-grow]');
    if (!fill) return;
    const pct = Math.round(this.machine.view.progress * 1000) / 10;
    fill.firstElementChild.style.width = `${pct}%`;
    fill.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  chip(kind) {
    const crop = CROPS_BY_KIND.get(kind);
    const spec = ITEMS_BY_ID.get(`seeds_${kind}`);
    const m = this.machine;
    const on = m.kind === kind, locked = m.view.phase !== 'idle';
    return `<button class="counter-piece soil-chip" data-crop="${escapeHtml(kind)}" ${on ? 'aria-pressed="true"' : ''} ${locked && !on ? 'disabled' : ''}>${itemIcon(spec, { size: 22 }) ?? ''}<span>${escapeHtml(crop?.name ?? kind)}</span></button>`;
  }

  render() {
    if (this.el.hidden) return;
    const m = this.machine, step = m.step;
    if (step === 'result') {
      const r = m.result;
      const say = r.ok
        ? `${Object.entries(r.made).map(([id, n]) => counted(id, n)).join(' and ')}. The farm rests ${restText(r.left)}.`
        : refusal(r);
      this.el.innerHTML = `<p class="counter-say" data-soil-say>${escapeHtml(say)}</p>
        <div class="counter-actions"><button class="primary" data-leave>Leave</button></div>`;
      return;
    }
    const act = step === 'plant' ? 'Plant' : step === 'ripe' ? 'Pick' : null;
    this.el.innerHTML = `<p class="counter-say" data-soil-say>${escapeHtml(PROMPT[step])}</p>
      ${step === 'grow' || step === 'ripe' ? '<div class="research-bar soil-grow" data-soil-grow role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Growth"><i></i></div>' : ''}
      <div class="counter-pieces soil-chips">${m.sown.map((k) => this.chip(k)).join('')}</div>
      <div class="counter-actions">
        <button class="secondary" data-leave>Leave</button>
      </div>
      <button class="primary machine-action" data-act ${act ? '' : 'disabled'}>${act ?? (step === 'pick' ? 'Plant' : 'Wait')}</button>`;
    this.tick();
  }

  click(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.crop) this.machine.choose(b.dataset.crop);
    else if ('act' in b.dataset) this.machine.act();
    else if ('leave' in b.dataset) this.onLeave();
  }
}
