// Sequences: short phrases made from other sounds, for moments with a shape in time. Built with `phrase` (kit.ts),
// so every option reaches them the same way: note, pitch, intensity, ring, tone, seconds, material, level, off.
import { family, k, phrase, type Entry } from './kit';
import { instruments } from './instruments';
import { objects } from './objects';

export const sequences: Record<string, Entry> = family({
  countdown: phrase(
    'sequences',
    1,
    'countdown: three woodblock beats on degree 5, a quarter second apart, then a higher one on degree 8',
    'a short count into something: a recording starting, a game round beginning, a timed action about to fire',
    [
      { sound: instruments.woodblock, at: 0, note: 5, intensity: 0.55 },
      { sound: instruments.woodblock, at: 0.25, note: 5, intensity: 0.55 },
      { sound: instruments.woodblock, at: 0.5, note: 5, intensity: 0.55 },
      { sound: instruments.woodblock, at: 0.75, note: 8, intensity: 0.75 },
    ],
    { level: 0.12, gain: 0.7, intensity: 0.55 }, // level: measured peak at the defaults
  ),

  levelup: phrase(
    'sequences',
    1,
    'levelup: a quick marimba run up through the chord to the octave, crowned by a quiet triangle',
    'progress that matters: a level reached, a streak extended, a milestone in a course',
    [
      ...[1, 3, 5, 8].map((note, i) => ({ sound: instruments.marimba, at: 0.055 * i, note, intensity: 0.5 + 0.1 * i })),
      { sound: instruments.triangle, at: 0.2, note: 1, intensity: 0.2, seed: 9 },
    ],
    { level: 0.1, wet: 0.3, gain: 0.5 },
  ),

  unlock: phrase(
    'sequences',
    1,
    'unlock: a key turning (four quickening ratchet steps), the latch giving way, and a small chime as it opens',
    'something opening up: a feature unlocked, a locked item now available, a correct passcode',
    [
      ...[0, 0.08, 0.14, 0.18].map((at, i) => ({ sound: k.sounds.notch, at, pitch: 1.1 + 0.1 * i, intensity: 0.4 })),
      { sound: objects.latch, at: 0.22, intensity: 0.55 },
      {
        sound: (o, c) => k.renderTinkle(k.noteIn(c.key, o.note!, k.registers.CHIME_LOW, c.sampleRate), o.intensity!, c.seed, c.sampleRate, 0.6 * (o.tone ?? 1), o.ring ?? 1),
        at: 0.27,
        note: 8,
        intensity: 0.1,
      },
    ],
    { level: 0.19, intensity: 0.4 },
  ),

  undo: phrase(
    'sequences',
    1,
    'undo: three quick ticks stepping down, then a soft tap',
    'stepping back: undo, revert a change, restore an item from the bin',
    [
      { sound: k.sounds.tick, at: 0, pitch: 1.5, intensity: 0.5 },
      { sound: k.sounds.tick, at: 0.035, pitch: 1.25, intensity: 0.5 },
      { sound: k.sounds.tick, at: 0.07, pitch: 1.05, intensity: 0.5 },
      { sound: k.sounds.tap, at: 0.115, intensity: 0.5 },
    ],
    { level: 0.18 },
  ),
});
