import { ITEMS_BY_ID, itemName } from '../config/items.js';
import { itemIcon } from '../config/cubes.js';
import { glyphSvg } from '../config/glyphs.js';
import { escapeHtml } from './html.js';

const restText = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

/** "10 oak logs", "1 oak log": the item's name (singular), plural unless n is 1. */
const counted = (id, n) => `${n} ${itemName(id).toLowerCase()}${n === 1 ? '' : 's'}`;

/**
 * MINI-5: the buttons over the tree close-up. The prompt, the hotbar tray
 * (9 slots, the selected one marked), then one bottom row of two buttons of
 * the same height: Leave on the left and Chop on the right, which does what a
 * tap on a log does. At the end the result card has Leave alone.
 */
export class TreeBar {
  constructor({ root, machine, onLeave = () => {} }) {
    this.machine = machine;
    this.onLeave = onLeave;
    this.el = document.createElement('div');
    this.el.className = 'counter-bar machine-bar tree-bar';
    this.el.hidden = true;
    root.append(this.el);
    this.el.addEventListener('click', (e) => this.click(e));
    this.flashTimer = 0;
  }

  show() { this.el.hidden = false; this.render(); }
  hide() { this.el.hidden = true; clearTimeout(this.flashTimer); }

  slot(s, i, on) {
    const spec = s && ITEMS_BY_ID.get(s.id);
    const name = spec ? itemName(s.id) : 'Bare hands';
    const wear = spec?.durability ? Math.max(0, 1 - (s.wear ?? 0) / spec.durability) : null;
    const pic = spec ? (itemIcon(spec, { size: 26 }) ?? glyphSvg(spec.glyph, { size: 18, color: spec.color })) : '';
    return `<button class="counter-piece tree-slot" data-slot="${i}" ${on ? 'aria-pressed="true"' : ''} aria-label="${escapeHtml(name)}" title="${escapeHtml(name)}">
      <span class="tree-key">${i + 1}</span>${pic}${wear != null ? `<span class="tree-wear"><i style="width:${Math.round(wear * 100)}%"></i></span>` : ''}</button>`;
  }

  render() {
    if (this.el.hidden) return;
    const m = this.machine, step = m.step;
    if (step === 'result') {
      const r = m.result;
      const say = r.ok
        ? `${Object.entries(r.made).map(([id, n]) => counted(id, n)).join(' and ')}. The forest rests ${restText(r.left)}.${r.broke ? ' Your axe broke.' : ''}`
        : `Nothing was given. ${r.reason === 'Resting.' ? `The forest is still resting${r.left ? `, ${restText(r.left)} left` : ''}.` : r.reason}`;
      this.el.innerHTML = `<p class="counter-say" data-tree-say>${escapeHtml(say)}</p>
        <div class="counter-actions"><button class="primary" data-leave>Leave</button></div>`;
      return;
    }
    const sel = m.selected();
    const say = step === 'wait' ? 'The last log falls...' : m.hasAxe ? 'Chop the lit log.' : 'Select your axe to chop.';
    const n = m.left;
    this.el.innerHTML = `<p class="counter-say" data-tree-say>${escapeHtml(say)}</p>
      <p class="tree-left" data-tree-left>${n} ${n === 1 ? 'log' : 'logs'} left</p>
      <div class="tree-tray" data-tray>${m.slots().map((s, i) => this.slot(s, i, i === sel)).join('')}</div>
      <div class="counter-actions tree-actions">
        <button class="secondary" data-leave>Leave</button>
        <button class="primary" data-act ${step === 'chop' ? '' : 'disabled'}>${step === 'chop' ? 'Chop' : 'Wait'}</button>
      </div>`;
  }

  /** Draws the eye to the prompt when a tap did nothing for want of an axe. */
  flash() {
    const say = this.el.querySelector('[data-tree-say]');
    if (!say) return;
    say.classList.remove('flash');
    void say.offsetWidth;
    say.classList.add('flash');
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => say.classList.remove('flash'), 900);
  }

  click(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.slot != null) this.machine.pick(Number(b.dataset.slot));
    else if ('act' in b.dataset) this.machine.act();
    else if ('leave' in b.dataset) this.onLeave();
  }
}
