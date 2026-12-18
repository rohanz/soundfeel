// A sound is rendered once per play() or renderSound(), however far its notes must move, unless that render is
// silent (then again an octave larger, at most three times: see guard() in src/sounds.ts): the guard first runs it at
// 200 Hz only to collect the notes it asks for (no real sample work), then renders it once at the rate asked for
// (placing() in src/music.ts).
// A step of a phrase is placed with the phrase, not again. (0.2.0 before this rendered a sound up to 13 times at
// full rate, searching for the octave: a drone with an explicit chord took 8 s at 192 kHz, blocking the page.)
import { describe, expect, it, vi } from 'vitest';
import { renderSound, sounds, type PlayOptions } from '../src/index';
import { catalogue } from '../src/more/index';

const rec = vi.hoisted(() => ({ placings: 0, passes: 0, collecting: 0 }));
vi.mock('../src/music', async (importOriginal) => {
  const music = await importOriginal<typeof import('../src/music')>();
  return {
    ...music,
    placing: <T,>(sr: number, render: (rate: number) => T) => {
      rec.placings++;
      return music.placing(sr, (rate) => {
        rec.passes++;
        if (rate !== music.COLLECT_RATE) return render(rate);
        const t = performance.now();
        try {
          return render(rate);
        } finally {
          rec.collecting = Math.max(rec.collecting, performance.now() - t);
        }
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
  it('a render that came out silent is rendered again larger, at most three more times, and is heard', () => {
    rec.placings = 0;
    const s = renderSound('chirp', { pitch: 4 }, { sampleRate: 8000 });
    expect(rec.placings).toBeGreaterThan(1);
    expect(rec.placings).toBeLessThanOrEqual(4);
    expect(s.some((x) => x !== 0)).toBe(true);
  });
  it('a quiet render is not silent: every sound at level 1e-10 is rendered once', () => {
    const extra: string[] = [];
    for (const n of all) {
      rec.placings = 0;
      renderSound(n, { level: 1e-10 }, { sampleRate: 48000 });
      if (rec.placings !== 1) extra.push(`${n}: ${rec.placings}`);
    }
    expect(extra).toEqual([]);
  });
  it('the pass that collects notes costs well under a millisecond, for every sound, at its extremes too', () => {
    for (const n of all) {
      for (const options of [{}, { note: 29 }, { note: -21 }, { chord: WIDE }, { seconds: 2, ring: 3, tone: 3, intensity: 1 }]) {
        renderSound(n, options, { sampleRate: 8000 }); // first use: anything a sound builds once is built
        // Best of three: this is a wall-clock time, and one sample on a busy machine (a pause for garbage
        // collection, another process taking the core) ran to 1.3 ms for a different sound on each run.
        let best = Infinity;
        for (let i = 0; i < 3; i++) {
          rec.collecting = 0;
          renderSound(n, options, { sampleRate: 8000 });
          best = Math.min(best, rec.collecting);
        }
        expect(best, `${n} ${JSON.stringify(options)}`).toBeLessThan(1);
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
