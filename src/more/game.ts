// Game: cues for games and rewards, in the small square and triangle voices of old game consoles. Tuned ones play
// in the site's key from `note`, like the core's chimes. The voices are drawn as a few sine harmonics, never as a
// raw square, so nothing aliases at a low sample rate (each harmonic fades out as it nears Nyquist).
//
// `voices` and `synth` below are the small synth that game, timers and messages share: each sound is a list of
// voices, and every option reaches it the same way.
import { family, fit, k, type Entry, type Family, type PlayOptions } from './kit';

type Context = Parameters<Entry['render']>[1];

/** One voice: a tone (harmonics of `f`) or, with `q`, band-passed noise centred on `f`. Times in seconds. */
export type Voice = {
  at: number;
  /** Its length, released over the last few ms. */
  dur: number;
  f: number;
  /** Slides from f to this, linearly in pitch, over `glide` seconds (default: the whole voice). */
  to?: number;
  glide?: number;
  /** Harmonic amplitudes, 1st first (default a sine). */
  wave?: number[];
  /** Band-pass sharpness: makes this voice noise instead of a tone. */
  q?: number;
  attack?: number;
  /** Seconds to die away to -60 dB; absent, it holds. */
  t60?: number;
  g?: number;
  /** Vibrato: rate in Hz, depth in cents, and (optional) seconds over which the depth dies away. */
  vib?: [number, number, number?];
};

// Old-console waves as their first few harmonics: odd 1/k for a square, odd 1/k² alternating for a triangle.
export const SQUARE = [1, 0, 1 / 3, 0, 1 / 5, 0, 1 / 7];
export const PULSE = [1, 0.7, 0.45, 0.3, 0.2, 0.12]; // a narrow pulse: every harmonic, a nasal buzz
export const TRIANGLE = [1, 0, -1 / 9, 0, 1 / 25];

/**
 * Renders voices into one buffer, peak 1 (or silent). `bright` tilts the upper harmonics (tone and intensity),
 * `ring` lengthens every decaying voice. Every voice fades in and out, so the first and last samples are 0.
 */
export function voices(list: Voice[], sr: number, seed: number, bright = 1, ring = 1): Float32Array {
  const lengthOf = (v: Voice) => (v.t60 ? v.dur * ring : v.dur);
  const out = new Float32Array(Math.ceil(Math.max(...list.map((v) => v.at + lengthOf(v))) * sr) + 2);
  const random = k.seeded(seed);
  const nyq = 0.45 * sr;
  for (const v of list) {
    const start = Math.round(v.at * sr);
    const n = Math.round(lengthOf(v) * sr);
    const attack = Math.max(1, (v.attack ?? 0.003) * sr);
    const release = Math.max(1, Math.min(n / 2, 0.006 * sr));
    const decay = v.t60 ? 10 ** (-3 / (v.t60 * ring * sr)) : 1;
    const glide = Math.max(1, (v.glide ?? v.dur) * sr);
    const to = v.to ?? v.f;
    // Capped, so a bright setting never lifts an overtone above the fundamental.
    const wave = (v.wave ?? [1]).map((a, h) => (h ? Math.sign(a) * Math.min(1, Math.abs(a) * bright ** (h / 2)) : a));
    // Noise voices are brighter too: a wider band.
    const q = v.q ? v.q / Math.sqrt(bright) : 0;
    let amp = v.g ?? 1;
    let phase = 0;
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let i = 0; i < n && start + i < out.length; i++) {
      let f = v.f * (to / v.f) ** Math.min(1, i / glide);
      if (v.vib) f *= 2 ** ((v.vib[1] / 1200) * Math.sin((2 * Math.PI * v.vib[0] * i) / sr) * (v.vib[2] ? Math.exp(-i / (v.vib[2] * sr)) : 1));
      let s = 0;
      if (q) {
        // RBJ band-pass, recomputed per sample so the centre can glide; held below Nyquist so it stays stable.
        const w = (2 * Math.PI * Math.min(f, nyq)) / sr;
        const alpha = Math.sin(w) / (2 * q);
        const x = random() * 2 - 1;
        s = (alpha * x - alpha * x2 + 2 * Math.cos(w) * y1 - (1 - alpha) * y2) / (1 + alpha);
        [x2, x1, y2, y1] = [x1, x, y1, s];
      } else {
        phase = (phase + (2 * Math.PI * f) / sr) % (2 * Math.PI);
        for (let h = 0; h < wave.length; h++) {
          const hf = (h + 1) * f;
          if (hf < nyq) s += wave[h] * Math.min(1, (nyq - hf) / (0.05 * sr)) * Math.sin((h + 1) * phase);
        }
      }
      out[start + i] += s * amp * Math.min(1, i / attack, (n - 1 - i) / release);
      amp *= decay;
    }
  }
  let top = 0;
  for (const x of out) top = Math.max(top, Math.abs(x));
  return k.scaleBy(out, top > 1e-9 ? 1 / top : 0);
}

