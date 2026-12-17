// System: state changes of a device or a connection (connected, synced, powered on). Most are small electronic
// tones, since that is what such a change sounds like on real equipment; they are made by `electronic` below, a few sine
// voices with pitch glides. A relay or plug click, where there is one, is a core sound mixed in, so it follows the
// site's material.
import { family, fit, k, type Entry, type Family, type PlayOptions, type Recipe } from './kit';

type Context = Parameters<Entry['render']>[1];
type Placed = { at: number; samples: Float32Array };

/**
 * One electronic voice: a few partials (ratio to `f`, gain) under one envelope. The pitch starts at `f * from` and
 * settles on `f` in `glide` seconds, in equal musical steps. Times in seconds.
 */
export type Voice = {
  at: number;
  f: number;
  partials: [number, number][];
  attack: number;
  hold?: number;
  /** Seconds to die away to -60 dB after the hold. */
  decay: number;
  from?: number;
  glide?: number;
  g?: number;
};

/** Renders one voice. `bright` (1 as designed) scales each partial above the first by bright^index; `rings` the decay. */
function voice(v: Voice, sr: number, bright: number, rings: number): Float32Array {
  const decay = v.decay * rings;
  const hold = v.hold ?? 0;
  const out = new Float32Array(Math.max(1, Math.round((v.attack + hold + decay) * sr)));
  // A glide from above starts no higher than the rate can play, so a high note keeps its fundamental (at the
  // designed notes the start is far below, and unchanged).
  const from = Math.min(v.from ?? 1, Math.max(1, (0.45 * sr * 0.999) / v.f));
  const glide = Math.max(1e-3, v.glide ?? 1e-3);
  const fade = Math.max(1, Math.round(0.005 * sr));
  v.partials.forEach(([ratio, g], i) => {
    // A partial that would pass Nyquist at any moment of its glide is left out: it would fold back as a wrong note.
    if (v.f * ratio * Math.max(1, from) >= 0.45 * sr) return;
    const gain = g * Math.min(4, bright ** i);
    let phase = 0;
    for (let n = 0; n < out.length; n++) {
      phase += (2 * Math.PI * v.f * ratio * from ** Math.max(0, 1 - n / sr / glide)) / sr;
      out[n] += gain * Math.sin(phase);
    }
  });
  const a = Math.max(1, Math.round(v.attack * sr));
  const h = Math.round(hold * sr);
  for (let n = 0; n < out.length; n++) {
    // A raised-cosine rise (no click), a hold, an exponential fall to -60 dB, and a 5 ms fade to exactly 0.
    const env = n < a ? 0.5 - 0.5 * Math.cos((Math.PI * n) / a) : n < a + h ? 1 : 0.001 ** ((n - a - h) / (decay * sr));
    out[n] *= env * (v.g ?? 1) * Math.min(1, (out.length - 1 - n) / fade);
  }
  return out;
}

/**
 * A catalogue entry made of electronic voices. `design` lays out the voices for the options and context (so it can
 * tune them, and stretch their timing by `stretch`); `extra` adds samples such as a click, placed against the
 * voices' peak of 1. The result is normalised, so `level` is its peak at the defaults and `ring` and `tone` change
 * character, not loudness; `intensity` makes it louder and the voices brighter; `seconds`, where `span` (the
 * design's length as written) is given, stretches the timing.
 */
export function electronic(
  family: Family,
  about: string,
  use: string,
  { level, wet, intensity: base = 0.5, span, extra }: { level: number; wet: number; intensity?: number; span?: number; extra?: (o: PlayOptions, c: Context, stretch: number) => Placed[] },
  design: (o: PlayOptions, c: Context, stretch: number) => Voice[],
): Entry {
  return {
    family,
    batch: 4,
    about,
    use,
    level,
    wet,
    render(o, c) {
      const intensity = o.intensity ?? base;
      const stretch = span && o.seconds !== undefined ? o.seconds / span : 1;
      const bright = (o.tone ?? 1) * ((0.4 + intensity) / (0.4 + base));
      const random = k.seeded(c.seed);
      // Onsets after the first wander by up to a millisecond, so repeats are not machine-identical; pitch never does.
      const parts = design(o, c, stretch).map((v) => ({ at: Math.max(0, v.at * stretch + (v.at ? 0.002 * (random() - 0.5) : 0)), samples: voice(v, c.sampleRate, bright, o.ring ?? 1) }));
      const voices = normalised(k.mix(parts, c.sampleRate));
      const clicks = extra?.(o, c, stretch) ?? [];
      const all = clicks.length ? normalised(k.mix([{ at: 0, samples: voices }, ...clicks], c.sampleRate)) : voices;
      const loud = (0.3 + 0.7 * intensity) / (0.3 + 0.7 * base);
      return k.scaleBy(fit(all, c.sampleRate), level * loud * k.levelOf(o));
    },
  };
}

