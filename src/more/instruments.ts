// Instruments: tuned struck and plucked things. Each plays the scale degree in `note` in the site's key, like the
// core's tine. The struck ones are tuned recipes (the first mode is the note as written, for degree 1 in C); the
// plucked string is its own small model below.
import { family, k, struck, type Entry } from './kit';

const { TINE_LOW, CHIME_LOW, GLIDE_LOW } = k.registers;
const C4 = 261.63;
const C5 = 523.25;
const C6 = 1046.5;

export const instruments: Record<string, Entry> = family({
  // A marimba bar: wood, tuned so its first overtone is two octaves up (ratio about 3.9), with a resonator tube
  // under it that keeps the fundamental going; a soft yarn mallet, so a rounded attack.
  marimba: struck(
    'instruments',
    1,
    {
      about: 'marimba: a warm wooden bar struck with a soft mallet',
      level: 0.21,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 1.1,
          g: 1,
          modes: [{ f: C4, ms: 550, g: 1 }, { f: C4 * 3.93, ms: 90, g: 0.35 }, { f: C4 * 9.2, ms: 25, g: 0.12 }],
          noise: { f: 1200, q: 0.8, attackMs: 0.5, ms: 6, g: 0.08 },
        },
      ],
    },
    'a warm tuned note: steps of a friendly sequence, a gentle confirmation in a playful app',
    { intensity: 0.6 },
    GLIDE_LOW,
  ),

  // A wood block: a hollowed hardwood block hit with a stick. Short, hollow and tuned, with a hard attack.
  woodblock: struck(
    'instruments',
    1,
    {
      about: 'woodblock: a short, hollow, tuned knock on a hardwood block',
      level: 0.28,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.25,
          g: 1,
          modes: [{ f: C6, ms: 70, g: 1 }, { f: C6 * 1.53, ms: 40, g: 0.4 }, { f: C6 * 2.68, ms: 18, g: 0.25 }],
          noise: { f: 3000, q: 1, attackMs: 0.2, ms: 3, g: 0.2 },
        },
      ],
    },
    'a beat you count by: a metronome, a timer tick, the steps of a countdown',
    { intensity: 0.6 },
    TINE_LOW,
  ),

  // A triangle: a bent steel rod hit with a steel beater. Many close, slightly stretched partials that ring long and
  // blur any one pitch; the fundamental is weak.
  triangle: struck(
    'instruments',
    1,
    {
      about: 'triangle: a bright steel ding with a long shimmering ring',
      level: 0.14,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.15,
          g: 1,
          modes: [1, 2.03, 3.08, 4.15, 5.25, 6.4, 7.55].map((r, i) => ({ f: C6 * r, ms: [1100, 900, 800, 650, 550, 450, 350][i], g: [0.5, 1, 0.8, 0.7, 0.6, 0.5, 0.4][i] })),
          noise: { f: 8000, q: 1, attackMs: 0.1, ms: 3, g: 0.15 },
        },
      ],
    },
    'a bright ding for a rare moment that deserves it: a goal reached, a long timer finished',
    { intensity: 0.5 },
    TINE_LOW,
  ),

  // A spoon tapped on a ceramic mug: the cup's wall rings at a few bell-like modes, short, with a hard metal tick.
  mug: struck(
    'instruments',
    1,
    {
      about: 'mug: a spoon tapped on a ceramic mug, a homely clink',
      level: 0.2,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.15,
          g: 1,
          modes: [{ f: C6, ms: 260, g: 1 }, { f: C6 * 2.32, ms: 150, g: 0.5 }, { f: C6 * 3.94, ms: 80, g: 0.3 }],
          noise: { f: 5000, q: 1.5, attackMs: 0.1, ms: 2, g: 0.15 },
        },
      ],
    },
    'a small, homely confirmation: a casual app saying done, a break reminder, a toast in a cosy interface',
    { intensity: 0.5 },
    TINE_LOW,
  ),

  // A small gong: a low metal plate with inharmonic modes, hit with a soft mallet; its pitch bends up a little as
  // the first loud vibration dies (as a small opera gong does).
  gong: struck(
    'instruments',
    1,
    {
      about: 'gong: a small low gong, a soft hit that blooms and bends up slightly',
      level: 0.4,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 1.5,
          g: 1,
          modes: [1, 1.48, 2.03, 2.57, 3.2, 3.9].map((r, i) => ({
            f: (C4 / 2) * r,
            ms: [1200, 1000, 900, 700, 500, 400][i],
            g: [1, 0.6, 0.5, 0.35, 0.25, 0.15][i],
            ...(i === 0 ? { from: 0.96, glideMs: 150 } : {}),
          })),
          noise: { f: 400, q: 0.7, attackMs: 2, ms: 30, g: 0.1 },
        },
      ],
    },
    'marking a beginning or an end, rarely: a focus session starting or finishing, a meditation timer',
    { intensity: 0.5 },
    116.54, // Bb2: degree 1 in C is C3
  ),

  pluck: {
    family: 'instruments',
    batch: 1,
    about: 'pluck: one plucked string, bright at first and mellowing as it rings',
    use: 'a light tuned note with character: items in a list, a gentle notification in a musical or crafty app',
    level: 0.085,
    wet: 0.2,
    render: (o, c) => k.scaleBy(renderPluck(k.noteIn(c.key, o.note ?? 1, GLIDE_LOW, c.sampleRate), o.intensity ?? 0.6, c.seed, c.sampleRate, o.tone ?? 1, o.ring ?? 1), 0.085 * k.levelOf(o)),
  },

  // ---- Batch 3 ----

  // A kalimba tine: a steel tongue plucked by the thumb over a hollow wooden box. Unlike the music-box tine (C6, a
  // hard pluck, one far overtone) it sits two octaves lower and rings longer, the thumb is soft, the tongue's own
  // "plunk" overtone near 5.4 times the note is strong and dies fast, and the box adds a short hollow resonance.
  // No mode sits below the note: materials keep the lowest mode's pitch, so the note must be the lowest.
  kalimba: struck(
    'instruments',
    3,
    {
      about: 'kalimba: a thumb-plucked steel tongue on a hollow box, round and woody',
      level: 0.25,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.9,
          g: 1,
          modes: [
            { f: C4, ms: 900, g: 1 },
            { f: C4 * 5.4, ms: 90, g: 0.45 },
            { f: C4 * 1.5, ms: 35, g: 0.25 },
          ],
          noise: { f: 1400, q: 1.2, attackMs: 0.6, ms: 8, g: 0.12 },
        },
      ],
    },
    'a soft, friendly tuned note: steps of a tutorial, a gentle reply in a chat, a calm game',
    { intensity: 0.55 },
    GLIDE_LOW,
  ),

  // A vibraphone bar: aluminium, tuned 1 : 4 : 10, struck with a soft cord mallet. It rings for seconds (longer
  // than the strike model's 1.2 s allows, hence its own renderer below), and the motor's rotating discs in the
  // resonators give the slow tremolo that makes it a vibraphone.
  vibraphone: {
    family: 'instruments',
    batch: 3,
    about: 'vibraphone: a soft metal bar with a long ring and a slow, pulsing tremolo',
    use: 'a mellow, lingering tuned note: a calm completion, a gentle welcome, an evening or relaxed theme',
    level: 0.066,
    wet: 0.2,
    render: (o, c) =>
      k.scaleBy(renderVibes(k.noteIn(c.key, o.note ?? 1, CHIME_LOW, c.sampleRate), o.intensity ?? 0.5, c.sampleRate, o.tone ?? 1, o.ring ?? 1), 0.066 * k.levelOf(o)),
  },

  // A steel pan note: a hammered dent tuned so its overtones are the octave and the twelfth (1 : 2 : 3), struck
  // with a rubber-tipped stick. The octave is nearly as strong as the note, which is the pan's bright, nasal "pling".
  steeldrum: struck(
    'instruments',
    3,
    {
      about: 'steeldrum: a bright, sunny steel pan note with a strong octave',
      level: 0.145,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.7,
          g: 1,
          modes: [
            { f: C5, ms: 700, g: 1 },
            { f: C5 * 2, ms: 450, g: 0.85, from: 0.995, glideMs: 40 },
            { f: C5 * 3, ms: 250, g: 0.4 },
            { f: C5 * 4.02, ms: 120, g: 0.2 },
          ],
          noise: { f: 2500, q: 1, attackMs: 0.4, ms: 5, g: 0.06 },
        },
      ],
    },
    'a cheerful tuned note: a reward in a casual game, a holiday or summer theme, a playful success',
    { intensity: 0.55 },
    CHIME_LOW,
  ),

  // A singing bowl struck with a padded mallet: a thick brass bowl whose modes each come in two slightly different
  // pitches (the bowl is never perfectly round), so the long ring beats slowly. The note's twin is weak and just
  // above it: the note must stay the lowest mode (materials keep the lowest mode's pitch) and the strongest, so its
  // measured pitch stays on the note; the upper pairs are equal and beat fully.
  bowl: struck(
    'instruments',
    3,
    {
      about: 'bowl: a struck singing bowl, a soft low ring that beats and wavers as it fades',
      level: 0.2,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 2,
          g: 1,
          modes: [
            { f: C4, ms: 1300, g: 1 },
            { f: C4 * 1.004, ms: 1300, g: 0.25 },
            { f: C4 * 2.71, ms: 900, g: 0.45 },
            { f: C4 * 2.71 * 1.008, ms: 900, g: 0.45 },
            { f: C4 * 5.05, ms: 500, g: 0.2 },
            { f: C4 * 5.05 * 1.01, ms: 500, g: 0.15 },
            { f: C4 * 8.2, ms: 300, g: 0.08 },
          ],
          noise: { f: 600, q: 0.7, attackMs: 2, ms: 20, g: 0.05 },
        },
      ],
    },
    'a calm start or end: a breathing exercise, a meditation timer, a mindful break beginning',
    { intensity: 0.5 },
    GLIDE_LOW,
  ),

  // A cowbell: a thin bent steel box hit with a stick. Two strong, inharmonic modes about a fifth apart give its
  // clank; it is quickly damped by the hand that holds it.
  cowbell: struck(
    'instruments',
    3,
    {
      about: 'cowbell: a short, clanky metal tonk',
      level: 0.215,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.3,
          g: 1,
          modes: [
            { f: C5, ms: 260, g: 1 },
            { f: C5 * 1.48, ms: 220, g: 0.8 },
            { f: C5 * 2.63, ms: 120, g: 0.35 },
            { f: C5 * 3.04, ms: 140, g: 0.3 },
            { f: C5 * 4.45, ms: 80, g: 0.25 },
          ],
          noise: { f: 3500, q: 1.2, attackMs: 0.2, ms: 4, g: 0.15 },
        },
      ],
    },
    'a playful, slightly comic beat: a combo or streak in a game, a rhythm-game hit, a fun reminder',
    { intensity: 0.6 },
    CHIME_LOW,
  ),

  // A xylophone bar: rosewood, tuned 1 : 3 (a twelfth, not the marimba's two octaves), struck with a hard mallet,
  // and short: no long resonator note. Brighter, drier and higher than the marimba.
  xylophone: struck(
    'instruments',
    3,
    {
      about: 'xylophone: a bright, dry wooden note from a hard mallet',
      level: 0.165,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.25,
          g: 1,
          modes: [{ f: C5, ms: 260, g: 1 }, { f: C5 * 3, ms: 110, g: 0.45 }, { f: C5 * 6.2, ms: 40, g: 0.2 }],
          noise: { f: 4000, q: 1, attackMs: 0.2, ms: 3, g: 0.15 },
        },
      ],
    },
    'a crisp, playful tuned note: a correct answer in a quiz, a step in a kids app, a quick success',
    { intensity: 0.6 },
    CHIME_LOW,
  ),

  harp: {
    family: 'instruments',
    batch: 3,
    about: 'harp: one gut string plucked by a fingertip, round and long, with a soft glow',
    use: 'a graceful tuned note: a gentle welcome, a reveal, the start of something calm or elegant',
    level: 0.046,
    wet: 0.25,
    render: (o, c) =>
      k.scaleBy(renderHarp(k.noteIn(c.key, o.note ?? 1, CHIME_LOW, c.sampleRate), o.intensity ?? 0.5, c.sampleRate, o.tone ?? 1, o.ring ?? 1), 0.046 * k.levelOf(o)),
  },
});

