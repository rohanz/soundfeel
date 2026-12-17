// The core sounds render exactly as 0.1.0 did (test/core-0.1.0.json, written from 0.1.0 by scripts/core-0.1.0.ts),
// at their defaults and across notes, keys and rates, wherever the rate can play every note the sound asks for.
// Where it cannot, 0.2.0 moves the notes by octaves into what it can play (0.1.0 rendered silence, or aliases), so
// those cases are expected to differ, and are counted rather than compared. One more kind of case differs by design:
// lift and settle where the quiet fifth above the glide's top is past Nyquist, which 0.1.0 rendered folded back as
// a wrong note and 0.2.0 leaves out.
import { describe, expect, it } from 'vitest';
import { internals } from '../src/kit';
import { keyNote, renderSound, sounds } from '../src/index';
import { counting } from '../src/music';
import { CASES, fingerprint } from './core-cases';
import old from './core-0.1.0.json';

const fifthPastNyquist = (name: string, note: number | undefined, key: string, sr: number) =>
  (name === 'lift' || name === 'settle') && 3 * keyNote(key, note ?? 1, internals.registers.GLIDE_LOW) >= 0.45 * sr;

describe('the core sounds are as in 0.1.0', () => {
  it('every case the rate can play renders sample for sample as 0.1.0 did', () => {
    let compared = 0;
    const moved: string[] = [];
    for (const c of CASES(Object.keys(sounds))) {
      // Rendered inside a count of the notes playable() moved (the guard leaves moving to the outer count).
      const r = counting(() => renderSound(c.name, c.options, c.context));
      if (r.up + r.down > 0 || fifthPastNyquist(c.name, c.note, c.context.key as string, c.context.sampleRate)) {
        moved.push(c.id);
        continue;
      }
      compared++;
      const [length, a, b] = (old as Record<string, number[]>)[c.id];
      const now = fingerprint(r.value);
      expect(now[0], c.id).toBe(length);
      expect(now[1], c.id).toBeCloseTo(a, 6);
      expect(now[2], c.id).toBeCloseTo(b, 4);
    }
    // Nearly all cases are compared: only the highest notes, at the lower rate, are moved.
    expect(compared).toBeGreaterThan(780);
    expect(moved.length).toBeLessThan(40);
  });
});