/**
 * A sound made of voices, with every option mapped the same way: `note` (tuned, through `n(degree)`, degree 1 being
 * the note) or `pitch` (untuned, through `p`), `intensity` (louder and brighter), `tone` (brighter or darker),
 * `ring` (longer decays), `seconds` (passed to the builder as `secs`, for sounds with a length), `level` and `off`.
 * The render is normalised to peak 1 before `level`, so the stated level is the measured peak at the defaults.
 */
export function synth(
  family: Family,
  about: string,
  use: string,
  { level, wet = 0, intensity: i0 = 0.5, low = k.registers.CHIME_LOW, seconds = 1 }: { level: number; wet?: number; intensity?: number; low?: number; seconds?: number },
  build: (b: { n: (degree: number) => number; p: number; secs: number; random: () => number }, o: PlayOptions) => Voice[],
): Entry {
  return {
    family,
    batch: 4,
    about,
    use,
    level,
    wet,
    render(o, c: Context) {
      const i = o.intensity ?? i0;
      const n = (degree: number) => k.noteIn(c.key, (o.note ?? 1) - 1 + degree, low, c.sampleRate);
      const list = build({ n, p: o.pitch ?? 1, secs: o.seconds ?? seconds, random: k.seeded(c.seed + 7) }, o);
      const bright = (o.tone ?? 1) * ((0.6 + 0.8 * i) / (0.6 + 0.8 * i0));
      const gain = (0.35 + 0.65 * i) / (0.35 + 0.65 * i0);
      return k.scaleBy(fit(voices(list, c.sampleRate, c.seed, bright, o.ring ?? 1), c.sampleRate), level * gain * k.levelOf(o));
    },
  };
}

const G = 'game' as const;
const { GLIDE_LOW, TINE_LOW } = k.registers;

