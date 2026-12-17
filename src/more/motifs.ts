// Motifs: short tuned figures of one to five notes that say something (a question, an answer, yes, no), always in
// the site's key: every note is a scale degree counted from `note`. Built with `phrase` (kit.ts) from the core's and
// the catalogue's tuned sounds, or from the small voices below, so every option reaches them the same way.
import { family, k, phrase, type Entry, type PlayOptions } from './kit';
import { instruments } from './instruments';
import { clamp01, peakTo } from './pads';

type Context = Parameters<Entry['render']>[1];
const { CHIME_LOW, GLIDE_LOW, CHORD_LOW } = k.registers;

/** Fades the last 10 ms to exactly 0. */
function fadeOut(s: Float32Array, sr: number): Float32Array {
  const fade = Math.min(s.length - 1, Math.round(0.01 * sr));
  for (let n = 0; n <= fade; n++) s[s.length - 1 - n] *= n / Math.max(1, fade);
  return s;
}

/**
 * A soft tuned voice: decaying sine partials, each [ratio to the note, gain, seconds to die away], with an attack of
 * `attack` seconds, an optional tremolo (Hz), and an optional `bend`: the note starts at `bend` times its pitch and
 * slides there in 80 ms, as a voice lifts into a question. `tone` and `intensity` raise the overtones; `ring` lengthens every
 * decay. Peaks at 0.2 at full intensity, a quarter of that at none, like the core's tinkle.
 */
function voice(low: number, partials: [number, number, number][], attack: number, tremolo = 0, bend = 1) {
  return (o: PlayOptions, c: Context): Float32Array => {
    const sr = c.sampleRate;
    const f = k.noteIn(c.key, o.note ?? 1, low, c.sampleRate);
    const i = clamp01(o.intensity ?? 0.5);
    const ring = o.ring ?? 1;
    const out = new Float32Array(Math.round(Math.min(1.9, Math.max(...partials.map((p) => p[2])) * ring) * sr));
    partials.forEach(([ratio, g, t60], j) => {
      const fr = f * ratio;
      if (fr >= 0.45 * sr) return;
      const gain = j === 0 ? g : g * (o.tone ?? 1) * (0.5 + i);
      const decay = Math.pow(10, -3 / (t60 * ring * sr));
      const w = (2 * Math.PI * fr) / sr;
      const rise = Math.max(1, attack * sr);
      const slide = 0.08 * sr;
      let env = gain;
      let phase = 0;
      for (let n = 0; n < out.length; n++, env *= decay) {
        phase += w * bend ** Math.max(0, 1 - n / slide);
        out[n] += env * Math.sin(phase) * Math.min(1, n / rise);
      }
    });
    if (tremolo) for (let n = 0; n < out.length; n++) out[n] *= 1 - 0.5 * (0.5 - 0.5 * Math.cos((2 * Math.PI * tremolo * n) / sr));
    return peakTo(fadeOut(out, sr), 0.2 * (0.25 + 0.75 * i));
  };
}

// A low, round, muted note (nearly a sine, a quick decay): soft enough to say no without alarm.
const hum = voice(GLIDE_LOW, [[1, 1, 0.35], [2, 0.12, 0.12], [3, 0.04, 0.06]], 0.008);
// A clear, soft note in the chimes' register with a little second harmonic; `ask` is the same note lifting into
// place from a tone below.
const call = voice(CHIME_LOW, [[1, 1, 0.45], [2, 0.2, 0.15]], 0.004);
const ask = voice(CHIME_LOW, [[1, 1, 0.6], [2, 0.2, 0.2]], 0.004, 0, 2 ** (-2 / 12));
// A vibraphone: a metal bar (strong overtone at four times the note), its resonator's motor giving a slow tremolo.
const vibes = voice(CHIME_LOW / 2, [[1, 1, 1.1], [4, 0.22, 0.25], [9.9, 0.05, 0.06]], 0.002, 5.5);

/**
 * A soft brass note for the fanfare: harmonics 1 to 8 that open up as the note speaks (a horn starts dark and
 * brightens), held for `hold` seconds, then a short release. Not a convincing trumpet, a muted, rounded horn.
 */
