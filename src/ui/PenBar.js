import { itemName } from '../config/items.js';
import { escapeHtml } from './html.js';
import { PEN_TASKS } from '../render/PenView.js';

const restText = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

/** "2 eggs", "1 milk": the item's name, plural when n is above 1 (milk and wool stay as they are). */
const counted = (id, n) => {
  const name = itemName(id).toLowerCase();
  return `${n} ${n === 1 || /^(milk|wool|hide|raw meat)$/.test(name) ? name : `${name}s`}`;
};
export const madeText = (made) => {
  const parts = Object.entries(made).map(([id, n]) => counted(id, n));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? '';
};

/** The card for a round that paid nothing: says so, and why, with the rest time. */
export const penRefusal = (r) => `Nothing was given. ${r.reason === 'Resting.' ? `The pen is still resting${r.left ? `, ${restText(r.left)} left` : ''}.` : r.reason}`;

/**
 * MINI-10: the buttons over the pen close-up. The line saying what to do, what
 * is made so far (live), the milking bar, one chip per animal kind in the pen
 * (a tap does its task; the cow chip is held), then one bottom row of two
 * buttons of the same height: Leave on the left, Take on the right. At the end
 * the result card has Leave alone.
 */
export class PenBar {
  constructor({ root, machine, onLeave = () => {} }) {
    this.machine = machine;
    this.onLeave = onLeave;
    this.el = document.createElement('div');
    this.el.className = 'counter-bar machine-bar pen-bar';
    this.el.hidden = true;
    root.append(this.el);
    this.el.addEventListener('click', (e) => this.click(e));
    // A hold: the cow chip is pressed and kept down, like a hand on the cow.
    this.el.addEventListener('pointerdown', (e) => { const k = e.target.closest?.('[data-hold]')?.dataset.hold; if (k) this.machine.press(k); });
    const up = () => this.machine.release();
    this.el.addEventListener('pointerup', up);
    this.el.addEventListener('pointercancel', up);
    this.el.addEventListener('pointerleave', up);
  }

  show() { this.el.hidden = false; this.render(); }
  hide() { this.el.hidden = true; }

  /** Fills the milking bar from the view's clock; called every frame. */
  tick() {
    const fill = this.el.querySelector('[data-pen-hold]');
    if (!fill) return;
    const pct = Math.round(this.machine.view.progress * 1000) / 10;
    fill.firstElementChild.style.width = `${pct}%`;
    fill.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  chip(kind) {
    const t = PEN_TASKS[kind], done = this.machine.view.animals.get(kind)?.done;
    return `<button class="counter-piece pen-chip" ${t.hold ? `data-hold="${kind}"` : `data-task="${kind}"`} ${done ? 'aria-pressed="true" disabled' : ''}><span>${escapeHtml(done ? `${t.label} done` : t.hold ? `${t.label} (hold)` : t.label)}</span></button>`;
  }

  render() {
    if (this.el.hidden) return;
    const m = this.machine;
    if (m.result) {
      const r = m.result;
      const say = r.ok ? `${madeText(r.made)}. The pen rests ${restText(r.left)}.` : penRefusal(r);
      this.el.innerHTML = `<p class="counter-say" data-pen-say>${escapeHtml(say)}</p>
        <div class="counter-actions"><button class="primary" data-leave>Leave</button></div>`;
      return;
    }
    const made = madeText(m.made), n = m.view.doneKinds.length;
    const say = n === m.view.kinds.length ? 'All done. Take what you made.' : n ? 'Take now, or tend the rest.' : 'Tap an animal to tend it.';
    this.el.innerHTML = `<p class="counter-say" data-pen-say>${escapeHtml(say)}</p>
      <p class="pen-made" data-pen-made>${made ? `Made: ${escapeHtml(made)}` : 'Made: nothing yet'}</p>
      ${m.view.kinds.includes('cow') ? '<div class="research-bar pen-hold" data-pen-hold role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Milking"><i></i></div>' : ''}
      <div class="counter-pieces pen-chips">${m.view.kinds.map((k) => this.chip(k)).join('')}</div>
      <div class="counter-actions pen-actions">
        <button class="secondary" data-leave>Leave</button>
        <button class="primary" data-act ${n ? '' : 'disabled'}>Take</button>
      </div>`;
    this.tick();
  }

  click(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.task) this.machine.press(b.dataset.task);
    else if ('act' in b.dataset) this.machine.take();
    else if ('leave' in b.dataset) this.onLeave();
  }
}
