import { escapeHtml } from './html.js';

/**
 * AGE-7: how near a sleeping beast is to waking. A row of ten squares that
 * fill with the noise you make, and a line that says what to do.
 */
const SAY = {
  far: 'It is asleep. Walk softly: hold Sneak',
  near: 'Break off a crystal, then let it settle',
  stirs: 'It stirs! Stand still',
};
const SQUARES = 10;

export class LairBar {
  constructor({ root }) {
    this.el = document.createElement('div');
    this.el.className = 'lair-bar';
    this.el.hidden = true;
    this.el.setAttribute('role', 'status');
    this.el.innerHTML = `<p data-say></p><div class="lair-row"><span data-name></span><div class="lair-squares" aria-hidden="true">${'<i></i>'.repeat(SQUARES)}</div></div>`;
    root.append(this.el);
    this.say = this.el.querySelector('[data-say]');
    this.name = this.el.querySelector('[data-name]');
    this.squares = [...this.el.querySelectorAll('i')];
    this.on = false;
  }

  /** @param level  0 to 1  @param state  a key of SAY */
  show(level, state, name) {
    if (!this.on) { this.on = true; this.el.hidden = false; }
    const lit = Math.min(SQUARES, Math.ceil(level * SQUARES - 0.05)), sign = `${lit}${state}${name}`;
    if (sign === this.sign) return;
    this.sign = sign;
    this.say.textContent = SAY[state];
    this.name.innerHTML = escapeHtml(name);
    this.el.dataset.state = state;
    this.squares.forEach((s, i) => { s.classList.toggle('on', i < lit); s.classList.toggle('high', i < lit && i > 6); });
  }

  hide() { if (!this.on) return; this.on = false; this.el.hidden = true; }
}
