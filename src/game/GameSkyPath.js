import { itemName } from '../config/items.js';
import { ENDINGS } from '../ui/StoryText.js';
import { daylightAt } from '../render/DayCycle.js';
import { groundAt, bodyFits } from '../world/Mobs.js';
import { compass } from '../world/Wanderers.js';
import { CAPTIVES_WANTED, STAY_GIFT } from '../duilt/SkyPath.js';

/**
 * Showing the Sky side's story (duilt/SkyPath.js): captives in the Stone
 * Kingdom's forts, the heirloom they send home, peace with the Stone King,
 * and the Sky King coming down to you. Bound to Game, as the other files here.
 */

/** How high up the Sky King is first seen, how fast he comes down, and how far you can walk before he gives up. */
const FROM_UP = 26, DOWN_SPEED = 5, GIVES_UP = 90;
/** How far in front of you he lands, and the room he looks for there. */
const LANDS_AT = 7, TRIES = 12;

const nearest = (list, at) => list.reduce((best, l) => (!best || Math.hypot(l.x - at.x, l.z - at.z) < Math.hypot(best.x - at.x, best.z - at.z) ? l : best), null);

/** Which way a place lies from you, and about how far: "north-east, about 700 blocks away". */
function wayTo(place, from) {
  return `${compass(place.x - from.x, place.z - from.z)}, about ${Math.max(1, Math.round(Math.hypot(place.x - from.x, place.z - from.z) / 50)) * 50} blocks away`;
}

/** Marks a place on your map once, by name. */
function pin(d, place, name) {
  if (!d.pins.some((p) => p.name === name)) d.addPin(place.x, place.z, name);
}

/** Each frame: a fort marked on your map when it matters, and the Sky King's visit. */
export function tickSkyPath(dt, playing) {
  const d = this.duilt, p = this.player?.position;
  if (!d || d.sandbox || !p || !this.wanderers) return;
  this.moveSkyVisit(dt);
  if (!playing) return;
  this.sinceSkyLook = (this.sinceSkyLook ?? 0) + dt;
  if (this.sinceSkyLook < 1) return;
  this.sinceSkyLook = 0;
  if (this.fightNear()) return;
  if (d.fortDue()) {
    const fort = nearest(this.wanderers.landmarks.filter((l) => l.kind === 'outpost'), this.settlementCentre());
    d.skyPath.told = true;
    this.editedAt = Date.now();
    if (fort) {
      pin(d, fort, 'Stone fort: captives');
      this.ui?.toast({
        kind: 'story', title: 'Captives in a Stone fort', duration: 9000,
        body: `${CAPTIVES_WANTED} people are held in a fort to the ${wayTo(fort, p)}. It is on your map.${d.war.atWar ? ' Free them and the Stone King will talk about peace.' : ' Free them and take what was stolen home.'}`,
      });
    }
  }
  if (!this.skyVisit && d.skyVisitDue() && d.war.live.stage !== 'fighting' && daylightAt(this.dayCycle.time).day > 0.5
    && d.territory.contains(p.x, p.z) && !this.player.flying && !this.eventOpen) this.beginSkyVisit();
}

// ---- the captives (LAUNCH-30) ----

/** Tapped: a captive goes free, and the fort's guards come for you. */
export function freeCaptive(person) {
  const d = this.duilt, fort = person.landmark;
  if (!d || d.sandbox || !fort || person.freed) return;
  if (d.ring === 'black') {
    return void this.ui?.toast({ kind: 'talk', title: 'A captive', body: '“You wear the Stone King\'s ring. Leave me be.”' });
  }
  if (!d.skyPath.free(fort, person.captive)) return;
  this.wanderers.release(person);
  const angry = this.wanderers.anger(fort);
  const n = Math.min(d.skyPath.freed.size, CAPTIVES_WANTED);
  this.editedAt = Date.now();
  if (d.skyPath.freed.size % CAPTIVES_WANTED) {
    return void this.ui?.toast({ kind: 'challenge', title: `Captive freed: ${n} of ${CAPTIVES_WANTED}`, body: angry ? '“The gate! Run!” The guards saw it. They are coming for you.' : '“The gate! Run!”', duration: 5000 });
  }
  const city = nearest(this.wanderers.landmarks.filter((l) => l.kind === 'city'), fort);
  if (city) pin(d, city, `Heirloom: ${city.name ?? 'a city'}`.slice(0, 24));
  const lines = ['They press a silver cup into your hands: “The soldiers took it from our city.”'];
  if (city) lines.push(`${city.name ?? 'Their city'} is on your map.`);
  if (d.canParley()) {
    const king = this.wanderers.landmarks.find((l) => l.kind === 'kingdom');
    if (king) pin(d, king, 'The Stone King: peace');
    lines.push('The Stone King will talk about peace now. His guards will let you through.');
  }
  this.ui?.toast({ kind: 'achievement', title: 'All three captives are free', body: lines.join(' '), duration: 10000 });
  d.checkAgeAdvance();
}

