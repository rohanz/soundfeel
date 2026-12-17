// The cases test/core-0.1.0.test.ts compares with 0.1.0, and the fingerprint it compares (shared with the script
// that wrote the 0.1.0 data, scripts/core-0.1.0.ts).
import { createHash } from 'node:crypto';
import type { Key, PlayOptions } from '../src/index';

export const RATES = [8000, 22050, 44100, 48000, 96000];
export const KEYS: Key[] = ['C major', 'A minor', 'F# major'];
export const NOTES = [undefined, -14, 1, 15, 22, 29];
// Every case at seed 3; at the default note and note 1, seeds 1 and 7 too (the seed moves every random draw).
const SEEDS = (note: number | undefined) => (note === undefined || note === 1 ? [3, 1, 7] : [3]);

export function CASES(names: string[]) {
  return names.flatMap((name) =>
    RATES.flatMap((sampleRate) =>
      KEYS.flatMap((key) =>
        NOTES.flatMap((note) =>
          SEEDS(note).map((seed) => ({
            id: `${name} ${sampleRate} ${key} ${note ?? 'default'} ${seed}`,
            name,
            note,
            options: (note === undefined ? {} : { note }) as PlayOptions,
            context: { key, sampleRate, seed },
          })),
        ),
      ),
    ),
  );
}

/** A hash of the exact bytes of the samples (SHA-256, first 16 hex digits): any change to any sample changes it. */
export function fingerprint(s: Float32Array): string {
  return createHash('sha256').update(new Uint8Array(s.buffer, s.byteOffset, s.byteLength)).digest('hex').slice(0, 16);
}