function normalised(s: Float32Array): Float32Array {
  let top = 0;
  for (const x of s) top = Math.max(top, Math.abs(x));
  return k.scaleBy(s, 1 / (top || 1));
}

/** A core sound as a click inside a tone design, peaking near `gain` against the voices' 1; it follows the material. */
export function click(name: 'tick' | 'click' | 'tap' | 'toggle' | 'detent', o: PlayOptions, c: Context, at: number, gain: number, options: PlayOptions = {}): Placed {
  const def = k.sounds[name];
  const own: PlayOptions = { ...options, ...(o.pitch !== undefined ? { pitch: (options.pitch ?? 1) * o.pitch } : {}) };
  return { at, samples: k.scaleBy(def.render(own, { ...c, seed: c.seed + 7 }), gain / def.level) };
}

const { CHIME_LOW, GLIDE_LOW } = k.registers;
/** A sine with a little second and third harmonic: a clean, rounded electronic tone. */
export const SOFT: [number, number][] = [[1, 1], [2, 0.18], [3, 0.05]];
/** Odd harmonics: the hollow, reedy tone of a small square-wave beeper. */
export const BEEP: [number, number][] = [[1, 1], [3, 0.3], [5, 0.12], [7, 0.05]];
/** A bright pip: a sine with strong low harmonics, as a small electronic chirp. */
const PIP: [number, number][] = [[1, 1], [2, 0.4], [3, 0.15], [4, 0.08]];
const note = (c: Context, degree: number, low: number) => k.noteIn(c.key, degree, low, c.sampleRate);

/** The round trip of sync: puffs of band-passed noise whose centre rises and comes back (the core's swish, both ways). */
const ROUND_TRIP: Recipe = {
  about: 'round trip',
  level: 1,
  parts: [1250, 1900, 2800, 1900, 1250].map((f, i) => ({ at: 17 * i, contactMs: 1, g: [0.6, 0.8, 1, 0.8, 0.6][i], modes: [], noise: { f, q: 1.6, attackMs: 8, ms: 22, g: 1 } })),
};

/** A noise recipe (no modes) placed among the voices at peak `gain`; pitch, tone and intensity reach it, as in a struck sound. */
export function noise(recipe: Recipe, o: PlayOptions, c: Context, at: number, gain: number): Placed {
  const s = k.render(recipe, { ...k.DEFAULT_FEEL, size: o.pitch ?? 1, tone: o.tone ?? 1, intensity: o.intensity ?? 0.5 }, c.seed, c.sampleRate);
  return { at, samples: k.scaleBy(normalised(s), gain) };
}

