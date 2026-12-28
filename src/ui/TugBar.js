import { escapeHtml } from './html.js';

/**
 * PAST-1: the bar while a dinosaur is on your rope. Two rows, how tired it is
 * and how worn the rope is, over Let go and a Pull button you hold. A finger
 * held anywhere on the picture, the mouse button or Space pulls as well.
 */
export class TugBar {
  constructor({ root, onPull = () => {}, onLetGo = () => {} }) {
    this.el = document.createElement('div');
    this.el.className = 'counter-bar tug-bar';
    this.el.hidden = true;
    root.append(this.el);
    this.on = false;
    const pull = (v) => { if (this.on) onPull(v); };
    const mine = (e) => e.target?.closest?.('[data-let-go]');
    for (const type of ['pointerdown', 'touchstart', 'mousedown']) window.addEventListener(type, (e) => { if (!mine(e)) pull(true); }, { capture: true, passive: true });
    for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup', 'blur']) {
      window.addEventListener(type, (e) => { if (!e.touches?.length) pull(false); }, { capture: true, passive: true });
    }
    window.addEventListener('keydown', (e) => {
      if (!this.on || (e.code !== 'Space' && e.code !== 'Escape')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code === 'Escape') onLetGo(); else pull(true);
    }, true);
    window.addEventListener('keyup', (e) => { if (e.code === 'Space') pull(false); }, true);
    this.el.addEventListener('click', (e) => { if (mine(e)) onLetGo(); });
  }

  show(name) {
    this.on = true;
    this.el.hidden = false;
    this.el.innerHTML = `<p class="counter-say" data-say></p>
      <div class="tug-row"><span>${escapeHtml(name)}</span><div class="research-bar" data-tired><i></i></div></div>
      <div class="tug-row"><span>Rope</span><div class="research-bar" data-strain><i></i></div></div>
      <div class="counter-actions tree-actions">
        <button class="secondary" data-let-go>Let go</button>
        <button class="primary" data-pull>Hold to pull</button>
      </div>`;
    this.say = this.el.querySelector('[data-say]');
    this.tired = this.el.querySelector('[data-tired] i');
    this.strain = this.el.querySelector('[data-strain] i');
    this.line = null;
    this.update({ tired: 0, strain: 0, bucking: false, pulling: false });
  }

  update({ tired, strain, bucking, pulling }) {
    const line = bucking ? 'It bucks! Ease off' : pulling ? 'Keep pulling' : 'It is calm. Hold to pull';
    if (line !== this.line) { this.line = line; this.say.textContent = line; }
    this.el.classList.toggle('bucking', bucking);
    this.tired.style.width = `${Math.round(tired * 100)}%`;
    this.strain.style.width = `${Math.round(strain * 100)}%`;
  }

  hide() { this.on = false; this.el.hidden = true; }
}
