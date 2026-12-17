// No sound renders silence at the ends of its size and brightness dials, at any supported rate, nor anywhere between
// on a fine grid of sizes at the low rates. A small part at a low rate can leave nothing the rate holds (a chirp or a
// clicker at pitch 4 at 8 kHz did, and a chirp at pitch 1.285, whose rising grain crosses the limit while still
// silent); the guard renders such a sound again an octave larger (src/sounds.ts).
import { describe, expect, it } from 'vitest';
import { renderSound, sounds } from '../src/index';
import { catalogue } from '../src/more/index';

const all = [...Object.keys(sounds), ...Object.values(catalogue).flatMap((f) => Object.keys(f))];
const RATES = [8000, 22050, 44100, 48000, 96000, 192000];
const peak = (s: Float32Array) => s.reduce((a, x) => Math.max(a, Math.abs(x)), 0);

describe('no silent renders at the dial ends', () => {
  it('every sound, at pitch and tone at both ends, at every rate, makes sound', () => {
    const silent: string[] = [];
    for (const n of all)
      for (const sampleRate of RATES)
        for (const pitch of [0.25, 1, 4])
          for (const tone of [0.3, 1, 3]) {
            const s = renderSound(n, { pitch, tone }, { sampleRate, seed: 4 });
            if (!(peak(s) > 1e-4)) silent.push(`${n} pitch ${pitch} tone ${tone} at ${sampleRate}`);
          }
    expect(silent).toEqual([]);
  }, 600000);
  it('every sound, on a fine grid of pitch (a twelfth of an octave apart, and the reported 1.285), at 8 and 22.05 kHz', () => {
    const pitches = [1.285, ...Array.from({ length: 49 }, (_, i) => 2 ** ((i - 24) / 12))];
    const silent: string[] = [];
    for (const n of all)
      for (const sampleRate of [8000, 22050])
        for (const pitch of pitches) if (!(peak(renderSound(n, { pitch }, { sampleRate, seed: 4 })) > 1e-4)) silent.push(`${n} pitch ${pitch} at ${sampleRate}`);
    expect(silent).toEqual([]);
  }, 600000);
  it('the reported cases: chirp and clicker at pitch 4, and chirp at 1.285, at 8 kHz', () => {
    for (const [n, pitch] of [['chirp', 4], ['clicker', 4], ['chirp', 1.285]] as const)
      expect(peak(renderSound(n, { pitch }, { sampleRate: 8000 })), `${n} ${pitch}`).toBeGreaterThan(0.01);
  });
});
