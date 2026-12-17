// No sound renders silence at the ends of its size and brightness dials, at any supported rate. A small part at a
// low rate can put every partial past what the rate holds (a chirp or a clicker at pitch 4 at 8 kHz did, and came
// out as all zeros); such a sound is moved down by octaves until its lowest part fits (src/strike.ts, textures).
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
  it('the reported cases: chirp and clicker at pitch 4, 8 kHz', () => {
    for (const n of ['chirp', 'clicker']) expect(peak(renderSound(n, { pitch: 4 }, { sampleRate: 8000 })), n).toBeGreaterThan(0.01);
  });
});
