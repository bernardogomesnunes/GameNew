import { AIR, TELEPORT_PAD, FORT_BANNER } from '../config/blocks.js';
import { ITEMS_BY_ID, itemName } from '../config/items.js';
import { UNITS_BY_ID } from '../config/soldiers.js';
import { BANNERS_AT, BANNER_UP, CALL_WITHIN, FORT, GIVE_UP_AT, HAUL_DAYS, PAD_AT, RAM, SIEGE_AGE, captainOf, garrisonOf, spoils } from '../config/siege.js';
import { compass } from '../world/Wanderers.js';
import { isLoaded } from '../world/Mobs.js';
import { landmarksNear, nearestPlace, placesOf } from '../world/wildPlaces.js';
import { inPast } from '../world/past.js';
import { lateFile, lateNow, offerReload } from './lateFiles.js';

/**
 * END-2: the siege of a Stone fort in the world (world/Siege.js is the fight,
 * duilt/Forts.js what you hold). Every function runs with `this` set to the Game.
 */
const GATE_BLOCK = 288, BLACK_BANNER = 186; // dark planks
const REACH = 6000, LOOK_EVERY = 1.5;
/** How near a fort of yours you wake there instead of at home, when that is further. */
const WAKE_WITHIN = 260;
const SAY = {
  push: 'Walk with the ram to push it', alone: 'Nobody is pushing the ram',
  archers: 'Shoot the tower archers', gate: 'Hit the gate too',
  yard: 'Into the yard with your men', captain: 'Hold a blow to break his shield', last: 'Finish the rest',
};

const words = (got) => Object.entries(got).map(([id, n]) => `+${n} ${itemName(id).toLowerCase()}`).join(', ');

/** The fort within `reach` of you that is not yours, or null. */
export function fortNear(reach = CALL_WITHIN) {
  const p = this.player?.position, d = this.duilt;
  if (!p || !d || !this.world.gen) return null;
  let best = null, far = reach;
  for (const l of landmarksNear(this.world.gen, Math.floor(p.x), Math.floor(p.z), reach)) {
    if (l.kind !== 'outpost' || d.forts.holds(l)) continue;
    const e = Math.hypot(l.x + 0.5 - p.x, l.z + 0.5 - p.z);
    if (e < far) { far = e; best = l; }
  }
  return best;
}

/** The horn near a fort: asks, and brings your men. Whether the horn was spent on it. */
export function hornAtFort() {
  const d = this.duilt;
  if (!d || d.sandbox || d.age < SIEGE_AGE || this.siege) return !!this.siege;
  const fort = this.fortNear();
  if (!fort) return false;
  const no = (title, body) => { this.ui?.toast({ kind: 'xp', title, body, duration: 7000 }); return true; };
  if (this.peerSession?.role === 'guest') return no('Only the owner of this world can call the soldiers', '');
  if (d.war.live.stage === 'fighting') return no('Not now', 'Your soldiers are needed at home. A round of the war is on.');
  const p = this.player.position;
  if (Math.abs(p.x - fort.x - 0.5) < FORT.wall + 1 && Math.abs(p.z - fort.z - 0.5) < FORT.wall + 1) return no('You are inside the walls', 'Step out of the fort first. Your men come from the south, where the gate is.');
  const files = lateNow('siege');
  if (!files) {
    lateFile('siege').then(() => this.hornAtFort(), async () => { if (!await offerReload(this)) no('Nobody answers', 'Check your connection and try again.'); });
    return true;
  }
  // PLAY-49: with the King's thousand behind you, you had "no soldiers to call".
  const army = d.army?.active && !d.army.marching && !d.army.away(p) ? d.army.total : 0;
  const men = files.muster(d.defenders.trained, d.research, army);
  if (!men.length) return no('You have no soldiers to call', 'Train some at a barracks. They come here when you sound the horn.');
  void this.askSiege(fort, men);
  return true;
}

/** What a siege would be, and the question. */
export async function askSiege(fort, men) {
  if (this.eventOpen) return;
  const d = this.duilt, g = garrisonOf(d.forts.count), n = {};
  for (const m of men) n[m.unit] = (n[m.unit] ?? 0) + 1;
  const list = Object.entries(n).map(([id, k]) => `${k} ${(k === 1 ? UNITS_BY_ID.get(id).name : UNITS_BY_ID.get(id).plural).toLowerCase()}`).join(', ');
  const why = d.ring === 'black' ? 'This captain stopped obeying the Stone King. He wants the fort back.'
    : d.war.settled ? 'This captain never accepted the peace.' : '';
  this.eventOpen = true;
  this.player.releaseKeys?.();
  try {
    const yes = await this.ui.confirm({
      title: 'Lay siege to this fort?',
      body: [why, `With you: ${list}, and a ram.`, `Inside: ${g.guards} guards, ${g.archers} archers and ${captainOf(fort.x, fort.z)}.`, 'A soldier who falls here is gone for good. Go too far away and the siege is over.'].filter(Boolean).join(' '),
      ok: 'Sound the horn', cancel: 'Not yet',
    });
    if (yes && this.duilt === d && !this.siege) this.beginSiege(fort, men);
  } finally { this.eventOpen = false; }
}

