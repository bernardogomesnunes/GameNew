/** A text's short name in the word files: 32 bits of FNV-1a. The build checks that no two are the same. */
export function textKey(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
