/**
 * "Report a problem", in the game's own card (like ui/NamePrompt.js: drawn
 * over whatever is open, not a panel).
 *
 *   askProblem(root, { details, send }) → Promise<boolean>
 *
 * `details` is a line that says what goes with the words. `send(words)` is
 * async and says whether it arrived; if not, the card stays open with the
 * words still in it. Resolves whether a report was sent.
 */
import { MIN_WORDS, MAX_WORDS, cleanWords } from '../net/problem.js';

let kept = ''; // words that were not sent, there when the card opens again

export function askProblem(root, { details = '', send } = {}) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'confirm-backdrop';
    el.innerHTML = `
      <div class="confirm-card name-card" role="dialog" aria-modal="true" aria-labelledby="problem-title">
        <button class="panel-close confirm-close" data-no aria-label="Close">×</button>
        <strong class="confirm-title" id="problem-title">Report a problem</strong>
        <label for="problem-words" class="data-label">What went wrong?</label>
        <textarea id="problem-words" rows="5" maxlength="${MAX_WORDS}" placeholder="What you did, and what happened."></textarea>
        <div class="form-error" id="problem-error" role="alert" aria-live="assertive" hidden></div>
        <div class="export-note" id="problem-details"></div>
        <div class="export-note">Nobody can write back, so leave out your name and email.</div>
        <div class="name-actions"><button class="primary" data-yes>Send</button></div>
      </div>`;
    el.querySelector('#problem-details').textContent = details;
    const box = el.querySelector('#problem-words');
    const err = el.querySelector('#problem-error');
    const yes = el.querySelector('[data-yes]');
    box.value = kept;
    const show = (msg) => { err.textContent = msg || ''; err.hidden = !msg; box.setAttribute('aria-invalid', String(Boolean(msg))); };
    const done = (sent) => {
      kept = sent ? '' : box.value;
      document.removeEventListener('keydown', onKey, true);
      el.remove();
      resolve(sent);
    };
    const submit = async () => {
      if (cleanWords(box.value).length < MIN_WORDS) { show('Write a few words first.'); box.focus(); return; }
      yes.disabled = true;
      yes.textContent = 'Sending…';
      const arrived = await send(box.value);
      if (!el.isConnected) return;
      if (arrived) return void done(true);
      yes.disabled = false;
      yes.textContent = 'Send';
      show('It did not arrive. Your words are still here: try again in a moment.');
    };
    // Every key belongs to the card: the game behind it walks and digs with the same ones.
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); done(false); }
    };
    for (const type of ['keydown', 'keyup', 'keypress']) box.addEventListener(type, (e) => e.stopPropagation());
    box.addEventListener('input', () => show(''));
    yes.addEventListener('click', submit);
    el.querySelector('[data-no]').addEventListener('click', () => done(false));
    el.addEventListener('click', (e) => { if (e.target === el) done(false); });
    document.addEventListener('keydown', onKey, true);
    root.appendChild(el);
    box.focus();
  });
}
