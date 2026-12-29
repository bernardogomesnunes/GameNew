/**
 * The game's own "are you sure?" (backlog batch 2: on iOS, deleting a world
 * and leaving without saving showed the browser's own grey dialog). Drawn
 * in the game's style, over whatever is open — deliberately not a panel
 * (not an `.overlay`), because opening a panel closes the others, and this
 * has to sit on top of the panel that asked.
 *
 *   askConfirm(root, { title, body, ok, cancel, danger, alt }) → Promise<boolean | 'alt'>
 *
 * `alt`, when given, is a second choice beside the first (the time machine:
 * the Past or the Future); choosing it resolves 'alt'.
 * `note`, a line under the body in the game's own voice; `look`, a class for the card (a tablet's stone).
 * Resolves true on the confirm button, false on the cross, a tap outside
 * the card, or Escape. No Cancel button (asked for directly: "Cancel is the
 * cross so we can remove it") — `cancel` is now the cross's label, for
 * screen readers.
 */
export function askConfirm(root, { title, body = '', ok = 'OK', cancel = 'Cancel', danger = false, alt = null, note = '', look = '' } = {}) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'confirm-backdrop';
    el.innerHTML = `
      <div class="confirm-card${look ? ` ${look}` : ''}" role="alertdialog" aria-modal="true">
        <button class="panel-close confirm-close" data-no>×</button>
        <strong class="confirm-title"></strong>
        <p class="confirm-body"></p>${note ? '\n        <p class="confirm-note"></p>' : ''}
        <div class="confirm-actions">
          <button class="primary${danger ? ' danger' : ''}" data-yes></button>${alt ? '\n          <button class="primary" data-alt></button>' : ''}
        </div>
      </div>`;
    // Text, not markup: titles carry world names, which are whatever you typed.
    el.querySelector('.confirm-title').textContent = title;
    el.querySelector('.confirm-body').textContent = body;
    el.querySelector('.confirm-body').hidden = !body;
    if (note) el.querySelector('.confirm-note').textContent = note;
    el.querySelector('[data-no]').setAttribute('aria-label', cancel);
    el.querySelector('[data-yes]').textContent = ok;
    if (alt) el.querySelector('[data-alt]').textContent = alt;

    const done = (answer) => {
      document.removeEventListener('keydown', onKey, true);
      el.remove();
      resolve(answer);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); done(false); }
      if (e.key === 'Enter') { e.stopPropagation(); done(true); }
    };
    el.addEventListener('click', (e) => { if (e.target === el) done(false); });
    el.querySelector('[data-no]').addEventListener('click', () => done(false));
    el.querySelector('[data-yes]').addEventListener('click', () => done(true));
    el.querySelector('[data-alt]')?.addEventListener('click', () => done('alt'));
    document.addEventListener('keydown', onKey, true);
    root.appendChild(el);
    el.querySelector('[data-yes]').focus();
  });
}
