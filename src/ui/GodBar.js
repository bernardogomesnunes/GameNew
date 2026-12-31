import { escapeHtml } from './html.js';

/** END-1: the god's health, in as many parts as he has stages, and a line that says what to do. */
export class GodBar {
  constructor({ root, stages = 3 }) {
    this.el = document.createElement('div');
    this.el.className = 'god-bar';
    this.el.hidden = true;
    this.el.setAttribute('role', 'status');
    this.el.innerHTML = `<b data-name></b><div class="god-parts" aria-hidden="true">${'<span><i></i></span>'.repeat(stages)}</div><p data-say></p>`;
    root.append(this.el);
    this.name = this.el.querySelector('[data-name]');
    this.say = this.el.querySelector('[data-say]');
    this.parts = [...this.el.querySelectorAll('i')];
    this.on = false;
  }

  /** @param left  health, 0 to 1  @param say  what to do now  @param state 'safe' while nothing hurts him, 'open' when every blow lands hard */
  show(name, left, say = '', state = '') {
    if (!this.on) { this.on = true; this.el.hidden = false; }
    const n = this.parts.length, sign = `${name}|${Math.round(left * 300)}|${say}|${state}`;
    if (sign === this.sign) return;
    this.sign = sign;
    this.name.innerHTML = escapeHtml(name);
    this.say.textContent = say;
    this.say.hidden = !say;
    this.el.dataset.state = state;
    // The last stage is the part on the left: the bar runs down from the right.
    this.parts.forEach((part, i) => { part.style.width = `${Math.max(0, Math.min(1, left * n - i)) * 100}%`; });
  }

  hide() { if (!this.on) return; this.on = false; this.el.hidden = true; }
}