function horn(hold: number) {
  return (o: PlayOptions, c: Context): Float32Array => {
    const sr = c.sampleRate;
    const f = k.noteIn(c.key, o.note ?? 1, GLIDE_LOW, c.sampleRate);
    const i = clamp01(o.intensity ?? 0.5);
    const length = Math.round((hold + 0.12 * (o.ring ?? 1)) * sr);
    const out = new Float32Array(length);
    const open = 0.04 * sr; // the brightening takes 40 ms
    const release = Math.round(0.12 * (o.ring ?? 1) * sr);
    for (let h = 1; h <= 8; h++) {
      const fh = f * h;
      if (fh >= 0.45 * sr) break;
      const w = (2 * Math.PI * fh) / sr;
      const top = Math.exp(-(h - 1) / (1.2 + 1.8 * i * (o.tone ?? 1))) / h;
      for (let n = 0; n < length; n++) {
        const bright = h === 1 ? 1 : Math.min(1, n / open);
        out[n] += top * bright * Math.sin(w * n);
      }
    }
    for (let n = 0; n < length; n++) out[n] *= Math.min(1, n / (0.012 * sr), (length - 1 - n) / release);
    return peakTo(out, 0.2 * (0.25 + 0.75 * i));
  };
}

/**
 * One electric-piano note (two-operator FM: a modulator at the note's own frequency whose depth dies away fast, so
 * the attack has a bell-like bite that mellows into a near-sine), for the chord stab.
 */
function epiano(f: number, i: number, tone: number, ring: number, sr: number): Float32Array {
  const out = new Float32Array(Math.round(Math.min(1.9, 0.6 * ring) * sr));
  if (f >= 0.45 * sr) return out;
  const w = (2 * Math.PI * f) / sr;
  const depth = 1.6 * tone * (0.4 + i);
  const index = (n: number) => depth * Math.exp(-n / sr / 0.05);
  const envelope = (n: number) => Math.exp(-n / sr / (0.16 * ring)) * Math.min(1, n / (0.002 * sr));
  // With the modulator at the note's own frequency, FM is exactly a sum of the note's harmonics,
  // sin(p + I sin p) = sum over h >= 1 of (J[h-1](I) + (-1)^h J[h+1](I)) sin(h p), with no end to them: above
  // Nyquist they fold back as wrong notes. Where every harmonic the rate cannot hold is negligible (all the designed
  // notes), the FM is computed directly, as approved; otherwise the sum is computed up to the last harmonic under
  // 0.45 of the rate and the rest left out.
  const top = Math.floor((0.45 * sr) / f);
  if (bessel(top, depth) < 1e-6) {
    for (let n = 0; n < out.length; n++) out[n] = Math.sin(w * n + index(n) * Math.sin(w * n)) * envelope(n);
    return out;
  }
  // The weights change with the index, which falls smoothly (50 ms), so they are computed every 0.25 ms and
  // interpolated between.
  const step = Math.max(1, Math.round(sr / 4000));
  const weights = (I: number) => Array.from({ length: top }, (_, j) => bessel(j, I) + (j % 2 ? -1 : 1) * bessel(j + 2, I));
  let [from, to] = [weights(index(0)), weights(index(step))];
  for (let n = 0; n < out.length; n++) {
    if (n % step === 0 && n) [from, to] = [to, weights(index(n + step))];
    const u = (n % step) / step;
    let x = 0;
    for (let h = 1; h <= top; h++) x += (from[h - 1] + u * (to[h - 1] - from[h - 1])) * Math.sin(h * w * n);
    out[n] = x * envelope(n);
  }
  return out;
}

/** The Bessel function of the first kind J[n](x), n >= 0, by its power series (x here is at most about 9). */
function bessel(n: number, x: number): number {
  let term = 1;
  for (let m = 1; m <= n && term > 0; m++) term *= x / 2 / m; // (x/2)^n / n!, a factor at a time: never overflows
  let sum = term;
  for (let m = 1; m < 40 && Math.abs(term) > 1e-17; m++) {
    term *= -(x * x) / 4 / (m * (m + n));
    sum += term;
  }
  return sum;
}

