import { escapeHtml } from './html.js';
import { RUNES, RUNES_BY_ID, lookOf } from '../config/deepFloors.js';

/** END-3: the two cards of the floors under the library, cut in stone: the way down, and the runes of a guardian. */

/** A rune's sign in pixels. */
export const signSvg = (r) => `<svg class="rune-sign" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true">${r.sign.map((line, y) => [...line].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')).join('')).join('')}</svg>`;

/** What you have of each: small signs, and a dot for every one of a kind. */
const runesHtml = (runes) => {
  const have = RUNES.filter((r) => runes[r.id] > 0);
  return have.length ? `<div class="rune-row">${have.map((r) => `<span class="rune-have" title="${escapeHtml(r.name)}">${signSvg(r)}<b>${runes[r.id]}</b></span>`).join('')}</div>` : '';
};

function card(root, html, { onKey, wire }) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'confirm-backdrop';
    el.innerHTML = html;
    const done = (answer) => { document.removeEventListener('keydown', key, true); el.remove(); resolve(answer); };
    const key = (e) => { const a = onKey(e.key); if (a !== undefined) { e.stopPropagation(); e.preventDefault(); done(a); } };
    wire(el, done);
    document.addEventListener('keydown', key, true);
    root.appendChild(el);
    el.querySelector('[data-first]')?.focus();
  });
}

/** Down to floor `n`? Resolves true or false. `cleared` is how many you have behind you. */
export function askFloor(root, { n, runes, cleared }) {
  const look = lookOf(n);
  return card(root, `
    <div class="confirm-card tablet floor-card" role="alertdialog" aria-modal="true">
      <button class="panel-close confirm-close" data-no aria-label="Not now">×</button>
      <strong class="confirm-title">${escapeHtml(`Floor ${n}`)}</strong>
      <p class="confirm-body">${escapeHtml(look.name)}</p>
      <p class="confirm-note">${cleared ? 'The rooms are new every time. At the end a guardian holds a rune.' : 'Rooms that change every time, and at the end a guardian that holds a rune. If you fall, you wake up here and lose nothing.'}</p>
      ${runesHtml(runes)}
      <div class="confirm-actions"><button class="primary" data-yes data-first>Go down</button></div>
    </div>`, {
    onKey: (k) => (k === 'Escape' ? false : k === 'Enter' ? true : undefined),
    wire: (el, done) => {
      el.addEventListener('click', (e) => { if (e.target === el) done(false); });
      el.querySelector('[data-no]').addEventListener('click', () => done(false));
      el.querySelector('[data-yes]').addEventListener('click', () => done(true));
    },
  });
}

/** One of three runes. Resolves its id, or null when you want to think about it: it is asked again. */
export function askRune(root, { offer, runes }) {
  const list = offer.map((id) => RUNES_BY_ID.get(id));
  return card(root, `
    <div class="confirm-card tablet rune-card" role="dialog" aria-modal="true">
      <button class="panel-close confirm-close" data-no aria-label="Later">×</button>
      <strong class="confirm-title">Choose a rune</strong>
      <p class="confirm-body">It stays with you, wherever you go.</p>
      <div class="rune-choice">${list.map((r, i) => `
        <button class="rune-pick" data-rune="${r.id}" ${i ? '' : 'data-first'}>${signSvg(r)}<b>${escapeHtml(r.name)}</b><span>${escapeHtml(r.text)}</span><i aria-hidden="true">${'<em class="on"></em>'.repeat(runes[r.id] ?? 0)}${'<em></em>'.repeat(r.most - (runes[r.id] ?? 0))}</i></button>`).join('')}
      </div>
    </div>`, {
    onKey: (k) => (k === 'Escape' ? null : /^[123]$/.test(k) && list[k - 1] ? list[k - 1].id : undefined),
    wire: (el, done) => {
      el.querySelector('[data-no]').addEventListener('click', () => done(null));
      for (const b of el.querySelectorAll('[data-rune]')) b.addEventListener('click', () => done(b.dataset.rune));
    },
  });
}

