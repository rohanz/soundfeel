// The limits hold for every catalogue sound: every combination of option extremes, in every catalogue material
// (rotating through them), never above full scale and never longer than 2.1 s. One test per family, so they run
// in parallel and each stays inside its timeout.
import { describe, expect, it } from 'vitest';
import { renderSound, type Key, type PlayOptions } from '../src/index';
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
  // Combined extremes: options at both ends together with keys whose degrees reach far (a one-note scale puts note
  // -21 twenty-one octaves down; a twelve-note one keeps it near), at the lowest and an ordinary sample rate. Work and
  // allocation in a renderer may depend on any of these together (a plucked string's delay line is one period
  // long), so each render must also stay quick: a bound on time catches a renderer allocating by the period.
  const KEYS_FAR: Key[] = ['C major', { tonic: 'C', scale: [0] }, { tonic: 'F#', scale: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }];
  const ENDS = [
    { pitch: 0.25, ring: 0.3, tone: 0.3, seconds: 0.1, intensity: 0 },
    { pitch: 4, ring: 3, tone: 3, seconds: 2, intensity: 1 },
  ];
  for (const [family, entries] of Object.entries(catalogue)) {
    it(`${family}: notes at both ends in far-reaching keys and custom scales, at 8 and 48 kHz, finite, bounded and quick`, () => {
      for (const n of Object.keys(entries)) {
        for (const key of KEYS_FAR) for (const sampleRate of [8000, 48000]) for (const note of [-21, 29]) for (const end of ENDS) {
          const label = `${n} ${JSON.stringify(key)} ${sampleRate} note ${note} ${JSON.stringify(end)}`;
          const t = performance.now();
          const s = renderSound(n, { ...end, note }, { key, sampleRate, seed: 2 });
          expect(peak(s) <= 1 && s.every(Number.isFinite) && s.length <= 2.1 * sampleRate, label).toBe(true);
          // About 10 ms on an idle machine; 2 s leaves room for a loaded one. The broken pluck took over 80 s.
          expect(performance.now() - t, label).toBeLessThan(2000);
        }
      }
    }, 600000);
  }
  it('a plucked string far out of range: bounded, finite and in time (the shapes the review found)', () => {
    const one = { tonic: 'C', scale: [0] };
    for (const [o, ctx] of [
      [{ note: -21 }, { key: one }],
      [{ note: 29 }, { sampleRate: 8000 }],
      [{ note: 29 }, { key: one, sampleRate: 8000 }],
    ] as [PlayOptions, { key?: Key; sampleRate?: number }][]) {
      for (const n of ['pluck', 'answer', 'arpup']) {
        const s = renderSound(n, o, ctx);
        expect(s.every(Number.isFinite) && peak(s) > 0 && s.length <= 2.1 * (ctx.sampleRate ?? 48000), `${n} ${JSON.stringify([o, ctx])}`).toBe(true);
      }
    }
  });
  it('material names that are not materials are refused', () => {
    for (const bad of ['constructor', '__proto__', 'toString']) expect(() => renderSound('latch', {}, { material: bad })).toThrow(/Not a material/);
  });
});