/** Talking to someone in a living city with an heirloom on you: it is home. Returns whether it was handed over. */
export function returnHeirloom(person) {
  const d = this.duilt;
  if (!d || d.sandbox || person?.landmark?.kind !== 'city') return false;
  const got = d.returnHeirloom();
  if (!got) return false;
  this.editedAt = Date.now();
  this.ui?.toast({
    kind: 'achievement', title: 'The heirloom is home', duration: 9000,
    body: `“My grandmother drank from that cup. We thought it was lost for good.” ${Object.entries(got).map(([id, n]) => `+${n} ${itemName(id).toLowerCase()}`).join(', ')}`,
  });
  d.checkAgeAdvance();
  return true;
}

// ---- peace with the Stone King (LAUNCH-31) ----

/** The King's offer, when he has one. Returns whether he made it. */
export function offerPeace() {
  const d = this.duilt;
  if (!d?.canParley()) return false;
  const price = d.peacePrice();
  if (!d.inventory.has('gold', price)) {
    this.ui?.toast({ kind: 'challenge', title: 'The Stone King', body: `“You opened my fort. An army that can't hold its forts won't take your walls. Bring me ${price} gold ingots and it goes home.”`, duration: 8000 });
    return true;
  }
  void this.askPeace(price);
  return true;
}

export async function askPeace(price) {
  if (this.eventOpen) return;
  const d = this.duilt;
  this.eventOpen = true;
  this.player.releaseKeys?.();
  try {
    const yes = await this.ui.confirm({
      title: 'Peace with the Stone King',
      body: `“You opened my fort. An army that can't hold its forts won't take your walls. ${price} gold ingots, and it goes home.” The war ends for good: no more rounds come, and a war horn calls nobody.`,
      ok: `Pay ${price} gold`, cancel: 'Not now',
    });
    if (!yes || this.duilt !== d) return;
    const res = d.makePeace();
    if (!res.ok) return void this.ui.toast({ kind: 'xp', title: res.reason });
    for (const q of this.wanderers?.list ?? []) if (q.war) q.retreat = true;
    if (this.wanderers) { this.wanderers.warParty = null; this.wanderers.calm('guard'); }
    this.editedAt = Date.now();
    this.ui.toast({ kind: 'achievement', title: 'The war is over', body: 'You made peace with the Stone King. His army has gone home.' });
    d.endWhitePath();
    d.checkAgeAdvance();
  } finally { this.eventOpen = false; }
}

// ---- the Sky King comes down (LAUNCH-29) ----

/** Whether nothing hangs over (x, y, z) all the way he comes down. */
function openAbove(world, x, y, z) {
  for (let h = y; h <= y + FROM_UP; h++) if (world.getBlock(x, h, z)) return false;
  return true;
}

/** Somewhere open to the sky, a few steps from you, with room for three. */
function landingNear(world, p, yaw) {
  for (let i = 0; i < TRIES; i++) {
    // In front of you first, then further round to each side.
    const a = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / TRIES) * 2;
    const x = Math.floor(p.x - Math.sin(a) * LANDS_AT) + 0.5, z = Math.floor(p.z - Math.cos(a) * LANDS_AT) + 0.5;
    const spots = [[0, 0], [-1.6, 0], [1.6, 0]].map(([dx, dz]) => {
      const cx = x + dx * Math.cos(a) + dz * Math.sin(a), cz = z - dx * Math.sin(a) + dz * Math.cos(a);
      const y = groundAt(world, cx, cz, p.y + 1, 1.8);
      const open = y != null && Math.abs(y - p.y) <= 2 && bodyFits(world, cx, cz, y, 1.8)
        && openAbove(world, Math.floor(cx), Math.floor(y) + 2, Math.floor(cz));
      return open ? { x: cx, y, z: cz } : null;
    });
    if (spots.every(Boolean)) return spots;
  }
  return null;
}

