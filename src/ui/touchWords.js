import { language } from '../lang.js';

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
const EN = [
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

/** The same rules for the Portuguese and Spanish lines of src/lang/words.tsv. */
const PT = [
  [/\b(?:usa )?Colocar (nel[ea]|na)\b/gi, 'toca $1'],
  [/\b(?:usa )?Colocar (?=para\b|outra vez\b)/gi, 'toca '],
  [/\busa Colocar(?=[:.])/gi, 'toca nele'],
  [/\bColocar põe\b/g, 'um toque põe'],
  [/\b(?:prime|carrega em) (?:Partir|Colocar)\b/gi, 'toca'],
  [/\bbate para (?=apanhar|tirar)/g, 'mantém premido para '],
  [/\bBate-lhe para\b/g, 'mantém premido para'],
  [/\bUsa Partir com a varinha\b/g, 'mantém a varinha'],
];
const ES = [
  [/\b(?:usa )?Colocar en él(?!\p{L})/giu, 'tócalo'],
  [/\b(?:usa )?Colocar en ella\b/gi, 'tócala'],
  [/\b(?:usa )?Colocar en (la)\b/gi, 'toca $1'],
  [/\b(?:usa )?Colocar (?=para\b|otra vez\b)/gi, 'toca '],
  [/\busa Colocar(?=[:.])/gi, 'tócalo'],
  [/\bColocar pone\b/g, 'un toque pone'],
  [/\bpulsa (?:Romper|Colocar)\b/gi, 'toca'],
  [/\bgolpea para (?=recoger|quitar)/g, 'mantén pulsado para '],
  [/\bGolpéal[oa] para\b/g, 'mantén pulsado para'],
  [/\bUsa Romper con la varita\b/g, 'mantén la varita'],
];
const RULES = { en: EN, pt: PT, es: ES };

export function touchWords(text, lang = language) {
  if (typeof text !== 'string') return text;
  return RULES[lang].reduce((line, [from, to]) => line.replace(from, (found, ...more) => {
    // It still starts with a capital where it starts a sentence.
    const at = more.find((x) => typeof x === 'number');
    const said = to.replace('$1', more[0]);
    const first = at === 0 || /[.!?]\s+$/.test(line.slice(0, at));
    return first ? said[0].toUpperCase() + said.slice(1) : said;
  }), text);
}
