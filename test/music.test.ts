import { describe, expect, it } from 'vitest';
import { keyChord, keyNote, noteHz } from '../src/index';
import { parseKey } from '../src/music';

const pitchClass = (hz: number) => ((Math.round(12 * Math.log2(hz / 261.6256)) % 12) + 12) % 12;
const inKey = (key: string, hz: number) => {
  const { tonic, steps } = parseKey(key);
  return steps.includes((pitchClass(hz) - tonic + 12) % 12);
};
const KEYS = ['C major', 'A minor', 'F# minor', 'Bb major', 'Eb minor', 'G'];

describe('the key helper', () => {
  it('reads note names', () => {
    expect(noteHz('A4')).toBeCloseTo(440, 6);
    expect(noteHz('C4')).toBeCloseTo(261.6256, 3);
    expect(noteHz('Bb3')).toBeCloseTo(noteHz('A#3'), 9);
    expect(() => noteHz('H2')).toThrow(/Not a note name/);
  });

  it('rejects keys it cannot read, with a plain message', () => {
    expect(() => parseKey('H major')).toThrow(/Not a key/);
    expect(() => parseKey('C lydian')).toThrow(/Not a key/);
    expect(() => parseKey({ tonic: 'C', scale: [2, 4] })).toThrow(/custom key/);
  });

  it('every note from degrees 1 to 15 is in key, and rising degrees rise', () => {
    for (const key of KEYS) {
      const run = Array.from({ length: 15 }, (_, i) => keyNote(key, i + 1));
      for (const hz of run) expect(inKey(key, hz)).toBe(true);
      for (let i = 1; i < run.length; i++) expect(run[i]).toBeGreaterThan(run[i - 1]);
      expect(keyNote(key, 8)).toBeCloseTo(keyNote(key, 1) * 2, 6);
      expect(keyNote(key, 0)).toBeLessThan(keyNote(key, 1));
    }
  });

  it('degree 1 sits at the bottom of the register asked for', () => {
    for (const key of KEYS) {
      const f = keyNote(key, 1, 300);
      expect(f).toBeGreaterThanOrEqual(300);
      expect(f).toBeLessThan(600);
    }
  });

  it('a custom scale works the same way', () => {
    const pentatonic = { tonic: 'D', scale: [0, 2, 4, 7, 9] };
    expect(keyNote(pentatonic, 6)).toBeCloseTo(keyNote(pentatonic, 1) * 2, 6);
    expect(pitchClass(keyNote(pentatonic, 4))).toBe(9); // A
  });
});

describe('chords', () => {
  it('every chord on every degree is in key, low to high, wide at the bottom', () => {
    for (const key of KEYS) {
      for (let degree = 1; degree <= 7; degree++) {
        const chord = keyChord(key, degree);
        expect(chord).toHaveLength(5);
        for (const hz of chord) expect(inKey(key, hz)).toBe(true);
        for (let i = 1; i < chord.length; i++) expect(chord[i]).toBeGreaterThan(chord[i - 1]);
        // Calm voicing: the first gap is at least a fourth, the rest are closer (colour on top).
        expect(12 * Math.log2(chord[1] / chord[0])).toBeGreaterThanOrEqual(5);
        // No semitone clash anywhere in the chord.
        for (let i = 0; i < chord.length; i++)
          for (let j = i + 1; j < chord.length; j++) expect(Math.round(12 * Math.log2(chord[j] / chord[i])) % 12).not.toBe(1);
      }
    }
  });

  it('the tonic chord of C major is the add-nine voicing the swells were approved on', () => {
    const expected = [261.63, 392, 587.33, 659.25, 783.99];
    keyChord('C major', 1).forEach((hz, i) => expect(hz).toBeCloseTo(expected[i], 1));
  });

  it('chord roots sit in one band, so the chords on a page climb gently, not by octaves', () => {
    for (const key of KEYS) for (let d = 1; d <= 7; d++) {
      const root = keyChord(key, d)[0];
      expect(root).toBeGreaterThanOrEqual(174.6);
      expect(root).toBeLessThan(349.3);
    }
  });
});
