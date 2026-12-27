import { readFileSync } from 'node:fs';
import { textKey } from '../../src/lang/key.js';

export const WORDS_FILE = new URL('../../src/lang/words.tsv', import.meta.url);
const plain = (cell) => cell.replaceAll('\\\\', '\\');

/** src/lang/words.tsv as { english, pt, es, where } rows. */
export function readWords(text = readFileSync(WORDS_FILE, 'utf8')) {
  return text.trimEnd().split('\n').slice(1).map((line, i) => {
    const cells = line.split('\t').map(plain);
    if (cells.length !== 4 || !cells[0] || !cells[1] || !cells[2]) throw new Error(`src/lang/words.tsv line ${i + 2}: English, Português, Español and Where are all needed`);
    return { english: cells[0], pt: cells[1], es: cells[2], where: cells[3] };
  });
}

/** Which texts of a file to swap. A row whose Where starts with "in " names the files a short word is swapped in. */
export function knownIn(rows) {
  const texts = new Set(), small = new Map();
  for (const r of rows) {
    if (r.where.startsWith('in ')) small.set(r.english, new Set(r.where.slice(3).split(' '))); else texts.add(r.english);
  }
  return (file) => (text, isSmall) => (!isSmall && texts.has(text)) || !!small.get(text)?.has(file);
}

/** One language's words by short name, as the game looks them up (src/lang.js). */
export function dictionary(rows, lang) {
  const out = {}, whose = new Map();
  for (const r of rows) {
    const key = textKey(r.english);
    if (whose.has(key)) throw new Error(`Two texts share a short name: "${whose.get(key)}" and "${r.english}"`);
    whose.set(key, r.english);
    out[key] = r[lang];
  }
  return out;
}
