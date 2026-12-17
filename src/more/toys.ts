// Toys: springs, squeakers, whistles and wind-up things, for playful interfaces. The clicky ones are struck recipes
// (the core's model); the voiced ones (boing, squeak, slidewhistle) are small renders of their own below.
import { family, k, struck, type Entry, type PlayOptions } from './kit';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The shared finish for the voiced toys: normalised to peak 1, a 3 ms rise (the waveforms start mid-cycle), a fade
 * to exactly 0 over the last `fadeMs`, then scaled to `level`. `intensity` plays harder (louder) against the default
 * 0.6, which is the stated level.
 */
function finish(out: Float32Array, sr: number, level: number, o: PlayOptions, fadeMs: number): Float32Array {
  let top = 0;
  for (const x of out) top = Math.max(top, Math.abs(x));
  const hard = clamp01(o.intensity ?? 0.6);
  const gain = (level * k.levelOf(o) * (0.35 + 0.65 * hard)) / (0.35 + 0.65 * 0.6) / (top || 1);
  const rise = Math.max(1, Math.round(0.003 * sr));
  const fade = Math.max(1, Math.round((fadeMs / 1000) * sr));
  for (let i = 0; i < out.length; i++) out[i] *= gain * Math.min(1, i / rise, (out.length - 1 - i) / fade);
  return out;
}

/** Sum of harmonics 1..count of `phase` with amplitudes `amp(n)`, leaving out any at or above 0.45 of the rate. */
function harmonics(phase: number, f: number, sr: number, count: number, amp: (n: number) => number): number {
  let y = 0;
  for (let n = 1; n <= count && n * f < 0.45 * sr; n++) y += amp(n) * Math.sin(n * phase);
  return y;
}

/**
 * A door-stop spring flicked: a low, buzzy twang whose pitch swings up as the coil springs back and wobbles fast
 * while it shakes (the vibrato dies away with the swing). `pitch` scales the spring, `tone` and `intensity` make
 * the buzz brighter, `ring` how long it shakes.
 */
function renderBoing(o: PlayOptions, sr: number): Float32Array {
  const ring = o.ring ?? 1;
  const f0 = 150 * (o.pitch ?? 1) * (o.off ? 0.8 : 1);
  // Harmonic rolloff: a soft flick is nearly a sine, a hard one buzzes.
  const bright = 1.2 + 3 * clamp01(o.intensity ?? 0.6) * (o.tone ?? 1);
  const decay = 0.2 * ring;
  const out = new Float32Array(Math.round(Math.min(2, 0.9 * ring) * sr));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const wobble = 0.14 * Math.exp(-t / 0.22) * Math.sin(2 * Math.PI * 10.5 * t);
    const f = f0 * (1 + 0.45 * (1 - Math.exp(-t / 0.05))) * (1 + wobble);
    phase += (2 * Math.PI * f) / sr;
    out[i] = harmonics(phase, f, sr, 10, (n) => Math.exp(-(n - 1) / bright)) * Math.exp(-t / decay);
  }
  return out;
}

/**
 * A rubber squeeze toy: air forced past a small reed, a buzzy whistle that jumps up as the squeeze builds, then
 * sags as the air runs out. Squeezing harder (intensity) is louder, higher and buzzier. `seconds` is the squeeze.
 */
function renderSqueak(o: PlayOptions, sr: number, seed: number): Float32Array {
  const random = k.seeded(seed);
  const hard = clamp01(o.intensity ?? 0.6);
  const seconds = o.seconds ?? 0.2;
  const f0 = 1050 * (o.pitch ?? 1) * (o.off ? 0.8 : 1) * (0.9 + 0.17 * hard);
  const bright = (0.8 + 1.6 * hard) * (o.tone ?? 1);
  const length = Math.min(2, seconds + 0.05);
  const out = new Float32Array(Math.round(length * sr));
  let phase = 0;
  let air = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const u = t / seconds;
    // Pitch: up fast as the squeeze builds, a slow sag after; the reed flutters a little.
    const f = f0 * (0.78 + 0.22 * Math.min(1, t / 0.035)) * (1 - 0.12 * Math.max(0, u - 0.4)) * (1 + 0.012 * Math.sin(2 * Math.PI * 37 * t));
    phase += (2 * Math.PI * f) / sr;
    air += 0.3 * (random() * 2 - 1 - air); // a little breath under the reed
    const env = Math.min(1, t / 0.012) * Math.max(0, Math.min(1, (length - t) / 0.06));
    out[i] = env * (harmonics(phase, f, sr, 6, (n) => Math.exp(-(n - 1) / bright)) + 0.25 * air);
  }
  return out;
}

/**
 * A slide whistle pushed up: a breathy, nearly pure flute tone gliding up about an octave and a half, easing in
 * and out of the slide, with a little vibrato from the player's breath. `seconds` is the slide, `tone` the breath.
 */
