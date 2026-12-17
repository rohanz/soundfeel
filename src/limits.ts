// Every number a caller can pass in is checked here, once, where it enters (play, renderSound, keyNote, keyChord,
// define, pad, init, setLevel). One rule everywhere:
// - a value that is not a finite number throws a RangeError naming the option;
// - a finite number outside its documented range is clamped into it.
// play() turns the error into a console warning, because a page must not break over a sound. Past this point the
// renderers can trust their inputs, and every buffer and loop is bounded by the rendering limits.
import type { Feel, Mode, Noise, Part, Recipe } from './strike';
import type { PlayOptions } from './sounds';

type Range = readonly [number, number];

/** The documented ranges of the play options. */
export const OPTION_RANGES = {
  intensity: [0, 1],
  pitch: [0.25, 4],
  note: [-21, 29], // three scale-octaves down, four up: past that a note leaves the audible range
  level: [0, 2],
  ring: [0.3, 3],
  tone: [0.3, 3],
  seconds: [0.1, 2],
  wet: [0, 1],
} as const satisfies Record<string, Range>;

/** At most this many notes in an explicit chord (fold, bloom, pad). */
export const MAX_CHORD_NOTES = 8;

/** The finite number `value`, clamped to `range`; throws a RangeError naming `what` if it is not a finite number. */
export function finite(what: string, value: unknown, [lo, hi]: Range): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`${what} must be a finite number, not ${typeof value === 'string' ? `"${value}"` : String(value)}.`);
  }
  return Math.min(hi, Math.max(lo, value));
}

/** Play options with every number checked and clamped. Absent options stay absent. */
export function checkOptions(o: PlayOptions): PlayOptions {
  const out: PlayOptions = { ...o };
  for (const key of Object.keys(OPTION_RANGES) as (keyof typeof OPTION_RANGES)[]) {
    if (o[key] !== undefined) out[key] = finite(key, o[key], OPTION_RANGES[key]);
  }
  if (out.note !== undefined) out.note = Math.round(out.note);
  if (o.chord !== undefined) out.chord = checkChord(o.chord);
  return out;
}

/** An explicit chord: an array of note names (each checked by noteHz when used), at most MAX_CHORD_NOTES. */
export function checkChord(chord: unknown): string[] {
  if (!Array.isArray(chord)) throw new TypeError('chord must be an array of note names, like ["A3", "E4"].');
  if (chord.length > MAX_CHORD_NOTES) throw new RangeError(`chord may have at most ${MAX_CHORD_NOTES} notes.`);
  const notes = slots(chord);
  if (notes.some((n) => typeof n !== 'string')) throw new TypeError('chord must be an array of note names, like ["A3", "E4"].');
  return notes as string[];
}

/**
 * Every slot of a caller's array, holes included (as undefined), so a check over it cannot skip one: some(), every()
 * and map() skip holes, and `new Array(1)` would pass them all. Call only after bounding the length.
 */
export const slots = (list: readonly unknown[]): unknown[] => Array.from(list);

/** The documented ranges of define()'s defaults (`size` is what `pitch` is on play()). */
const FEEL_RANGES = { intensity: [0, 1], tone: [0.3, 3], size: [0.25, 4], ring: [0.3, 3] } as const satisfies Record<keyof Feel, Range>;

export function checkFeel(feel: Partial<Feel>): Partial<Feel> {
  const out: Partial<Feel> = {};
  for (const key of Object.keys(FEEL_RANGES) as (keyof Feel)[]) {
    if (feel[key] !== undefined) out[key] = finite(`defaults.${key}`, feel[key], FEEL_RANGES[key]);
  }
  return out;
}

// What a recipe may hold. Generous for sound design, but every number bounded, so no recipe can make the renderer
// allocate or loop past its 1.2 s buffer. The built-in recipes are all inside these (a test checks).
const MAX_PARTS = 16;
const MAX_MODES = 16;
const RECIPE = {
  level: [0, 1],
  at: [0, 1000],
  jitter: [0, 50],
  contactMs: [0.02, 20],
  g: [-4, 4],
  f: [20, 20000],
  ms: [0.1, 5000],
  from: [0.25, 4],
  glideMs: [0.1, 1000],
  q: [0.1, 50],
  attackMs: [0, 1000],
  low: [20, 8000],
} as const satisfies Record<string, Range>;

/** A recipe with every number checked and clamped; throws if its shape is wrong. Returns a new object. */
export function checkRecipe(recipe: Recipe): Recipe {
  const n = (path: string, value: unknown, range: Range) => finite(`recipe.${path}`, value, range);
  if (!recipe || !Array.isArray(recipe.parts) || recipe.parts.length < 1 || recipe.parts.length > MAX_PARTS) {
    throw new TypeError(`A recipe needs 1 to ${MAX_PARTS} parts.`);
  }
  return {
    about: String(recipe.about ?? ''),
    level: n('level', recipe.level, RECIPE.level),
    ...(recipe.tuned ? { tuned: true } : {}),
    ...(recipe.low !== undefined ? { low: n('low', recipe.low, RECIPE.low) } : {}),
    // A name only; define() checks that it is a material.
    ...(recipe.material !== undefined ? { material: String(recipe.material) } : {}),
    parts: (slots(recipe.parts) as Part[]).map((part, i): Part => {
      const p = `parts[${i}]`;
      if (!part || typeof part !== 'object') throw new TypeError(`recipe.${p} must be a part, like { at: 0, contactMs: 0.3, g: 1, modes: [...] }.`);
      if (!Array.isArray(part?.modes) || part.modes.length > MAX_MODES) throw new TypeError(`recipe.${p}.modes must be an array of at most ${MAX_MODES} modes.`);
      return {
        at: n(`${p}.at`, part.at, RECIPE.at),
        ...(part.jitter !== undefined ? { jitter: n(`${p}.jitter`, part.jitter, RECIPE.jitter) } : {}),
        contactMs: n(`${p}.contactMs`, part.contactMs, RECIPE.contactMs),
        g: n(`${p}.g`, part.g, RECIPE.g),
        modes: (slots(part.modes) as Mode[]).map((m, j): Mode => {
          const q = `${p}.modes[${j}]`;
          if (!m || typeof m !== 'object') throw new TypeError(`recipe.${q} must be a mode, like { f: 1800, ms: 10, g: 1 }.`);
          return {
            f: n(`${q}.f`, m.f, RECIPE.f),
            ms: n(`${q}.ms`, m.ms, RECIPE.ms),
            g: n(`${q}.g`, m.g, RECIPE.g),
            ...(m.from !== undefined ? { from: n(`${q}.from`, m.from, RECIPE.from) } : {}),
            ...(m.glideMs !== undefined ? { glideMs: n(`${q}.glideMs`, m.glideMs, RECIPE.glideMs) } : {}),
          };
        }),
        ...(part.noise ? { noise: checkNoise(part.noise, `${p}.noise`, n) } : {}),
      };
    }),
  };
}

function checkNoise(noise: Noise, path: string, n: (path: string, value: unknown, range: Range) => number): Noise {
  return {
    f: n(`${path}.f`, noise.f, RECIPE.f),
    q: n(`${path}.q`, noise.q, RECIPE.q),
    attackMs: n(`${path}.attackMs`, noise.attackMs, RECIPE.attackMs),
    ms: n(`${path}.ms`, noise.ms, RECIPE.ms),
    g: n(`${path}.g`, noise.g, RECIPE.g),
  };
}
