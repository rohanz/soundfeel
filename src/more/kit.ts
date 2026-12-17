// The catalogue's link to the core: one import, rewritten at build time so dist/more.js uses the core's own
// instance (see tsup.config.ts). Every catalogue file takes what it needs from here.
import { internals } from '../index';
import type { Recipe } from '../strike';
import type { PlayOptions, SoundDef } from '../sounds';

// The catalogue reaches the core only through `k`, so its notes are placed here, once, for every renderer: moved by
// octaves into what the sample rate can play, the whole sound together (the core's `playable`; tuned recipes get
// the same in the core's mechanical()). Each takes the sample rate in use, so a renderer cannot forget it. A
// renderer that makes partials above its note drops each one at or above NYQUIST of the rate (see `fits`).
export const k = {
  ...internals,
  /** `share`: the highest the note may be, as a share of the rate, for a voice that needs more samples a period. */
  noteIn: (key: Context['key'], degree: number, low: number, sr: number, share?: number) =>
    internals.playable(internals.noteIn(key, degree, low), sr, share),
  chordIn: (key: Context['key'], degree: number, low: number, size: number, sr: number) =>
    internals.chordIn(key, degree, low, size).map((f) => internals.playable(f, sr)),
  noteHz: (name: string, sr: number) => internals.playable(internals.noteHz(name), sr),
  /** A note in the key, not yet placed: for a sound that derives another note from it (an octave up, say) and
   * passes that through `playable` (placing an already placed note would move it twice). */
  unfolded: internals.noteIn,
  /** An explicit chord (note names), each note times `by`, placed. */
  chordHz: (names: string[], sr: number, by = 1) => names.map((n) => internals.playable(internals.noteHz(n) * by, sr)),
};
/** The share of the sample rate a partial must stay under (the core drops struck modes there too). */
export const NYQUIST = 0.45;
/** Whether a partial at f Hz can be rendered cleanly at this sample rate. */
export const fits = (f: number, sr: number) => f < NYQUIST * sr;
export type { PlayOptions, Recipe, SoundDef };
type Context = Parameters<SoundDef['render']>[1];

/**
 * The catalogue's families, in the order the docs and the demo list them. An agent picks a family, then a sound.
 */
export const FAMILIES = [
  'objects',
  'instruments',
  'percussion',
  'textures',
  'nature',
  'toys',
  'game',
  'messages',
  'navigation',
  'input',
  'media',
  'system',
  'timers',
  'motifs',
  'sequences',
  'swells',
  'pads',
] as const;
export type Family = (typeof FAMILIES)[number];

/**
 * A catalogue sound: a SoundDef with its family and the batch it arrived in. A batch is approved as a whole or sound
 * by sound; `approved` in index.ts is the record.
 */
export type Entry = Omit<SoundDef, 'family'> & { family: Family; batch: number };

/** A struck sound from a recipe (the core's model). Follows the material and every dial, as the core's do. */
export function struck(family: Family, batch: number, recipe: Recipe, use: string, feel = {}, low?: number): Entry {
  return { ...k.mechanical(recipe, use, feel, low), family, batch };
}

/**
 * A texture from a recipe of noise grains: struck like the others, but not remade in the material (paper does not
 * become metal), so it renders as written whatever material the site uses. pitch, ring and tone work as usual.
 */
export function texture(family: Family, batch: number, recipe: Recipe, use: string, feel = {}): Entry {
  // Through the recipe rather than a wrapper, so recipeOf() hands the fixed material on to a define()d copy.
  return { ...k.mechanical({ ...recipe, material: 'plastic' }, use, feel), family, batch };
}

/** Any sound, core or catalogue, that a phrase step can play. */
type Playable = Pick<SoundDef, 'render'>;

/** One step of a phrase: a sound at a time, with its own options. */
export type Step = {
  /** The sound: a core or catalogue sound, or a render of its own. */
  sound: Playable | ((o: PlayOptions, c: Context) => Float32Array);
  /** Seconds from the start. */
  at: number;
  /** For a tuned sound: the degree, counted from the phrase's note (1 is the note itself). */
  note?: number;
  /** For an untuned sound: its size (1 as designed). */
  pitch?: number;
  intensity?: number;
  /** The seed offset for this step; defaults to its index. */
  seed?: number;
};

