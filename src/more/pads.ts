// Pads: short ambient chords, 1 to 2 s, that swell in, hold and let go, for calm moments. Each follows the key (the
// chord on `note`, or the `chord` option as written) and `seconds` sets the length. Custom renders, each a different
// spectrum so they stay apart: warm (many soft harmonics), dark (low and nearly pure), air (noise tuned by narrow
// filters), drone (one note whose harmonics move), glass (high near-sines with a tremolo).
// The small helpers here are exported for swells.ts and motifs.ts (same batch); they are not part of the API.
import { family, k, type Entry, type PlayOptions } from './kit';

type Context = Parameters<Entry['render']>[1];
const { PAD_LOW, CHORD_LOW, CHIME_LOW } = k.registers;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Intensity as a gain against the sound's default intensity: harder is louder (and each render also brightens). */
export const gainOf = (i: number, standard: number) => (0.4 + 0.6 * i) / (0.4 + 0.6 * standard);

/** Adds a sine at `f` Hz, gain `g`, starting phase `phase`, from sample `from`. Skipped near Nyquist, so any rate is safe. */
export function addSine(out: Float32Array, f: number, g: number, sr: number, phase = 0, from = 0): void {
  if (!(f > 0) || f >= 0.45 * sr || g === 0) return;
  const w = (2 * Math.PI * f) / sr;
  for (let n = Math.max(0, from); n < out.length; n++) out[n] += g * Math.sin(phase + w * (n - from));
}

/**
 * A resonant bandpass (a state-variable filter in its trapezoidal form, stable at any frequency and rate; the centre
 * is held under 0.45 of the rate). Call with a new centre per sample to sweep it.
 */
export function bandpass(q: number, sr: number) {
  let ic1 = 0;
  let ic2 = 0;
  const kq = 1 / q;
  return (x: number, f: number) => {
    // A band centred past 0.45 of the rate cannot be tuned there: it is held at 0.45 and faded out as its centre
    // goes on up (gone by 0.55), rather than sounding at the top of the range as a tone the sound does not have.
    const fade = Math.min(1, Math.max(0, (0.55 * sr - f) / (0.1 * sr)));
    const g = Math.tan((Math.PI * Math.min(Math.max(f, 20), 0.45 * sr)) / sr);
    const a1 = 1 / (1 + g * (g + kq));
    const v3 = x - ic2;
    const v1 = a1 * ic1 + g * a1 * v3;
    const v2 = ic2 + g * v1;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    return v1 * fade;
  };
}

/**
 * Shapes a buffer with a soft rise over `attack` and a fall over `release` (fractions of the length, sine-squared, so
 * no edge clicks) and scales it to a peak of `level`. The first and last samples are exactly 0.
 */
export function swell(out: Float32Array, attack: number, release: number, level: number): Float32Array {
  const last = Math.max(1, out.length - 1);
  for (let n = 0; n < out.length; n++) {
    const t = n / last;
    const a = t < attack ? Math.sin((Math.PI / 2) * (t / attack)) ** 2 : 1;
    const r = t > 1 - release ? Math.sin((Math.PI / 2) * ((1 - t) / release)) ** 2 : 1;
    out[n] *= a * r;
  }
  return peakTo(out, level);
}

/** Scales to a peak of `level` (a silent buffer stays silent). */
export function peakTo(out: Float32Array, level: number): Float32Array {
  let top = 0;
  for (const x of out) top = Math.max(top, Math.abs(x));
  return k.scaleBy(out, top > 0 ? level / top : 0);
}

/** A pad's length in samples: `seconds` if set, else its own. */
const lengthOf = (o: PlayOptions, c: Context, standard: number) => Math.max(2, Math.round((o.seconds ?? standard) * c.sampleRate));
/** The fall as a fraction of the length: `ring` lengthens it (at 1, the pad's own), held between 0.1 and 0.85. */
const releaseOf = (o: PlayOptions, standard: number) => Math.min(0.85, Math.max(0.1, standard * (o.ring ?? 1)));
/** The pad's chord: the `chord` option as written (moved by `octave`), else the chord on `note` in the key. */
const chordOf = (o: PlayOptions, c: Context, low: number, size: number, octave = 1) =>
  o.chord?.length ? k.chordHz(o.chord, c.sampleRate, octave) : k.chordIn(c.key, o.note ?? 1, low, size, c.sampleRate);

