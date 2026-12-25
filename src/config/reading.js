/**
 * LAUNCH-43: how easy the game is to read. Kept with the controls, so both
 * choices belong to the device and stay between worlds.
 *
 *   text     'normal' | 'large' | 'largest'. Sets --ts on the page, which every
 *            font size of 20px or less is multiplied by (scripts/textScale.js
 *            writes that into the styles as they are built).
 *   colours  'normal' | 'safe'. 'safe' draws yes in blue and no in orange, a
 *            pair that red-green and blue-yellow colour blindness both keep
 *            apart, and marks the no with a stripe or a sign as well.
 */
export const TEXT_SIZES = [
  { id: 'normal', name: 'Normal', scale: 1 },
  { id: 'large', name: 'Large', scale: 1.15 },
  { id: 'largest', name: 'Largest', scale: 1.3 },
];
export const COLOUR_SETS = [
  { id: 'normal', name: 'Normal' },
  { id: 'safe', name: 'Colour-blind safe' },
];

export const textScale = (id) => (TEXT_SIZES.find((t) => t.id === id) ?? TEXT_SIZES[0]).scale;

// What is painted in the world, where a stylesheet cannot reach.
const NORMAL = {
  ghostYes: 0x4ddbc4, ghostNo: 0xe0554f,
  aimYes: 0xfff1c9, aimMark: 0xffb35c, aimNo: 0xff7a6b, ready: 0x58c05a,
};
const SAFE = {
  ghostYes: 0x3aa0ff, ghostNo: 0xff8a1f, aimYes: 0xd6ecff, aimMark: 0x3aa0ff, aimNo: 0xff8a1f, ready: 0x3aa0ff,
};
let safe = false;

export const isSafe = () => safe;
/** The colours in use now. Read it each time; the setting can change mid-game. */
export const signals = () => (safe ? SAFE : NORMAL);

/** Puts both choices on the page. */
export function applyReading(controls, doc = globalThis.document) {
  safe = controls?.colours === 'safe';
  if (!doc?.documentElement) return;
  doc.documentElement.style.setProperty('--ts', String(textScale(controls?.text)));
  doc.body.classList.toggle('colours-safe', safe);
  doc.body.classList.toggle('text-big', textScale(controls?.text) > 1);
}