export const game: Record<string, Entry> = family({
  // The classic pickup: a short note, then a fourth up, held and fading. Square voice.
  collect: synth(
    G,
    'collect: a quick square-wave blip and a higher note left to fade, the classic item pickup',
    'picking something up: an item collected, a point scored, a bonus taken in a game or a quiz',
    { level: 0.034 },
    ({ n }) => [
      { at: 0, dur: 0.065, f: n(5), wave: SQUARE },
      { at: 0.065, dur: 0.38, f: n(8), wave: SQUARE, t60: 0.4 },
    ],
  ),

  // A sweep up three octaves with a fast wobble, triangle voice: the classic power-up. `seconds` sets the sweep.
  powerup: synth(
    G,
    'powerup: a wobbling triangle-wave sweep rising three octaves',
    'gaining an ability: a power-up taken, a boost switched on, a feature upgraded in a game',
    { level: 0.045, seconds: 0.6, low: GLIDE_LOW },
    ({ n, secs }) => [{ at: 0, dur: secs, f: n(1), to: n(1) * 8, wave: TRIANGLE, vib: [16, 80], attack: 0.01 }],
  ),

  // A short pulse-wave chirp bending up about an octave, fast at first: a jump.
  jump: synth(
    G,
    'jump: a short pulse-wave chirp bending up, the classic platform jump',
    'a hop or a leap: a character jumping, skipping ahead, a small bounce in a playful interface',
    { level: 0.075, low: GLIDE_LOW },
    ({ n }) => [{ at: 0, dur: 0.17, f: n(1), to: n(1) * 2.3, glide: 0.12, wave: PULSE, t60: 0.3 }],
  ),

  // Taking damage: a noisy crunch over a square tone dropping two octaves. Untuned: no key, `pitch` sizes it.
  hit: synth(
    G,
    'hit: a noisy crunch over a square tone dropping fast, the sound of taking damage',
    'taking damage: a life lost, a wrong answer in a game, a collision',
    { level: 0.075 },
    ({ p }) => [
      { at: 0, dur: 0.09, f: 1800 * p, to: 500 * p, q: 0.8, t60: 0.09, attack: 0.001 },
      { at: 0, dur: 0.24, f: 420 * p, to: 95 * p, glide: 0.2, wave: SQUARE, t60: 0.3, g: 0.8, attack: 0.002 },
    ],
  ),

  // Six quick square notes jumping about the chord, ending high: an extra life.
  extralife: synth(
    G,
    'extralife: six quick square-wave notes leaping up the chord, the classic one-up',
    'a rare gift: an extra life, a free retry, a bonus credit added',
    { level: 0.035 },
    ({ n }) =>
      [3, 5, 10, 8, 9, 12].map((degree, i) => ({ at: 0.09 * i, dur: i === 5 ? 0.25 : 0.085, f: n(degree), wave: SQUARE, ...(i === 5 ? { t60: 0.3 } : {}) })),
  ),

  // Three notes falling by step, each sagging a little, then the last one held low with a slow sad wobble.
  gameover: synth(
    G,
    'gameover: a slow falling phrase in a triangle voice, the last note sagging and wobbling',
    'the end of a run: game over, time ran out on a challenge, a streak lost',
    { level: 0.05, low: GLIDE_LOW, intensity: 0.4 },
    ({ n }) => [
      ...[5, 4, 3].map((degree, i) => ({ at: 0.26 * i, dur: 0.24, f: n(degree), to: n(degree) * 0.985, wave: TRIANGLE, attack: 0.008 })),
      { at: 0.78, dur: 0.85, f: n(2), to: n(1), glide: 0.5, wave: TRIANGLE, vib: [5, 35], t60: 1.6, attack: 0.008 },
    ],
  ),

  // Three staccato notes stepping up, each with a tick of noise in front: a combo building.
  combo: synth(
    G,
    'combo: three punchy staccato notes stepping up, each with a crisp tick on the front',
    'a chain kept going: a combo or streak in a game, several right answers in a row',
    { level: 0.07 },
    ({ n }) =>
      [8, 9, 10].flatMap((degree, i) => [
        { at: 0.075 * i, dur: 0.012, f: 6000, q: 1.2, attack: 0.0005, g: 0.6 },
        { at: 0.075 * i, dur: i === 2 ? 0.2 : 0.05, f: n(degree), wave: PULSE, t60: i === 2 ? 0.25 : 0.08, attack: 0.001 },
      ]),
  ),

  // A fast trill between two high notes a third apart, glassy and fading: a star twinkling.
  star: synth(
    G,
    'star: a fast glassy trill between two high notes, twinkling as it fades',
    'a reward star: a rating earned, a favourite added in a game, a perfect score',
    { level: 0.05, low: TINE_LOW, wet: 0.4 },
    ({ n }) =>
      Array.from({ length: 14 }, (_, i) => ({ at: 0.035 * i, dur: 0.06, f: n(i % 2 ? 3 : 1), wave: [1, 0.15, 0.08], t60: 0.15, g: 0.94 ** i, attack: 0.002 })),
  ),

  // A fanfare: two short pickups on the fifth, then the chord an octave up, held: an achievement.
  achievement: synth(
    G,
    'achievement: a little fanfare, two quick notes and a held chord, in a square voice',
    'something earned for good: an achievement or badge unlocked, a course completed, a trophy',
    { level: 0.05, intensity: 0.45, low: GLIDE_LOW },
    ({ n }) => [
      { at: 0, dur: 0.09, f: n(5), wave: SQUARE },
      { at: 0.12, dur: 0.09, f: n(5), wave: SQUARE },
      ...[8, 10, 12].map((degree) => ({ at: 0.24, dur: 0.75, f: n(degree), wave: SQUARE, t60: 1.4, vib: [6, 12] as [number, number] })),
    ],
  ),

  // One tiny square blip: moving the cursor in a game menu.
  select: synth(
    G,
    'select: one tiny square-wave blip, a cursor moving in a game menu',
    'moving through a game menu: a cursor step, a choice highlighted, a tile selected',
    { level: 0.05 },
    ({ n }) => [{ at: 0, dur: 0.04, f: n(5), wave: SQUARE, t60: 0.1, attack: 0.001 }],
  ),
});
