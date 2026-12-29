import { PANELS } from '../config/panels.js';

/**
 * LAUNCH-44: a game controller. Main.js's page asks for this file when the
 * browser says one is connected, so nobody else downloads it.
 *
 * Read once a frame (Game.tick), in one of three ways:
 *
 *   play     in the world: sticks walk and look, buttons do what the mouse and
 *            the keys do, through the same functions
 *   menu     a panel, the title, a question or the list of screens is up: a
 *            highlight moves between the buttons, and A presses one
 *   machine  a crafting table or a mini game close up: a pointer moves over
 *            the picture, and A is the finger
 *
 * Buttons are numbered as in the browsers' "standard" layout (Xbox names).
 */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
export const PAD_HELP = [
  ['Left stick', 'Walk. Press it to run'],
  ['Right stick', 'Look. Press it to fly'],
  ['RT', 'Break, hit, shoot, eat. In a fight, hold it and let go to hit hard'],
  ['LT', 'Place, open, talk. In a fight, hold it to guard with your shield'],
  ['A', 'Jump'],
  ['B', 'Sneak, or dodge in a fight. Puts away what you hold'],
  ['X', 'The action offered above the hotbar, or your special move when it is ready'],
  ['Y', 'Bag'],
  ['LB and RB', 'Hotbar'],
  ['View', 'Every screen: buildings, map, goals'],
  ['Menu', 'Settings'],
  ['Up', 'Change view'],
  ['Left and right', 'Turn what you are placing'],
];

const DEAD = 0.16, PRESSED = 0.5;
const REPEAT_FIRST = 0.38, REPEAT = 0.13;   // seconds a direction is held before it moves again
const POINTER_SPEED = 900;                  // px a second across the picture, at full stick
const SCROLL_SPEED = 1100;
const NO_KEY = ['panel-templates', 'panel-roof', 'panel-clear', 'panel-town']; // screens without a key of their own
const CAN_FOCUS = 'button, input, select, textarea, summary, a[href], [tabindex="0"]';

/** A stick with its resting middle cut out and its rim at 1, finer near the middle. */
export function stick(x = 0, y = 0, curve = 1.3) {
  const mag = Math.min(1, Math.hypot(x, y));
  if (mag < DEAD) return { x: 0, y: 0 };
  const out = Math.pow((mag - DEAD) / (1 - DEAD), curve) / Math.hypot(x, y);
  return { x: x * out, y: y * out };
}

/**
 * Which of `boxes` ({ x, y, w, h }) lies next in a direction from `from`:
 * the nearest ahead, where being off to the side counts double. -1 for none.
 */
