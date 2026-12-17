// Every sound in the library that takes a note, a chord or a key, core and catalogue, at every common sample rate,
// in far-reaching keys and at both ends of the note range (and with explicit chords at both ends of the note names):
// - audible: a note 21 octaves down renders finite silence, so finite and bounded is not enough;
// - in tune, for a sound that holds one note: within 5 cents of the note it asked for, moved by octaves into what
//   the rate can play (playable() in src/music.ts);
// - in shape, for a sound of several notes (a phrase, a cue, a chord): the notes it plays are the notes it asked
//   for, all moved by the same octaves, so the intervals are kept;
// - free of aliasing: no component the rate cannot hold folds back below Nyquist. Measured against the same sound
//   rendered at four times the rate (192 kHz at most) with its notes placed as the lower rate places them: any
//   narrow band of the lower-rate render within 40 dB of its loudest and over 20 dB louder than anything near it in
//   the reference is a component that should not be there (test/spectra.ts, which says why those numbers). Checked at 8 to 96 kHz; 192 kHz has
//   no higher rate to compare with, and nothing in the library is made above 0.45 of the rate, so nothing there
//   could fold back into hearing.
//
// The notes each render asks for are recorded by wrapping playable() (every note in the library goes through it),
// leaving out the guard's pass that only collects them.
import { describe, expect, it, vi } from 'vitest';
import { recipeOf, renderSound, sounds, type Key, type PlayOptions } from '../src/index';
import { catalogue } from '../src/more/index';
import { aliases } from './spectra';

const rec = vi.hoisted(() => ({
  // The rate notes are placed for, when the reference is rendered at a higher rate than the one it mirrors.
  as: undefined as number | undefined,
  // True during the guard's pass that only collects notes (at 8 kHz), whose notes are not recorded.
  collecting: false,
  // The notes the render asked playable() for ([Hz, share]) and where each was placed.
  asked: [] as [number, number][],
  got: [] as number[],
}));
vi.mock('../src/music', async (importOriginal) => {
  const music = await importOriginal<typeof import('../src/music')>();
  return {
    ...music,
    playable: (f: number, sr: number, share = music.HIGHEST_SHARE) => {
      const g = music.playable(f, rec.collecting ? sr : (rec.as ?? sr), share);
      if (!rec.collecting) {
        rec.asked.push([f, share]);
        rec.got.push(g);
      }
      return g;
    },
    placing: <T,>(sr: number, render: (rate: number) => T) => {
      let passes = 0;
      return music.placing(rec.as ?? sr, (rate) => {
        rec.collecting = passes++ === 0;
        try {
          return render(rec.collecting ? rate : sr);
        } finally {
          rec.collecting = false;
        }
      });
    },
  };
});

const RATES = process.env.RATES ? process.env.RATES.split(',').map(Number) : [8000, 22050, 44100, 48000, 96000, 192000];
const KEYS: Key[] = ['C major', { tonic: 'C', scale: [0] }, { tonic: 'F#', scale: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }];
const NOTES = [-21, 1, 15, 29];
const CHORDS = [['C0', 'G0', 'E1'], ['C4', 'G4', 'E5'], ['G9', 'B9']];

// One render, with the notes it asked for and where they were placed.
function render(name: string, options: PlayOptions, key: Key, sampleRate: number) {
  rec.asked = [];
  rec.got = [];
  const s = renderSound(name, options, { key, sampleRate, seed: 4 });
  return { s, asked: rec.asked, got: rec.got };
}
// The same, rendered at `ref` with its notes placed as `sampleRate` places them.
function reference(name: string, options: PlayOptions, key: Key, sampleRate: number, ref: number) {
  rec.as = sampleRate;
  try {
    return render(name, options, key, ref).s;
  } finally {
    rec.as = undefined;
  }
}

const peak = (s: Float32Array) => s.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
const cents = (f: number, g: number) => 1200 * Math.log2(f / g);
const same = (a: Float32Array, b: Float32Array) => a.length === b.length && a.every((x, i) => x === b[i]);

