// A sound is rendered once per play() or renderSound(), however far its notes must move: the guard first renders
// it at 8 kHz only to collect the notes it asks for, then once at the rate asked for (placing() in src/music.ts).
// A step of a phrase is placed with the phrase, not again. (0.2.0 before this rendered a sound up to 13 times at
// full rate, searching for the octave: a drone with an explicit chord took 8 s at 192 kHz, blocking the page.)
import { describe, expect, it, vi } from 'vitest';
import { renderSound, sounds, type PlayOptions } from '../src/index';
import { catalogue } from '../src/more/index';

const rec = vi.hoisted(() => ({ placings: 0, passes: 0 }));
vi.mock('../src/music', async (importOriginal) => {
  const music = await importOriginal<typeof import('../src/music')>();
  return {
    ...music,
    placing: <T,>(sr: number, render: (rate: number) => T) => {
      rec.placings++;
      return music.placing(sr, (rate) => {
        rec.passes++;
        return render(rate);
      });
    },
  };
});

const all = [...Object.keys(sounds), ...Object.values(catalogue).flatMap((f) => Object.keys(f))];
const WIDE = ['C0', 'E1', 'G2', 'C4', 'E5', 'G6', 'C8', 'B9'];

describe('one render per sound', () => {
  it('every sound, at the note ends and with a wide chord, is placed once and rendered once at its rate', () => {
    for (const n of all) {
      for (const options of [{}, { note: 29 }, { note: -21 }, { chord: WIDE }]) {
        rec.placings = 0;
        rec.passes = 0;
        renderSound(n, options, { sampleRate: 8000, key: { tonic: 'C', scale: [0] } });
        expect([rec.placings, rec.passes], `${n} ${JSON.stringify(options)}`).toEqual([1, 2]);
      }
    }
  });
  it('the slowest sounds at 192 kHz with notes far out of range take well under 3 s', () => {
    // About 0.7 s each on the machine this was written on; a render-again search took 8 s.
    for (const [n, options] of [['drone', { chord: ['C0'], seconds: 2 }], ['warmpad', { chord: WIDE, seconds: 2, ring: 3 }], ['drone', { note: -21, seconds: 2, ring: 3, tone: 3 }]] as [string, PlayOptions][]) {
      const t = performance.now();
      renderSound(n, options, { sampleRate: 192000, key: { tonic: 'C', scale: [0] } });
      expect(performance.now() - t, n).toBeLessThan(3000);
    }
  });
});
