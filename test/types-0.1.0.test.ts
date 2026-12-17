// The 0.1.0 public types, used as a site written against 0.1.0 uses them. This file is a compile-time check first
// (npm run typecheck covers test/): if a later version narrows what such code may do, or widens a type that code
// switches over exhaustively, tsc fails here. The one test at the end only makes vitest run the file.
import { expect, it } from 'vitest';
import {
  define,
  destroy,
  init,
  isEnabled,
  keyChord,
  keyNote,
  materials,
  noteHz,
  pad,
  play,
  renderSound,
  setEnabled,
  setKey,
  setLevel,
  setMaterial,
  sounds,
  type Family,
  type Feel,
  type InitOptions,
  type Key,
  type Material,
  type Mode,
  type Noise,
  type PadHandle,
  type PadOptions,
  type Part,
  type PlayOptions,
  type Recipe,
  type SoundName,
} from '../src/index';

// Exhaustive switches over the unions 0.1.0 published: they compile only while each stays exactly these names.
function describeMaterial(m: Material): string {
  switch (m) {
    case 'plastic':
    case 'wood':
    case 'metal':
    case 'glass':
      return m;
    default: {
      const never: never = m;
      return never;
    }
  }
}
function describeFamily(f: Family): string {
  switch (f) {
    case 'mechanical':
    case 'chime':
    case 'swell':
    case 'cue':
      return f;
    default: {
      const never: never = f;
      return never;
    }
  }
}
const everySound: Record<SoundName, true> = {
  detent: true, notch: true, rocker: true, tine: true, click: true, tap: true, knock: true, toggle: true, tick: true,
  copy: true, pickup: true, dismiss: true, send: true, discard: true, tinkle: true, bell: true, fold: true,
  bloom: true, lift: true, settle: true, success: true, error: true, notify: true,
};

// Values of the published types, written out and read back.
const options: InitOptions = { enabled: false, remember: true, level: 0.8, key: 'C major', auto: true, material: 'wood', tuning: { detent: { ring: 0.8 } }, debug: false };
const material: Material | undefined = options.material;
const fromList: Material = materials[0];
const family: Family = sounds.detent.family;
const playOptions: PlayOptions = { intensity: 0.5, pitch: 1, note: 3, chord: ['A3', 'E4'], level: 1, off: false, ring: 1, tone: 1, seconds: 0.3, wet: 0 };
const key: Key = { tonic: 'D', scale: [0, 2, 4, 7, 9] };
const mode: Mode = { f: 1800, ms: 10, g: 1, from: 1.2, glideMs: 4 };
const noise: Noise = { f: 4000, q: 1, attackMs: 0.1, ms: 3, g: 0.2 };
const part: Part = { at: 0, jitter: 1, contactMs: 0.3, g: 1, modes: [mode], noise };
const recipe: Recipe = { about: 'a latch', level: 0.4, tuned: false, parts: [part] };
const feel: Partial<Feel> = { intensity: 0.5, tone: 1, size: 1, ring: 1 };
const padOptions: PadOptions = { note: 1, level: 1 };

// The published signatures, as a caller's own function types would spell them.
const signatures: {
  init: (options?: InitOptions) => void;
  play: (name: SoundName | (string & {}), options?: PlayOptions) => void;
  setEnabled: (on: boolean) => void;
  isEnabled: () => boolean;
  setLevel: (level: number) => void;
  setKey: (key: Key) => void;
  setMaterial: (material: Material) => void;
  pad: (options?: PadOptions) => PadHandle;
  destroy: () => void;
  define: (name: string, recipe: Recipe, defaults?: Partial<Feel>) => void;
  renderSound: (name: SoundName | (string & {}), options?: PlayOptions, context?: { key?: Key; material?: Material; sampleRate?: number; seed?: number }) => Float32Array;
  keyNote: (key: Key, degree: number, low?: number) => number;
  keyChord: (key: Key, degree: number, low?: number, size?: number) => number[];
  noteHz: (name: string) => number;
} = { init, play, setEnabled, isEnabled, setLevel, setKey, setMaterial, pad, destroy, define, renderSound, keyNote, keyChord, noteHz };

it('the 0.1.0 types compile as a 0.1.0 site uses them', () => {
  expect(describeMaterial(material ?? fromList)).toBe('wood');
  expect(describeFamily(family)).toBe('mechanical');
  expect(Object.keys(everySound)).toEqual(Object.keys(sounds));
  expect([playOptions, key, recipe, feel, padOptions, signatures].every(Boolean)).toBe(true);
});
