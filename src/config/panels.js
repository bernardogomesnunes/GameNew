/**
 * Every panel in the game, declared once.
 *
 * A panel used to be spread over five places: the markup, the switch that
 * fills it in, the keyboard shortcut, the button that opens it, and whatever
 * list decided it counted as open. Adding one meant remembering all five, and
 * the parts that were forgotten were exactly the bugs — a panel that would not
 * close on Escape, a shortcut that fired while typing, one that opened a second
 * panel on top of the first.
 *
 * So a panel is an entry here, and the rest is derived. The same shape the
 * blocks, items, recipes and sites already use, for the same reason: the thing
 * you add is smaller than the thing you would have had to get right.
 *
 * How to read one:
 *
 *   id       the element id, which is also what open/close take
 *   title    the heading; titleId when something rewrites it at runtime
 *   sub      the line under it; subId when something rewrites it at runtime
 *   wide     for panels showing a grid rather than a column
 *   split    two columns side by side on a desktop — what's kept, and your
 *            bag — each scrolling on its own (styles.css, .panel-split)
 *   layer    which surface draws its body — 'main' or the Duilt overlay
 *   mode     where it exists: 'any' (everywhere), 'duilt' (needs the Duilt
 *            engine under it — both real Duilt and a free-build sandbox run
 *            on that now, see DuiltGame's own note on why), or 'survival'
 *            (Duilt's own survival loop specifically, which a sandbox has
 *            turned off — nothing left to craft or level up)
 *   key      the keyboard shortcut, as a KeyboardEvent.code
 *   label    what to call it on a button
 */

