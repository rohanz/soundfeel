// The palette: every named sound, what it is for, and how it is rendered from
// the play options. Pure (no browser APIs), so `renderSound` can be measured in
// unit tests and drawn on the demo page from the exact code that plays.
//
// Default settings were chosen by ear with these sounds playing alongside each
// other. Keep them unless re-auditioned.
import { checkFeel, checkOptions, checkRecipe, finite } from './limits';
import { checkMaterial, madeOf, type MaterialName } from './materials';
import { recipes } from './recipes';
import { DEFAULT_FEEL, peak, render, type Feel, type Recipe } from './strike';
import { chordIn, COLLECT_RATE, HIGHEST_SHARE, noteHz, noteIn, parseKey, placing, placingNow, playable, type Key, type Scale } from './music';
import { renderBell, renderBloom, renderFold, renderGlide, renderTinkle } from './tones';

/** How to play a sound. Every field is optional; each sound has its own good defaults. */
export type PlayOptions = {
  /** 0 to 1: how hard. Louder and brighter as it rises. Mechanical sounds, tinkle, bell, success, notify, error. */
  intensity?: number;
  /** Object size for the untuned mechanical sounds: 1.3 is a smaller part (higher), 0.8 a bigger one. */
  pitch?: number;
  /** Scale degree in the current key: 1 is the tonic, 8 the octave above. Tuned sounds only; always in key. */
  note?: number;
  /** An explicit chord for fold and bloom, low to high, as note names like ['A3', 'E4', 'G4', 'C5']. Overrides `note`. */
  chord?: string[];
  /** Multiplies the sound's own level. 1 is as designed; keep it at or under 1. */
  level?: number;
  /** The "turning off" version for a state change: softer and lower for mechanical sounds; the opposite move for swells (lift and settle swap, bloom and fold swap). */
  off?: boolean;

  // Tuning by ear. The defaults are the tested ones; these are for an owner adjusting what they hear.
  /** Mechanical sounds: how long it rings, against its own default. 0.8 is drier, 1.3 rings on. 0.3 to 3. */
  ring?: number;
  /** Mechanical sounds: how short the contact is, against its own default. Above 1 is harder and brighter, below 1 softer and duller (little change on the low thuds and none on the swishes). 0.3 to 3. */
  tone?: number;
  /** Swells (fold, bloom, lift, settle): length in seconds (fold 0.24, bloom 0.3, lift and settle 0.32). 0.1 to 2. */
  seconds?: number;
  /** How much goes to the shared reverb, 0 to 1. Defaults: tinkle and success 0.7, bell and notify 0.5, every other sound 0. */
  wet?: number;
};

export type Family = 'mechanical' | 'chime' | 'swell' | 'cue';

/** What a sound needs from outside to render: the key, the material, the sample rate and a seed for its variation. */
export type RenderContext = {
  key: Scale;
  material: MaterialName;
  sampleRate: number;
  seed: number;
  /**
   * Internal: degrees a phrase moves its step by, added to the step's own checked `note`. A public `note` is held to
   * -21..29; a phrase at note 29 asks its steps for 31, 33 and more, which the rate's fold then places by frequency
   * (clamping each step back to 29 would collapse the phrase to one pitch). Not for sites.
   */
  shift?: number;
};

export type SoundDef = {
  family: Family;
  /** What it sounds like, in one line. */
  about: string;
  /** When to use it, in one line. */
  use: string;
  /** Roughly how loud it peaks at its default settings (full scale is 1). The tests hold each sound to this. */
  level: number;
  /** How much goes to the shared reverb, 0 to 1. */
  wet: number;
  /** A struck sound's recipe and default feel, for recipeOf(). Absent for sounds not made from a recipe. */
  recipe?: Recipe;
  defaults?: Partial<Feel>;
  render(options: PlayOptions, context: RenderContext): Float32Array;
};

/**
 * Any sound the registry holds: a core SoundDef, or a catalogue sound, which carries its catalogue family's name
 * instead (soundfeel/more). Kept apart from SoundDef so the core's `family` stays its four names.
 */