function renderSlideWhistle(o: PlayOptions, sr: number, seed: number): Float32Array {
  const random = k.seeded(seed);
  const seconds = o.seconds ?? 0.45;
  const hard = clamp01(o.intensity ?? 0.6);
  const from = 480 * (o.pitch ?? 1);
  // `off` slides down instead: the same whistle pulled back.
  const [a, b] = o.off ? [from * 2.9, from] : [from, from * 2.9];
  const breath = 0.12 * (o.tone ?? 1) * (0.6 + 0.8 * hard);
  const length = Math.min(2, seconds + 0.08);
  const out = new Float32Array(Math.round(length * sr));
  let phase = 0;
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const u = Math.min(1, t / seconds);
    const ease = u * u * (3 - 2 * u);
    const f = Math.min(0.45 * sr, a * Math.pow(b / a, ease) * (1 + 0.007 * Math.sin(2 * Math.PI * 5.5 * t)));
    phase += (2 * Math.PI * f) / sr;
    lp += 0.25 * (random() * 2 - 1 - lp);
    const env = Math.min(1, t / 0.03) * Math.max(0, Math.min(1, (length - t) / 0.07));
    out[i] = env * (Math.sin(phase) + (2 * f < 0.45 * sr ? 0.12 * hard * Math.sin(2 * phase) : 0) + breath * lp * (1 + Math.sin(phase)));
  }
  return out;
}

// A small rattle's beads: sixteen grains in two shakes, at fixed but uneven times (each hit's jitter moves them).
const GRAINS = [0, 5, 11, 15, 22, 27, 36, 48, 190, 195, 202, 207, 213, 221, 230, 244];

export const toys: Record<string, Entry> = family({
  boing: {
    family: 'toys',
    batch: 2,
    about: 'boing: a door-stop spring flicked, a buzzy twang that swings up and wobbles',
    use: 'a playful bounce: a fun button, a mascot poked, an elastic overscroll in a playful app',
    level: 0.097,
    wet: 0,
    render: (o, c) => finish(renderBoing(o, c.sampleRate), c.sampleRate, 0.097, o, 40),
  },

  squeak: {
    family: 'toys',
    batch: 2,
    about: 'squeak: a rubber squeeze toy, a short buzzy whistle that jumps up and sags',
    use: 'a playful press: a cute button, a pet or mascot tapped, a like in a playful app',
    level: 0.037,
    wet: 0,
    render: (o, c) => finish(renderSqueak(o, c.sampleRate, c.seed), c.sampleRate, 0.037, o, 20),
  },

  slidewhistle: {
    family: 'toys',
    batch: 2,
    about: 'slidewhistle: a breathy whistle sliding up an octave and a half',
    use: 'going up, playfully: a level gained, something launched, a score climbing',
    level: 0.034,
    wet: 0.2,
    render: (o, c) => finish(renderSlideWhistle(o, c.sampleRate, c.seed), c.sampleRate, 0.034, o, 20),
  },

  // A clockwork toy wound by its key: two turns, each a run of pawl clicks over the ratchet, the spring a little
  // tighter (higher) on the second turn.
  windup: struck(
    'toys',
    2,
    {
      about: 'windup: a toy key wound two turns, a run of small ratchet clicks each',
      level: 0.3,
      parts: [0, 42, 82, 120, 156, 300, 338, 374, 408, 440].map((at, i) => {
        const up = i < 5 ? 1 : 1.08;
        return {
          at,
          jitter: 3,
          contactMs: 0.12,
          g: [0.7, 0.9, 1, 0.9, 0.75][i % 5],
          modes: [{ f: 3300 * up, ms: 9, g: 1 }, { f: 5300 * up, ms: 5, g: 0.5 }, { f: 1150 * up, ms: 22, g: 0.45 }],
          noise: { f: 2400, q: 1, attackMs: 4, ms: 10, g: 0.15 },
        };
      }),
    },
    'winding up: something getting ready, a timer being set, a charge building',
    { intensity: 0.55 },
  ),

  // A baby's rattle shaken twice: plastic beads in a hollow shell, a dense spray of tiny bright hits with the shell
  // sounding under them.
  rattle: struck(
    'toys',
    2,
    {
      about: 'rattle: a small rattle shaken twice, a spray of beads in a hollow shell',
      level: 0.3,
      parts: GRAINS.map((at, i) => ({
        at,
        jitter: 3,
        contactMs: 0.1,
        g: [1, 0.6, 0.8, 0.5, 0.7, 0.45, 0.4, 0.25][i % 8],
        modes: [{ f: 4600 + 350 * (i % 3), ms: 6, g: 1 }, { f: 7300, ms: 4, g: 0.5 }, { f: 1250, ms: 30, g: 0.35 }],
        noise: { f: 6000, q: 0.8, attackMs: 0.2, ms: 5, g: 0.4 },
      })),
    },
    'a playful nudge: a gentle reminder, shake to refresh, a hint that something wants attention',
    { intensity: 0.55 },
  ),

  // A tin clicker toy: a bowed steel tab in a tin frame, pressed (it snaps through with a bright click) and let go (it
  // snaps back, a little duller). The tin frame rings briefly each time.
  clicker: struck(
    'toys',
    2,
    {
      about: 'clicker: a tin clicker toy pressed and let go, a bright click and its answer',
      level: 0.3,
      parts: [
        {
          at: 0,
          contactMs: 0.1,
          g: 1,
          modes: [{ f: 2900, ms: 35, g: 1 }, { f: 4700, ms: 22, g: 0.7 }, { f: 7600, ms: 10, g: 0.4 }, { f: 1500, ms: 40, g: 0.3 }],
        },
        {
          at: 110,
          jitter: 10,
          contactMs: 0.18,
          g: 0.7,
          modes: [{ f: 2500, ms: 30, g: 1 }, { f: 4100, ms: 18, g: 0.6 }, { f: 1500, ms: 40, g: 0.35 }],
        },
      ],
    },
    'counting one: a tally kept, a counter stepped, a vote cast',
    { intensity: 0.6 },
  ),
});