export function beginSiege(fort, men) {
  const { Siege, GateView, GodBar, clearRoad } = lateNow('siege'), d = this.duilt;
  const felled = clearRoad(this.world, fort);
  this.shutFort(fort);
  this.siege = new Siege({ world: this.world, fort, held: d.forts.count, men, defenders: d.defenders, wanderers: this.wanderers, on: (what, data) => this.siegeDid(what, data) });
  // The rest of the thousand stand back on the road: twelve go in with the ram.
  if (d.army?.active && !d.army.away(this.player.position)) { this.siege.army = d.army.mode; d.army.command('hold', { x: fort.x + 0.5, z: fort.z + FORT.wall + RAM.from + 16 }, 0); }
  this.siegeBar ??= new GodBar({ root: this.uiRoot, stages: 1 });
  this.gateView = new GateView(this.scene, fort);
  if (!this.fightLooks) this.loadFightLooks();
  this.sound?.horn?.();
  const from = this.siege.ram;
  this.ui?.toast({ kind: 'challenge', title: 'Your soldiers are here', body: `${men.length} of them and a ram, to the ${compass(from.x - this.player.position.x, from.z - this.player.position.z)}. The gate is shut. ${felled ? 'They cut the trees on the road.' : ''}`.trim(), duration: 6000 });
}

/** The gate of a fort, shut with dark planks. What stood there is kept, so it can be opened again. */
export function shutFort(fort) {
  const d = this.duilt;
  this.openFort();
  for (let dx = -FORT.gate; dx <= FORT.gate; dx++) for (let dy = 0; dy < 3; dy++) {
    const x = fort.x + dx, y = fort.y + dy, z = fort.z + FORT.wall, was = this.world.getBlock(x, y, z);
    if (was !== AIR) continue;
    d.forts.gate.push([x, y, z, was]);
    this.world.setBlock(x, y, z, GATE_BLOCK, { byHand: false });
  }
  this.remeshDirty();
}

/** Whatever a siege set in a gateway, out of it again: broken down, given up, or left when the world was closed. */
export function openFort() {
  const f = this.duilt?.forts;
  if (!f?.gate.length) return;
  // Out of sight its blocks are not here to be changed: it is opened when you come back.
  if (!f.gate.every(([x, , z]) => isLoaded(this.world, x, z))) return;
  for (const [x, y, z, was] of f.gate) if (this.world.getBlock(x, y, z) === GATE_BLOCK) this.world.setBlock(x, y, z, was, { byHand: false });
  f.gate = [];
  this.remeshDirty();
  this.editedAt = Date.now();
}

/** Break, on the gate of a fort: a blow on it. Whether the press was spent on it. */
export function hitGate(hit) {
  const s = this.siege;
  if (!s || !hit || !this.duilt.forts.gate.some(([x, y, z]) => x === hit.x && y === hit.y && z === hit.z)) return false;
  const now = performance.now();
  if (now - (this.lastStrikeAt ?? 0) < this.strikeCooldown()) return true;
  this.lastStrikeAt = now;
  this.digTarget = null;
  const tool = ITEMS_BY_ID.get(this.selectedItemId), swing = this.nextStrike(now), at = { x: hit.x + 0.5, y: hit.y - 1, z: hit.z + 1 };
  s.batter(this.blowDamage(tool) * swing.damage, 'you', at);
  if (tool?.damage && this.duilt.inventory.useTool(tool.id) === 'worn') this.ui.toast({ kind: 'xp', title: `${tool.name} broke`, body: 'Worn out — craft another' });
  return true;
}