export type AnySound = Omit<SoundDef, 'family'> & { family: string };

// The definitions guard() (below) has already wrapped. Declared here, before the palette is built and guarded.
const GUARDED = new WeakSet<object>();

// Registers: the lowest Hz that degree 1 may sit at, per kind of sound (see keyNote).
export const TINE_LOW = 698.46; // F5, so the tine's designed pitch (C6) is its degree 1 in C
export const CHIME_LOW = 466.16; // Bb4: degree 1 in C is C5
export const GLIDE_LOW = 233.08; // Bb3: degree 1 in C is C4, the glide's designed bottom note
export const CHORD_LOW = 174.61; // F3: chord roots sit between F3 and E4, as the swells were designed
/** Pad chords sit an octave under the swells. */
export const PAD_LOW = 116.54;

const OFF_SOFTER = 0.65; // the "off" version's level (and intensity) against "on"
const OFF_LOWER = 0.8; // and its size, for untuned mechanical sounds

export const scaleBy = (s: Float32Array, g: number) => {
  if (g !== 1) for (let i = 0; i < s.length; i++) s[i] *= g;
  return s;
};
export const levelOf = (o: PlayOptions) => Math.max(0, o.level ?? 1) * (o.off ? OFF_SOFTER : 1);
// Options arrive checked and clamped (limits.ts, through `guarded` below), so the renderers use them as they are.
const clamp01 = (x: number) => Math.min(1, Math.max(0, x)); // for intensities scaled inside a sound
// The tuning dials, each a multiplier on the sound's own setting (1, the default, changes nothing) or a length.
const ringOf = (o: PlayOptions) => o.ring ?? 1;
const toneOf = (o: PlayOptions) => o.tone ?? 1;
const secondsOf = (o: PlayOptions, standard: number) => o.seconds ?? standard;
// How many tuned settings each sound remembers the peak scaling for (see peakKept): bounds the memory a page that
// varies its tuning continuously can use. Recomputing an evicted one gives the same number, so this never changes a sound.
const KEPT_SETTINGS = 32;

/**
 * Makes a mechanical sound from a recipe. `feel` is its default setting. A
 * tuned recipe plays the scale degree in `note`: its pitch is moved by the
 * size dial, from the frequency of its first mode (the note as written).
 */
export function mechanical(recipe: Recipe, use: string, feel: Partial<Feel> = {}, low = CHIME_LOW): SoundDef {
  const base: Feel = { ...DEFAULT_FEEL, ...feel };
  const written = recipe.parts[0]?.modes[0]?.f ?? 1;
  const register = recipe.low ?? low;
  // A note that glides down into place starts `from` times higher: it is folded low enough for that start to be
  // playable too (under 0.44 of the rate), or it would be silent until it came under.
  const share = Math.min(HIGHEST_SHARE, 0.44 / Math.max(1, recipe.parts[0]?.modes[0]?.from ?? 1));
  // Ring and tone change how a hit sounds, not how loud it peaks: a longer ring builds up a higher peak, so a tuned
  // hit is scaled to keep the default's peak at full intensity. At 1, untouched. The scaling is measured at the
  // sound's own size, whatever size is being played, so it depends only on the key below: a render never depends
  // on what was rendered before it. Kept for the last KEPT_SETTINGS settings.
  const keepPeak = new Map<string, number>();
  const peakKept = (made: Recipe, material: MaterialName, tuned: Feel, sr: number) => {
    if (tuned.tone === base.tone && tuned.ring === base.ring) return 1;
    const key = `${material} ${tuned.tone} ${tuned.ring} ${sr}`;
    let k = keepPeak.get(key);
    if (k === undefined) {
      const full = (f: Feel) => peak(render(made, { ...f, size: base.size, intensity: 1 }, 1, sr)) || 1;
      k = full(base) / full(tuned);
      if (keepPeak.size >= KEPT_SETTINGS) keepPeak.delete(keepPeak.keys().next().value!);
      keepPeak.set(key, k);
    }
    return k;
  };
  return {
    family: 'mechanical',
    about: recipe.about,
    use,
    // render() balances a recipe to `level` at full intensity and turns softer hits down by this curve.
    level: recipe.level * (0.2 + 0.8 * base.intensity ** 1.5),
    wet: 0,
    recipe: recipe.tuned ? { ...recipe, low: register } : recipe,
    defaults: feel,
    render(o, c) {
      const size = recipe.tuned
        ? playable(noteIn(c.key, o.note ?? 1, register), c.sampleRate, share) / written // folded only when unplayable
        : base.size * (o.pitch ?? 1) * (o.off ? OFF_LOWER : 1);
      const intensity = clamp01(o.intensity ?? base.intensity) * (o.off ? OFF_SOFTER : 1);
      // The off version is softer through intensity (which also dulls it), so level is not lowered again here.
      const feel = { ...base, size, intensity, tone: base.tone * toneOf(o), ring: base.ring * ringOf(o) };
      const material = recipe.material ?? c.material; // a recipe with its own material keeps it (Recipe.material)
      const made = madeOf(recipe, material);
      const gain = Math.max(0, o.level ?? 1) * peakKept(made, material, feel, c.sampleRate);
      return scaleBy(render(made, feel, c.seed, c.sampleRate), gain);
    },
  };
}