/**
 * A vibraphone note: the bar's three tuned partials (1, 4 and 10 times the note) each dying away at its own rate,
 * the low one for seconds, under a 5.5 Hz tremolo that starts at full level so the attack is untouched. Played
 * long, then let go over the last quarter second (as the damper pedal does). `intensity` is louder and brings up
 * the upper partials, `tone` brighter or darker, `rings` longer or shorter. Peaks near 1 at intensity 0.5.
 */
function renderVibes(f: number, intensity: number, sr: number, tone: number, rings: number): Float32Array {
  const i = Math.min(1, Math.max(0, intensity));
  const out = new Float32Array(Math.round(Math.min(1.95, 1.9 * rings) * sr));
  const bright = (0.4 + 1.2 * i) * tone;
  // [ratio to the note, seconds to die away, gain]
  const partials = [[1, 2.6, 1], [4, 0.45, 0.3 * bright], [10, 0.08, 0.1 * bright]];
  for (const [ratio, t60, g] of partials) {
    if (f * ratio >= sr * 0.45) continue; // above what the rate can hold
    const decay = Math.pow(10, -3 / (t60 * rings * sr));
    const w = (2 * Math.PI * f * ratio) / sr;
    let env = g;
    for (let t = 0; t < out.length; t++, env *= decay) out[t] += env * Math.sin(w * t);
  }
  const trem = (2 * Math.PI * 5.5) / sr;
  const rise = 0.0015 * sr; // the cord mallet's soft contact
  const release = Math.round(0.25 * sr);
  let top = 0;
  for (let t = 0; t < out.length; t++) {
    out[t] *= (1 - 0.25 * (1 - Math.cos(trem * t))) * Math.min(1, t / rise, (out.length - 1 - t) / release);
    top = Math.max(top, Math.abs(out[t]));
  }
  return k.scaleBy(out, (0.35 + 0.65 * i) / 0.675 / (top || 1));
}

