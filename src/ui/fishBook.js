import { escapeHtml } from './html.js';
import { ALL_FISH, FISH, FISH_BY_ID, FISH_REWARDS, FISH_SHAPES, GIANTS, WATERS, giantChance, kgText } from '../config/fish.js';
import { itemName } from '../config/items.js';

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

/** Where and when a kind bites, for the page of one you have not caught. */
function clue(fish) {
  const place = fish.where.includes('any') ? 'Any water' : fish.where.map((w) => WATERS[w]).join(', ');
  const when = fish.giant ? 'It takes only a Bone Hook' : fish.when === 'night' ? 'At night' : fish.when === 'rain' ? 'In the rain' : 'Day and night';
  return `${place}. ${when}.`;
}

/**
 * FISH-2: the fish book, a page of the Goals panel. Every kind by its shape,
 * dark until it is caught. Tap one for its weight, or for where it bites.
 */
export function renderFishBook(tab, list, d) {
  if (!tab || !list) return;
  tab.hidden = !d || d.sandbox;
  if (tab.hidden) return;
  const have = d.fish.kinds, next = FISH_REWARDS[d.fish.paid], pct = Math.round((have.size / ALL_FISH.length) * 100);
  const page = (kinds) => `<div class="fish-page">${kinds.map((f) => {
    const p = fishPicture(f), px = f.giant ? 6 : 5;
    return `<button class="${have.has(f.id) ? 'have' : ''}${f.giant ? ' giant' : ''}" data-fish="${f.id}"><img src="${p.src}" width="${p.w * px}" height="${p.h * px}" alt=""><span>${have.has(f.id) ? escapeHtml(f.name) : '?'}</span></button>`;
  }).join('')}</div>`;
  list.innerHTML = `
    <div class="book-head">
      <strong>${have.size} of ${ALL_FISH.length} kinds</strong>
      <div class="book-bar"><span style="width:${pct}%"></span></div>
      <p class="dim">${!next ? 'Every fish there is. The water has no secrets left.' : next.item ? `At ${next.at} kinds: +${next.coins} coins and ${next.item[1]} ${escapeHtml(itemName(next.item[0]))}.` : `At ${next.at} kinds: +${next.coins} coins.`}</p>
    </div>
    <div class="book-detail" data-fish-detail hidden></div>
    <div class="book-group"><div class="book-group-head"><span>Fish</span><span>${FISH.filter((f) => have.has(f.id)).length} / ${FISH.length}</span></div>${page(FISH)}</div>
    <div class="book-group"><div class="book-group-head"><span>Giants</span><span>${GIANTS.filter((f) => have.has(f.id)).length} / ${GIANTS.length}</span></div>${page(GIANTS)}</div>`;
  const detail = list.querySelector('[data-fish-detail]');
  list.querySelectorAll('[data-fish]').forEach((b) => b.addEventListener('click', () => {
    const f = FISH_BY_ID.get(b.dataset.fish), mine = have.get(f.id);
    const near = f.giant && !mine ? Math.round(giantChance(d.fish.since.get(f.id) ?? 0) * 100) : 0;
    detail.hidden = false;
    detail.innerHTML = mine
      ? `<strong>${escapeHtml(f.name)}</strong><p>${escapeHtml(f.says)}</p><p>Caught: ${mine.n}. Heaviest: ${kgText(mine.kg)}. ${escapeHtml(clue(f))}</p>`
      : `<strong>Not caught yet</strong><p>${escapeHtml(clue(f))}</p>${near ? `<p>Your next cast there has a ${near}% chance.</p>` : ''}`;
    detail.scrollIntoView?.({ block: 'nearest' });
  }));
}