// Every note a core chime, swell or cue plays goes through playable() for the rate in use, explicit chords included:
// a note the rate cannot play is moved by octaves into what it can, never left to render as silence. Notes already
// inside are returned unchanged, so the designed sounds are untouched (test/pitch.test.ts).
const at = (f: number, c: RenderContext) => playable(f, c.sampleRate);
const chordOf = (o: PlayOptions, c: RenderContext) =>
  (o.chord?.length ? o.chord.map(noteHz) : chordIn(c.key, o.note ?? 1, CHORD_LOW)).map((f) => at(f, c));
// A glide's low end, placed with room for the octave it glides to.
const glideLow = (o: PlayOptions, c: RenderContext) => playable(noteIn(c.key, o.note ?? 1, GLIDE_LOW), c.sampleRate, HIGHEST_SHARE / 2);

// Lays `parts` into one buffer, each starting `at` seconds in.
export function mix(parts: { at: number; samples: Float32Array }[], sr: number): Float32Array {
  const length = Math.max(...parts.map((p) => Math.round(p.at * sr) + p.samples.length));
  const out = new Float32Array(length);
  for (const { at, samples } of parts) out.set(samples.map((x, i) => x + out[Math.round(at * sr) + i]), Math.round(at * sr));
  return out;
}

// Built inside one function call marked pure, so a bundler can drop the whole palette from a build that uses only
// the key helpers: bundlers keep any top-level call or property access, in case it has side effects.
export const sounds = /* @__PURE__ */ (() => guardAll({
  // ---- Mechanical: the struck-object model (recipes.ts). ----
  detent: mechanical(recipes.detent, 'the hover sound: the pointer arriving on links and buttons', { intensity: 0.29, tone: 1.12, size: 0.84, ring: 0.85 }),
  notch: mechanical(recipes.notch, 'a step that lands: a stepper, a pager, a slider settling on a value', { intensity: 0.75 }),
  rocker: mechanical(recipes.rocker, 'a switch with weight: turning a setting or a panel on or off', { intensity: 0.7 }),
  tine: mechanical(recipes.tine, 'a small tuned pluck: keys of a toy keyboard, one note per item in a sequence', { intensity: 0.58 }, TINE_LOW),
  click: mechanical(recipes.click, 'a button press: submit, add, confirm', { intensity: 0.5 }),
  tap: mechanical(recipes.tap, 'a light press that should barely register: tabs, chips, segmented controls', { intensity: 0.45 }),
  knock: mechanical(recipes.knock, 'something solid arriving: a dropped item landing, a drawer closing', { intensity: 0.6 }),
  toggle: mechanical(recipes.toggle, 'a checkbox or switch changing state (use off for unchecking)', { intensity: 0.6 }),
  // Default intensities first set by measured loudness against the ones above, then approved by ear.
  tick: mechanical(recipes.tick, 'a step of something adjustable: a slider with few steps, a stepper, a progress step', { intensity: 0.35 }),
  copy: mechanical(recipes.copy, 'copying: to the clipboard, saving a link, duplicating', { intensity: 0.45 }),
  pickup: mechanical(recipes.pickup, 'starting to drag something (knock is the drop)', { intensity: 0.45 }),
  dismiss: mechanical(recipes.dismiss, 'brushing something aside: closing a toast, removing a chip or a filter', { intensity: 0.5 }),
  send: mechanical(recipes.send, 'sending something off: a message, a form, a share', { intensity: 0.5 }),
  discard: mechanical(recipes.discard, 'deleting: moving to the bin, removing an item for good', { intensity: 0.5 }),

  // ---- Chimes: single tuned notes that ring, in the shared reverb. ----
  tinkle: {
    family: 'chime',
    about: 'tinkle: one small glassy note, a struck tine left to ring for half a second',
    use: 'a gentle note for something appearing or completing; rising degrees for a sequence',
    level: 0.06,
    wet: 0.7,
    render: (o, c) =>
      scaleBy(renderTinkle(at(noteIn(c.key, o.note ?? 1, CHIME_LOW), c), o.intensity ?? 0.07, c.seed, c.sampleRate, 0.15 * toneOf(o), ringOf(o)), levelOf(o)),
  },
  bell: {
    family: 'chime',
    about: 'bell: a small tuned bell with a slow warble, rings for over a second',
    use: 'something that deserves attention but not alarm: a message, a reminder',
    level: 0.076,
    wet: 0.5,
    render: (o, c) =>
      scaleBy(renderBell(at(noteIn(c.key, o.note ?? 1, CHIME_LOW), c), o.intensity ?? 0.3, c.seed, c.sampleRate, 0.4 * toneOf(o), ringOf(o)), levelOf(o)),
  },

  // ---- Swells and glides: a chord or a tone that moves. ----
  fold: {
    family: 'swell',
    about: 'fold: a chord played in reverse, swelling into its root',
    // It starts quiet: a press is answered by the struck sound played with it (see renderFold).
    use: 'going somewhere: navigating to a section (give each section its own chord degree); on a press, pair it with a struck sound such as tap',
    level: 0.105,
    wet: 0,
    // off is the opposite move, the bloom: bloom and fold are a pair, opening out and closing in.
    render: (o, c) =>
      o.off
        ? renderBloom(chordOf(o, c), secondsOf(o, 0.3), 0.095 * levelOf(o), c.sampleRate)
        : renderFold(chordOf(o, c), secondsOf(o, 0.24), 0.105 * levelOf(o), c.sampleRate),
  },
  bloom: {
    family: 'swell',
    about: 'bloom: the same chord struck low to high in a quick run and left to ring',
    use: 'opening something: an article, a detail view, a dialog (off is the fold, for closing it)',
    level: 0.095,
    wet: 0,
    render: (o, c) =>
      o.off
        ? renderFold(chordOf(o, c), secondsOf(o, 0.24), 0.105 * levelOf(o), c.sampleRate)
        : renderBloom(chordOf(o, c), secondsOf(o, 0.3), 0.095 * levelOf(o), c.sampleRate),
  },
  lift: {
    family: 'swell',
    about: 'lift: one soft tone sliding up an octave',
    use: 'forward or up: next item, expand, send',
    level: 0.082,
    wet: 0,
    // off (a disclosure closing) goes the other way, so data-sound-change="lift" opens up and closes down.
    render: (o, c) => {
      const low = glideLow(o, c);
      const s = secondsOf(o, 0.32);
      return o.off ? renderGlide(low * 2, low, s, 0.082 * levelOf(o), c.sampleRate) : renderGlide(low, low * 2, s, 0.082 * levelOf(o), c.sampleRate);
    },
  },
  settle: {
    family: 'swell',
    about: 'settle: one soft tone sliding down an octave',
    use: 'back or down: previous item, collapse, dismiss',
    level: 0.082,
    wet: 0,
    render: (o, c) => {
      const low = glideLow(o, c);
      const s = secondsOf(o, 0.32);
      return o.off ? renderGlide(low, low * 2, s, 0.082 * levelOf(o), c.sampleRate) : renderGlide(low * 2, low, s, 0.082 * levelOf(o), c.sampleRate);
    },
  },

  // ---- Cues: short phrases built from the sounds above. ----
  success: {
    family: 'cue',
    about: 'success: three tinkle notes rising through the chord (degrees 1, 3, 5)',
    use: 'a task finished well: saved, sent, completed',
    level: 0.086, // measured: a mix of parts, so not set directly
    wet: 0.7,
    render(o, c) {
      const d = o.note ?? 1;
      const i = o.intensity ?? 0.12;
      // Rising, each a little louder: a run that only rises reads as arriving, not as a warning.
      const notes = [d, d + 2, d + 4].map((deg, k) => ({
        at: 0.07 * k,
        samples: renderTinkle(at(noteIn(c.key, deg, CHIME_LOW), c), i * (0.8 + 0.1 * k), c.seed + k, c.sampleRate, 0.3 * toneOf(o), ringOf(o)),
      }));
      return scaleBy(mix(notes, c.sampleRate), levelOf(o));
    },
  },
  error: {
    family: 'cue',
    about: 'error: two heavy detents, the second lower, like a locked handle that will not turn',
    use: 'something refused: invalid input, a failed action. No pitch, so it never clashes with the key',
    level: 0.22, // measured: a mix of parts, so not set directly
    wet: 0,
    render(o, c) {
      const i = clamp01(o.intensity ?? 0.5);
      // pitch, ring and tone work as on the mechanical sounds; at 1 this is the approved error, sample for sample.
      const feel = (intensity: number, size: number): Feel => ({
        ...DEFAULT_FEEL,
        intensity,
        size: size * (o.pitch ?? 1),
        tone: DEFAULT_FEEL.tone * toneOf(o),
        ring: DEFAULT_FEEL.ring * ringOf(o),
      });
      const knocks = [
        { at: 0, samples: render(madeOf(recipes.notch, c.material), feel(i, 1), c.seed, c.sampleRate) },
        { at: 0.09, samples: render(madeOf(recipes.notch, c.material), feel(i * 0.85, 0.8), c.seed + 1, c.sampleRate) },
      ];
      return scaleBy(mix(knocks, c.sampleRate), levelOf(o));
    },
  },
  notify: {
    family: 'cue',
    about: 'notify: two bell notes rising a fourth (degrees 5 then 8)',
    use: 'something arrived that the person did not cause: a message, an alert that is not an error',
    level: 0.072, // measured: a mix of parts, so not set directly
    wet: 0.5,
    render(o, c) {
      const d = o.note ?? 1;
      const i = o.intensity ?? 0.2;
      const notes = [
        { at: 0, samples: renderBell(at(noteIn(c.key, d + 4, CHIME_LOW), c), i * 0.85, c.seed, c.sampleRate, 0.4 * toneOf(o), ringOf(o)) },
        { at: 0.13, samples: renderBell(at(noteIn(c.key, d + 7, CHIME_LOW), c), i, c.seed + 1, c.sampleRate, 0.4 * toneOf(o), ringOf(o)) },
      ];
      return scaleBy(mix(notes, c.sampleRate), levelOf(o));
    },
  },
} satisfies Record<string, SoundDef>))();