/**
 * A harp string: a sum of harmonics, as a string plucked near its middle by a fingertip makes (odd harmonics strong,
 * the even ones weak, falling off as 1/n²), each dying away faster the higher it is, so the note starts round and
 * ends almost pure. Different from renderPluck (a bright, short Karplus-Strong string an octave lower): softer
 * attack, fewer and darker harmonics, about 1.8 s of ring. `intensity` is louder and brighter, `tone` brighter or
 * darker, `rings` longer or shorter. Returns samples peaking near 1 at intensity 0.5, ending at exactly 0.
 */
function renderHarp(f: number, intensity: number, sr: number, tone: number, rings: number): Float32Array {
  const i = Math.min(1, Math.max(0, intensity));
  const seconds = Math.min(1.95, 1.8 * rings);
  const out = new Float32Array(Math.round(seconds * sr));
  // The finger's position: 0.45 of the way along suppresses the even harmonics without removing them.
  const at = 0.45;
  // Each harmonic up is this much weaker again: a harder pluck or a brighter tone keeps more of the top.
  const bright = Math.min(1, (0.45 + 0.45 * i) * tone);
  for (let n = 1; n <= 12; n++) {
    const fn = f * n;
    if (fn >= sr * 0.45) break; // above what the rate can hold
    const g = (Math.abs(Math.sin(n * Math.PI * at)) / (n * n)) * bright ** (n - 1);
    const t60 = (1.6 * rings) / (1 + 0.5 * (n - 1));
    const decay = Math.pow(10, -3 / (t60 * sr));
    const w = (2 * Math.PI * fn) / sr;
    let env = g;
    for (let t = 0; t < out.length; t++, env *= decay) out[t] += env * Math.sin(w * t);
  }
  let top = 0;
  for (const x of out) top = Math.max(top, Math.abs(x));
  // A 3 ms rise (the fingertip leaving the string), and a 30 ms fade to exactly 0 at the end. Louder with intensity.
  const gain = (0.35 + 0.65 * i) / 0.675 / (top || 1);
  const rise = 0.003 * sr;
  const fade = Math.round(0.03 * sr);
  for (let t = 0; t < out.length; t++) out[t] *= gain * Math.min(1, t / rise, (out.length - 1 - t) / fade);
  return out;
}

