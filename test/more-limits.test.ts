// The limits hold for every catalogue sound: every combination of option extremes, in every catalogue material
// (rotating through them), never above full scale and never longer than 2.1 s. One test per family, so they run
// in parallel and each stays inside its timeout.
import { describe, expect, it } from 'vitest';
import { renderSound } from '../src/index';
import { catalogue, catalogueMaterials } from '../src/more/index';

const peak = (s: Float32Array) => s.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
const KEYS = ['intensity', 'pitch', 'ring', 'tone', 'level', 'seconds', 'note', 'off'] as const;
const LOW = { intensity: 0, pitch: 0.25, ring: 0.3, tone: 0.3, level: 0, seconds: 0.1, note: -21, off: false };
const HIGH = { intensity: 1, pitch: 4, ring: 3, tone: 3, level: 2, seconds: 2, note: 29, off: true };

describe('the limits hold for the catalogue', () => {
  for (const [family, entries] of Object.entries(catalogue)) {
    it(`${family}: every combination of extremes, in every catalogue material, at most full scale and 2.1 s`, () => {
      for (const n of Object.keys(entries)) {
        for (let mask = 0; mask < 1 << KEYS.length; mask++) {
          const o = Object.fromEntries(KEYS.map((key, i) => [key, mask & (1 << i) ? HIGH[key] : LOW[key]]));
          const material = catalogueMaterials[mask % catalogueMaterials.length];
          const s = renderSound(n, o, { material, seed: mask });
          expect(peak(s) <= 1 && s.every(Number.isFinite) && s.length <= 2.1 * 48000, `${n} ${material} ${JSON.stringify(o)}`).toBe(true);
        }
        for (const sampleRate of [8000, 192000]) expect(peak(renderSound(n, {}, { sampleRate })), `${n} at ${sampleRate}`).toBeLessThanOrEqual(1);
      }
    }, 600000);
  }
  it('material names that are not materials are refused', () => {
    for (const bad of ['constructor', '__proto__', 'toString']) expect(() => renderSound('latch', {}, { material: bad })).toThrow(/Not a material/);
  });
});