// Every sound's render checks what it is given, whoever calls it (renderSound, play, or sounds[name].render).
function guardAll<T extends Record<string, SoundDef>>(palette: T): T {
  for (const def of Object.values(palette)) guard(def);
  return palette;
}

// Wraps a sound's render so options and context are checked first (limits.ts): the one boundary for numbers and
// for the material, and the one place the ceiling is applied to what comes out. Idempotent: a definition is wrapped
// once, however many entry points guard it (the catalogue guards its definitions as it makes them, and register
// guards whatever it is given, so a definition is guarded whichever bundle or import order made it).
export function guard<T extends AnySound>(def: T): T {
  if (GUARDED.has(def)) return def;
  GUARDED.add(def);
  const render = def.render;
  def.render = (options, context) => {
    const checked = checkOptions(options ?? {});
    // A phrase's transposition (RenderContext.shift), applied after the public range and then used up, so a phrase
    // nested in a phrase is moved once. Bounded: a phrase's offsets are a few dozen degrees.
    const { shift, ...rest } = context;
    if (shift) checked.note = (checked.note ?? 1) + Math.round(finite('shift', shift, [-256, 256]));
    const c: RenderContext = {
      ...rest,
      material: checkMaterial(context.material),
      // Inside another sound's render the rate is that sound's, already checked (or the collecting pass's 200 Hz,
      // which must reach the steps of a phrase too).
      sampleRate: placingNow() ? context.sampleRate : Math.round(finite('sampleRate', context.sampleRate, [8000, 192000])),
      seed: finite('seed', context.seed, [-(2 ** 53), 2 ** 53]),
    };
    // Rendered once, with its notes placed for the rate (placing() in music.ts; a step of a phrase is placed with
    // the phrase).
    const once = (o: PlayOptions) => (placingNow() ? render(o, c) : placing(c.sampleRate, (sampleRate) => render(o, { ...c, sampleRate })));
    let out = once(checked);
    // A small part at a low rate can leave nothing the rate holds (every partial of a chirp or a clicker at pitch 4
    // at 8 kHz is past 0.45 of it, and is left out): silence. Decided by the result, not predicted: a silent render
    // of a sound asked to be heard is rendered again an octave larger, then two, then three. An ordinary render is
    // never silent, so it is rendered once. Not inside the pass that collects notes (a step at COLLECT_RATE, which
    // no real render runs at): there nearly everything is silent, and is thrown away.
    const retry = c.sampleRate !== COLLECT_RATE && (checked.level ?? 1) > 0;
    for (let octaves = 1; octaves <= SILENT_RETRIES && retry && silent(out); octaves++)
      out = once({ ...checked, pitch: (checked.pitch ?? 1) / 2 ** octaves });
    return ceiling(out);
  };
  return def;
}