/**
 * A phrase: steps of other sounds laid out in time (sequences, motifs, timers, game cues). Every option reaches it
 * the same way: `note` moves the tuned steps (they keep their intervals), `pitch` scales the untuned steps' size,
 * `intensity` scales every step's (against the phrase's own `intensity`), `ring` and `tone` pass to every step that
 * takes them, `seconds` stretches or squeezes the timing (against `span`, the time of the last step), material
 * reaches every struck step, and `level` and `off` apply to the whole. At their defaults each changes nothing, so a
 * phrase renders exactly as written.
 */
export function phrase(
  family: Family,
  batch: number,
  about: string,
  use: string,
  steps: Step[],
  { level, wet = 0, gain = 1, intensity = 0.5 }: { level: number; wet?: number; gain?: number; intensity?: number },
): Entry {
  const span = Math.max(...steps.map((s) => s.at)) || 1;
  return {
    family,
    batch,
    about,
    use,
    level,
    wet,
    render(o, c) {
      const stretch = o.seconds !== undefined ? o.seconds / span : 1;
      const scale = o.intensity !== undefined ? o.intensity / intensity : 1;
      const parts = steps.map((s, i) => {
        // Only options that are set are passed on: an absent option is the step's own default.
        const options: PlayOptions = {};
        // A tuned step plays its own degree moved by the phrase's note. A guarded sound gets the move through the
        // context (RenderContext.shift), as the public range of `note` would clamp it (a phrase at note 29 asks its
        // steps for 31, 33 and more, and the guard moves the whole phrase by octaves if the rate cannot play them);
        // a step's own render function is not guarded and takes the moved degree directly.
        const shift = s.note !== undefined ? (o.note ?? 1) - 1 : 0;
        if (s.note !== undefined) options.note = typeof s.sound === 'function' ? s.note + shift : s.note;
        if (s.pitch !== undefined || o.pitch !== undefined) options.pitch = (s.pitch ?? 1) * (o.pitch ?? 1);
        if (s.intensity !== undefined) options.intensity = Math.min(1, s.intensity * scale);
        else if (o.intensity !== undefined) options.intensity = o.intensity;
        if (o.ring !== undefined) options.ring = o.ring;
        if (o.tone !== undefined) options.tone = o.tone;
        const context = { ...c, seed: c.seed + (s.seed ?? i), ...(shift && typeof s.sound !== 'function' ? { shift } : {}) };
        const samples = typeof s.sound === 'function' ? s.sound(options, context) : s.sound.render(options, context);
        return { at: s.at * stretch, samples };
      });
      return k.scaleBy(fit(k.mix(parts, c.sampleRate), c.sampleRate), gain * k.levelOf(o));
    },
  };
}

/** Every sound stays under 2.1 s. A phrase stretched by `seconds` and `ring` past 2 s is cut there with a 40 ms fade. */
export function fit(s: Float32Array, sr: number, seconds = 2): Float32Array {
  const max = Math.round(seconds * sr);
  if (s.length <= max) return s;
  const out = s.slice(0, max);
  const fade = Math.round(0.04 * sr);
  for (let i = 0; i < fade; i++) out[max - 1 - i] *= i / fade;
  return out;
}

/**
 * A family's record of sounds, each guarded as it is made (limits.ts through the core's guard), so every definition
 * checks its options and context whoever calls it: play(), a phrase that plays it as a step, or a site calling
 * `render` on an exported definition, in any bundle and whether or not this copy is the one registered. Each family
 * file wraps its record in this.
 */
export function family<T extends Record<string, Entry>>(entries: T): T {
  for (const def of Object.values(entries)) k.guard(def);
  return entries;
}

/**
 * Registers a family's sounds, then points the record at the registered definitions. dist/more.js and each
 * dist/more/<family>.js carry their own copies of the definitions, so whichever is imported first registers its copy
 * and a later one skips the name; pointing the later record at the registered copy keeps one definition per name,
 * whatever the import order.
 */
export function registerAll(entries: Record<string, Entry>): void {
  for (const [name, def] of Object.entries(entries)) {
    if (!k.registered(name)) k.register(name, def);
    entries[name] = k.catalogued(name) as Entry; // the catalogue's, even if the site defined the name first
  }
}
