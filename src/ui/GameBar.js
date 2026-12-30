import { ITEMS_BY_ID, itemName } from '../config/items.js';
import { itemIcon } from '../config/cubes.js';
import { glyphSvg } from '../config/glyphs.js';
import { escapeHtml } from './html.js';

/** 3:05 for 185 seconds. */
export const restText = (n) => `${Math.floor(n / 60)}:${String(Math.round(n) % 60).padStart(2, '0')}`;

/** "Nothing was given. Resting." with "4:30 left." when `left` is set; the one refusal form. */
export const refusalText = (reason, left = 0) => `Nothing was given. ${reason}${left ? ` ${restText(left)} left.` : ''}`;

/**
 * MINI-11: the one bottom bar of every building game. Rows, top to bottom:
 * hint, progress bar with the made chips, the tool tray (only when the
 * module has a tool), then Leave on the left and the action on the right,
 * both 56 px tall. A result card replaces the first three rows and leaves
 * Leave alone. `render(model)` draws; clicks call `onLeave`, `onAct`,
 * `onPick(i)`.
 *
 * model = { hint, progress 0..1, made { item: n }, tool: { slots, selected } | null,
 *           verb, actOff, result: { ok, made, left, tool, reason } | null }
 * A result with `say` (the fair) shows that line, its chips, a `note`, and a
 * Play again button beside Leave (`onAgain`).
 */
export class GameBar {
  constructor({ root, onLeave = () => {}, onAct = () => {}, onPick = () => {}, onHold = () => {}, onAgain = () => {} }) {
    Object.assign(this, { onLeave, onAct, onPick, onHold, onAgain });
    this.pressing = false;
    this.el = document.createElement('div');
    this.el.className = 'counter-bar machine-bar tree-bar game-bar';
    this.el.hidden = true;
    root.append(this.el);
    this.el.addEventListener('click', (e) => this.click(e));
    // A hold on the action button (the prayer's last step): down starts it, any release ends it.
    this.el.addEventListener('pointerdown', (e) => {
      if (!e.target.closest?.('[data-act]:not([disabled])')) return;
      this.pressing = true;
      this.onHold(true);
    });
    const release = () => { if (!this.pressing) return; this.pressing = false; this.onHold(false); };
    for (const type of ['pointerup', 'pointercancel']) globalThis.addEventListener?.(type, release);
    this.model = null;
    this.key = '';
  }

  show(model) { this.el.hidden = false; this.render(model); }
  hide() { this.el.hidden = true; this.el.replaceChildren(); this.key = ''; }

  /** Height in pixels the bar takes now: the `barPx` the camera framing needs. */
  /** Pixels of the screen the bar takes from below: its own height and the gap under it. */
  get height() {
    if (this.el.hidden) return 0;
    const r = this.el.getBoundingClientRect();
    return Math.ceil(Math.max(r.height, (globalThis.innerHeight ?? 0) - r.top));
  }

  chips(made) {
    const parts = Object.entries(made ?? {}).filter(([, n]) => n > 0);
    if (!parts.length) return '<span class="game-chip game-none">nothing yet</span>';
    return parts.map(([id, n]) => `<span class="game-chip" data-made="${escapeHtml(id)}">${n} ${escapeHtml(itemName(id))}</span>`).join('');
  }

  slot(s, i, on) {
    const spec = s && ITEMS_BY_ID.get(s.id);
    const name = spec ? itemName(s.id) : 'Bare hands';
    const wear = spec?.durability ? Math.max(0, 1 - (s.wear ?? 0) / spec.durability) : null;
    const pic = spec ? (itemIcon(spec, { size: 26 }) ?? glyphSvg(spec.glyph, { size: 18, color: spec.color })) : '';
    return `<button class="counter-piece tree-slot" data-slot="${i}" ${on ? 'aria-pressed="true"' : ''} aria-label="${escapeHtml(name)}" title="${escapeHtml(name)}">
      <span class="tree-key">${i + 1}</span>${pic}${wear != null ? `<span class="tree-wear"><i style="width:${Math.round(wear * 100)}%"></i></span>` : ''}</button>`;
  }

  /** The result card's tool line: "Stone Pickaxe: 12 wear left" or "Stone Pickaxe broke". */
  toolLine(r) {
    if (!r.toolId) return '';
    if (r.tool === 'worn') return `${itemName(r.toolId)} broke.`;
    return r.wearLeft != null ? `${itemName(r.toolId)}: ${r.wearLeft} wear left.` : '';
  }

  render(model) {
    if (this.el.hidden) return;
    this.model = model;
    const r = model.result;
    if (r) {
      if (r.ok && r.say) {
        this.el.innerHTML = `<p class="counter-say" data-say>${escapeHtml(r.say)}</p>${Object.keys(r.made ?? {}).length ? `<div class="game-chips" data-chips>${this.chips(r.made)}</div>` : ''}
          ${r.note ? `<p class="tree-left" data-note>${escapeHtml(r.note)}</p>` : ''}
          <div class="counter-actions tree-actions"><button class="secondary" data-leave>Leave</button><button class="primary" data-again>Play again</button></div>`;
        return;
      }
      const say = r.ok
        ? `<p class="counter-say" data-say>You made</p><div class="game-chips" data-chips>${this.chips(r.made)}</div>
           <p class="tree-left" data-rest>Rests ${restText(r.left)}</p>${this.toolLine(r) ? `<p class="tree-left" data-tool>${escapeHtml(this.toolLine(r))}</p>` : ''}`
        : `<p class="counter-say" data-say>${escapeHtml(refusalText(r.reason, r.left))}</p>`;
      this.el.innerHTML = `${say}<div class="counter-actions"><button class="primary" data-leave>Leave</button></div>`;
      return;
    }
    const pct = Math.round(Math.max(0, Math.min(1, model.progress ?? 0)) * 100);
    const tray = model.tool ? `<div class="tree-tray" data-tray>${model.tool.slots.map((s, i) => this.slot(s, i, i === model.tool.selected)).join('')}</div>` : '';
    this.el.innerHTML = `<p class="counter-say" data-say>${escapeHtml(model.hint ?? '')}</p>
      <div class="research-bar" data-progress><i style="width:${pct}%"></i></div>
      <div class="game-chips" data-chips>${this.chips(model.made)}</div>${tray}
      <div class="counter-actions tree-actions">
        <button class="secondary" data-leave>Leave</button>
        <button class="primary" data-act ${model.actOff ? 'disabled' : ''}>${escapeHtml(model.verb ?? 'Go')}</button>
      </div>`;
  }

  /** Draws the eye to the hint when a tap did nothing. */
  flash() {
    const say = this.el.querySelector('[data-say]');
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
    if (b.dataset.slot != null) this.onPick(Number(b.dataset.slot));
    else if ('act' in b.dataset) this.onAct();
    else if ('again' in b.dataset) this.onAgain();
    else if ('leave' in b.dataset) this.onLeave();
  }
}