const SILENT_RETRIES = 3;
// Exactly zero: a quiet render (level 1e-10) is still a render, and must not be transposed.
const silent = (samples: Float32Array) => samples.every((x) => x === 0);

// No render peaks above CEILING (full scale), whatever the options, recipe, material, seed or rate: one that would
// is scaled down as a whole, keeping its shape. Every approved sound at its defaults peaks well below (about 0.53 at most, notch in wood),
// so they pass through untouched, sample for sample.
export const CEILING = 1;
// A peak that is not finite is a bug upstream, not a loud sound: it throws (play() turns it into a warning) rather
// than letting NaN or Infinity reach the speakers. The checks above should make it unreachable.
function ceiling(samples: Float32Array): Float32Array {
  let top = 0;
  for (const x of samples) top = Math.max(top, Math.abs(x)); // Math.max keeps NaN, where peak()'s comparison would not
  if (!Number.isFinite(top)) throw new RangeError('A render produced samples that are not finite numbers.');
  if (top > CEILING) for (let i = 0; i < samples.length; i++) samples[i] *= CEILING / top;
  return samples;
}

/**
 * Whether `def` played with `off` renders the fold (fold, or bloom's off). The fold starts quiet, so a press it
 * answers still gets its struck sound (the automatic click in page.ts).
 */