/** Something in the siege (world/Siege.js): seen, heard and felt. */
export function siegeDid(what, data) {
  const s = this.siege, d = this.duilt, you = this.player.position;
  if (what === 'gate') {
    const at = data.at ?? { x: s?.x ?? you.x, y: (s?.y ?? you.y), z: (s?.z ?? you.z) + FORT.wall + 0.8 };
    this.sound?.dig?.('wood');
    this.gateView?.hit(data.left, data.who === 'ram' || data.who === 'stone');
    if (data.who === 'ram' || data.who === 'stone') { this.sound?.boom?.({ x: at.x, z: at.z }); if (Math.hypot(at.x - you.x, at.z - you.z) < 20) this.pushCamera?.(0.07); }
    this.spark?.({ x: at.x, y: at.y, z: at.z, kind: 'ram' }, 0x8a6a4a, data.who === 'soldier' ? 'chip' : 'crack');
    return;
  }
  const heard = { x: s.x, z: s.z + FORT.wall };
  switch (what) {
    case 'breach':
      this.openFort();
      this.sound?.slam?.(); this.sound?.boom?.(heard); this.hitStop?.(0.08); this.pushCamera?.(0.2);
      this.ui?.toast({ kind: 'challenge', title: 'The gate is down', body: `${s.standing} of them wait in the yard.`, duration: 5000 });
      break;
    case 'climbed': this.ui?.toast({ kind: 'challenge', title: 'They have seen you', body: 'The garrison is coming at you. Your men are still outside.' }); break;
    case 'captain':
      this.sound?.roar?.({ x: data.x, z: data.z }, 1.1);
      this.ui?.toast({ kind: 'challenge', title: `${data.name} comes out of the keep`, body: 'His shield stops light blows. Hold a blow to break it, or let your men get behind him.', duration: 7000 });
      break;
    case 'calls': this.sound?.horn?.(); this.ui?.toast({ kind: 'challenge', title: `${data.name} calls for help`, body: '3 more guards come out of the keep.' }); break;
    case 'won': this.takeFort(); break;
  }
  if (d) this.editedAt = Date.now();
}

/** The fort is yours: your banner on its towers, its captives free, a pad in the yard and the captain's chest. */
export function takeFort() {
  const s = this.siege, d = this.duilt, { fort } = s, held = d.forts.count, lost = s.brought - s.alive;
  d.forts.take(fort, d.days);
  d.raid(fort);
  for (const p of this.wanderers.list.filter((q) => q.landmark === fort && q.captive != null)) {
    // Those who fear your ring run all the same: nobody holds them now.
    if (d.ring === 'black') this.wanderers.release(p); else this.freeCaptive(p, { quiet: true });
  }
  this.endSiege();
  for (const [dx, dz] of BANNERS_AT) {
    const x = fort.x + dx, y = fort.y + BANNER_UP, z = fort.z + dz, was = this.world.getBlock(x, y, z);
    if (was === AIR || (was >= BLACK_BANNER && was < BLACK_BANNER + 4)) this.world.setBlock(x, y, z, FORT_BANNER);
  }
  const x = fort.x + PAD_AT[0], y = fort.y, z = fort.z + PAD_AT[1];
  let joined = null;
  const pad = this.world.getBlock(x, y, z) === AIR;
  if (pad) {
    this.world.setBlock(x, y, z, TELEPORT_PAD);
    // PLAY-50: a pad that waits in another fort's yard waits for your home. The second fort's pad joined it, and the one in your bag joined nothing.
    joined = d.pads.add(x, y, z, (p) => d.forts.taken.some((f) => p.x === f.x + PAD_AT[0] && p.z === f.z + PAD_AT[1]));
  }
  this.remeshDirty();
  const got = d.collect({ ...spoils(held), ...(joined ? {} : { teleport_pad: 1 }) }) ?? {};
  this.sound?.chime?.(); this.sound?.horn?.();
  this.ui?.toast({
    kind: 'achievement', title: 'The fort is yours', duration: 11000,
    body: [words(got), pad ? joined ? 'The pad in its yard is joined to the one that was waiting.' : 'A teleport pad lies in its yard. Put the one in your bag down at home and they join.' : '', lost ? `${lost} of your soldiers fell.` : 'All your soldiers go home.'].filter(Boolean).join(' '),
  });
  d.checkAgeAdvance();
  this.editedAt = Date.now();
}

/** Over without the fort: the men go home, the gate opens, and the garrison is as it was. */
export function giveUpSiege(why) {
  if (!this.siege) return;
  const left = this.siege.alive;
  this.endSiege();
  this.ui?.toast({ kind: 'xp', title: 'The siege is over', body: `${why} ${left ? `${left} of your soldiers go home.` : ''}`.trim(), duration: 7000 });
}

export function endSiege() {
  const army = this.duilt?.army, mode = this.siege?.army;
  if (mode && army?.active && army.mode === 'hold') army.command(mode === 'attack' ? mode : 'follow', this.player.position);
  this.siege?.end();
  this.siege = null;
  this.siegeBar?.hide();
  this.gateView?.dispose();
  this.gateView = null;
  this.openFort();
}

