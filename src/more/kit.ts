// The catalogue's link to the core: one import, rewritten at build time so dist/more.js uses the core's own
// instance (see tsup.config.ts). Every catalogue file takes what it needs from here.
import { internals } from '../index';
import type { Recipe } from '../strike';
import type { PlayOptions, SoundDef } from '../sounds';

export const k = internals;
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
export type Entry = SoundDef & { family: Family; batch: number };

/** A struck sound from a recipe (the core's model). Follows the material and every dial, as the core's do. */
export function struck(family: Family, batch: number, recipe: Recipe, use: string, feel = {}, low?: number): Entry {
  return { ...k.mechanical(recipe, use, feel, low), family, batch };
}

/**
 * A texture from a recipe of noise grains: struck like the others, but not remade in the material (paper does not
 * become metal), so it renders as written whatever material the site uses. pitch, ring and tone work as usual.
 */
export function texture(family: Family, batch: number, recipe: Recipe, use: string, feel = {}): Entry {
  const def = k.mechanical(recipe, use, feel);
  return { ...def, family, batch, render: (o, c) => def.render(o, { ...c, material: 'plastic' }) };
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
        if (s.note !== undefined) options.note = (o.note ?? 1) - 1 + s.note;
        if (s.pitch !== undefined || o.pitch !== undefined) options.pitch = (s.pitch ?? 1) * (o.pitch ?? 1);
        if (s.intensity !== undefined) options.intensity = Math.min(1, s.intensity * scale);
        else if (o.intensity !== undefined) options.intensity = o.intensity;
        if (o.ring !== undefined) options.ring = o.ring;
        if (o.tone !== undefined) options.tone = o.tone;
        const context = { ...c, seed: c.seed + (s.seed ?? i) };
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

/** Registers a family's sounds. A name already in the catalogue (the same file imported twice) is skipped. */
export function registerAll(entries: Record<string, Entry>): void {
  for (const [name, def] of Object.entries(entries)) if (!k.registered(name)) k.register(name, def);
}
