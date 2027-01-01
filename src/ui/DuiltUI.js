import { language, t as say } from '../lang.js';
import { several } from '../lang/plural.js';
import { ITEMS_BY_ID, itemName, stackLimit, isTool, isFood } from '../config/items.js';
import { missingToolIds, toolName, toolRefusal } from '../config/toolNeeds.js';
import { freshnessBar, freshnessText } from './freshness.js';
import { BOOSTS, clockOf } from '../config/drinks.js';
import { WIZARD_TALK, COIN } from '../config/magic.js'; // WIZ-3
import { WIZARD_QUESTS } from '../config/wizardQuests.js'; // WIZ-5
import { POTIONS } from '../config/potions.js'; // POT-1
import { FINAL_AGE } from '../config/ages.js';
import { askConfirm } from './Confirm.js';
import { PLAYABLE_SLOTS } from '../items/Inventory.js';
import { Granary } from '../items/Granary.js';
import { Shelf } from '../duilt/Shelves.js'; // FOOD-6
import { isJarItem } from '../duilt/Jars.js'; // FOOD-6
import { penProduce, penAnimals } from '../duilt/Ranch.js';
import { AMBER_A_DAY, amberLeft } from '../duilt/Camp.js';
import { farmSeedSlots } from '../duilt/Crops.js';
import { UNITS, UNITS_BY_ID, unitCost, soldierCap, SOLDIER_CAPS } from '../config/soldiers.js';
import { learntNames } from '../config/research.js';  // PLAY-12
import { unitStats } from '../config/soldiers.js';  // PLAY-12
import { companyPower, cityPower, forecast as marchForecast } from '../duilt/marchBattle.js';  // PLAY-12
import { RIVAL_HEX } from '../world/rivals.js';  // PLAY-12

/** What's drawn beside each kind of soldier in a barracks's line. */
const UNIT_GLYPHS = { warrior: 'sword', swordsman: 'sword', archer: 'bow', crew: 'catapult', shield_guard: 'sword' };
import { TRAIN_DAYS, MAX_SOLDIERS, ORDERS } from '../world/Defenders.js';
import { GAME_DAY_SECONDS, gameDaysText } from '../render/DayCycle.js';
import { stationName } from '../duilt/Crafting.js';
import { CROPS } from '../config/crops.js';
import { STRUCTURES, STRUCTURES_BY_ID, PRODUCIBLE_ITEMS, producesAt, intervalAt, PRODUCTION_PACE, FOREST_WOODS, forestYield, isStore, holdsAt } from '../config/structures.js';
import { maxLines } from '../structures/Factory.js';
import { BLOCKS, stationOf } from '../config/blocks.js';
import { STANDS_FOR, workerLine, goesToLine, counted } from '../config/buildingWords.js';
import { describeMade, HAND_NONE } from '../duilt/HandWork.js'; // WORK-2
import { BOARD_AGE, JOBS_UP } from '../config/board.js'; // AGE-8
import { ALL_MARKS, PRACTICE_AGE, MARKS } from '../config/practice.js'; // AGE-9
import { practiceAdvice } from '../duilt/Practice.js';
import { FAIR_GAMES, daysToFair, isFairDay } from '../config/fair.js'; // AGE-6
import { TAVERN_GAMES, tavernUnlocked, lockedText } from '../config/tavern.js'; // MINI-16
import { StationWork, usesSpots, batchSeconds } from '../duilt/StationWork.js';
import { FURNITURE_COST, howToGet, RECIPES, RECIPES_BY_ID } from '../config/recipes.js';
import { fillPictures, pictureHtml } from './buildingArt.js';
import { designsForStructure, starterDesign } from '../prefabs/HouseDesigns.js';
import { repairPlan } from '../duilt/repairs.js';
import { MAX_HUNGER } from '../survival/Hunger.js';
import { WEAR_SLOTS, SLOT_NAMES, ARMOUR_PER_POINT } from '../config/armour.js';
import { glyphSvg } from '../config/glyphs.js';
import { itemIcon } from '../config/cubes.js';
import { renderPanels } from './Panel.js';
import { TRADERS, TRADERS_BY_ID, goodsFor, restockIn, tradersFor, buysFor, sellPrice, orderSlots, PURSE } from '../config/traders.js';
import { icon } from './icons.js';
import { pixelIcon } from './pixelIcons.js';
import { bindSlotDrag } from './SlotDrag.js';
import { rectOf } from './menuZoom.js';

/** Two taps this close on one slot move the whole stack. */
const DOUBLE_TAP_MS = 300;
import { isDesktop } from './desktop.js';
import { progress as levelProgress, attackOf } from '../duilt/Levels.js'; // VIL-4, VIL-6
import { LEVELS } from '../config/levels.js';
import { guideStep, WALKED } from '../duilt/guide.js';
import { finale } from '../duilt/finale.js';

/**
 * The Duilt interface: the bag, the stomach, the claim menu and the goal list.
 *
 * Designed for the phone first and inherited by the desktop, because forty
 * touch targets next to two thumbsticks is the hardest screen in this game and
 * the one most likely to make the whole thing feel clumsy. So: no dragging —
 * tap to lift, tap to drop, hold to split. That works identically with a mouse,
 * which is why the desktop gets the phone's design rather than the reverse.
 */

const HOLD_MS = 420;
/** A phone's bench folds its tiles up once there are more than this many. */
const SLIM_OVER = 8;
/** Press and hold this long on a touch screen to pick a slot up (BAG-2). */
const LIFT_MS = 450;
/** A press that drifts this far is a scroll, not a hold. */
const LIFT_SLOP = 10;
const SLOT_SEL = '[data-slot], [data-bag-slot], [data-store-slot]';

/**
 * "a" or "an" in front of a tier name, without doubling one it already
 * carries. A quarry's tier names spell out their own article ("A Working
 * Face") so "Next level: A Working Face" reads as a phrase; a storehouse's
 * don't ("Loft"), so the same sentence needs one supplied. Lowercased first
 * since every place this is used is mid-sentence. "The High Temple" keeps its
 * own "the", and a name of several things ("Deep Workings") takes none.
 */
export function withArticle(name) {
  const lower = name.toLowerCase();
  if (language !== 'en' || /^(an?|the) /.test(lower) || /[^s]s$/.test(lower)) return lower;
  return `${/^([aeio]|u(?!ni))/.test(lower) ? 'an' : 'a'} ${lower}`;
}

/**
 * A production rate as a line you can read, or null for nothing produced.
 *
 * Most cycles are a minute or two, where restating the raw per-cycle number
 * under "a minute" is close enough to be honest; a cycle longer than that —
 * a quarry's first level, cut back to barely anything on purpose — reads by
 * the day instead, converted for real rather than relabelled, so "10 a day"
 * actually means ten a day.
 */
/**
 * One item and how many, as its icon and a number — a building's cost, a
 * recipe's ingredients and what it makes. Asked for directly: "can we have a
 * on click mobile and hover desktop for the recipes of buildings? Also bench
 * should have the icons for the items". The name and what you have against
 * it ride along as the same card the bag shows (wireSlotTip): hovered with a
 * mouse, tapped on a phone.
 *
 *   have   how many you hold, or null to leave it unsaid (what a recipe makes)
 */
/** Whether a recipe makes a machine: an item that places a station block (a Carpenter's Table, a Forge, a mill...). */
export function isMachine(recipe) {
  const block = ITEMS_BY_ID.get(recipe.output?.id)?.block;
  return block != null && !!BLOCKS.find((b) => b.id === block)?.station;
}