/** Each frame: the fight, its bar, and the next fort on your map. */
export function tickSiege(dt, playing) {
  const d = this.duilt, p = this.player?.position;
  if (!d || !p || !this.wanderers) return;
  const s = this.siege;
  if (!s) {
    if (d.forts.gate.length) this.openFort();
    if (!playing || d.sandbox || d.age < SIEGE_AGE) return;
    this.sinceFortLook = (this.sinceFortLook ?? 0) + dt;
    if (this.sinceFortLook < LOOK_EVERY) return;
    this.sinceFortLook = 0;
    this.markFort();
    if (this.fortTold == null) this.fortTold = new Set();
    const fort = this.fortNear(CALL_WITHIN - 12), key = fort && `${fort.x},${fort.z}`;
    if (fort && !this.fortTold.has(key) && !this.fightNear()) {
      this.fortTold.add(key);
      this.ui?.toast({ kind: 'challenge', title: 'A Stone fort', body: d.inventory.countOf('war_horn') ? 'Sound your war horn here and your soldiers come with a ram.' : 'Make a war horn and sound it here: your soldiers come with a ram.', duration: 8000 });
    }
    return;
  }
  if (!playing) return;
  s.tick(dt, p);
  this.gateView?.update(dt, s.stage === 'ram' || s.stage === 'gate');
  if (this.siege !== s) return; // won in this frame
  if (Math.hypot(p.x - s.x, p.z - s.z) > GIVE_UP_AT) return this.giveUpSiege('You left your men at the fort.');
  const push = s.stage === 'ram', gate = push || s.stage === 'gate', cap = s.captain;
  const say = push && !s.hands ? SAY.alone : gate && s.archers && (s.t % 14) > 7 ? SAY.archers : push ? SAY.push : gate ? SAY.gate : s.stage === 'yard' ? SAY.yard : cap?.dead ? SAY.last : SAY.captain;
  const name = gate ? 'The gate of the fort' : s.stage === 'yard' ? `The garrison: ${s.standing} left` : cap?.dead ? `${s.garrison.filter((q) => !q.dead).length} left` : cap?.name ?? '';
  this.siegeBar.show(name, s.left, `${say} · ${s.alive} of ${s.brought} men`, cap && cap.open > 0 ? 'open' : '');
}

/** The fort to go for, on your map: the nearest to home first, then the nearest to the last one. */
export function markFort() {
  const d = this.duilt, f = d.forts;
  if (f.marked || !this.world.gen || inPast(this.player.position.x, this.world.centreX)) return;
  const at = f.taken.at(-1) ?? this.settlementCentre();
  let fort = nearestPlace(this.world.gen, at.x, at.z, ['outpost'], REACH);
  if (f.holds(fort)) fort = placesOf(this.world.gen, at.x, at.z, ['outpost'], 2600).filter((l) => !f.holds(l)).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
  if (!fort) { f.mark({ x: 0, z: 0 }); return; }
  f.mark(fort);
  this.editedAt = Date.now();
  if (!d.pins.some((q) => Math.hypot(q.x - fort.x, q.z - fort.z) < 20)) d.addPin(fort.x, fort.z, 'Stone fort');
  const p = this.player.position;
  this.ui?.toast({
    kind: 'story', title: f.count ? 'The next Stone fort' : 'A Stone fort to take', duration: 9000,
    body: `To the ${compass(fort.x - p.x, fort.z - p.z)}, on your map. ${f.count ? 'Its captain has heard of you, and has more men.' : 'Sound a war horn there and your soldiers come with a ram.'}`,
  });
}

/** Your watch at a fort: what they have put by is yours. */
export function talkToWatch(person) {
  const d = this.duilt, got = d.forts.haul(person.landmark ?? {}, d.days);
  const p = this.player.position;
  person.facing = Math.atan2(p.x - person.x, p.z - person.z);
  if (!Object.keys(got).length) {
    const f = d.forts.find(person.landmark), soon = f && (HAUL_DAYS - (d.days - f.since)) * 0.25 <= 1;
    return void this.ui?.toast({ kind: 'talk', title: person.name, body: `“All quiet. We are still gathering.” (${soon ? 'Something in an hour or less' : 'Something in about two hours'})`, duration: 5000 });
  }
  d.collect(got);
  this.editedAt = Date.now();
  this.ui?.toast({ kind: 'talk', title: person.name, body: `“This is what came up the road since you were here.” (${words(got)})`, duration: 6000 });
}

/** A fort of yours to wake in, when it is nearer than home: where to stand, or null. */
export function wakeAtFort(home) {
  const p = this.player.position, f = this.duilt?.forts?.nearest(p.x, p.z);
  if (!f || f.d > WAKE_WITHIN || Math.hypot(home.x - p.x, home.z - p.z) < f.d) return null;
  return this.standingNear(f.x + 5, f.y, f.z - 6);
}
