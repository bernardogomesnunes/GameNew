/**
 * The same objects with the same keys in the same order, those they lack set to undefined.
 *
 * Making land asks these for every column. A browser compiles that code for the exact
 * shapes it has met, and drops back to slow code at a new one: with a shape for each
 * biome, that was 11 functions the first time you walked into a new biome, in the middle
 * of a frame. The second round gives the first ones the shape the last ones settled on.
 */
export function alike(list, keys = [...new Set(list.flatMap((o) => (o ? Object.keys(o) : [])))]) {
  for (const o of list) for (const k of Object.keys(o ?? {})) if (!keys.includes(k)) throw new Error(`alike: no place for "${k}"`);
  let out = list;
  for (let round = 0; round < 2; round++) out = list.map((o) => { if (!o) return o; const c = {}; for (const k of keys) c[k] = o[k]; return c; });
  return out;
}

/** What a kind of tree can say of itself, in config/biomes.js and config/wildWoods.js alike. */
const TREE = ['chance', 'share', 'form', 'trunk', 'canopy', 'wood', 'leaves', 'giants', 'kinds', 'amber'];
const PLANT = ['block', 'on', 'base', 'patch', 'dense'];

/** A list of biomes, or of what grows in them, with everything they hold alike too. */
export function alikeBiomes(list) {
  const out = list.map((b) => ({ ...b }));
  const each = (of, name, keys) => {
    const flat = alike(of.flatMap((o) => o?.[name] ?? []), keys);
    let n = 0;
    for (const o of of) if (o?.[name]) o[name] = o[name].map(() => flat[n++]);
  };
  const whole = (name, keys) => alike(out.map((b) => b[name]), keys).forEach((v, i) => { if (v) out[i][name] = v; });
  whole('trees', TREE);
  each(out.map((b) => b.trees), 'kinds', TREE);
  each(out, 'plants', PLANT);
  for (const name of ['scatter', 'patches', 'ores']) each(out, name);
  for (const name of ['surface', 'niche', 'fallenLogs']) whole(name);
  return alike(out);
}
