/**
 * Tools a recipe asks for by kind rather than by one item (TOOL-1).
 * Recipe `tools` entries are item ids, except a kind named here: 'hammer'
 * is met by an iron or a stone hammer, the iron one preferred.
 * The forge and the Joinery Bench need a hammer; the Mason's Bench needs
 * the carpentry chisel (an item id, made by hand at Age 1).
 */
export const TOOL_KINDS = { hammer: ['hammer_iron', 'hammer_stone'] };

/** What a refusal says for a missing tool: its name and how to get one. */
const HINTS = {
  hammer: { name: 'Hammer', article: 'a hammer', make: 'Make a Stone Hammer by hand.' },
  carpentry_chisel: { name: 'Chisel', article: 'a Chisel', make: 'Make a Chisel by hand.' },
};

/** The item ids that meet a `tools` entry, best first. */
export const toolIds = (id) => TOOL_KINDS[id] ?? [id];

/** Whether the bag holds a tool that meets `id`. */
export const hasTool = (inv, id) => toolIds(id).some((t) => inv.countOf(t) >= 1);

/** The best tool in the bag that meets `id`, as an item id, or null. */
export const bestTool = (inv, id) => toolIds(id).find((t) => inv.countOf(t) >= 1) ?? null;

/** The `tools` entries of a recipe that the bag cannot meet. */
export const missingToolIds = (inv, recipe) => (recipe.tools ?? []).filter((id) => !hasTool(inv, id));

/** A tool's name for lists: 'Hammer', 'Chisel', or the item's own. */
export const toolName = (id, nameOf) => HINTS[id]?.name ?? nameOf(id);

/**
 * The words for tools a bag lacks. A tool with a hint says what to make;
 * the rest keep the older "Keep X in your bag". `period` ends each sentence.
 */
export function toolRefusal(missing, nameOf, period = false) {
  const end = period ? '.' : '';
  const plain = missing.filter((id) => !HINTS[id]);
  const out = [];
  if (plain.length) out.push(`Keep ${plain.map(nameOf).join(', ')} in your bag${end}`);
  for (const id of missing) if (HINTS[id]) out.push(`Needs ${HINTS[id].article} in your bag. ${HINTS[id].make}`);
  return out.join(' ');
}

/** Hammer speed: an iron hammer shortens a stroke to 0.7. */
export const HAMMER_SPEED = { hammer_iron: 0.7, hammer_stone: 1 };
