import { chooseLanguage, language, LANGUAGES } from '../lang.js';

/**
 * The language, on the main menu and nowhere else (owner, 27 December:
 * "language should be changeable only on the main menu, we can have a language
 * drop showing the selected and the other two options"). Shut, it shows the
 * language in use. Open, it lists the other two. Choosing one loads the page
 * again in it (src/lang.js).
 *
 * The flags are drawn: Windows shows two letters for a flag emoji. Each is on
 * a 24 by 16 grid, as rectangles and lines.
 */
const box = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const FLAGS = {
  // Green and red, two fifths and three, with the shield on the gold sphere where they meet.
  pt: box(0, 0, 24, 16, '#d8232a') + box(0, 0, 10, 16, '#046a38')
    + box(8, 4, 4, 8, '#ffd400') + box(6, 6, 8, 4, '#ffd400') + box(7, 5, 6, 6, '#ffd400')
    + box(8, 5, 4, 5, '#d8232a') + box(9, 10, 2, 1, '#d8232a') + box(9, 6, 2, 3, '#fff') + box(9, 7, 1, 1, '#1c3f94') + box(10, 7, 1, 1, '#1c3f94'),
  es: box(0, 0, 24, 16, '#c60b1e') + box(0, 4, 24, 8, '#ffc400')
    + box(5, 6, 4, 4, '#ad1519') + box(6, 7, 1, 1, '#ffc400') + box(7, 8, 1, 1, '#fff') + box(5, 5, 4, 1, '#8a5a00') + box(3, 6, 1, 4, '#fff') + box(10, 6, 1, 4, '#fff'),
  en: box(0, 0, 24, 16, '#1c2f6e')
    + '<path d="M0 0L24 16M24 0L0 16" stroke="#fff" stroke-width="3.4"/><path d="M0 0L24 16M24 0L0 16" stroke="#c8102e" stroke-width="1.2"/>'
    + box(9, 0, 6, 16, '#fff') + box(0, 5, 24, 6, '#fff') + box(10.5, 0, 3, 16, '#c8102e') + box(0, 6.5, 24, 3, '#c8102e'),
};
export const flag = (id) => `<svg class="lang-flag" viewBox="0 0 24 16" width="30" height="20" shape-rendering="crispEdges" aria-hidden="true">${FLAGS[id]}</svg>`;

export class LanguagePicker {
  constructor(redraw, choose = chooseLanguage) {
    this.redraw = redraw;
    this.choose = choose;
    this.open = false;
  }

  html() {
    const now = LANGUAGES.find((l) => l.id === language);
    const row = (l, attrs) => `<button class="px-btn px-small px-wood" ${attrs}>${flag(l.id)}<span lang="${l.id}">${l.name}</span>`;
    return `
      <div class="home-lang">
        ${row(now, `data-lang-open aria-expanded="${this.open}" aria-label="${`Language: ${now.name}`}"`)}<i class="lang-arrow" aria-hidden="true"></i></button>
        ${this.open ? `<div class="lang-list">${LANGUAGES.filter((l) => l !== now).map((l) => `${row(l, `data-lang="${l.id}"`)}</button>`).join('')}</div>` : ''}
      </div>`;
  }

  bind(root) {
    root.querySelector('[data-lang-open]')?.addEventListener('click', () => {
      this.open = !this.open;
      this.redraw();
      root.querySelector('[data-lang-open]')?.focus();
    });
    for (const b of root.querySelectorAll('[data-lang]')) b.addEventListener('click', () => this.choose(b.dataset.lang));
  }
}
