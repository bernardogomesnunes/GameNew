/**
 * LAUNCH-43: two fingers make a menu bigger.
 *
 * The page itself never zooms: a zoomed page would push the play buttons off
 * the screen after the menu closed. Instead the inside of the open panel grows
 * up to twice its size. Its width stays, so lines wrap and nothing has to be
 * dragged sideways. The heading and the cross keep their size. Closing the
 * panel puts it back.
 */
export const ZOOM_MOST = 2;

export const zoomBetween = (from, start, now) => {
  const z = Math.min(ZOOM_MOST, Math.max(1, from * (now / Math.max(1, start))));
  return z < 1.04 ? 1 : Math.round(z * 50) / 50;
};
const apart = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

export function bindMenuZoom(root, panels) {
  let pinch = null;
  const set = (panel, z) => { panel.style.setProperty('--menu-zoom', z); panel.classList.toggle('zoomed', z > 1); };

  root.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2) { pinch = null; return; }
    const panel = e.target.closest?.('.overlay > .panel');
    if (!panel) return;
    pinch = { panel, start: apart(e.touches), from: Number(panel.style.getPropertyValue('--menu-zoom')) || 1 };
  }, { passive: true });
  root.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const panel = pinch.panel, was = Number(panel.style.getPropertyValue('--menu-zoom')) || 1;
    const now = zoomBetween(pinch.from, pinch.start, apart(e.touches));
    if (now === was) return;
    // What is in the middle of the panel stays there.
    const mid = (panel.scrollTop + panel.clientHeight / 2) / Math.max(1, panel.scrollHeight);
    set(panel, now);
    panel.scrollTop = mid * panel.scrollHeight - panel.clientHeight / 2;
  }, { passive: false });
  const end = () => { pinch = null; };
  root.addEventListener('touchend', end, { passive: true });
  root.addEventListener('touchcancel', end, { passive: true });
  panels.onClose((id) => {
    const panel = panels.el(id)?.querySelector(':scope > .panel');
    if (panel?.classList.contains('zoomed')) set(panel, 1);
  });
}

let oldRects = null;
/**
 * Where an element is on the screen. Older Safari answers in the zoomed
 * panel's own units, so there the numbers are multiplied back.
 */
export function rectOf(el) {
  const r = el.getBoundingClientRect(), panel = el.closest?.('.panel.zoomed');
  if (!panel || el === panel || el.closest('.panel-head')) return r;
  if (oldRects === null) {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;width:10px;height:10px;zoom:2;visibility:hidden';
    document.body.appendChild(probe);
    oldRects = probe.getBoundingClientRect().width < 15;
    probe.remove();
  }
  if (!oldRects) return r;
  const z = Number(panel.style.getPropertyValue('--menu-zoom')) || 1;
  return new DOMRect(r.x * z, r.y * z, r.width * z, r.height * z);
}