/** He is seen above you, two guards beside him, on the way down. */
export function beginSkyVisit() {
  const p = this.player.position;
  const spots = landingNear(this.world, p, this.player.yaw);
  if (!spots) return false;
  const people = spots.map((s, i) => this.wanderers.person(i ? 'sky_escort' : 'sky_visitor', s.x, s.y + FROM_UP, s.z, {
    still: true, home: { x: s.x, z: s.z }, name: i ? 'a royal guard' : 'the Sky King', facing: Math.atan2(p.x - s.x, p.z - s.z), landsAt: s.y,
  }));
  this.wanderers.list.push(...people);
  this.skyVisit = { people, king: people[0], stage: 'coming', of: this.duilt };
  this.sound?.horn();
  this.ui?.toast({ kind: 'story', title: 'Someone is coming down out of the sky', body: 'White and gold, and two guards beside him.', duration: 6000 });
  return true;
}

export function endSkyVisit() {
  const v = this.skyVisit;
  this.skyVisit = null;
  if (v && this.wanderers) this.wanderers.list = this.wanderers.list.filter((q) => !v.people.includes(q));
}

export function moveSkyVisit(dt) {
  const v = this.skyVisit, d = this.duilt, p = this.player.position;
  if (!v) return;
  if (v.of !== d || !this.wanderers.list.includes(v.king)) return void this.endSkyVisit();
  if (v.stage === 'leaving') {
    for (const q of v.people) q.y += DOWN_SPEED * 1.4 * dt;
    if (v.king.y > v.king.landsAt + FROM_UP) this.endSkyVisit();
    return;
  }
  // You walked off without an answer: he goes, and comes again.
  if (Math.hypot(p.x - v.king.x, p.z - v.king.z) > GIVES_UP) { d.skyPath.later(d.days); return void this.endSkyVisit(); }
  if (v.stage === 'coming') {
    for (const q of v.people) q.y = Math.max(q.landsAt, q.y - DOWN_SPEED * dt);
    if (v.people.some((q) => q.y > q.landsAt)) return;
    v.stage = 'here';
    this.ui?.toast({ kind: 'story', title: 'The Sky King stands in front of you', body: `${this.ui.isTouch ? 'Tap' : 'Right click'} him to hear why he came.`, duration: 8000 });
  }
  v.king.facing = Math.atan2(p.x - v.king.x, p.z - v.king.z);
}

/** What he came to say, and your answer. */
export async function skyKingOffer() {
  const d = this.duilt, v = this.skyVisit;
  if (!d || v?.stage !== 'here' || this.eventOpen) return;
  this.eventOpen = true;
  this.player.releaseKeys?.();
  try {
    const answer = await this.ui.confirm({
      title: 'The Sky King',
      body: '“I watched you fall, and I sent nobody. I told your people the ground keeps what it takes. I was wrong. Your place in the sky is yours again, if you want it.” '
        + 'Take it, and the island is your land to build on. Stay, and he leaves you sky marble and lanterns.',
      ok: 'Take my place', alt: 'Stay on the ground', cancel: 'Later',
    });
    if (!answer || this.duilt !== d) return;
    const res = d.answerSkyKing(answer === 'alt' ? 'stayed' : 'returned');
    if (!res.ok) return void this.ui.toast({ kind: 'xp', title: res.reason, body: 'He will wait.' });
    if (this.skyVisit === v) v.stage = 'leaving';
    this.editedAt = Date.now();
    this.ui.story.play(ENDINGS[d.skyPath.answer], {
      last: 'Continue',
      onDone: () => this.ui.toast(d.skyPath.answer === 'returned'
        ? { kind: 'achievement', title: 'The Sky Kingdom is your home again', body: 'Its island counts as your land now: you can build there. It is on your map.', duration: 9000 }
        : { kind: 'achievement', title: 'You stayed', body: `The Sky King's gift: ${Object.entries(STAY_GIFT).map(([id, n]) => `${n} ${itemName(id).toLowerCase()}`).join(' and ')}.`, duration: 9000 }),
    });
  } finally { this.eventOpen = false; }
}
