import { escapeHtml } from './html.js';
import { FISH_SHAPES, kgText } from '../config/fish.js';
import { GOOD } from '../duilt/Fishing.js';

/** A press shorter than this, that did not slide, is a tap. */
const TAP_MS = 260, SLIDE = 12;

const pictures = new Map();
/** A kind as a small picture, one letter of its drawing to a pixel. */
export function fishPicture(fish) {
  if (pictures.has(fish.id)) return pictures.get(fish.id);
  const rows = FISH_SHAPES[fish.shape], c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = `#${(fish.colours[ch === 'f' ? 'F' : ch] ?? 0x888888).toString(16).padStart(6, '0')}`;
    g.fillRect(x, y, 1, 1);
  }));
  const out = { src: c.toDataURL(), w: c.width, h: c.height };
  pictures.set(fish.id, out);
  return out;
}

/**
 * FISH-1: the bar while you fish. A press anywhere on the picture is your hand
 * on the rod, as the mouse button and Space are: it sets the hook, and held it
 * reels. A slide still turns your head.
 */
export class FishBar {
  constructor({ root, onPress = () => {}, onHold = () => {}, onTap = () => {}, onStop = () => {}, onAgain = () => {} }) {
    this.el = document.createElement('div');
    this.el.className = 'counter-bar fish-bar';
    this.el.hidden = true;
    root.append(this.el);
    this.on = false;
    const mine = (e) => e.target?.closest?.('[data-stop], [data-again]');
    let down = null;
    const press = (e) => {
      if (!this.on || mine(e)) return;
      const at = e.touches?.[0] ?? e;
      if (!down) down = { x: at.clientX ?? 0, y: at.clientY ?? 0, t: performance.now(), ui: e.target?.closest?.('button, #joystick-zone, .touch-btn') };
      onHold(true); onPress();
    };
    const lift = (e) => {
      if (e.touches?.length) return;
      if (this.on) onHold(false);
      const was = down; down = null;
      if (!was || !this.on || was.ui) return;
      const at = e.changedTouches?.[0] ?? e;
      if (performance.now() - was.t < TAP_MS && Math.hypot((at.clientX ?? was.x) - was.x, (at.clientY ?? was.y) - was.y) < SLIDE) onTap();
    };
    for (const type of ['pointerdown', 'touchstart', 'mousedown']) window.addEventListener(type, press, { capture: true, passive: true });
    for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup']) window.addEventListener(type, lift, { capture: true, passive: true });
    window.addEventListener('blur', () => { down = null; if (this.on) onHold(false); });
    window.addEventListener('keydown', (e) => {
      if (!this.on || (e.code !== 'Space' && e.code !== 'Escape')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code === 'Escape') onStop();
      else if (!e.repeat) { onHold(true); onPress(); }
    }, true);
    window.addEventListener('keyup', (e) => { if (e.code === 'Space' && this.on) onHold(false); }, true);
    this.el.addEventListener('click', (e) => {
      if (e.target.closest('[data-stop]')) onStop();
      else if (e.target.closest('[data-again]')) onAgain();
    });
  }

  put(kind, html) {
    this.el.hidden = false;
    this.el.dataset.kind = kind;
    this.el.innerHTML = html;
    this.say = this.el.querySelector('[data-say]');
    this.line = null;
  }

  tell(text) { if (text !== this.line) { this.line = text; this.say.textContent = text; } }

  /** Before the hook is set: one line and a way out. */
  wait() {
    this.on = true;
    this.put('wait', `<p class="counter-say" data-say></p><button class="secondary" data-stop>Reel in</button>`);
  }

  fight(name) {
    this.on = true;
    this.put('fight', `<p class="counter-say" data-say></p>
      <div class="tug-row"><span>${escapeHtml(name)}</span><div class="fish-meter" data-tired><i></i></div></div>
      <div class="tug-row"><span>Line</span><div class="fish-meter" data-tension><b style="left:${GOOD[0] * 100}%;right:${100 - GOOD[1] * 100}%"></b><i></i></div></div>
      <div class="counter-actions"><button class="primary" data-reel>Hold to reel</button></div>`);
    this.tired = this.el.querySelector('[data-tired] i');
    this.tension = this.el.querySelector('[data-tension] i');
  }

  /** In steps of a twentieth, so the bars move a square at a time. */
  update({ tired, tension, move, reeling }) {
    this.tell(move === 'run' ? 'It runs! Let go' : move === 'leap' ? 'It jumps! Let go' : move === 'dive' ? 'It dives! Give it line'
      : move === 'warn' ? 'It turns...' : move === 'sulk' ? 'It sits on the bottom. Reel' : tension > GOOD[1] ? 'The line is tight. Ease off' : reeling ? 'Keep reeling' : 'Hold to reel');
    this.el.classList.toggle('bucking', move === 'run' || move === 'leap' || move === 'dive');
    this.el.classList.toggle('tight', tension > GOOD[1]);
    this.tired.style.width = `${Math.round(tired * 20) * 5}%`;
    this.tension.style.width = `${Math.round(tension * 20) * 5}%`;
  }

  /** The fish in your hand. */
  caught(fish, { kg, first, best, meat }) {
    this.on = false;
    const p = fishPicture(fish), wide = Math.min(8, Math.floor(150 / p.w));
    this.put('caught', `<div class="fish-card"><img src="${p.src}" width="${p.w * wide}" height="${p.h * wide}" alt="">
        <div><h3>${escapeHtml(fish.name)}</h3><p>${escapeHtml(fish.says)}</p></div></div>
      <p class="fish-facts"><b>${kgText(kg)}</b>${first ? '<em>New kind</em>' : best ? '<em>Your heaviest</em>' : ''}<span>${meat} Raw Fish</span></p>
      <div class="counter-actions"><button class="secondary" data-stop>Put the rod down</button><button class="primary" data-again>Cast again</button></div>`);
  }

  lost(text) {
    this.on = false;
    this.put('lost', `<p class="counter-say" data-say></p>
      <div class="counter-actions"><button class="secondary" data-stop>Put the rod down</button><button class="primary" data-again>Cast again</button></div>`);
    this.tell(text);
  }

  hide() { this.on = false; this.el.hidden = true; }
}
