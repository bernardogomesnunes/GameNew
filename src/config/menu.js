/**
 * The in-game menu, as a set of places rather than one long scroll.
 *
 * It had grown into a single column holding a name field, three graphics
 * controls, three file buttons and three actions, all stacked with nothing
 * between them but a label. On a phone that is a page you scroll through
 * looking for the thing you came for — and the one thing people came for most
 * often, their achievements, was not in it at all: it had its own button
 * taking up space on a screen that has very little to spare.
 *
 * So the menu is an index. Cards, one per thing you might have come to do,
 * and tapping one takes you there. Three of them open in place because they
 * are small — the world's name, the graphics, the files; Profile has a panel
 * of its own and opens that.
 *
 * The goals are not in here. They are what teaches the game, so they belong
 * with the controls — beside Roof in the tray — rather than behind Settings,
 * which is where you go between builds rather than during one.
 *
 * How to read one:
 *
 *   id     what the section's element is called
 *   name   the card's heading
 *   icon   from ui/icons.js
 *   blurb  one line saying what is in there, so the card is a signpost
 *   opens  an existing panel id, for sections that already have somewhere
 *          to live. Without it, the section renders inside the menu.
 *   asks   a card over the menu, neither a panel nor a section: 'problem'.
 *   needs  'cloud' — only shown when cloud sync is configured for this build
 *          'server' — not on a games site, which allows no other servers
 *   dev    folded away behind one switch. Nothing is marked this way now —
 *          Graphics and Files were, and they are things people go to the
 *          settings for. The switch stays for whatever earns it next.
 */

export const MENU = [
  // Asked for directly: "a Notification Centre to show game notifications
  // per world. Accessed via menu". First, because it's the one you come back
  // to after a message slid away before you'd read it.
  {
    id: 'menu-notices',
    name: 'Notifications',
    icon: 'bell',
    blurb: 'Every message this world has shown you, newest first.',
  },
  {
    id: 'menu-world',
    name: 'World details',
    icon: 'home',
    blurb: 'What this world is called.',
  },
  {
    id: 'menu-graphics',
    name: 'Graphics',
    icon: 'sliders',
    blurb: 'Resolution, view distance and smooth edges — turn these down if it stutters.',
  },
  {
    id: 'menu-controls',
    name: 'Controls & sound',
    icon: 'sliders',
    blurb: 'Buttons and keys, field of view, look speed and volume.',
  },
  // LAUNCH-43.
  {
    id: 'menu-reading',
    name: 'Reading & colours',
    icon: 'text',
    blurb: 'Bigger text, and colours that work with colour blindness.',
  },
  // For the closed test: the player's own words, with Age, device and version (net/problem.js).
  {
    id: 'menu-problem',
    name: 'Report a problem',
    icon: 'flag',
    blurb: 'Tell us what went wrong.',
    asks: 'problem',
    needs: 'server',
  },
  // PLAY-3 (owner, 22 November): Files (export and import) left Settings.
  {
    id: 'menu-profile',
    name: 'Profile',
    icon: 'person',
    blurb: 'Your account, and the worlds kept on it.',
    opens: 'panel-account',
    needs: 'cloud',
  },
  // The look-and-sound revamp's test bench (docs/history/plan-look-and-sound.md,
  // section 1): a world laid out for looking at, and the camera spots the
  // before-and-after pictures are taken from. A workshop tool, so behind the switch.
  {
    id: 'menu-showcase',
    name: 'Showcase',
    icon: 'map',
    // IMP-8 ("What the hell is the showcase? It broke my game"): said plainly,
    // with what opening it does to the world you're in.
    blurb: 'A test world for checking how the game looks. Heavy; leaves your world (saved first).',
    dev: true,
  },
];

export const MENU_BY_ID = new Map(MENU.map((m) => [m.id, m]));

/**
 * The sections this build offers.
 *
 * `dev` ones are out unless asked for. They are the workshop end of the menu —
 * the render settings and the file import — and they were sitting in front of
 * the things a player opens the menu to do.
 */
export function menuFor({ cloud = false, dev = false, server = true } = {}) {
  return MENU.filter((m) => (m.needs !== 'cloud' || cloud) && (m.needs !== 'server' || server) && (!m.dev || dev));
}

/** Whether anything is hidden behind the switch at all. */
export const HAS_DEV_SECTIONS = MENU.some((m) => m.dev);

/** The switch itself is for a dev build, or a live page opened with `?workshop`. Players never see it. */
export function workshopAllowed(search = globalThis.location?.search ?? '') {
  return HAS_DEV_SECTIONS && (!!import.meta.env?.DEV || new URLSearchParams(search).has('workshop'));
}

/** Sections that render inside the menu rather than opening a panel. */
export function inlineSections() {
  return MENU.filter((m) => !m.opens && !m.asks);
}
