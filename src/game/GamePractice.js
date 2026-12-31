import * as THREE from 'three';
import { ALL_MARKS, BACK_UP, COMPANY, COMPANY_SIZE, PRACTICE_FROM, PRACTICE_IN, LEFT_STANDING, MARKS } from '../config/practice.js';
import { AIR, BLOCKS_BY_ID } from '../config/blocks.js';
import { STRUCTURES_BY_ID } from '../config/structures.js';
import { practiceAdvice } from '../duilt/Practice.js';
import { lostChanges } from '../duilt/repairs.js';
import { warTrack } from '../duilt/warTracker.js';
import { compass } from '../world/Wanderers.js';
import { itemName } from '../config/items.js';

// AGE-9: the practice (config/practice.js, duilt/Practice.js). Every function here is
// a method of Game, called with the game as `this`.

const AWAY = 170, SEND_TRIES = 8;

/** The way they come: the Stone Kingdom's side of your land. */
function practiceTowards(g) {
  const home = g.settlementCentre(), k = g.wanderers.landmarks.find((l) => l.kind === 'kingdom');
  return { home, to: k ? { x: k.x, z: k.z } : { x: home.x, z: home.z - 1000 } };
}
export function practiceSide() { const { home, to } = practiceTowards(this); return compass(to.x - home.x, to.z - home.z); }

/** The horn: the gates shut, and they set out in PRACTICE_IN seconds. */
export function callPractice() {
  const d = this.duilt;
  if (!d || !this.wanderers || this.peerSession?.role === 'guest') return false;
  const no = d.practice.refusal({ age: d.age, war: d.war.live, sandbox: d.sandbox, battle: !!d.battle });
  if (no) { this.ui?.toast({ kind: 'xp', title: no }); return false; }
  this.mendPractice();
  d.practice.call();
  this.practiceTries = 0;
  this.shutGates();
  this.sound?.horn?.();
  this.editedAt = Date.now();
  this.ui?.toast({ kind: 'challenge', title: 'The practice horn sounds', body: `4 fighters, 2 archers and a ram, from the ${this.practiceSide()} in ${PRACTICE_IN} seconds. Your gates are shut.`, duration: 8000 });
  return true;
}

export function tickPractice(dt, playing) {
  const practice = this.duilt?.practice;
  if (!practice || !this.wanderers) return;
  if (!practice.on) { if (practice.broke.length) this.mendPractice(); return; }
  if (!playing) return;
  const what = practice.tick(dt), party = this.wanderers.practiceParty;
  if (what === 'send') return void this.sendPractice();
  if (practice.stage !== 'on') return;
  const home = this.settlementCentre(), p = this.player.position;
  const left = (party?.band ?? []).filter((q) => !q.dead && !q.done && !q.retreat).length;
  if (!left || what === 'late' || party.died || Math.hypot(p.x - home.x, p.z - home.z) > AWAY) this.endPractice(left);
}

export function sendPractice() {
  const d = this.duilt, { home, to } = practiceTowards(this), far = Math.hypot(to.x - home.x, to.z - home.z) || 1, ux = (to.x - home.x) / far, uz = (to.z - home.z) / far;
  let edge = 0;
  for (const s of d.structures.list()) for (const x of [s.region.minX, s.region.maxX]) for (const z of [s.region.minZ, s.region.maxZ]) edge = Math.max(edge, (x - home.x) * ux + (z - home.z) * uz);
  const from = Math.max(PRACTICE_FROM.least, Math.min(d.territory.size / 2 - PRACTICE_FROM.border, edge + PRACTICE_FROM.past));
  const band = this.wanderers.sendWarband(home, to, from, COMPANY, 0, { from: 0 });
  if (!band) {
    // Nowhere loaded for them to gather: try again, and call it off in the end.
    if (++this.practiceTries > SEND_TRIES * 60) { d.practice.reset(); this.ui?.toast({ kind: 'xp', title: 'The Straw Company lost its way', body: 'Sound the horn again from nearer the middle of your town.' }); }
    return;
  }
  for (const q of band) q.practice = true;
  this.wanderers.practiceParty = { band, died: false };
  d.practice.sent();
  this.sound?.horn?.();
  this.ui?.toast({ kind: 'challenge', title: 'The Straw Company is here', body: `${COMPANY_SIZE} of them, from the ${compass(band[0].x - home.x, band[0].z - home.z)}. Stop the ram first.` });
}