export const PANELS = [
  {
    id: 'panel-stats',
    title: 'Goals',
    subId: 'stats-sub',
    layer: 'main',
    mode: 'any',
    label: 'Stats',
    key: 'KeyG',
  },
  {
    id: 'panel-menu',
    // The button that opens it says Settings, so the heading does too.
    title: 'Settings',
    subId: 'menu-world-kind',
    layer: 'main',
    mode: 'any',
    label: 'Settings',
  },
  {
    id: 'panel-account',
    title: 'Sign in',
    titleId: 'account-title',
    sub: 'Sign in to keep your worlds and play them on any device.',
    subId: 'account-sub',
    layer: 'main',
    mode: 'any',
    label: 'Account',
  },
  {
    id: 'panel-templates',
    title: 'Designs',
    sub: 'Point at something you built, save it, then stamp it anywhere.',
    layer: 'main',
    mode: 'any',
    label: 'Designs',
  },
  {
    id: 'panel-roof',
    title: 'Roofs',
    sub: 'Pick a shape, point at your house, and it works out the slope.',
    layer: 'main',
    mode: 'any',
    label: 'Roof',
  },
  {
    id: 'panel-map',
    title: 'Map',
    subId: 'map-sub',
    wide: true,
    layer: 'main',
    mode: 'any',
    key: 'KeyM',
    label: 'Map',
  },
  {
    id: 'panel-clear',
    title: 'Clear',
    sub: 'Take a lot of blocks away at once. All of it goes in your bag.',
    layer: 'main',
    mode: 'any',
    label: 'Clear',
  },
  // ---- Duilt ----

  {
    id: 'panel-bag',
    title: 'Bag',
    sub: 'Tap an item to lift it, tap a slot to put it down. Press and hold a slot, then tap where it goes.',
    subId: 'bag-sub',
    wide: true,
    layer: 'duilt',
    mode: 'duilt',
    key: 'KeyI',
    label: 'Bag',
  },
  {
    id: 'panel-store',
    title: 'Storehouse',
    // A chest opens the same screen — see DuiltUI.renderStore.
    titleId: 'store-title',
    sub: 'Tap anything to move it between your bag and the shelves.',
    subId: 'store-sub',
    wide: true,
    split: true,
    layer: 'duilt',
    mode: 'duilt',
    label: 'Store',
    // No key: a storehouse is somewhere you walk to, so it opens by pointing
    // at it. A shortcut would mean reaching your shelves from the far side of
    // the map, which is the bag again under a different name.
  },
  {
    id: 'panel-stores',
    title: 'Every storehouse',
    sub: 'Everything on every shelf. Tap something to take a stack of it, or something in your bag to put it away.',
    subId: 'stores-sub',
    wide: true,
    split: true,
    layer: 'duilt',
    mode: 'duilt',
    label: 'Stores',
    // No key: it opens from a storage controller, or a town hall's panel —
    // the block is the thing you build to reach your stores from afar.
  },
  // PLAY-13: every villager's mood, job and what they need.
  {
    id: 'panel-town',
    title: 'Your people',
    subId: 'town-sub',
    layer: 'duilt',
    mode: 'duilt',
    label: 'Town',
  },
  {
    id: 'panel-claim',
    title: 'What is this?',
    sub: "Pick what this is. If something's missing, it tells you what.",
    layer: 'duilt',
    mode: 'duilt',
    key: 'KeyC',
    label: 'Claim',
    // Claiming needs to know what you are aiming at before the panel can say
    // anything, so the shortcut runs the game's own opener rather than just
    // showing the panel.
    prepare: 'claim',
  },
  {
    id: 'panel-buildings',
    title: 'Buildings',
    sub: 'Build it yourself and claim it, or place a ready-made one.',
    wide: true,
    layer: 'duilt',
    mode: 'duilt',
    key: 'KeyB',
    label: 'Build',
  },
  {
    id: 'panel-bench',
    title: 'Bench',
    // A placed station's own name goes up here (IMP-13) — see renderBench.
    titleId: 'bench-title',
    sub: 'Simple things by hand. Place a Workbench for the rest.',
    subId: 'bench-sub',
    wide: true,
    layer: 'duilt',
    mode: 'survival',
    key: 'KeyE',
    label: 'Bench',
  },
  {
    id: 'panel-building',
    title: 'This building',
    // The building's own name goes up here when it opens — see showBuilding.
    titleId: 'building-title',
    subId: 'building-sub',
    layer: 'duilt',
    mode: 'duilt',
    label: 'Building',
    // No key of its own: pointing at a building and asking "what is this?" is
    // the same question C already answers, so C answers it here too.
  },
  {
    id: 'panel-trade',
    title: 'Trader',
    subId: 'trade-sub',
    wide: true,
    layer: 'duilt',
    mode: 'duilt',
    label: 'Trader',
    // No key: you open a stall by pointing at whoever keeps it.
  },
  {
    // WIZ-3: opened by talking to the wizard, so it has no key.
    id: 'panel-wizard',
    title: 'The Wizard',
    subId: 'wizard-sub',
    layer: 'duilt',
    mode: 'duilt',
    label: 'Wizard',
  },
  {
    // UNDER-4: opened from the Mover itself, so it has no key.
    id: 'panel-mover',
    title: 'Mover',
    sub: 'Slides the block it faces and every block of the same kind joined to it, up to 12. A lever within 6 blocks switches it.',
    layer: 'duilt',
    mode: 'duilt',
    label: 'Mover',
  },
  {
    // AGE-6: opened from the Winch itself, so it has no key.
    id: 'panel-winch',
    title: 'Winch',
    sub: 'Digs a way down with rails in it, then winds your carts up.',
    layer: 'duilt',
    mode: 'duilt',
    label: 'Winch',
  },
  {
    // UNDER-7: opened from the drill itself, so it has no key.
    id: 'panel-drill',
    title: 'Mining Drill',
    sub: 'Digs a tunnel straight ahead and keeps what it digs.',
    layer: 'duilt',
    mode: 'duilt',
    label: 'Mining Drill',
  },
  {
    id: 'panel-finish',
    title: 'Finished',
    subId: 'finish-sub',
    layer: 'duilt',
    mode: 'duilt',
    label: 'Finished',
  },
  {
    id: 'panel-skills',
    title: 'Skills',
    sub: 'Skills go up as you play. Research them faster at a university.',
    layer: 'duilt',
    mode: 'survival',
    // A key of its own (backlog batch 2): on a computer there was no way in at all.
    key: 'KeyK',
    label: 'Skills',
  },
];

export const PANELS_BY_ID = new Map(PANELS.map((p) => [p.id, p]));

/** The panels one surface is responsible for drawing. */
export function panelsOn(layer) {
  return PANELS.filter((p) => p.layer === layer);
}

/** The panel a key opens, if any. One table, so no two can claim the same key. */
export function panelForKey(code) {
  return PANELS.find((p) => p.key === code) ?? null;
}
