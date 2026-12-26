/** The trailer's sound, made from the game's own instruments and effects (src/audio). Returns a WAV. */
import { render, renderInstrument, renderLoop, BASE_NOTE } from '../../src/audio/recipes.js';
import { noteOf } from '../../src/audio/soundscape.js';
import { RATE, seeded, seedOf } from '../../src/audio/synth.js';

export function soundtrack(cut, end) {
  const total = cut.reduce((s, c) => s + c.seconds, 0) + end.seconds;
  const mix = new Float32Array(Math.ceil(total * RATE));
  const made = new Map();
  const sound = (key, how) => { if (!made.has(key)) { const s = how(key, seeded(seedOf(`trailer:${key}`))); if (!s) throw new Error(`no sound called ${key}`); made.set(key, s); } return made.get(key); };
  /** `buf` from `at` seconds, `rate` times as fast, faded out over the last of `len`. */
  const add = (buf, at, gain, rate = 1, len = Infinity) => {
    const from = Math.round(at * RATE), n = Math.min(Math.floor(buf.length / rate), Math.floor(len * RATE), mix.length - from);
    const out = Math.min(n * 0.3, RATE * 0.4);
    for (let i = Math.max(0, -from); i < n; i++) {
      const p = i * rate, a = Math.floor(p), f = p - a;
      const fade = len === Infinity ? 1 : Math.min(1, (n - i) / out);
      mix[from + i] += ((buf[a] ?? 0) * (1 - f) + (buf[a + 1] ?? 0) * f) * gain * fade;
    }
  };
  const fx = (key, at, gain, rate) => add(sound(key, render), at, gain, rate);
  const note = (inst, midi, at, gain) => add(sound(inst, renderInstrument), at, gain, 2 ** ((midi - BASE_NOTE) / 12));
  const starts = {};
  let t = 0;
  for (const c of cut) { starts[c.id] = t; t += c.seconds; }
  const finish = t;

  // The tune: the day's scale, an eight-note figure over a chord a bar, then
  // the Stone path's for the war, and home again for the sky.
  const beat = 0.375;
  const tune = (mood, from, to, chords, figure, vel) => {
    for (let bar = 0; from + bar * beat * 4 < to - 0.2; bar++) {
      const at = from + bar * beat * 4, root = chords[bar % chords.length];
      for (const s of [0, 2, 3]) note('pad', noteOf(mood, root + s) - 12, at, 0.2 * vel);
      note('pluck', noteOf(mood, root) - 24, at, 0.55 * vel);
      figure.forEach((s, i) => { const w = at + i * beat / 2; if (s != null && w < to - 0.1) note('pluck', noteOf(mood, root + s), w, (i % 2 ? 0.28 : 0.4) * vel); });
    }
  };
  tune('day', starts.chop, starts.raise, [0, 0], [0, null, null, null, 2, null, 4, null], 0.8);
  tune('day', starts.raise, starts.kingdom, [0, 3, 1, 4, 0, 3, 4], [0, 2, 4, 2, 5, 4, 2, 4], 1);
  tune('dark', starts.kingdom, starts.sky, [0, 0, 1, 0], [0, 0, 3, 0, 2, 0, 3, 4], 1.1);
  tune('day', starts.sky, finish + end.seconds, [3, 4, 0, 0], [0, 2, 4, 5, 7, 5, 4, 2], 1.1);

  // What is on the picture.
  add(sound('gale', renderLoop), 0, 0.5, 1, starts.chop + 0.1);
  fx('boom', starts.chop - 0.12, 0.7);
  for (let i = 1; i <= 8; i++) { const at = starts.chop + i * 0.32; if (at < starts.raise - 0.05) fx(i % 4 ? 'dig:wood' : 'break:wood', at, 0.75); }
  for (let i = 0; i < 34; i++) fx(i % 3 ? 'place:wood' : 'place:stone', starts.raise + 0.1 + i * 0.14, 0.28);
  for (let i = 0; i < 4; i++) fx(i === 2 ? 'break:stone' : 'dig:stone', starts.quarry + 0.12 + i * 0.33, 0.6);
  fx('chime', starts.pen + 0.1, 0.35, 1.5);
  fx('chime', starts.pen + 0.55, 0.35, 1.2);
  fx('chime', starts.pen + 1, 0.35, 0.9);
  fx('horn', starts.kingdom + 0.2, 0.7);
  fx('rumble', starts.war + 0.6, 0.6);
  for (let i = 0; i < 6; i++) fx('boom', starts.war + 0.4 + i * 0.6, 0.35, 0.8);
  fx('rumble', starts.dragon + 0.2, 0.6, 1.4);
  add(sound('gale', renderLoop), starts.dragon + 0.7, 0.6, 1.5, 1.8);
  add(sound('wind', renderLoop), starts.sky, 0.4, 1, finish + end.seconds - starts.sky);
  fx('gong', finish, 0.5);
  note('bell', noteOf('day', 5), finish + 0.05, 0.5);

  // Fade the end, keep the peak under full.
  let peak = 0;
  for (let i = 0; i < mix.length; i++) { mix[i] *= Math.min(1, (mix.length - i) / (RATE * 0.9)); mix[i] = Math.tanh(mix[i]); peak = Math.max(peak, Math.abs(mix[i])); }
  const wav = Buffer.alloc(44 + mix.length * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + mix.length * 2, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(mix.length * 2, 40);
  for (let i = 0; i < mix.length; i++) wav.writeInt16LE(Math.round((mix[i] / peak) * 0.89 * 32767), 44 + i * 2);
  return wav;
}
