/**
 * The same line, in the words a phone needs.
 *
 * Hints were written for a mouse: "Place on it to ride" is right click, "hit
 * to pick up" is left click. On a phone a tap does Place's job and holding the
 * picture does Break's (Game.tapAction), and there is no button with either
 * name on it, so those lines named controls that are not there.
 *
 * Only the control words change. "Place it inside one" is what you do with a
 * thing and stays as it is.
 */
const RULES = [
  [/\bPlace on it\b/g, 'tap it'],
  [/\bPlace on the\b/g, 'tap the'],
  [/\bPlace to\b/g, 'tap to'],
  [/\band Place(?=[:.])/g, 'and tap it'],
  [/\bPlace puts\b/g, 'a tap puts'],
  [/\bpress (?:Break|Place)\b/g, 'tap'],
  [/\bhit to (?=pick up|take)/g, 'hold to '],
  [/\bHit it to pick\b/g, 'Hold it to pick'],
  [/\bBreak with the wand on\b/g, 'hold the wand on'],
];

export function touchWords(text) {
  if (typeof text !== 'string') return text;
  return RULES.reduce((line, [from, to]) => line.replace(from, (found, at) => {
    // It still starts with a capital where it starts a sentence.
    const first = at === 0 || /[.!?]\s+$/.test(line.slice(0, at));
    return first ? to[0].toUpperCase() + to.slice(1) : to;
  }), text);
}
