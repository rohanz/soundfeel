// The core sounds render exactly as 0.1.0 did, byte for byte (test/core-0.1.0.json: hashes of 0.1.0's samples,
// written from 0.1.0 itself by scripts/core-0.1.0.ts), over the cases in test/core-cases.ts: every core sound at
// 8, 22.05, 44.1, 48 and 96 kHz, in three keys, at its default and five notes from -14 to 29, at seed 3 (and seeds 1
// and 7 at the default and note 1). Compared wherever the rate can play every note the sound asks for. Where it
// cannot, 0.2.0 moves the notes by octaves into what it can (0.1.0 rendered silence, or aliases): those cases are
// counted rather than compared. One more kind differs by design: lift and settle where the quiet fifth above the
// glide's top is past 0.45 of the rate, which 0.1.0 rendered folded back as a wrong note and 0.2.0 leaves out.
// And the fold is not compared at all: 0.3.0 took the pluck out of its start, by the owner's decision (its new
// fingerprint is in test/sounds.test.ts).
import { describe, expect, it, vi } from 'vitest';
import { internals } from '../src/kit';
import { keyNote, renderSound, sounds } from '../src/index';
import { CASES, fingerprint } from './core-cases';
import old from './core-0.1.0.json';

// Whether the render placed any note somewhere other than where it asked (see playable() in src/music.ts). The
// guard's pass that only collects notes runs at COLLECT_RATE, where most notes move: it is not the render, so it is
// left out.
const rec = vi.hoisted(() => ({ moved: false }));
vi.mock('../src/music', async (importOriginal) => {
  const music = await importOriginal<typeof import('../src/music')>();
  return {
    ...music,
    playable: (f: number, sr: number, share?: number) => {
      const g = music.playable(f, sr, share);
      if (g !== f && sr !== music.COLLECT_RATE) rec.moved = true;
      return g;
    },
  };
});

const fifthPastNyquist = (name: string, note: number | undefined, key: string, sr: number) =>
  (name === 'lift' || name === 'settle') && 3 * keyNote(key, note ?? 1, internals.registers.GLIDE_LOW) >= 0.45 * sr;

describe('the core sounds are as in 0.1.0', () => {
  it('every case the rate can play renders byte for byte as 0.1.0 did', () => {
    let compared = 0;
    const moved: string[] = [];
    for (const c of CASES(Object.keys(sounds).filter((n) => n !== 'fold'))) {
      rec.moved = false;
      const s = renderSound(c.name, c.options, c.context);
      if (rec.moved || fifthPastNyquist(c.name, c.note, c.context.key as string, c.context.sampleRate)) {
        moved.push(c.id);
        continue;
      }
      compared++;
      expect(fingerprint(s), c.id).toBe((old as Record<string, string>)[c.id]);
    }
    // Nearly all cases are compared (3,207 of the 3,300 left without the fold): only the highest notes, at the
    // lower rates, are moved.
    expect(compared).toBeGreaterThan(3150);
    expect(moved.length).toBeLessThan(120);
  });
});