/** A station's name for a panel title: the block that is it ('Wood Mill'), or its id in words. */
function stationTitle(station) {
  const block = BLOCKS.find((b) => b.station === station);
  const words = stationName(station);
  return block?.name ?? words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * What "Craft what's missing" left, in two: things short of material, and
 * things whose every recipe is at a station you don't have (`bench`, by station).
 */
export function splitByStation(still, owned = []) {
  const bag = {}, bench = {};
  for (const [id, n] of Object.entries(still)) {
    const at = FURNITURE_COST.has(id) ? ['counter'] : RECIPES.filter((r) => r.output.id === id && !r.study && !r.ring).map((r) => r.station);
    const away = at.length && (FURNITURE_COST.has(id) || at.every((s) => s !== 'hand' && !owned.includes(s)));
    if (away) (bench[at[0]] ??= {})[id] = n;
    else bag[id] = n;
  }
  return { bag, bench };
}

function itemChip(id, n, { have = null, short = false } = {}) {
  const spec = ITEMS_BY_ID.get(id);
  const icon = itemIcon(spec, { size: 22 }) ?? glyphSvg(spec?.glyph, { size: 16, color: spec?.color });
  const name = itemName(id);
  const bits = [];
  if (have != null) bits.push(`You have ${have}`);
  if (short) {
    const from = howToGet(id, spec?.block != null ? name : null);
    if (from) bits.push(from);
  }
  return `<span class="cost-chip${short ? ' short' : ''}" role="button" tabindex="0" aria-label="${escapeAttr(`${n} ${name}`)}"`
    + ` data-tip="${escapeAttr(name)}" data-tip-info="${escapeAttr(bits.join('. '))}">${icon}<b>${n}</b></span>`;
}

function rateText(produces, everySeconds) {
  if (!produces || !Object.keys(produces).length || !everySeconds) return null;
  const daily = everySeconds > 300;
  const makes = Object.entries(produces)
    // Per game day, at the pace buildings actually work (PRODUCTION_PACE).
    .map(([k, v]) => counted(daily ? Math.max(1, Math.round(v * PRODUCTION_PACE * 86400 / everySeconds)) : v, itemName(k)))
    .join(', ');
  return `Makes ${makes} a ${daily ? 'day' : 'minute'}`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
const escapeAttr = escapeHtml;

/**
 * One tile for each thing, made the way you can make it here. Reported
 * directly: "two trapdoors that look the same on the bench" — the hand one
 * and the wood mill's cheaper one, side by side. Where something is made both
 * by hand and at a station (a wood mill, a stone mill), standing at the
 * station shows only the station's way; anywhere else, only the hand's. Things
 * made two ways at the same place (stone from cobblestone, or from marble)
 * all stay.
 */
export function oneWayEach(recipes) {
  const ways = new Map();
  for (const r of recipes) if (!r.study) ways.set(r.output.id, [...(ways.get(r.output.id) ?? []), r]);
  return recipes.filter((r) => {
    const same = r.study ? [] : ways.get(r.output.id);
    // The bench's own recipes: by hand, or at a placed Workbench (IMP-19).
    const bench = (o) => o.station === 'hand' || o.station === 'workbench';
    const hand = same.filter(bench), there = same.filter((o) => !bench(o) && o.atStation);
    if (!hand.length || hand.length === same.length) return true;
    if (bench(r)) return !there.some((o) => o.output.id === r.output.id && sameStuff(o, r));
    return r.atStation || !hand.some((o) => sameStuff(o, r));
  });
}
/** Whether two recipes are the same thing made two ways: the same output from the same kinds of input. */
function sameStuff(a, b) {
  const ka = Object.keys(a.inputs).sort().join(), kb = Object.keys(b.inputs).sort().join();
  return a.output.id === b.output.id && ka === kb;
}

/** A store bigger than this shows its slots a page at a time (a train's car is a thousand). */
const STORE_PAGE = 200;

/** "Ana is hungry", "Ana and Bo are hungry", "Ana, Bo and 3 others are hungry". */
export function hungryTitle(names, count = names.length) {
  const others = count - Math.min(names.length, 2);
  if (!names.length) return count === 1 ? 'Somebody is hungry' : `${count} of your people are hungry`;
  if (names.length === 1 && count === 1) return `${names[0]} is hungry`;
  if (count === 2 && names.length === 2) return `${names[0]} and ${names[1]} are hungry`;
  const named = names.length >= 2 ? `${names[0]}, ${names[1]}` : names[0];
  return `${named} and ${others} other${others === 1 ? '' : 's'} are hungry`;
}

export class DuiltUI {
  constructor(root, { game, bus, panels }) {
    this.root = root;
    // The game's own yes/no, never the browser's (ui/Confirm.js).
    this.confirm = (opts) => askConfirm(root, opts);
    this.panels = panels;
    this.game = game;
    this.bus = bus;
    this.held = null;       // slot index lifted and waiting to be placed
    this.mount();
    this.wire();
    this.bus.on('jobs:changed',()=>{
      if(this.building?.type==='work_hall' && this.panels.isOpen('panel-building')) this.renderWorkHall(this.building);
    });
  }

  /** The live Duilt state, or null in sandbox modes. */
  get duilt() {
    return this.game.duilt ?? null;
  }

  q(sel) {
    return this.root.querySelector(sel);
  }

  mount() {
    const el = document.createElement('div');
    el.id = 'duilt-layer';
    el.innerHTML = `
      <div id="hurt-flash" aria-hidden="true"></div>
      <div id="vitals" hidden>
        <!-- Ten hearts, in halves — see survival/Health.js. Not in Creative. -->
        <div class="vital vital-hearts" id="vital-health" title="Health"></div>
        <!-- FISH-3: breath, only under water and until it is back. -->
        <div class="vital vital-breath" id="vital-breath" title="Breath" hidden></div>
        <div class="vital" id="vital-hunger" title="Hunger">
          <span class="vital-icon">🍖</span>
          <div class="vital-track"><div class="vital-fill" id="hunger-fill"></div></div>
        </div>
        <!-- Drinks going (playtest, P5): one chip each, counting down. -->
        <div class="vital vital-boosts" id="vital-boosts" hidden></div>
        <!-- WIZ-4: Magic level, once the wizard has come. -->
        <div class="vital vital-magic" id="vital-magic" hidden></div>
        <!-- A barracks training somebody (asked for directly: "add the
             progress in the ui too"): who's next out, a bar, the time left. -->
        <button type="button" class="vital vital-training" id="vital-training" hidden></button>
        <!-- IMP-22: a round on, fought out of sight: how many are left, and
             an arrow to the nearest with how far (owner: "I don't see them"). -->
        <div class="vital vital-war" id="vital-war" role="status" hidden><span class="war-arrow"></span><span class="war-text"></span><span class="war-bar"><i></i></span></div>
        <button class="vital-eat" id="btn-eat" hidden>Eat</button>
        <!--
          Population sits beside hunger because it is the same kind of fact:
          how the settlement is doing, not what you are carrying. It says beds
          as well as people, and it is a button, because "0/0" is a number and
          not an answer — the answer used to be a title attribute, which is a
          hover on a desktop and nothing whatsoever on a phone.
        -->
        <!-- Your army, on the Stone path: how many, what they're doing, and
             a tap for the command wheel — follow, hold, attack, a line. -->
        <button type="button" class="vital" id="vital-army" title="Your army" hidden>
          <span class="vital-icon">⚔</span>
          <span class="vital-count" id="army-count">0</span>
          <span class="army-mode" id="army-mode"></span>
        </button>
        <!-- In disguise on the Sky Kingdom (duilt/Suspicion.js): how near you
             are to being seen through, and what's giving you away. Its own
             meter, never a toast (asked for directly). -->
        <div class="vital" id="vital-suspicion" title="Suspicion" hidden>
          <span class="vital-icon">👁</span>
          <span class="sus-bar"><span class="sus-fill" id="sus-fill"></span></span>
          <span class="sus-reason" id="sus-reason"></span>
        </div>
        <div id="army-wheel" hidden>
          <button type="button" data-army="follow">Follow</button>
          <button type="button" data-army="hold">Hold here</button>
          <button type="button" data-army="attack">Attack</button>
          <button type="button" data-army="line">Form a line</button>
        </div>
        <button type="button" class="vital" id="vital-people" title="Settlers" hidden>
          <span class="vital-icon">👤</span>
          <span class="vital-count" id="people-count">0</span>
          <span class="people-dot" id="people-dot" hidden></span><!-- PLAY-13 -->
        </button>
        <!-- LAUNCH-1: the next thing to do (duilt/guide.js). A tap opens Goals. -->
        <button type="button" id="goal-line" title="Goals" hidden><b></b><span></span><em></em></button>
      </div>

      ${renderPanels('duilt', {
        'panel-bag': `
          <input id="bag-search" class="panel-search" type="search" aria-label="Search inventory" aria-controls="bag-grid" placeholder="Search inventory…" autocomplete="off" enterkeyhint="search">
          <!--
            Two zones of the one bag, not two containers — moving between
            them is the same lift/tap gesture as rearranging either one on
            its own (renderBag/tapSlot), just able to land on either side.
            Equipped is what the hotbar actually shows; see
            Inventory.PLAYABLE_SLOTS and UIManager.buildHotbar.
          -->
          <!--
            What you're wearing (Phase 7b): head, body, legs and a ring.
            The same lift-and-drop as the bag — lift a piece, tap its place
            to put it on; tap something you're wearing to take it off.
          -->
          <!--
            Your skills, always in sight (backlog batch 2: "bring the skills
            back — foraging and the rest seem to have disappeared from view").
            Tap the row for the whole of each.
          -->
          <div id="bag-loadout">
          <button class="bag-skills" id="bag-skills" hidden></button>
          <div class="bag-section-head">Wearing <span class="sub" id="armour-sum"></span></div>
          <div id="bag-wear-grid" class="bag-wear-grid"></div>
          <div class="bag-section-head">Equipped <span class="sub">— what the hotbar shows, in order</span></div>
          <div id="bag-hotbar-grid" class="bag-hotbar-grid"></div>
          </div>
          <div class="bag-section-head" id="bag-grid-label">Your bag</div>
          <div id="bag-grid"></div>
          <div id="bag-detail"></div>`,
        'panel-store': `
          <!--
            Both containers on one screen, because moving a thing between them
            is the only reason to be here. Two panels would mean remembering
            what was in the other one. On a desktop they stand side by side,
            each scrolling on its own (asked for directly: "In desktop we
            should show both as we do in the same pop up, but we need to take
            a look into scrolling beahaviours as they look odd"); on a phone
            one above the other, the bag folded.
          -->
          <div class="split-cols">
          <section class="split-col" data-drop="store">
          <div class="store-head">
            <span id="store-where">On the shelves</span>
            <button class="secondary" id="btn-store-sort">Sort</button>
            <button class="secondary" id="btn-store-all">Put it all in</button>
          </div>
          <!--
            What it would take to make it bigger, said where you are standing
            when you notice it is too small. An upgrade you have to go and read
            about somewhere else is an upgrade nobody finds.
          -->
          <div id="store-next" class="store-next" hidden></div>
          <div id="store-grid"></div>
          <!--
            What this shed refuses to take from a building's own payout, so one
            fast producer stops crowding the rest out of it. Manual moves are
            never blocked — this only steers deliver(), see StructureRegistry.
          -->
          <div id="store-routing" class="store-routing" hidden>
            <button type="button" class="store-fold" id="btn-store-routing" aria-expanded="false">
              <span>Won't take from deliveries</span><span id="store-routing-count" class="store-fold-count"></span><span class="store-fold-arrow" aria-hidden="true">▸</span>
            </button>
            <div id="store-routing-chips" class="store-routing-chips" hidden></div>
          </div>
          </section>
          <section class="split-col split-bag" data-drop="bag">
          <div class="store-head"><span>Equipped</span></div>
          <div id="store-hotbar-grid"></div>
          <!--
            Asked for directly: "Storage when open, I'd like to see the list of
            the storage bigger, and collapse my inventory below". The shelves
            get the room; the bag folds up under them, a tap away.
          -->
          <button type="button" class="store-fold" id="btn-store-bag" aria-expanded="false">
            <span>In your bag</span><span id="store-bag-count" class="store-fold-count"></span><span class="store-fold-arrow" aria-hidden="true">▸</span>
          </button>
          <div id="store-bag-grid" hidden></div>
          </section>
          </div>`,
        'panel-stores': `
          <!--
            The storage controller: every storehouse's shelves as one list,
            searched like the bench is. A tap takes a stack into the bag from
            wherever it is kept; nobody needs to know which shed.
          -->
          <div class="split-cols">
          <section class="split-col" data-drop="stores">
          <div class="store-head">
            <span id="stores-where"></span>
            <button class="secondary" id="btn-stores-all">Put it all away</button>
          </div>
          <input id="stores-search" class="panel-search" type="search" placeholder="Search — planks, iron, seeds…" autocomplete="off" enterkeyhint="search">
          <div id="stores-list" class="recipe-grid"></div>
          </section>
          <!--
            Your bag, to put things away from here too (asked for directly:
            "the storage manager block, it would be nice to have the ability
            to push things here too that would go to the storages"). A tap
            sends a stack to the storehouses — onto shelves that already keep
            it first.
          -->
          <section class="split-col split-bag" data-drop="bag">
          <div class="store-head"><span>Equipped</span></div>
          <div id="stores-hotbar-grid" class="store-slots"></div>
          <button type="button" class="store-fold" id="btn-stores-bag" aria-expanded="false">
            <span>In your bag</span><span id="stores-bag-count" class="store-fold-count"></span><span class="store-fold-arrow" aria-hidden="true">▸</span>
          </button>
          <div id="stores-bag-grid" class="store-slots" hidden></div>
          </section>
          </div>`,
        'panel-town': `
          <!-- PLAY-13: one row a villager, worst mood first. -->
          <div id="town-head" class="town-head"></div>
          <div id="town-list" class="town-list"></div>`,
        'panel-claim': `
          <div id="claim-list"></div>`,
        'panel-buildings': `
          <!--
            Two ways in, because a claim is either something you stacked up or
            something you dug. "Claim what I framed" follows the wall you are
            pointing at for its footprint and lets you set the height yourself,
            growing up from the block you're on — the one you actually stand at
            while building. "Claim an area" draws a footprint from two corners
            instead and reads its own height off whatever is there, which is
            the only thing that works for a hole: a quarry has no wall to point
            at, and the fill will not go below the ground it started at.
          -->
          <div class="claim-ways">
            <div><button class="secondary claim-column" id="btn-claim-column">Claim what I framed</button>
            <div class="export-note"><span class="for-mouse">Point at a wall you built. Scroll to set how tall, then press Break.</span><span class="for-touch">Point at a wall you built, set how tall, then tap it.</span></div></div>
            <div><button class="secondary claim-area" id="btn-claim-area">Claim an area</button>
            <div class="export-note"><span class="for-mouse">Tap one corner of it and then the opposite corner. Use this for anything you dug out — a quarry, a mine, a farm.</span><span class="for-touch">Tap two opposite corners. For a quarry, a mine or a farm.</span></div></div>
          </div>
          <input id="buildings-search" class="panel-search" type="search" placeholder="Search — a farm, stone, settlers…" autocomplete="off" enterkeyhint="search">
          <div id="buildings-show" class="show-row" role="group" aria-label="Which buildings"></div>
          <div id="buildings-list"></div>`,
        'panel-bench': `
          <div id="bench-station" class="export-note" hidden></div>
          <input id="bench-search" class="panel-search" type="search" placeholder="Search — an axe, planks, stone…" autocomplete="off" enterkeyhint="search">
          <div id="bench-list"></div>`,
        'panel-building': `
          <div id="building-body"></div>`,
        'panel-trade': `
          <div id="trade-switch" class="trade-switch" role="group" aria-label="Buy or sell">
            <button class="secondary" data-trade-tab="buy" aria-pressed="true">Buy</button>
            <button class="secondary" data-trade-tab="sell" aria-pressed="false">Sell</button>
          </div>
          <div id="trade-coins" class="trade-coins"></div>
          <div id="trade-orders"></div>
          <div id="trade-list" class="recipe-grid"></div>`,
        'panel-wizard': `
          <div id="wizard-tabs" class="trade-switch" role="group" aria-label="Wizard">
            <button class="secondary" data-wiz-tab="talk">Talk</button>
            <button class="secondary" data-wiz-tab="shop">Shop</button>
            <button class="secondary" data-wiz-tab="quests">Quests</button>
            <button class="secondary" data-wiz-tab="recipes">Recipes</button>
          </div>
          <div id="wizard-body"></div>`,
        'panel-mover': `
          <div id="mover-body"></div>`,
        'panel-winch': `
          <div id="winch-body"></div>`,
        'panel-drill': `
          <div id="drill-body"></div>`,
        'panel-finish': `
          <div id="finish-body"></div>`,
        'panel-skills': `
          <div id="skills-list"></div>`,
      })}
    `;
    this.root.appendChild(el);
    this.el = el;
  }

  wire() {
    this.el.querySelectorAll('[data-close]').forEach((b) =>
      b.addEventListener('click', () => this.closePanel(b.dataset.close)));
    this.q('#btn-eat').addEventListener('click', () => this.eat());
    this.q('#vital-people').addEventListener('click', () => this.sayPeople());
    this.q('#vital-army').addEventListener('click', () => { const w = this.q('#army-wheel'); w.hidden = !w.hidden; });
    this.el.querySelectorAll('[data-army]').forEach((b) => b.addEventListener('click', () => {
      this.q('#army-wheel').hidden = true;
      this.game.commandArmy(b.dataset.army);
    }));
    this.q('#btn-claim-column').addEventListener('click', () => this.game.beginClaimColumn());
    this.q('#btn-claim-area').addEventListener('click', () => this.game.beginClaimSelection());
    this.q('#btn-store-all').addEventListener('click', () => this.storeEverything());
    this.q('#btn-store-sort').addEventListener('click', () => this.sortStore());
    this.q('#btn-store-bag').addEventListener('click', () => {
      this.storeBagOpen = !this.storeBagOpen;
      this.renderStore();
    });
    this.q('#btn-store-routing').addEventListener('click', () => {
      this.storeRoutingOpen = !this.storeRoutingOpen;
      this.renderStore();
    });
    this.q('#btn-stores-all').addEventListener('click', () => this.storeAllAway());
    this.q('#btn-stores-bag').addEventListener('click', () => {
      this.storesBagOpen = !this.storesBagOpen;
      this.renderStores();
    });
    this.q('#stores-search').addEventListener('input', () => this.renderStores());
    this.q('#bag-search').addEventListener('input', () => {
      this.q('#bag-grid').scrollTop = 0;
      this.renderBag();
    });
    this.wireSlotDrag();
    this.wireSlotTip();
    this.wireSlotCarry();

    this.bus.on('inventory:change', () => {
      // Only while it's open: it's drawn afresh when it opens (onOpen). A
      // Creative kit, hundreds of things added one by one, redrew the whole
      // closed bag hundreds of times, most of a slow load (reported
      // directly: "The game is taking too long to load").
      if (this.panels.isOpen('panel-bag')) this.renderBag();
      this.renderHealth();
      this.renderVitals();
      // A storehouse is an Inventory too, so its own changes come through
      // here — and so does the bag half of the store screen.
      if (this.panels.isOpen('panel-store')) this.renderStore();
      if (this.panels.isOpen('panel-stores')) this.renderStores();
      this.onBagChanged?.();
    });
    this.bus.on('hunger:change', () => this.renderVitals());
    // WIZ-2: the wizard has moved in.
    this.bus.on('wizard:arrived', () => this.bus.emit('toast', { kind: 'challenge', title: 'A wizard has moved in', body: 'Talk to him at the hut. Magic has begun.' }));
    this.bus.on('health:change', ({ hurt }) => {
      this.renderHealth();
      if (hurt) this.flashHurt(false);
    });
    // Claiming and losing a building both change how many houses there are,
    // which is the number the people pill is counting against.
    this.bus.on('structure:claimed', () => this.renderVitals());
    this.bus.on('structure:broken', () => this.renderVitals());
    this.bus.on('structure:stalled', ({ structures }) => {
      // Said once, then not again until something changes: this fires every
      // five seconds while the shelves are full, and the fix takes a walk.
      if (this.saidStalled) return;
      this.saidStalled = true;
      this.bus.emit('toast', {
        kind: 'xp',
        title: structures.length === 1 ? 'A building has nowhere to put what it made'
          : `${structures.length} buildings have nowhere to put what they made`,
        body: 'Nothing is lost — it waits until your bag or a storehouse has room',
      });
    });
    this.bus.on('structure:produced', () => { this.saidStalled = false; });
    // Fired by StructureRegistry.evolve (a level reached by pressing the
    // button, not the instant the blocks qualified) and by retier's own
    // automatic drop the other way, if an edit costs a building the rung it
    // was standing on. `name`/`slots` used to always mean a storehouse's own
    // words — evolve fires for a producer's level too now, so this reads
    // the actual building's name instead of assuming one.
    this.bus.on('structure:upgraded', ({ structure, name, slots, blurb }) => {
      if (this.panels.isOpen('panel-store')) this.renderStore();
      if (this.building?.id === structure?.id) this.showBuilding(structure, this.buildingActionsCache);
      const kind = STRUCTURES_BY_ID.get(structure?.type)?.name?.toLowerCase() ?? 'building';
      this.bus.emit('toast', {
        kind: 'achievement',
        title: `Your ${kind} is now ${withArticle(name)}`,
        body: slots ? `${blurb} ${slots} slots.` : blurb,
      });
    });
    this.bus.on('research:done', ({ name }) => {
      this.bus.emit('toast', { kind: 'achievement', title: `${name} learnt`, body: 'You can raise an Engineering Centre now' });
    });
    this.bus.on('structure:sown', ({ structure }) => {
      if (this.building?.id === structure?.id) this.showBuilding(structure, this.buildingActionsCache);
    });
    this.bus.on('duilt:training', ({ structure }) => {
      if (this.building?.id === structure?.id) this.showBuilding(structure, this.buildingActionsCache);
    });
    this.bus.on('structure:downgraded', ({ structure, name, blurb }) => {
      if (this.panels.isOpen('panel-store')) this.renderStore();
      if (this.building?.id === structure?.id) this.showBuilding(structure, this.buildingActionsCache);
      const kind = STRUCTURES_BY_ID.get(structure?.type)?.name?.toLowerCase() ?? 'building';
      this.bus.emit('toast', {
        kind: 'xp',
        title: `Your ${kind} dropped back to ${withArticle(name)}`,
        body: `${blurb} Build it back up to reach the next level again.`,
      });
    });
    this.bus.on('settler:left', () => this.renderVitals());
    this.bus.on('settler:hungry', ({ count, names = [] }) => {
      this.renderVitals();
      // Said when somebody new goes hungry, not every meal: the HUD carries
      // it from then on and a toast every 90 seconds is nagging.
      const who = names.join('|') || String(count);
      if (this.saidHungry === who) return;
      this.saidHungry = who;
      this.bus.emit('toast', {
        kind: 'xp',
        // Gently (backlog batch 3, #10): nobody leaves and nobody starves;
        // fed, they just work better. Named, with a button to feed them
        // (asked for directly: "alert the user a villager is hungry which
        // and a button in the notification to give it food").
        title: hungryTitle(names, count),
        body: 'There was nothing to eat. Fill the granary, or give them some from your bag — fed, they work better.',
        action: { label: 'Give food', onClick: () => this.giveFood() },
        // Longer than a button's usual seven seconds: it's worth catching.
        duration: 12000,
      });
    });
    this.bus.on('settler:fed', () => { this.saidHungry = null; this.renderVitals(); });
    this.wireMood(); // PLAY-13
    this.bus.on('settler:arrived', ({ settler, population }) => {
      this.renderVitals();
      this.bus.emit('toast', {
        kind: 'challenge',
        title: `${settler.name} moved in`,
        body: `${population} living here now`,
      });
    });
  }

  // ---- visibility ----

  setActive(on) {
    this.q('#vitals').hidden = !on;
    if (on) this.renderVitals();
    else this.panels.closeAll();
  }

  /**
   * These panels live in the same registry as every other one, so opening and
   * closing goes through it. What stays here is only what is particular to
   * them: what to draw on the way in, and what to forget on the way out.
   */
  populate(id) {
    if (id === 'panel-bag') this.renderBag();
    if (id === 'panel-store') this.renderStore();
    if (id === 'panel-skills') this.renderSkills();
    // Ready ones first, in the order they were in when it opened: a list that
    // re-sorts itself as you make things moves what is under your thumb.
    if (id === 'panel-buildings') { this.buildFirst = this.buildOpen = null; this.renderBuildings(); }
    if (id === 'panel-bench') { this.benchFirst = this.benchOpen = null; this.renderBench(); }
    if (id === 'panel-finish') this.renderFinish();
    if (id === 'panel-town') this.openTownPanel(); // PLAY-13
  }

  onPanelClosed(id) {
    this.hideSlotTip();
    if (id === 'panel-town') this.closeTownPanel(); // PLAY-13
    // Closing a popup cancels its unpaid work, even if its DOM is reused.
    this.q('#' + id)?.querySelectorAll('.craft-work').forEach(work => work.remove());
    if (id === 'panel-bag') this.held = null;
    this.cancelCarry();
    if (id === 'panel-building') { this.building = null; this.warPick = null; }  // PLAY-12: the picker is forgotten too
    // The open storehouse is forgotten on the way out, so the next one you
    // walk up to cannot be answered with the last one's shelves.
    if (id === 'panel-store') this.store = null;
  }

  /**
   * What a level still wants, the way a recipe's ingredients are shown
   * (asked for directly: "let's use the same pattern for needed items with
   * icons and the pill too"): a pill per thing, with how many. Lights and
   * chests say Evolve puts them in from your bag, and whether you hold
   * enough; what's built into the walls says to build it in with Change
   * it; anything that isn't an item at all (a bigger room) stays a line.
   */
  /**
   * Evolving a building: one price and a button (asked for directly:
   * "buildings should have a cost to evolve just like for building, and I
   * click evolve and it should evolve the building"). The price is the
   * level's own bill plus whatever it still needs, as items — Evolve pays
   * it from the bag and the building goes up a level, lights and chests put
   * in where there's room. Building those needs in yourself (with Change)
   * is still the other way, folded away underneath.
   *
   * `attr` is the button's data attribute, so a panel can wire its own.
   */
  evolveHtml(structure, next, { attr = 'data-evolve', label = null } = {}) {
    const d = this.duilt;
    const plan = d?.evolvePlan(structure, { dry: true }) ?? null;
    const ready = !!plan?.ok;
    const bill = plan?.bill ?? next?.cost ?? {};
    const pills = Object.entries(bill).map(([id, n]) => {
      const have = d?.inventory.countOf(id) ?? 0;
      return itemChip(id, n, { have, short: !d?.sandbox && have < n });
    }).join('');
    // Short of something there's a recipe for: one press makes it from
    // what's in your bag (asked for directly: "a craft button").
    const short = plan?.short ?? {};
    const craftable = !ready && this.craftable(short);
    return `
      ${pills ? `<p class="evolve-cost">Cost <span class="recipe-cost">${pills}</span></p>` : '<p class="dim">Free — it already has everything it needs.</p>'}
      ${craftable ? '<button class="secondary building-craft-missing" data-craft-missing>Craft what\'s missing</button>' : ''}
      <button class="${ready ? 'primary' : 'secondary cannot'} building-evolve" ${attr}>${escapeHtml(label ?? `Evolve to ${next.name}`)}</button>
      ${this.needsHtml(next)}`;
  }

 /**
   * The way to the other god's cube, from your Sanctuary (world/godCube.js):
   * open once the big wars are won, and said why not until then.
   */
  cubeHtml(floors = false) {
    const d = this.duilt;
    if (!d) return '';
    const refuse = d.cubeRefuses();
    return `<div class="building-sec">
      <p class="building-line"><strong>${d.otherGod === 'dark' ? 'The stone god' : 'The sky god'}</strong> — the god you didn't choose, in his cube beyond the world.</p>
      ${refuse ? `<p class="dim">${escapeHtml(refuse)}</p>` : `<p class="dim">${d.cube.stage ? 'He remembers you: the fight goes on from the stage you had reached.' : 'Beat him, or take his stash and get out alive.'}</p>`}
      <button class="${refuse ? 'secondary cannot' : 'primary'}" data-cube${refuse ? ' disabled' : ''}>Step through to his cube</button>
    </div>${floors ? `<div class="building-sec">
      <p class="building-line"><strong>The floors under the library</strong> — ${d.depths.cleared ? escapeHtml(`you have beaten ${d.depths.cleared}. The next one is harder.`) : 'rooms that change every time, and a guardian with a rune at the end.'}</p>
      <button class="primary" data-floors>${escapeHtml(`Go down to floor ${d.depths.next}`)}</button>
    </div>` : ''}`;
  }

  /**
   * "Craft what's missing": what the next level is short of, made from
   * what's in the bag — DuiltGame.craftMissing — and said: what was made,
   * and what couldn't be. `structure` is the building whose next level it
   * is, or a function giving the whole bill itself (a ready-made building's
   * card, see renderBuildings). The button is `[data-craft-missing]`, or
   * `sel` for a list with one on every card.
   *
   * The whole bill goes in, not just what's short of it: what the bill
   * takes as it is (the house's own wood) is then held back, never made
   * into something else on it.
   */
  wireCraftMissing(root, structure, redraw, sel = '[data-craft-missing]') {
    root.querySelectorAll(sel).forEach((btn) => btn.addEventListener('click', () => {
      const d = this.duilt;
      const want = (typeof structure === 'function' ? structure(btn) : d?.evolvePlan(structure, { dry: true })?.bill) ?? {};
      if (!d || !Object.keys(d.inventory.missing(want)).length) return redraw();
      const { made, still, full = {} } = d.craftMissing(want, { position: this.game?.player?.position ?? null });
      const list = (o) => Object.entries(o).map(([id, n]) => `${n} ${itemName(id).toLowerCase()}`).join(', ');
      const anything = Object.keys(made).length;
      // A bed is never short of wood in the bag: it is made at a Carpenter's Table, and the toast names the table.
      const { bag, bench } = splitByStation(still, d.stationsOwned(this.game?.player?.position ?? null));
      for (const id of Object.keys(full)) delete bag[id];
      const short = Object.keys(bag).length, body = [];
      if (Object.keys(full).length) body.push(`No room in your bag for ${list(full)}: empty a slot, or put things in a chest`);
      if (short) body.push(anything ? `Couldn't make ${list(bag)} — not enough in your bag` : `Not enough in your bag for ${list(bag)}`);
      for (const [station, items] of Object.entries(bench)) body.push(`Make ${list(items)} at this station: ${stationTitle(station)}`);
      this.bus.emit('toast', anything
        ? { kind: 'challenge', title: `Made ${list(made)}`, body: body.join('. ') || 'Everything it needs is in your bag' }
        : { kind: 'xp', title: 'Nothing could be made', body: body.join('. ') });
      redraw();
    }));
  }

  /** Whether anything in `short` has a recipe — so "Craft what's missing" has something to try. */
  craftable(short) {
    return Object.keys(short ?? {}).some((id) => RECIPES.some((r) => r.output.id === id && !r.study));
  }

  /** The other way to a level: what to build in, folded away under the button. */
  needsHtml(next) {
    const wants = next?.wants ?? [];
    if (!wants.length) return '';
    return `<details class="evolve-diy"><summary>Or build it yourself</summary>
      <ul class="evolve-todo">${wants.map((w) => `<li>${escapeHtml(w.say)}</li>`).join('')}</ul>
      <p class="dim evolve-note">Press Change and build these in — it levels up by itself, and only the level's own cost is taken.</p>
    </details>`;
  }

  /**
   * The building you are pointing at, and what you can do to it.
   *
   * Claimed buildings are locked, so this is the only way to change one. Two
   * doors out: unlock it and edit the blocks yourself, or release the claim
   * entirely and have the blocks back as ordinary blocks.
   */
  showBuilding(structure, actions = {}) {
    this.building = structure;
    // Kept so an event that changes this exact building (evolving it,
    // losing a level) can redraw the open panel with the same handlers
    // rather than needing Game.js's action factory reached from here.
    this.buildingActionsCache = actions;
    const spec = STRUCTURES_BY_ID.get(structure.type);
    const body = this.q('#building-body');
    const sub = this.q('#building-sub');
    if (!body) return;

    const locked = structure.locked !== false;
    // Its name is the title; nothing under it — the popup says the rest.
    const title = this.q('#building-title');
    if (title) title.textContent = spec?.name ?? 'Building';
    if (sub) { sub.textContent = ''; sub.hidden = true; }

    // Asked for directly: "architecture of info needs improvement as today
    // we have lots of actions below in each building ... Maybe evolve won't
    // be on the footer." So the popup reads top to bottom as the building:
    // what it makes, then its level with Evolve right under what that level
    // needs, then what's made here — and the few things you can do *to* the
    // building (open, move, change, delete) as a small row of tools at the
    // very bottom. Nothing to close it but the cross.
    try {
      body.innerHTML = this.buildingBodyHtml(structure, spec, locked);
    } catch (err) {
      // A building that can't be drawn mustn't take the game down with it:
      // say so, keep the tools to move or delete it, and log what broke.
      console.error('Building panel', structure?.type, err);
      body.innerHTML = `<div class="building-state bad">This building's details couldn't be shown (${escapeHtml(err?.message ?? 'unknown error')}).</div>${this.buildingToolsHtml(structure, spec, locked, null)}`;
    }

    if (structure.type==='work_hall') this.renderWorkHall(structure);
    body.querySelector('[data-evolve]')?.addEventListener('click', () => actions.onEvolve?.());
    body.querySelector('[data-repair]')?.addEventListener('click', () => actions.onRepair?.());
    this.wireCraft(body, () => this.building?.id === structure.id && this.showBuilding(structure, this.buildingActionsCache));
    body.querySelectorAll('[data-open-station]').forEach((b) => b.addEventListener('click', () => {
      const [x, y, z] = b.dataset.openStation.split(',').map(Number), at = { x, y, z };
      this.closePanel('panel-building');
      if (b.dataset.station === 'counter') this.game.startCounter?.(at);
      else if (b.dataset.station === 'crucible') this.game.startCrucible?.(at);
      else if (b.dataset.station === 'kiln_oven') this.game.startKilnOven?.(at);
      else if (b.dataset.station === 'dehydrator') this.game.startDehydrator?.(at); // PLAY-16
      else if (b.dataset.station === 'cauldron') this.game.startCauldron?.(at); // PLAY-19
      else this.game.ui.openBench('', b.dataset.station, at);
    }));
    if (body.querySelector('[data-spot]')) this.wireSpot(body, `s:${structure.id}`, () => this.building?.id === structure.id && this.showBuilding(structure, this.buildingActionsCache), 'panel-building');
    this.wireCraftMissing(body, structure, () => this.building?.id === structure.id && this.showBuilding(structure, this.buildingActionsCache));
    body.querySelectorAll('[data-sow]').forEach((b) => b.addEventListener('click', () => actions.onSow?.(b.dataset.sow)));
    body.querySelectorAll('[data-unsow]').forEach((b) => b.addEventListener('click', () => actions.onUnsow?.(b.dataset.unsow)));
    this.wireHandWork(body, structure); // WORK-2
    body.querySelector('[data-farm-compost]')?.addEventListener('click', () => actions.onCompostFarm?.());
    body.querySelector('[data-forest-wood]')?.addEventListener('change', (e) => {
      const r = this.duilt?.setForestWood(structure.id, e.target.value);
      if (!r?.ok) this.bus.emit('toast', { kind: 'xp', title: r?.reason ?? 'Could not change that' });
      else this.game.editedAt = Date.now();
      this.showBuilding(structure, this.buildingActionsCache);
    });
    body.querySelectorAll('[data-train]').forEach((b) => b.addEventListener('click', () => actions.onTrain?.(b.dataset.train)));
    if (structure.type === 'market') this.wireOrderCancel(body, structure.id, () => this.building?.id === structure.id && this.showBuilding(structure, this.buildingActionsCache));
    if (structure.type === 'factory') this.wireFactoryLines(body, structure); // PLAY-11
    body.querySelectorAll('[data-soldier-order]').forEach((b) => b.addEventListener('click', () => actions.onSoldierOrder?.(b.dataset.soldierOrder)));
    this.wireWarHall(body, structure);  // PLAY-12
    body.querySelector('[data-cube]')?.addEventListener('click', () => { this.closePanel('panel-building'); actions.onCube?.(); });
    body.querySelector('[data-floors]')?.addEventListener('click', () => { this.closePanel('panel-building'); actions.onFloors?.(); }); // END-3
    if ((structure.type === 'barracks' || structure.type === 'military') && this.duilt) {
      const t = this.duilt.defenders.barracks(structure.id);
      this.barracksShape = `${t.roster.length}/${t.queue.length}`;
      if (!this.barracksTimer) this.barracksTimer = setInterval(() => this.tickBarracks(), 500);
    }
    body.querySelector('[data-store]')?.addEventListener('click', () => actions.onOpenStore?.());
    body.querySelector('[data-stores]')?.addEventListener('click', () => actions.onOpenStores?.());
    body.querySelector('[data-move]')?.addEventListener('click', () => actions.onMove?.());
    body.querySelector('[data-change]')?.addEventListener('click', () => actions.onChange?.());
    body.querySelector('[data-delete]')?.addEventListener('click', () => {
      this.confirm({ title: `Delete this ${spec?.name?.toLowerCase() ?? 'building'}?`, body: 'Its blocks stay where they are.', ok: 'Delete', danger: true })
        .then((yes) => { if (yes) actions.onDelete?.(); });
    });
  }

  // ---- PLAY-11: the Factory's lines ----

  /** One <option> list for a line: Off, then what the stores can feed, then the rest; a search narrows it. */
  factoryOptionsHtml(row, query = '') {
    const q = query.trim().toLowerCase();
    const label = (r) => `${r.name} ×${r.count}`;
    const match = (r) => !q || r.id === row.recipe || label(r).toLowerCase().includes(q) || itemName(r.output).toLowerCase().includes(q);
    const list = row.recipes.filter(match).sort((a, b) => (b.stocked - a.stocked) || label(a).localeCompare(label(b)));
    return `<option value="" ${row.recipe ? '' : 'selected'}>Off</option>${list.map((r) => {
      const taken = r.takenBy && r.id !== row.recipe;
      return `<option value="${escapeAttr(r.id)}" ${r.id === row.recipe ? 'selected' : ''} ${taken ? 'disabled' : ''}>${escapeHtml(label(r))}${taken ? ` (the ${escapeHtml(r.takenBy)} line makes this)` : r.stocked ? '' : ' (stores short)'}</option>`;
    }).join('')}`;
  }

  /** A line's state, said plainly: Off, Running, Waiting for..., or stalled. */
  factoryStateHtml(row) {
    if (!row.recipe) return '';
    if (row.stalled) return '<p class="building-line bad">Stopped: no room in the storehouses or your bag.</p>';
    if (row.short.length) {
      const want = row.short.map((x) => `${x.n} ${itemName(x.item).toLowerCase()} (${x.have} in stores)`).join(', ');
      return `<p class="building-line bad">Waiting for ${escapeHtml(want)}.</p>`;
    }
    return '<p class="building-line ok">Running.</p>';
  }

  /** The Lines section: one row per machine kind inside, each with its recipe picker. */
  factoryLinesHtml(structure) {
    const data = this.duilt?.factoryLines(structure.id);
    if (!data) return '';
    this.factoryRows = data.rows;
    const perDay = (n) => Math.round(n * PRODUCTION_PACE * 10) / 10;
    const rows = data.rows.map((row) => `
      <div class="factory-line" data-factory-line="${escapeAttr(row.station)}">
        <div class="factory-line-head"><strong>${escapeHtml(row.name)}</strong>
          <span class="factory-rate">${row.recipe ? `${perDay(row.daily)} ${escapeHtml(itemName(row.output).toLowerCase())} a day` : ''}</span></div>
        ${row.recipes.length > 20 ? `<input type="search" class="factory-search" data-factory-search="${escapeAttr(row.station)}" placeholder="Search ${row.recipes.length} recipes" aria-label="Search the ${escapeAttr(row.name)} recipes">` : ''}
        <select data-factory-pick="${escapeAttr(row.station)}" aria-label="What the ${escapeAttr(row.name)} line makes">${this.factoryOptionsHtml(row)}</select>
        ${this.factoryStateHtml(row)}
      </div>`).join('');
    return `<div class="building-sec factory-lines">
      <div class="building-sec-head"><h4>Lines</h4><span class="level-pill">${data.running} of ${data.max} running</span></div>
      ${data.rows.length ? rows : '<p class="building-line">Place machines inside: a Workbench, a Planing Bench, a Stone Mill...</p>'}
      <p class="dim">Each line takes its materials from your storehouses and sends what it makes to them, then your bag.</p>
    </div>`;
  }

  wireFactoryLines(body, structure) {
    body.querySelectorAll('[data-factory-pick]').forEach((sel) => sel.addEventListener('change', () => {
      const r = this.duilt?.setFactoryLine(structure.id, sel.dataset.factoryPick, sel.value || null);
      if (!r?.ok) this.bus.emit('toast', { kind: 'xp', title: r?.reason ?? 'Could not change that' });
      else if (this.game) this.game.editedAt = Date.now();
      this.showBuilding(structure, this.buildingActionsCache);
    }));
    body.querySelectorAll('[data-factory-search]').forEach((input) => input.addEventListener('input', () => {
      const row = this.factoryRows?.find((x) => x.station === input.dataset.factorySearch);
      const sel = body.querySelector(`[data-factory-pick="${input.dataset.factorySearch}"]`);
      if (row && sel) sel.innerHTML = this.factoryOptionsHtml(row, input.value);
    }));
  }
  // PLAY-11 end

  /** IMP-33: which wood a forest grows, white and dark from Age 3. */
  forestWoodHtml(structure) {
    const d = this.duilt, age = d?.sandbox ? Infinity : d?.age ?? 1;
    const open = Object.entries(FOREST_WOODS).filter(([, w]) => w.age <= age);
    if (open.length < 2) return '';
    const now = structure.wood ?? 'oak';
    return `<label class="building-line">Grows
      <select data-forest-wood aria-label="Which wood this forest grows">${open.map(([k, w]) => `<option value="${k}" ${k === now ? 'selected' : ''}>${escapeHtml(w.name)}</option>`).join('')}</select></label>`;
  }

  /** What the next level gives, for a building whose level isn't told by what it makes. */
  nextLevelHtml(structure, spec, level) {
    const next = level.next, tier = (level.tier ?? 0) + 1;
    const say = structure.type === 'market' ? `${tradersFor(tier).length} traders and ${orderSlots(tier)} sell orders`
      : structure.type === 'factory' ? `${maxLines(tier)} lines at once, each making ${next.yield}× as much as at first`
      : structure.type === 'barracks' || structure.type === 'military' ? `room for ${SOLDIER_CAPS[tier]}`
      : spec?.fromCrops ? `room for ${farmSeedSlots({ tier })} crops, and ${next.yield}× as much as at first`
      : isStore(spec) ? `${holdsAt(spec, tier)} slots`
      : next.yield > 1 ? `${next.yield}× as much as at first` : '';
    return say ? `<p class="dim">Then: ${say}.</p>` : '';
  }

  buildingBodyHtml(structure, spec, locked) {
    const d = this.duilt;
    const summary = d?.storeSummary(structure) ?? null;
    const level = d?.levelSummary(structure) ?? null;
    const made = this.makesOf(structure, spec, level);
    const does = this.buildingDoes(structure, spec, level, summary);
    const next = level?.next;
    const nextMade = next?.rate ? this.makesOf(structure, { ...spec, fromCrops: false, fromAnimals: false }, { rate: next.rate })
      : next && (spec?.fromCrops || spec?.fromAnimals) ? this.makesOf(structure, spec, { yield: next.yield }) : null;
    const levelSec = !level ? '' : `
      <div class="building-sec building-level">
        <div class="building-sec-head"><h4>Level</h4><span class="level-pill">${escapeHtml(level.name)}</span></div>
        ${!next ? '<p class="dim">Top level.</p>' : `
          <p class="level-next">Next: <strong>${escapeHtml(next.name)}</strong></p>
          ${nextMade ? this.makesHtml(nextMade, 'Then makes') : this.nextLevelHtml(structure, spec, level)}
          ${this.evolveHtml(structure, next)}`}
      </div>`;
    return `
      ${this.damageHtml(structure)}
      <div class="building-sec">
        ${this.makesHtml(made)}
        ${does.map((t) => `<p class="building-line">${escapeHtml(t)}</p>`).join('')}
        ${summary || spec?.stores ? `<div class="building-inline">
          ${summary ? `<button class="primary" data-store>Open</button>` : ''}
          ${spec?.stores ? `<button class="${summary ? 'secondary' : 'primary'}" data-stores>Every storehouse</button>` : ''}
        </div>` : ''}
      </div>
      ${spec?.woods ? this.forestWoodHtml(structure) : ''}
      ${spec?.fromCrops ? this.farmSeedsHtml(structure) : ''}
      ${this.handWorkHtml(structure) /* WORK-2 */}
      ${structure.type === 'war_hall' ? this.warHallHtml(structure) : '' /* PLAY-12 */}
      ${structure.type === 'barracks' || structure.type === 'gatehouse' || structure.type === 'watchtower' ? this.practiceHtml() : '' /* AGE-9 */}
      ${structure.type === 'barracks' || structure.type === 'military' ? this.barracksHtml(structure) : ''}
      ${structure.type === 'workshop' || structure.type === 'foundry' || structure.type === 'kiln' ? this.workshopHtml(structure) : ''}
      ${structure.type === 'kiln' ? this.firingHtml(structure, spec) : ''}
      ${structure.type === 'market' ? `<div class="building-sec">${this.sellOrdersHtml(structure)}</div>` : ''}
      ${structure.type === 'sanctuary_white' || structure.type === 'sanctuary_black' ? this.cubeHtml(!!this.buildingActionsCache?.onFloors) : ''}
      ${levelSec}
      ${structure.type === 'factory' ? this.factoryLinesHtml(structure) : '' /* PLAY-11 */}
      ${this.stationRecipesHtml(spec, structure)}
      ${this.buildingToolsHtml(structure, spec, locked)}`;
  }

  /** Why a building has stopped; and what an attack knocked out of it, with the button that puts it back (PLAY-30). */
  damageHtml(structure) {
    const d = this.duilt;
    const plan = d && structure.lost?.length ? repairPlan(d, structure) : null;
    const n = plan?.changes.length ?? 0;
    if (!n) return structure.valid ? '' : `<div class="building-state bad">Stopped: ${escapeHtml(structure.brokenReason ?? 'something it needs is missing')}</div>`;
    const pills = Object.entries(plan.bill).map(([id, k]) => itemChip(id, k, { have: plan.have[id], short: !!plan.short[id] })).join('');
    return `<div class="building-state bad">${structure.valid ? `Damaged. Blocks an attack knocked out: ${n}` : `Stopped. Blocks an attack knocked out: ${n}`}</div>
      <div class="building-sec building-repair">
        ${pills ? `<p class="evolve-cost">Repair takes <span class="recipe-cost">${pills}</span></p>` : ''}
        <button class="${plan.ok ? 'primary' : 'secondary cannot'}" data-repair>Repair</button>
        <p class="dim">Blocks come from your bag, then your storehouses.</p>
      </div>`;
  }

  /**
   * The things you do to a building rather than with it — move it, change
   * its blocks, delete it — as a small row of tools at the bottom, out of
   * the way of what the building is for.
   */
  buildingToolsHtml(structure, spec, locked) {
    return `
      <div class="building-tools">
        <button class="tool-btn" data-move>${icon('select', 16)}<span>Move</span></button>
        <button class="tool-btn" data-change>${icon('hammer', 16)}<span>${locked ? 'Change' : 'Done'}</span></button>
        <button class="tool-btn danger" data-delete aria-label="Delete">${pixelIcon('trash', 16)}<span>Delete</span></button>
      </div>`;
  }

  // ---- WORK-2: working a building by hand ----

  /** The small game at a forest, quarry, mine or farm: a bar, a lit window, a button. */
  handWorkHtml(structure) {
    if (structure?.type === 'fairground') return this.fairHtml(structure);
    const board = structure?.type === 'tavern' ? this.boardHtml?.(structure) ?? '' : '';
    const hw = this.duilt?.handWork;
    const st = hw?.status(structure);
    if (!st?.game) return board + (HAND_NONE[structure?.type] ? `<div class="building-sec hand-work" data-hand-none><p class="dim">${escapeHtml(HAND_NONE[structure.type])}</p></div>` : '');
    const g = st.game;
    const rest = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
    return board + `<div class="building-sec hand-work" data-hand>
      <h4>${escapeHtml(g.title)}</h4>
      ${st.ok && structure.type === 'farm' ? `<p class="dim">Sow the 5 holes, water the row, then pick each plant. It pays 5 food and 1 seed.</p>
        <button class="primary hand-go" data-hand-farm>Start</button>`
        : st.ok && structure.type === 'forest' ? `<p class="dim">Select your axe, then cut down a tree here. It pays 10 logs.</p>
        <button class="primary hand-go" data-hand-tree>Start</button>`
        : st.ok && structure.type === 'quarry' ? `<p class="dim">Select your pickaxe, then tap the glowing crack in the rock face. 3 cracks give ${escapeHtml(describeMade(g.yields, (id) => itemName(id)))}.</p>
        <button class="primary hand-go" data-hand-quarry>Start</button>`
        : st.ok && structure.type === 'temple' ? `<p class="dim">Watch the candles, light them in the same order, then hold Pray. It pays one load of devotion, and half as much again if you light no wrong candle.</p>
        <button class="primary hand-go" data-hand-temple>Start</button>`
        : st.ok && structure.type === 'pen' ? `<p class="dim">Tend each animal: tap the nest twice, swipe the sheep, hold the cow, feed the pig. It pays one load of what your animals give.</p>
        <button class="primary hand-go" data-hand-pen>Start</button>`
        : st.ok && structure.type === 'tavern' ? this.tavernHandHtml(structure)
        : st.ok && structure.type === 'mine' ? `<p class="dim">Select your pickaxe, then pick the 3 ore blocks out of the rock wall. It pays the 3 things you pick out.</p>
        <button class="primary hand-go" data-hand-mine>Start</button>`
        : `<p class="dim" data-hand-rest>${escapeHtml(st.reason)}${st.left ? ` ${rest(st.left)} left.` : ''}</p>
        ${st.left ? this.barHtml('data-hand-rest-bar', hw.restFraction(structure), 'Rest') : this.handCycleHtml(structure, st)}
        ${g.closeUp && st.left ? `<button class="primary hand-go" data-hand-wait disabled>Start ${rest(st.left)}</button>`
          : structure.type === 'pen' && st.reason === 'No animals in the pen.' ? '<button class="primary hand-go" data-hand-wait disabled>Start</button>' : ''}`}
    </div>`;
  }

  /** AGE-8: the board on the tavern's wall: a paper for each job, and what the next prize is. */
  boardHtml(structure) {
    const d = this.duilt, board = d?.board;
    if (!board || !structure.valid || d.sandbox || d.age < BOARD_AGE) return '';
    const papers = board.jobs.map((j) => this.paperHtml(this.game.jobCard(j), true)).join('');
    const next = board.nextPrize, out = JOBS_UP - board.jobs.length;
    const left = next ? (next.left === 1 ? `1 more job wins the ${itemName(next.id)}.` : `${next.left} more jobs win the ${itemName(next.id)}.`) : '';
    return `<div class="building-sec job-board" data-board><h4>The board</h4>
      ${papers ? `<div class="job-papers">${papers}</div>` : ''}
      <p class="dim">${escapeHtml(out ? (out === 1 ? 'The next job goes up tomorrow.' : `${out} more jobs go up tomorrow.`) : '')} ${escapeHtml(left)} ${escapeHtml(board.purse < 14 ? `The purse has ${board.purse} coins left. It fills through the day.` : '')}</p></div>`;
  }

  /** One paper: the face or the thing, what it says, how far along it is, and the button. */
  paperHtml(c, buttons = false) {
    const spec = ITEMS_BY_ID.get(c.icon), art = spec ? itemIcon(spec, { size: c.wanted ? 54 : 40 }) ?? glyphSvg(spec.glyph, { size: 28, color: spec.color }) : glyphSvg('ledger', { size: 30, color: 0x8a5a36 });
    const go = !buttons ? '' : c.ready ? `<button class="primary" data-job-pay="${escapeAttr(c.key)}">Get paid</button>`
      : c.takes && !c.taken ? `<button class="primary" data-job-take="${escapeAttr(c.key)}">Take it</button>`
      : c.takes ? `<button class="secondary" data-job-drop="${escapeAttr(c.key)}">Give up</button>` : '';
    return `<div class="job-paper ${c.wanted ? 'wanted' : ''} ${c.ready ? 'ready' : ''}"><div class="job-face">${art}</div>
      <div class="job-say">${c.wanted ? '<em>Wanted</em>' : ''}<b>${escapeHtml(c.title)}</b><p>${escapeHtml(c.text)}</p>${c.state ? `<p class="job-state">${escapeHtml(c.state)}</p>` : ''}</div>
      <div class="job-foot"><span>${escapeHtml(`${c.coins} coins`)}${c.prize ? `, ${escapeHtml('and its head for your wall')}` : ''}</span>${go}</div></div>`;
  }

  /** AGE-8: the jobs you are on, for the Quests list. */
  jobsHtml() {
    const d = this.duilt;
    if (!d?.board || d.sandbox) return '';
    const on = d.board.jobs.map((j) => this.game.jobCard(j)).filter((c) => c.taken || c.ready || c.begun);
    return on.length ? `<div class="job-board in-list"><div class="job-papers">${on.map((c) => this.paperHtml(c)).join('')}</div><p class="dim">From the tavern board. The barkeep pays there.</p></div>` : '';
  }

  wireBoard(body, structure) {
    const again = () => { if (this.building?.id === structure.id) this.showBuilding(structure, this.buildingActionsCache); };
    for (const [attr, run] of [['job-take', (k) => { if (this.game.takeJob(k)) this.closePanel('panel-building'); }], ['job-drop', (k) => { if (this.game.dropJob(k)) again(); }], ['job-pay', (k) => { if (this.game.payJob(k)) again(); }]]) {
      for (const b of body.querySelectorAll(`[data-${attr}]`)) b.addEventListener('click', () => run(b.getAttribute(`data-${attr}`)));
    }
  }

  /** AGE-6: the Fairground: its three games with your best, and the prize stall. */
  fairHtml(structure) {
    const d = this.duilt, fair = d?.fair;
    if (!fair || !structure.valid) return '';
    const have = d.inventory.countOf('fair_ticket'), to = daysToFair(d.days);
    const games = FAIR_GAMES.map((g) => `<div class="fair-game"><div><b>${escapeHtml(g.name)}</b><p class="dim">${escapeHtml(g.blurb)}</p>
        <p class="dim">${escapeHtml(`${g.at.join(', ')} points win 1, 2, 3 tickets.`)} ${escapeHtml(fair.best[g.id] ? `Your best: ${fair.best[g.id]}.` : 'Not played yet.')}</p></div>
        <button class="primary" data-fair-game="${escapeAttr(g.id)}">Play</button></div>`).join('');
    const prizes = fair.stall(d.days).map((p) => {
      const spec = ITEMS_BY_ID.get(p.id), can = p.open && (d.inventory.endless || have >= p.price);
      return `<button class="fair-prize" data-fair-prize="${escapeAttr(p.id)}" ${can ? '' : 'disabled'}>${itemIcon(spec, { size: 44 }) ?? glyphSvg(spec.glyph, { size: 28, color: spec.color })}
        <span>${p.n > 1 ? `${p.n} ` : ''}${escapeHtml(itemName(p.id))}</span><b>${escapeHtml(p.open ? `${p.price} ${p.price === 1 ? 'ticket' : 'tickets'}` : 'Fair day only')}</b></button>`;
    }).join('');
    return `<div class="building-sec hand-work" data-fair><h4>Games</h4>${games}</div>
      <div class="building-sec" data-fair-stall><h4>Prize stall</h4>
        <p>${escapeHtml(have === 1 ? 'You have 1 ticket.' : `You have ${have} tickets.`)} <span class="dim" data-fair-left>${escapeHtml(this.fairLeft())}</span></p>
        <p class="dim">${escapeHtml(isFairDay(d.days) ? 'Today is a fair day: two more prizes, and fireworks after dark.' : to === 1 ? 'The next fair day is tomorrow.' : `The next fair day is in ${to} days.`)}</p>
        <div class="fair-prizes">${prizes}</div></div>`;
  }

  /** What the stall still gives out, and when the next ticket comes. */
  fairLeft() {
    const { left, next } = this.duilt.fair, m = Math.ceil(next / 60);
    const more = next ? (m >= 60 ? `One more in ${Math.floor(m / 60)} h ${m % 60} min.` : `One more in ${m} min.`) : '';
    return `${left === 1 ? 'The stall has 1 more to win.' : `The stall has ${left} more to win.`} ${more}`.trim();
  }

  wireFair(body, structure) {
    for (const b of body.querySelectorAll('[data-fair-game]')) b.addEventListener('click', () => { if (this.game.startFairGame?.(structure, b.dataset.fairGame)) this.closePanel('panel-building'); });
    for (const b of body.querySelectorAll('[data-fair-prize]')) b.addEventListener('click', () => { if (this.game.buyPrize?.(b.dataset.fairPrize)?.ok && this.building?.id === structure.id) this.showBuilding(structure, this.buildingActionsCache); });
    const left = body.querySelector('[data-fair-left]');
    if (left) this.handTimer = setInterval(() => { if (!left.isConnected) return clearInterval(this.handTimer); left.textContent = this.fairLeft(); }, 10000);
  }

  /**
   * MINI-16: the tavern's game picker. One button for each game its level has
   * opened, and a line for each still locked ("Raise the tavern to an Inn to
   * play Skittles."). A finished round pays up to 3 gold.
   */
  tavernHandHtml(structure) {
    const tier = structure.tier ?? 0;
    const open = TAVERN_GAMES.filter((g) => tavernUnlocked(tier, g.id));
    const shut = TAVERN_GAMES.filter((g) => !tavernUnlocked(tier, g.id));
    return `<p class="dim">Pick a game. A finished round pays up to 3 gold.</p>
      ${open.map((g) => `<p class="dim">${escapeHtml(g.blurb)}</p><button class="primary hand-go" data-hand-tavern="${escapeAttr(g.id)}">${escapeHtml(g.name)}</button>`).join('')}
      ${shut.map((g) => `<p class="dim" data-hand-locked="${escapeAttr(g.id)}">${escapeHtml(lockedText(g.id))}</p>`).join('')}`;
  }

  /** A progress bar in the Dehydrator's style (research-bar); `attr` marks the fill so a tick can move it. */
  barHtml(attr, ratio, label) {
    const pct = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
    return `<div class="research-bar" role="progressbar" aria-label="${escapeAttr(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i ${attr} style="width:${pct}%"></i></div>`;
  }

  /** While a villager works a forest, quarry, mine or farm: how far it is to the next load. */
  handCycleHtml(structure, st) {
    if (st.reason !== 'A villager works here.' && st.reason !== 'A villager prays here.') return '';
    const now = this.firingProgress(structure, STRUCTURES_BY_ID.get(structure.type));
    if (!now) return '';
    return `<p class="dim" data-prod-left>${escapeHtml(now.text)}</p>${this.barHtml('data-prod-bar', now.ratio, 'Next load')}`;
  }

  /**
   * One tick of the open forest, farm, quarry or mine panel: moves the rest
   * or work bar and its time in place. Returns 'stop' (panel closed or
   * changed), 'redraw' (the state changed, such as the rest ending) or 'ok'.
   */
  tickHandWork(structure, root, shape) {
    const hw = this.duilt?.handWork;
    if (!hw || !root?.isConnected || this.building?.id !== structure.id || !this.panels.isOpen('panel-building')) return 'stop';
    const st = hw.status(structure);
    if (`${st.ok}|${st.reason}` !== shape) return 'redraw';
    const fill = (attr, ratio) => {
      const el = root.querySelector(`[${attr}]`);
      if (!el) return;
      const pct = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
      el.style.width = `${pct}%`;
      el.parentElement?.setAttribute('aria-valuenow', String(pct));
    };
    if (st.left) {
      const time = `${Math.floor(st.left / 60)}:${String(st.left % 60).padStart(2, '0')}`;
      const note = root.querySelector('[data-hand-rest]'), wait = root.querySelector('[data-hand-wait]');
      if (note) note.textContent = `${st.reason} ${time} left.`;
      if (wait) wait.textContent = `Start ${time}`;
      fill('data-hand-rest-bar', hw.restFraction(structure));
    } else {
      const now = this.firingProgress(structure, STRUCTURES_BY_ID.get(structure.type));
      const left = root.querySelector('[data-prod-left]');
      if (now) { if (left) left.textContent = now.text; fill('data-prod-bar', now.ratio); }
    }
    return 'ok';
  }

  wireHandWork(body, structure) {
    clearInterval(this.handTimer);
    if (structure?.type === 'fairground') return this.wireFair(body, structure);
    if (structure?.type === 'tavern') this.wireBoard(body, structure);
    body.querySelector('[data-practice]')?.addEventListener('click', () => { if (this.game.callPractice()) this.closePanel('panel-building'); }); // AGE-9
    const root = body.querySelector('[data-hand]');
    const hw = this.duilt?.handWork;
    if (!root || !hw) return;
    const redraw = () => this.building?.id === structure.id && this.showBuilding(structure, this.buildingActionsCache);
    const st = hw.status(structure);
    // MINI-16: a tavern opens the game its button names.
    const tavernGo = root.querySelectorAll('[data-hand-tavern]');
    if (tavernGo.length) {
      for (const b of tavernGo) {
        b.addEventListener('click', () => {
          if (this.game.startHandTavern?.(structure, b.dataset.handTavern)) this.closePanel('panel-building');
        });
      }
      return;
    }
    // MINI-3: a farm opens the 3D close-up instead of the bar.
    const farmGo = root.querySelector('[data-hand-farm]');
    if (farmGo) {
      farmGo.addEventListener('click', () => {
        if (this.game.startHandFarm?.(structure)) this.closePanel('panel-building');
      });
      return;
    }
    // MINI-10: a pen opens the animals close-up.
    const penGo = root.querySelector('[data-hand-pen]');
    if (penGo) {
      penGo.addEventListener('click', () => {
        if (this.game.startHandPen?.(structure)) this.closePanel('panel-building');
      });
      return;
    }
    // MINI-5: a forest opens the tree close-up.
    const treeGo = root.querySelector('[data-hand-tree]');
    if (treeGo) {
      treeGo.addEventListener('click', () => {
        if (this.game.startHandTree?.(structure)) this.closePanel('panel-building');
      });
      return;
    }
    // MINI-12: a quarry opens the rock face close-up.
    const quarryGo = root.querySelector('[data-hand-quarry]');
    if (quarryGo) {
      quarryGo.addEventListener('click', () => {
        if (this.game.startHandQuarry?.(structure)) this.closePanel('panel-building');
      });
      return;
    }
    // MINI-13: a mine opens the rock wall close-up.
    const mineGo = root.querySelector('[data-hand-mine]');
    if (mineGo) {
      mineGo.addEventListener('click', () => {
        if (this.game.startHandMine?.(structure)) this.closePanel('panel-building');
      });
      return;
    }
    // MINI-15: a temple opens the prayer close-up.
    const templeGo = root.querySelector('[data-hand-temple]');
    if (templeGo) {
      templeGo.addEventListener('click', () => {
        if (this.game.startHandTemple?.(structure)) this.closePanel('panel-building');
      });
      return;
    }
    if (!st.ok) {
      if (!root.querySelector('[data-hand-rest-bar], [data-prod-bar]')) return;
      const shape = `${st.ok}|${st.reason}`;
      this.handTimer = setInterval(() => {
        const r = this.tickHandWork(structure, root, shape);
        if (r === 'ok') return;
        clearInterval(this.handTimer);
        if (r === 'redraw') redraw();
      }, 500);
      return;
    }
  }

  /**
   * A farm's crops (backlog batch 2): farmSeedSlots slots, one seed a
   * crop. Tap a crop to take it out (its seed comes back); below, the seeds
   * in your bag that aren't in yet, tap one to put it in.
   */
  farmSeedsHtml(structure) {
    const sown = structure.seeds ?? [];
    const inv = this.duilt?.inventory;
    const seedIcon = (kind) => {
      const spec = ITEMS_BY_ID.get(`seeds_${kind}`);
      return itemIcon(spec, { size: 22 }) ?? glyphSvg('seeds', { size: 16, color: spec?.color });
    };
    const name = (kind) => CROPS.find((c) => c.kind === kind)?.name ?? kind;
    const room = farmSeedSlots(structure);
    const slots = Array.from({ length: Math.max(room, sown.length) }, (_, i) => {
      const kind = sown[i];
      return kind
        ? `<button class="farm-seed sown" data-unsow="${kind}" title="Take it out — the seed comes back">${seedIcon(kind)}<span>${name(kind)}</span><span class="x" aria-hidden="true">×</span></button>`
        : '<div class="farm-seed empty">Empty</div>';
    }).join('');
    const free = sown.length < room;
    const yours = CROPS.filter((c) => !sown.includes(c.kind) && (inv?.endless || inv?.has(`seeds_${c.kind}`, 1)));
    const pick = !free ? `<p class="dim">${room} crops is a full farm — tap one to take it out, or evolve it for another.</p>`
      : yours.length
        ? `<p class="dim">Put in a seed:</p><div class="farm-seed-pick">${yours.map((c) => `<button class="farm-seed" data-sow="${c.kind}">${seedIcon(c.kind)}<span>${c.name}</span>${inv?.endless ? '' : `<span class="n">${inv.countOf(`seeds_${c.kind}`)}</span>`}</button>`).join('')}</div>`
        : '<p class="dim">No seeds in your bag that aren\'t in already — break grass, or pick a ripe crop.</p>';
    const compost = sown.length ? `
        <div class="farm-compost">
          <p class="dim">Compost moves each crop this farm planted ahead by one stage.</p>
          <button class="secondary" data-farm-compost${inv?.endless || inv?.has('compost', 1) || inv?.has('rotten_food', 2) ? '' : ' disabled'}>${inv?.endless || inv?.has('compost', 1) || !inv?.has('rotten_food', 2) ? `Add compost${inv?.endless ? '' : ` · ${inv?.countOf('compost') ?? 0} in your bag`}` : `Add 2 Rotten Food · ${inv.countOf('rotten_food')} in your bag`}</button>
        </div>` : '';
    return `
      <div class="building-sec">
        <h4>Crops · ${sown.length} of ${room}</h4>
        <div class="farm-seeds">${slots}</div>
        ${sown.length ? '<p class="dim">They grow in its soil, and it cuts and resows them when it pays out. You can plant and pick there too.</p>' : ''}
        ${pick}
        ${compost}
      </div>`;
  }

  /** AGE-9: the practice. What it is, the marks it gave, what to mend before the war, and the horn. */
  practiceHtml() {
    const d = this.duilt, practice = d?.practice;
    if (!practice || d.sandbox || d.battle || d.age < PRACTICE_AGE || d.war.stage === 'won' || d.war.stage === 'truce') return '';
    const r = practice.last, no = practice.refusal({ age: d.age, war: d.war.live, sandbox: d.sandbox, battle: !!d.battle });
    const row = (m) => {
      const has = practice.marks.has(m.id);
      return `<li class="${has ? 'has' : r && !r.marks[m.id] ? 'missed' : ''}"><i aria-hidden="true"></i><span><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.about)}</small></span><em>${has ? 'Done' : escapeHtml(m.says)}</em></li>`;
    };
    return `<div class="building-sec practice"><h4>Practice raid</h4>
      <p class="dim">${escapeHtml(`The Straw Company attacks with wooden swords: 4 fighters, 2 archers and a ram, from the ${this.game.practiceSide?.() ?? 'north'}. Nothing is taken, nobody dies, and they mend what they break.`)}</p>
      <ul class="practice-marks">${MARKS.map(row).join('')}</ul>
      ${practice.all ? '' : `<p class="dim">${escapeHtml(`All three marks win the ${itemName(ALL_MARKS)}.`)}</p>`}
      ${r ? practiceAdvice(r).map((t) => `<p class="building-line bad">${escapeHtml(t)}</p>`).join('') : ''}
      <button class="primary" data-practice${no ? ' disabled' : ''}>Sound the horn</button>${no ? `<p class="dim">${escapeHtml(no)}</p>` : ''}</div>`;
  }

  /**
   * A barracks's soldiers (batch 3, #29): who it has, who's training and
   * when they'll be ready, and a button for each kind it can train, with
   * what it costs and — when you can't — what's short.
   */
  barracksHtml(structure) {
    const d = this.duilt;
    if (!d) return '';
    const t = d.defenders.barracks(structure.id);
    const cap = Math.min(MAX_SOLDIERS, soldierCap(structure));
    const away = d.defenders.awayCount(structure.id);  // PLAY-12
    const room = cap - t.roster.length - t.queue.length - away;
    const nextCap = SOLDIER_CAPS[(structure.tier ?? 0) + 1];
    // Soldiers eat with the town (Settlers); those who went without fight weaker.
    const hungry = Math.min(d.settlers.soldiersHungry ?? 0, t.roster.length);
    const tally = (list) => UNITS.map((u) => [u, list.filter((x) => x === u.id).length]).filter(([, n]) => n)
      .map(([u, n]) => `${n} ${n === 1 ? u.name.toLowerCase() : u.plural}`).join(', ');
    // Who's in training (asked for directly: "show in the pop up when I add
    // one warrior or other to create, and show the progress"): a row each,
    // in the order they'll come out, the first with its bar filling and the
    // time it has left — kept moving by tickBarracks while this is open.
    const now = this.trainingProgress(structure);
    const training = !t.queue.length ? '' : `
        <div class="train-queue">
          ${t.queue.map((id, i) => {
            const u = UNITS_BY_ID.get(id);
            return `<div class="train-row${i === 0 ? ' now' : ''}">
              <span class="train-glyph">${glyphSvg(UNIT_GLYPHS[id] ?? 'sword', { size: 18 })}</span>
              <span class="train-name">${escapeHtml(u?.name ?? id)}</span>
              <span class="train-when"${i === 0 ? ' data-train-left' : ''}>${i === 0 ? escapeHtml(now.text) : i === 1 ? 'Next' : 'Waiting'}</span>
              ${i === 0 ? `<div class="research-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(now.ratio * 100)}"><i data-train-bar style="width:${Math.round(now.ratio * 100)}%"></i></div>` : ''}
            </div>`;
          }).join('')}
        </div>`;
    const gearName = (id, n) => language !== 'en' ? (n > 1 ? `${n} ${several(itemName(id).toLowerCase())}` : itemName(id).toLowerCase()) : `${n > 1 ? `${n} ` : ''}${itemName(id).toLowerCase()}${n > 1 && !itemName(id).endsWith('s') ? 's' : ''}`;
    const units = structure.type === 'military' ? UNITS.filter((u) => u.id === 'shield_guard') : UNITS.filter((u) => u.id !== 'shield_guard');
    const buttons = units.map((u) => {
      const cost = unitCost(u, d.inventory, d.research);
      const can = cost.ok && room > 0;
      const researched = unitStats(u, d.research);  // PLAY-12: Iron Arms and Sky Arms change the gear
      const price = [`${u.food} food`, ...Object.entries(researched.gear).map(([id, n]) => gearName(id, n))].join(', ');
      return `<button class="train-unit${can ? '' : ' cant'}" data-train="${u.id}" title="${escapeAttr(u.blurb)}">
        <strong>${escapeHtml(u.name)}</strong><span>${escapeHtml(price)}</span>
        ${cost.ok ? '' : `<span class="short">Needs ${escapeHtml(cost.short.join(', '))}</span>`}
      </button>`;
    }).join('');
    return `
      <div class="building-sec">
        <h4>${structure.type === 'military' ? 'Spear guards' : 'Soldiers'} · ${t.roster.length + away} of ${cap}</h4>
        <p class="building-line">${t.roster.length ? escapeHtml(tally(t.roster)) : away ? '' : t.queue.length ? 'Nobody out yet.' : 'Nobody yet — train them below.'}</p>
        ${this.marchLineHtml(structure)}
        ${t.roster.length ? this.ordersHtml(structure) : ''}
        ${t.roster.length && d.hasWarHall?.() ? this.marchButtonHtml(structure) : ''}
        ${hungry ? `<p class="building-line bad">${hungry === 1 ? 'One is' : `${hungry} are`} hungry — they hit softer and don't recover until fed. Put food in a storehouse.</p>` : ''}
        ${t.queue.length ? `<h4>Training · ${t.queue.length}</h4>` : ''}
        ${training}
        ${room > 0 ? '<p class="dim">Train one — paid now, out of your bag:</p>' : `<p class="dim">Full — ${cap} at most here.${nextCap ? ` Evolve this building to hold ${nextCap}.` : ''}</p>`}
        <div class="train-units">${buttons}</div>
      </div>`;
  }

  // --- PLAY-12 (docs/design/play-12.md): the War Hall and the March order ----

  /** "Barracks 1 · Drill Hall": a company's name and its level, from the building's tiers. */
  companyTitle(s) {
    const d = this.duilt, spec = STRUCTURES_BY_ID.get(s.type);
    const tier = spec?.tiers?.[Math.min(s.tier ?? 0, (spec.tiers?.length ?? 1) - 1)];
    return `${d.companyName(s)}${tier?.name ? ` · ${tier.name.replace(/^An? /, '')}` : ''}`;
  }

  /** Minutes of play for `days` game days, as "12 min". */
  marchLeftText(days) {
    const mins = Math.max(1, Math.ceil(Math.max(0, days) * GAME_DAY_SECONDS / 60));
    return `${mins} min`;
  }

  /** Where a company is now: at home with its order, marching, or coming home. */
  companyState(s) {
    const d = this.duilt, m = d.defenders.marchOf(s.id);
    if (!m) return `At home: ${ORDERS.find((o) => o.id === d.defenders.orderOf(s.id))?.name ?? 'Defend'}`;
    const name = d.rivalName(m.rival);
    if (!m.result) return `Marching to ${name}: arrives in ${this.marchLeftText(m.arrives - d.days)}`;
    return `Coming home: ${this.marchLeftText(m.home - d.days)}`;
  }

  /** The line a barracks shows while its company is away. */
  marchLineHtml(structure) {
    const d = this.duilt, m = d?.defenders.marchOf(structure.id);
    if (!m) return '';
    return `<p class="building-line march-away"><strong>On the march.</strong> ${m.units.length} ${m.units.length === 1 ? 'soldier' : 'soldiers'}. ${escapeHtml(this.companyState(structure))}</p>`;
  }

  /** The March button of a barracks's pop-up, or its picker once pressed. Shown only where a War Hall stands. */
  marchButtonHtml(structure) {
    const d = this.duilt;
    if (d.defenders.marchOf(structure.id)) return '';
    if (String(this.warPick) === String(structure.id)) return this.marchPickerHtml(structure);
    return `<div class="soldier-orders march-one"><button class="soldier-order march-open" data-march-open="${structure.id}">March</button></div>`;
  }

  /** The three rivals as rows: name, colour, strength, guards, the forecast, and Send. */
  marchPickerHtml(s) {
    const d = this.duilt;
    const rows = (d.battle?.list ?? []).map((r) => {
      const f = d.marchForecast(s, r.id);
      const fallen = d.battle.fallen(r, d.days);
      const name = d.rivalName(r.id);
      const why = fallen ? `Yours until day ${Math.ceil(r.fallenUntil)}` : '';
      return `<div class="rival-pick${fallen ? ' fallen' : ''}">
        <span class="rival-dot" style="background:${RIVAL_HEX[r.id] ?? '#888'}"></span>
        <span class="rival-name"><strong>${escapeHtml(name)}</strong><small>Strength ${Math.round(r.strength)} · ${f?.guards ?? 0} guards</small></span>
        <span class="rival-forecast ${fallen ? '' : f?.forecast.word ?? ''}">${escapeHtml(fallen ? why : f?.forecast.text ?? '')}</span>
        <button class="secondary rival-send${fallen ? ' cannot' : ''}" data-march-send="${s.id}:${r.id}">Send</button>
      </div>`;
    }).join('');
    return `<div class="march-picker" role="group" aria-label="Pick a rival to march on">
      <button class="secondary march-back" data-march-back>Back</button>
      <p class="dim">${escapeHtml(d.companyName(s))} walks there for a game day, fights, and walks back.</p>
      ${rows || '<p class="dim">No rival cities in this world.</p>'}
    </div>`;
  }

  /** The War Hall's list: one card per company, or the picker for one of them. */
  warHallHtml(structure) {
    const d = this.duilt;
    if (!d) return '';
    const posts = d.companies();
    const pick = posts.find((s) => String(s.id) === String(this.warPick));
    if (pick) return `<div class="building-sec war-hall">${this.marchPickerHtml(pick)}</div>`;
    this.warPick = null;
    if (!posts.length) return '<div class="building-sec war-hall"><h4>Companies</h4><p class="dim">No barracks or Garrison stands yet. Each one is a company.</p></div>';
    // The strongest rival's garrison, for the power bar.
    const strongest = Math.max(0, ...(d.battle?.list ?? []).map((r) => cityPower(d.battle.garrison(r))));
    const cards = posts.map((s) => {
      const t = d.defenders.barracks(s.id), m = d.defenders.marchOf(s.id);
      const units = [...t.roster, ...(m?.units ?? [])];
      const cap = Math.min(MAX_SOLDIERS, soldierCap(s));
      const tally = UNITS.map((u) => [u, units.filter((x) => x === u.id).length]).filter(([, n]) => n)
        .map(([u, n]) => `${n} ${n === 1 ? u.name.toLowerCase() : u.plural}`).join(', ');
      const power = companyPower(units, d.research, Math.min(units.length, d.defenders.hungry));
      const pct = strongest ? Math.min(100, Math.round(power / strongest * 100)) : 0;
      const now = d.defenders.orderOf(s.id);
      const out = !!m;
      return `<div class="company-card${out ? ' away' : ''}" data-company="${s.id}">
        <div class="company-head"><strong>${escapeHtml(this.companyTitle(s))}</strong></div>
        <p class="building-line">${escapeHtml(tally || 'Nobody yet')} · ${units.length + t.queue.length} of ${cap}</p>
        <p class="building-line company-power">Power <b>${power}</b>${strongest ? ` <span class="dim">against ${strongest} at the strongest rival</span>` : ''}</p>
        ${strongest ? `<div class="research-bar" role="progressbar" aria-label="Power against the strongest rival" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>` : ''}
        <p class="company-state${out ? ' on' : ''}">${escapeHtml(this.companyState(s))}</p>
        <div class="company-orders" role="group" aria-label="Orders for ${escapeAttr(d.companyName(s))}">
          ${ORDERS.map((o) => `<button class="soldier-order${!out && o.id === now ? ' on' : ''}" data-company-order="${s.id}:${o.id}" aria-pressed="${!out && o.id === now}" title="${escapeAttr(o.blurb)}">${escapeHtml(o.name)}</button>`).join('')}
          <button class="soldier-order march-open${d.battle && !out && t.roster.length ? '' : ' cant'}" data-march-open="${s.id}" title="${escapeAttr(d.battle ? 'Walk to a rival city, fight its guards, and come home' : 'Marches go to rival cities, which only a Battle world has')}">March</button>
        </div>
      </div>`;
    }).join('');
    return `<div class="building-sec war-hall"><h4>Companies · ${posts.length}</h4><div class="company-list">${cards}</div></div>`;
  }

  /** The War Hall's and the barracks's March buttons, the picker's Back and Send, and the hall's order buttons. */
  wireWarHall(body, structure) {
    const d = this.duilt;
    if (!d) return;
    const again = () => this.building?.id === structure.id && this.showBuilding(structure, this.buildingActionsCache);
    const post = (id) => d.companies().find((s) => String(s.id) === String(id));
    body.querySelectorAll('[data-company-order]').forEach((b) => b.addEventListener('click', () => {
      const [id, order] = b.dataset.companyOrder.split(':'), s = post(id);
      if (s) this.game.soldierOrder?.(s, order);
    }));
    body.querySelectorAll('[data-march-open]').forEach((b) => b.addEventListener('click', () => {
      const s = post(b.dataset.marchOpen);
      if (!s) return;
      // Say why not, rather than open a picker that cannot send.
      const why = !d.battle ? 'Marches go to rival cities, and only a Battle world has them'
        : d.defenders.marches.length ? 'A company is already out: one march at a time'
        : !d.defenders.barracks(s.id).roster.length ? 'Nobody here to send' : null;
      if (why) return void this.bus.emit('toast', { kind: 'xp', title: "Can't march", body: why });
      this.warPick = String(s.id);
      again();
    }));
    body.querySelector('[data-march-back]')?.addEventListener('click', () => { this.warPick = null; again(); });
    body.querySelectorAll('[data-march-send]').forEach((b) => b.addEventListener('click', () => {
      const [id, rival] = b.dataset.marchSend.split(':'), s = post(id);
      if (!s) return;
      this.warPick = null;
      this.game.marchCompany?.(s, Number(rival));
      again();
    }));
  }
  // --- end PLAY-12 ---

  /** IMP-37: the barracks's standing order, a button each — Defend, Patrol, Formation. */
  ordersHtml(structure) {
    const now = this.duilt.defenders.orderOf(structure.id);
    return `<div class="soldier-orders" role="group" aria-label="Orders">
        ${ORDERS.map((o) => `<button class="soldier-order${o.id === now ? ' on' : ''}" data-soldier-order="${o.id}" aria-pressed="${o.id === now}" title="${escapeAttr(o.blurb)}">${escapeHtml(o.name)}</button>`).join('')}
      </div>
      <p class="dim">${escapeHtml(ORDERS.find((o) => o.id === now).blurb)}</p>`;
  }

  /**
   * How far along the first soldier in a barracks's line is: { ratio, text }.
   * Read off the world's own clock of days. The world stands still while a
   * pop-up is open (Game.phase), so this is where it had got to when you
   * opened it — the bar moves on by itself only if the clock does.
   */
  /**
   * IMP-10 step 5: the kiln, shaped like the barracks. What comes out of a
   * firing, how far the one going is, and what it is waiting on.
   */
  /**
   * CRAFT3D-1: the stations placed inside a Workshop (owner, 31 October:
   * "place them in the workshop building to centralise every work piece"),
   * each with its work in progress. Scans only the building's own cells.
   */
  workshopStations(structure) {
    const d = this.duilt, world = d?.world ?? this.game?.world, r = structure.region;
    if (!world || !r) return [];
    if ((r.maxX - r.minX + 1) * (r.maxY - r.minY + 1) * (r.maxZ - r.minZ + 1) > 4096) return [];
    const out = [];
    for (let x = r.minX; x <= r.maxX; x++) for (let y = r.minY; y <= r.maxY; y++) for (let z = r.minZ; z <= r.maxZ; z++) {
      const station = stationOf(world.getBlock(x, y, z));
      if (!station) continue;
      const key = `${x},${y},${z}`;
      let state = 'Free';
      if (station === 'counter') {
        const w = d.counters?.work(key);
        if (w) {
          const n = w.fitted.length, fitted = w.fitted.filter(Boolean).length;
          state = w.done ? `${itemName(w.item)}: ready` : w.cut < n ? `${itemName(w.item)}: to saw` : `${itemName(w.item)}: ${fitted} of ${n} fitted`;
        }
      } else if (station === 'crucible' || station === 'kiln_oven' || station === 'dehydrator' || station === 'cauldron') {
        // CRAFT-9 part 6: a crucible's or a Kiln Oven's pot (PLAY-16: and a Dehydrator's).
        const p = (station === 'crucible' ? d.crucibles : station === 'dehydrator' ? d.dehydrators : station === 'cauldron' ? d.cauldrons : d.kilnOvens)?.state(key);
        const doing = { crucible: ['melting', 'pour'], kiln_oven: ['firing', 'draw'], dehydrator: ['drying', 'take out'], cauldron: ['simmering', 'serve'] }[station];
        if (p?.waiting) state = `${p.waiting} ${doing[0]}`;
        else if (p?.molten || p?.loose) state = `${p.molten || 1} to ${doing[1]}`;
        else if (p?.out) state = `${p.out} ready`;
      } else {
        const s = d.stationWork?.spot(key);
        if (s?.batches) state = `${s.batches} waiting`;
        else if (s?.out) state = `${s.out} ready`;
      }
      out.push({ station, at: { x, y, z }, state });
    }
    return out;
  }

  workshopHtml(structure) {
    const list = this.workshopStations(structure);
    const rows = list.map((s) => `<div class="train-row">
        <span class="train-name">${escapeHtml(stationTitle(s.station))}</span>
        <span class="train-when">${escapeHtml(s.state)}</span>
        <button class="secondary job-small" data-open-station="${s.at.x},${s.at.y},${s.at.z}" data-station="${escapeAttr(s.station)}">Open</button>
      </div>`).join('');
    return `<div class="building-sec workshop-stations">
        <h4>Stations here</h4>
        ${rows ? `<div class="train-queue">${rows}</div>` : (structure.type === 'foundry' ? '<p class="dim">No Crucible inside yet. Place one to melt and pour ore.</p>' : structure.type === 'kiln' ? '<p class="dim">No Kiln Oven inside yet. Place one to fire clay and sand.</p>' : '<p class="dim">Place a Carpenter\'s Table, a Planing Bench, a Wood Mill or a Forge inside to work them from here.</p>')}
      </div>`;
  }

  firingHtml(structure, spec) {
    const d = this.duilt;
    if (!d || !structure.valid) return '';
    const now = this.firingProgress(structure, spec);
    if (!now) return '';
    const out = Object.entries(producesAt(spec, structure.tier ?? 0)).map(([id, n]) => itemChip(id, n)).join('');
    return `
      <div class="building-sec">
        <h4>Firing</h4>
        <p class="evolve-cost">Each firing <span class="recipe-cost">${out}</span></p>
        <div class="train-queue">
          <div class="train-row now">
            <span class="train-name">${now.ratio >= 1 ? 'Done' : 'In the fire'}</span>
            <span class="train-when">${escapeHtml(now.text)}</span>
            <div class="research-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(now.ratio * 100)}"><i style="width:${Math.round(now.ratio * 100)}%"></i></div>
          </div>
        </div>
        <p class="dim">It needs sand or earth within 6 blocks.</p>
      </div>`;
  }

  /** How far a timed building is through its cycle, and the time left, or null. */
  firingProgress(structure, spec, nowMs = Date.now()) {
    const every = intervalAt(spec, structure.tier ?? 0);
    if (!every || !Number.isFinite(structure.lastPaidAt)) return null;
    const period = every * 1000 * (this.duilt?.structures?.dayScale ?? 1);
    const elapsed = Math.max(0, nowMs - structure.lastPaidAt);
    if (elapsed >= period) return { ratio: 1, text: 'Waiting for room in your bag or a storehouse' };
    const ratio = elapsed / period, secs = Math.ceil((period - elapsed) / 1000);
    const text = secs >= 3600 ? `${Math.floor(secs / 3600)} h ${Math.ceil((secs % 3600) / 60)} min left`
      : secs >= 60 ? `${Math.ceil(secs / 60)} min left` : `${secs} s left`;
    return { ratio, text };
  }

  /**
   * IMP-10 step 5: the foundry says what it can work from your bag before
   * its recipes: each ore its recipes take, and how much of it you carry.
   */
  foundryStockHtml(spec) {
    const d = this.duilt;
    if (!d || !spec?.station) return '';
    const ids = [...new Set(RECIPES.filter((r) => r.station === spec.station).flatMap((r) => Object.keys(r.inputs)))];
    if (!ids.length) return '';
    const inv = d.inventory;
    const have = ids.map((id) => `${itemChip(id, inv?.endless ? '∞' : inv?.countOf(id) ?? 0)}`).join('');
    return `
      <div class="building-sec">
        <h4>In your bag</h4>
        <p class="evolve-cost"><span class="recipe-cost">${have}</span></p>
        <p class="dim">What its recipes take, and how much you carry. Stand near the foundry and make it below.</p>
      </div>`;
  }

  trainingProgress(structure) {
    const d = this.duilt, t = d?.defenders.barracks(structure.id);
    if (!t?.queue.length) return { ratio: 0, text: '' };
    const ratio = Math.min(1, Math.max(0, (d.days - t.since) / TRAIN_DAYS));
    const secs = Math.ceil((1 - ratio) * TRAIN_DAYS * GAME_DAY_SECONDS);
    return { ratio, text: ratio >= 1 ? 'Done — out when you close this' : secs >= 60 ? `${Math.ceil(secs / 60)} min left` : `${secs} s left` };
  }

  /**
   * While a barracks's pop-up is open with somebody training, its bar and
   * time move on by themselves; when one comes out (or the line changes any
   * other way) the whole pop-up is drawn again.
   */
  tickBarracks() {
    const s = this.building;
    const open = (s?.type === 'barracks' || s?.type === 'military') && this.panels.isOpen('panel-building');
    if (!open) { clearInterval(this.barracksTimer); this.barracksTimer = null; return; }
    const t = this.duilt?.defenders.barracks(s.id);
    const shape = `${t?.roster.length}/${t?.queue.length}`;
    if (shape !== this.barracksShape) return void this.showBuilding(s, this.buildingActionsCache);
    const now = this.trainingProgress(s);
    const bar = this.q('#building-body [data-train-bar]'), left = this.q('#building-body [data-train-left]');
    if (bar) { bar.style.width = `${Math.round(now.ratio * 100)}%`; bar.parentElement?.setAttribute('aria-valuenow', String(Math.round(now.ratio * 100))); }
    if (left) left.textContent = now.text;
  }

  /**
   * What a building is for, in one or two plain lines about the game — not
   * how the game works underneath (asked for directly: "Copy should be
   * straightforward about game, not about concepts"). What it makes is
   * drawn as pills beside this (makesHtml); these are the rest.
   */
  buildingDoes(structure, spec, level, summary) {
    const out = [];
    if (spec?.fromCrops && !Object.keys(this.duilt?.producesFor(structure) ?? {}).length) out.push('Put seeds in below and it grows them.');
    if (spec?.fromAnimals && !spec.selfKept && !Object.keys(penProduce(structure, this.duilt?.herd ?? [])).length) out.push('Lead sheep, cows, pigs or chickens in with food in your hand, then shut the gate. They give wool, milk, eggs, meat and hide.');
    if (spec?.grantsCapacity) out.push(`Home for ${spec.grantsCapacity === 1 ? 'one family' : `${spec.grantsCapacity} families`}.`);
    if (STANDS_FOR[structure.type]) out.push(STANDS_FOR[structure.type]);
    else if (spec?.station === 'university') out.push('Research skills and engineering here.');
    else if (spec?.station) {
      const open = (r) => this.duilt?.age == null || this.duilt.sandbox || (r.age ?? 1) <= this.duilt.age;
      const made = [...new Set(RECIPES.filter((r) => r.station === spec.station && r.output?.id && open(r)).map((r) => itemName(r.output.id).toLowerCase()))];
      if (made.length) out.push(`Make ${made.length > 3 ? `${made.slice(0, 3).join(', ')} and more` : made.join(' and ')} here.`);
    }
    if (summary?.granary) out.push(summary.items ? `${summary.items} things, ${summary.used} kind${summary.used === 1 ? '' : 's'}. No limit.` : 'Empty. Keeps all your farms grow, with no limit.');
    else if (summary) out.push(summary.items ? `${summary.items} things in ${summary.used} of ${summary.size} slots.` : `Empty — ${summary.size} slots.`);
    if (spec?.stores) out.push('Reach every storehouse from here.');
    // Who works it and where its goods go (config/buildingWords.js).
    const worker = workerLine(this.duilt, structure, spec), goes = goesToLine(this.duilt, spec);
    if (worker) out.push(worker);
    if (goes) out.push(goes);
    if (goes && spec.fromAnimals && !spec.selfKept && this.duilt.cellarChests?.().length) out.push('Meat, eggs and milk go to your cellar chests first.');
    // PAST-1: who is in the dinosaur pen, and today's amber.
    if (spec?.selfKept) {
      const n = penAnimals(structure, this.duilt?.herd ?? []).length;
      if (n) out.push(`Dinosaurs in it: ${n}. Amber dug up today: ${AMBER_A_DAY - amberLeft(structure, AMBER_A_DAY)} of ${AMBER_A_DAY}.`);
    }
    const tax = this.duilt?.skyTaxRate?.() ?? 0;
    // The Sky Kingdom's share, after a lost attack on it (duilt/SkyWar.js).
    if (tax > 0 && this.makesOf(structure, spec, level)) out.push(`Taxes: the Sky Kingdom takes ${Math.round(tax * 100)}% of what it makes, until it falls.`);
    if (structure.type === 'barracks') out.push('Trains soldiers who go out to fight anything that comes at your land.');
    if (structure.type === 'armoury') out.push('Research arms here, one piece at a time. Every soldier you have gets stronger.');  // PLAY-12
    if (structure.type === 'war_hall') out.push('Every company of soldiers in one list. Give orders here, or send one to march on a rival city.');  // PLAY-12
    if (structure.type === 'military') out.push('Train spear guards here. They defend your land when enemies come.');
    if (structure.type === 'work_hall') out.push('Give villagers building and carrying jobs, and leave supplies for them to carry.');
    if (structure.type === 'factory') out.push('Each kind of machine inside runs one recipe on its own. It takes the materials from your storehouses.'); // PLAY-11
    if (!out.length && !this.makesOf(structure, spec, level)) out.push(spec?.blurb ?? 'Makes nothing.');
    return out;
  }

  /** What a building makes a game day, as { item: n }, or null. */
  makesOf(structure, spec, level) {
    if (spec?.selfKept) return null; // the dinosaur pen: buildingDoes says it
    const rate = level?.rate ?? (spec && Object.keys(spec.produces ?? {}).length ? { produces: spec.produces, everySeconds: spec.everySeconds } : null);
    let produces = spec?.fromCrops ? this.duilt?.producesFor(structure)
      : spec?.fromAnimals ? penProduce(structure, this.duilt?.herd ?? []) : rate?.produces;
    // A farm's or a pen's level makes more of what's in it — the same
    // rounding up StructureRegistry.collect pays out with.
    if ((spec?.fromCrops || spec?.fromAnimals) && produces && (level?.yield ?? 1) !== 1) {
      produces = Object.fromEntries(Object.entries(produces).map(([k, v]) => [k, Math.ceil(v * level.yield)]));
    }
    if (spec?.woods && structure?.wood && produces) produces = forestYield(produces, structure.wood);
    const every = rate?.everySeconds ?? spec?.everySeconds;
    if (!produces || !Object.keys(produces).length || !every) return null;
    const out = {};
    // One decimal: rounded to whole numbers, two levels a few tenths apart
    // read as the same, and evolving looked like it did nothing.
    for (const [k, v] of Object.entries(produces)) out[k] = Math.max(0.1, Math.round(v * PRODUCTION_PACE * 864000 / every) / 10);
    return out;
  }

  /** "Makes [🪵 4] [🍎 1] a day", as pills. */
  makesHtml(made, label = 'Makes') {
    if (!made) return '';
    return `<p class="evolve-cost">${label} <span class="recipe-cost">${Object.entries(made).map(([id, n]) => itemChip(id, n)).join('')}</span> a day</p>`;
  }

  openPanel(id) {
    this.panels.open(id);
  }

  closePanel(id) {
    this.panels.close(id);
  }

  isAnyPanelOpen() {
    return this.panels.anyOpen();
  }

  toggleBag() {
    if (this.panels.isOpen('panel-bag')) { this.panels.close('panel-bag'); return false; }
    this.panels.open('panel-bag');
    return true;
  }

  // ---- vitals ----

  /** Ten hearts: full, half or empty. Hidden in Creative, where nothing hurts. */
  renderHealth() {
    const d = this.duilt;
    const box = this.q('#vital-health');
    if (!d || !box) return;
    box.hidden = !!d.sandbox;
    if (box.hidden) return;
    const v = d.health.value;
    const heart = (fill) => `<span class="heart ${fill}"><svg viewBox="0 0 24 24"><path d="M12 20.5s-7.4-4.5-9.4-9C1.1 8.2 3.1 4.5 6.7 4.5c2.2 0 3.7 1.2 5.3 3.1 1.6-1.9 3.1-3.1 5.3-3.1 3.6 0 5.6 3.7 4.1 7-2 4.5-9.4 9-9.4 9Z"/></svg>`
      + `<span class="heart-red"><svg viewBox="0 0 24 24"><path d="M12 20.5s-7.4-4.5-9.4-9C1.1 8.2 3.1 4.5 6.7 4.5c2.2 0 3.7 1.2 5.3 3.1 1.6-1.9 3.1-3.1 5.3-3.1 3.6 0 5.6 3.7 4.1 7-2 4.5-9.4 9-9.4 9Z"/></svg></span></span>`;
    const armour = d.armour();
    box.innerHTML = Array.from({ length: Math.ceil(d.health.max / 2) }, (_, i) => heart(v >= 2 * (i + 1) ? 'full' : v === 2 * i + 1 ? 'half' : 'empty')).join('')
      // What you're wearing, beside the hearts: a shield and its points.
      + (armour ? `<span class="armour-badge"><svg viewBox="0 0 24 24"><path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6Z"/></svg><b>${armour}</b></span>` : '');
    box.classList.toggle('low', v <= 6);
    box.title = `Health: ${v / 2} of ${d.health.max / 2} hearts${armour ? ` · ${armour} armour` : ''}`;
  }

  /** FISH-3: ten bubbles by the hearts while your breath is not full. `n` is how many are left, null for none to show. */
  renderBreath(n) {
    if (n === this.breathShown) return;
    this.breathShown = n;
    const box = this.q('#vital-breath');
    if (!box) return;
    box.hidden = n == null;
    if (n == null) return;
    box.innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? 'full' : ''}"></i>`).join('');
    box.classList.toggle('low', n <= 3);
  }

  /** WIZ-4: the Magic level chip, shown once the wizard has come. */
  renderMagic() {
    const box = this.q('#vital-magic');
    const m = this.duilt?.magic;
    if (!box) return;
    const key = m?.active ? `${m.level}/${m.points}` : '';
    if (key === this.magicKey) return;
    this.magicKey = key;
    box.hidden = !m?.active;
    if (!m?.active) return;
    const next = m.toNext();
    box.title = `Magic level ${m.level}, ${m.points} points${next ? `, ${next} to the next level` : ', the highest level'}`;
    box.innerHTML = `<span class="magic-chip">\u2728 Magic ${m.level}</span>`;
  }

  /** UNDER-4: a Mover: how far, which way, and a button that does what a lever would. */
  showMover(at) {
    const g = this.game, body = this.q('#mover-body');
    const s = g?.moverState(at);
    if (!s) { this.closePanel?.('panel-mover'); return; }
    const fixed = s.out || !s.mine;
    body.innerHTML = `
      <p class="export-note">${escapeHtml(s.line)}</p>
      <div class="mover-far" role="group" aria-label="How far it pushes">
        <span>Blocks to push</span>
        ${Array.from({ length: s.max }, (_, i) => `<button class="secondary${s.far === i + 1 ? ' on' : ''}" data-far="${i + 1}" aria-pressed="${s.far === i + 1}"${fixed ? ' disabled' : ''}>${i + 1}</button>`).join('')}
      </div>
      <div class="mover-acts">
        <button class="secondary" id="mover-turn"${fixed ? ' disabled' : ''}>Turn it</button>
        <button class="primary" id="mover-push">${s.out ? 'Draw back' : 'Push'}</button>
      </div>
      <p class="export-note">${escapeHtml(s.way)}${s.out && s.mine ? ' Draw it back to change it.' : ''}</p>`;
    body.querySelectorAll('[data-far]').forEach((b) => b.addEventListener('click', () => { g.setMover(at, { far: Number(b.dataset.far) }); this.showMover(at); }));
    body.querySelector('#mover-turn').addEventListener('click', () => { g.setMover(at, { turn: true }); this.showMover(at); });
    body.querySelector('#mover-push').addEventListener('click', () => { g.setMover(at, { push: true }); this.showMover(at); });
  }

  /**
   * AGE-6: a Winch. Before its first step: the four ways down and where each
   * one ends, worked out one a frame. Then how far it is, what it holds, and
   * the cart on its line.
   */
  showWinch(id = this.winchId) {
    const g = this.game, body = this.q('#winch-body'), s = g?.winchState(id);
    this.winchId = id;
    if (!body) return;
    if (!s) { this.closePanel?.('panel-winch'); return; }
    const lack = { rails: s.endless ? 0 : Math.max(0, s.need.rails - s.rails), planks: s.endless ? 0 : Math.max(0, s.need.planks - s.planks) };
    const row = (key, item, have) => {
      const room = Math.min(have, s.max[key] - s[key]), it = ITEMS_BY_ID.get(item), enough = !lack[key];
      return `<div class="winch-stock"><span class="winch-pic">${itemIcon(it, { size: 30 }) ?? ''}</span>
        <div class="drill-good"><b>${escapeHtml(it.name)}: ${s[key]} of ${s.need[key]}</b><span>${enough ? 'Enough for the whole way' : `${lack[key]} more for the whole way`}</span></div>
        <button class="secondary" data-winch="${key}"${room > 0 ? '' : ' disabled'}>${have > 0 ? 'Put in' : 'None in your bag'}</button></div>`;
    };
    body.innerHTML = `
      <div class="drill-top${s.done ? ' alone' : ''}">
        <div class="drill-now" role="status"><p id="winch-line"></p>${s.done ? '' : '<div class="drill-bar" aria-hidden="true"><i id="winch-share"></i></div>'}</div>
        ${s.done ? '' : `<button class="${s.running ? 'danger' : 'primary'} drill-go" data-winch="${s.running ? 'stop' : 'dig'}">${s.running ? 'Stop' : 'Dig'}</button>`}
      </div>
      ${s.fresh ? `<h3 class="drill-h">Which way</h3><div class="winch-ways" role="group" aria-label="Which way">
        ${[0, 1, 2, 3].map((f) => { const w = s.ways[f]; return `<button class="secondary${s.facing === f ? ' on' : ''}${w?.good ? ' good' : ''}" data-winch="turn" data-value="${f}" aria-pressed="${s.facing === f}"><b>${['North', 'East', 'South', 'West'][f]}</b><span>${w ? escapeHtml(w.line) : 'Looking...'}</span>${w ? `<span>${w.rails} rails, ${w.planks} planks</span>` : ''}</button>`; }).join('')}
      </div>` : ''}
      ${s.done || s.endless ? '' : `<h3 class="drill-h">What it needs</h3>${row('rails', 'rail', s.haveRails)}${row('planks', 'planks', s.havePlanks)}`}
      ${s.k ? `<h3 class="drill-h">The cart</h3>${s.carts ? `<div class="drill-pair"><button class="secondary" data-winch="up"${s.cartUp || s.cartMoving ? ' disabled' : ''}>Bring it up</button><button class="secondary" data-winch="down"${s.cartMoving ? ' disabled' : ''}>Let it down</button></div>` : '<p class="export-note">Set a Mine Cart on the rails. The Winch winds it up and lets it down.</p>'}` : ''}
      <div class="winch-pick"><button class="secondary" data-winch="pick">Pick up the Winch</button></div>`;
    this.winchKey = this.winchKeyOf(s);
    body.querySelectorAll('[data-winch]').forEach((b) => b.addEventListener('click', () => { g.setWinch(id, b.dataset.winch, b.dataset.value == null ? undefined : Number(b.dataset.value)); this.showWinch(id); }));
    this.winchLineUp(s);
  }
  winchKeyOf(s) {
    return [s.running, s.done, s.fresh, s.facing, s.ways?.filter(Boolean).length, s.rails, s.planks, s.need.rails, s.need.planks, s.haveRails > 0, s.havePlanks > 0, s.carts, s.cartUp, s.cartMoving, s.k > 0].join('|');
  }
  winchLineUp(s) {
    const line = this.q('#winch-line'), bar = this.q('#winch-share');
    if (line && line.textContent !== s.line) line.textContent = s.line;
    if (bar) bar.style.width = `${Math.round(s.share * 100)}%`;
  }
  /** Each frame while it is open. */
  tickWinch() {
    if (this.winchId == null || !this.isPanelOpen?.('panel-winch')) return;
    const s = this.game?.winchState(this.winchId);
    if (!s || this.winchKeyOf(s) !== this.winchKey) this.showWinch();
    else this.winchLineUp(s);
  }

  /**
   * UNDER-7: a Mining Drill: Start, the tunnel's size, the way it points,
   * coal and its store. Drawn again only when something in it changed; the
   * line and the bar move on their own (tickDrill).
   */
  showDrill(id = this.drillId) {
    const g = this.game, body = this.q('#drill-body'), s = g?.drillState(id);
    this.drillId = id;
    if (!body) return;
    if (!s) { this.closePanel?.('panel-drill'); return; }
    const off = s.running ? ' disabled' : '', coal = ITEMS_BY_ID.get('coal');
    const most = s.coalMax - s.coal, ten = Math.min(10, s.haveCoal, most), all = Math.min(s.haveCoal, most);
    const held = s.slots.filter(Boolean).length;
    body.innerHTML = `
      <div class="drill-top">
        <div class="drill-now" role="status"><p id="drill-line"></p><div class="drill-bar" aria-hidden="true"><i id="drill-share"></i></div></div>
        <button class="${s.running ? 'danger' : 'primary'} drill-go" data-drill="${s.running ? 'stop' : 'start'}">${s.running ? 'Stop' : 'Start'}</button>
      </div>
      <h3 class="drill-h">Tunnel</h3>
      <div class="drill-sizes" role="group" aria-label="Tunnel size">
        ${Object.entries(s.sizes).map(([n, z]) => `<button class="secondary${s.size === Number(n) ? ' on' : ''}" data-drill="size" data-value="${n}" aria-pressed="${s.size === Number(n)}"${off}><b>${n} x ${n}</b><span>${z.blocks} blocks</span><span>${z.seconds} s a step</span></button>`).join('')}
      </div>
      <div class="drill-pair">
        <button class="secondary" data-drill="turn" data-value="-1"${off}>Turn left</button>
        <button class="secondary" data-drill="turn" data-value="1"${off}>Turn right</button>
      </div>
      <h3 class="drill-h">Coal</h3>
      <div class="drill-coal">
        ${this.slotHtml(s.coal ? { id: 'coal', count: s.coal } : null, 0, { attr: 'data-drill-coal', empty: 'Coal slot' }).replace('bag-slot empty', 'bag-slot empty drill-ghost').replace('></button>', `>${s.coal ? '' : itemIcon(coal, { size: 34 }) ?? ''}</button>`)}
        <div class="drill-good"><b>${s.good ? `Good for ${s.good} blocks` : 'No coal in it'}</b><span>1 coal clears ${s.each} blocks</span></div>
        <div class="drill-pair">
          <button class="secondary" data-drill="coal" data-value="10"${ten > 0 ? '' : ' disabled'}>${ten > 0 && ten < 10 ? `Put in ${ten}` : 'Put in 10'}</button>
          <button class="secondary" data-drill="coal"${all > 0 ? '' : ' disabled'}>Fill it up</button>
        </div>
      </div>
      <div class="drill-h drill-row"><h3>What it dug</h3><span>${s.slots.length - held} of ${s.slots.length} free</span></div>
      <div class="drill-store">${s.slots.map((x, i) => this.slotHtml(x, i, { attr: 'data-drill-slot', empty: 'Empty slot' })).join('')}</div>
      <div class="drill-pair">
        <button class="primary" data-drill="takeAll"${held ? '' : ' disabled'}>Take all</button>
        <button class="secondary" data-drill="pick">Pick it up</button>
      </div>`;
    this.drillKey = this.drillKeyOf(s);
    const run = (act, value) => {
      const did = g.setDrill(id, act, value);
      if (!did && act.startsWith('take')) this.bus.emit('toast', { kind: 'xp', title: 'Your bag is full', body: 'Put something away first' });
      this.showDrill(id);
    };
    body.querySelectorAll('[data-drill]').forEach((b) => b.addEventListener('click', () => run(b.dataset.drill, b.dataset.value == null ? undefined : Number(b.dataset.value))));
    body.querySelectorAll('[data-drill-slot]:not(.empty)').forEach((b) => b.addEventListener('click', () => run('take', Number(b.dataset.drillSlot))));
    body.querySelector('[data-drill-coal]:not(.empty)')?.addEventListener('click', () => run('uncoal'));
    this.drillLineUp(s);
  }

  /** What makes the panel worth drawing again. */
  drillKeyOf(s) {
    return [s.running, s.size, s.facing, s.coal, s.good, Math.min(s.haveCoal, 99), ...s.slots.map((x) => (x ? `${x.id}${x.count}` : ''))].join('|');
  }

  drillLineUp(s) {
    const line = this.q('#drill-line'), bar = this.q('#drill-share');
    if (line && line.textContent !== s.line) line.textContent = s.line;
    if (bar) bar.style.width = `${Math.round(s.share * 100)}%`;
  }

  /** While its panel is open, from the game's own frame. */
  tickDrill() {
    if (this.drillId == null || !this.isPanelOpen?.('panel-drill')) return;
    const s = this.game?.drillState(this.drillId);
    if (!s || this.drillKeyOf(s) !== this.drillKey) this.showDrill();
    else this.drillLineUp(s);
  }

  /** WIZ-3: the wizard's panel, on the tab last used. */
  showWizard(tab = this.wizardTab ?? 'talk') {
    const d = this.duilt, m = d?.magic;
    if (!m?.active) return;
    this.wizardTab = tab;
    this.q('#wizard-sub').textContent = `Magic level ${m.level} \u00b7 ${m.points} points${m.toNext() ? ` \u00b7 ${m.toNext()} to level ${m.level + 1}` : ''}`;
    this.q('#wizard-tabs').querySelectorAll('[data-wiz-tab]').forEach((b) => {
      const on = b.dataset.wizTab === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      b.onclick = () => this.showWizard(b.dataset.wizTab);
    });
    const body = this.q('#wizard-body');
    if (tab === 'talk') {
      body.innerHTML = `<p class="export-note">\u201c${escapeHtml(WIZARD_TALK[m.visits % WIZARD_TALK.length])}\u201d</p>`;
    } else if (tab === 'shop') {
      const coins = d.inventory.countOf(COIN);
      const offers = m.offers();
      body.innerHTML = `<div class="trade-coins">${itemChip(COIN, coins)} <span>You have ${coins} coin${coins === 1 ? '' : 's'}.</span></div>`
        + (offers.length ? `<div class="recipe-grid">${offers.map((o) => {
          const spec = ITEMS_BY_ID.get(o.item);
          const ico = itemIcon(spec, { size: 40 }) ?? glyphSvg(spec?.glyph, { size: 30, color: spec?.color ?? 0x888888 });
          const afford = coins >= o.price;
          return `<div class="recipe-tile ${afford ? '' : 'blocked'}"><span class="recipe-icon">${ico}</span>
            <strong class="recipe-name">${escapeHtml(itemName(o.item))}${o.count > 1 ? ` x${o.count}` : ''}</strong>
            <span class="recipe-cost">${itemChip(COIN, o.price, { have: coins, short: !afford })}</span>
            <div class="recipe-actions"><button class="secondary${afford ? '' : ' cannot'}" data-wiz-buy="${o.item}">Buy</button></div></div>`;
        }).join('')}</div>` : '<p class="export-note">He has no seeds to sell yet. Fruit seeds come with the Plant Pot.</p>');
      body.querySelectorAll('[data-wiz-buy]').forEach((b) => b.addEventListener('click', () => {
        const res = m.buy(b.dataset.wizBuy, d.inventory);
        this.bus.emit('toast', res.ok ? { kind: 'challenge', title: `Bought ${itemName(b.dataset.wizBuy).toLowerCase()}`, body: `${res.price} coins` } : { kind: 'xp', title: 'Cannot buy that', body: res.reason });
        this.showWizard('shop');
      }));
    } else if (tab === 'quests') {
      const pr = m.progress(d.inventory);
      const rewardWords = (q) => (q.reward?.item ? `the ${itemName(q.reward.item)}` : q.reward?.recipe ? `the ${q.reward.recipe.replace(/_/g, ' ')} recipe` : 'nothing but his thanks');
      // WIZ-7: why Hand in is not ready, for its tooltip.
      const missing = !pr || pr.ready ? '' : ['Not done yet.',
        !pr.levelOk ? `Needs Magic level ${pr.quest.level}.` : '',
        pr.items.length ? `Missing: ${pr.items.filter((i) => i.have < i.need).map((i) => `${i.need - i.have} ${itemName(i.id).toLowerCase()}`).join(', ') || 'nothing'}.` : `${pr.have} of ${pr.need} done.`].filter(Boolean).join(' ');
      const done = WIZARD_QUESTS.slice(0, m.chain.step);
      const next = WIZARD_QUESTS.slice(m.chain.step + 1);
      body.innerHTML = (pr ? `<div class="building-sec"><h4>${escapeHtml(pr.quest.name)}</h4>
          <p>${escapeHtml(pr.quest.blurb)}</p>
          ${pr.items.length ? `<div class="recipe-cost">${pr.items.map((i) => itemChip(i.id, i.need, { have: i.have, short: i.have < i.need })).join('')}</div>` : `<div class="research-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${pr.need}" aria-valuenow="${pr.have}"><i style="width:${Math.round((pr.have / pr.need) * 100)}%"></i></div><p class="dim">${pr.have} of ${pr.need}</p>`}
          ${pr.quest.level ? `<p class="${pr.levelOk ? 'dim' : 'warn'}">Needs Magic level ${pr.quest.level}</p>` : ''}
          <p class="dim">Reward: ${escapeHtml(rewardWords(pr.quest))} and ${pr.quest.points} Magic points.</p>
          <span class="hand-wrap"><button class="primary${pr.ready ? '' : ' cannot'}" data-wiz-hand${pr.ready ? '' : ` aria-disabled="true" title="${escapeAttr(missing)}"`}>Hand in</button>
          <span class="hand-tip" role="status" hidden>${escapeHtml(missing)}</span></span></div>`
        : '<p class="export-note">He has nothing more to ask of you.</p>')
        + (done.length ? `<h4 class="bench-group">Done</h4><p class="dim">${done.map((q) => escapeHtml(q.name)).join(' \u00b7 ')}</p>` : '')
        + (next.length ? `<h4 class="bench-group">Still to come</h4><p class="dim">${next.length} more, in order.</p>` : '');
      body.querySelector('[data-wiz-hand]')?.addEventListener('click', (e) => {
        // aria-disabled, not disabled: iOS gives a disabled button no tap, so no tooltip.
        if (e.currentTarget.getAttribute('aria-disabled') === 'true') {
          const tip = body.querySelector('.hand-tip');
          tip.hidden = false;
          clearTimeout(this.handTipTimer);
          this.handTipTimer = setTimeout(() => { tip.hidden = true; }, 3500);
          return;
        }
        const res = m.complete(d.inventory);
        this.bus.emit('toast', res.ok ? { kind: 'challenge', title: `${res.quest.name} done`, body: `+${res.quest.points} Magic points${res.reward?.item ? `, ${itemName(res.reward.item)}` : res.reward?.recipe ? `, taught: ${(POTIONS.find((p) => p.id === res.reward.recipe)?.name ?? res.reward.recipe.replace(/_/g, ' ')).toLowerCase()}` : ''}` } : { kind: 'xp', title: 'Not yet', body: res.reason });
        if (res.leveled) this.bus.emit('toast', { kind: 'challenge', title: `Magic level ${res.leveled}` });
        this.renderBag?.();
        this.showWizard('quests');
      });
    } else {
      const known = POTIONS.filter((p) => m.knows(p.id));
      body.innerHTML = '<p class="export-note">Brew at a Magic Cauldron. Moonwater is the base: water, a pale mushroom and 2 leaves.</p>'
        + (known.length ? `<div class="recipe-grid">${known.map((p) => {
          const spec = ITEMS_BY_ID.get(`potion_${p.id}`);
          const ico = itemIcon(spec, { size: 40 }) ?? glyphSvg('flask', { size: 30, color: p.color });
          const mins = clockOf(m.potionSeconds(p.seconds));
          return `<div class="recipe-tile"><span class="recipe-icon" data-tip="${escapeAttr(p.name)}" data-tip-info="${escapeAttr(p.says)}">${ico}</span>
            <strong class="recipe-name">${escapeHtml(p.name)}</strong>
            <span class="recipe-cost">${Object.entries(p.inputs).map(([id, n]) => itemChip(id, n)).join('')}</span>
            <span class="dim">${escapeHtml(p.says)}. Lasts ${mins}.</span></div>`;
        }).join('')}</div>` : '<p class="dim">He has not taught you any potions yet. Finish his quests.</p>');
    }
  }

  /**
   * A chip for each drink going, beside the hearts: a flask in the drink's
   * colour and the time it has left. Called every frame; only touches the
   * page when what it says has changed.
   */
  renderBoosts() {
    const box = this.q('#vital-boosts');
    const boosts = this.duilt?.boosts ?? {};
    const names = Object.keys(BOOSTS).filter((n) => boosts[n] > 0);
    const key = names.map((n) => `${n}${clockOf(boosts[n])}`).join();
    if (!box || key === this.boostKey) return;
    this.boostKey = key;
    box.hidden = !names.length;
    box.innerHTML = names.map((n) => `<span class="boost" title="${BOOSTS[n].name}: ${BOOSTS[n].says}">`
      + `<svg viewBox="0 0 24 24" style="fill:${BOOSTS[n].color}"><path d="M9 3h6v2h-1v3.2l4.6 7.6A3 3 0 0 1 16 20H8a3 3 0 0 1-2.6-4.2L10 8.2V5H9Z"/></svg>`
      + `<b>${clockOf(boosts[n])}</b></span>`).join('');
  }

  /**
   * The soldier nearest to coming out of training, on the HUD beside the
   * drinks: who, a bar, the time left, and how many more are in line.
   * Called every frame; only touches the page when what it says has changed.
   * Tapping it says the whole line.
   */
  renderTraining() {
    const box = this.q('#vital-training');
    const d = this.duilt;
    if (!box || !d) return;
    const next = d.sandbox ? null : d.defenders.nextOut(d.days, GAME_DAY_SECONDS);
    const pct = next ? Math.round(next.ratio * 100) : 0;
    const key = next ? `${next.unit}:${clockOf(next.secondsLeft)}:${pct}:${next.more}` : '';
    if (key === this.trainingKey) return;
    this.trainingKey = key;
    box.hidden = !next;
    if (!next) return;
    const u = UNITS_BY_ID.get(next.unit);
    const who = u?.name.toLowerCase() ?? 'soldier';
    box.title = `Training ${/^[aeiou]/.test(who) ? 'an' : 'a'} ${who} at the barracks`;
    box.innerHTML = `<span class="train-glyph">${glyphSvg(UNIT_GLYPHS[next.unit] ?? 'sword', { size: 14 })}</span>`
      + `<span class="train-hud-name">${escapeHtml(u?.name ?? '')}</span>`
      + `<span class="train-hud-bar"><i style="width:${pct}%"></i></span>`
      + `<b>${next.ratio >= 1 ? 'ready' : clockOf(next.secondsLeft)}</b>`
      + (next.more ? `<span class="train-hud-more">+${next.more}</span>` : '');
    if (!box.dataset.wired) {
      box.dataset.wired = '1';
      box.addEventListener('click', () => {
        const all = Object.values(this.duilt?.defenders.trained ?? {}).flatMap((t) => t.queue);
        const names = all.map((id) => UNITS_BY_ID.get(id)?.name.toLowerCase()).filter(Boolean);
        this.bus.emit('toast', { kind: 'xp', title: `Training ${names.length === 1 ? 'a soldier' : `${names.length} soldiers`}`, body: names.join(', ') });
      });
    }
  }

  /**
   * The goal line (LAUNCH-1). Looked at twice a second, drawn only when what
   * it says has changed.
   */
  renderGoalLine(now = performance.now()) {
    const box = this.q('#goal-line');
    const d = this.duilt;
    if (!box || now < (this.goalLineAt ?? 0)) return;
    this.goalLineAt = now + 500;
    const p = this.game.player?.position;
    if (d && p && d.age === 1 && !d.firsts.has('walked')) {
      if (this.walkFrom?.d !== d) this.walkFrom = { d, x: p.x, z: p.z };
      if (Math.hypot(p.x - this.walkFrom.x, p.z - this.walkFrom.z) >= WALKED) d.firsts.add('walked');
    }
    const step = this.game.controls?.goalLine === 'off' ? null : guideStep(d, { touch: this.touch, selected: this.game.selectedItemId });
    const count = step?.need ? `${step.have} of ${step.need}` : '';
    const key = step ? `${step.id}|${step.text}|${count}` : '';
    if (key === this.goalLineKey) return;
    const fresh = step && step.id !== this.goalLineId;
    this.goalLineKey = key;
    this.goalLineId = step?.id;
    box.hidden = !step;
    document.body.classList.toggle('has-goal-line', !!step);
    if (!step) return;
    box.children[0].textContent = `Age ${step.age}`;
    box.children[1].textContent = step.text;
    box.children[2].textContent = count;
    if (fresh) { box.classList.remove('fresh'); void box.offsetWidth; box.classList.add('fresh'); }
    if (!box.dataset.wired) {
      box.dataset.wired = '1';
      box.addEventListener('click', () => this.game.ui.openPanel('panel-stats'));
    }
  }

  /**
   * PLAY-34: a quest that comes ready is said once, with a button to it. They
   * used to wait in Goals, finished and unclaimed, with nothing on the screen.
   */
  renderQuestReady(now = performance.now()) {
    const d = this.duilt;
    if (!d || d.sandbox || now < (this.questsAt ?? 0)) return;
    this.questsAt = now + 3000;
    if (this.questSaid?.d !== d) this.questSaid = { d, ids: new Set() };
    const fresh = d.questBoard().filter((r) => r.ready && !this.questSaid.ids.has(r.quest.id));
    if (!fresh.length) return;
    for (const r of fresh) this.questSaid.ids.add(r.quest.id);
    const one = fresh.length === 1;
    this.bus.emit('toast', {
      kind: 'challenge',
      title: one ? `Quest ready: ${fresh[0].quest.title}` : `${fresh.length} quests are ready`,
      body: one ? 'Hand it in for your reward.' : 'Hand them in for your rewards.',
      action: { label: 'Show', onClick: () => this.openQuests() },
      duration: 9000,
    });
  }

  openQuests() {
    this.game.ui.openPanel('panel-stats');
    this.q('#quests-tab')?.click();
  }

  /**
   * IMP-22: the round being fought. `track` is duilt/warTracker.js's (null
   * hides it). Text is rewritten only when it changes; the arrow turns in
   * 10 degree steps.
   */
  renderWar(track, round, coming = null) {
    const box = this.q('#vital-war');
    if (!box) return;
    // Between rounds (owner, 9 November, on the desktop: "not seeing the top
    // indication that the warriors are coming"): the next round and how long
    // until it sets out, with no arrow or bar yet. `coming` is { seconds,
    // away }, away meaning you are too far from home for it to come.
    if (!track && coming) {
      const s = Math.max(0, Math.ceil(coming.seconds));
      const when = coming.away ? 'when you are home' : s >= 60 ? `in ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `in ${s} s`;
      const key = `next:${round}:${when}`;
      if (key === this.warKey) return;
      this.warKey = key;
      box.hidden = false;
      box.classList.add('coming');
      box.querySelector('.war-text').textContent = round === 'practice' ? `Practice raid ${when}` : `Round ${round} comes ${when}`;
      box.title = round === 'practice' ? 'A practice raid' : coming.away ? 'A round only comes while you are near home' : 'The next round of the war';
      return;
    }
    const deg = track ? Math.round((track.turn * 180) / Math.PI / 10) * 10 : 0;
    const key = track ? `${round}:${track.left}:${track.total}:${Math.round(track.dist / 5) * 5}:${deg}` : '';
    if (key === this.warKey) return;
    this.warKey = key;
    box.hidden = !track;
    box.classList.remove('coming');
    if (!track) return;
    const far = Math.round(track.dist);
    box.querySelector('.war-text').textContent = round === 'practice' ? `Practice · ${track.left} of ${track.total} left · ${far} m` : `Round ${round} · ${track.left} of ${track.total} left · ${far} m`;
    // IMP-27 (owner, 8 November): "a bar on top, that empties when a soldier
    // is killed": full when the round arrives, empty when the last one falls.
    box.querySelector('.war-bar i').style.width = `${Math.round((100 * track.left) / Math.max(1, track.total))}%`;
    box.querySelector('.war-arrow').style.transform = `rotate(${deg}deg)`;
    box.title = `The nearest attacker is ${far} blocks away; the arrow points to them from where you look`;
  }

  /** The army's banner: how many are left, and what they're doing. Hidden until you have one. */
  renderArmy() {
    const army = this.duilt?.army;
    const box = this.q('#vital-army');
    if (!box) return;
    const on = !!army?.active && !this.duilt.sandbox;
    const key = on ? `${army.total}:${army.mode}:${army.marching}` : '';
    if (key === this.armyKey) return;
    this.armyKey = key;
    box.hidden = !on;
    if (!on) { this.q('#army-wheel').hidden = true; return; }
    this.q('#army-count').textContent = army.total;
    this.q('#army-mode').textContent = army.marching ? 'on the march' : { follow: 'following', hold: 'holding', attack: 'attacking', line: 'in line' }[army.mode];
    this.el.querySelectorAll('[data-army]').forEach((b) => b.classList.toggle('on', b.dataset.army === army.mode));
  }

  /**
   * The suspicion meter: { level 0..1, rising, reason, discovered }, or
   * null to hide it. White while they've no reason to look at you, amber,
   * then red; it pulses while it climbs, and says what's giving you away.
   */
  renderSuspicion(s) {
    const box = this.q('#vital-suspicion');
    if (!box) return;
    const key = s ? `${Math.round(s.level * 50)}:${s.rising}:${s.reason}:${s.discovered}` : '';
    if (key === this.susKey) return;
    this.susKey = key;
    box.hidden = !s;
    if (!s) return;
    const fill = this.q('#sus-fill');
    fill.style.width = `${Math.round(s.level * 100)}%`;
    box.classList.toggle('wary', s.level >= 0.4 && s.level < 0.75);
    box.classList.toggle('high', s.level >= 0.75);
    box.classList.toggle('rising', !!s.rising && !s.discovered);
    box.classList.toggle('discovered', !!s.discovered);
    this.q('#sus-reason').textContent = s.discovered ? 'Discovered' : s.reason ?? (s.level > 0.02 ? 'easing' : 'unseen');
  }

  /** A red flash at the edges of the screen when you're hurt — stronger when you die. */
  flashHurt(strong = false) {
    const el = this.q('#hurt-flash');
    if (!el) return;
    el.classList.remove('on', 'strong');
    void el.offsetWidth; // restart the fade
    el.classList.add('on');
    if (strong) el.classList.add('strong');
  }

  renderVitals() {
    const d = this.duilt;
    if (!d) return;
    this.renderHealth();
    const pct = Math.max(0, Math.min(100, (d.hunger.value / MAX_HUNGER) * 100));
    const fill = this.q('#hunger-fill');
    fill.style.width = `${pct}%`;
    fill.classList.toggle('low', d.hunger.isHungry);
    const food = d.hunger.bestFoodIn(d.inventory);
    const eat = this.q('#btn-eat');
    eat.hidden = !(food && d.hunger.value < MAX_HUNGER - 1);
    if (food) eat.textContent = `Eat ${itemName(food)}`;
    this.renderPeople();
  }

  /** How many have moved in, out of how many your houses have room for. */
  renderPeople() {
    const d = this.duilt;
    const box = this.q('#vital-people');
    if (!d || !box) return;
    const { population, target, houses, hungry, soldiers } = d.settlers;
    // Hidden until there is a house: a 0/0 on the HUD from the first minute is
    // a promise the game has not made yet. Soldiers live here too, in their
    // barracks's bunks: counted on both sides, so they never look like a
    // house standing empty.
    box.hidden = houses === 0 && population === 0 && soldiers === 0;
    this.q('#people-count').textContent = `${population + soldiers}/${target + soldiers}`;
    // Hunger wins the tooltip: it is the one that is costing you something.
    box.title = hungry
      ? `${hungry === 1 ? 'Somebody is' : `${hungry} people are`} hungry — tap to feed them, or fill the granary`
      : (d.settlers.blockedReason() ?? `${target - population} more on the way`);
    box.classList.toggle('full', population >= target && target > 0 && !hungry);
    box.classList.toggle('hungry', hungry > 0);
    if (!hungry) this.saidHungry = false;
    this.renderMoodDot(box, d.settlers); // PLAY-13
  }

  /**
   * The state of the settlement, said out loud.
   *
   * One house reads as "0/0" and looks broken, because from the outside it is
   * indistinguishable from a game that forgot to send anybody. It isn't: the
   * first house is yours and the second is the one that brings somebody, and
   * that rule was only ever written in a hover tooltip. Tapping asks.
   */
  sayPeople() {
    const d = this.duilt;
    if (!d) return;
    const { population, target, houses, hungry, soldiers } = d.settlers;
    if (hungry) return this.giveFood();
    if (population > 0) return this.game.ui.openPanel('panel-town'); // PLAY-13: nobody hungry, so show the town
    const say = (title, body) => this.bus.emit('toast', { kind: 'xp', title, body });
    // The soldiers are counted with everyone (they live in the barracks).
    const camp = soldiers ? ` and ${soldiers} soldier${soldiers === 1 ? '' : 's'}` : '';
    const reason = d.settlers.blockedReason();
    if (reason) return say(houses || soldiers ? `${population} living here${camp}` : 'Nobody lives here yet', reason);
    say(`${population} of ${target} moved in${camp}`,
      population < target ? 'Somebody is on the way' : 'Every house has a household');
  }

  eat() {
    const d = this.duilt;
    if (!d) return;
    const r = d.eat();
    this.bus.emit('toast', r.ok
      ? { kind: 'challenge', title: 'That helps', body: `+${r.restored} hunger` }
      : { kind: 'xp', title: r.reason });
    this.renderVitals();
  }

  /**
   * The end of the game.
   *
   * Six ages, and then nothing after — which needed saying somewhere, because
   * a border that stops moving reads as a bug rather than an ending. It counts
   * what is actually standing in the world rather than congratulating you in
   * the abstract: the buildings are the record of what you did.
   */
  /** How your path ended, told in a few lines: the Stone path's conquest, or the Sky path's defence. */
  endingStory(d) {
    const story = d.skyFallen && d.ring === 'black' && d.skyWar?.yielded
      ? ['The Sky Kingdom has yielded.', 'You cut its four great chains, and it sank lower day by day, until its King came down from his throne and gave up the island you fell from.',
        'The Stone King has named you Lord of the Sky. The stone god has what he wanted — and so, for now, do you.']
      : d.skyFallen && d.ring === 'black'
      ? ['The Sky King is fallen.', 'The island you fell from now hangs over land that answers to you. Its white halls are quiet; its chains run down to towers your warriors hold.',
        'The Stone King has named you Lord of the Sky. The stone god has what he wanted — and so, for now, do you.']
      : d.war?.stage === 'won' && d.war.settled
        ? ['The war is over.', 'You freed the captives of a Stone fort, and paid its King for peace. His army went home.',
          'Above your settlement at night, the sky god\'s fireflies drift — his blessing on the land you held.']
      : d.war?.stage === 'won'
        ? ['The Ten Rounds are over.', 'Ten times the Stone Kingdom came for you, and ten times it went home with nothing. Your walls stand; your people sleep easy.',
          'Above your settlement at night, the sky god\'s fireflies drift — his blessing on the land you held.',
          d.war.best ? `The King\'s captains have come back for you since. The highest round you have beaten is ${d.war.best}.` : 'The King\'s captains would still like a word. Sound a war horn if you want them back.']
        : null;
    if (!story) return '';
    const [head, ...rest] = story;
    return `<div class="finish-story"><p class="finish-line"><strong>${head}</strong></p>${rest.map((l) => `<p class="finish-line">${l}</p>`).join('')}</div>`;
  }

  /** LAUNCH-38: what a Battle world's last battle came to. */
  battleResultHtml(d) {
    const t = d.battle.tally, n = (v, one, many = `${one}s`) => `${v} ${v === 1 ? one : many}`;
    const rows = [
      ['Days played', Math.max(1, Math.ceil(d.days))],
      ['Armies beaten', t.won], ['Armies that beat you', t.lost],
      ...d.battle.list.map((r) => [`${d.rivalName(r.id)} taken`, n(r.falls, 'time')]),
      ['Gold won', t.gold],
    ];
    return `<div class="finish-story"><p class="finish-line"><strong>You won the battle.</strong></p>
        <p class="finish-line">Three cities fell to you, and their three armies broke at your walls together.</p></div>
      <ul class="finish-list" data-battle-result>${rows.map(([k, v]) => `<li>${escapeHtml(k)}<span class="finish-n">${v}</span></li>`).join('')}</ul>
      <p class="finish-line dim">The world stays as it is. The rivals rebuild, and their armies will come again one at a time.</p>
      <div class="building-actions">
        <button class="primary" data-keep>Keep playing</button>
        <button class="secondary" data-leave>Back to the worlds</button>
      </div>`;
  }

  finishButtons(body) {
    body.querySelector('[data-keep]').addEventListener('click', () => this.closePanel('panel-finish'));
    body.querySelector('[data-leave]').addEventListener('click', () => this.onLeave?.());
  }

  renderFinish() {
    const d = this.duilt;
    if (!d) return this.noWorld('#finish-body');
    const body = this.q('#finish-body');
    if (d.battle?.last.stage === 'won' && this.battleResult) {
      const sub = this.q('#finish-sub');
      if (sub) sub.textContent = 'The last battle, won.';
      body.innerHTML = this.battleResultHtml(d);
      return void this.finishButtons(body);
    }
    const sub = this.q('#finish-sub');
    const dark = d.skyFallen && d.ring === 'black';
    if (sub) sub.textContent = dark ? 'The Stone path, to its end.' : d.war?.stage === 'won' ? 'The Sky path, to its end.' : 'Six ages, from thirty-two blocks to the whole map.';
    // The Stone path can end before the last age is done: then there's still that to do.
    const allAges = d.age >= FINAL_AGE && d.ageComplete();

    const byType = new Map();
    for (const s of d.structures.list()) {
      if (!s.valid) continue;
      byType.set(s.type, (byType.get(s.type) ?? 0) + 1);
    }
    const rows = [...byType.entries()]
      .map(([type, n]) => ({ spec: STRUCTURES_BY_ID.get(type), n }))
      .filter((r) => r.spec)
      .sort((a, b) => (a.spec.age - b.spec.age) || a.spec.name.localeCompare(b.spec.name));

    const end = allAges ? finale(d, { floors: !!this.game.floorsOpen?.() }) : null; // PLAY-40
    body.innerHTML = `
      ${end ? `<div class="finish-story"><p class="finish-line"><strong>The last Age is done.</strong></p>${end.lines.map((l) => `<p class="finish-line">${l}</p>`).join('')}</div>
      ${end.left.length ? `<p class="finish-line">Still to do, if you like:</p>
      <ul class="finish-list" data-still>${end.left.map(([k, v]) => `<li>${k}<span class="finish-n">${v}</span></li>`).join('')}</ul>` : ''}` : this.endingStory(d)}
      <p class="finish-line">You arrived on thirty-two blocks of land with an axe and a bucket.
         What is standing now:</p>
      <ul class="finish-list">
        ${rows.map((r) => `<li>${r.spec.name}<span class="finish-n">${r.n}</span></li>`).join('')
          || '<li>Nothing, somehow.</li>'}
      </ul>
      <p class="finish-line dim">${allAges ? 'The world stays as it is, and you can keep building in it.' : `The world stays as it is. You can keep building in it, and the
         ages you haven't finished are still there to finish.`}</p>
      <div class="building-actions">
        <button class="primary" data-keep>Keep building</button>
        <button class="secondary" data-leave>Back to the worlds</button>
      </div>`;

    this.finishButtons(body);
  }

  // ---- the bag ----

  /**
   * What a panel says when it is opened without a Duilt world behind it.
   *
   * These renderers used to just return, which left the title, the subtitle and
   * an empty box — indistinguishable from a broken panel, and that is exactly
   * how it reached a phone. A panel should always be able to explain itself.
   */
  noWorld(sel) {
    const box = this.q(sel);
    if (box) {
      box.innerHTML = `<div class="sub" style="margin:0">This is part of a Duilt world.
        Open Menu \u2192 New world \u2192 Duilt to begin one.</div>`;
    }
    return null;
  }

  /** Food goes bad in a Duilt world, never in a sandbox (FOOD-2). */
  get spoils() { return !!this.duilt && !this.duilt.sandbox; }

  /**
   * One slot, drawn the same wherever it is.
   *
   * The bag and a storehouse are two containers of the same kind, and a slot
   * that looked different in one of them would read as a different sort of
   * thing. `attr` is what the click handler keys off, so each grid can tell
   * its own slots apart from the other's.
   */
  slotHtml(s, i, { attr = 'data-slot', held = false, empty = 'Empty slot', discardAttr = null, place = 'loose' } = {}) {
    if (!s) return `<button class="bag-slot empty" ${attr}="${i}" aria-label="${empty} ${i + 1}"></button>`;
    const spec = ITEMS_BY_ID.get(s.id);
    const worn = spec?.durability ? Math.round((1 - s.wear / spec.durability) * 100) : null;
    const colour = `#${(spec?.color ?? 0x888888).toString(16).padStart(6, '0')}`;
    const button = `
      <button class="bag-slot ${held ? 'held' : ''}" ${attr}="${i}" aria-label="${itemName(s.id)}, ${s.count}" data-tip="${escapeAttr(itemName(s.id))}" data-tip-info="${escapeAttr(this.itemBits(s, spec, place).join(' · '))}">
        <span class="swatch${itemIcon(spec) ? ' swatch-cube' : ''}"${itemIcon(spec) ? '' : ` style="background:${colour}"`}>${
          itemIcon(spec, { size: 34 }) ?? glyphSvg(spec?.glyph, { size: 20, color: spec?.color ?? 0x888888 })}</span>
        ${s.count > 1 ? `<span class="count">${s.count}</span>` : ''}
        ${worn != null ? `<span class="wear"><i style="width:${worn}%"></i></span>` : this.spoils ? freshnessBar(s) : ''}
      </button>`;
    // A sibling button, not nested inside the slot — a button inside a button
    // is invalid markup, and this one needs its own click that the slot's
    // lift/drop never sees.
    if (!discardAttr) return button;
    return `
      <div class="bag-slot-wrap">
        ${button}
        <button class="slot-discard" ${discardAttr}="${i}" title="Throw away" aria-label="Throw away ${itemName(s.id)}">${icon('close')}</button>
      </div>`;
  }

  /**
   * Two grids over one inventory, not two containers — the split is purely
   * where PLAYABLE_SLOTS falls in `d.inventory.slots`, so lifting from one
   * grid and dropping in the other is the exact same `inv.move(from, to)`
   * that already reorders either grid on its own. `data-slot` always carries
   * the real, absolute index into the one array, whichever grid drew it.
   *
   * Reported directly: the hotbar used to fill itself from the bag with
   * nothing to press and nothing to arrange. This is that arranging —
   * Equipped is read straight off by UIManager.buildHotbar, so dragging an
   * item up here is what puts it in the hotbar, and dragging it back down is
   * what takes it out.
   */
  renderBag() {
    const d = this.duilt;
    if (!d) {
      const hg = this.q('#bag-hotbar-grid');
      const g = this.q('#bag-grid');
      if (hg) hg.innerHTML = '';
      if (g) g.innerHTML = '';
      return this.noWorld('#bag-detail');
    }
    const hotbarGrid = this.q('#bag-hotbar-grid');
    const grid = this.q('#bag-grid');
    if (!grid || !hotbarGrid) return;
    this.renderBagSkills();
    const slots = d.inventory.slots;
    // Nothing is thrown away from a creative bag — see Inventory's `endless`.
    const bin = d.inventory.endless ? null : 'data-discard';
    const slotHtml = (s, i) => this.slotHtml(s, i, { attr: 'data-slot', held: this.held === i, discardAttr: bin });

    this.renderWear();
    hotbarGrid.innerHTML = slots.slice(0, PLAYABLE_SLOTS).map(slotHtml).join('');
    const query = this.q('#bag-search')?.value.trim().toLowerCase() ?? '';
    const loadout = this.q('#bag-loadout');
    if (loadout) loadout.hidden = !!query;
    // Search the whole inventory, including equipped items, but keep each
    // original index so lift/drop, discard and drag still reach the right slot.
    if (query) {
      grid.innerHTML = slots.map((slot, index) => slot && itemName(slot.id).toLowerCase().includes(query)
        ? slotHtml(slot, index) : '').join('')
        || '<p class="bag-empty dim" role="status">No items match your search.</p>';
    } else {
      grid.innerHTML = slots.slice(PLAYABLE_SLOTS).map((s, j) => slotHtml(s, j + PLAYABLE_SLOTS)).join('');
    }
    const label = this.q('#bag-grid-label');
    if (label) label.textContent = query ? 'Search results' : 'Your bag';

    for (const g of [hotbarGrid, grid]) {
      g.querySelectorAll('[data-slot]').forEach((btn) => this.bindSlot(btn));
      g.querySelectorAll('[data-discard]').forEach((btn) =>
        btn.addEventListener('click', (e) => { e.stopPropagation(); this.askDiscard(Number(btn.dataset.discard)); }));
    }
    this.q('#bag-sub').textContent = this.held != null
      ? `Holding ${itemName(slots[this.held]?.id ?? '')} — tap a slot to put it down.`
      : 'Tap an item to lift it, tap a slot to put it down. Hold to split a stack.';
    this.renderDetail();
    this.refreshSlotTip();
    this.markCarry();
  }

  /** The seven things you wear, each its own slot with its name under it. */
  renderWear() {
    const d = this.duilt, grid = this.q('#bag-wear-grid');
    if (!d || !grid) return;
    const heldId = this.held != null ? d.inventory.slots[this.held]?.id : null;
    const fits = ITEMS_BY_ID.get(heldId)?.wears ?? null;
    grid.innerHTML = WEAR_SLOTS.map((k) => {
      const piece = d.worn[k];
      const spec = ITEMS_BY_ID.get(piece?.id);
      const inner = spec
        ? `<span class="swatch swatch-cube">${itemIcon(spec, { size: 34 }) ?? glyphSvg(spec.glyph, { size: 20, color: spec.color })}</span>`
          + (spec.durability ? `<span class="wear"><i style="width:${Math.round((1 - piece.wear / spec.durability) * 100)}%"></i></span>` : '')
        : `<span class="wear-ghost">${glyphSvg({ head: 'helm', body: 'cuirass', legs: 'greaves', feet: 'boots', back: 'backpack', ring: 'ring', offhand: 'shield' }[k], { size: 22, color: 0x9aa0a6 })}</span>`;
      const what = spec?.armour ? `${spec.armour} armour` : spec?.bagSlots ? `+${spec.bagSlots} bag slots` : '';
      const tip = spec ? `${spec.name}${what ? ` · ${what}` : ''} — tap to take off` : `${SLOT_NAMES[k]} — nothing on`;
      return `<div class="wear-cell"><button class="bag-slot wear-slot${spec ? '' : ' empty'}${fits === k ? ' fits' : ''}" data-wear="${k}"
        aria-label="${escapeAttr(tip)}" data-tip="${escapeAttr(spec ? spec.name : SLOT_NAMES[k])}" data-tip-info="${escapeAttr(spec ? `${what ? `${what} · ` : ''}tap to take off` : k === 'ring' ? 'Forged at a forge' /* PLAY-11 */ : k === 'back' ? 'Lift a backpack from your bag, then tap here' : k === 'offhand' ? 'Lift a shield from your bag, then tap here' : 'Lift a piece from your bag, then tap here')}">${inner}</button>
        <span class="wear-label">${SLOT_NAMES[k]}</span></div>`;
    }).join('');
    grid.querySelectorAll('[data-wear]').forEach((btn) => btn.addEventListener('click', () => this.tapWear(btn.dataset.wear)));
    const points = d.armour();
    const extra = ITEMS_BY_ID.get(d.worn.back?.id)?.bagSlots ?? 0;
    const parts = [
      points ? `${points} armour, a blow ${Math.round(points * ARMOUR_PER_POINT * 100)}% softer` : null,
      extra ? `+${extra} bag slots` : null,
    ].filter(Boolean);
    this.q('#armour-sum').textContent = parts.length ? `— ${parts.join(' · ')}` : '— nothing on';
  }

  /** A wear slot tapped: put on what's lifted, or take off what's there. */
  tapWear(k) {
    const d = this.duilt;
    if (!d) return;
    if (this.held != null) {
      const spec = ITEMS_BY_ID.get(d.inventory.slots[this.held]?.id);
      if (spec?.wears !== k) {
        this.bus.emit('toast', { kind: 'xp', title: spec?.wears ? `That goes on your ${SLOT_NAMES[spec.wears].toLowerCase()}` : `You can't wear ${itemName(spec?.id ?? '').toLowerCase()}` });
        return;
      }
      const r = d.wear(this.held);
      this.held = null;
      this.bus.emit('toast', { kind: 'xp', title: r.ok ? `Wearing the ${spec.name.toLowerCase()}` : r.reason });
    } else if (d.worn[k]) {
      const r = d.takeOff(k);
      this.bus.emit('toast', { kind: 'xp', title: r.ok ? `Took off the ${itemName(r.id).toLowerCase()}` : r.reason });
    } else {
      this.bus.emit('toast', { kind: 'xp', title: k === 'ring' ? 'Your ring is forged at a forge, once a temple is a High Temple' /* PLAY-11 */
        : k === 'back' ? 'Make a backpack at the bench, lift it from your bag, then tap Back'
          : `Lift a piece of armour from your bag, then tap ${SLOT_NAMES[k]}` });
    }
    this.renderBag();
    this.renderHealth();
  }

  /** Tap lifts and drops; a long hold splits. Identical on mouse and finger. */
  bindSlot(btn) {
    const i = Number(btn.dataset.slot);
    let timer = null, didHold = false;

    const start = (e) => {
      didHold = false;
      // A finger's hold picks the slot up (wireSlotCarry); only a mouse holds to split.
      if (e?.pointerType && e.pointerType !== 'mouse') return;
      timer = setTimeout(() => {
        didHold = true;
        if (this.duilt?.inventory.split(i)) {
          this.bus.emit('toast', { kind: 'xp', title: 'Split the stack' });
        }
      }, HOLD_MS);
    };
    const end = (e) => {
      clearTimeout(timer);
      if (didHold) { e?.preventDefault?.(); return; }
      // A long press, or a tap while a slot is picked up, is handled on `click` (wireSlotCarry).
      if (this.pressPicked || this.carry) return;
      this.tapSlot(i);
    };
    const cancel = () => clearTimeout(timer);

    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointerleave', cancel);
    btn.addEventListener('pointercancel', cancel);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  tapSlot(i) {
    const inv = this.duilt?.inventory;
    if (!inv) return;
    if (this.held == null) {
      if (inv.slots[i]) this.held = i;
    } else if (this.held === i) {
      this.held = null;
    } else {
      inv.move(this.held, i);
      this.held = null;
    }
    this.renderBag();
  }

  /** Asks first, as a storehouse does: a thrown stack does not come back. */
  async askDiscard(i) {
    const inv = this.duilt?.inventory, slot = inv?.slots[i];
    if (!slot) return;
    const what = `${slot.count > 1 ? `${slot.count} ` : ''}${itemName(slot.id).toLowerCase()}`;
    if (!await this.confirm({ title: `Throw away ${what}?`, body: slot.count > 1 ? 'They\'re gone for good.' : 'It\'s gone for good.', ok: 'Throw away', danger: true })) return;
    // Still the same stack: the bag may have moved while you decided.
    if (inv.slots[i] === slot) this.discardSlot(i);
  }

  /**
   * The trash icon on a slot (askDiscard asks first), no lift-and-drop
   * needed. Reported directly: with how fast the bag fills up, every slot
   * eventually has *something* in it, and there was no way to clear space
   * except crafting it away or handing it to a storehouse that is also full.
   */
  discardSlot(i) {
    const inv = this.duilt?.inventory;
    if (!inv) return;
    const gone = inv.discard(i);
    if (!gone) return;
    if (this.held === i) this.held = null;
    this.bus.emit('toast', { kind: 'xp', title: `Threw away ${gone.count > 1 ? `${gone.count} ` : ''}${itemName(gone.id).toLowerCase()}` });
    this.renderBag();
  }

  /**
   * The same handful of facts about a slot — what it stacks to, where it
   * comes from, what's left of it — wherever they're read: the bag's own
   * detail box below the grid, and slotTooltip's hover card on the slot
   * itself.
   */
  itemBits(s, spec, place = 'loose') {
    const bits = [`Stacks to ${stackLimit(s.id)}`];
    if (spec?.madeBy) bits.push(spec.madeBy);
    if (isTool(s.id) && spec?.durability) bits.push(`${spec.durability - s.wear} uses left`);
    if (spec?.wears) bits.push(`${spec.armour} armour, worn on the ${spec.wears} — lift it, then tap ${SLOT_NAMES[spec.wears]}`);
    if (isFood(s.id)) bits.push(`Restores ${spec.feeds} hunger`);
    if (this.spoils) { const line = freshnessText(s, place); if (line) bits.push(line); }
    return bits;
  }

  /**
   * The name-and-what-it-does card over whichever slot the mouse is on.
   *
   * This was a native `title` first, and it didn't work in play: the browser
   * waits a second or more of perfect stillness before showing one, and the
   * bag re-renders its whole grid on every inventory change (a building
   * producing, a stack landing), which throws the hovered button away and
   * resets that wait — so in a live world it effectively never appeared.
   * This card shows at once, is delegated from the panel root so it needs no
   * per-button wiring, and re-finds its slot by index after a re-render.
   */
  wireSlotTip() {
    const tip = document.createElement('div');
    tip.className = 'slot-tip';
    tip.hidden = true;
    tip.setAttribute('role', 'tooltip');
    this.root.appendChild(tip);
    this.tip = tip;
    this.tipAt = null; // { attr, index } of the hovered slot

    const TIPPED = '.bag-slot[data-tip], .cost-chip[data-tip], .recipe-icon[data-tip]';
    this.el.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const btn = e.target.closest?.(TIPPED);
      if (btn) this.showSlotTip(btn);
    });
    this.el.addEventListener('pointerout', (e) => {
      if (e.pointerType === 'touch') return;
      const btn = e.target.closest?.(TIPPED);
      if (btn && !btn.contains(e.relatedTarget)) this.hideSlotTip();
    });
    // A chip has nothing else to do when pressed, so a tap is how a phone
    // asks what it is: tap shows the card, tap again (or anywhere) puts it away.
    this.el.addEventListener('click', (e) => {
      const chip = e.target.closest?.('.cost-chip[data-tip], .recipe-icon[data-tip]');
      if (!chip) { if (this.tipChip) this.hideSlotTip(); return; }
      if (this.tipChip === chip && !this.tip.hidden) { this.hideSlotTip(); return; }
      this.showSlotTip(chip);
      this.tipChip = chip;
    });
    this.el.addEventListener('scroll', () => this.hideSlotTip(), true);
  }

  showSlotTip(btn) {
    const attr = ['data-slot', 'data-store-slot', 'data-bag-slot', 'data-wear'].find((a) => btn.hasAttribute(a));
    // A cost chip has no slot to find again after a re-render; it just closes.
    this.tipAt = attr ? { attr, index: btn.getAttribute(attr),
      grid: btn.closest?.('#bag-grid, #bag-hotbar-grid')?.id } : null;
    this.tipChip = null;
    const info = btn.dataset.tipInfo;
    this.tip.innerHTML = `<strong>${escapeHtml(btn.dataset.tip)}</strong>${info ? `<span>${escapeHtml(info)}</span>` : ''}`;
    this.tip.hidden = false;
    const r = rectOf(btn);
    const t = this.tip.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2));
    const top = r.top - t.height - 8 >= 8 ? r.top - t.height - 8 : r.bottom + 8;
    this.tip.style.left = `${left}px`;
    this.tip.style.top = `${top}px`;
  }

  hideSlotTip() {
    this.tipAt = null;
    this.tipChip = null;
    if (this.tip) this.tip.hidden = true;
  }

  /** After a grid re-render, points the card at the new button for the same slot. */
  refreshSlotTip() {
    if (!this.tipAt) return;
    const { attr, index, grid } = this.tipAt;
    const btn = this.el.querySelector(`${grid ? `#${grid} ` : ''}.bag-slot[${attr}="${index}"]`);
    if (btn?.dataset.tip && btn.offsetParent) this.showSlotTip(btn);
    else this.hideSlotTip();
  }

  /** What the lifted or first item actually is — the bag shouldn't be a colour puzzle. */
  renderDetail() {
    const inv = this.duilt?.inventory;
    const box = this.q('#bag-detail');
    if (!inv || !box) return;
    const idx = this.held ?? inv.slots.findIndex((s) => s);
    const slot = idx >= 0 ? inv.slots[idx] : null;
    if (!slot) { box.innerHTML = `<div class="sub" style="margin:0">Your bag is empty. Go and break something.</div>`; return; }
    const spec = ITEMS_BY_ID.get(slot.id);
    box.innerHTML = `
      <div class="bag-detail-row">
        <strong>${itemName(slot.id)}</strong>
        <span>${slot.count}</span>
      </div>
      <div class="sub" style="margin:4px 0 0">${this.itemBits(slot, spec).join(' · ')}</div>
      ${this.held != null && !inv.endless ? '<button class="secondary danger" id="btn-throw-held">Throw away</button>' : ''}`;
    // On a phone this is the way to throw something out: lift it, then press
    // it here. The cross on the slot was 18px beside the tap that lifts.
    box.classList.toggle('lifted', this.held != null);
    this.q('#btn-throw-held')?.addEventListener('click', () => this.askDiscard(this.held));
  }

  /** The hungry notice's button: feed whoever's hungry now, and say how it went. */
  giveFood() {
    const s = this.duilt?.settlers;
    if (!s?.hungry) return;
    const left = s.feedHungry();
    this.renderVitals();
    this.bus.emit('toast', left
      ? { kind: 'xp', title: 'Not enough food', body: `${left} still hungry. There's nothing more to eat in the granary, the storehouses or your bag.`, action: { label: 'See people', onClick: () => this.game.ui.openPanel('panel-town') } } // PLAY-13
      : { kind: 'challenge', title: 'Everyone has eaten', body: 'Back to work', action: { label: 'See people', onClick: () => this.game.ui.openPanel('panel-town') } }); // PLAY-13
  }

  // ---- PLAY-13: mood ---------------------------------------------------------

  wireMood() {
    const redrawTown = () => { if (this.panels.isOpen('panel-town')) this.renderTown(); }; // VIL-2
    this.bus.on('settler:ask', redrawTown);
    this.bus.on('settler:asklapsed', redrawTown);
    this.bus.on('settler:gift', redrawTown);
    this.bus.on('settler:armed', redrawTown); // VIL-6
    this.bus.on('settler:level', ({ name, level }) => { // VIL-4
      this.bus.emit('toast', { kind: 'xp', title: `${name} reached level ${level}`, body: 'Faster at work and building, stronger and sharper.' });
      redrawTown();
    });
    this.bus.on('settler:band', () => { this.renderVitals(); if (this.panels.isOpen('panel-town')) this.renderTown(); });
    this.bus.on('settler:mood', ({ settler, band, reason, name }) => {
      if (band !== 'angry' && band !== 'furious') return; // Grumbling: the bubble is enough
      const food = reason === 'food';
      const days = Math.max(1, Math.floor((settler.idleFor ?? 0) / GAME_DAY_SECONDS));
      const why = food ? 'no food' : `no work for ${days} day${days === 1 ? '' : 's'}`;
      const advice = food
        ? 'Fill a granary or storehouse, or give them some from your bag.'
        : 'Build a farm, forest or quarry within 40 blocks of their house, or make them a carrier at the Work Hall.';
      this.bus.emit('toast', {
        kind: 'xp',
        title: band === 'furious' ? `${name} will leave tomorrow` : `${name} is angry: ${why}`,
        body: advice,
        action: food ? { label: 'Give food', onClick: () => this.giveFood() } : { label: 'Show', onClick: () => this.game.ui.openPanel('panel-town') },
        duration: 12000,
      });
    });
    this.bus.on('settler:left', ({ reason, cause, name, days } = {}) => {
      if (reason !== 'angry') return;
      this.bus.emit('toast', {
        kind: 'xp',
        title: `${name} left: ${cause === 'food' ? 'no food' : 'no work'}`,
        body: `Their house stands empty for ${days ?? 2} days.`,
        duration: 12000,
      });
      if (this.panels.isOpen('panel-town')) this.renderTown();
    });
  }

  /** The dot in the people counter: the worst band present, with the worst case in the tooltip. */
  renderMoodDot(box, settlers) {
    const dot = this.q('#people-dot');
    if (!dot) return;
    const { worst, worstPerson } = settlers.moodSummary();
    dot.hidden = !worst;
    dot.dataset.band = worst ?? '';
    if (worst && worstPerson) {
      const why = worstPerson.hungry ? 'no food' : 'no work';
      box.title = `${worstPerson.name} is ${worst}: ${why}. Tap to see your people.`;
    }
  }

  openTownPanel() {
    this.townHtml = null;
    this.renderTown();
    clearInterval(this.townTimer);
    this.townTimer = setInterval(() => { if (this.panels.isOpen('panel-town')) this.renderTown(); }, 2000);
  }

  closeTownPanel() {
    clearInterval(this.townTimer);
    this.townTimer = null;
  }

  /** Opens the Work Hall's pop-up so somebody can be given a role, or says to build one. */
  findWork() {
    const hall = this.duilt?.structures.list().find((s) => s.type === 'work_hall' && s.valid);
    if (!hall) {
      return this.bus.emit('toast', { kind: 'xp', title: 'Build a Work Hall', body: 'Villagers get jobs once a Work Hall stands. Then build a farm, forest or quarry near their houses.' });
    }
    this.game.ui.openBuilding(hall, this.game.buildingActions(hall));
  }

  /** The Town panel: header line, then one row a villager, worst first. */
  renderTown() {
    const d = this.duilt;
    const list = this.q('#town-list'), head = this.q('#town-head');
    if (!d || !list || !head) return;
    const s = d.settlers;
    const sum = s.moodSummary();
    const people = [...s.people].sort((a, b) => a.mood - b.mood);
    const sub = this.q('#town-sub');
    const avg = sum.average == null ? '-' : Math.round(sum.average);
    head.textContent = people.length
      ? `Town mood ${avg}. ${sum.angry} angry, ${sum.leaving} leaving.`
      : 'Nobody lives here yet. Build a second house and somebody will move in.';
    if (sub) sub.textContent = s.arrivalsStopped ? 'Word has got round: nobody new comes while your people are unhappy.' : 'Mood, jobs and what each villager needs.';
    const JOB = { builder: 'Builder', hauler: 'Carrier', woodcutter: 'Woodcutter', farmer: 'Farmer', miner: 'Miner', kiln_worker: 'Kiln worker', trader: 'Trader', clerk: 'Clerk', innkeeper: 'Innkeeper', acolyte: 'Acolyte' };
    const html = people.map((p) => {
      const band = p.band ?? 'content';
      const days = Math.floor((p.idleFor ?? 0) / GAME_DAY_SECONDS);
      const employed = s.hasJob(p);
      const job = employed ? (JOB[p.job] ?? 'Working') : 'No job';
      let reason = 'Content';
      if (p.hungry) reason = 'Hungry';
      else if (!employed) reason = days >= 1 ? `No job for ${days} day${days === 1 ? '' : 's'}` : 'No job yet';
      else if (band !== 'content') reason = 'Recovering';
      const left = band === 'furious' ? Math.max(0, 1 - (p.furiousFor ?? 0) / GAME_DAY_SECONDS) : null;
      const leaves = left == null ? '' : `<span class="town-leaves">Leaves in ${left.toFixed(1)} days</span>`;
      const give = p.hungry ? '<button class="secondary" data-town-food>Give food</button>' : '';
      // VIL-2: what they have asked for, and a button to give it from the bag.
      let ask = '', giveAsk = '';
      if (p.ask) {
        const name = ITEMS_BY_ID.get(p.ask.item)?.name ?? p.ask.item;
        const daysLeft = Math.max(1, Math.ceil(p.ask.left / GAME_DAY_SECONDS));
        const has = d.inventory.countOf(p.ask.item) > 0;
        ask = `<span class="town-ask">Wants ${escapeHtml(name)} (${daysLeft} day${daysLeft === 1 ? '' : 's'} left)</span>`;
        giveAsk = `<button class="secondary" data-town-gift ${has ? '' : 'disabled title="Not in your bag"'}>Give ${escapeHtml(name)}</button>`;
      }
      const find = !employed ? '<button class="secondary" data-town-work>Find work</button>' : '';
      // VIL-4, VIL-5: level, experience (in 5% steps so the row is not redrawn every second) and stats.
      const st = s.statsOf(p), lp = levelProgress(p.xp);
      const share = Math.round(lp.share * 20) * 5;
      const xpText = lp.need ? `${share}% to level ${st.level + 1}` : 'Top level';
      const stats = `<span class="town-stats">Level ${st.level} of ${LEVELS.max} (${xpText}). Strength ${st.strength}, intelligence ${st.intelligence}. Work x${st.workSpeed.toFixed(2)}, build x${st.buildSpeed.toFixed(2)}. Health ${st.maxHp}.</span>
        <span class="town-xp" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${share}" aria-label="Experience"><span class="town-fill town-xp-fill" style="width:${share}%"></span></span>`;
      // VIL-6: the weapon they fight with, and what could be handed over.
      const held = p.weapon ? ITEMS_BY_ID.get(p.weapon) : null;
      const bagWeapon = [...ITEMS_BY_ID.values()].filter((i) => i.weapon && d.inventory.countOf(i.id) > 0 && i.id !== p.weapon)
        .sort((a, b) => attackOf(b.id, 10).damage - attackOf(a.id, 10).damage)[0];
      const hit = attackOf(p.weapon, st.strength);
      const arms = `<span class="town-arms">${held ? `Holds ${escapeHtml(held.name)}: ${Math.round(hit.damage)} damage a blow.` : `No weapon: punches for ${hit.damage.toFixed(1)}, or runs home.`}</span>`;
      const armBtns = `${bagWeapon ? `<button class="secondary" data-town-arm="${bagWeapon.id}">Give ${escapeHtml(bagWeapon.name)}</button>` : ''}${held ? '<button class="secondary" data-town-disarm>Take weapon back</button>' : ''}`;
      return `<div class="town-row" data-band="${band}" data-person="${p.id}">
        <span class="town-name">${escapeHtml(p.name)}</span>
        <span class="town-job">${escapeHtml(job)}</span>
        <span class="town-bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p.mood)}" aria-label="Mood"><span class="town-fill" style="width:${Math.round(p.mood)}%"></span></span>
        <span class="town-reason">${escapeHtml(reason)}</span>${leaves}
        ${ask}
        ${stats}
        ${arms}
        ${give || find || giveAsk || armBtns ? `<span class="town-actions">${give}${giveAsk}${find}${armBtns}</span>` : ''}
      </div>`;
    }).join('');
    // Redrawn only when something changed, so a tap never lands on a row that is being replaced.
    if (html === this.townHtml) return;
    this.townHtml = html;
    list.innerHTML = html;
    list.querySelectorAll('[data-town-food]').forEach((b) => b.addEventListener('click', () => { this.giveFood(); this.renderTown(); }));
    list.querySelectorAll('[data-town-gift]').forEach((b) => b.addEventListener('click', () => {
      const p = d.settlers.people.find((q) => q.id === Number(b.closest('[data-person]')?.dataset.person));
      if (!p?.ask) return;
      const r = d.settlers.give(p, p.ask.item);
      this.bus.emit('toast', r.ok
        ? { kind: 'xp', title: `${p.name} is happy`, body: `Mood +${Math.round(r.gain)}` }
        : { kind: 'xp', title: r.reason });
      this.renderTown();
    }));
    list.querySelectorAll('[data-town-work]').forEach((b) => b.addEventListener('click', () => this.findWork()));
    // VIL-6: hand a weapon over from the bag, or take it back.
    const person = (b) => d.settlers.people.find((q) => q.id === Number(b.closest('[data-person]')?.dataset.person));
    const said = (p, r, ok) => this.bus.emit('toast', r.ok ? { kind: 'xp', title: ok(p) } : { kind: 'xp', title: r.reason });
    list.querySelectorAll('[data-town-arm]').forEach((b) => b.addEventListener('click', () => {
      const p = person(b);
      if (p) said(p, d.settlers.arm(p, b.dataset.townArm), (q) => `${q.name} holds ${itemName(q.weapon)}`);
      this.renderTown();
    }));
    list.querySelectorAll('[data-town-disarm]').forEach((b) => b.addEventListener('click', () => {
      const p = person(b);
      if (p) said(p, d.settlers.disarm(p), (q) => `${q.name} gave the weapon back`);
      this.renderTown();
    }));
  }

  // ---- storehouses ----

  /**
   * Opens a storehouse's shelves.
   *
   * Held is deliberately not shared with the bag screen: lifting a stack in
   * one container and putting it down in another is a different gesture from
   * rearranging one, and one tap doing both is how things end up somewhere
   * you did not mean. Here a tap moves the stack across, full stop.
   */
  showStore(structure) {
    this.store = structure ?? null;
    this.storePage = 0;
    this.renderStore();
  }

  renderStore() {
    const d = this.duilt;
    const grid = this.q('#store-grid');
    const hotbarGrid = this.q('#store-hotbar-grid');
    const bagGrid = this.q('#store-bag-grid');
    if (!grid || !hotbarGrid || !bagGrid) return;
    if (!d) { grid.innerHTML = ''; hotbarGrid.innerHTML = ''; bagGrid.innerHTML = ''; return this.noWorld('#store-grid'); }

    const summary = this.store ? d.storeSummary(this.store) : null;
    if (!summary) {
      grid.innerHTML = `<div class="sub" style="margin:0">Point at a storehouse to open it.</div>`;
      hotbarGrid.innerHTML = '';
      bagGrid.innerHTML = '';
      return;
    }

    // A train's car is a thousand slots — too many to draw at once on a
    // phone — so a big store shows a page of them at a time.
    const pages = Math.ceil(summary.store.slots.length / STORE_PAGE);
    const page = Math.min(this.storePage ?? 0, pages - 1);
    const from = page * STORE_PAGE;
    const pager = pages > 1
      ? `<div class="store-pager"><button type="button" class="secondary" data-store-page="-1"${page ? '' : ' disabled'}>‹</button>
        <span>Slots ${from + 1}–${Math.min(from + STORE_PAGE, summary.store.slots.length)} of ${summary.store.slots.length}</span>
        <button type="button" class="secondary" data-store-page="1"${page < pages - 1 ? '' : ' disabled'}>›</button></div>`
      : '';
    // The same cross as the bag's, to throw a stack away (asked for directly:
    // "I should be able to delete shit from storehouses"). Not in the chest
    // you fell by: that only gives back.
    const bin = summary.grave ? null : 'data-store-discard';
    const place = d.storePlace(this.store); // FOOD-7: a chest in a cellar keeps food for months
    grid.innerHTML = pager + summary.store.slots.slice(from, from + STORE_PAGE)
      .map((s, i) => this.slotHtml(s, from + i, { attr: 'data-store-slot', place, empty: 'Empty shelf', discardAttr: bin }))
      .join('');
    grid.querySelectorAll('[data-store-discard]').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.discardFromStore(Number(btn.dataset.storeDiscard));
    }));
    grid.querySelectorAll('[data-store-page]').forEach((btn) => btn.addEventListener('click', () => {
      this.storePage = Math.max(0, Math.min(pages - 1, page + Number(btn.dataset.storePage)));
      this.renderStore();
    }));
    this.renderBagColumn({ hotbar: hotbarGrid, bag: bagGrid, fold: '#btn-store-bag', count: '#store-bag-count', panel: '#panel-store', open: this.storeBagOpen, onTap: (i, max) => this.putInStore(i, max) });

    grid.querySelectorAll('[data-store-slot]').forEach((btn) => this.oneOrAll(btn,
      `store:${btn.dataset.storeSlot}:${summary.store.slots[Number(btn.dataset.storeSlot)]?.id ?? ''}`,
      (max) => this.takeFromStore(Number(btn.dataset.storeSlot), max)));
    this.refreshSlotTip();

    const all = this.q('#btn-store-all');
    if (all) all.hidden = !!summary.grave;
    const sort = this.q('#btn-store-sort');
    if (sort) sort.hidden = !!summary.grave;
    const title = this.q('#store-title');
    if (title) title.textContent = summary.mineCart ? 'Mine Cart' : summary.mount ? 'Cart' : summary.car ? 'Rail car' : summary.chest ? (summary.grave ? 'What you were carrying' : summary.found ?? summary.box ?? 'Chest') : summary.granary ? 'Granary' : summary.shelf ? 'Pantry Shelf' : 'Storehouse';

    const kind = summary.tier?.name ?? 'On the shelves';
    this.q('#store-where').textContent = summary.granary
      ? `${summary.used} kind${summary.used === 1 ? '' : 's'} of produce — no limit`
      : summary.free
        ? `${kind} — ${summary.free} of ${summary.size} free`
        : `${kind} — full`;

    const next = this.q('#store-next');
    // A cart comes with its horse: get on from here.
    if (next && summary.mineCart) {
      // AGE-6: ride it, or send it along a Winch's line.
      const cart = summary.mineCart, way = this.game.cartState?.(cart);
      next.hidden = false;
      next.innerHTML = `<div class="cart-acts"><button type="button" class="primary" data-cart="ride">Ride it</button>${way
        ? `<button type="button" class="secondary" data-cart="up"${way.up && !way.moving ? '' : ' disabled'}>Send it up</button><button type="button" class="secondary" data-cart="down"${way.down && !way.moving ? '' : ' disabled'}>Send it down</button>` : ''}</div>
        <p class="export-note">${way ? 'At the top it empties into a chest beside the last rail, then rolls back down.' : 'With a Winch at the top of the line it goes up by itself.'}</p>`;
      next.querySelectorAll('[data-cart]').forEach((b) => b.addEventListener('click', () => {
        if (b.dataset.cart === 'ride') this.game.rideCart(cart);
        else if (this.game.sendCart(cart, b.dataset.cart === 'up')) this.closePanel?.('panel-store');
      }));
    } else if (next && summary.mount) {
      next.hidden = false;
      next.innerHTML = '<button type="button" class="primary" data-store-ride>Ride the horse</button>';
      next.querySelector('[data-store-ride]').addEventListener('click', () => this.game.startRide?.(summary.mount));
    } else if (next) {
      const up = summary.tier?.next;
      next.hidden = !up;
      if (up) {
        // A list rather than a sentence: three things joined by commas reads
        // as one long clause on a phone, and these are a shopping list.
        // The same pills as the building's own panel. This used to say a
        // shed that qualified would settle by itself on the next change to it,
        // from before levels were evolved by a button — it never did.
        next.innerHTML = `<strong>Evolve it to a ${up.name.toLowerCase()} — ${up.slots} slots</strong>
          ${this.evolveHtml(summary.structure, up, { attr: 'data-store-evolve', label: `Evolve to ${withArticle(up.name)}` })}`;
        next.querySelector('[data-store-evolve]').addEventListener('click', () => {
          this.game.evolveBuilding?.(summary.structure);
          this.renderStore();
        });
        this.wireCraftMissing(next, summary.structure, () => this.renderStore());
      }
    }

    const sub = this.q('#store-sub');
    if (sub) {
      sub.textContent = summary.grave
        ? 'Tap to take one. Double tap to take them all. The chest goes once it is empty.'
        : summary.granary
          ? 'All your farms grow comes here first, and your people eat from it first. Tap to move one. Double tap to move them all.'
          : summary.items
            ? 'Tap to move one. Double tap to move them all.'
            : 'Nothing in here yet. Tap something in your bag to put it away.';
    }

    this.renderStoreRouting(summary);
  }

  /**
   * The chip row that decides what a shed's own deliveries skip.
   *
   * One chip per item any building anywhere can produce — see
   * config/structures.js's PRODUCIBLE_ITEMS — so a new building's output is
   * routable the moment it exists, with nothing to add here. Hidden when
   * nothing is produced yet, which today is never, but costs nothing to guard.
   */
  renderStoreRouting(summary) {
    const box = this.q('#store-routing');
    const chips = this.q('#store-routing-chips');
    if (!box || !chips) return;
    // A chest takes nothing from deliveries — only what you put in it. A
    // granary takes all the farms grow, and only that: nothing to choose.
    if (summary.chest || summary.mount || summary.car || summary.mineCart || summary.granary || summary.shelf) { box.hidden = true; return; }
    if (!PRODUCIBLE_ITEMS.length) { box.hidden = true; return; }
    box.hidden = false;

    const excludes = new Set(summary.structure.excludes ?? []);
    // Folded by default, like the bag under it: the shelves get the room.
    chips.hidden = !this.storeRoutingOpen;
    this.q('#btn-store-routing')?.setAttribute('aria-expanded', String(!!this.storeRoutingOpen));
    const refused = PRODUCIBLE_ITEMS.filter((id) => excludes.has(id)).length;
    const tally = this.q('#store-routing-count');
    if (tally) tally.textContent = refused ? `${refused} refused` : 'none refused';
    chips.innerHTML = PRODUCIBLE_ITEMS.map((id) => {
      const spec = ITEMS_BY_ID.get(id);
      const off = excludes.has(id);
      return `
        <button class="routing-chip ${off ? 'off' : ''}" data-route="${id}"
          aria-pressed="${off}" title="${off ? `Won't take ${itemName(id)}` : `Takes ${itemName(id)}`}">
          ${glyphSvg(spec?.glyph, { size: 15, color: spec?.color ?? 0x888888 })}
          <span>${itemName(id)}</span>
        </button>`;
    }).join('');

    chips.querySelectorAll('[data-route]').forEach((btn) => btn.addEventListener('click', () => {
      const d = this.duilt;
      if (!d || !this.store) return;
      d.structures.toggleExclude(this.store.id, btn.dataset.route);
      this.renderStore();
    }));
  }

  /**
   * Your bag beside a store's own list: Equipped, then the rest folded under
   * it on a phone (always out on a desktop — styles.css), each slot a tap
   * that sends it in (`onTap`). Equipped and bag are the same split as the
   * bag panel's own two grids — see renderBag; reordering them stays the bag
   * panel's job.
   */
  renderBagColumn({ hotbar, bag, fold, count, panel, open, onTap }) {
    const inv = this.duilt.inventory;
    hotbar.innerHTML = inv.slots.slice(0, PLAYABLE_SLOTS)
      .map((s, i) => this.slotHtml(s, i, { attr: 'data-bag-slot' }))
      .join('');
    bag.innerHTML = inv.slots.slice(PLAYABLE_SLOTS)
      .map((s, i) => this.slotHtml(s, i + PLAYABLE_SLOTS, { attr: 'data-bag-slot' }))
      .join('');
    // Folded by default on a phone: what's kept is what you came to look at.
    // Always out on a desktop, beside it.
    bag.hidden = !open && !isDesktop();
    this.q(panel)?.classList.toggle('bag-open', !!open);
    this.q(fold)?.setAttribute('aria-expanded', String(!!open));
    const used = inv.slots.slice(PLAYABLE_SLOTS).filter(Boolean).length;
    const counter = this.q(count);
    if (counter) counter.textContent = `${used} of ${inv.slots.length - PLAYABLE_SLOTS}`;
    for (const g of [hotbar, bag]) {
      g.querySelectorAll('[data-bag-slot]').forEach((btn) => this.oneOrAll(btn, `bag:${btn.dataset.bagSlot}:${inv.slots[Number(btn.dataset.bagSlot)]?.id ?? ''}`,
        (max) => onTap(Number(btn.dataset.bagSlot), max)));
    }
    this.markCarry();
  }

  // ---- the storage controller ----

  /** Every storehouse at once (a storage controller, or a town hall's panel). */
  showStores(directory = false) {
    this.storesDirectory = directory;
    const search = this.q('#stores-search');
    if (search) search.value = '';
    this.renderStores();
  }

  renderWorkHall(hall) {
    const d=this.duilt,body=this.q('#building-body');
    if(!d?.jobs||!body)return;
    let section=body.querySelector('[data-work-hall]');
    if(!section){section=document.createElement('section');section.dataset.workHall='1';section.className='work-hall';body.append(section);}
    // Normal work, builder and carrying, then one entry per kind of workplace you have, with its free places.
    const roles=[['automatic','Normal work'],['builder','Builder'],['hauler','Carry supplies'],...d.jobs.workOptions().map(k=>[`work:${k.type}`,`${k.name} (${k.free} free)`])];
    const stock=d.jobs.supplyForHall(hall.id);
    const supplies=stock.slots.filter(Boolean).map(s=>`${s.count} ${itemName(s.id)}`).join(', ');
    const available=[...new Set(d.inventory.slots.filter(Boolean).map(s=>s.id))].filter(id=>ITEMS_BY_ID.get(id)?.kind!=='tool'&&!ITEMS_BY_ID.get(id)?.wears);
    const off=hall.valid?'':'disabled';
    // One row per villager: name, then the job picker, then what they are doing.
    const people=d.settlers.people.map(p=>{
      const a=d.jobs.assignment(p.id);
      return `<div class="job-row">
        <span class="job-name"><span class="mood-dot" data-band="${p.band??'content'}" title="${escapeAttr(say(p.band??'content'))}"></span>${escapeHtml(p.name??`Villager ${p.id}`)}</span><!-- PLAY-13 -->
        <select class="job-select" data-job-person="${p.id}" aria-label="${escapeAttr(`Job for ${p.name??`villager ${p.id}`}`)}" ${off}>${roles.map(([id,name])=>`<option value="${escapeAttr(id)}" ${d.jobs.roleOf(p.id)===id?'selected':''}>${escapeHtml(name)}</option>`).join('')}</select>
        ${a?.status && a.status!==roles.find(([id])=>id===(a.role??'automatic'))?.[1]?`<span class="job-status dim">${escapeHtml(a.status)}</span>`:''}
        ${a?.carrying?`<button class="secondary job-small" data-job-cargo="${p.id}">Return carried goods</button>`:''}
      </div>`;
    }).join('')||'<p class="dim">Build extra homes so villagers can move in.</p>';
    // Supplies: one picker and one button, not a button for every item in the bag.
    const first=available[0]??'';
    const deposit=available.length?`<div class="job-row job-deposit">
        <select class="job-select" data-job-deposit-item aria-label="Item to put in the hall">${available.map(id=>`<option value="${escapeAttr(id)}">${escapeHtml(itemName(id))}</option>`).join('')}</select>
        <button class="secondary" data-job-deposit="${escapeAttr(first)}">Put up to 32 in</button>
      </div>`:'<p class="dim">Nothing in your bag to put in.</p>';
    // WORK-5: only villager builds still queued; leftovers owed to the bag get one line.
    const queued=d.jobs.villagerBuilds();
    const owed=d.jobs.owedBuilds();
    const owedLine=owed.length?`<p class="dim">Materials waiting for room in your bag. <button class="secondary job-small" data-job-refund="${owed.map(j=>j.id).join(',')}">Collect</button></p>`:'';
    const orders=queued.length?`<h4>Villager builds</h4>`+queued.map(j=>`<div class="job-row">
        <span class="job-name">${escapeHtml(STRUCTURES_BY_ID.get(j.type)?.name??j.name)}</span>
        <span class="job-status dim">${escapeHtml(d.jobs.buildStatus(j))}</span>
        <button class="secondary job-small" data-job-cancel="${j.id}">Cancel and refund</button>
      </div>`).join('')+owedLine:owedLine;
    section.innerHTML=`<h4>Villager jobs</h4>
      <p class="dim">Builders place queued designs. Carriers walk supplies from this hall to your stores. Hungry villagers stop for food.</p>
      ${people}
      <h4>Supplies to carry</h4>
      <p>${escapeHtml(supplies||'No supplies waiting.')}</p>
      ${deposit}
      <button class="secondary" data-job-recover>Return supplies to my bag</button>
      ${orders}`;
    const report=result=>{if(result?.ok===false)this.bus.emit('toast',{kind:'xp',title:result.reason??'Could not change that job'});this.renderWorkHall(hall);};
    section.querySelectorAll('[data-job-person]').forEach(el=>el.addEventListener('change',()=>report(d.jobs.assign(Number(el.dataset.jobPerson),el.value,hall.id))));
    const pick=section.querySelector('[data-job-deposit-item]'),put=section.querySelector('[data-job-deposit]');
    pick?.addEventListener('change',()=>{put.dataset.jobDeposit=pick.value;});
    put?.addEventListener('click',()=>report(d.jobs.deposit(hall.id,put.dataset.jobDeposit,32)));
    section.querySelectorAll('[data-job-cancel]').forEach(el=>el.addEventListener('click',()=>report(d.jobs.cancelBuild(Number(el.dataset.jobCancel)))));
    section.querySelectorAll('[data-job-refund]').forEach(el=>el.addEventListener('click',()=>report(el.dataset.jobRefund.split(',').map(id=>d.jobs.collectRefund(Number(id))).some(r=>r.ok===false)?{ok:false,reason:'Make room in your bag first.'}:{ok:true})));
    section.querySelectorAll('[data-job-cargo]').forEach(el=>el.addEventListener('click',()=>report(d.jobs.recoverCargo(Number(el.dataset.jobCargo)))));
    section.querySelector('[data-job-recover]')?.addEventListener('click',()=>report(d.jobs.recoverSupplies(hall.id)));
  }

  /**
   * Everything on every shelf, as tiles: the item, how many in all, and in
   * how many storehouses. A tap takes a stack into the bag (see
   * DuiltGame.takeFromStores). The search matches names, the same way the
   * bench's does.
   */
  renderStores() {
    const d = this.duilt;
    const list = this.q('#stores-list');
    if (!list) return;
    if (!d) { list.innerHTML = ''; return this.noWorld('#stores-list'); }
    const hotbar = this.q('#stores-hotbar-grid'), bag = this.q('#stores-bag-grid');
    if (hotbar && bag) {
      this.renderBagColumn({ hotbar, bag, fold: '#btn-stores-bag', count: '#stores-bag-count', panel: '#panel-stores', open: this.storesBagOpen, onTap: (i, max) => this.putInStores(i, max) });
      this.refreshSlotTip();
    }
    const sheds = d.structures.stores().length;
    const all = d.storeTotals();
    const q = (this.q('#stores-search')?.value ?? '').trim().toLowerCase();
    if (this.storesDirectory) {
      const stores = d.storeDirectory();
      const visible = stores.filter(s => !q || s.name.toLowerCase().includes(q) || s.items.some(r=>itemName(r.id).toLowerCase().includes(q)));
      const where = this.q('#stores-where');
      if (where) where.textContent = stores.length ? `${stores.length} stores · choose one to open its shelves` : 'No stores yet';
      list.innerHTML = visible.length ? visible.map(s => `<div class="recipe-tile"><strong>${escapeHtml(s.name)} #${s.id}</strong><span>${s.total} items${s.valid ? '' : ' · building needs repair'}</span><span class="dim">${escapeHtml(s.items.length ? s.items.map(r=>`${r.count} ${itemName(r.id)}`).join(', ') : 'Empty')}</span><button class="secondary" data-open-store="${s.id}">Open shelves</button></div>`).join('') : `<p class="dim">${stores.length ? 'No stores match.' : 'Build a store or granary, and its shelves will show up here.'}</p>`;
      list.querySelectorAll('[data-open-store]').forEach(b=>b.addEventListener('click',()=>{
        const store=stores.find(s=>String(s.id)===b.dataset.openStore);
        if (store) this.game.ui.openStore(store.structure);
      }));
      return;
    }
    const rows = q ? all.filter((r) => itemName(r.id).toLowerCase().includes(q)) : all;
    const where = this.q('#stores-where');
    if (where) {
      const total = all.reduce((n, r) => n + r.count, 0);
      where.textContent = sheds
        ? `${total} thing${total === 1 ? '' : 's'} in ${sheds} store${sheds === 1 ? '' : 's'}`
        : 'No stores yet';
    }
    if (!rows.length) {
      list.innerHTML = `<div class="sub" style="margin:0">${!sheds ? 'Build a store or granary, and whatever it holds shows up here.'
        : q ? `Nothing called "${escapeHtml(q)}" in any store.` : 'Nothing on the shelves yet. Tap “Put it all away” to start.'}</div>`;
      return;
    }
    list.innerHTML = rows.map((r) => {
      const spec = ITEMS_BY_ID.get(r.id);
      const icon = itemIcon(spec, { size: 40 }) ?? glyphSvg(spec?.glyph, { size: 30, color: spec?.color ?? 0x888888 });
      return `
        <div class="recipe-tile">
          <span class="recipe-icon" role="button" tabindex="0" data-tip="${escapeAttr(itemName(r.id))}" data-tip-info="${escapeAttr(spec?.madeBy ?? '')}">${icon}<b>×${r.count}</b></span>
          <strong class="recipe-name">${escapeHtml(itemName(r.id))}</strong>
          <span class="recipe-cost dim">${r.stores === 1 ? 'In 1 store' : `Across ${r.stores} stores`}</span>
          <div class="recipe-actions"><button class="secondary" data-take="${escapeAttr(r.id)}">Take</button></div>
        </div>`;
    }).join('');
    list.querySelectorAll('[data-take]').forEach((b) => this.oneOrAll(b, `stores:${b.dataset.take}`, (max) => this.takeFromStores(b.dataset.take, max)));
  }

  /**
   * One tap moves one item, two taps on the same slot within 300 ms move the
   * rest of the stack (so the total is the whole stack, never the first item
   * twice). Shift-click moves the whole stack at once. Built on `click`,
   * which pointer input fires with no delay once the slot has
   * `touch-action: manipulation` (styles.css), and which keyboard activation
   * also fires. The last tap lives on the UI, not the button: the panel
   * redraws after each move, so the button the second tap lands on is a new
   * element.
   */
  oneOrAll(el, key, move) {
    el.addEventListener('click', (e) => {
      const now = e.timeStamp || performance.now();
      const last = this.lastTap;
      if (e.shiftKey) { this.lastTap = null; move(Infinity); return; }
      if (last && last.key === key && now - last.at <= DOUBLE_TAP_MS) {
        this.lastTap = null;
        move(Infinity);
        return;
      }
      this.lastTap = { key, at: now };
      move(1);
    });
  }

  /** A stack of something into the bag, from whichever storehouses keep it. */
  takeFromStores(id, max = Infinity) {
    const n = this.duilt?.takeFromStores(id, max);
    this.bus.emit('toast', n
      ? { kind: 'xp', title: `Took ${n} ${itemName(id).toLowerCase()}` }
      : { kind: 'xp', title: 'Your bag is full', body: 'Put something away first' });
    this.renderStores();
  }

  /**
   * BAG-2: press and hold a slot on a touch screen (LIFT_MS) to pick its stack
   * up, then tap another slot to move it there: an empty slot takes it, the
   * same item merges, anything else swaps. Tapping the same slot, or anywhere
   * that is not a slot, puts it down. Works in the bag, the equipped row and
   * between them and an open holder. Pointer events start the hold; the
   * `click` that follows the hold is swallowed, so the one-or-all tap (BAG-1)
   * never fires for it. A mouse keeps drag and drop and hold-to-split.
   */
  wireSlotCarry() {
    this.carry = null;       // { kind: 'bag' | 'store', i }
    this.pressPicked = false; // the press now ending was a hold that lifted a slot
    const hint = document.createElement('div');
    hint.className = 'carry-hint';
    hint.hidden = true;
    hint.setAttribute('role', 'status');
    hint.textContent = 'Tap a slot to move it here.';
    this.root.appendChild(hint);
    this.carryHint = hint;

    let press = null;
    const clear = () => { if (press) clearTimeout(press.timer); press = null; };
    this.el.addEventListener('pointerdown', (e) => {
      this.pressPicked = false;
      clear();
      if (e.pointerType === 'mouse' || this.carry) return;
      const btn = e.target.closest?.(SLOT_SEL);
      const ref = btn && !btn.classList.contains('empty') ? this.slotRef(btn) : null;
      if (!ref) return;
      press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
        press = null;
        this.pressPicked = true;
        this.liftSlot(ref);
      }, LIFT_MS) };
    });
    this.el.addEventListener('pointermove', (e) => {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > LIFT_SLOP) clear();
    });
    const release = () => {
      clear();
      // The click lands at once after a release; a stale flag must not eat a later one.
      if (this.pressPicked) setTimeout(() => { this.pressPicked = false; }, 400);
    };
    this.el.addEventListener('pointerup', release);
    this.el.addEventListener('pointercancel', release);
    // Android shows a menu on a long press; iOS is stopped in CSS.
    this.el.addEventListener('contextmenu', (e) => { if (e.target.closest?.(SLOT_SEL)) e.preventDefault(); });

    document.addEventListener('click', (e) => {
      if (this.pressPicked) {
        this.pressPicked = false;
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }
      if (!this.carry) return;
      const btn = e.target.closest?.(SLOT_SEL);
      const ref = btn && this.el.contains(btn) ? this.slotRef(btn) : null;
      if (ref) {
        e.stopImmediatePropagation();
        e.preventDefault();
        this.dropCarry(ref);
      } else if (this.carry.kind === 'bag' && this.panels.isOpen('panel-stores') && !this.storesDirectory
        && e.target.closest?.('#stores-list') && !e.target.closest('button')) {
        // The storage controller has no slots of its own: its list takes the stack.
        e.stopImmediatePropagation();
        e.preventDefault();
        const i = this.carry.i;
        this.cancelCarry();
        this.putInStores(i);
      } else this.cancelCarry();
    }, true);
  }

  /** Which slot a button is: the bag's (either grid, either panel) or the open holder's. */
  slotRef(btn) {
    if (btn.hasAttribute('data-store-slot')) return { kind: 'store', i: Number(btn.dataset.storeSlot) };
    const i = Number(btn.dataset.slot ?? btn.dataset.bagSlot);
    return Number.isInteger(i) ? { kind: 'bag', i } : null;
  }

  carrySlot(c = this.carry) {
    const d = this.duilt;
    if (!c || !d) return null;
    return (c.kind === 'bag' ? d.inventory : this.store && d.containerFor(this.store))?.slots[c.i] ?? null;
  }

  liftSlot(ref) {
    this.carry = ref;
    if (!this.carrySlot()) { this.carry = null; return; }
    this.held = null; // the bag's tap-to-lift is a different way of doing the same thing
    this.hideSlotTip();
    try { navigator.vibrate?.(25); } catch { /* not every phone has it */ }
    if (this.panels.isOpen('panel-bag')) this.renderBag();
    this.markCarry();
  }

  cancelCarry() {
    if (!this.carry) return;
    this.carry = null;
    this.markCarry();
  }

  /** Lights the lifted slot after any redraw, and shows or hides the hint. A stack that vanished underneath ends the carry. */
  markCarry() {
    if (!this.carryHint) return;
    if (this.carry && !this.carrySlot()) this.carry = null;
    this.el.querySelectorAll('.bag-slot.carried').forEach((b) => b.classList.remove('carried'));
    const c = this.carry;
    if (c) {
      const sel = c.kind === 'store' ? `.bag-slot[data-store-slot="${c.i}"]`
        : `.bag-slot[data-slot="${c.i}"], .bag-slot[data-bag-slot="${c.i}"]`;
      this.el.querySelectorAll(sel).forEach((b) => b.classList.add('carried'));
    }
    this.carryHint.hidden = !c;
  }

  /** Puts the lifted stack on `to`. A refusal keeps it lifted, so the next tap can try another slot. */
  dropCarry(to) {
    const from = this.carry;
    const d = this.duilt;
    if (!from || !d || !this.carrySlot()) return this.cancelCarry();
    if (from.kind === to.kind && from.i === to.i) return this.cancelCarry();
    const inv = d.inventory;
    const store = this.store && d.containerFor(this.store);
    const say = (title, body) => this.bus.emit('toast', { kind: 'xp', title, body });
    let ok = false;
    if (from.kind === 'bag' && to.kind === 'bag') ok = inv.move(from.i, to.i);
    else if (!store) ok = false;
    else {
      const fixed = !(store instanceof Granary || store instanceof Shelf) && !inv.endless;
      const grave = !!this.store.chest && !!d.chestAt(this.store.chest.x, this.store.chest.y, this.store.chest.z)?.grave;
      if (from.kind === 'store' && to.kind === 'store') {
        // Rearranging a shelf's own rows; a granary has no places to arrange.
        ok = !(store instanceof Granary) && store.move(from.i, to.i);
      } else if (from.kind === 'bag') {
        if (grave) say('Nothing goes back in this chest');
        else if (fixed) { ok = inv.exchange(store, from.i, to.i); if (!ok) say('Could not move that'); }
        else ok = !!this.putInStore(from.i); // shelf and granary say why themselves
      } else if (fixed) {
        const there = inv.slots[to.i];
        if (grave && there && there.id !== store.slots[from.i].id) say('Take it into an empty slot', 'This chest only gives back');
        else { ok = store.exchange(inv, from.i, to.i); if (!ok) say('Could not move that'); else if (this.afterTake()) { this.carry = null; this.markCarry(); return; } }
      } else ok = !!this.takeFromStore(from.i);
    }
    if (!ok) return;
    this.carry = null;
    if (this.panels.isOpen('panel-bag')) this.renderBag();
    if (this.panels.isOpen('panel-store')) this.renderStore();
    if (this.panels.isOpen('panel-stores')) this.renderStores();
    this.markCarry();
  }

  /**
   * Dragging stacks between the pop-ups on a desktop (ui/SlotDrag.js): from
   * your bag — in its own pop-up, or beside the shelves — onto a
   * storehouse's shelves or the storage controller's list, and back.
   */
  wireSlotDrag() {
    const slotIn = (el, sel) => {
      const b = el?.closest?.(sel);
      return b && !b.classList.contains('empty') && !el.closest('.slot-discard') ? b : null;
    };
    bindSlotDrag(this.root, {
      sourceOf: (el) => {
        let b = slotIn(el, '[data-bag-slot]');
        if (b) return { kind: 'bag', ref: Number(b.dataset.bagSlot), el: b };
        b = slotIn(el, '#bag-grid [data-slot], #bag-hotbar-grid [data-slot]');
        if (b) return { kind: 'bag', ref: Number(b.dataset.slot), el: b };
        b = slotIn(el, '[data-store-slot]');
        if (b) return { kind: 'store', ref: Number(b.dataset.storeSlot), el: b };
        const tile = el?.closest?.('#stores-list .recipe-tile');
        const take = tile?.querySelector('[data-take]');
        return take ? { kind: 'stores', ref: take.dataset.take, el: tile.querySelector('.recipe-icon') ?? tile } : null;
      },
      zoneOf: (el) => {
        const z = el?.closest?.('[data-drop]');
        if (z) return { kind: z.dataset.drop, el: z };
        const bag = el?.closest?.('#panel-bag .panel');
        return bag ? { kind: 'bag', el: bag } : null;
      },
      drop: (src, kind) => {
        if (src.kind === 'bag' && kind === 'store') this.putInStore(src.ref);
        else if (src.kind === 'bag' && kind === 'stores') this.putInStores(src.ref);
        else if (src.kind === 'store' && kind === 'bag') this.takeFromStore(src.ref);
        else if (src.kind === 'stores' && kind === 'bag') this.takeFromStores(src.ref);
      },
    });
  }

  /** A stack from the bag into the storehouses, from the controller. */
  putInStores(i, max = Infinity) {
    const d = this.duilt;
    if (!d?.inventory.slots[i]) return;
    if (!d.structures.stores().length) {
      this.bus.emit('toast', { kind: 'xp', title: 'No storehouses yet', body: 'Build one, and this puts things on its shelves' });
      return;
    }
    if (!d.putInStores(i, max)) this.bus.emit('toast', { kind: 'xp', title: 'No room on any shelf', body: 'Take something out first, or build another storehouse' });
    this.renderStores();
  }

  /** "Put it all away": everything but your tools, onto whichever shelves have room. */
  storeAllAway() {
    const d = this.duilt;
    if (!d) return;
    if (!d.structures.stores().length) {
      this.bus.emit('toast', { kind: 'xp', title: 'No storehouses yet', body: 'Build one, and this puts things on its shelves' });
      return;
    }
    const { moved, stuck } = d.storeAllAway();
    this.renderStores();
    this.bus.emit('toast', moved
      ? { kind: 'xp', title: `Put ${moved} away`, body: stuck ? 'Every shelf filled up before the rest' : 'Your tools stayed with you' }
      : { kind: 'xp', title: 'Nothing moved', body: stuck ? 'Every shelf is full' : 'Only your tools are left' });
  }

  putInStore(i, max = Infinity) {
    const d = this.duilt;
    const store = this.store && d?.containerFor(this.store);
    if (!store) return;
    const item = d.inventory.slots[i]?.id;
    if (!item) return;
    // The chest you fell by only gives back — it isn't a place to keep things.
    if (this.store.chest && d.chestAt(this.store.chest.x, this.store.chest.y, this.store.chest.z)?.grave) return;
    const moved = d.inventory.moveTo(store, i, max);
    if (!moved && store instanceof Granary) {
      this.bus.emit('toast', { kind: 'xp', title: 'Only crops and fruit', body: 'The granary keeps crops, their seeds and fruit. Put the rest in a storehouse' });
      return;
    }
    if (!moved && store instanceof Shelf) {
      this.bus.emit('toast', { kind: 'xp', title: isJarItem(item) ? 'The shelf is full' : 'Only jars go on a shelf', body: isJarItem(item) ? '12 jars: 2 levels of 6' : 'Fill a Glass Jar at the Cauldron or by tap, then shelve it' });
      return;
    }
    if (!moved) {
      this.bus.emit('toast', { kind: 'xp', title: this.store.mount ? 'The cart is full' : this.store.car ? 'The car is full' : this.store.chest ? 'The chest is full' : 'No room on the shelves', body: 'Take something out first' });
      return;
    }
    this.renderStore();
    return true;
  }

  /**
   * Throws a stack out of a store, after a "Sure?": a storehouse's stack
   * can be hundreds of something, and a stray tap shouldn't lose it.
   */
  async discardFromStore(i) {
    const d = this.duilt;
    const store = this.store && d?.containerFor(this.store);
    const slot = store?.slots[i];
    if (!slot) return;
    const what = `${slot.count > 1 ? `${slot.count} ` : ''}${itemName(slot.id).toLowerCase()}`;
    if (!await this.confirm({ title: `Throw away ${what}?`, body: 'They\'re gone for good.', ok: 'Throw away', danger: true })) return;
    // Still the same stack: the shelves may have moved while you decided.
    if (store.slots[i] !== slot) return;
    const gone = store.discard(i);
    if (!gone) return;
    this.bus.emit('toast', { kind: 'xp', title: `Threw away ${gone.count > 1 ? `${gone.count} ` : ''}${itemName(gone.id).toLowerCase()}` });
    this.renderStore();
  }

  takeFromStore(i, max = Infinity) {
    const d = this.duilt;
    const store = this.store && d?.containerFor(this.store);
    if (!store?.slots[i]) return;
    const moved = store.moveTo(d.inventory, i, max);
    if (!moved) {
      this.bus.emit('toast', { kind: 'xp', title: 'Your bag is full', body: 'Put something away first' });
      return;
    }
    if (this.afterTake()) return true;
    this.renderStore();
    return true;
  }

  /** After anything leaves a store: the tree tribes may have seen it, and an emptied grave chest goes. True when the panel closed. */
  afterTake() {
    const d = this.duilt;
    // Taken from a chest out in the world: somebody may have seen (the
    // tree tribes — Game.tookFromChest).
    const c = this.store.chest;
    if (c && !d.chestAt(c.x, c.y, c.z)?.grave) this.game.tookFromChest?.(c);
    // Emptied, the chest you fell by is gone.
    if (c && d.chestAt(c.x, c.y, c.z)?.grave && d.chestEmpty(c.x, c.y, c.z)) {
      this.game.clearGrave?.(c);
      this.closePanel('panel-store');
      return true;
    }
    return false;
  }

  /**
   * Everything but your tools, onto the shelves.
   *
   * Tools stay because walking away from your own axe is never what you meant,
   * and it is the one thing you would have to notice and undo by hand.
   */
  /** The Sort button: stacks joined, in order of name, packed into the first rows. */
  sortStore() {
    const d = this.duilt;
    const store = this.store && d?.containerFor(this.store);
    if (!store) return;
    this.storePage = 0;
    if (!store.sortSlots()) this.bus.emit('toast', { kind: 'xp', title: 'Already sorted' });
    this.renderStore();
  }

  storeEverything() {
    const d = this.duilt;
    const store = this.store && d?.containerFor(this.store);
    if (!store) return;
    if (this.store.chest && d.chestAt(this.store.chest.x, this.store.chest.y, this.store.chest.z)?.grave) return;
    let moved = 0, stuck = 0;
    d.inventory.slots.forEach((s, i) => {
      if (!s || isTool(s.id)) return;
      const n = d.inventory.moveTo(store, i);
      if (n) moved += n; else stuck++;
    });
    this.renderStore();
    const remainderMessage = stuck
      ? store instanceof Granary
        ? 'The granary only takes crops, seeds and fruit'
        : moved ? 'The shelves filled up before the rest' : 'The shelves are full'
      : moved ? 'Your tools stayed with you' : 'Only your tools are left';
    this.bus.emit('toast', moved
      ? { kind: 'xp', title: `Put ${moved} away`, body: remainderMessage }
      : { kind: 'xp', title: 'Nothing moved', body: remainderMessage });
  }

  // ---- claiming ----

  openClaim(region, onClaim, { first = null } = {}) {
    const d = this.duilt;
    if (!d || !region) return;
    const list = this.q('#claim-list');
    // A placed design that's still waiting: what it's meant to be comes
    // first, with what it's waiting for, rather than halfway down the list.
    const options = d.claimOptionsFor(region)
      .sort((a, b) => (b.id === first) - (a.id === first));
    list.innerHTML = options.map((o) => `
      <button class="claim-row ${o.ok ? 'ok' : 'blocked'}" data-claim="${o.id}" ${o.ok ? '' : 'disabled'}>
        <span class="claim-text">
          <strong>${o.name}</strong>
          <em>${o.ok ? o.blurb : o.reason}</em>
        </span>
        <span class="claim-state">${o.ok ? 'Claim' : '—'}</span>
      </button>
    `).join('');
    list.querySelectorAll('[data-claim]').forEach((b) =>
      b.addEventListener('click', () => { onClaim(b.dataset.claim); this.closePanel('panel-claim'); }));
    this.openPanel('panel-claim');
  }

  // ---- buildings ----

  /**
   * The age's building types, each with what it takes and both routes in.
   * This replaces pointing people at a generic template list and hoping they
   * work out what a farm is supposed to contain.
   */
  renderBuildings() {
    const d = this.duilt;
    if (!d) return this.noWorld('#buildings-list');
    this.buildingDesigns ??= new Map();
    const selectedDesign = (id) => starterDesign(id, this.buildingDesigns.get(id));

    // Every structure there is, in a sandbox — no age to gate them behind,
    // same as claimOptionsFor. And nothing to ever be short of: a sandbox
    // bag holds one of everything and a starter design's cost never actually
    // gets charged (see DuiltGame.starterPlacement), so the button that
    // offers to stamp one has nothing to disable.
    const search = this.q('#buildings-search');
    if (search && !search.dataset.bound) {
      search.dataset.bound = '1';
      search.addEventListener('input', () => this.renderBuildings());
    }
    const query = search?.value ?? '';
    let offered = d.buildingsAt(this.game.player?.position.x).filter((spec) => matchesSearch(query, [
      spec.name, spec.blurb, this.whatItGivesYou(spec),
      ...designsForStructure(spec.id).flatMap(design => [design.name, design.description ?? '', ...Object.keys(design.cost).map(itemName)]),
    ]));
    // On a phone every card was open and the list ran to fourteen screens. There
    // it is a row a building, ready ones first, and a tap opens one.
    const rows = this.touch;
    if (rows) offered = this.buildingRows(offered, (spec) => {
      const design = selectedDesign(spec.id);
      return !!design && !d.buildingRefuses(spec) && (d.sandbox || d.inventory.hasAll(design.cost));
    });
    if (!offered.length) {
      this.q('#buildings-list').innerHTML = `<div class="sub" style="margin:8px 0">${query.trim() ? `No building matches “${escapeHtml(query.trim())}”.`
        : this.buildShow === 'built' ? 'Nothing built yet.' : 'Nothing you can put up with what is in your bag.'}</div>`;
      return;
    }
    this.q('#buildings-list').innerHTML = offered.map((spec) => {
      const built = d.structures.countOf(spec.id);
      const design = selectedDesign(spec.id);
      const variants = designsForStructure(spec.id);
      const refused = d.buildingRefuses(spec);
      const canStamp = design && !refused && (d.sandbox || d.inventory.hasAll(design.cost));
      const shortfall = design && !d.sandbox ? d.inventory.missing(design.cost) : {};
      // The full bill, not just what you're short — a shortfall note only ever
      // said "4 more turned soil" and never the 16 it actually takes, so the
      // only way to know the real cost was to try, fail, and do the subtraction
      // yourself.
      //
      // Backlog batch 2: the cost as each item's icon and how many, not a line
      // of words — and one you're short of says so in its own colour, with
      // what you have against it and where more comes from (the recipe
      // list's answer, so "2 saplings" is never a dead end).
      const costLine = design
        ? Object.entries(design.cost).map(([id, n]) => itemChip(id, n, {
          have: d.sandbox ? null : d.inventory.countOf(id),
          short: shortfall[id] > 0,
        })).join('')
        : null;

      // The requirement ids used to get their own "Needs: trunks · canopy ·
      // soil" line here — internal names nothing else in the game ever
      // explains, on every card whether or not you were about to build by
      // hand. Building by hand still gets the real, readable version of
      // each one ("Needs 2 more dirt") the moment you try — see openClaim —
      // so this was noise repeated on every card rather than information.
      const open = !rows || this.buildOpen === spec.id;
      const lacking = Object.keys(shortfall).filter((id) => shortfall[id] > 0).length;
      const state = !design ? '' : canStamp ? '<span class="row-state ok">Ready</span>' : refused ? '<span class="row-state">Locked</span>' : `<span class="row-state">${lacking} missing</span>`;
      const row = rows ? `
          <button class="building-row" data-building-row="${spec.id}" aria-expanded="${open}">
            ${pictureHtml(design, spec.id)}
            <span class="row-text"><strong>${spec.name}</strong><em>${this.whatItGivesYou(spec) || spec.blurb}</em></span>
            <span class="row-side">${state}${built ? `<span class="row-built">${built} built</span>` : ''}</span>
          </button>` : '';
      if (!open) return `<div class="building-card closed">${row}</div>`;
      return `
        <div class="building-card${rows ? ' opened' : ''}">${row}
          <div class="building-head">${rows ? '' : pictureHtml(design, spec.id)}
            <div class="building-title">
              <strong>${spec.name}</strong>
              <em>${spec.blurb}</em>
            </div>
            ${built ? `<span class="building-count">${built} built</span>` : ''}
          </div>
          ${this.whatItGivesYou(spec) ? `<div class="building-meta">
            <span>${this.whatItGivesYou(spec)}</span>
          </div>` : ''}
          ${design ? `
          ${variants.length > 1 ? `<label class="building-line">House design
            <select data-building-design="${spec.id}" aria-label="${escapeHtml(spec.name)} design">${variants.map(v => `<option value="${v.id}" ${v.id === design.id ? 'selected' : ''}>${escapeHtml(v.name)} — ${v.footprint}</option>`).join('')}</select>
          </label><p class="building-line">${escapeHtml(design.description ?? 'The original storybook design.')}</p>` : ''}
          ${refused ? `<p class="building-line">${escapeHtml(refused)}</p>` : ''}
          <div class="building-costs">${costLine}</div>
          <div class="building-actions">
            ${!canStamp && this.craftable(shortfall) ? `<button class="secondary" data-craft-for="${spec.id}">Craft what's missing</button>` : ''}
            <button class="secondary" data-stamp="${spec.id}" ${canStamp ? '' : 'disabled'}>
              ${design.workers ? `Queue builders for a ${design.footprint} building` : `Place a ${design.footprint} starter`}
            </button>
            ${!design.workers && !spec.era && d.structures.countOf('work_hall')>0 ? `<button class="secondary" data-worker-stamp="${spec.id}" ${canStamp?'':'disabled'}>Build with villagers</button>`:''}
          </div>` : ''}
        </div>`;
    }).join('');
    fillPictures(this.q('#buildings-list'), selectedDesign);

    this.q('#buildings-list').querySelectorAll('[data-building-row]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.buildingRow;
        this.buildOpen = this.buildOpen === id ? null : id;
        this.renderBuildings();
        this.keepInView(this.q(`[data-building-row="${id}"]`)?.parentElement);
      }));
    this.q('#buildings-list').querySelectorAll('[data-stamp]').forEach((b) =>
      b.addEventListener('click', () => {
        this.closePanel('panel-buildings');
        this.onStampStarter?.(b.dataset.stamp, selectedDesign(b.dataset.stamp)?.id);
      }));
    this.q('#buildings-list').querySelectorAll('[data-worker-stamp]').forEach(button=>button.addEventListener('click',()=>{
      this.closePanel('panel-buildings');
      this.onStampStarter?.(button.dataset.workerStamp,selectedDesign(button.dataset.workerStamp)?.id,true);
    }));
    this.q('#buildings-list').querySelectorAll('[data-building-design]').forEach(select =>
      select.addEventListener('change', () => {
        this.buildingDesigns.set(select.dataset.buildingDesign, select.value);
        this.renderBuildings();
      }));
    // A ready-made building you're short for: the same button as a level's
    // (asked for directly: "the option to craft from the building is not
    // showing") — it makes what it can of the bill from your bag.
    this.wireCraftMissing(this.q('#buildings-list'), (btn) => selectedDesign(btn.dataset.craftFor)?.cost ?? {},
      () => this.renderBuildings(), '[data-craft-for]');
  }

  /** A phone or a tablet: lists fold up there. */
  get touch() { return !!this.game.ui?.isTouch; }

  /** The phone's list of buildings: All, Ready or Built, and the ready ones first. */
  buildingRows(offered, ready) {
    this.buildFirst ??= new Set(offered.filter(ready).map((s) => s.id));
    const first = this.buildFirst, built = (s) => this.duilt.structures.countOf(s.id) > 0;
    const kinds = { all: () => true, ready: (s) => first.has(s.id), built };
    this.buildShow = kinds[this.buildShow] ? this.buildShow : 'all';
    const bar = this.q('#buildings-show');
    if (bar) {
      bar.innerHTML = Object.entries({ all: 'All', ready: 'Ready', built: 'Built' }).map(([k, name]) =>
        `<button class="tab-btn${this.buildShow === k ? ' active' : ''}" data-show="${k}" aria-pressed="${this.buildShow === k}">${name} ${offered.filter(kinds[k]).length}</button>`).join('');
      bar.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => { this.buildShow = b.dataset.show; this.renderBuildings(); }));
    }
    const shown = offered.filter(kinds[this.buildShow]);
    return [...shown.filter((s) => first.has(s.id)), ...shown.filter((s) => !first.has(s.id))];
  }

  /** Scrolls a list just enough to show all of what a tap has opened. */
  keepInView(el) {
    const panel = el?.closest('.panel');
    if (!panel) return;
    const head = panel.querySelector('.panel-head')?.offsetHeight ?? 0;
    const p = panel.getBoundingClientRect(), r = rectOf(el);
    const over = r.bottom - (p.bottom - 12), under = r.top - (p.top + head + 8);
    if (under < 0) panel.scrollTop += under;
    else if (over > 0) panel.scrollTop += Math.min(over, under);
  }

  /**
   * The one line saying why you would want this building.
   *
   * Most of them produce something on a timer and that is the answer, read
   * off its first level (see config/structures.js's producesAt/intervalAt —
   * a level beyond the first is something the catalogue card doesn't know
   * about yet). The ones that produce nothing each have their own reason,
   * and "Houses settlers, later on" — what every non-producer used to say —
   * is true of exactly one.
   */
  whatItGivesYou(spec) {
    if (spec.fromCrops) return 'Grows the seeds you put in it';
    const rate = rateText(producesAt(spec, 0), intervalAt(spec, 0));
    if (rate) return rate;
    if (spec.station === 'workshop') return 'Make things here that your hands cannot';
    if (spec.station === 'foundry') return 'Melt ore into metal, in a Crucible';
    if (spec.grantsCapacity > 1) return `Home for ${spec.grantsCapacity} families`;
    if (spec.grantsCapacity) return 'Home for one family. The first one is yours';
    return ''; // its blurb says it: a cellar or a barracks is far from nothing
  }

  // ---- the workbench ----

  renderBench() {
    const d = this.duilt;
    if (!d) return this.noWorld('#bench-list');
    const near = this.game.player?.position;
    const atStations = d.stationsNear(near);
    // Everything for the age, hand and workshop alike. A workshop recipe you
    // cannot see is a workshop you never learn you need, so they are listed
    // from the age they appear and greyed out until you are standing at one.
    // Creative has no ages to wait for: its bench offers everything, or a
    // wood mill there would open on nothing at all.
    const all = d.crafting.available(d.sandbox ? FINAL_AGE : d.age, { station: null, near, atStations });
    // Backlog batch 2: a search, for a list that is long by the later ages.
    // Matches what it's called, what it makes and what goes into it.
    const search = this.q('#bench-search');
    if (search && !search.dataset.bound) {
      search.dataset.bound = '1';
      search.addEventListener('input', () => this.renderBench());
    }
    const query = search?.value ?? '';
    // Used at a placed station (a bleach bucket, a forge, a planing bench...):
    // only what is made there, with a way back to everything.
    // IMP-13: "when opening a thing like wood mill or any other I shouldn't
    // see workbench ... I should see what I opened". IMP-14: "The recipes
    // should not show bench recipes": only what is made here, and no way
    // out to the rest from a station.
    const only = this.benchStation ?? null;
    const title = this.q('#bench-title'), sub = this.q('#bench-sub');
    if (title) title.textContent = only ? stationTitle(only) : 'Bench';
    // CRAFT3D-1: furniture left these benches for the carpentry counter.
    const furnitureNote = !only || only === 'workbench' || only === 'wood_mill' ? " Furniture is made at a Carpenter's Table." : '';
    if (sub) sub.textContent = (only === 'workbench' ? 'Everything you can make, from the simple things up.'
      : only ? 'What is made here.' : 'Simple things by hand. Place a Workbench for the rest.') + furnitureNote;
    const note = this.q('#bench-station');
    if (note) note.hidden = true;
    // IMP-19: the menu bench lists what is made by hand (Ages 1 and 2); a
    // placed Workbench lists that and everything made at it.
    const here = only === 'workbench' ? (r) => r.station === 'hand' || r.station === 'workbench'
      : only ? (r) => r.station === only : (r) => r.station === 'hand';
    // IMP-15: at a placed station its transformations go through its spots;
    // the tiles below are what is still made the old way there.
    const spotKey = only && this.benchSpot ? this.benchSpot : null;
    const spots = spotKey ? this.spotHtml(spotKey, only) : '';
    const recipes = oneWayEach(all.filter(here)).filter((r) => !(spots && usesSpots(r))).filter((r) => matchesSearch(query, [r.name, r.blurb, r.station, stationName(r.station), itemName(r.output.id), ...Object.keys(r.inputs).map(itemName)]));
    const list = this.q('#bench-list');
    if (!recipes.length && !spots) {
      list.innerHTML = `<div class="sub" style="margin:8px 0">Nothing you can make matches “${escapeHtml(query.trim())}”.</div>`;
      return;
    }
    // At a placed Workbench the machines come first, in their own row
    // (owner, 1 November), so the Carpenter's Table or a Forge is not lost among the rest.
    const machines = only === 'workbench' ? recipes.filter(isMachine) : [];
    const rest = machines.length ? recipes.filter((r) => !isMachine(r)) : recipes;
    // A long list on a phone: small tiles, what you can make first. A tap on
    // one opens it, with what goes in.
    const slim = this.touch && recipes.length > SLIM_OVER;
    if (slim) this.benchFirst ??= new Set(all.filter((r) => r.ok).map((r) => r.id));
    // LAUNCH-17: Age 1's pickaxe first until you have one, then what you can
    // make, and turning one stone into another last.
    const lesson = d.age === 1 && !d.sandbox && !d.noted('pickaxe') ? 'pickaxe' : null;
    const made = (r) => recipes.some((o) => o !== r && o.output.id === r.output.id && !o.study && !r.study);
    const rank = (r) => (r.id === lesson ? 0 : slim && this.benchFirst.has(r.id) ? 1 : slim && made(r) ? 3 : 2);
    const order = (rs) => rs.map((r) => [rank(r), r]).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
    list.innerHTML = spots
      + (machines.length ? `<div class="bench-machines"><h4 class="bench-group">Machines</h4><div class="recipe-grid">${this.recipeGridHtml(order(machines), { slim })}</div></div>` : '')
      + (rest.length ? `${machines.length ? '<h4 class="bench-group">Everything else</h4>' : ''}<div class="recipe-grid">${this.recipeGridHtml(order(rest), { slim })}</div>` : '');
    list.querySelectorAll('[data-open-recipe]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.openRecipe;
      this.benchOpen = this.benchOpen === id ? null : id;
      this.renderBench();
      this.keepInView(list.querySelector(`[data-open-recipe="${id}"]`)?.closest('.recipe-tile'));
    }));
    if (spots) this.wireSpot(list, spotKey, () => this.renderBench(), 'panel-bench');
    this.wireCraft(list, () => this.renderBench());
  }

  /**
   * Recipes as a grid of tiles: what it makes, big, with its name, what goes
   * in, and Make. Asked for directly: "items could be something shown in a
   * grid, with the icon and name, and the make button". The bench and every
   * station's own popup (a foundry, a workshop...) draw the same tiles.
   *
   * The blurb rides on the big icon as its card — hovered with a mouse,
   * tapped on a phone — so a tile stays small enough for two to a row.
   */
  recipeGridHtml(recipes, { slim = false } = {}) {
    const d = this.duilt;
    // Four ways to a stone are four tiles called Stone: small, each says from what.
    const named = {};
    for (const r of recipes) if (!r.study) named[r.output.id] = (named[r.output.id] ?? 0) + 1;
    return recipes.map((r) => {
      const many = !r.study && named[r.output.id] > 1;
      // A recipe with a name of its own ("Empty the bucket") says that.
      const own = many && !r.name.startsWith(itemName(r.output.id)) ? r.name : null;
      const from = many && !own ? `from ${Object.keys(r.inputs).slice(0, 2).map((id) => itemName(id).toLowerCase()).join(', ')}` : '';
      const opened = slim && this.benchOpen === r.id;
      const inputs = Object.entries(r.inputs).map(([id, n]) => {
        const have = d.inventory.countOf(id);
        return itemChip(id, n, { have, short: !d.sandbox && have < n });
      }).join('');
      const spec = r.study ? null : ITEMS_BY_ID.get(r.output.id);
      const icon = r.study
        ? glyphSvg('flask', { size: 30, color: 0x7b8bb0 })
        : itemIcon(spec, { size: 40 }) ?? glyphSvg(spec?.glyph, { size: 30, color: spec?.color ?? 0x888888 });
      // Research (asked for directly): the level it reaches on the card, how
      // long it takes, Research rather than Make — and while it's going, a
      // bar and the time left instead of a button.
      const count = r.study ? `<b>Lv ${r.level}</b>` : r.output.count > 1 ? `<b>×${r.output.count}</b>` : '';
      const name = r.study ? r.result : own ?? itemName(r.output.id);
      const going = r.study ? d.researchProgress?.(r.station) : null;
      if (going && going.id === r.id) {
        return `
        <div class="recipe-tile researching">
          <span class="recipe-icon">${icon}${count}</span>
          <strong class="recipe-name">${escapeHtml(r.result)}</strong>
          <div class="research-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(going.ratio * 100)}"><i style="width:${Math.round(going.ratio * 100)}%"></i></div>
          <div class="research-left">Researching · ${escapeHtml(d.researchLeftText(r.station))} left</div>
        </div>`;
      }
      const verb = r.study ? 'Research' : 'Make';
      if (slim && !opened) {
        return `
        <div class="recipe-tile slim ${r.ok ? '' : 'blocked'}">
          <button class="recipe-open" data-open-recipe="${r.id}" aria-expanded="false" aria-label="${escapeAttr(name)}${r.ok ? '' : ', something missing'}">
            <span class="recipe-icon">${icon}${count}</span>
            <strong class="recipe-name">${escapeHtml(name)}</strong>${from ? `<span class="recipe-from">${escapeHtml(from)}</span>` : ''}
          </button>
          ${r.ok ? `<button class="secondary" data-craft="${r.id}" data-times="1">${verb}</button>` : ''}
        </div>`;
      }
      const takes = r.study && !d.sandbox ? `<span class="research-takes">Takes ${gameDaysText(this.duilt.constructor.researchDays(r))}</span>` : '';
      return `
        <div class="recipe-tile ${r.ok ? '' : 'blocked'}${opened ? ' opened' : ''}">
          ${opened ? `<button class="recipe-open" data-open-recipe="${r.id}" aria-expanded="true">
            <span class="recipe-icon">${icon}${count}</span><strong class="recipe-name">${escapeHtml(name)}</strong>
          </button>${r.blurb ? `<span class="recipe-blurb">${escapeHtml(r.blurb)}</span>` : ''}`
          : `<span class="recipe-icon" role="button" tabindex="0" data-tip="${escapeAttr(name)}" data-tip-info="${escapeAttr(r.blurb ?? '')}">${icon}${count}</span>
          <strong class="recipe-name">${escapeHtml(name)}</strong>`}
          ${r.station !== 'hand' ? `<span class="recipe-station${r.atStation ? ' at' : ''}">${stationName(r.station)}</span>` : ''}
          <span class="recipe-cost">${inputs}</span>
          ${takes}
          ${r.tools?.length ? `<span class="recipe-tools">Reusable tools: ${r.tools.map(id => escapeHtml(toolName(id, itemName))).join(', ')}</span>` : ''}
          <div class="recipe-actions">
            <!--
              Never disabled. A dead button eats the tap and says nothing, so
              pressing one you cannot afford felt like the game was broken.
              Press it and it tells you why.
            -->
            <button class="secondary${r.ok ? '' : ' cannot'}" data-craft="${r.id}" data-times="1">${verb}</button>
            ${r.batch && r.maxBatch > 1 ? `<button class="secondary" data-craft="${r.id}" data-times="${r.maxBatch}" title="Make it ${r.maxBatch} times">×${r.maxBatch} · makes ${r.study ? r.maxBatch : r.output.count * r.maxBatch}</button>` : ''}
          </div>
          ${r.reason ? `<div class="recipe-why warn">${r.reason}</div>` : ''}
        </div>`;
    }).join('');
  }

  /**
   * A goblin trader's stall (config/traders.js): what they sell, for how many
   * coins, as the same tiles the bench draws — the goods, big, with how many
   * you get, the price, and Buy.
   */
  showTrader(person) {
    const d = this.duilt;
    const t = TRADERS_BY_ID.get(person?.trader);
    if (!d || !t) return;
    this.trader = person;
    const sub = this.q('#trade-sub');
    if (sub) sub.textContent = `${t.name} — ${t.trade.toLowerCase()}`;
    // Creative has an endless bag and coins buy nothing there: no Sell tab.
    const canSell = !d.sandbox && !d.inventory.endless && !t.currency;
    if (!canSell) this.tradeTab = 'buy';
    const tab = this.tradeTab === 'sell' ? 'sell' : 'buy';
    const sw = this.q('#trade-switch');
    sw.hidden = !canSell;
    sw.querySelectorAll('[data-trade-tab]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.tradeTab === tab));
      b.classList.toggle('on', b.dataset.tradeTab === tab);
      b.onclick = () => { this.tradeTab = b.dataset.tradeTab; this.showTrader(person); };
    });
    this.q('#trade-orders').innerHTML = '';
    if (tab === 'sell') this.renderSell(person, t);
    else this.renderBuy(person, t);
  }

  renderBuy(person, t) {
    const d = this.duilt;
    const pays = t.currency ?? 'coin', coins = d.inventory.countOf(pays); // PAST-2: Iris takes amber
    this.q('#trade-coins').innerHTML = `${itemChip(pays, coins)} <span>${d.sandbox ? 'Free in Creative' : pays === 'amber' ? `You have ${coins} amber. Cut more from the glowing trunks in the Past.` : `You have ${coins} coin${coins === 1 ? '' : 's'}. Strike more at a foundry, or find them in chests.`}</span>`;
    const list = this.q('#trade-list');
    // Their own goods, then the rare shelf — what nobody can make, a new
    // pick every couple of days (config/traders.js goodsFor).
    const goods = goodsFor(t, { day: d.days, age: d.sandbox ? Infinity : d.age });
    const firstRare = goods.findIndex((g) => g[3]);
    const days = restockIn(d.days);
    list.innerHTML = goods.map(([id, n, price, rare], i) => {
      const spec = ITEMS_BY_ID.get(id);
      const icon = itemIcon(spec, { size: 40 }) ?? glyphSvg(spec?.glyph, { size: 30, color: spec?.color ?? 0x888888 });
      const afford = d.sandbox || coins >= price;
      return `${i === firstRare ? `<div class="trade-rare-head">Rare goods — new ones in ${days} day${days === 1 ? '' : 's'}</div>` : ''}
        <div class="recipe-tile ${afford ? '' : 'blocked'}${rare ? ' rare' : ''}">
          <span class="recipe-icon" role="button" tabindex="0" data-tip="${escapeAttr(itemName(id))}" data-tip-info="${escapeAttr(spec?.madeBy ?? '')}">${icon}${n > 1 ? `<b>×${n}</b>` : ''}</span>
          <strong class="recipe-name">${escapeHtml(itemName(id))}</strong>
          <span class="recipe-cost">${itemChip(pays, price, { have: coins, short: !afford })}</span>
          <div class="recipe-actions"><button class="secondary${afford ? '' : ' cannot'}" data-buy="${i}">Buy</button></div>
        </div>`;
    }).join('');
    list.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      const res = d.buyFrom(t.id, Number(b.dataset.buy));
      this.bus.emit('toast', res.ok
        ? { kind: 'challenge', title: `Bought ${res.n} ${res.name.toLowerCase()}`, body: d.sandbox ? undefined : pays === 'amber' ? `${res.price} amber to ${t.name}` : `${res.price} coin${res.price === 1 ? '' : 's'} to ${t.name}` }
        : { kind: 'xp', title: 'Cannot buy that', body: res.reason });
      this.showTrader(person);
    }));
  }


  /** One line for an order's last run, and what fell short. */
  orderLast(o) {
    const l = o.last;
    if (!l) return 'not run yet';
    const name = itemName(o.item).toLowerCase();
    const why = { stock: `short of ${name}`, purse: 'the trader\'s purse ran dry', room: 'no room for the coins', gone: 'the trader has left', broken: 'the market is broken' }[l.short];
    return why ? `${why}: sold ${l.lots} of ${o.lots}` : `sold ${l.lots} of ${o.lots}`;
  }

  /** A market's standing orders, one row each: the trader's Sell tab and the market's own panel. */
  sellOrdersHtml(market) {
    const d = this.duilt;
    const orders = d.sellOrders(market.id);
    const slots = orderSlots(market.tier ?? 0);
    const day = Math.floor(d.days ?? 0);
    const rows = orders.map((o) => {
      const tr = TRADERS_BY_ID.get(o.trader);
      const n = o.lots * (sellPrice(o.item)?.lot ?? 1);
      const spec = ITEMS_BY_ID.get(o.item);
      const icon = itemIcon(spec, { size: 28 }) ?? glyphSvg(spec?.glyph, { size: 22, color: spec?.color ?? 0x888888 });
      const left = Math.max(0, o.next - day);
      return `<div class="order-row" data-order="${o.id}">
        <span class="order-icon">${icon}</span>
        <span class="order-text"><strong>${n} ${escapeHtml(itemName(o.item).toLowerCase())} ${o.every === 1 ? 'every day' : 'every 2 days'} to ${escapeHtml(tr?.name ?? '')}</strong>
          <small>${left <= 0 ? 'next at the day turn' : `next in ${left} day${left === 1 ? '' : 's'}`} · ${escapeHtml(this.orderLast(o))}</small></span>
        <button class="secondary" data-order-cancel="${o.id}">Cancel</button>
      </div>`;
    }).join('');
    return `<div class="trade-orders"><div class="trade-orders-head"><strong>Sell orders</strong><span data-order-count>(${orders.length} of ${slots})</span></div>${rows || '<p class="dim">None yet. Talk to a trader, open Sell and press Repeat to sell the same thing every day.</p>'}</div>`;
  }

  wireOrderCancel(root, marketId, rerender) {
    const d = this.duilt;
    root.querySelectorAll('[data-order-cancel]').forEach((b) => b.addEventListener('click', () => {
      const ok = d.cancelSellOrder(marketId, Number(b.dataset.orderCancel));
      if (ok) this.game.editedAt = Date.now();
      this.bus.emit('toast', { kind: 'xp', title: ok ? 'Order cancelled' : 'No such order' });
      rerender();
    }));
  }

  /**
   * The Sell tab: what this trader buys, as the Buy tab's tiles. Held goods
   * first, the rest greyed. Hand sales draw on the bag and the storehouses.
   * At a market you own, Repeat turns a sale into a standing order.
   */
  renderSell(person, t) {
    const d = this.duilt;
    const bagCoins = d.inventory.countOf('coin');
    const shelved = d.sellStock('coin', { bag: false });
    const left = d.purseLeft(t.id);
    const market = person.marketId != null ? d.marketOf(person.marketId) : null;
    const head = this.q('#trade-coins');
    head.innerHTML = `${itemChip('coin', bagCoins)} <span>You have ${bagCoins} coin${bagCoins === 1 ? '' : 's'}. ${escapeHtml(t.name)} has ${left} of ${PURSE} left today.</span>
      ${shelved > 0 ? `<button class="secondary" data-take-coins>Take ${shelved} from storehouses</button>` : ''}`;
    head.querySelector('[data-take-coins]')?.addEventListener('click', () => {
      const n = d.takeFromStores('coin');
      this.bus.emit('toast', { kind: 'xp', title: n ? `Took ${n} coin${n === 1 ? '' : 's'}` : 'Your bag is full' });
      this.showTrader(person);
    });
    const orders = this.q('#trade-orders');
    if (market) {
      orders.innerHTML = this.sellOrdersHtml(market);
      this.wireOrderCancel(orders, market.id, () => this.showTrader(person));
    }
    const rows = buysFor(t).map(([id, lot, coins]) => {
      const bag = d.inventory.countOf(id), shed = d.sellStock(id, { bag: false });
      return { id, lot, coins, bag, shed, held: bag + shed, worn: !!ITEMS_BY_ID.get(id)?.durability };
    });
    rows.sort((a, b) => (b.held > 0) - (a.held > 0));
    const list = this.q('#trade-list');
    const later = market && tradersFor(market.tier ?? 0).length < TRADERS.length ? TRADERS[tradersFor(market.tier ?? 0).length] : null;
    list.innerHTML = (later ? `<div class="trade-rare-head">${escapeHtml(later.name)} buys ${escapeHtml(later.trade.toLowerCase())} and arrives at the market's next level.</div>` : '')
      + rows.map((r) => {
        const spec = ITEMS_BY_ID.get(r.id);
        const icon = itemIcon(spec, { size: 40 }) ?? glyphSvg(spec?.glyph, { size: 30, color: spec?.color ?? 0x888888 });
        const lots = Math.floor(r.held / r.lot);
        const maxN = r.worn ? Math.min(r.held, Math.floor(left / Math.max(1, r.coins))) : Math.min(lots, Math.floor(left / r.coins));
        const have = r.worn ? `You have ${r.held}` : `You have ${r.bag}${r.shed ? ` + ${r.shed} in storehouses` : ''} (${lots} lot${lots === 1 ? '' : 's'})`;
        return `<div class="recipe-tile sell-tile ${r.held ? '' : 'blocked'}" data-sell-tile="${r.id}">
          <span class="recipe-icon" role="button" tabindex="0" data-tip="${escapeAttr(itemName(r.id))}" data-tip-info="${escapeAttr(spec?.madeBy ?? '')}">${icon}${r.lot > 1 ? `<b>×${r.lot}</b>` : ''}</span>
          <strong class="recipe-name">${escapeHtml(itemName(r.id))}</strong>
          <span class="recipe-cost">Pays ${itemChip('coin', r.coins)}</span>
          <span class="sell-have">${have}</span>
          <div class="recipe-actions">
            <button class="secondary${r.held ? '' : ' cannot'}" data-sell="${r.id}">Sell</button>
            ${maxN >= 2 ? `<button class="secondary" data-sell-max="${r.id}" data-n="${maxN}">×${maxN}</button>` : ''}
            ${market && !r.worn ? `<button class="secondary" data-repeat="${r.id}">Repeat</button>` : ''}
          </div>
        </div>`;
      }).join('');
    const sell = (id, n) => {
      const res = d.sellTo(t.id, id, n);
      this.bus.emit('toast', res.ok
        ? { kind: 'challenge', title: `Sold ${res.n} ${res.name.toLowerCase()}`, body: `${res.coins} coin${res.coins === 1 ? '' : 's'} from ${t.name}${res.reason ? `. ${res.reason}` : ''}` }
        : { kind: 'xp', title: 'Cannot sell that', body: res.reason });
      this.showTrader(person);
    };
    list.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => sell(b.dataset.sell, 1)));
    list.querySelectorAll('[data-sell-max]').forEach((b) => b.addEventListener('click', () => sell(b.dataset.sellMax, Number(b.dataset.n))));
    list.querySelectorAll('[data-repeat]').forEach((b) => b.addEventListener('click', () => this.openRepeat(person, t, market, b.closest('.recipe-tile'), b.dataset.repeat)));
  }

  /** The Repeat form inside a Sell tile: lots, every 1 or 2 days, Save. */
  openRepeat(person, t, market, tile, id) {
    const d = this.duilt;
    this.q('#trade-list').querySelectorAll('.craft-work').forEach((w) => w.remove());
    const p = sellPrice(id);
    const cap = Math.max(1, d.maxOrderLots(id));
    const name = itemName(id).toLowerCase();
    const shed = d.sellStock(id, { bag: false });
    const work = document.createElement('form');
    work.className = 'craft-work order-form';
    work.innerHTML = `<label>Lots <span class="order-lots"><button type="button" class="secondary" data-lots-step="-1" aria-label="One lot fewer">−</button><input data-order-lots type="number" min="1" max="${cap}" value="1" inputmode="numeric"><button type="button" class="secondary" data-lots-step="1" aria-label="One lot more">+</button></span></label>
      <p data-order-summary></p>
      <div class="order-every" role="group" aria-label="Every"><button type="button" class="secondary" data-every="1" aria-pressed="true">Day</button><button type="button" class="secondary" data-every="2" aria-pressed="false">2 days</button></div>
      <p>From your storehouses (${shed} ${escapeHtml(name)} there now)</p>
      <p data-order-error class="warn" role="status" aria-live="polite"></p>
      <button type="submit" class="primary" data-order-save>Save</button>
      <button type="button" class="secondary" data-order-cancel-form>Cancel</button>`;
    tile.append(work);
    const input = work.querySelector('[data-order-lots]');
    let every = 1;
    const lots = () => Number(input.value);
    const summary = () => {
      const n = lots();
      work.querySelector('[data-order-summary]').textContent = Number.isInteger(n) && n >= 1 && n <= cap
        ? `= ${n * p.lot} ${name}, ${n * p.coins} coin${n * p.coins === 1 ? '' : 's'}`
        : `Choose 1 to ${cap} lots.`;
    };
    input.addEventListener('input', summary);
    work.querySelectorAll('[data-lots-step]').forEach((b) => b.addEventListener('click', () => {
      input.value = String(Math.min(cap, Math.max(1, (lots() || 1) + Number(b.dataset.lotsStep))));
      summary();
    }));
    work.querySelectorAll('[data-every]').forEach((b) => b.addEventListener('click', () => {
      every = Number(b.dataset.every);
      work.querySelectorAll('[data-every]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    }));
    work.querySelector('[data-order-cancel-form]').addEventListener('click', () => work.remove());
    work.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = d.addSellOrder(market.id, t.id, id, lots(), every);
      if (!res.ok) { work.querySelector('[data-order-error]').textContent = res.reason; return; }
      this.game.editedAt = Date.now();
      this.bus.emit('toast', { kind: 'challenge', title: `Order set: ${res.order.lots * p.lot} ${name} ${every === 1 ? 'every day' : 'every 2 days'}`, body: `To ${t.name}, from your storehouses.` });
      this.showTrader(person);
    });
    summary();
    input.focus();
  }

  /** The Make buttons in `root`: craft where you stand, say how it went, redraw. */
  wireCraft(root, rerender) {
    const d = this.duilt;
    root.querySelectorAll('[data-craft]').forEach((b) =>
      b.addEventListener('click', () => {
        if (this.duilt !== d || !b.isConnected) return;
        const recipe = RECIPES.find(r => r.id === b.dataset.craft);
        const finish = (times) => {
          if (this.duilt !== d || !b.isConnected) return;
          const pos = this.game.player?.position;
          const res = d.crafting.craft(b.dataset.craft, times,
            { near: pos, atStations: d.stationsNear(pos) });
          if (!res.started) {
            this.bus.emit('toast', res.ok
              ? { kind: 'challenge', title: `Made ${res.made} ${res.name.toLowerCase()}` }
              : { kind: 'xp', title: 'Cannot make that', body: res.reason });
          }
          rerender();
        };
        if (!recipe?.steps || recipe.study) return finish(Number(b.dataset.times));
        // Prepare a batch without spending it. Recheck the live inventory and
        // station on every action, and pay only when the final step succeeds.
        const tile = b.closest('.recipe-tile');
        root.querySelectorAll('.craft-work').forEach(work => work.remove());
        const work = document.createElement('div');
        work.className = 'craft-work';
        const pos = this.game.player?.position;
        const current = d.crafting.availableRecipe(recipe.id, d.sandbox ? FINAL_AGE : d.age, { near: pos, atStations: d.stationsNear(pos) });
        if (!current?.ok) {
          this.bus.emit('toast', { kind: 'xp', title: 'Cannot make that', body: current?.reason ?? 'This recipe is no longer available.' });
          return rerender();
        }
        const cap = Math.max(1, current?.maxBatch ?? 1);
        work.innerHTML = '<label>Batches <input data-work-count type="number" min="1" max="' + cap + '" value="' + Math.min(cap, Number(b.dataset.times)) + '" inputmode="numeric"></label><p data-work-summary></p><p data-work-status role="status" aria-live="polite"></p><button class="secondary" data-work-next></button><button class="secondary" data-work-cancel>Cancel</button>';
        tile.append(work);
        let step = 0, done = false, batches = null;
        const count = work.querySelector('[data-work-count]');
        const next = work.querySelector('[data-work-next]');
        const status = work.querySelector('[data-work-status]');
        const show = () => { status.textContent = `Step ${step + 1} of ${recipe.steps.length} · ${recipe.steps[step]}`; next.textContent = recipe.steps[step]; };
        const summary = () => {
          const times = Number(count.value);
          work.querySelector('[data-work-summary]').textContent = Number.isSafeInteger(times) && times >= 1 && times <= cap
            ? `Makes ${recipe.output.count * times} ${itemName(recipe.output.id)} · Uses ` + Object.entries(recipe.inputs).map(([id, n]) => `${n * times} ${itemName(id)}`).join(', ') + '. Paid on the last step.'
            : `Choose 1 to ${cap} whole batches.`;
        };
        count.addEventListener('input', summary);
        work.querySelector('[data-work-cancel]').addEventListener('click', () => { done = true; work.remove(); b.focus(); });
        next.addEventListener('click', () => {
          if (done || !work.isConnected || this.duilt !== d) return;
          const times = Number(count.value);
          if (!Number.isSafeInteger(times) || times < 1 || times > cap) { status.textContent = 'Choose 1 to ' + cap + ' whole batches.'; return; }
          if (batches !== null && times !== batches) { status.textContent = 'Batch changed — cancel and start again.'; return; }
          const position = this.game.player?.position;
          const live = d.crafting.availableRecipe(recipe.id, d.sandbox ? FINAL_AGE : d.age, { near: position, atStations: d.stationsNear(position) });
          if (!live?.ok || times > live.maxBatch) { status.textContent = live?.reason ?? 'Materials changed — choose a smaller batch.'; return; }
          batches = times;
          count.disabled = true;
          if (++step === recipe.steps.length) { done = true; return finish(times); }
          show();
        });
        summary();
        show();
        next.focus();
      }));
  }

  /**
   * What a station makes, in its own popup (batch: "the pop up should have
   * the list of things that can be crafted there, let's keep the craft
   * nearby functionality cause I love it"). The bench still lists them all;
   * this is the same recipes, with the building you are standing at.
   */
  stationRecipesHtml(spec, structure = null) {
    const d = this.duilt;
    if (!d || !spec?.station) return '';
    // CRAFT3D-3: the foundry melts in a crucible placed inside it.
    if (spec.station === 'foundry') return '';
    const near = this.game.player?.position;
    // IMP-15: a foundry's transformations go through its spots.
    const spots = structure && structure.valid ? this.spotHtml(`s:${structure.id}`, spec.station) : '';
    const recipes = d.crafting.available(d.age, { station: spec.station, near, atStations: d.stationsNear(near) })
      .filter((r) => !(spots && usesSpots(r)));
    if (spots && !recipes.length) return spots;
    const study = spec.station === 'university' || spec.station === 'armoury';
    const body = recipes.length
      ? `<div class="recipe-grid">${this.recipeGridHtml(recipes)}</div>`
      : `<p class="dim">Nothing to ${study ? 'research' : 'make'} here yet. More comes next age.</p>`;
    // PLAY-12: the Armoury lists what it has learnt above its research.
    const learnt = spec.station === 'armoury' ? learntNames(d.research) : [];
    const learntLine = spec.station === 'armoury'
      ? `<p class="building-line armoury-learnt">${learnt.length ? `Learnt: ${escapeHtml(learnt.join(', '))}` : 'Nothing learnt yet.'}</p>` : '';
    return `${spots}<div class="building-sec building-make"><h4>${study ? 'Research' : 'Make here'}</h4>${learntLine}${body}</div>`;
  }

  /**
   * IMP-15: a station's spots, shaped like the barracks: what is in it and
   * what has come out, the one in work with its bar and time left, and a
   * button for each thing it turns one item into. Tapping one puts in as
   * many as your bag pays for (up to MAX_BATCHES); they come out one at a
   * time while you do other things. Empty when the station has none.
   */
  spotHtml(key, station) {
    const d = this.duilt, w = d?.stationWork;
    if (!w) return '';
    const age = d.sandbox ? FINAL_AGE : d.age;
    const recipes = StationWork.recipesAt(station).filter((r) => r.age <= age && !d.crafting.hidden?.(r) && !d.crafting.locked?.(r));
    if (!recipes.length) return '';
    const s = w.spot(key), r = s ? RECIPES_BY_ID.get(s.recipeId) : null;
    const pct = s?.batches ? Math.round(s.progress * 100) : 0;
    const now = !s ? '<p class="dim">Put something in: it comes out in its new form, one at a time, while you do other things.</p>' : `
        <div class="spot-row">
          <span class="spot-slot" data-spot-in>${s.batches ? Object.entries(r.inputs).map(([id, n]) => itemChip(id, n * s.batches)).join('') : '<span class="dim">Empty</span>'}</span>
          <span class="spot-arrow" aria-hidden="true">→</span>
          <span class="spot-slot" data-spot-out>${s.out ? itemChip(r.output.id, s.out) : '<span class="dim">Nothing yet</span>'}</span>
        </div>
        ${s.batches ? `<div class="train-queue"><div class="train-row now">
          <span class="train-name">${escapeHtml(itemName(r.output.id))}</span>
          <span class="train-when" data-spot-left>${w.secondsLeft(key)} s left</span>
          <div class="research-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i data-spot-bar style="width:${pct}%"></i></div>
        </div></div>` : ''}
        <div class="building-inline">
          ${s.out ? `<button class="primary" data-spot-take>Take ${s.out} ${escapeHtml(itemName(r.output.id).toLowerCase())}</button>` : ''}
          ${s.batches ? '<button class="secondary" data-spot-back>Take back what is waiting</button>' : ''}
        </div>`;
    const inv = d.inventory;
    const tiles = recipes.map((x) => {
      const busy = s && s.recipeId !== x.id && (s.batches || s.out);
      const tools = inv?.endless ? [] : missingToolIds(inv, x);
      const short = inv?.endless ? [] : Object.entries(x.inputs).filter(([id, n]) => inv.countOf(id) < n).map(([id, n]) => `${n - inv.countOf(id)} ${itemName(id).toLowerCase()}`);
      const can = !busy && !tools.length && !short.length;
      const takes = Object.entries(x.inputs).map(([id, n]) => itemChip(id, n)).join('');
      const why = busy ? 'Take out what is in it first' : tools.length ? toolRefusal(tools, itemName) : short.length ? `Needs ${short.join(', ')}` : '';
      return `<button class="train-unit${can ? '' : ' cant'}" data-spot-put="${escapeAttr(x.id)}" ${can ? '' : 'aria-disabled="true"'}>
        <strong>${escapeHtml(itemName(x.output.id))}${x.output.count > 1 ? ` ×${x.output.count}` : ''}</strong>
        <span class="recipe-cost">${takes}</span><span>${batchSeconds(x)} s each</span>
        ${why ? `<span class="short">${escapeHtml(why)}</span>` : ''}
      </button>`;
    }).join('');
    return `
      <div class="building-sec station-spot" data-spot="${escapeAttr(key)}">
        <h4>At work</h4>
        ${now}
        <h4>Put in</h4>
        <p class="dim">Tap one to put in as many as your bag holds for it.</p>
        <div class="spot-put">${tiles}</div>
      </div>`;
  }

  /** The spot's buttons, and its bar kept moving while `panel` is open. */
  wireSpot(root, key, rerender, panel) {
    const d = this.duilt, w = d?.stationWork;
    if (!w) return;
    const say = (title) => this.bus.emit('toast', { kind: 'xp', title });
    root.querySelectorAll('[data-spot-put]').forEach((b) => b.addEventListener('click', () => {
      const r = w.put(key, b.dataset.spotPut, 64);
      if (!r.ok) say(r.reason); else this.renderBag?.();
      rerender();
    }));
    root.querySelector('[data-spot-take]')?.addEventListener('click', () => {
      const moved = w.take(key);
      if (!moved) say('Your bag is full');
      this.renderBag?.(); rerender();
    });
    root.querySelector('[data-spot-back]')?.addEventListener('click', () => { w.takeBack(key); this.renderBag?.(); rerender(); });
    clearInterval(this.spotTimer);
    const shape = () => { const s = w.spot(key); return s ? `${s.batches}/${s.out}` : ''; };
    const was = shape();
    this.spotTimer = setInterval(() => {
      if (!this.panels.isOpen(panel) || !root.isConnected) { clearInterval(this.spotTimer); return; }
      if (shape() !== was) { clearInterval(this.spotTimer); rerender(); return; }
      const s = w.spot(key);
      const bar = root.querySelector('[data-spot-bar]'), left = root.querySelector('[data-spot-left]');
      if (bar && s) bar.style.width = `${Math.round(s.progress * 100)}%`;
      if (left) left.textContent = `${w.secondsLeft(key)} s left`;
    }, 500);
  }

  // ---- skills ----

  /** The skills row at the top of the bag: each skill's icon and level. Not in a sandbox, which has none. */
  renderBagSkills() {
    const row = this.q('#bag-skills');
    const d = this.duilt;
    if (!row) return;
    row.hidden = !d || d.sandbox;
    if (row.hidden) return;
    row.innerHTML = d.skills.summary().map((s) => `<span class="bag-skill" title="${escapeAttr(s.name)}">${s.icon}<b>${s.level}</b><em>${s.name}</em></span>`).join('');
    if (!row.dataset.bound) {
      row.dataset.bound = '1';
      row.addEventListener('click', () => this.openPanel('panel-skills'));
    }
  }

  renderSkills() {
    const d = this.duilt;
    if (!d) return this.noWorld('#skills-list');
    // Research (backlog batch 2): what a university has taught you besides the skills.
    const learnt = d.research?.engineering;
    const research = `
      <div class="skill-row research">
        <div class="skill-head"><span class="skill-icon">🎓</span><strong>Studying</strong></div>
        <div class="skill-governs">At a University you can study each skill up a level, and learn engineering.</div>
        <div class="skill-effect">${learnt ? 'Engineering learnt — you can raise an Engineering Centre' : 'Engineering not learnt yet'}</div>
      </div>`;
    this.q('#skills-list').innerHTML = research + d.skills.summary().map((s) => `
      <div class="skill-row">
        <div class="skill-head">
          <span class="skill-icon">${s.icon}</span>
          <strong>${s.name}</strong>
          <span class="skill-level">${s.level} / ${s.maxLevel}</span>
        </div>
        <div class="skill-governs">${s.governs}</div>
        <div class="skill-track"><div class="skill-fill" style="width:${Math.round(s.ratio * 100)}%"></div></div>
        <div class="skill-effect">${s.level > 0 ? s.effect : 'Not started'}${s.next ? ` · next at ${s.next}` : ''}</div>
      </div>
    `).join('');
  }
}

/**
 * Whether every word of a search turns up somewhere in `fields` — any order,
 * any case, part of a word will do ("sto ax" finds the Stone Axe). An empty
 * search matches everything.
 */
export function matchesSearch(query, fields) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fields.filter(Boolean).join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
}
