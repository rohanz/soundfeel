// Navigation: moving around an interface. Whooshes and swipes are filtered noise swept in time (small renderers
// below, `seconds` sets their length); tab, forward and back are tuned strikes; expand and collapse are one steady
// tone whose timbre opens or closes (the core's lift and settle move the pitch instead, bloom and fold a chord).
import { family, k, struck, type Entry, type PlayOptions } from './kit';

const { CHIME_LOW, GLIDE_LOW } = k.registers;
const C5 = 523.25;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * Loudness from intensity, against the sound's own default intensity `i0`: harder is louder (and each renderer
 * also makes it brighter). 1 at the default, so `level` is the measured peak there.
 */
export const drive = (o: PlayOptions, i0: number) => (0.3 + 0.7 * clamp01(o.intensity ?? i0)) / (0.3 + 0.7 * i0);

/**
 * White noise through a band-pass whose centre moves from f0 to f1 (in equal musical steps) and whose loudness
 * follows `env(t)`, t from 0 to 1. A topology-preserving state-variable filter, so it stays stable for any centre
 * below Nyquist (centres are held under 0.45 of the sample rate). Not normalised.
 */
export function sweptNoise(seconds: number, sr: number, seed: number, f0: number, f1: number, q: number, env: (t: number) => number): Float32Array {
  const random = k.seeded(seed);
  const out = new Float32Array(Math.max(2, Math.round(seconds * sr)));
  const top = 0.45 * sr;
  const lo = Math.min(Math.max(f0, 20), top);
  const hi = Math.min(Math.max(f1, 20), top);
  const r = 1 / (2 * Math.max(q, 0.1));
  let s1 = 0;
  let s2 = 0;
  for (let n = 0; n < out.length; n++) {
    const t = n / (out.length - 1);
    const g = Math.tan((Math.PI * lo * (hi / lo) ** t) / sr);
    const x = random() * 2 - 1;
    const hp = (x - (2 * r + g) * s1 - s2) / (1 + 2 * r * g + g * g);
    const bp = g * hp + s1;
    s1 = g * hp + bp;
    const lp = g * bp + s2;
    s2 = g * bp + lp;
    out[n] = bp * 2 * r * env(t);
  }
  return out;
}

/** Scales to peak `level` and fades the last `fadeMs` to exactly 0 (and the first 1 ms in), so no click at either end. */
export function finish(out: Float32Array, level: number, sr: number, fadeMs = 6): Float32Array {
  let top = 0;
  for (const x of out) top = Math.max(top, Math.abs(x));
  const fade = Math.max(1, Math.round((fadeMs / 1000) * sr));
  const rise = Math.max(1, Math.round(0.001 * sr));
  const scale = top > 0 ? level / top : 0;
  for (let i = 0; i < out.length; i++) out[i] *= scale * Math.min(1, (out.length - 1 - i) / fade, i / rise);
  return out;
}

/**
 * One steady tone made of harmonics whose brightness moves: harmonic h has gain exp(-(h - 1) / b), with b going from
 * `from` to `to` across the sound. A small low-pass "opening" or "closing" on a held note, as a filter sweep on a
 * soft synth pad does; the pitch stays put. Loudness follows `env(t)`. Not normalised.
 */
function opening(f: number, seconds: number, sr: number, from: number, to: number, env: (t: number) => number): Float32Array {
  const out = new Float32Array(Math.max(2, Math.round(seconds * sr)));
  for (let h = 1; h <= 8; h++) {
    if (f * h >= 0.45 * sr) break; // nothing above Nyquist
    // A detuned twin on every harmonic for a little movement, as in the core's glide.
    for (const [detune, w] of [[1, 1], [1.003, 0.6]]) {
      const step = (2 * Math.PI * f * h * detune) / sr;
      for (let n = 0; n < out.length; n++) {
        const t = n / (out.length - 1);
        const b = from + (to - from) * t;
        out[n] += (w * Math.sin(step * n + h) * Math.exp(-(h - 1) / Math.max(b, 0.05)) * env(t)) / h ** 0.3;
      }
    }
  }
  return out;
}

