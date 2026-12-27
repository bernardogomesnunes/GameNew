/**
 * Finds the texts a player reads in a source file, and swaps them for
 * `__t("text", ...)` when the build knows them in another language (LAUNCH-45).
 * The code keeps its plain English: `Needs ${n} planks` is one text,
 * "Needs {0} planks".
 *
 * A template with tags in it is cut at the tags. Each run of words between
 * two tags is a text, and so is a title, aria-label, placeholder or alt.
 */
import { parseAst } from 'vite';

const WORDS = /\p{L}{2,}/u;
const HOLE = '\u0001';   // where an expression stands in a template
const ATTR = /\b(?:title|aria-label|placeholder|alt|data-tip)="([^"]*)"/g;

/** Is this string something people read? Ids, colours, classes and code are not. */
export function isText(s) {
  const t = s.trim();
  if (!WORDS.test(t.replaceAll(HOLE, ' '))) return false;
  if (/[{};]\s*[\w-]+:|::|=>|^\W*(rgba?|hsla?|url|calc|translate|scale|var)\(|^[.#[]/.test(t)) return false;
  if (/^[\p{Lu}\d\u0001]/u.test(t)) return !/^[A-Z][a-z]+[A-Z]\w*$|^[A-Z0-9_]{3,}$|^[A-Z]\w*[:/.]\w|^(Key|Digit|Arrow)[A-Z]/.test(t) && !(t.startsWith(HOLE) && /^[\u0001\w:,.#/-]*$/.test(t));
  return /\p{L}{2,}\s+[\p{L}\u0001]/u.test(t) && !/^[\w-]+-[\w-]+(\s|$)|=/.test(t);
}

const NOT_SHOWN = new Set(['includes', 'startsWith', 'endsWith', 'indexOf', 'querySelector', 'querySelectorAll', 'closest', 'matches', 'getElementById', 'addEventListener', 'getItem', 'setItem', 'has']);
const LOGIC = (node, parent, key) => (parent.type === 'BinaryExpression' && /^([!=]==?|in)$/.test(parent.operator))
  || (parent.type === 'SwitchCase' && key === 'test') || (parent.type === 'Property' && key === 'key') || parent.type === 'MemberExpression' || parent.type === 'ExpressionStatement'
  || (parent.type === 'CallExpression' && key === 'arguments' && NOT_SHOWN.has(parent.callee.property?.name));

/** Where a short word can stand and be read: a choice in a sentence, or what joins a list. */
const READ = (node, parent) => /^(Conditional|Logical)Expression$|^TemplateLiteral$/.test(parent.type)
  || (parent.type === 'Property' && !/^(kind|id|type|key|station)$/.test(parent.key.name))
  || (parent.type === 'CallExpression' && /^(join|replace)$/.test(parent.callee.property?.name));

const raw = (code, q) => code.slice(q.start, q.end);
const cook = (s) => { try { return Function(`return \`${s.replaceAll('${', '\\${')}\``)(); } catch { return s; } };

/**
 * Every text of a file: { text, holes: [expression nodes], from, to, kind }.
 * `small` marks one that could as well be an id or a class ("world", " and ",
 * "a day"): it is swapped only in the files the word list names for it.
 */
export function scan(code) {
  const found = [], logic = [];
  /** A template's own characters, each expression one HOLE, and where each stands in the file. */
  const flat = (quasis) => {
    let s = ''; const at = [];
    quasis.forEach((q, i) => {
      const r = raw(code, q);
      for (let k = 0; k < r.length; k++) { s += r[k]; at.push(q.start + k); }
      if (i < quasis.length - 1) { s += HOLE; at.push(q.end); }
    });
    return { s, at, end: quasis.at(-1).end };
  };
  const add = (piece, from, to, holes, kind, quote, small = false) => {
    let n = 0;
    found.push({ kind, from, to, holes, quote, small, text: cook(piece).replaceAll(HOLE, () => `{${n++}}`) });
  };
  const cut = (s, at, end, holes, kind, quote) => {
    const holeNo = (i) => { let n = 0; for (let k = 0; k < i; k++) if (s[k] === HOLE) n++; return n; };
    const take = (i, j) => {
      while (i < j && /\s/.test(s[i])) i++;
      while (j > i && /\s/.test(s[j - 1])) j--;
      const piece = s.slice(i, j);
      if (!WORDS.test(piece.replace(/&\w+;/g, ' ').replaceAll(HOLE, ' '))) return;
      const h = holeNo(i), n = [...piece].filter((c) => c === HOLE).length;
      add(piece, at[i], j < s.length ? at[j] : end, holes.slice(h, h + n), kind, quote);
    };
    const tags = /<!--[\s\S]*?-->|<(style|svg)\b[\s\S]*?<\/\1>|<\/?[a-z][^>]*>/gi;
    let last = 0;
    // A piece that starts inside a tag: `" title="Close">Close</button>`.
    const close = s.indexOf('>'), open = s.indexOf('<');
    if (close >= 0 && (open < 0 || close < open) && !/[=]$/.test(s.slice(0, close))) last = close + 1;
    for (const m of s.matchAll(tags)) {
      if (m.index < last) continue;
      take(last, m.index);
      for (const a of m[0].matchAll(ATTR)) { const i = m.index + a.index + a[0].length - 1 - a[1].length; if (isText(a[1])) take(i, i + a[1].length); }
      last = m.index + m[0].length;
    }
    const tail = s.indexOf('<', last);
    take(last, tail < 0 ? s.length : tail);
  };
  const visit = (node, parent, key) => {
    if (/^(Import|ExportAll)/.test(node.type) && node.type !== 'ImportExpression') return;
    if (node.type === 'ImportExpression') return;
    if (node.type === 'Literal') {
      if (typeof node.value !== 'string') return;
      if (LOGIC(node, parent, key)) { if (isText(node.value)) logic.push(node.value); return; }
      if (/<\/?[a-z][^>]*>/i.test(node.value)) {
        const s = code.slice(node.start + 1, node.end - 1);
        cut(s, [...s].map((_, i) => node.start + 1 + i), node.end - 1, [], 'inquotes', code[node.start]);
      } else if (isText(node.value) || (/\p{L}/u.test(node.value) && READ(node, parent))) found.push({ kind: 'string', text: node.value, holes: [], from: node.start, to: node.end, small: !isText(node.value) });
      return;
    }
    if (node.type === 'TemplateLiteral') {
      const tag = parent.type === 'TaggedTemplateExpression' && key === 'quasi';
      const { s, at, end } = flat(node.quasis);
      if (/<\/?[a-z][^>]*>/i.test(s) || /<[a-z]+ /i.test(s)) cut(s, at, end, node.expressions, 'tags');
      else if (!tag && !LOGIC(node, parent, key) && /\p{L}/u.test(s)) add(s, node.start, node.end, node.expressions, 'template', undefined, !isText(s));
      for (const e of node.expressions) visit(e, node, 'expressions');
      return;
    }
    for (const k in node) {
      const v = node[k];
      if (Array.isArray(v)) { for (const c of v) if (c?.type) visit(c, node, k); } else if (v?.type) visit(v, node, k);
    }
  };
  visit(parseAst(code), { type: 'Root' }, null);
  return { found, logic };
}

const q = JSON.stringify;
/** The file with every text that `knows(text, small)` says yes to swapped. Null when it has none. */
export function swap(code, knows, importLine) {
  const edits = [];
  for (const f of scan(code).found) {
    const [, before, inside, after] = f.text.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const words = inside.replace(/\s+/g, ' ');
    if (!knows(words, f.small)) continue;
    const pad = (s) => (s ? `${q(s)}+` : ''), tail = after ? `+${q(after)}` : '';
    const open = `${pad(before)}__t(${q(words)}`, shut = `)${tail}`;
    // Inside a template the call stands in an expression; elsewhere it stands alone.
    if (f.kind === 'inquotes') { edits.push([f.from, f.to, `${f.quote}+${open}${shut}+${f.quote}`]); continue; }
    // Among tags the call stands in an expression of the template; elsewhere it stands alone.
    const [a, z] = f.kind === 'tags' ? ['${', '}'] : ['(', ')'];
    if (!f.holes.length) { edits.push([f.from, f.to, a + open + shut + z]); continue; }
    let from = f.from;
    f.holes.forEach((h, i) => { edits.push([from, h.start, `${i ? ')' : a + open},(`]); from = h.end; });
    edits.push([from, f.to, `)${shut}${z}`]);
  }
  if (!edits.length) return null;
  edits.sort((x, y) => x[0] - y[0]);
  let out = '', last = 0;
  for (const [from, to, text] of edits) {
    if (from < last) throw new Error(`Two texts overlap near: ${code.slice(from, from + 60)}`);
    out += code.slice(last, from) + text; last = to;
  }
  return `${out}${code.slice(last)}\n${importLine}\n`;
}
