import { language } from '../lang.js';
import { several } from '../lang/plural.js';
import { JOB_FOR_BUILDING, JOB_OUTFITS } from './outfits.js';
import { SETTLERS } from './settlers.js';
import { TOWER_ARCHER } from './soldiers.js';
import { KEEP_DAYS, cellarDays } from './food.js';
import { makesGoods } from './structures.js';
import { AMBER_A_DAY } from '../duilt/Camp.js';

/**
 * The words in a building's pop-up that say what it is for, who works it and
 * where its goods go. Asked for directly: "validate the 33 pop ups text".
 *
 * Each line is a fact the game keeps: tests/building-words.test.mjs holds
 * them to the rules they describe. Plain words, no "Makes nothing" for a
 * building that does something else.
 */

const loose = Object.values(KEEP_DAYS);
const DAYS = { min: Math.min(...loose), max: Math.max(...loose) };
/** Blows a raider needs for one block of a claimed wall, gatehouse or watchtower (game/GameWar.js). */
export const REINFORCED = 3;
const TOUGH = `Raiders need ${REINFORCED} blows for each of its blocks.`;

/** What a building is for when it makes no goods and has no station's list to say it. */
export const STANDS_FOR = {
  foundry: 'Melt ore into metal here, in a Crucible.',
  cellar: `Food in chests and on shelves here keeps ${cellarDays(DAYS.min)} to ${cellarDays(DAYS.max)} days. In a bag it keeps ${DAYS.min} to ${DAYS.max}.`,
  market: 'Traders live here. Talk to one to buy and sell.',
  wall: `Keeps raiders out. ${TOUGH}`,
  gatehouse: `Shuts its doors by itself when a round of the war comes. ${TOUGH}`,
  fairground: 'Play the three games as often as you like. Good rounds win Fair Tickets, and the stall swaps them for prizes.',
  lookout: 'Look through the Spyglass on top to see the places past your border. Look at one for a moment and it goes on your map.',
  watchtower: `Two archers on top shoot at raiders within ${TOWER_ARCHER.range} blocks. ${TOUGH}`,
  sanctuary_white: 'Home of the sky guardian, a great stag of light. It fights for you.',
  sanctuary_black: 'Home of the stone guardian, a beast of shadow. It fights for you.',
  wizard_hut: 'A wizard lives here. Talk to the wizard for quests, spells and spores.',
  camp_hut: 'Fall in the Past and you wake here. Sleep in its bed at night.',
  dino_pen: `Rope a dinosaur and lead it in here. The first two each dig up 1 amber every 20 minutes, ${AMBER_A_DAY} in a day at most. It goes to your storehouses, or to your bag when you have none.`,
  camp_lookout: 'Raptors and the Basilisk keep out of your camp. Your map shows the amber trees near it.',
  monument: 'Makes nothing. An age goal asks for one.',
};

/**
 * Who works a building that makes goods, or what is missing before somebody
 * does. One line, where there were two that said nearly the same.
 *
 * @param d  the DuiltGame
 */
export function workerLine(d, structure, spec) {
  if (!d?.settlers || !spec || !makesGoods(spec)) return null;
  const people = d.settlers.people ?? [];
  const staffed = d.workedIds?.() ?? null; // null: it runs with nobody (Creative, or an old world's first days)
  const worker = people.find((p) => p.workId === structure.id);
  if (worker) {
    const name = worker.name ?? 'A villager';
    if (!staffed || staffed.has(structure.id)) {
      const job = JOB_OUTFITS[JOB_FOR_BUILDING[structure.type]]?.name.toLowerCase();
      return job ? `${name} works here as ${/^[aeiou]/.test(job) ? 'an' : 'a'} ${job}.` : `${name} works here.`;
    }
    if (worker.hungry) return `${name} works here but is hungry, so nothing gets made. Put food in a storehouse.`;
    return `${name} is too unhappy to work, so nothing gets made. Tap the people counter to see why.`;
  }
  if (d.sandbox) return null;
  if (staffed?.has(structure.id)) return 'A villager works here.';
  if (d.workGrace) return 'Works on its own for a few more days. After that it needs a villager.';
  const nobody = 'Nobody works here, so it makes nothing by itself.';
  if (!d.settlers.jobsOpen) return `${nobody} ${people.length ? 'Build a Work Hall and a villager will come.' : 'Build a house and a Work Hall.'}`;
  if (!people.length) return `${nobody} Build a house so a villager moves in.`;
  if (people.some((p) => p.workId == null)) return `${nobody} A free villager with a home within ${SETTLERS.workRange} blocks will come.`;
  return `${nobody} Every villager has other work. Build another house, or change jobs at the Work Hall.`;
}

/** Where a building's goods go (StructureRegistry.deliver), or null for one that makes none. */
export function goesToLine(d, spec) {
  if (!d?.structures || d.sandbox || !spec || !makesGoods(spec)) return null;
  const store = d.structures.stores?.().length > 0;
  return store ? 'Goods go to your storehouses, then to your bag.' : 'Goods go to your bag. Build a storehouse to keep them there.';
}

/** Counted with its number: 1 leaf, 5 oak logs, 3 stone. */
const MASS = /(stone|glass|coal|wool|milk|meat|leather|hide|ore|devotion|sand|dirt|clay|grass|ice|water|fibre|cotton|string|paper|marble|sunstone|nightstone)$/i;
export function counted(n, name) {
  const low = name.toLowerCase();
  if (language !== 'en') return `${n} ${n === 1 ? low : several(low)}`;
  if (n === 1) return `1 ${low === 'leaves' ? 'leaf' : low.replace(/([^s])s$/, '$1')}`;
  return `${n} ${MASS.test(low) || low.endsWith('s') ? low : `${low}s`}`;
}
