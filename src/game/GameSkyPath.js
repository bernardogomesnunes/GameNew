import { inPast } from '../world/past.js';
import { itemName } from '../config/items.js';
import { ENDINGS } from '../ui/StoryText.js';
import { daylightAt } from '../render/DayCycle.js';
import { groundAt, bodyFits } from '../world/Mobs.js';
import { nearestPlace } from '../world/wildPlaces.js';
import { compass } from '../world/Wanderers.js';
import { CAPTIVES_WANTED, STAY_GIFT } from '../duilt/SkyPath.js';
import { LightBeam } from '../render/LightBeam.js';
import { CloudStep } from '../render/CloudStep.js';

/**
 * Showing the Sky side's story (duilt/SkyPath.js): captives in the Stone
 * Kingdom's forts, the heirloom they send home, peace with the Stone King,
 * and the Sky King coming down to you. Bound to Game, as the other files here.
 */

/** How high up the Sky King is first seen, how fast he comes down, and how far you can walk before he gives up. */
const FROM_UP = 26, DOWN_SPEED = 5, GIVES_UP = 90;
/** How far in front of you he lands, and the room he looks for there. */
const LANDS_AT = 7, TRIES = 12;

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
    const fort = nearestPlace(this.world.gen, this.settlementCentre().x, this.settlementCentre().z, ['outpost'], 6000);
    d.skyPath.told = true;
    this.editedAt = Date.now();
    if (fort) {
      pin(d, fort, 'Stone fort: captives');
      this.ui?.toast({
        kind: 'story', title: 'Captives in a Stone fort', duration: 9000,
        body: `Three people are held to the ${compass(fort.x - p.x, fort.z - p.z)}, marked on your map. ${d.war.atWar ? 'Free them and the Stone King will talk about peace.' : 'Free them, and take home what was stolen.'}`,
      });
    }
  }
  if (!this.skyVisit && d.skyVisitDue() && d.war.live.stage !== 'fighting' && daylightAt(this.dayCycle.time).day > 0.5
    && d.territory.contains(p.x, p.z) && !inPast(p.x, this.world.centreX) && !this.player.flying && !this.eventOpen) this.beginSkyVisit();
}

// ---- the captives (LAUNCH-30) ----

/** Tapped: a captive goes free, and the fort's guards come for you. `quiet` when the fort is yours and nobody is left to mind (END-2). */
export function freeCaptive(person, { quiet = false } = {}) {
  const d = this.duilt, fort = person.landmark;
  if (!d || d.sandbox || !fort || person.freed) return;
  if (d.ring === 'black') {
    return void this.ui?.toast({ kind: 'talk', title: 'A captive', body: '“You wear the Stone King\'s ring. Leave me be.”' });
  }
  if (!d.skyPath.free(fort, person.captive)) return;
  this.wanderers.release(person);
  const angry = quiet ? 0 : this.wanderers.anger(fort);
  const n = Math.min(d.skyPath.freed.size, CAPTIVES_WANTED);
  this.editedAt = Date.now();
  if (d.skyPath.freed.size % CAPTIVES_WANTED) {
    if (quiet) return;
    return void this.ui?.toast({ kind: 'challenge', title: `Captive freed: ${n} of ${CAPTIVES_WANTED}`, body: angry ? '“The gate! Run!” The guards saw it. They are coming for you.' : '“The gate! Run!”', duration: 5000 });
  }
  const city = nearestPlace(this.world.gen, fort.x, fort.z, ['city'], 6000);
  if (city) pin(d, city, `Heirloom: ${city.name ?? 'a city'}`.slice(0, 24));
  this.ui?.toast({ kind: 'achievement', title: 'All three captives are free', duration: 9000,
    body: `They hand you a silver cup, stolen from their city. ${city ? `${city.name ?? 'It'} is on your map: take it home.` : ''}` });
  if (d.canParley()) {
    const king = this.wanderers.landmarks.find((l) => l.kind === 'kingdom');
    if (king) pin(d, king, 'The Stone King: peace');
    this.ui?.toast({ kind: 'story', title: 'The Stone King will talk about peace', body: 'He is on your map, and his guards will let you through. Bring gold.', duration: 9000 });
  }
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
    body: `“My grandmother drank from that cup.” ${Object.entries(got).map(([id, n]) => `+${n} ${itemName(id).toLowerCase()}`).join(', ')}`,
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
  this.showSkyVisit(0);
  this.sound?.horn();
  this.ui?.toast({ kind: 'story', title: 'Someone is coming down out of the sky', body: 'White and gold, and two guards beside him.', duration: 6000 });
  return true;
}

export function endSkyVisit() {
  const v = this.skyVisit;
  this.skyVisit = null;
  this.skyBeam?.hide(); this.skyCloud?.hide();
  if (v && this.wanderers) this.wanderers.list = this.wanderers.list.filter((q) => !v.people.includes(q));
}

/**
 * SKY-ARRIVE: a column of gold light from the sky to where he lands, and the
 * cloud he and his guards stand on. Down, the light goes out and the cloud
 * melts from under them; when he leaves both come back.
 */
export function showSkyVisit(dt) {
  const v = this.skyVisit;
  if (!v || !this.scene) return;
  const want = v.stage === 'here' ? 0 : 1;
  v.light = v.stage === 'coming' && v.light == null ? 1 : Math.max(0, Math.min(1, (v.light ?? 0) + Math.sign(want - (v.light ?? 0)) * dt * 0.8));
  const [a, b] = [v.people[1] ?? v.king, v.people[2] ?? v.king], k = v.king;
  this.skyBeam ??= new LightBeam(this.scene, { colour: 0xffc765 });
  this.skyBeam.show(dt, { x: k.x, y: k.landsAt, z: k.z, width: 5.2, height: FROM_UP + 14, strength: v.light * 0.28 });
  this.skyCloud ??= new CloudStep(this.scene);
  this.skyCloud.show(dt, { x: k.x, y: Math.max(k.y, k.landsAt + 0.02), z: k.z, turn: Math.atan2(-(b.z - a.z), b.x - a.x), size: v.light });
}

export function moveSkyVisit(dt) {
  this.showSkyVisit(dt);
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
        + 'Take it, and the island is your land to build on. Stay here, and he leaves you sky marble and lanterns.',
      ok: 'Take my place', alt: 'Stay here', cancel: 'Later',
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
