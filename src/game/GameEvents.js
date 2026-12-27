import { itemName } from '../config/items.js';

/** LAUNCH-39: showing the Ages' events (config/ageEvents.js) and the rain. Bound to Game, as the other files here. */

/** Home is this near your settlement's middle, past its edge. */
const HOME_PAST = 24;

/** Each frame: the rain, and whether this Age's event is due. */
export function tickAgeEvents(dt, playing) {
  const d = this.duilt, p = this.player?.position;
  if (!p) return;
  const ev = d?.ageEvents;
  if (playing) ev?.tick(dt);
  const raining = (ev?.rain ?? 0) > 0 ? 1 : 0;
  if (raining || this.rainView.level > 0) {
    const eye = this.camera.position;
    const roofed = (this.world.surfaceHeight?.(Math.floor(eye.x), Math.floor(eye.z)) ?? 0) > eye.y;
    this.rainView.update(dt, eye, raining, roofed);
    this.dayCycle.storm = this.rainView.level;
    if (raining && ev.thunder && playing) {
      this.untilThunder = (this.untilThunder ?? 6) - dt;
      if (this.untilThunder <= 0) { this.untilThunder = 12 + Math.random() * 14; this.sound?.play?.('boom', { rate: 0.45, gain: 0.8, jitter: 0.1 }); }
    }
  }
  if (!playing || !d || d.sandbox || this.eventOpen) return;
  this.sinceEventLook = (this.sinceEventLook ?? 0) + dt;
  if (this.sinceEventLook < 1) return;
  this.sinceEventLook = 0;
  const event = d.ageEventDue();
  if (!event || this.fightNear() || d.war.live.stage === 'fighting') return;
  const home = this.settlementCentre(), half = d.territory.size / 2 + HOME_PAST;
  if (Math.abs(p.x - home.x) > half || Math.abs(p.z - home.z) > half) return;
  void this.showAgeEvent(event);
}

/** One event: a storm only tells you; the others ask, and wait for your answer. */
export async function showAgeEvent(event) {
  const d = this.duilt;
  if (event.kind === 'storm') d.ageEvents.startRain(!!event.thunder);
  if (!event.yes) {
    d.answerAgeEvent(event, null);
    this.ui.toast({ kind: 'story', title: event.title, body: event.text, duration: 9000 });
    this.editedAt = Date.now();
    return;
  }
  this.eventOpen = true;
  this.player.releaseKeys?.();
  try {
    const answer = await this.ui.confirm({ title: event.title, body: event.text, ok: event.yes.label, alt: event.no.label, cancel: 'Later' });
    if (this.duilt !== d) return; // another world by now
    if (!answer) return void d.ageEvents.later(d.days);
    const choice = answer === 'alt' ? event.no : event.yes;
    const res = d.answerAgeEvent(event, choice);
    if (!res.ok) {
      d.ageEvents.later(d.days, true);
      return void this.ui.toast({ kind: 'xp', title: res.reason, body: `${event.title}: they will ask again when you have it with you.` });
    }
    const got = Object.entries(res.gained).map(([id, n]) => `+${n} ${itemName(id).toLowerCase()}`).join(', ');
    this.ui.toast({ kind: 'story', title: event.title, body: `${choice.say}${got ? ` ${got}.` : ''}`, duration: 9000 });
    this.editedAt = Date.now();
  } finally { this.eventOpen = false; }
}
