// The cases test/core-0.1.0.test.ts compares with 0.1.0, and the fingerprint it compares (shared with the script
// that wrote the 0.1.0 data, scripts/core-0.1.0.ts).
import type { Key, PlayOptions } from '../src/index';

export const RATES = [22050, 48000];
export const KEYS: Key[] = ['C major', 'A minor', 'F# major'];
export const NOTES = [undefined, -14, 1, 15, 22, 29];

export function CASES(names: string[]) {
  return names.flatMap((name) =>
    RATES.flatMap((sampleRate) =>
      KEYS.flatMap((key) =>
        NOTES.map((note) => ({
          id: `${name} ${sampleRate} ${key} ${note ?? 'default'}`,
          name,
          note,
          options: (note === undefined ? {} : { note }) as PlayOptions,
          context: { key, sampleRate, seed: 3 },
        })),
      ),
    ),
  );
}

/** Length, the sum of magnitudes and a position-weighted sum: any change to the samples moves at least one. */
export function fingerprint(s: Float32Array): number[] {
  let a = 0;
  let b = 0;
  for (let i = 0; i < s.length; i++) {
    a += Math.abs(s[i]);
    b += s[i] * (i % 97);
  }
  return [s.length, +a.toPrecision(10), +b.toPrecision(10)];
}