export const navigation: Record<string, Entry> = family({
  // Air rushing past, growing as it nears: the band-pass rises with it (a thing coming closer sounds brighter), the
  // loudness builds to a peak near the end, and it lands with a soft low thud.
  whooshin: {
    family: 'navigation',
    batch: 4,
    about: 'whooshin: a soft rush of air that builds and brightens, then lands with a low thud',
    use: 'something arriving on screen: a panel or sheet sliding in, a page entering, a drawer opening',
    level: 0.13,
    wet: 0,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const p = o.pitch ?? 1;
      const tone = o.tone ?? 1;
      const sr = c.sampleRate;
      const seconds = o.seconds ?? 0.34;
      const env = (t: number) => (t < 0.82 ? (t / 0.82) ** 2.2 : ((1 - t) / 0.18) ** 1.5);
      const air = sweptNoise(seconds, sr, c.seed, 300 * p, 1900 * p * tone * (0.8 + 0.4 * i), 2.5, env);
      // The landing: a soft low thud where the air peaks, ringing on a little after it (the panel coming to rest).
      // Without it the arrival measures like any short noise burst, since only what follows the peak is compared.
      const at = Math.round(0.8 * seconds * sr);
      const out = new Float32Array(Math.max(air.length, at + Math.round(0.16 * sr)));
      out.set(air);
      let top = 0;
      for (const x of air) top = Math.max(top, Math.abs(x));
      let phase = 0;
      for (let n = 0; at + n < out.length; n++) {
        const t = n / sr;
        phase += (2 * Math.PI * Math.min(110 * p * (1 + 0.3 * Math.exp(-t / 0.01)), 0.45 * sr)) / sr;
        out[at + n] += 0.5 * top * Math.sin(phase) * Math.min(1, t / 0.006) * Math.exp(-t / 0.04);
      }
      return finish(out, 0.13 * drive(o, 0.5) * k.levelOf(o), sr);
    },
  },

  // The opposite flight, and not just reversed: it starts at once and dies away slowly, falling low and wide (air
  // left behind, a lower, breathier band) rather than the narrow bright band of the arrival.
  whooshout: {
    family: 'navigation',
    batch: 4,
    about: 'whooshout: a breath of air that starts at once and falls away low and wide',
    use: 'something leaving the screen: a panel or sheet sliding out, a page exiting, a drawer closing',
    level: 0.075,
    wet: 0,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const p = o.pitch ?? 1;
      const tone = o.tone ?? 1;
      const env = (t: number) => Math.min(1, t / 0.04) * Math.exp(-4.5 * t);
      const s = sweptNoise(o.seconds ?? 0.42, c.sampleRate, c.seed, 1700 * p * tone * (0.8 + 0.4 * i), 220 * p, 0.6, env);
      return finish(s, 0.075 * drive(o, 0.5) * k.levelOf(o), c.sampleRate, 20);
    },
  },

  // A fingertip flicked across glass: skin sticks and slips, so the rub is grainy (noise chopped into a run of
  // grains) with a faint rising squeak in it (the stick-slip has a pitch, as a wet finger on a glass does). It
  // catches at once and is thrown off quickly. The squeak is what tells it from the core's smooth swishes.
  swipe: {
    family: 'navigation',
    batch: 4,
    about: 'swipe: a quick grainy fingertip flick across glass, with a faint rising squeak',
    use: 'a card swiped away: dismissing a card in a stack, swiping an item to archive, a carousel flicked',
    level: 0.095,
    wet: 0,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      const p = o.pitch ?? 1;
      const sr = c.sampleRate;
      const seconds = o.seconds ?? 0.16;
      const random = k.seeded(c.seed + 7);
      // Stick-slip grains, closer together as the flick speeds up.
      const grains = Array.from({ length: 14 }, (_, n) => ({ at: 0.05 + 0.9 * (n / 14) ** 0.8, g: 0.4 + 0.6 * random() }));
      const grain = (t: number) => Math.min(1, grains.reduce((a, gr) => a + gr.g * Math.exp(-(((t - gr.at) / 0.018) ** 2)), 0));
      const shape = (t: number) => Math.min(1, t / 0.12) * (1 - t) ** 1.2;
      const env = (t: number) => shape(t) * (0.15 + 0.85 * grain(t));
      const s = sweptNoise(seconds, sr, c.seed, 1400 * p, 3200 * p * (o.tone ?? 1) * (0.8 + 0.4 * i), 2.2, env);
      let top = 0;
      for (const x of s) top = Math.max(top, Math.abs(x));
      // The squeak: a thin tone rising 1.6 to 2.6 kHz, following the grains.
      let phase = 0;
      for (let n = 0; n < s.length; n++) {
        const t = n / s.length;
        phase += (2 * Math.PI * Math.min(1600 * p * (1 + 0.6 * t), 0.45 * sr)) / sr;
        s[n] += 0.35 * top * Math.sin(phase) * env(t);
      }
      return finish(s, 0.095 * drive(o, 0.5) * k.levelOf(o), sr);
    },
  },

  // A tab: a small wooden "pock", tuned, its pitch dropping into the note as a soft mallet's does on a hollow
  // body. Rounder and pitched where the core's tap is a dull unpitched fingertip, so a row of tabs can each take a
  // degree.
  tab: struck(
    'navigation',
    4,
    {
      about: 'tab: a small hollow wooden pock, tuned, its pitch dropping into the note',
      level: 0.21,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.7,
          g: 1,
          modes: [{ f: C5, ms: 70, g: 1, from: 1.35, glideMs: 8 }, { f: C5 * 2.01, ms: 25, g: 0.25 }],
          noise: { f: 1800, q: 1, attackMs: 0.4, ms: 3, g: 0.12 },
        },
      ],
    },
    'switching tabs or views in one place: a tab bar, a segmented control between pages, a view switcher (give each tab its own degree)',
    { intensity: 0.5 },
    CHIME_LOW,
  ),

  // Forward: two quick bright marimba-like taps a fifth apart, upward. Two clean events.
  forward: struck(
    'navigation',
    4,
    {
      about: 'forward: two quick bright taps stepping up a fifth',
      level: 0.23,
      tuned: true,
      parts: [
        { at: 0, contactMs: 0.35, g: 0.7, modes: [{ f: C5, ms: 110, g: 1 }, { f: C5 * 3.9, ms: 25, g: 0.3 }] },
        { at: 55, contactMs: 0.3, g: 1, modes: [{ f: C5 * 1.5, ms: 160, g: 1 }, { f: C5 * 1.5 * 3.9, ms: 30, g: 0.35 }] },
      ],
    },
    'going on: next step of a wizard, next page, continue (back is the pair)',
    { intensity: 0.5 },
    CHIME_LOW,
  ),

  // Back: not the forward reversed but one softer, longer, darker note that slides down a fourth into the
  // note: a single bend, struck with a felt mallet, an octave below forward (its first mode is the note in the glide register).
  back: struck(
    'navigation',
    4,
    {
      about: 'back: one soft, dark note bending down a fourth into place',
      level: 0.12,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 1.1,
          g: 1,
          modes: [{ f: C5 / 2, ms: 450, g: 1, from: 1.335, glideMs: 70 }, { f: C5, ms: 160, g: 0.3, from: 1.335, glideMs: 70 }],
        },
      ],
    },
    'going back: previous step, back to the list, return to where you were (forward is the pair)',
    { intensity: 0.7 },
    GLIDE_LOW,
  ),

  // Expand: a held soft tone whose timbre opens from dull to bright as the content unfolds, swelling then easing.
  expand: {
    family: 'navigation',
    batch: 4,
    about: 'expand: one soft held note that opens from dull to bright',
    use: 'more content opening in place: an accordion section, a row expanding to show details, show more',
    level: 0.1,
    wet: 0,
    render(o, c) {
      const f = k.noteIn(c.key, o.note ?? 1, GLIDE_LOW, c.sampleRate);
      const bright = (o.tone ?? 1) * (0.6 + 0.8 * clamp01(o.intensity ?? 0.5));
      const env = (t: number) => Math.sin(Math.PI * Math.min(1, t / 0.7) * 0.5) ** 2 * (t < 0.7 ? 1 : ((1 - t) / 0.3) ** 1.5);
      const s = opening(f, o.seconds ?? 0.3, c.sampleRate, 0.25, 2.6 * bright, env);
      return finish(s, 0.1 * drive(o, 0.5) * k.levelOf(o), c.sampleRate);
    },
  },

  // Collapse: starts bright and closes to dull as the content folds away, ending on a soft low bump an octave
  // down (the section shutting).
  collapse: {
    family: 'navigation',
    batch: 4,
    about: 'collapse: a bright note that closes to dull and ends on a soft low bump',
    use: 'content closing in place: an accordion section folding, details hidden, show less',
    level: 0.078,
    wet: 0,
    render(o, c) {
      const f = k.noteIn(c.key, o.note ?? 1, GLIDE_LOW, c.sampleRate);
      const sr = c.sampleRate;
      const seconds = o.seconds ?? 0.26;
      const bright = (o.tone ?? 1) * (0.6 + 0.8 * clamp01(o.intensity ?? 0.5));
      const env = (t: number) => Math.min(1, t / 0.05) * (1 - 0.75 * t);
      const body = opening(f, seconds, sr, 2.6 * bright, 0.25, env);
      // The bump: a short sine an octave below, its pitch falling a little, landing near the end.
      const bumpAt = Math.round(seconds * 0.78 * sr);
      const bumpLen = Math.round(0.07 * sr);
      const out = new Float32Array(Math.max(body.length, bumpAt + bumpLen));
      out.set(body);
      let top = 0;
      for (const x of body) top = Math.max(top, Math.abs(x));
      let phase = 0;
      for (let n = 0; n < bumpLen; n++) {
        const t = n / bumpLen;
        phase += (2 * Math.PI * (f / 2) * (1 + 0.15 * (1 - t) ** 3)) / sr;
        out[bumpAt + n] += 0.9 * top * Math.sin(phase) * Math.min(1, n / (0.004 * sr)) * Math.exp(-5 * t);
      }
      return finish(out, 0.078 * drive(o, 0.5) * k.levelOf(o), sr);
    },
  },
});