export const isFold = (def: AnySound, off: unknown) => (def === sounds.fold ? !off : def === sounds.bloom && Boolean(off));

/** The names of the built-in sounds. */
export type SoundName = keyof typeof sounds;

// No prototype, so a name like "constructor" is only ever a sound someone defined.
const custom: Record<string, SoundDef> = Object.create(null);
const own = (o: object, name: string) => Object.prototype.hasOwnProperty.call(o, name);

/**
 * Adds a mechanical sound of your own, made from a recipe (the same type the
 * built-in mechanical sounds use). `defaults` is how it plays when no options
 * are given. The name must not be a built-in one. The recipe and defaults are
 * checked: a value that is not a finite number throws, one outside its range
 * is clamped (see llms.txt, Recipes).
 */
export function define(name: string, recipe: Recipe, defaults: Partial<Feel> = {}): void {
  // The catalogue's names too, once imported: replacing one would make play('latch') differ from allSounds.latch.
  if (own(sounds, name) || catalogue.has(name)) throw new Error(`"${name}" is a built-in sound; give yours another name.`);
  const checked = checkRecipe(recipe);
  if (checked.material !== undefined) checkMaterial(checked.material);
  custom[name] = guard(mechanical(checked, checked.about, checkFeel(defaults)));
}

// The extended catalogue's sounds, added by `register` when soundfeel/more is imported. A Map, like `custom`, so only
// real names are found.
const catalogue = new Map<string, AnySound>();

