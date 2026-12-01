// Farm and forest panels (and quarry, mine) move their rest bar and time while open.
import { HandWork } from '../src/duilt/HandWork.js';

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
const { DuiltUI } = await import('../src/ui/DuiltUI.js');

const el = () => ({ style: {}, textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } });
const rig = (type) => {
  const hw = new HandWork({ produces: () => ({ wood: 1 }), cycleSeconds: () => 60, staffed: () => false, deliver: () => true });
  const s = { id: 7, type, valid: true, lastPaidAt: Date.now() };
  hw.state.set(s.id, { left: hw.fullRest(s), credit: {} });
  const note = el(), wait = el(), bar = el();
  bar.parentElement = bar;
  const nodes = { '[data-hand-rest]': note, '[data-hand-wait]': wait, '[data-hand-rest-bar]': bar };
  const root = { isConnected: true, querySelector: (q) => nodes[q] ?? null };
  let open = true;
  const ui = { duilt: { handWork: hw }, building: s, panels: { isOpen: () => open }, firingProgress: () => null };
  const st = hw.status(s);
  const shape = `${st.ok}|${st.reason}`;
  const tick = () => DuiltUI.prototype.tickHandWork.call(ui, s, root, shape);
  return { hw, s, note, wait, bar, root, tick, close: () => { open = false; } };
};

for (const type of ['forest', 'farm']) {
  const r = rig(type);
  const total = r.hw.fullRest(r.s);
  ok(`${type}: rest starts at 0% on the bar`, r.hw.restFraction(r.s) === 0);
  ok(`${type}: first tick is ok`, r.tick() === 'ok');
  ok(`${type}: text shows time left`, /^Resting\. \d+:\d\d left\.$/.test(r.note.textContent) && /^Start \d+:\d\d$/.test(r.wait.textContent));
  ok(`${type}: bar at 0%`, r.bar.style.width === '0%');
  r.hw.tick(total / 2);
  r.tick();
  ok(`${type}: after half the rest the bar reads 50% in place`, r.bar.style.width === '50%' && r.bar.attrs['aria-valuenow'] === '50');
  r.hw.tick(total / 4);
  r.tick();
  ok(`${type}: after three quarters the bar reads 75%`, r.bar.style.width === '75%');
  r.hw.tick(total);
  ok(`${type}: when the rest ends the panel is redrawn`, r.tick() === 'redraw');
}
{
  const r = rig('forest');
  r.close();
  ok('closed panel stops the ticker', r.tick() === 'stop');
  const r2 = rig('forest');
  r2.root.isConnected = false;
  ok('a detached panel stops the ticker', r2.tick() === 'stop');
}
{
  const r = rig('forest');
  r.hw.state.delete(r.s.id);
  ok('restFraction is 1 when not resting', r.hw.restFraction(r.s) === 1);
}
{
  const hw = new HandWork({ produces: () => ({ wood: 1 }), cycleSeconds: () => 60, staffed: () => false, deliver: () => true });
  for (const type of ['forest', 'farm', 'quarry', 'mine']) {
    const s = { id: 1, type, valid: true };
    hw.state.set(1, { left: 30, credit: {} });
    const html = DuiltUI.prototype.handWorkHtml.call({ duilt: { handWork: hw }, barHtml: DuiltUI.prototype.barHtml, handCycleHtml: DuiltUI.prototype.handCycleHtml }, s);
    ok(`${type}: resting panel carries a rest bar`, /data-hand-rest-bar/.test(html) && /role="progressbar"/.test(html));
  }
}
{
  // Behind an open panel the world is paused; the rest must still count down there.
  const { readFileSync } = await import('node:fs');
  const game = readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8');
  const block = game.slice(game.indexOf('if (!playing && this.duilt && !this.closeUp?.active && this.ui?.isAnyPanelOpen'));
  ok('Game ticks handWork while a panel is open', /this\.duilt\.handWork\.tick\(dt\)/.test(block.slice(0, 600)));
}
process.exit(f ? 1 : 0);