/**
 * A plucked string (Karplus-Strong): a burst of noise circulating in a delay line one period long, softened a little
 * on every pass, so it starts bright and mellows as it rings, as a real string does. The period is tuned exactly with
 * a first-order allpass for the fraction of a sample the delay line cannot hold. `intensity` brightens the pluck.
 * Returns samples peaking at 1, ringing about 1.2 s to silence (with a 20 ms fade at the end).
 */
export function renderPluck(f: number, intensity: number, seed: number, sr: number, tone = 1, rings = 1): Float32Array {
  const random = k.seeded(seed);
  // `rings` (the ring option) lengthens the decay; `tone` brightens the pluck. At 1, as approved.
  const out = new Float32Array(Math.round(1.1 * Math.min(rings, 1.7) * sr));
  // The string must be at least 5 samples long: the loop's averaging filter takes cos(pi f / sr) off the note on
  // every pass, so a shorter string (C7 at 8 kHz is 3.8 samples) dies within 2 ms. So at a low sample rate a very
  // high note drops by octaves until it fits, through playable() so the move is counted and a phrase of plucks moves
  // as one (the guard in src/sounds.ts). Also the bound for any caller: the delay line stays at most sr / 20
  // samples. At the designed notes and rates nothing moves.
  f = k.playable(f, sr, 0.2);
  // One pass round the loop is d samples of delay line, half a sample in the averaging filter, and `frac` in the
  // allpass: together exactly one period.
  const period = sr / f - 0.5;
  const d = Math.max(2, Math.floor(period - 0.1));
  const frac = period - d; // 0.1 to 1.1: kept away from 0 so the allpass stays well behaved
  // The allpass coefficient that delays the string's own frequency by exactly `frac` samples. The usual
  // (1 - frac) / (1 + frac) is exact only at 0 Hz: at short periods (a high note at a low sample rate) it left the
  // string up to 36 cents flat. At the designed notes (48 kHz, periods of 100 samples and more) the two differ by
  // under a hundredth of a cent.
  const w = (2 * Math.PI * f) / sr;
  const a = Math.sin((w * (1 - frac)) / 2) / Math.sin((w * (1 + frac)) / 2);
  const loss = 0.001 ** (1 / (f * 1.2 * rings)); // per pass, for about 1.2 s to -60 dB at this pitch
  // The excitation: one period of noise, lowpassed less the harder the pluck, then plucked a fifth of the way along
  // the string (a comb that removes every fifth harmonic, as a real pluck position does).
  // Two one-pole lowpass passes: a finger or soft pick, not a hiss (one pass at the earlier setting measured a
  // spectral centroid near 8 kHz on a C4 string).
  const bright = Math.min(0.9, (0.03 + 0.2 * Math.min(1, Math.max(0, intensity))) * tone);
  const burst = new Float32Array(d);
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < d; i++) burst[i] = lp2 += bright * ((lp += bright * (random() * 2 - 1 - lp)) - lp2);
  const line = new Float32Array(d);
  const at = Math.max(1, Math.round(d / 5));
  for (let i = 0; i < d; i++) line[i] = burst[i] - (i >= at ? burst[i - at] : 0);
  const short = d < 12; // see the high-pass below
  if (short) {
    const mean = line.reduce((s, x) => s + x, 0) / d;
    for (let i = 0; i < d; i++) line[i] -= mean;
  }
  let prev = 0;
  let apIn = 0;
  let apOut = 0;
  for (let n = 0; n < out.length; n++) {
    const i = n % d;
    const y = line[i]; // written d samples ago
    const avg = 0.5 * (y + prev);
    prev = y;
    apOut = a * avg + apIn - a * apOut;
    apIn = avg;
    out[n] = y;
    line[i] = apOut * loss;
  }
  // A short string's burst is a few samples, whose average is far from 0: the loop holds that offset (its slowest
  // mode, which only `loss` damps) as long as the note would ring, and on a string the averaging filter darkens fast
  // (a high note at a low rate) it outlasts the note as a low thump. Under 12 samples a period the burst's mean is
  // taken out (above) and a one-pole high-pass four octaves under the note takes what the loop's filters still turn
  // into that mode (a lower cutoff leaves its onset as a low thump of its own); above 12, the string renders as
  // approved.
  if (short) {
    const r = 1 - (2 * Math.PI * f) / 16 / sr;
    let x1 = 0;
    let y1 = 0;
    for (let n = 0; n < out.length; n++) {
      const x = out[n];
      out[n] = y1 = x - x1 + r * y1;
      x1 = x;
    }
  }
  let top = 0;
  for (const x of out) top = Math.max(top, Math.abs(x));
  // Normalised to peak 1, with a 4-sample rise (the burst starts at full) and a 20 ms fade to exactly 0 at the end.
  const fade = Math.round(0.02 * sr);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] / (top || 1)) * Math.min(1, (out.length - 1 - i) / fade, i / 4);
  return out;
}
