// The musical system: a key, and the notes and chords that fit it. Pure, no
// browser APIs. Every tuned sound gets its pitch from here, so chimes, swells
// and pads on one page are always in tune with each other.
//
// Notes are asked for as scale degrees, never as raw pitches: degree 1 is the
// key's tonic, 2 the next note of the scale, 8 the tonic an octave up, 0 the
// note below the tonic. A degree cannot be out of key, which is the point.
import { finite, OPTION_RANGES } from './limits';

/** A key: 'C major', 'A minor', 'F# minor', 'Bb major' (just 'D' means D major), or a custom scale. */
export type Key = string | { tonic: string; scale: number[] };

/** A key, resolved: the tonic as a pitch class (0 = C) and the scale as semitones above it. */
export type Scale = { tonic: number; steps: number[] };

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MODES = new Map<string, number[]>([
  ['major', [0, 2, 4, 5, 7, 9, 11]],
  ['minor', [0, 2, 3, 5, 7, 8, 10]],
]);

// 'C' -> 0, 'B#' -> 12, 'Cb' -> -1: the letter's semitone plus the sharp or flat, not wrapped (so a note name
// keeps its octave: B#4 is C5, Cb4 is B3). NaN for anything else.
function semitone(name: string): number {
  const m = /^([A-Ga-g])([#b]?)$/.exec(String(name).trim());
  if (!m) return NaN;
  return LETTERS[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
// 'C' -> 0, 'F#' -> 6, 'Bb' -> 10, 'Cb' -> 11: a key's tonic, where only the pitch class matters.
const pitchClass = (name: string) => mod12(semitone(name));
const mod12 = (x: number) => ((x % 12) + 12) % 12;

/** Hz of a note name such as 'A4' (440), 'C#5' or 'Bb3'. Throws on anything else. */
export function noteHz(name: string): number {
  const m = /^([A-Ga-g][#b]?)(-?\d)$/.exec(String(name).trim());
  const st = m ? semitone(m[1]) : NaN;
  if (!m || Number.isNaN(st)) throw new Error(`Not a note name: "${name}". Use a letter, an optional # or b, and an octave, like "E4".`);
  return midiHz(st + 12 * (Number(m[2]) + 1));
}

const midiHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Resolves a key. Throws with a plain message if it cannot be read, so a typo shows at init, not as a wrong note. */
export function parseKey(key: Key): Scale {
  if (typeof key !== 'string') {
    const tonic = pitchClass(key?.tonic);
    const steps = key?.scale;
    // Array.from turns holes into undefined, so a sparse array like [0, , 4] fails (every() would skip the hole).
    // The length is bounded first (a scale has at most 12 steps), so Array.from cannot be made to allocate much.
    const list: unknown[] = Array.isArray(steps) && steps.length <= 12 ? Array.from(steps) : [];
    const ok = list.length > 0 && list[0] === 0 && list.every((s, i) => Number.isInteger(s) && (s as number) < 12 && (i === 0 || (s as number) > (list[i - 1] as number)));
    if (Number.isNaN(tonic) || !ok) throw new Error('A custom key needs a tonic like "D" and a scale of rising semitones from 0 to 11, starting at 0.');
    return { tonic, steps: list as number[] };
  }
  const [name, mode = 'major'] = key.trim().split(/\s+/);
  const tonic = pitchClass(name ?? '');
  const steps = MODES.get(mode.toLowerCase()); // a Map: a mode name like "constructor" is not inherited
  if (Number.isNaN(tonic) || !steps) throw new Error(`Not a key: "${key}". Use a note and "major" or "minor", like "C major" or "F# minor", or { tonic, scale } for a scale of your own.`);
  return { tonic, steps };
}

// Semitones from the tonic up to scale degree `degree` (1-based; may go past 7 or below 1).
function semitones(scale: Scale, degree: number): number {
  const n = scale.steps.length;
  const i = Math.round(degree) - 1;
  return 12 * Math.floor(i / n) + scale.steps[((i % n) + n) % n];
}

// The lowest MIDI note with pitch class `pc` (any integer; taken modulo 12) at or above `low` Hz. Arithmetic, no
// search: the inputs are checked at the public functions, but nothing here can loop whatever it is given.
function lowestAbove(pc: number, low: number): number {
  const from = Math.ceil(69 + 12 * Math.log2(low / 440) - 1e-6);
  return from + mod12(pc - from);
}

// The register a caller may ask for: the audible range.
const REGISTER = [20, 20000] as const;
const degreeOf = (degree: number) => Math.round(finite('degree', degree, OPTION_RANGES.note));

/**
 * Hz of scale degree `degree` in `key`. The tonic is placed at the first
 * point at or above `low` Hz, and higher degrees rise from it, so a run of
 * rising degrees is a run of rising notes. Each sound has its own `low` (its
 * register); the default suits the chimes.
 */
export function keyNote(key: Key, degree: number, low = 466.16): number {
  return noteIn(parseKey(key), degreeOf(degree), finite('low', low, REGISTER));
}

/** The lowest a played note's fundamental may be (Hz); below it a note moves up by octaves. */
export const LOWEST_HZ = 20;
/** The highest, as a share of the sample rate: under the point (0.45) where partials are dropped as too near Nyquist. */
export const HIGHEST_SHARE = 0.38;
/** And never above hearing, whatever the rate (at 96 and 192 kHz the share alone would allow ultrasound). */
export const HIGHEST_HZ = 20000;
/**
 * Turns a note a sound is about to play into one the sample rate can play. Every sound's render goes through the
 * guard (src/sounds.ts), which calls `placing`: it first renders the sound at 8 kHz only to collect the notes it asks
 * for here, then picks the one whole-octave move that brings the most of them into range (none, if they all fit:
 * the designed sounds are untouched), and renders it once for real with every note moved by that. A note still out
 * (a sound spanning more than the rate can play) is folded on its own, by octaves, so it stays in the key.
 * In range means LOWEST_HZ to HIGHEST_SHARE of the rate (at most HIGHEST_HZ), or to `share` of it for a voice that
 * needs more samples per period (the plucked string). Used wherever a sound turns a note into Hz: tuned recipes, the
 * core's chimes, swells and cues, every catalogue note. Not by the query helpers (keyNote, keyChord, noteHz), which
 * answer in the abstract. A note derived from another (an octave up) must be derived before this, from the unplaced
 * note, or the move would apply twice.
 */
export function playable(f: number, sr: number, share = HIGHEST_SHARE): number {
  asked?.push([f, share]);
  return fold(f * 2 ** shift, sr, share);
}

/** `f` moved by whole octaves into LOWEST_HZ to `share` of the rate (at most HIGHEST_HZ), on its own. */
export function fold(f: number, sr: number, share = HIGHEST_SHARE): number {
  const top = Math.min(share * sr, HIGHEST_HZ);
  if (!(f > 0 && f < Infinity)) return LOWEST_HZ; // unreachable from checked options; the loops below must end
  for (; f < LOWEST_HZ; f *= 2);
  for (; f > top; f /= 2);
  return f;
}

/**
 * The whole-octave move that puts the most of `notes` ([Hz, share]) in range at this rate; the smallest such move,
 * so 0 when they all fit. Each note fits over a run of moves; the best is at the start or end of one of those runs.
 */
export function octaveMove(notes: [number, number][], sr: number): number {
  const runs = notes
    .filter(([f]) => f > 0 && f < Infinity)
    .map(([f, share]) => [Math.ceil(Math.log2(LOWEST_HZ / f)), Math.floor(Math.log2(Math.min(share * sr, HIGHEST_HZ) / f))]);
  let best = 0;
  let most = -1;
  for (const k of [0, ...runs.flat()].sort((a, b) => Math.abs(a) - Math.abs(b) || a - b)) {
    const fit = runs.filter(([lo, hi]) => lo <= k && k <= hi).length;
    if (fit > most) [best, most] = [k, fit];
  }
  return best;
}

/** A chord moved into range as one (the live pad, which no guard places): see playable. */
export function placeChord(notes: number[], sr: number): number[] {
  const k = octaveMove(notes.map((f) => [f, HIGHEST_SHARE]), sr);
  return notes.map((f) => fold(f * 2 ** k, sr));
}

// The octaves every note of the sound being rendered is moved by, and the notes it asks for while they are being
// collected. Rendering is synchronous, so module state is enough.
let shift = 0;
let asked: [number, number][] | undefined;
let inside = false;
/**
 * The rate the collecting pass renders at. Its samples are thrown away: only the notes asked for matter, and they do
 * not depend on the rate (a voice's share of it is recorded with each). At 200 Hz a two-second sound is 400 samples
 * and keeps no partials, so the pass costs well under a millisecond (test/render-once.test.ts). Renderers are not
 * written for so low a rate, so what it makes may be nonsense or throw: either way it is dropped, and the notes
 * asked for before a throw are used.
 */
export const COLLECT_RATE = 200;

/** Whether a sound is being placed: a render inside another (a phrase's step) is placed with the outer one. */
export const placingNow = () => inside;

/**
 * Renders a sound with its notes placed for `sr` (see playable): `render(rate)` is called twice, at COLLECT_RATE
 * to collect the notes (its result is dropped) and at `sr` for real.
 */
export function placing<T>(sr: number, render: (rate: number) => T): T {
  inside = true;
  try {
    asked = [];
    try {
      render(COLLECT_RATE);
    } catch {
      /* see COLLECT_RATE */
    }
    shift = octaveMove(asked, sr);
    asked = undefined;
    return render(sr);
  } finally {
    inside = false;
    asked = undefined;
    shift = 0;
  }
}

export function noteIn(scale: Scale, degree: number, low: number): number {
  return midiHz(lowestAbove(scale.tonic, low) + semitones(scale, degree));
}

/**
 * The chord built on scale degree `degree` of `key`, in Hz, low to high,
 * voiced to be calm: the root at the first point at or above `low` Hz, the
 * fifth above it (wide at the bottom), then colour notes on top. Every note is
 * in the key. In a major or minor key no two notes are a semitone apart and the
 * fifth is perfect except on the diminished degree; a custom scale gets the same
 * scale steps without those guarantees (test/music.test.ts checks the 24 keys).
 * - A chord with a major third: root, fifth, ninth, third an octave up, fifth
 *   an octave up (C G D E G: an open "add nine" chord).
 * - A chord with a minor third: root, fifth, seventh, third an octave up,
 *   eleventh (A E G C D: a "minor eleven"). The add-nine shape would put the
 *   ninth a semitone under the minor third, which clashes.
 * `size` keeps only the lowest notes (a pad uses four).
 */
export function keyChord(key: Key, degree: number, low = 174.61, size = 5): number[] {
  return chordIn(parseKey(key), degreeOf(degree), finite('low', low, REGISTER), Math.round(finite('size', size, [1, 5])));
}

/** keyChord for a key already resolved. */
export function chordIn(scale: Scale, degree: number, low: number, size = 5): number[] {
  const base = semitones(scale, degree);
  const above = (steps: number) => semitones(scale, degree + steps) - base; // semitones from the root to a degree above it
  const rootMidi = lowestAbove(scale.tonic + base, low);
  const minor = above(2) === 3;
  // In an unusual custom scale the ninth can be a semitone over the octave; the octave is used then.
  const ninth = above(8) === 13 ? 12 : above(8);
  const shape = minor ? [0, above(4), above(6), above(9), above(10)] : [0, above(4), ninth, above(9), above(11)];
  return shape.slice(0, size).map((s) => midiHz(rootMidi + s));
}
