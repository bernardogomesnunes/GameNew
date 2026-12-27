import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { swap } from './scan.mjs';
import { dictionary, readWords, WORDS_FILE } from './words.mjs';

const BOOT = new URL('../../src/lang/boot.js', import.meta.url);
const TITLE = 'Duilt: build a town in blocks', LOADING = 'Loading the game…', LABEL = 'Loading';

/**
 * LAUNCH-45: the game in English, Portuguese and Spanish, from one word list
 * (src/lang/words.tsv). Each text of that list found in the game's code
 * becomes a call to `t` (src/lang.js). A language's words are one file, asked
 * for only by players who use it. English players get nothing extra but the
 * small script that looks at which language to use.
 */
export function languages() {
  let made, base = '/';
  const make = () => {
    const rows = readWords(), files = {};
    const file = (name, code) => {
      const path = `${name}-${createHash('sha256').update(code).digest('hex').slice(0, 8)}.js`;
      files[path] = code;
      return path;
    };
    const names = Object.fromEntries(['pt', 'es'].map((l) => [l, file(l, `window.DUILT_WORDS=JSON.parse(${JSON.stringify(JSON.stringify(dictionary(rows, l)))});`)]));
    const say = (l) => (text) => (l === 'en' ? text : rows.find((r) => r.english === text)?.[l] ?? text);
    const start = Object.fromEntries(['en', 'pt', 'es'].map((l) => [l, { title: say(l)(TITLE), loading: say(l)(LOADING), label: say(l)(LABEL) }]));
    const boot = readFileSync(BOOT, 'utf8').replace(/^\s*\/\/.*\n/gm, '').replace('__FILES__', () => JSON.stringify(names)).replace('__START__', () => JSON.stringify(start));
    return { known: new Set(rows.map((r) => r.english)), files, boot: file('lang', boot) };
  };
  const now = () => (made ??= make());
  return {
    name: 'languages',
    enforce: 'pre',
    configResolved(config) { base = config.base; },
    transform(code, id) {
      const path = id.split('?')[0].replaceAll('\\', '/');
      if (!/\/src\/.+\.js$/.test(path) || path.includes('/node_modules/') || /\/src\/lang(\/|\.js$)/.test(path) || LEFT_OUT.test(path)) return null;
      const known = now().known;
      const out = swap(code, (text) => known.has(text), `import { __t } from ${JSON.stringify(fileURLToPath(new URL('../../src/lang.js', import.meta.url)))};`);
      // The lines stay where they were; the import is added after the last one.
      return out == null ? null : { code: out, map: null };
    },
    transformIndexHtml: () => [{ tag: 'script', attrs: { src: `${base}assets/${now().boot}` }, injectTo: 'head-prepend' }],
    generateBundle() {
      for (const [path, source] of Object.entries(now().files)) this.emitFile({ type: 'asset', fileName: `assets/${path}`, source });
    },
    configureServer(server) {
      server.watcher.add(fileURLToPath(WORDS_FILE));
      server.watcher.on('change', (path) => { if (path === fileURLToPath(WORDS_FILE)) made = null; });
      server.middlewares.use((req, res, next) => {
        const code = now().files[req.url.split('?')[0].slice(`${base}assets/`.length)];
        if (!code) return next();
        res.setHeader('Content-Type', 'text/javascript');
        res.end(code);
      });
    },
  };
}

/** Files with no words for players: tools, saved data, pictures, and what the workers draw with. */
const LEFT_OUT = /(WorldImportValidation|MetadataTypes|showcase|DebugOverlay|Diagnostics|LocalRivalAI|labDesigns|ChunkMesher|glyphs|textures|palette|icons|pixelIcons)\.js$|[wW]orker/;