// ---- Pitch: the strongest pitch within 100 cents of `near`, to 0.1 cent (Goertzel, coarse then fine). ----
function power(s: Float32Array, f: number, sr: number, from = 0, to = s.length) {
  const w = 2 * Math.cos((2 * Math.PI * f) / sr);
  let s1 = 0;
  let s2 = 0;
  for (let i = from; i < to; i++) [s1, s2] = [s[i] + w * s1 - s2, s1];
  return s1 * s1 + s2 * s2 - w * s1 * s2;
}
function pitchNear(s: Float32Array, near: number, sr: number, from: number, to: number): number {
  const best = (centre: number, span: number, step: number) => {
    let top = -1;
    let at = centre;
    for (let c = -span; c <= span; c += step) {
      const f = centre * 2 ** (c / 1200);
      const p = power(s, f, sr, from, to);
      if (p > top) [top, at] = [p, f];
    }
    return at;
  };
  return best(best(best(near, 100, 10), 10, 1), 1, 0.1);
}
// Measured over the longest unbroken stretch, from a quarter of the way in (and past a struck sound's last strike
// and its glide into the note: five time constants), that stays within 30 dB of the loudest 5 ms (DC left out),
// when it holds at least 60 periods: fewer cannot be measured to a few cents this way. Undefined when it cannot.
function offBy(n: string, s: Float32Array, target: number, sampleRate: number): number | undefined {
  const parts = recipeOf(n)?.recipe.parts ?? [];
  const settle = Math.max(0, ...parts.map((p) => p.at)) + 5 * (parts[0]?.modes[0]?.glideMs ?? 0);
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
  const start = Math.ceil(Math.max(s.length * 0.25, (settle * sampleRate) / 1000) / frame);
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

// ---- The sounds. ----
const all = [...Object.keys(sounds), ...Object.values(catalogue).flatMap((f) => Object.keys(f))];
const base = (n: string, o: PlayOptions = {}) => renderSound(n, o, { seed: 4 });
// Those that take a note (or a key, which reaches a sound through its notes) and those that take a chord.
const tuned = all.filter((n) => !same(base(n, { note: 1 }), base(n, { note: 3 })));
const chorded = all.filter((n) => !same(base(n), base(n, { chord: ['A3', 'E4'] })));
// A sound holds its note when, as designed (C major, note 1, 48 kHz), it asks for one note and measures within 5
// cents of it. Phrases, chords, glides and bends do not, and are checked for audibility and shape.
const holds = tuned.filter((n) => {
  const { s, got } = render(n, {}, 'C major', 48000);
  const notes = [...new Set(got)];
  const off = notes.length === 1 ? offBy(n, s, notes[0], 48000) : undefined;
  return off !== undefined && Math.abs(off) < 5;
});

// A render keeps its shape when every note it plays is the note it asked for moved by the same octaves, so the
// intervals are kept. Allowed otherwise only when no one whole-octave move puts all its notes in range (20 Hz to
// their share of the rate, at most 20 kHz): then some must be folded on their own.
function keepsShape(asked: [number, number][], got: number[], sr: number): string | undefined {
  const moves = new Set(asked.map(([f], i) => Math.round(Math.log2(got[i] / f))));
  if (moves.size < 2) return undefined;
  const runs = asked.map(([f, share]) => [Math.ceil(Math.log2(20 / f)), Math.floor(Math.log2(Math.min(share * sr, 20000) / f))]);
  if (Math.max(...runs.map((r) => r[0])) > Math.min(...runs.map((r) => r[1]))) return undefined;
  return `asked ${asked.map(([f]) => f.toPrecision(4)).join(' ')}, played ${got.map((f) => f.toFixed(0)).join(' ')}`;
}

function check(n: string, options: PlayOptions, key: Key, sampleRate: number, standard: number, label: string) {
  const { s, asked, got } = render(n, options, key, sampleRate);
  // Audible: within 46 dB of the sound's own default peak at this rate. A note near the top of the range keeps few
  // of its partials and is quieter; the failures this catches were silent (0, or 1e-6).
  expect(peak(s), label).toBeGreaterThan(standard / 200);
  if (holds.includes(n) && !options.chord) {
    const notes = [...new Set(got)];
    const off = notes.length === 1 ? offBy(n, s, notes[0], sampleRate) : undefined;
    if (off !== undefined) expect(Math.abs(off), `${label}: cents`).toBeLessThan(5);
  }
  expect(keepsShape(asked, got, sampleRate), `${label}: shape`).toBeUndefined();
  return s;
}

describe('every sound that takes a note, at every rate, key and note end', () => {
  it('there are such sounds, core and catalogue, and some that hold one note', () => {
    expect(tuned.length).toBeGreaterThan(70);
    for (const n of ['tine', 'tinkle', 'bell', 'fold', 'bloom', 'lift', 'settle', 'success', 'notify']) expect(tuned).toContain(n);
    expect(chorded).toEqual(expect.arrayContaining(['fold', 'bloom']));
    expect(holds.length).toBeGreaterThan(10);
  });
  for (const n of tuned) {
    it(`${n}: audible, ${holds.includes(n) ? 'in tune, ' : ''}in shape and free of aliasing`, () => {
      for (const sampleRate of RATES) {
        const standard = peak(renderSound(n, {}, { sampleRate, seed: 4 }));
        const refRate = Math.min(4 * sampleRate, 192000);
        for (const key of KEYS) {
          for (const note of NOTES) {
            const label = `${n} ${JSON.stringify(key)} note ${note} at ${sampleRate}`;
            const s = check(n, { note }, key, sampleRate, standard, label);
            // Aliasing: at the two ends of the range, in two keys (the rest place notes alike).
            if ((note === -21 || note === 29) && key !== KEYS[2] && sampleRate < 192000) {
              const ref = reference(n, { note }, key, sampleRate, refRate);
              expect(aliases(s, sampleRate, ref, refRate), label).toEqual([]);
            }
          }
        }
      }
    }, 600000);
  }
  for (const n of chorded) {
    it(`${n}: with an explicit chord at either end of the note names, audible, in shape and free of aliasing`, () => {
      for (const sampleRate of RATES) {
        const standard = peak(renderSound(n, {}, { sampleRate, seed: 4 }));
        const refRate = Math.min(4 * sampleRate, 192000);
        for (const chord of CHORDS) {
          const label = `${n} chord ${chord.join(' ')} at ${sampleRate}`;
          const s = check(n, { chord }, 'C major', sampleRate, standard, label);
          if (sampleRate === 192000) continue;
          const ref = reference(n, { chord }, 'C major', sampleRate, refRate);
          expect(aliases(s, sampleRate, ref, refRate), label).toEqual([]);
        }
      }
    }, 600000);
  }
});

// The plucked string's loop is tuned by an allpass for the fraction of a sample its delay line cannot hold. The
// coefficient is set for the string's own frequency (the textbook one is exact only at 0 Hz, and left a short string
// up to 17 cents flat at 22.05 kHz). Measured over its first 40 periods, at short periods and low rates. Where the
// period is under about 5 samples (C7 at 8 kHz: 3.8) the averaging filter takes a third off the note on every pass,
// it is gone within 2 ms, and its spectral peak is pulled flat by that damping rather than mistuned: not checked.
describe('the plucked string at short periods', () => {
  it('plays its note within 5 cents down to 5 samples a period, at 8 and 22.05 kHz', () => {
    for (const [note, sampleRate] of [[8, 8000], [15, 8000], [15, 22050], [22, 22050], [29, 22050], [22, 44100], [29, 44100]] as const) {
      const { s, got } = render('pluck', { note }, 'C major', sampleRate);
      const target = got[0];
      expect(sampleRate / target, `${note} at ${sampleRate}`).toBeGreaterThan(5);
      const to = 4 + Math.round((40 / target) * sampleRate);
      expect(Math.abs(cents(pitchNear(s, target, sampleRate, 4, to), target)), `${note} at ${sampleRate}`).toBeLessThan(5);
    }
  });
});

// The cases the reviews found, each named, so a regression says which.
describe('reported cases', () => {
  it('stab (FM) at 8 kHz in a one-note F# key: no alias of its harmonics', () => {
    // A voice at 2,960 Hz: its second harmonic folded to 2,080 Hz, -24.5 dB against the voice.
    const key: Key = { tonic: 'F#', scale: [0] };
    const { s, got } = render('stab', {}, key, 8000);
    expect(got.map(Math.round)).toContain(2960);
    expect(aliases(s, 8000, reference('stab', {}, key, 8000, 32000), 32000)).toEqual([]);
  });
  it('stab (FM) at 8 kHz at full tone and intensity in a C major triad scale: no alias', () => {
    // Round 4: a choice between computed FM and a sum of harmonics, made on a signed Bessel value, chose plain FM
    // here. The index is now capped so the harmonics that matter fit.
    const key: Key = { tonic: 'C', scale: [0, 4, 7] };
    const options = { tone: 3, intensity: 1 };
    const { s } = render('stab', options, key, 8000);
    expect(aliases(s, 8000, reference('stab', options, key, 8000, 32000), 32000)).toEqual([]);
  });
  it('arpup at note 29 plays five different notes, rising', () => {
    for (const sr of [48000, 8000]) {
      const { got: notes } = render('arpup', { note: 29 }, 'C major', sr);
      expect(notes.length, `${sr}: ${notes.join(' ')}`).toBe(5);
      expect(notes.every((f, i) => i === 0 || f > notes[i - 1]), `${sr}: ${notes.join(' ')}`).toBe(true);
    }
  });
  it('the core chimes and cues sound at note 29 at 8 kHz, and fold and bloom with a chord of B9', () => {
    for (const n of ['tinkle', 'bell', 'success', 'notify']) expect(peak(renderSound(n, { note: 29 }, { sampleRate: 8000 })), n).toBeGreaterThan(0.01);
    for (const n of ['fold', 'bloom']) expect(peak(renderSound(n, { chord: ['B9'] }, { sampleRate: 8000 })), n).toBeGreaterThan(0.01);
  });
  it('lift and settle at note 29 at 22.05 kHz: the fifth above the glide is left out where it would pass Nyquist', () => {
    // The glide's quiet fifth (1.5 times the tone) rose past 4 kHz and folded back, falling as the tone rose. It
    // overlaps the band the fifth covers in the reference, so the comparison by bands cannot see it: it is followed
    // through the glide instead, in 8 ms Hann windows, against the tone itself.
    const sr = 22050;
    for (const name of ['lift', 'settle']) {
      const { s, got } = render(name, { note: 29 }, 'C major', sr);
      const [low, high] = [got[0], 2 * got[0]]; // the glide's low end is placed; it glides an octave
      const w = Math.round(0.008 * sr);
      let worst = 0;
      for (let at = 0; at + w <= s.length; at += w / 2) {
        const t = (at + w / 2) / s.length;
        const tone = name === 'lift' ? low * (high / low) ** t : high * (low / high) ** t;
        if (1.5 * tone <= sr / 2) continue;
        const win = s.slice(at, at + w).map((x, i) => x * Math.sin((Math.PI * i) / w) ** 2);
        const own = power(win, tone, sr);
        if (own > 1e-9) worst = Math.max(worst, power(win, sr - 1.5 * tone, sr) / own);
      }
      expect(high, name).toBeCloseTo(8372, 0); // C9: its fifth is past Nyquist from about two thirds of the way
      expect(worst, name).toBeLessThan(1e-3);
    }
  });
  it('marimba at note -21 in a one-note C key plays its folded note, 32.7 Hz', () => {
    const { s, got } = render('marimba', { note: -21 }, { tonic: 'C', scale: [0] }, 8000);
    expect(got[0]).toBeCloseTo(32.703, 2);
    expect(peak(s)).toBeGreaterThan(0.001);
  });
});
