import { townNear, townPlan, insideTown, inBunker, HIGH } from '../world/goblinTown.js';

/**
 * The goblin towns (UNDER-6) while you are down there: which one is near, the
 * day you find it, and what happens when you help yourself. The rock and the
 * rooms are world/goblinTown.js; its people live in world/Wanderers.js.
 */

/** You are in a town's reach this far over its roof, and no higher: its people are not kept while you walk the grass above. */
const OVERHEAD = 14;
const MINE = 2;

/** The town near you down there, looked for four times a second (tickDeep). */
export function lookForTown(p, gen) {
  const t = townNear(gen, p.x, p.z, { more: 40 });
  this.town = t && p.y < t.y + HIGH + OVERHEAD ? t : null;
  if (this.town && insideTown(this.town, p.x, p.y, p.z, MINE)) this.enterTown(this.town);
}

/** What world/Wanderers.js fills with people: the town as a place, or nothing. */
export function townFolk() {
  const t = this.town;
  if (!t) return [];
  t.folk ??= { kind: 'goblin_town', x: t.x, y: t.y, z: t.z, people: townPlan(this.world.gen, t).people, leave: 130 };
  return [t.folk];
}

/** The first time you set foot in one: what it teaches you to make, and the story. */
export function enterTown(t) {
  const d = this.duilt;
  if (!d?.foundTown) return;
  const id = `${t.gx},${t.gz}`;
  if (d.townsFound.includes(id)) return;
  const first = d.townsFound.length === 0;
  d.foundTown(id);
  this.editedAt = Date.now();
  this.sound?.lift?.();
  this.ui?.toast({ kind: 'achievement', title: first ? 'A goblin town' : 'Another goblin town',
    body: first ? 'You have seen how they live. Eight pieces of goblin furniture can be made at home now.' : 'More doors, more lamps, the same small people.', duration: 9000 });
  if (first) this.tellMoment('first_town');
  this.gamification?.checkAchievements(null);
}

/** Something of theirs taken, or broken, in the bunker: the whole town is after you until you have been gone a while. */
export function robTown(x, y, z) {
  const t = this.town ?? townNear(this.world?.gen, x, z);
  if (!t || this.duilt?.sandbox || !this.wanderers || !inBunker(t, x, y, z)) return false;
  const folk = t.folk, already = this.wanderers.list.some((p) => p.landmark === folk && p.angry && !p.dead);
  if (!folk || already) return already;
  const saw = this.wanderers.anger(folk);
  if (saw) this.ui?.toast({ kind: 'xp', title: 'Thief!', body: 'That was theirs. The guards are after you, and nobody here will trade until you have been away', duration: 7000 });
  return saw > 0;
}
