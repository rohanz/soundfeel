// Every tuned catalogue sound, at every common sample rate, in far-reaching keys and at every note from the bottom to
// the top of the range: audible, and, for a sound that holds its note, in tune with the note it asked for (moved by
// octaves into what the rate can play, as `playable` does). Finite and bounded is not enough: a note 21 octaves
// down renders finite silence. Partials above Nyquist are tested where they are made (the last describe).
//
// The note each render asks for is read from the catalogue's own resolver: every catalogue note goes through
// `internals.noteIn` and `internals.playable` (src/more/kit.ts), so wrapping `playable` here records each target.
// Tuned recipes resolve in the core's mechanical(); their target is computed from the recipe (`low`).
import { describe, expect, it } from 'vitest';
import { internals } from '../src/kit';
import { recipeOf, renderSound, type Key } from '../src/index';

const { catalogue } = await import('../src/more/index');

const RATES = [8000, 22050, 44100, 48000, 96000, 192000];
const KEYS: [Key, { tonic: number; steps: number[] }][] = [
  ['C major', { tonic: 0, steps: [0, 2, 4, 5, 7, 9, 11] }],
  [{ tonic: 'C', scale: [0] }, { tonic: 0, steps: [0] }],
  [{ tonic: 'F#', scale: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }, { tonic: 6, steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }],
];
const NOTES = [-21, 1, 15, 29];

const playable = internals.playable;
let asked: number[] = [];
// Records what each catalogue render asks for; the render itself is unchanged.
internals.playable = (f: number, sr: number) => {
  const g = playable(f, sr);
  asked.push(g);
  return g;
};
function render(name: string, note: number, key: Key, sampleRate: number) {
  asked = [];
  const s = renderSound(name, { note }, { key, sampleRate, seed: 4 });
  return { s, asked: [...new Set(asked.map((f) => f.toFixed(6)))].map(Number) };
}

const peak = (s: Float32Array) => s.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
const cents = (f: number, g: number) => 1200 * Math.log2(f / g);
// The strongest pitch within 100 cents of `near`, to 0.1 cent (Goertzel at each candidate, coarse then fine).
function pitchNear(s: Float32Array, near: number, sr: number, from: number, to: number): number {
  const power = (f: number) => {
    const w = 2 * Math.cos((2 * Math.PI * f) / sr);
    let s1 = 0;
    let s2 = 0;
    for (let i = from; i < to; i++) [s1, s2] = [s[i] + w * s1 - s2, s1];
    return s1 * s1 + s2 * s2 - w * s1 * s2;
  };
  const best = (centre: number, span: number, step: number) => {
    let top = -1;
    let at = centre;
    for (let c = -span; c <= span; c += step) {
      const f = centre * 2 ** (c / 1200);
      const p = power(f);
      if (p > top) [top, at] = [p, f];
    }
    return at;
  };
  return best(best(best(near, 100, 10), 10, 1), 1, 0.1);
}

// The tuned catalogue sounds: those `note` changes.
const tuned = Object.values(catalogue)
  .flatMap((f) => Object.keys(f))
  .filter((n) => {
    const a = renderSound(n, { note: 1 }, { seed: 4 });
    const b = renderSound(n, { note: 3 }, { seed: 4 });
    return a.length !== b.length || a.some((x, i) => x !== b[i]);
  });

