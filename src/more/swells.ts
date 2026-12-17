// Swells: tuned motions beyond the core's fold, bloom, lift and settle.
import { family, fit, fits, k, type Entry } from './kit';
import { bandpass, clamp01, gainOf, peakTo } from './pads';

const { CHIME_LOW, GLIDE_LOW } = k.registers;

export const swells: Record<string, Entry> = family({
  // A cascade of tiny glassy notes falling through the chord from two octaves up, each quieter than the last, in
  // the shared reverb: a sparkle.
  shimmer: {
    family: 'swells',
    batch: 1,
    about: 'shimmer: a quick cascade of tiny glassy notes falling through the chord, a sparkle',
    use: 'something special appearing, rarely: a reward revealed, a celebration, a feature used for the first time',
    level: 0.085, // measured peak at the defaults
    wet: 0.6,
    render(o, c) {
      const d = o.note ?? 1;
      const degrees = [d + 14, d + 11, d + 9, d + 7, d + 4, d + 2, d];
      const random = k.seeded(c.seed);
      const notes = degrees.map((degree, i) => ({
        at: 0.055 * i + 0.012 * random(),
        samples: k.renderTinkle(k.noteIn(c.key, degree, k.registers.CHIME_LOW, c.sampleRate), (o.intensity ?? 0.12) * (1 - 0.09 * i), c.seed + i, c.sampleRate, 0.7 * (o.tone ?? 1), o.ring ?? 1),
      }));
      return k.scaleBy(k.mix(notes, c.sampleRate), k.levelOf(o));
    },
  },

  // A soft tone gliding up an octave and a fourth, slowly at first and faster near the top, with a breath of air
  // following it and growing louder all the way, landing on the tonic with a small struck note: an arrival, where
  // the core's lift is a symmetric slide with no landing.
  rise: {
    family: 'swells',
    batch: 3,
    about: 'rise: a tone and a breath of air sweeping up, growing, and landing on the home note with a small chime',
    use: 'building to an arrival: a page or panel coming in with emphasis, a step completed that leads to the next',
    level: 0.075,
    wet: 0.4,
    render(o, c) {
      const sr = c.sampleRate;
      const i = clamp01(o.intensity ?? 0.5);
      const tone = o.tone ?? 1;
      const tonic = k.noteIn(c.key, o.note ?? 1, CHIME_LOW, c.sampleRate);
      const from = k.noteIn(c.key, (o.note ?? 1) + 4, CHIME_LOW, c.sampleRate) / 4; // the fifth, an octave and a fourth below
      const seconds = o.seconds ?? 0.7;
      const arrive = 0.78; // the fraction of the length where it lands
      const out = new Float32Array(Math.max(2, Math.round(seconds * sr)));
      const random = k.seeded(c.seed);
      const air = bandpass(3, sr);
      let phase = 0;
      for (let n = 0; n < out.length; n++) {
        const t = n / out.length;
        const p = Math.min(1, t / arrive);
        const f = from * (tonic / from) ** (p * p); // eased in: slow at the bottom, quick into the top
        phase += (2 * Math.PI * f) / sr;
        // Each overtone only while it fits under Nyquist (a high note at a low rate).
        const s = Math.sin(phase) + (fits(2 * f, sr) ? 0.25 * tone * Math.sin(2 * phase) : 0) + (fits(3 * f, sr) ? 0.08 * tone * Math.sin(3 * phase) : 0);
        const noise = air(random() * 2 - 1, f * 4 * tone);
        // Growing to the landing, then a short fall that `ring` lengthens.
        const env = t < arrive ? p ** 2 : Math.exp(-(t - arrive) / (0.07 * (o.ring ?? 1)));
        out[n] = env * (s + (0.6 + i) * 1.5 * noise);
      }
      // The landing: a tinkle on the tonic, an octave up, struck as the sweep arrives.
      const land = k.renderTinkle(k.playable(k.unfolded(c.key, o.note ?? 1, CHIME_LOW) * 2, sr), 0.3 + 0.5 * i, c.seed, sr, 0.5 * tone, o.ring ?? 1);
      const mixed = k.mix([{ at: 0, samples: peakTo(fadeEnds(out, sr), 1) }, { at: arrive * seconds, samples: k.scaleBy(land, 3) }], sr);
      return peakTo(fadeEnds(fit(mixed, sr), sr), 0.075 * gainOf(i, 0.5) * k.levelOf(o));
    },
  },

  // Starts on the fifth above the home note and falls quickly, then slower and slower, into the tonic, which is left
  // to ring and die away, with a faint octave under it for weight: coming to rest, where the core's settle is a
  // symmetric slide that fades as it lands.
  fall: {
    family: 'swells',
    batch: 3,
    about: 'fall: a soft tone dropping from the fifth and easing into the home note, left to ring down to rest',
    use: 'winding down: a session ending, a timer finished for the day, a calm sign-out',
    level: 0.065,
    wet: 0.4,
    render(o, c) {
      const sr = c.sampleRate;
      const i = clamp01(o.intensity ?? 0.5);
      const tone = o.tone ?? 1;
      const tonic = k.noteIn(c.key, o.note ?? 1, GLIDE_LOW, c.sampleRate);
      // The fifth, an octave above. Where that is past what the rate can play, the guard moves the whole fall down.
      const from = k.playable(k.unfolded(c.key, (o.note ?? 1) + 4, GLIDE_LOW) * 2, sr);
      const seconds = o.seconds ?? 0.9;
      const out = new Float32Array(Math.max(2, Math.round(seconds * sr)));
      const glide = 0.4 * seconds; // reaches the tonic here
      let phase = 0;
      for (let n = 0; n < out.length; n++) {
        const t = n / sr;
        const p = Math.min(1, t / glide);
        const f = from * (tonic / from) ** (1 - (1 - p) ** 3); // eased out: fast at first, slow into the tonic
        phase += (2 * Math.PI * f) / sr;
        const bright = 0.3 * tone * (0.5 + i) * Math.exp(-t / 0.25);
        const s = Math.sin(phase) + 0.2 * Math.sin(phase / 2) + (fits(2 * f, sr) ? bright * Math.sin(2 * phase) : 0);
        const env = Math.min(1, t / 0.015) * Math.exp(-t / (0.35 * seconds * (o.ring ?? 1)));
        out[n] = env * s;
      }
      return peakTo(fadeEnds(out, sr), 0.065 * gainOf(i, 0.5) * k.levelOf(o));
    },
  },

  // Air through a broad filter that opens and rises while breathing in and closes and sinks while breathing out,
  // over a quiet hum of the home note and its fifth so it sits in the key: a slow swell in and out.
  breath: {
    family: 'swells',
    batch: 3,
    about: 'breath: a slow breath of air in and out, over a quiet hum of the home note',
    use: 'pacing a pause: a breathing exercise, a calm wait before something starts, a slow idle reminder',
    level: 0.07,
    wet: 0.3,
    render(o, c) {
      const sr = c.sampleRate;
      const i = clamp01(o.intensity ?? 0.5);
      const tone = o.tone ?? 1;
      const tonic = k.noteIn(c.key, o.note ?? 1, GLIDE_LOW, c.sampleRate);
      const out = new Float32Array(Math.max(2, Math.round((o.seconds ?? 1.6) * sr)));
      const random = k.seeded(c.seed);
      const filter = bandpass(2, sr);
      const turn = 0.55; // in for this fraction, out for the rest
      let p1 = 2 * Math.PI * random();
      let p2 = 2 * Math.PI * random();
      for (let n = 0; n < out.length; n++) {
        const t = n / out.length;
        const shape = t < turn ? Math.sin((Math.PI / 2) * (t / turn)) ** 2 : Math.sin((Math.PI / 2) * ((1 - t) / (1 - turn))) ** 2;
        // The filter follows the breath: from the 3rd harmonic of the tonic up to the 10th and back.
        const noise = filter(random() * 2 - 1, tonic * (3 + 7 * shape) * tone);
        p1 += (2 * Math.PI * tonic) / sr;
        p2 += (2 * Math.PI * tonic * 1.5) / sr;
        const hum = (Math.sin(p1) + (fits(1.5 * tonic, sr) ? 0.4 * Math.sin(p2) : 0)) * 0.35 * (o.ring ?? 1) ** 0.5;
        out[n] = shape * ((0.6 + 0.8 * i) * noise * 3 + hum);
      }
      return peakTo(fadeEnds(out, sr), 0.07 * gainOf(i, 0.5) * k.levelOf(o));
    },
  },
});

/** A 10 ms fade at the end, so the last sample is exactly 0, and the first sample set to 0. */
function fadeEnds(s: Float32Array, sr: number): Float32Array {
  const fade = Math.min(s.length - 1, Math.round(0.01 * sr));
  for (let n = 0; n <= fade; n++) s[s.length - 1 - n] *= n / Math.max(1, fade);
  s[0] = 0;
  return s;
}
