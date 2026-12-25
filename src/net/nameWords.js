/**
 * LAUNCH-19: names nobody may take. The game checks this list before a claim;
 * migrations/0011_player_name_words.sql holds the same two lists for the
 * database, and tests/player-name.test.mjs checks that they match.
 *
 * ANYWHERE is refused inside any word. WHOLE is refused only as a word of its
 * own, because it also sits inside ordinary names (Cassandra, Dickens).
 */
export const ANYWHERE = ['nigger', 'nigga', 'faggot', 'fuck', 'cunt', 'bitch', 'whore', 'pussy', 'porn', 'rapist', 'hitler', 'nazi', 'pedophile', 'kike', 'tranny', 'retard', 'asshole', 'shithead', 'bullshit', 'motherf', 'caralho', 'paneleiro', 'cabrao', 'viado', 'buceta'];
export const WHOLE = ['ass', 'cock', 'dick', 'shit', 'cum', 'tits', 'slut', 'fag', 'rape', 'sex', 'spic', 'chink', 'coon', 'pedo', 'penis', 'vagina', 'anal', 'merda', 'foda', 'puta', 'cona', 'cu', 'admin', 'administrator', 'moderator', 'mod', 'staff', 'support', 'system', 'official', 'duilt'];

const LETTERS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };

/** Digits that stand for letters turned back into them: "sh1t" is "shit". */
const plain = (text) => String(text ?? '').toLowerCase().replace(/[0134578]/g, (c) => LETTERS[c]);

/** True when `name` holds a refused word, spelled with digits, gaps or stretched letters too. */
export function isBlockedName(name) {
  const text = plain(name);
  const words = text.split(/[^a-z]+/).filter(Boolean);
  const joined = words.join('');
  const squeezed = joined.replace(/(.)\1+/g, '$1');
  if (ANYWHERE.some((w) => joined.includes(w) || squeezed.includes(w))) return true;
  // One letter at a time ("s h i t") counts as one word.
  const spelled = words.length > 1 && words.every((w) => w.length === 1) ? [joined] : [];
  return [...words, ...spelled].some((w) => WHOLE.includes(w));
}
