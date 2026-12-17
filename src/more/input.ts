// Input: feedback while filling in a form or typing. Keys, paste and the limit bell are struck recipes (so they
// follow the material); valid, invalid and focus are small soft tones (renderers below); clear is a texture.
// The helpers for custom renders (drive, finish) live in navigation.ts.
import { family, k, struck, texture, type Entry } from './kit';
import { drive, finish } from './navigation';

const { CHIME_LOW, TINE_LOW } = k.registers;
const C6 = 1046.5;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * A soft rounded note: a sine with a little second and third harmonic (`bright` scales them), a quick rise and an
 * exponential fall over `ms` (to -60 dB). Like a felt-tipped mallet on a soft bar: no inharmonic shimmer, so it
 * reads as a gentle "yes" rather than a chime. Peaks near 1; cut where it falls silent.
 */
function softNote(f: number, ms: number, bright: number, attackMs: number, sr: number): Float32Array {
  const out = new Float32Array(Math.max(2, Math.round((ms / 1000) * sr)));
  const harmonics = [[1, 1], [2, 0.25 * bright], [3, 0.08 * bright]];
  for (let n = 0; n < out.length; n++) {
    const t = n / sr;
    let x = 0;
    for (const [h, g] of harmonics) if (f * h < 0.45 * sr) x += g * Math.sin(2 * Math.PI * f * h * t);
    out[n] = x * Math.min(1, t / (attackMs / 1000)) * Math.exp((-6.9 * t * 1000) / ms);
  }
  return out;
}