// The steps' intensities are relative to each phrase's own (`intensity` in the options below, 0.5 unless set).
export const motifs: Record<string, Entry> = family({
  question: phrase(
    'motifs',
    3,
    'question: two soft notes rising a fifth, the second lifting into place like a voice asking, left open',
    'asking something: a prompt, a confirmation dialog, a choice waiting to be made',
    [
      { sound: call, at: 0, note: 1, intensity: 0.45 },
      { sound: ask, at: 0.13, note: 5, intensity: 0.6 },
    ],
    { level: 0.063, wet: 0.3, gain: 0.42 },
  ),

  answer: phrase(
    'motifs',
    3,
    'answer: a plucked string falling from the fifth through the third to the home note, resolved',
    'a reply or a resolution: a question answered, a choice confirmed, a conversation turn received',
    [
      { sound: instruments.pluck, at: 0, note: 5, intensity: 0.5 },
      { sound: instruments.pluck, at: 0.1, note: 3, intensity: 0.5 },
      { sound: instruments.pluck, at: 0.2, note: 1, intensity: 0.6 },
    ],
    { level: 0.11 },
  ),

  yes: phrase(
    'motifs',
    3,
    'yes: two quick bright tine notes, a fourth up, light and certain',
    'agreeing: a choice accepted, an answer marked right, a permission granted',
    [
      { sound: k.sounds.tine, at: 0, note: 5, intensity: 0.5 },
      { sound: k.sounds.tine, at: 0.07, note: 8, intensity: 0.6 },
    ],
    { level: 0.058, gain: 0.5 },
  ),

  no: phrase(
    'motifs',
    3,
    'no: two low, round, muted notes stepping down, a gentle shake of the head',
    'a gentle refusal that is not an error: an answer marked wrong in a quiz, a choice that is not available, a declined invite',
    [
      { sound: hum, at: 0, note: 2, intensity: 0.5 },
      { sound: hum, at: 0.15, note: 1, intensity: 0.42 },
    ],
    { level: 0.125 },
  ),

  nudge: phrase(
    'motifs',
    3,
    'nudge: two soft taps of a spoon on a mug, the same note twice, the second quieter',
    'a soft reminder: an unfinished form, a draft left open, a gentle "still there?"',
    [
      { sound: instruments.mug, at: 0, note: 5, intensity: 0.4 },
      { sound: instruments.mug, at: 0.12, note: 5, intensity: 0.3 },
    ],
    { level: 0.072 },
  ),

  arpup: phrase(
    'motifs',
    3,
    'arpup: a plucked string running quickly up the chord, five notes to the tenth',
    'something opening up or going up: a menu expanding, a list loading in, a value increased',
    [1, 3, 5, 8, 10].map((note, i) => ({ sound: instruments.pluck, at: 0.045 * i, note, intensity: 0.4 + 0.05 * i })),
    { level: 0.07, gain: 0.45 },
  ),

  arpdown: phrase(
    'motifs',
    3,
    'arpdown: a marimba running quickly down the chord from the tenth to the home note',
    'something closing or going down: a menu collapsing, items cleared away, a value decreased',
    [10, 8, 5, 3, 1].map((note, i) => ({ sound: instruments.marimba, at: 0.045 * i, note, intensity: 0.6 - 0.05 * i })),
    { level: 0.075, gain: 0.55 },
  ),

  fanfare: phrase(
    'motifs',
    3,
    'fanfare: a soft horn call, three quick notes on the fifth and a held one on the octave',
    'a rare, proud moment: an achievement unlocked, a big milestone, a launch',
    [
      { sound: horn(0.07), at: 0, note: 5, intensity: 0.45 },
      { sound: horn(0.07), at: 0.1, note: 5, intensity: 0.45 },
      { sound: horn(0.07), at: 0.2, note: 5, intensity: 0.45 },
      { sound: horn(0.45), at: 0.3, note: 8, intensity: 0.6 },
    ],
    { level: 0.052, wet: 0.3, gain: 0.27 },
  ),

  // A chord on `note`, four notes, each an electric-piano note, strummed 6 ms apart so it does not hit as one click.
  stab: {
    family: 'motifs',
    batch: 3,
    about: 'stab: one soft chord, struck once on an electric piano and let go',
    use: 'a single musical accent: a card flipped over, a section revealed, a mode switched',
    level: 0.1,
    wet: 0.3,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const notes = k.chordIn(c.key, o.note ?? 1, CHORD_LOW, 4, c.sampleRate);
      const parts = notes.map((f, j) => ({ at: 0.006 * j, samples: epiano(f, i, o.tone ?? 1, o.ring ?? 1, c.sampleRate) }));
      const out = fadeOut(k.mix(parts, c.sampleRate), c.sampleRate);
      return peakTo(out, 0.1 * (0.4 + 0.6 * i) / 0.7 * k.levelOf(o));
    },
  },

  ready: phrase(
    'motifs',
    3,
    'ready: two vibraphone notes, the home note then its octave, the second left to shimmer',
    'something prepared and waiting for you: a download ready to open, a room ready to join, setup finished',
    [
      { sound: vibes, at: 0, note: 1, intensity: 0.45 },
      { sound: vibes, at: 0.16, note: 8, intensity: 0.6 },
    ],
    { level: 0.088, wet: 0.3, gain: 0.5 },
  ),
});
