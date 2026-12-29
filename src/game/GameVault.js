import { vaultNear, vaultOf, vaultDais, doorCells, ROLL } from '../world/vault.js';
import { wayTo } from './GameTremor.js';
import { VAULT_DOOR, FACING_STEP } from '../config/blocks.js';

/**
 * The goblins' vaults (UNDER-7): the bargain with the keeper of the book, and
 * the door. The rock and the steel are world/vault.js.
 */

/** What a key costs: the lost ledger the first time, then what they are short of. */
export const FIRST_KEY = { goblin_ledger: 1, zing: 5 };
export const NEXT_KEY = { zing: 20, diamond_block: 2 };
/** The door takes this long to roll, and turns this far: 8 blocks along the ground on a wheel 7 across. */
const ROLL_SECONDS = 3.4, ROLL_TURN = Math.PI * 3 / 4;

const SAY = (person, body) => ({ kind: 'talk', title: `${person.name}, who keeps the book`, body: `“${body}”`, duration: 8000 });

/** Talking to the keeper of the book. True when there was a key to talk about, so the small talk is left for another time. */
export async function askForKey(person) {
  const d = this.duilt;
  if (!d || d.sandbox || person.angry) return false;
  const first = d.vaultKeys === 0, price = first ? FIRST_KEY : NEXT_KEY, have = (id) => d.inventory.countOf(id);
  if (first && !have('goblin_ledger')) return false;
  const me = this.player.position;
  person.facing = Math.atan2(me.x - person.x, me.z - person.z);
  if (have('zing') < price.zing || Object.entries(price).some(([id, n]) => have(id) < n)) {
    // Once in three visits he names his price; the rest of the time he has other things to say.
    if (!first && (person.asked = (person.asked ?? 0) + 1) % 3 !== 1) return false;
    this.ui?.toast(SAY(person, first
      ? `That is our book. That is the book! Now bring me five Zing to drink its health, and you can ask me for something. You have ${have('zing')}.`
      : 'One key, one vault. There are more vaults, further out. Twenty Zing and two diamond blocks, and I will cut you another.'));
    return true;
  }
  const yes = await this.ui.confirm(first
    ? { title: 'Give back the ledger?', body: 'The keeper reads the first page twice, and then the last one. The town wants its book, and five Zing to drink its health. For that there is a key.', ok: 'Give the ledger and 5 Zing', cancel: 'Not now' }
    : { title: 'Another key?', body: 'The keeper can cut one more key, for 20 Zing and 2 diamond blocks. One key opens one vault.', ok: 'Pay for the key', cancel: 'Not now' });
  if (yes !== true || this.duilt !== d || Object.entries(price).some(([id, n]) => have(id) < n)) return true;
  for (const [id, n] of Object.entries(price)) d.inventory.remove(id, n);
  d.inventory.add('goblin_key', 1);
  d.vaultKeys++;
  this.editedAt = Date.now();
  this.sound?.chime?.();
  this.ui.toast({ kind: 'achievement', title: 'A goblin key', body: this.vaultWay() ?? 'It opens one vault', duration: 12000 });
  if (first && d.territory && !d.territory.open) this.ui.toast({ kind: 'xp', title: 'It is past your border', body: 'Your border stops you until Age 10. The vault will wait.', duration: 12000 });
  if (first) this.tellMoment('first_key');
  this.gamification?.checkAchievements(null);
  return true;
}

/** Which way the town's own vault lies, from the middle of your land. */
export function vaultWay() {
  const gen = this.world?.gen, t = this.town, v = gen && vaultOf(gen, t?.gx ?? 0, t?.gz ?? 0);
  if (!v || !vaultShut(this.world, v)) return null;
  const d = this.duilt, name = 'Goblin vault', pinned = d.pins.some((p) => p.x === v.x && p.z === v.z) || d.addPin(v.x, v.z, name).ok;
  const { centreX, centreZ } = gen.biomes, dx = v.x - centreX, dz = v.z - centreZ, way = wayTo(dx, dz), far = Math.round(Math.hypot(dx, dz) / 5) * 5;
  return pinned ? `The vault is in a cave wall ${far} blocks ${way} of the middle of your land. It is marked on your map.`
    : `The vault is in a cave wall ${far} blocks ${way} of the middle of your land.`;
}

/** Place on the brass door. */
export function openVault(hit) {
  const d = this.duilt, v = vaultNear(this.world?.gen, hit.x, hit.z);
  if (!d || !v) return;
  if (this.peerSession?.role === 'guest') return void this.ui.toast({ kind: 'xp', title: 'Only the host can open it' });
  if (!vaultShut(this.world, v)) return;
  if (!d.sandbox && !(d.inventory.countOf('goblin_key') > 0)) {
    this.sound?.stoneStuck?.();
    this.ui.toast({ kind: 'xp', title: 'It does not move', duration: 7000,
      body: d.vaultKeys > 0 ? 'Every key opens one vault. The keeper of the book in a goblin town can cut another.' : 'A round brass door, and a keyhole under the wheel. Goblins made this. One of them must have the key.' });
    return;
  }
  if (!d.sandbox) d.inventory.remove('goblin_key', 1);
  const from = doorCells(v, 0), to = doorCells(v, ROLL, true), changes = [];
  const set = (x, y, z, next) => { const prev = this.world.getBlock(x, y, z); if (prev !== next) { this.world.setBlock(x, y, z, next); changes.push({ x, y, z, prev, next }); } };
  for (const c of from) set(c.x, c.y, c.z, 0);
  for (const c of to) set(c.x, c.y, c.z, c.id);
  const [fx, fz] = FACING_STEP[v.dir], [sx, sz] = FACING_STEP[(v.dir + 1) & 3], mid = to[0];
  this.moverView?.start({ to, step: [sx, 0, sz], far: ROLL, seconds: ROLL_SECONDS,
    roll: { at: [mid.x + 0.5, mid.y + 0.5, mid.z + 0.5], axis: [fx, 0, fz], by: ROLL_TURN } });
  this.world.veil = this.moverView?.veil() ?? null;
  this.afterMove(changes, hit);
  this.sound?.vaultDoor?.();
  // The first Mining Drill stands on the gold in the first vault, its nose to the door.
  if (!d.vaultsOpened) {
    const at = vaultDais(v);
    d.drills.place(at.x, at.y, at.z, (v.dir + 2) & 3);
    this.syncBulks?.();
  }
  d.vaultsOpened++;
  this.tellMoment('first_vault');
  this.gamification?.checkAchievements(null);
}

/** Whether a vault's door still stands where it was hung. */
export function vaultShut(world, v) {
  const c = doorCells(v, 0)[0], id = world.getBlock(c.x, c.y, c.z);
  return id >= VAULT_DOOR && id < VAULT_DOOR + 4;
}
