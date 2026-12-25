/**
 * LAUNCH-43: lets the player choose the text size. Every `font-size: Npx` of
 * 20px or less, and the size inside `font:`, becomes calc(Npx * var(--ts, 1))
 * as the styles are built. styles.css keeps its plain numbers, and a new rule
 * needs nothing special. Larger sizes are titles and stay put.
 */
const BIGGEST = 20;
const scaled = (n) => `calc(${n}px * var(--ts, 1))`;

export function scaleText(prop, value) {
  if (value.includes('--ts')) return value;
  if (prop === 'font-size') return value.replace(/^(\d+(?:\.\d+)?)px/, (all, n) => (Number(n) <= BIGGEST ? scaled(n) : all));
  if (prop === 'font') return value.replace(/(^|\s)(\d+(?:\.\d+)?)px(?=[\s/])/, (all, gap, n) => (Number(n) <= BIGGEST ? `${gap}${scaled(n)}` : all));
  return value;
}

export function textScalePlugin() {
  return {
    postcssPlugin: 'text-scale',
    Declaration(decl) {
      const next = scaleText(decl.prop, decl.value);
      if (next !== decl.value) decl.value = next;
    },
  };
}
textScalePlugin.postcss = true;