export const input: Record<string, Entry> = family({
  // A soft key on a touch keyboard, made to feel physical: a rubber dome pressed down (a long, soft contact on a
  // small plastic key cap: a low "thock" with a little top), then the cap springing back up a moment later with a
  // much lighter tick. Two events with a real gap: down and up.
  keypress: struck(
    'input',
    4,
    {
      about: 'keypress: a soft key going down with a muted thock and coming back up with a faint tick',
      level: 0.4,
      parts: [
        {
          at: 0,
          contactMs: 0.9,
          g: 1,
          modes: [{ f: 1550, ms: 9, g: 0.6 }, { f: 2600, ms: 5, g: 0.3 }, { f: 430, ms: 18, g: 1, from: 1.12, glideMs: 3 }],
          noise: { f: 2200, q: 0.8, attackMs: 0.6, ms: 5, g: 0.25 },
        },
        { at: 70, jitter: 6, contactMs: 0.3, g: 0.22, modes: [{ f: 3100, ms: 4, g: 1 }, { f: 820, ms: 8, g: 0.5 }] },
      ],
    },
    'typing on a keyboard of your own: an on-screen keypad, a PIN pad, a word game (one per key)',
    { intensity: 0.45 },
  ),

  // The wide key: a longer cap on a stabiliser wire, so it lands lower and heavier than a letter key, with the
  // wire rattling briefly in its clips just after (two tiny bright ticks), and no separate release.
  backspace: struck(
    'input',
    4,
    {
      about: 'backspace: a wider key landing lower and heavier, with a brief rattle of its stabiliser wire',
      level: 0.4,
      parts: [
        {
          at: 0,
          contactMs: 1.1,
          g: 1,
          modes: [{ f: 260, ms: 30, g: 1, from: 1.2, glideMs: 4 }, { f: 900, ms: 14, g: 0.55 }, { f: 1700, ms: 7, g: 0.25 }],
          noise: { f: 1400, q: 0.8, attackMs: 0.8, ms: 8, g: 0.3 },
        },
        { at: 6, jitter: 1, contactMs: 0.12, g: 0.18, modes: [{ f: 4300, ms: 6, g: 1 }, { f: 6100, ms: 4, g: 0.5 }] },
        { at: 15, jitter: 2, contactMs: 0.12, g: 0.1, modes: [{ f: 4600, ms: 5, g: 1 }] },
      ],
    },
    'deleting what was typed: backspace or delete on an on-screen keyboard, removing a character or a digit',
    { intensity: 0.45 },
  ),

  // A field turning valid: two soft felt notes stepping up a third (degrees 3 and 5 of the note), quick and quiet,
  // a murmured "mm-hm". Rounder and shorter than the core's success (glassy, three notes, in reverb).
  valid: {
    family: 'input',
    batch: 4,
    about: 'valid: two soft rounded notes stepping up a third, a quiet mm-hm',
    use: 'a field accepted as you type: a password strong enough, an email that looks right, a code that matches',
    level: 0.07,
    wet: 0.2,
    render(o, c) {
      const d = o.note ?? 1;
      const sr = c.sampleRate;
      const bright = (o.tone ?? 1) * (0.5 + clamp01(o.intensity ?? 0.5));
      const ring = o.ring ?? 1;
      const notes = [
        { at: 0, samples: k.scaleBy(softNote(k.noteIn(c.key, d + 2, CHIME_LOW, c.sampleRate), 160 * ring, bright, 4, sr), 0.6) },
        { at: 0.075, samples: softNote(k.noteIn(c.key, d + 4, CHIME_LOW, c.sampleRate), 320 * ring, bright, 4, sr) },
      ];
      return finish(k.mix(notes, sr), 0.07 * drive(o, 0.5) * k.levelOf(o), sr);
    },
  },

  // A field that is not right yet: two low, soft, muffled hums, the second a step lower (a gentle "uh-uh"). The
  // shape of the core's error, but hummed rather than knocked, and much softer, so it can play while someone is
  // still typing without scolding. Untuned on purpose (pitch sets its size, as on error).
  invalid: {
    family: 'input',
    batch: 4,
    about: 'invalid: two low muffled hums, the second a step lower, a soft uh-uh',
    use: 'a field not accepted yet: a format that does not match, a required field left empty on leaving it',
    level: 0.12,
    wet: 0,
    render(o, c) {
      const p = o.pitch ?? 1;
      const sr = c.sampleRate;
      const bright = (o.tone ?? 1) * (0.5 + clamp01(o.intensity ?? 0.5));
      const ring = o.ring ?? 1;
      const hum = (f: number) => softNote(f, 140 * ring, 1.6 * bright, 12, sr);
      const notes = [
        { at: 0, samples: hum(233 * p) },
        { at: 0.13, samples: k.scaleBy(hum(208 * p), 0.85) },
      ];
      return finish(k.mix(notes, sr), 0.12 * drive(o, 0.5) * k.levelOf(o), sr);
    },
  },

  // The bell at the end of a typewriter's line: a small steel bell struck once by a lever, bright and inharmonic,
  // ringing a moment. Tuned (its first mode is the note) so it sits in the key.
  limit: struck(
    'input',
    4,
    {
      about: 'limit: the small bell at the end of a typewriter line, one bright ding',
      level: 0.14,
      tuned: true,
      parts: [
        {
          at: 0,
          contactMs: 0.12,
          g: 1,
          modes: [1, 2.32, 4.05, 5.9, 8.1].map((r, i) => ({ f: C6 * r, ms: [420, 300, 160, 90, 50][i], g: [1, 0.55, 0.35, 0.2, 0.1][i] })),
          noise: { f: 6000, q: 1.2, attackMs: 0.1, ms: 2, g: 0.2 },
        },
        // The lever's own small knock just before the bell.
        { at: 0, contactMs: 0.4, g: 0.3, modes: [{ f: 700, ms: 8, g: 1 }] },
      ],
    },
    'a limit reached: a character count used up, the most items allowed, a field full',
    { intensity: 0.45 },
    TINE_LOW,
  ),

  // Focus: a tiny breath and a soft high pip that fades in rather than strikes: attention placed, not a press.
  focus: {
    family: 'input',
    batch: 4,
    about: 'focus: a tiny soft high note that fades in quickly and is gone',
    use: 'a field taking focus: the cursor placed in a text box, a search field opened, moving to the next field',
    level: 0.04,
    wet: 0.2,
    render(o, c) {
      const sr = c.sampleRate;
      const f = k.noteIn(c.key, o.note ?? 1, TINE_LOW, c.sampleRate);
      const bright = (o.tone ?? 1) * (0.3 + 0.7 * clamp01(o.intensity ?? 0.5));
      return finish(softNote(f, 130 * (o.ring ?? 1), bright, 18, sr), 0.04 * drive(o, 0.5) * k.levelOf(o), sr);
    },
  },

  // Paste: something laid down flat and pressed: a short push of air as it comes down (a sheet trapping air
  // under it), then a soft, damped slap on a desk.
  paste: struck(
    'input',
    4,
    {
      about: 'paste: a soft puff of air, then a flat damped slap, like a sheet pressed down on a desk',
      level: 0.4,
      parts: [
        { at: 0, contactMs: 1, g: 0.5, modes: [], noise: { f: 900, q: 0.9, attackMs: 14, ms: 22, g: 1 } },
        {
          at: 24,
          jitter: 2,
          contactMs: 1.3,
          g: 1,
          modes: [{ f: 320, ms: 22, g: 1, from: 1.15, glideMs: 4 }, { f: 780, ms: 12, g: 0.5 }],
          noise: { f: 2600, q: 0.7, attackMs: 0.4, ms: 7, g: 0.5 },
        },
      ],
    },
    'pasting: content pasted into a field, an item dropped in from the clipboard (copy is the pair)',
    { intensity: 0.5 },
  ),

  // Clear: a quick eraser rub, back and forth twice: rubbery scrubs of noise with a little squeak in each, the
  // second shorter and lighter.
  clear: texture(
    'input',
    4,
    {
      about: 'clear: two quick eraser rubs, a rubbery scrub with a faint squeak',
      level: 0.14,
      parts: [
        { at: 0, contactMs: 2, g: 1, modes: [{ f: 1150, ms: 30, g: 0.15 }], noise: { f: 1600, q: 1.4, attackMs: 15, ms: 45, g: 1 } },
        { at: 75, jitter: 5, contactMs: 2, g: 0.7, modes: [{ f: 1300, ms: 20, g: 0.15 }], noise: { f: 1900, q: 1.4, attackMs: 10, ms: 32, g: 1 } },
      ],
    },
    'clearing a field: the text box emptied, a search reset, a signature pad wiped',
  ),
});