export function nextInDirection(from, boxes, dx, dy) {
  const mid = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  const at = mid(from);
  let best = -1, least = Infinity;
  boxes.forEach((b, i) => {
    const m = mid(b);
    // Edge to edge along the way, so a wide button is not far off for being wide.
    const ahead = dx ? (m.x - at.x) * dx : (m.y - at.y) * dy;
    if (ahead < 4) return;
    const gap = dx ? Math.max(0, b.y - (from.y + from.h), from.y - (b.y + b.h)) : Math.max(0, b.x - (from.x + from.w), from.x - (b.x + b.w));
    const aside = Math.abs(dx ? m.y - at.y : m.x - at.x);
    const cost = ahead + gap * 3 + aside * 0.4;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

export class GamepadInput {
  constructor(game, { pads = () => navigator.getGamepads?.() ?? [] } = {}) {
    this.game = game;
    this.pads = pads;
    this.was = [];
    this.held = null;       // the direction held in a menu: { dx, dy, left }
    this.at = null;         // the highlighted element
    this.atBox = null;      // where it last was: a panel redraws its buttons
    this.pointer = null;    // { x, y, el, down } over a close-up
    this.mode = null;
    this.used = false;      // the pad was the last thing used
    window.addEventListener('touchstart', () => this.setUsed(false), { passive: true, capture: true });
    window.addEventListener('mousedown', (e) => { if (e.isTrusted) this.setUsed(false); }, true);
  }

  setUsed(on) {
    if (this.used === on) return;
    this.used = on;
    document.body.classList.toggle('pad', on);
    if (!on) { this.highlight(null); this.hidePointer(); this.closeScreens(); }
    else this.game.ui.setResumeHint(false);
  }

  /** The first controller there is. */
  read() {
    for (const p of this.pads()) if (p?.connected && p.buttons.length >= 10) return p;
    return null;
  }

  update(dt) {
    const pad = this.read();
    if (!pad) {
      if (this.was.length) { this.letGo(); this.was = []; this.setUsed(false); this.game.ui.toast({ kind: 'xp', title: 'Controller disconnected' }); }
      return;
    }
    const now = pad.buttons.map((b) => b.pressed || b.value > PRESSED);
    const hit = (i) => now[i] && !this.was[i], up = (i) => !now[i] && !!this.was[i];
    const left = stick(pad.axes[0], pad.axes[1]), right = stick(pad.axes[2], pad.axes[3], 1.6);
    if (now.some((on, i) => on && !this.was[i]) || left.x || left.y || right.x || right.y) this.setUsed(true);
    const g = this.game;
    const mode = this.layer() ? 'menu' : g.closeUp?.active ? 'machine' : g.isPlaying ? 'play' : 'menu';
    if (mode !== this.mode) {
      this.letGo();
      this.mode = mode;
      // A button still down from before the change does nothing until it is pressed again.
      this.was = now;
      if (mode === 'menu' && this.used) this.first();
      return;
    }
    if (this.used) this[mode]({ dt, now, hit, up, left, right });
    this.was = now;
  }

  /** Drops everything the pad was holding down. */
  letGo() {
    const g = this.game, p = g.player;
    if (this.mode === 'play' && p) {
      p.externalMove.x = p.externalMove.z = 0;
      p.lookInput.x = p.lookInput.y = 0;
      p.stickSprint = false;
      if (this.was[PAD.A]) g.ui.cb.onJumpOrFlyUp(false);
      if (this.was[PAD.B]) g.ui.cb.onFlyDown(false);
      if (this.was[PAD.RT]) { g.dropCharge(); g.setBreaking(false); g.releaseDraw({ cancel: true }); }
      if (this.was[PAD.LT]) { g.setPlacing(false); g.raiseGuard(false); }
    }
    if (this.mode === 'machine') this.hidePointer();
    if (this.mode === 'menu') this.highlight(null);
    this.held = null;
  }

  // ---- in the world ----

  play({ now, hit, up, left, right }) {
    const g = this.game, p = g.player, cb = g.ui.cb;
    if (g.sleeping) { if (hit(PAD.A) || hit(PAD.B)) g.wake(); return; }
    p.externalMove.x = left.x;
    p.externalMove.z = -left.y;
    if (hit(PAD.L3)) p.stickSprint = !p.stickSprint;
    if (!left.x && !left.y) p.stickSprint = false;
    const speed = g.controls.sensitivity ?? 1;
    p.lookInput.x = Math.max(-1, Math.min(1, right.x)) * speed;
    p.lookInput.y = -Math.max(-1, Math.min(1, right.y)) * speed;

    if (hit(PAD.RT)) { if (!g.startDraw()) { g.primaryAction(); g.setBreaking(true); } }
    if (up(PAD.RT)) { g.setBreaking(false); g.releaseDraw(); }
    if (hit(PAD.LT)) { if (g.guardReady()) g.raiseGuard(true); else { g.secondaryAction(); g.setPlacing(true); } }
    if (up(PAD.LT)) { g.setPlacing(false); g.raiseGuard(false); }
    if (hit(PAD.A) || up(PAD.A)) cb.onJumpOrFlyUp(now[PAD.A]);
    if (hit(PAD.B)) {
      if (g.moving) return void g.cancelMove();
      if (g.armed) return void g.clearPending();
    }
    if (hit(PAD.B) || up(PAD.B)) cb.onFlyDown(now[PAD.B]);
    if (hit(PAD.X) && !g.useSpecial()) cb.onAct();
    if (hit(PAD.R3)) p.toggleFly();
    if (hit(PAD.UP)) { if (g.pendingClaimColumn) g.adjustClaimColumnHeight(1); else g.cycleView(); }
    if (hit(PAD.DOWN) && g.pendingClaimColumn) g.adjustClaimColumnHeight(-1);
    if (hit(PAD.LEFT) || hit(PAD.RIGHT)) {
      if (g.moving) g.turnMove(); else if (g.pendingRoof) g.turnRoof(); else if (g.pendingTemplate) g.turnTemplate();
    }
    if (!g.moving && hit(PAD.LB)) g.ui.cycleHotbarByDelta(-1);
    if (!g.moving && hit(PAD.RB)) g.ui.cycleHotbarByDelta(1);
    if (hit(PAD.Y) && g.duilt) g.ui.toggleBag();
    if (hit(PAD.MENU)) g.ui.openPanel('panel-menu');
    if (hit(PAD.VIEW)) this.openScreens();
  }

  // ---- in a menu ----

  /** What is in front, when it is not simply the open panels: a question, or the list of screens. */
  layer() {
    const asks = this.game.uiRoot.querySelectorAll('.confirm-backdrop');
    return asks[asks.length - 1] ?? this.screens ?? null;
  }

  /** Everything the highlight can go to now. */
  choices() {
    const front = this.layer();
    const open = [...this.game.uiRoot.querySelectorAll('.overlay:not([hidden])')];
    // Two panels side by side are one place; the title under Settings is not.
    const panels = open.filter((el) => el.id !== 'blocker');
    const scopes = front ? [front] : panels.length ? panels : open;
    return scopes.flatMap((s) => [...s.querySelectorAll(CAN_FOCUS)])
      .filter((el) => !el.disabled && el.offsetParent && el.getAttribute('aria-hidden') !== 'true' && el.type !== 'file');
  }

  highlight(el) {
    if (this.at && this.at !== el) this.at.classList.remove('pad-at');
    this.at = el;
    if (!el) return;
    el.classList.add('pad-at');
    if (!el.matches('input, textarea')) el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.atBox = box(el);
  }

  /** Where the highlight starts: the big button if there is one, or else the first thing that is not the cross. */
  first() {
    const all = this.choices();
    this.highlight(all.find((el) => el.matches('.kind-card.chosen')) ?? all.find((el) => el.matches('[data-yes], .story-next, .px-big')) ?? all.find((el) => !el.matches('.panel-close, .menu-back, input[type="search"], .panel-search')) ?? all[0] ?? null);
  }

  /** The panel drew itself again: the button now where the highlight was. */
  keep() {
    // The title turned to another page: start there afresh.
    const step = this.game.ui.isHomeOpen() ? this.game.ui.home?.step : null;
    if (step !== this.step) { this.step = step; if (!this.layer()) return this.first(); }
    if (this.at?.isConnected && this.at.offsetParent) return;
    const all = this.choices();
    if (!all.length) return this.highlight(null);
    if (!this.atBox) return this.first();
    const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2], [x, y] = mid(this.atBox);
    let best = all[0], least = Infinity;
    for (const el of all) { const [a, b] = mid(box(el)), d = Math.hypot(a - x, b - y); if (d < least) { least = d; best = el; } }
    this.highlight(best);
  }

  move(dx, dy) {
    const el = this.at;
    if (dx && el?.matches('input[type="range"]')) {
      if (dx > 0) el.stepUp(Math.max(1, Math.round((el.max - el.min) / (el.step || 1) / 20)));
      else el.stepDown(Math.max(1, Math.round((el.max - el.min) / (el.step || 1) / 20)));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const all = this.choices().filter((c) => c !== el);
    if (!el) return this.first();
    const i = nextInDirection(box(el), all.map(box), dx, dy);
    if (i >= 0) this.highlight(all[i]);
    else el.closest('.panel')?.scrollBy(0, dy * 120);
  }

  press() {
    const el = this.at;
    if (!el) return;
    if (el.matches('select')) {
      el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (el.matches('.kind-card.chosen')) document.querySelector('#blocker [data-next]')?.click(); // chosen already: go on
    else if (el.matches('input:not([type="checkbox"]):not([type="range"]), textarea')) el.focus();
    else el.click();
  }

  back() {
    const g = this.game, front = this.layer();
    if (front === this.screens && front) return this.closeScreens();
    if (front) return front.querySelector('[data-no]')?.click();
    if (g.ui.story?.open) return;               // A goes on; Skip is a button of its own
    const inside = [...g.uiRoot.querySelectorAll('.overlay:not([hidden]) [data-menu-back]')].find((b) => b.offsetParent);
    if (inside && !g.ui.isHomeOpen()) return inside.click();
    if (g.ui.isAnyPanelOpen()) return g.ui.closeTopPanel();
    g.uiRoot.querySelector('#blocker [data-back]')?.click();
  }

  menu({ dt, now, hit, left, right }) {
    this.keep();
    let dx = Number(now[PAD.RIGHT]) - Number(now[PAD.LEFT]), dy = Number(now[PAD.DOWN]) - Number(now[PAD.UP]);
    if (!dx && !dy && Math.hypot(left.x, left.y) > 0.45) {
      if (Math.abs(left.x) > Math.abs(left.y)) dx = Math.sign(left.x); else dy = Math.sign(left.y);
    }
    if (dx) dy = 0;
    if (!dx && !dy) this.held = null;
    else if (!this.held || this.held.dx !== dx || this.held.dy !== dy) { this.held = { dx, dy, left: REPEAT_FIRST }; this.move(dx, dy); }
    else if ((this.held.left -= dt) <= 0) { this.held.left = REPEAT; this.move(dx, dy); }

    if (right.y) (this.at?.closest('.panel') ?? this.game.uiRoot.querySelector('.overlay:not([hidden]) .panel'))?.scrollBy(0, right.y * SCROLL_SPEED * dt);
    if (hit(PAD.A)) this.press();
    else if (hit(PAD.B)) this.back();
    else if (hit(PAD.X)) this.lift();
    else if (hit(PAD.LB) || hit(PAD.RB)) this.tab(hit(PAD.RB) ? 1 : -1);
    else if (hit(PAD.Y) || hit(PAD.MENU) || hit(PAD.VIEW)) {
      if (this.screens) this.closeScreens();
      else if (!this.layer() && !this.game.ui.story?.open && this.game.ui.isAnyPanelOpen()) this.game.ui.closeTopPanel();
    }
  }

  /** X on a slot picks its whole stack up; A on another slot puts it there (DuiltUI.wireSlotCarry). */
  lift() {
    const ui = this.game.ui.duiltUI, ref = this.at && ui?.slotRef(this.at);
    if (!ref) return;
    if (ui.carry) this.at.click();
    else ui.liftSlot(ref);
  }

  /** The next tab of the panel you are in. */
  tab(step) {
    const panel = this.at?.closest('.panel');
    const tabs = [...(panel?.querySelectorAll('.tab-row [data-tab]') ?? [])].filter((b) => b.offsetParent);
    if (!tabs.length) return;
    const i = tabs.findIndex((b) => b.classList.contains('active'));
    const next = tabs[(i + step + tabs.length) % tabs.length];
    next.click();
    this.highlight(next);
  }

  // ---- the list of screens (the View button) ----

  openScreens() {
    const g = this.game, sandbox = g.duilt?.sandbox;
    const el = document.createElement('div');
    el.className = 'pad-screens px';
    for (const def of PANELS) {
      if ((!def.key && !NO_KEY.includes(def.id)) || def.id === 'panel-bag' || (def.mode !== 'any' && !g.duilt) || (def.mode === 'survival' && sandbox)) continue;
      const b = document.createElement('button');
      b.className = 'secondary';
      b.textContent = def.title;
      b.addEventListener('click', () => { this.closeScreens(); if (def.prepare === 'claim') g.openClaim(); else g.ui.openPanel(def.id); });
      el.appendChild(b);
    }
    g.uiRoot.appendChild(el);
    this.screens = el;
  }

  closeScreens() {
    this.screens?.remove();
    this.screens = null;
  }

  // ---- close up ----

  hidePointer() {
    if (!this.pointer) return;
    if (this.pointer.down) this.send('pointerup');
    this.pointer.el.remove();
    this.pointer = null;
  }

  send(type) {
    const { x, y } = this.pointer;
    const target = type === 'pointerdown' ? (document.elementFromPoint(x, y) ?? document.body) : (this.pointer.down ?? document.body);
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 77, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
    return target;
  }

  machine({ dt, hit, up, left, right }) {
    if (!this.pointer) {
      const el = document.createElement('div');
      el.className = 'pad-pointer';
      document.body.appendChild(el);
      this.pointer = { x: innerWidth / 2, y: innerHeight / 2, el, down: null };
    }
    const p = this.pointer, dx = left.x || right.x, dy = left.y || right.y;
    if (dx || dy) {
      p.x = Math.max(4, Math.min(innerWidth - 4, p.x + dx * POINTER_SPEED * dt));
      p.y = Math.max(4, Math.min(innerHeight - 4, p.y + dy * POINTER_SPEED * dt));
      if (p.down) this.send('pointermove');
    }
    p.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    p.el.classList.toggle('down', !!p.down);
    if (hit(PAD.A) || hit(PAD.RT)) p.down = this.send('pointerdown');
    if (p.down && (up(PAD.A) || up(PAD.RT))) {
      const pressed = this.send('pointerup');
      const over = document.elementFromPoint(p.x, p.y);
      p.down = null;
      // A press on the bar's own buttons is a click, as it is under a finger.
      const button = pressed.closest?.('button, select, input');
      if (button && button === over?.closest?.('button, select, input')) button.click();
    }
    if (hit(PAD.B)) this.game.endMachine();
  }
}