export const system: Record<string, Entry> = family({
  // A plug seating (a small snap) and two quick bright pips rising a fourth: the link is up.
  connect: electronic(
    'system',
    'connect: a small plug snap, then two quick bright pips rising a fourth',
    'something linked up: a device or account connected, back online, a peer joined the session',
    { level: 0.05, wet: 0.15, extra: (o, c) => [click('click', o, c, 0, 0.9, { intensity: 0.5 })] },
    (o, c) => [
        { at: 0.02, f: note(c, (o.note ?? 1) + 4, CHIME_LOW), partials: PIP, attack: 0.002, decay: 0.08 },
        { at: 0.085, f: note(c, (o.note ?? 1) + 7, CHIME_LOW), partials: PIP, attack: 0.002, hold: 0.015, decay: 0.25 },
      ],
  ),

  // A faint unplug tick, then one low soft tone sagging down a fifth as it fades: the line going quiet. Unlike
  // connect it is lower, duller and has one long slide, so it is not connect played backwards.
  disconnect: electronic(
    'system',
    'disconnect: a faint unplug tick, then one low soft tone sagging down a fifth as it fades',
    'a link lost or ended: a device disconnected, gone offline, a peer left the session',
    { level: 0.05, wet: 0.2, extra: (o, c) => [click('tap', o, c, 0, 0.5, { intensity: 0.4, pitch: 1.4 })] },
    (o, c) => {
        const to = note(c, o.note ?? 1, GLIDE_LOW);
        return [{ at: 0, f: to, from: note(c, (o.note ?? 1) + 4, GLIDE_LOW) / to, glide: 0.3, partials: [[1, 1], [2, 0.08]], attack: 0.012, hold: 0.05, decay: 0.42 }];
      },
  ),

  // A soft swish that rises and falls back (a round trip), then two pips an octave apart struck together: things
  // went there and back, and now line up.
  sync: electronic(
    'system',
    'sync: a soft swish there and back, then two pips an octave apart landing together',
    'everything up to date: a sync finished, changes merged, devices in step',
    { level: 0.06, wet: 0.25, extra: (o, c) => [noise(ROUND_TRIP, o, c, 0, 0.8)] },
    (o, c) => [o.note ?? 1, (o.note ?? 1) + 7].map((d, i) => ({ at: 0.11, f: note(c, d, CHIME_LOW), partials: PIP, attack: 0.002, hold: 0.01, decay: 0.3, g: i ? 0.6 : 1 })),
  ),

  // Three quick hollow beeps stepping up the chord: the small square-wave beeper of a device saying "sent".
  upload: electronic(
    'system',
    'upload: three quick hollow beeps stepping up the chord',
    'something sent up to a server: an upload finished, a backup done, a file published',
    { level: 0.05, wet: 0.1, span: 0.1 },
    (o, c) => [1, 3, 5].map((d, i) => ({ at: 0.05 * i, f: note(c, (o.note ?? 1) + d - 1, CHIME_LOW), partials: BEEP, attack: 0.003, hold: 0.025, decay: i === 2 ? 0.14 : 0.05 })),
  ),

  // A short falling flick into a round low "thock" with a soft tap under it: something landing in its place.
  downloaded: electronic(
    'system',
    'downloaded: a quick falling flick that lands as a round low thock',
    'something arrived on the device: a download finished, a file saved, an offline copy ready',
    { level: 0.07, wet: 0.1, extra: (o, c) => [click('tap', o, c, 0.05, 0.5, { intensity: 0.5 })] },
    (o, c) => {
        const f = note(c, o.note ?? 1, GLIDE_LOW);
        return [
          { at: 0, f: f * 4, from: 1.5, glide: 0.05, partials: [[1, 1]], attack: 0.01, decay: 0.05, g: 0.35 },
          { at: 0.05, f, from: 1.6, glide: 0.018, partials: [[1, 1], [2, 0.3], [3, 0.1]], attack: 0.002, decay: 0.22 },
        ];
      },
  ),

  // Two soft low tones falling a third, slowly, the second quieter: a polite reminder, not an alarm.
  batterylow: electronic(
    'system',
    'batterylow: two soft low tones falling a third, unhurried, the second quieter',
    'a gentle warning that something is running out: battery low, storage nearly full, a quota almost used',
    { level: 0.05, wet: 0.2, span: 0.38 },
    (o, c, s) => [
        { at: 0, f: note(c, (o.note ?? 1) + 2, GLIDE_LOW), partials: SOFT, attack: 0.04 * s, hold: 0.12 * s, decay: 0.3 },
        { at: 0.38, f: note(c, o.note ?? 1, GLIDE_LOW), partials: SOFT, attack: 0.04 * s, hold: 0.14 * s, decay: 0.45, g: 0.7 },
      ],
  ),

  // A relay click, then a low tone that spins up from an octave below and swells open (a fifth and octave join):
  // equipment warming up.
  poweron: electronic(
    'system',
    'poweron: a relay click, then a low tone spinning up into its note and swelling open',
    'something starting up, rarely: an app or device switched on, a session begun, a feature enabled for good',
    { level: 0.07, wet: 0.3, span: 0.3, extra: (o, c) => [click('toggle', o, c, 0, 0.5, { intensity: 0.5 })] },
    (o, c, s) => {
        const f = note(c, o.note ?? 1, GLIDE_LOW);
        return [
          { at: 0.03, f, from: 0.5, glide: 0.35 * s, partials: [[1, 1], [2, 0.3], [3, 0.08]], attack: 0.3 * s, hold: 0.1 * s, decay: 0.55 },
          { at: 0.25, f: f * 1.5, partials: SOFT, attack: 0.2 * s, hold: 0.1 * s, decay: 0.5, g: 0.35 },
          { at: 0.3, f: f * 2, partials: SOFT, attack: 0.15 * s, hold: 0.1 * s, decay: 0.45, g: 0.3 },
        ];
      },
  ),

  // A bright tone that collapses down an octave in a fifth of a second, like a screen switched off, and a dull
  // relay click as it goes. The reverse of poweron in shape (falling and fading, click last), not just in pitch.
  poweroff: electronic(
    'system',
    'poweroff: a tone that collapses down an octave and dies, then a dull relay click',
    'something shutting down, rarely: an app or device switched off, a session ended, a feature disabled',
    { level: 0.05, wet: 0.2, extra: (o, c) => [click('detent', o, c, 0.21, 0.6, { intensity: 0.5, pitch: 0.8 })] },
    (o, c) => {
        const f = note(c, o.note ?? 1, GLIDE_LOW);
        return [{ at: 0, f, from: 2, glide: 0.2, partials: [[1, 1], [2, 0.4], [4, 0.12]], attack: 0.004, hold: 0.03, decay: 0.22 }];
      },
  ),
});