// What a render asked for, and the note a tuned recipe plays (resolved in the core, so not recorded above).
function targets(n: string, note: number, key: Key, scale: { tonic: number; steps: number[] }, sampleRate: number) {
  const recipe = recipeOf(n)?.recipe;
  const r = render(n, note, key, sampleRate);
  const struck = recipe?.tuned ? internals.playable(internals.noteIn(scale, note, recipe.low!), sampleRate) : undefined;
  return { ...r, target: struck ?? (r.asked.length === 1 ? r.asked[0] : undefined) };
}
// Measured over the longest unbroken stretch, from a quarter of the way in (and past a tuned recipe's last strike and
// its glide into the note: five time constants), that stays within 30 dB of the loudest 5 ms (DC left out, so a slow drift
// does not count as sound), when it holds at least 60 periods: fewer cannot be measured to a few cents this way (a
// 30 Hz note in a 60 ms blip is two cycles, and a run of short beeps measures its gating). Undefined when it cannot.
function offBy(n: string, s: Float32Array, target: number, sampleRate: number): number | undefined {
  // A tuned recipe is measured once its last strike has landed (timeup rattles its bell twelve times; re-striking a
  // ringing note every 34 ms spreads it into sidebands) and any glide into the note has settled.
  const parts = recipeOf(n)?.recipe.parts ?? [];
  const glide = Math.max(0, ...parts.map((p) => p.at)) + 5 * (parts[0]?.modes[0].glideMs ?? 0);
  const frame = Math.max(1, Math.round(0.005 * sampleRate));
  const level: number[] = [];
  for (let at = 0; at + frame <= s.length; at += frame) {
    let mean = 0;
    for (let i = at; i < at + frame; i++) mean += s[i] / frame;
    let e = 0;
    for (let i = at; i < at + frame; i++) e += (s[i] - mean) ** 2;
    level.push(Math.sqrt(e / frame));
  }
  const loudest = Math.max(...level);
  const start = Math.ceil(Math.max(s.length * 0.25, (5 * glide * sampleRate) / 1000) / frame);
  let [from, to] = [0, 0];
  for (let a = start; a < level.length; a++) {
    if (level[a] < loudest / 30) continue;
    let b = a;
    while (b + 1 < level.length && level[b + 1] >= loudest / 30) b++;
    if (b + 1 - a > (to - from) / frame) [from, to] = [a * frame, (b + 1) * frame];
    a = b;
  }
  if (((to - from) / sampleRate) * target < 60) return undefined;
  return cents(pitchNear(s, target, sampleRate, from, to), target);
}
// A sound holds its note when, as designed (C major, note 1, 48 kHz), it measures within 5 cents of what it asked
// for: one note, a tuned recipe or a single voice. Phrases, chords, glides and bends do not, and are checked for
// being audible only.
const holds = tuned.filter((n) => {
  const { s, target } = targets(n, 1, 'C major', { tonic: 0, steps: [0, 2, 4, 5, 7, 9, 11] }, 48000);
  const off = target === undefined ? undefined : offBy(n, s, target, 48000);
  return off !== undefined && Math.abs(off) < 5;
});

describe('tuned catalogue sounds at every rate, key and note end', () => {
  it('there are tuned sounds to check, and some that hold one note', () => {
    expect(tuned.length).toBeGreaterThan(60);
    expect(holds.length).toBeGreaterThan(10);
  });
  for (const n of tuned) {
    it(`${n}: audible${holds.includes(n) ? ' and in tune' : ''} at 8 to 192 kHz, every key and note end`, () => {
      const standard = new Map(RATES.map((sr) => [sr, peak(renderSound(n, {}, { sampleRate: sr, seed: 4 }))]));
      for (const [key, scale] of KEYS) {
        for (const note of NOTES) {
          for (const sampleRate of RATES) {
            const label = `${n} ${JSON.stringify(key)} note ${note} at ${sampleRate}`;
            const { s, target } = targets(n, note, key, scale, sampleRate);
            // Audible: within 46 dB of the sound's own default peak at this rate. A struck note near the top of the
            // range keeps few of its modes and is quieter; the failures this catches were silent (0, or 1e-6).
            expect(peak(s), label).toBeGreaterThan(standard.get(sampleRate)! / 200);
            if (holds.includes(n) && target !== undefined) {
              const off = offBy(n, s, target, sampleRate);
              if (off !== undefined) expect(Math.abs(off), label).toBeLessThan(5);
            }
          }
        }
      }
    }, 300000);
  }
});

