import { language } from '../lang.js';

/**
 * More than one of a thing, in Portuguese and Spanish: "tronco de carvalho",
 * "troncos de carvalho". The words up to the first "de", "com" and the like
 * take the plural; goods that are poured or weighed keep one form, as English
 * does ("5 stone").
 */
const STOP = /^(de|do|da|dos|das|del|com|con|em|en|para|por|a|ao)$/i;
const MASS = {
  pt: /^(pedra|vidro|carvão|lã|leite|carne|couro|pele|minério|areia|terra|barro|relva|gelo|água|fibra|algodão|fio|papel|mármore|devoção|musgo|cascalho|composto|café|arenito|neve|lava|comida|telhas|brócolos)$/i,
  es: /^(piedra|vidrio|carbón|lana|leche|carne|cuero|piel|mineral|arena|tierra|arcilla|hierba|hielo|agua|fibra|algodón|hilo|papel|mármol|devoción|musgo|grava|compost|café|arenisca|nieve|lava|comida|brócoli)$/i,
};
const PT = [[/(s|x|-rosa|néon)$/i, '$1'], [/raiz$/i, 'raízes'], [/pão$/i, 'pães'], [/(m|gr|irm)ão$/i, '$1ãos'], [/ão$/, 'ões'], [/m$/, 'ns'], [/([rz])$/, '$1es'],
  [/ável$/, 'áveis'], [/[eé]l$/, 'éis'], [/[aá]l$/, 'ais'], [/[oó]l$/, 'óis'], [/[uú]l$/, 'uis'], [/il$/, 'is'], [/$/, 's']];
const ES = [[/([sx]|azulado|menta|neón|césped)$/i, '$&'], [/ón$/, 'ones'], [/án$/, 'anes'], [/ín$/, 'ines'], [/én$/, 'enes'], [/ún$/, 'unes'], [/z$/, 'ces'], [/([íú])$/, '$1es'], [/([aeiouáéó])$/, '$1s'], [/$/, 'es']];

export function several(name, lang = language) {
  const rules = lang === 'pt' ? PT : lang === 'es' ? ES : null;
  if (!rules) return name;
  const words = name.split(' ');
  if (MASS[lang].test(words[0])) return name;
  const stop = words.findIndex((w) => STOP.test(w));
  return words.map((w, i) => {
    if (stop >= 0 && i >= stop) return w;
    const [from, to] = rules.find(([r]) => r.test(w));
    return w.replace(from, to);
  }).join(' ');
}
