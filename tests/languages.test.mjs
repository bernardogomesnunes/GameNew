// The game in Portuguese and Spanish (LAUNCH-45): the word list is whole, the
// build step swaps texts and leaves ids alone, and the config lists come out
// the same but for what a player reads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dictionary, readWords } from '../scripts/lang/words.mjs';
import { languages } from '../scripts/lang/plugin.js';
import { several } from '../src/lang/plural.js';
import { t, LANGUAGES, chooseLanguage } from '../src/lang.js';
import { touchWords } from '../src/ui/touchWords.js';

const rows = readWords();
const LANGS = ['pt', 'es'];
const holes = (s) => new Set([...s.matchAll(/\{(\d)/g)].map((m) => m[1]));

test('every text has its Portuguese and its Spanish, once', () => {
  assert.ok(rows.length > 5000, `${rows.length} texts`);
  assert.equal(new Set(rows.map((r) => r.english)).size, rows.length, 'no text is listed twice');
  for (const l of LANGS) assert.equal(Object.keys(dictionary(rows, l)).length, rows.length); // throws on a shared short name
});

test('a translation asks for nothing the English does not have', () => {
  for (const r of rows) for (const l of LANGS) {
    const has = holes(r.english);
    for (const h of holes(r[l])) assert.ok(has.has(h), `${l}: "${r[l]}" asks for {${h}}, "${r.english}" has none`);
    for (const [, one] of r[l].matchAll(/\{\d:([^}]*)\}/g)) assert.equal(one.split('/').length, 2, `${l}: "${r[l]}": one form, a slash, the other`);
    assert.equal((r[l].match(/</g) ?? []).length, (r.english.match(/</g) ?? []).length, `${l}: the same tags in "${r[l].slice(0, 80)}"`);
  }
});

test('Portuguese from Portugal', () => {
  assert.deepEqual(LANGUAGES.map((l) => l.name), ['English', 'Português', 'Español']);
  const brazil = /\b(você|vocês|tela|trem|celular|usuário|senha|deletar|salvar|esporte|banheiro|ônibus|registro|toque em)\b/i;
  const seen = rows.filter((r) => brazil.test(r.pt) && !/\b(um|o) toque\b/i.test(r.pt)).map((r) => r.pt);
  assert.deepEqual(seen, []);
});

test('the words fit where they go: a number picks one or many', () => {
  assert.equal(t('{0} of {1}', 2, 5), '2 of 5', 'English is given back as it was');
  for (const [lang, one, many] of [['pt', 'tronco de carvalho', 'troncos de carvalho'], ['pt', 'pão', 'pães'], ['pt', 'pedra', 'pedra'],
    ['es', 'tablón de roble', 'tablones de roble'], ['es', 'pan', 'panes'], ['en', 'log', 'log']]) assert.equal(several(one, lang), many);
});

test('the touch wording changes in each language too', () => {
  assert.equal(touchWords('Hold it and use Place on the water', 'en').includes('Place'), false);
  const about = rows.filter((r) => touchWords(r.english, 'en') !== r.english);
  assert.ok(about.length > 40);
  for (const r of about) for (const l of LANGS) {
    assert.ok(!/\b(Usa|usa|prime|pulsa|carrega em) (Colocar|Partir|Romper)\b/.test(touchWords(r[l], l)), `${l}: "${touchWords(r[l], l)}" names a button that is gone`);
  }
});

test('the build swaps texts and leaves ids', () => {
  const plugin = languages();
  plugin.configResolved?.({ base: '/', root: process.cwd(), command: 'build' });
  const file = `${process.cwd()}/src/ui/HomeScreen.js`;
  const out = plugin.transform.call({}, readFileSync(file, 'utf8'), file);
  const code = out?.code ?? out;
  assert.match(code, /__t\(/);
  assert.match(code, /from ['"][^'"]*lang\.js['"]/);
});

test('the config lists keep their ids in every language', () => {
  const read = (lang) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { dictionary, readWords } from './scripts/lang/words.mjs';
    if ('${lang}' !== 'en') { globalThis.DUILT_LANGUAGE = '${lang}'; globalThis.DUILT_WORDS = dictionary(readWords(), '${lang}'); }
    await import('./src/config/sayConfig.js');
    const out = {}, seen = new Set();
    const walk = (o, path) => {
      if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
      for (const [k, v] of o instanceof Map ? o : Object.entries(o)) {
        if (k === 'en') continue;
        if (typeof v === 'string') out[path + '.' + k] = v; else walk(v, path + '.' + (typeof k === 'object' ? '?' : k));
      }
    };
    for (const f of ['blocks', 'items', 'recipes', 'structures', 'tiers', 'armour', 'skills', 'research', 'soldiers', 'potions', 'upgrades', 'crops', 'fruitPlants', 'drinks', 'tavern', 'fish'])
      walk(await import('./src/config/' + f + '.js').then((m) => ({ ...m })), f);
    console.log(JSON.stringify(out));`], { maxBuffer: 1 << 28 }));
  const en = read('en'), pt = read('pt'), es = read('es');
  assert.deepEqual(Object.keys(pt), Object.keys(en));
  assert.deepEqual(Object.keys(es), Object.keys(en));
  let changed = 0;
  for (const [path, text] of Object.entries(en)) {
    if (/^[a-z0-9_-]+$/.test(text) && !/\.(plural|says)$/.test(path)) {
      assert.equal(pt[path], text, `${path} is an id`); assert.equal(es[path], text, `${path} is an id`);
    } else if (pt[path] !== text) changed++;
  }
  assert.ok(changed > 1500, `${changed} texts change`);
  // What a player reads by name is all there.
  const names = Object.entries(en).filter(([p, v]) => /\.(name|label|blurb)$/.test(p) && /[A-Z]/.test(v) && v.includes(' '));
  const known = new Set(rows.map((r) => r.english));
  assert.deepEqual(names.filter(([, v]) => !known.has(v)).map(([p, v]) => `${p}: ${v}`), []);
});

test('choosing a language keeps it and loads the page again', () => {
  const kept = {}, did = [];
  const store = { setItem: (k, v) => { kept[k] = v; } };
  chooseLanguage('pt', { href: 'https://x.test/', reload: () => did.push('reload'), replace: (u) => did.push(u) }, store);
  assert.deepEqual([kept['duilt.language'], did], ['pt', ['reload']]);
  chooseLanguage('es', { href: 'https://x.test/?lang=pt', reload: () => did.push('reload'), replace: (u) => did.push(u) }, store);
  assert.deepEqual([kept['duilt.language'], did[1]], ['es', 'https://x.test/']);
  chooseLanguage('pt', { href: 'https://x.test/', reload() {}, replace: (u) => did.push(u) }, { setItem() { throw new Error('private window'); } });
  assert.equal(did[2], 'https://x.test/?lang=pt');
});

test('the language is chosen on the main menu and nowhere else', () => {
  assert.match(readFileSync('src/ui/HomeScreen.js', 'utf8'), /LanguagePicker/);
  assert.doesNotMatch(readFileSync('src/ui/UIManager.js', 'utf8'), /LanguagePicker|data-lang/);
});