/** The practice on the HUD: a count down, then the nearest of them. */
export function practiceTracking() {
  const practice = this.duilt?.practice;
  if (practice?.stage !== 'on' || !this.player) return null;
  const yaw = this.player.yaw;
  this._practiceLook ??= new THREE.Vector3();
  this._practiceLook.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  return warTrack(this.wanderers?.practiceParty?.band, this.player.position, this._practiceLook);
}

/**
 * A wooden sword on you: it stings, and never takes your last heart. Where a
 * real one would have, you are down: the mark is lost, and they let you up.
 */
export function practiceBlow(hits) {
  const d = this.duilt, room = d.health.value - LEFT_STANDING, blow = Math.max(1, Math.round(hits * d.hardness.blows));
  if (d.dodging?.()) return 0;
  if (blow < room) return d.hurt(hits, 'army');
  if (!d.practice.down) {
    d.practice.down = true;
    this.ui?.toast({ kind: 'challenge', title: 'You are down', body: 'In a real round this would be the end of it. Up you get, and finish the raid.' });
  }
  d.health.heal(BACK_UP);
  return 1;
}

/** One of them at a storehouse: noted, and nothing is taken. */
export function practiceReaches(p, structure) {
  const name = STRUCTURES_BY_ID.get(structure.type)?.name ?? 'Storehouse';
  this.duilt.practice.robs(name);
  this.ui?.toast({ kind: 'xp', title: `${p.name} got to a store`, body: `${name}. In a real round it would be robbed.` });
  return {};
}

export function endPractice(left = 0) {
  const d = this.duilt, r = d.practice.finish(left);
  for (const q of this.wanderers.practiceParty?.band ?? []) if (!q.dead) q.retreat = true;
  this.wanderers.practiceParty = null;
  this.mendPractice();
  const got = MARKS.filter((m) => r.marks[m.id]).length, pay = [];
  for (const m of MARKS) if (r.fresh.includes(m.id)) pay.push(...Object.entries(d.collect(m.prize)));
  if (r.all) pay.push(...Object.entries(d.collect({ [ALL_MARKS]: 1 })));
  this.editedAt = Date.now();
  if (got === MARKS.length) this.sound?.chime?.();
  const prize = pay.map(([id, n]) => `+${n} ${itemName(id).toLowerCase()}`).join(', ');
  this.ui?.toast({
    kind: got === MARKS.length ? 'achievement' : 'challenge', title: `Practice over: ${got} of 3 marks`,
    body: [practiceAdvice(r)[0] ?? 'Everything held. The real ones will not be so polite.', prize].filter(Boolean).join(' '), duration: 10000,
  });
  if (!r.marks.walls) this.ui?.toast({ kind: 'xp', title: 'The Company mended what it broke' });
  d.checkAgeAdvance();
}

/** Every block their ram knocked out, back where it was. One you stand in waits until you step off. */
export function mendPractice() {
  const d = this.duilt, p = this.player?.position;
  if (!d?.practice.broke.length) return 0;
  const here = (x, y, z) => p && x === Math.floor(p.x) && z === Math.floor(p.z) && y >= Math.floor(p.y) && y <= Math.floor(p.y) + 1;
  const wait = [], changes = [];
  for (const [x, y, z, id] of [...d.practice.broke].sort((a, b) => a[1] - b[1])) {
    if (!BLOCKS_BY_ID.has(id) || this.world.getBlock(x, y, z) !== AIR) continue;
    if (here(x, y, z)) wait.push([x, y, z, id]); else changes.push({ x, y, z, prev: AIR, next: id });
  }
  d.practice.broke = wait;
  if (!changes.length) return 0;
  for (const c of changes) { this.world.setBlock(c.x, c.y, c.z, c.next); this.farTerrain?.invalidateAt(c.x, c.z); }
  this.remeshDirty();
  this.siegeDamage?.clear();
  this.growEditing?.(changes);
  for (const s of d.structures.list()) lostChanges(s, this.world);
  d.structures.revalidateAround(changes);
  this.climbEditing?.(changes);
  d.settlers.revalidate();
  d.territory.onBlocksChanged(changes);
  this.editedAt = Date.now();
  return changes.length;
}