export const pads: Record<string, Entry> = family({
  // Each chord note is a soft saw-like stack of harmonics (falling off fast, so warm, not buzzy), doubled a few
  // cents apart so the pair beats slowly, as an ensemble of strings does.
  warmpad: {
    family: 'pads',
    batch: 3,
    about: 'warmpad: a soft, warm chord that swells in, holds and fades, like a slow string section',
    use: 'a calm moment beginning: a focus mode starting, a reading view settling in',
    level: 0.09,
    wet: 0.4,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const random = k.seeded(c.seed);
      const out = new Float32Array(lengthOf(o, c, 1.6));
      const falloff = 1.6 * (o.tone ?? 1) * (0.6 + 0.8 * i); // the harmonic number where they have fallen to 1/e
      for (const f of chordOf(o, c, PAD_LOW, 4))
        for (const detune of [0.997, 1.003])
          for (let h = 1; h <= 10; h++) addSine(out, f * detune * h, Math.exp(-(h - 1) / falloff) / h, c.sampleRate, 2 * Math.PI * random());
      return swell(out, 0.35, releaseOf(o, 0.45), 0.09 * gainOf(i, 0.5) * k.levelOf(o));
    },
  },

  // Root, fifth and ninth an octave under the warm pad, nearly pure sines with a little second harmonic, slow to
  // arrive: more felt than heard on small speakers, so it is kept for moments that are about stillness.
  darkpad: {
    family: 'pads',
    batch: 3,
    about: 'darkpad: a low, dark chord, nearly pure, that rises slowly and sinks away',
    use: 'something serious or late: a night mode turning on, a session closing down, a sombre empty state',
    level: 0.12,
    wet: 0.3,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const random = k.seeded(c.seed);
      const out = new Float32Array(lengthOf(o, c, 1.8));
      const bright = 0.25 * (o.tone ?? 1) * (0.5 + i);
      chordOf(o, c, PAD_LOW, 3, 0.5).forEach((f, j) => {
        const root = j === 0 ? 0.5 : 1; // the root is doubled an octave down, under the chord
        const g = 1 - 0.2 * j;
        addSine(out, f * root, g, c.sampleRate, 2 * Math.PI * random());
        addSine(out, f * root * 1.004, g * 0.6, c.sampleRate, 2 * Math.PI * random());
        addSine(out, f * root * 2, g * bright, c.sampleRate, 2 * Math.PI * random());
        addSine(out, f * root * 3, g * bright * 0.4, c.sampleRate, 2 * Math.PI * random());
      });
      return swell(out, 0.5, releaseOf(o, 0.45), 0.12 * gainOf(i, 0.5) * k.levelOf(o));
    },
  },

  // Noise through narrow filters on the chord's notes: a breathy, tuned air, like wind across bottle mouths. A
  // little open noise on top gives the breath; intensity lets in more of it.
  airpad: {
    family: 'pads',
    batch: 3,
    about: 'airpad: a breathy chord of tuned air, like wind across bottles, rising and falling',
    use: 'a page of a meditation or wellbeing app opening, a breathing exercise beginning, a soft ambient welcome',
    level: 0.06,
    wet: 0.5,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const tone = o.tone ?? 1;
      const random = k.seeded(c.seed);
      const out = new Float32Array(lengthOf(o, c, 1.5));
      // A darker tone narrows the bands (more tuned), a brighter one opens them and lifts the octave bands.
      const q = Math.min(80, Math.max(6, 30 / tone));
      // A band centred at or above 0.45 of the rate is left out, like any partial there (a filter cannot be tuned
      // past Nyquist), and the open air is held under it.
      const bands = chordOf(o, c, CHORD_LOW * 2, 4)
        .flatMap((f) => [
          { f, g: 1, filter: bandpass(q, c.sampleRate) },
          { f: f * 2, g: 0.35 * tone, filter: bandpass(q, c.sampleRate) },
        ])
        .filter((b) => b.f < 0.45 * c.sampleRate);
      const air = bandpass(0.7, c.sampleRate);
      const airHz = Math.min(3000 * tone, 0.4 * c.sampleRate);
      const open = 0.04 * (0.3 + i) * tone;
      for (let n = 0; n < out.length; n++) {
        const x = random() * 2 - 1;
        let y = open * air(x, airHz);
        for (const b of bands) y += b.g * b.filter(x, b.f);
        out[n] = y;
      }
      return swell(out, 0.4, releaseOf(o, 0.5), 0.06 * gainOf(i, 0.5) * k.levelOf(o));
    },
  },

  // One low note with its fifth and octave, every harmonic present, and a bright spot that wanders slowly up and
  // down the harmonics, as the buzz of a tanpura does. Arrives quickly and stays level: a held floor, not a chord.
  drone: {
    family: 'pads',
    batch: 3,
    about: 'drone: one low held note with a slowly moving buzz in its harmonics, like a tanpura',
    use: 'holding a space while something runs: a guided session in progress, a long process starting, a calm loading state',
    level: 0.07,
    wet: 0.2,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const random = k.seeded(c.seed);
      const sr = c.sampleRate;
      const out = new Float32Array(lengthOf(o, c, 1.7));
      const root = o.chord?.length ? k.noteHz(o.chord[0], c.sampleRate) : k.noteIn(c.key, o.note ?? 1, PAD_LOW, c.sampleRate);
      const top = 6 + 8 * (o.tone ?? 1) * (0.5 + i); // how far up the harmonics the bright spot travels
      for (const [ratio, g] of [[1, 1], [1.5, 0.5], [2, 0.4]]) {
        for (let h = 1; h <= 16; h++) {
          const f = root * ratio * h;
          const phase = 2 * Math.PI * random(); // drawn first, so every rate gives each harmonic the same phase
          if (f >= 0.45 * sr) continue;
          const w = (2 * Math.PI * f) / sr;
          for (let n = 0; n < out.length; n++) {
            // The bright spot moves from harmonic 2 up to `top` and back, once over the sound.
            const spot = 2 + (top - 2) * Math.sin((Math.PI * n) / out.length);
            const emphasis = 0.25 + Math.exp(-((h - spot) ** 2) / 3);
            out[n] += (g / h) * emphasis * Math.sin(phase + w * n);
          }
        }
      }
      return swell(out, 0.12, releaseOf(o, 0.25), 0.07 * gainOf(i, 0.5) * k.levelOf(o));
    },
  },

  // A high chord of near-sines with a faint inharmonic overtone (2.76, a glass bar's) on each, and a slow tremolo
  // as on a glass harmonica: clear and cool, in the chimes' register, above the other pads.
  glasspad: {
    family: 'pads',
    batch: 3,
    about: 'glasspad: a high, clear chord of glassy tones with a slow shimmer, like a glass harmonica',
    use: 'a gentle, bright moment: a clean slate, an empty inbox, a task list cleared',
    level: 0.07,
    wet: 0.6,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const random = k.seeded(c.seed);
      const sr = c.sampleRate;
      const out = new Float32Array(lengthOf(o, c, 1.4));
      chordOf(o, c, CHIME_LOW, 4, 2).forEach((f, j) => {
        addSine(out, f, 1 - 0.15 * j, sr, 2 * Math.PI * random());
        addSine(out, f * 2.76, 0.12 * (o.tone ?? 1) * (0.5 + i), sr, 2 * Math.PI * random());
      });
      // The tremolo: about 5 Hz, a quarter deep, its phase set by the seed.
      const rate = (2 * Math.PI * 5) / sr;
      const start = 2 * Math.PI * random();
      for (let n = 0; n < out.length; n++) out[n] *= 1 - 0.25 * (0.5 + 0.5 * Math.sin(start + rate * n));
      return swell(out, 0.2, releaseOf(o, 0.55), 0.07 * gainOf(i, 0.5) * k.levelOf(o));
    },
  },
});