// The plucked string's loop is tuned by an allpass for the fraction of a sample its delay line cannot hold. The
// coefficient is set for the string's own frequency (the textbook one is exact only at 0 Hz, and left a short string
// up to 17 cents flat at 22.05 kHz). Measured over its first 40 periods, at short periods and low rates. Where the
// period is under about 5 samples (C7 at 8 kHz: 3.8) the averaging filter takes a third off the note on every pass,
// it is gone within 2 ms, and its spectral peak is pulled flat by that damping rather than mistuned: not checked.
describe('the plucked string at short periods', () => {
  it('plays its note within 5 cents down to 5 samples a period, at 8 and 22.05 kHz', () => {
    const C = { tonic: 0, steps: [0, 2, 4, 5, 7, 9, 11] };
    for (const [note, sampleRate] of [[8, 8000], [15, 8000], [15, 22050], [22, 22050], [29, 22050], [22, 44100], [29, 44100]] as const) {
      const target = internals.playable(internals.noteIn(C, note, internals.registers.GLIDE_LOW), sampleRate);
      expect(sampleRate / target, `${note} at ${sampleRate}`).toBeGreaterThan(5);
      const s = renderSound('pluck', { note }, { sampleRate, seed: 4 });
      const to = 4 + Math.round((40 / target) * sampleRate);
      expect(Math.abs(cents(pitchNear(s, target, sampleRate, 4, to), target)), `${note} at ${sampleRate}`).toBeLessThan(5);
    }
  });
});

// Partials above Nyquist are left out where they are made, not folded back as wrong notes. Each sound here makes
// overtones of its note (the fifth or the octave, as sines); at a note just under the rate's limit every overtone
// is above Nyquist, so its alias (the rate minus the overtone) must be silent against the note.
describe('no overtone folds back below Nyquist', () => {
  const C = { tonic: 0, steps: [0, 2, 4, 5, 7, 9, 11] };
  const power = (s: Float32Array, f: number, sr: number) => {
    const w = 2 * Math.cos((2 * Math.PI * f) / sr);
    let s1 = 0;
    let s2 = 0;
    for (let i = 0; i < s.length; i++) [s1, s2] = [s[i] + w * s1 - s2, s1];
    return s1 * s1 + s2 * s2 - w * s1 * s2;
  };
  // [sound, the overtone ratios it makes as sines, its register]
  const cases: [string, number[], number][] = [
    ['breath', [1.5], internals.registers.GLIDE_LOW],
    ['fall', [2], internals.registers.GLIDE_LOW],
    ['rise', [2, 3], internals.registers.CHIME_LOW],
  ];
  for (const [n, ratios, low] of cases) {
    it(`${n}: at 8 kHz, at a note near the top, no alias of its overtones`, () => {
      const sr = 8000;
      let checked = 0;
      for (let note = 1; note <= 29; note++) {
        const f = internals.playable(internals.noteIn(C, note, low), sr);
        const s = renderSound(n, { note }, { sampleRate: sr, seed: 4 });
        for (const r of ratios) {
          if (r * f <= 0.5 * sr) continue; // only overtones above Nyquist, which would fold
          checked++;
          const alias = sr - r * f;
          // Not near the note itself or its lower octave, where the comparison would mean nothing.
          if (Math.abs(alias - f) < 200 || Math.abs(alias - f / 2) < 200) continue;
          // A folded overtone is a sine: a line standing above the spectrum around it. Breath and rise also carry
          // filtered noise there, whose spectrum is ragged (bins vary tenfold), so the line must stand above the
          // ninetieth percentile of 36 points within 300 Hz, not just their median.
          const around = Array.from({ length: 36 }, (_, j) => power(s, alias + (j < 18 ? -1 : 1) * (30 + 15 * (j % 18)), sr)).sort((a, b) => a - b);
          expect(power(s, alias, sr) / around[32], `${n} note ${note} (${f.toFixed(0)} Hz): alias of ${r}x at ${alias.toFixed(0)} Hz`).toBeLessThan(3);
        }
      }
      expect(checked, n).toBeGreaterThan(0);
    });
  }
});
