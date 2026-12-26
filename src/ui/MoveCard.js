import { pixelIcon } from './pixelIcons.js';
import { atNewAddress, atOldAddress, newName, NEW_ADDRESS } from '../storage/MoveWorlds.js';

const worlds = (n) => (n === 1 ? '1 world' : `${n} worlds`);
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const missed = (failed) => (failed?.length ? ` Not brought: ${failed.map(escapeHtml).join(', ')}.` : '');

/**
 * The note on the worlds screen while the game changes address (LAUNCH-9,
 * storage/MoveWorlds.js). At the old address it offers to take a guest's
 * worlds along; at the new one it says what came.
 */
export class MoveCard {
  constructor(cb, redraw) {
    this.cb = cb;
    this.redraw = redraw;
    this.state = 'offer';   // 'offer' | 'sending' | 'done' | 'failed'
    this.result = null;
  }

  /** What came from the old address, said on the new one. */
  arrived(result) { this.result = result; this.redraw(); }

  html() {
    const name = newName();
    if (atNewAddress()) {
      return this.result ? `<p class="home-move"><span>${this.result.came ? `${worlds(this.result.came)} came from the old address.` : 'No world came from the old address.'}${missed(this.result.failed)}</span></p>` : '';
    }
    if (!atOldAddress()) return '';
    const n = this.cb.guestWorlds?.() ?? 0;
    const open = `<a class="home-link" href="${NEW_ADDRESS}" target="_blank">Open ${name}</a>`;
    if (!n) return `<p class="home-move"><span>Duilt moved to <b>${name}</b>. ${open}</span></p>`;
    if (this.state === 'sending') return `<p class="home-move"><span>Taking ${worlds(n)} to ${name}. Keep both tabs open.</span></p>`;
    if (this.state === 'done') return `<p class="home-move"><span>${worlds(this.result.came)} went to <b>${name}</b>. Play there from now on. A copy stays here.${missed(this.result.failed)} ${open}</span></p>`;
    if (this.state === 'failed') {
      return `<div class="home-move"><span>${name} did not answer. Save a file here, then choose Open world, Bring a worlds file on ${name}.</span>
        <button class="px-btn px-small" data-move-file="1"><span>Save the file</span></button>
        <button class="px-btn px-small px-wood" data-move="1"><span>Try again</span></button></div>`;
    }
    return `<div class="home-move"><span>Duilt moved to <b>${name}</b>. Your ${n === 1 ? 'world' : worlds(n)} can come along.</span>
      <button class="px-btn px-small" data-move="1">${pixelIcon('open', 16)}<span>Take my worlds there</span></button></div>`;
  }

  /** The way in for a worlds file, under the list of worlds. */
  fileHtml() { return atNewAddress() ? '<button class="home-link home-file" data-worlds-file="1">Bring a worlds file</button>' : ''; }

  bind(body) {
    body.querySelector('[data-move]')?.addEventListener('click', () => {
      const sent = this.cb.sendWorlds();   // opens the tab: inside the tap
      this.state = 'sending';
      this.redraw();
      sent.then((result) => { this.result = result; this.state = 'done'; }, () => { this.state = 'failed'; }).then(this.redraw);
    });
    body.querySelector('[data-move-file]')?.addEventListener('click', () => this.cb.saveWorldsFile());
    body.querySelector('[data-worlds-file]')?.addEventListener('click', () => this.cb.openWorldsFile());
  }
}