/** Adds a catalogue sound (soundfeel/more). A name that is already a sound is refused, so the core never changes. */
export function register(name: string, def: AnySound): void {
  if (own(sounds, name) || catalogue.has(name)) throw new Error(`"${name}" is already a sound.`);
  // A sound the site defined before importing the catalogue later (a dynamic import) keeps playing as defined;
  // say so, since allSounds will describe the catalogue's.
  if (custom[name]) console.warn(`[soundfeel] "${name}" is defined by the site and also a catalogue sound; play('${name}') keeps the site's.`);
  catalogue.set(name, guard(def));
}

/** Whether the catalogue already has this name (soundfeel/more, imported once or more). */
export const registered = (name: string) => catalogue.has(name);
/** The catalogue's own definition for a name, never a sound the site defined (lookup() prefers those, for play()). */
export const catalogued = (name: string) => catalogue.get(name);

/** The sound with this name, built-in, defined or from the catalogue, or undefined. Only names that really are sounds. */
export function lookup(name: string): AnySound | undefined {
  return custom[name] ?? (own(sounds, name) ? (sounds as Record<string, SoundDef>)[name] : catalogue.get(name));
}

/**
 * A copy of a struck sound's recipe and default feel, to derive a sound of your own from it with define():
 * `const { recipe, defaults } = recipeOf('knock')!; define('thud', { ...recipe, level: 0.2 }, { ...defaults, ring: 0.7 })`.
 * Works for every sound made from a recipe: the core's mechanical sounds, the catalogue's struck ones (once
 * soundfeel/more is imported) and your own. Undefined for the others (chimes, swells, cues, phrases, pads), which
 * are not made from a recipe. Changing the copy changes nothing else.
 */
export function recipeOf(name: string): { recipe: Recipe; defaults: Partial<Feel> } | undefined {
  const def = lookup(name);
  return def?.recipe ? structuredClone({ recipe: def.recipe, defaults: def.defaults ?? {} }) : undefined;
}

/**
 * Renders a sound to samples (-1 to 1, mono) without playing it: for tests,
 * drawing, or your own audio graph. The same seed always gives the same samples.
 */
export function renderSound(
  name: SoundName | (string & {}),
  options: PlayOptions = {},
  { key = 'C major', material = 'plastic', sampleRate = 48000, seed = 1 }: { key?: Key; material?: MaterialName; sampleRate?: number; seed?: number } = {},
): Float32Array {
  const def = lookup(name);
  if (!def) throw new Error(`Unknown sound "${name}". Core sounds: ${Object.keys(sounds).join(', ')}; the extended catalogue's need import 'soundfeel/more' first.`);
  return def.render(options, { key: parseKey(key), material, sampleRate, seed });
}
