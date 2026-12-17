// The first-release review: every number checked at the public boundary, bounded work, and the smaller fixes.
// Each test here failed (or, for the loops, hung) before its fix.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { define, keyChord, keyNote, materials, noteHz, renderSound, setKey, setLevel, setMaterial, sounds } from '../src/index';
import { recipes } from '../src/recipes';
import { checkRecipe } from '../src/limits';

const allFinite = (s: Float32Array) => s.every((x) => Number.isFinite(x));

describe('degrees and registers (review item 1)', () => {
  it('degree 0 and negative degrees give a chord and a note, they do not loop', () => {
    for (const degree of [0, -1, -7, -21]) {
      expect(keyChord('C major', degree).every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(keyNote('A minor', degree))).toBe(true);
    }
    for (const name of ['fold', 'bloom', 'lift', 'tinkle', 'tine']) expect(allFinite(renderSound(name, { note: 0 }))).toBe(true);
  });

  it('a degree or register that is not a finite number is refused, not looped on', () => {
    expect(() => keyNote('C major', NaN)).toThrow(RangeError);
    expect(() => keyNote('C major', 1, NaN)).toThrow(RangeError);
    expect(() => keyChord('C major', Infinity)).toThrow(RangeError);
    expect(() => keyChord('C major', 1, -5)).not.toThrow(); // clamped into range
  });

  it('degree 0 is the note below the tonic, one scale step under degree 1', () => {
    expect(keyNote('C major', 0)).toBeCloseTo(keyNote('C major', 1) * 2 ** (-1 / 12), 3); // B under C
  });
});

describe('recipes and defaults cannot make unbounded work (review item 2)', () => {
  it('a recipe with an enormous contact is clamped and renders within the 1.2 s limit', () => {
    define('long-contact', { about: 'x', level: 0.4, parts: [{ at: 0, contactMs: 1e9, g: 1, modes: [{ f: 500, ms: 1e9, g: 1 }] }] });
    const s = renderSound('long-contact');
    expect(s.length).toBeLessThanOrEqual(1.2 * 48000);
    expect(allFinite(s)).toBe(true);
  });

  it('defaults with a tiny tone are clamped', () => {
    define('tiny-tone', recipes.click, { tone: 1e-9 });
    expect(renderSound('tiny-tone').length).toBeLessThanOrEqual(1.2 * 48000);
  });

  it('a recipe that is not a finite number, or has too many parts or modes, is refused', () => {
    expect(() => define('bad-f', { about: 'x', level: 0.4, parts: [{ at: 0, contactMs: 1, g: 1, modes: [{ f: NaN, ms: 5, g: 1 }] }] })).toThrow(/parts\[0\]\.modes\[0\]\.f/);
    const part = { at: 0, contactMs: 1, g: 1, modes: [{ f: 500, ms: 5, g: 1 }] };
    expect(() => define('many', { about: 'x', level: 0.4, parts: Array(17).fill(part) })).toThrow(/1 to 16 parts/);
  });

  it('every built-in recipe is already inside the limits, so checking changes nothing', () => {
    for (const recipe of Object.values(recipes)) expect(checkRecipe(recipe)).toEqual(recipe);
  });

  it('the sample rate is bounded too', () => {
    expect(renderSound('click', {}, { sampleRate: 1e9 }).length).toBeLessThanOrEqual(1.2 * 192000);
    expect(() => renderSound('click', {}, { sampleRate: NaN })).toThrow(RangeError);
  });
});

describe('play options are checked at the boundary (review item 3)', () => {
  it('out-of-range numbers are clamped, so the samples stay finite', () => {
    expect(allFinite(renderSound('click', { pitch: -1 }))).toBe(true);
    expect(allFinite(renderSound('click', { pitch: 1e6, intensity: 50, ring: 1e6, tone: -3 }))).toBe(true);
    expect(allFinite(renderSound('fold', { seconds: 1e9, note: 1e9 }))).toBe(true);
  });

  it('values that are not finite numbers are refused with the option named', () => {
    expect(() => renderSound('click', { pitch: NaN })).toThrow(/pitch must be a finite number/);
    expect(() => renderSound('click', { level: Infinity })).toThrow(/level must be a finite number/);
    expect(() => renderSound('click', { intensity: NaN })).toThrow(/intensity/);
    expect(() => renderSound('bloom', { chord: Array(9).fill('C4') })).toThrow(/at most 8 notes/);
  });
});

describe('determinism of tuned sounds (review item 11)', () => {
  it("a tuned render does not depend on what was rendered before it", async () => {
    vi.resetModules();
    const a = await import('../src/sounds');
    const first = Array.from(a.renderSound('click', { ring: 2, pitch: 2 }, { seed: 3 }));
    vi.resetModules();
    const b = await import('../src/sounds');
    b.renderSound('click', { ring: 2, pitch: 0.5 }, { seed: 3 }); // a different size with the same ring, first
    expect(Array.from(b.renderSound('click', { ring: 2, pitch: 2 }, { seed: 3 }))).toEqual(first);
  });
});

describe('note names (review item 12)', () => {
  it('B# and Cb cross the octave the way their letters say', () => {
    expect(noteHz('B#4')).toBeCloseTo(noteHz('C5'), 6);
    expect(noteHz('Cb4')).toBeCloseTo(noteHz('B3'), 6);
    expect(noteHz('E#4')).toBeCloseTo(noteHz('F4'), 6);
  });
});

describe('package and docs (review items 13, 14)', () => {
  const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  it('soundfeel/min has types', () => {
    const min = JSON.parse(read('package.json')).exports['./min'];
    expect(min.types).toBe('./dist/index.d.ts');
  });
  it('the docs give one place that silences everything, which removing init() is not', () => {
    for (const file of ['SKILL.md', 'llms.txt']) {
      expect(read(file)).not.toMatch(/remove the `init\(\)` call/);
      expect(read(file)).toContain('allow: () => false');
    }
  });
});

describe('names are own properties only (review item 15)', () => {
  it('inherited object names are not sounds', () => {
    expect(() => renderSound('constructor')).toThrow(/Unknown sound "constructor"/);
    expect(() => renderSound('toString')).toThrow(/Unknown sound/);
    expect('constructor' in sounds).toBe(true); // why: a plain object inherits it
  });
  it('define() accepts a name that is only inherited, and refuses a real built-in', () => {
    expect(() => define('valueOf', recipes.tap)).not.toThrow();
    expect(renderSound('valueOf').length).toBeGreaterThan(0);
    expect(() => define('click', recipes.tap)).toThrow(/built-in/);
  });
});

describe('the whole boundary, swept (the same class elsewhere)', () => {
  it('every sound, at every extreme of every option and sample rate, gives finite samples in a bounded buffer', () => {
    const extremes = [
      { intensity: 0, pitch: 0.25, note: -21, level: 0, ring: 0.3, tone: 0.3, seconds: 0.1 },
      { intensity: 1, pitch: 4, note: 29, level: 2, ring: 3, tone: 3, seconds: 2 },
      { intensity: -9, pitch: -9, note: -1e9, level: -9, ring: -9, tone: -9, seconds: -9 }, // clamped up
      { intensity: 9e9, pitch: 9e9, note: 1e9, level: 9e9, ring: 9e9, tone: 9e9, seconds: 9e9 }, // clamped down
    ];
    for (const name of Object.keys(sounds)) {
      for (const o of extremes) {
        for (const sampleRate of [8000, 192000]) {
          for (const material of ['plastic', 'glass'] as const) {
            const s = renderSound(name, o, { sampleRate, material });
            expect(allFinite(s), `${name} ${JSON.stringify(o)} ${sampleRate}`).toBe(true);
            expect(s.length).toBeLessThanOrEqual(2.1 * sampleRate);
          }
        }
      }
    }
  }, 120000);
});

// ---- Review round 2 ----

const peakOf = (s: Float32Array) => s.reduce((a, x) => Math.max(a, Math.abs(x)), 0);

describe('no render exceeds full scale, whatever it is given (round 2, item 1)', () => {
  const KEYS = ['intensity', 'pitch', 'ring', 'tone', 'level', 'seconds', 'note', 'off'] as const;
  const LOW = { intensity: 0, pitch: 0.25, ring: 0.3, tone: 0.3, level: 0, seconds: 0.1, note: -21, off: false };
  const HIGH = { intensity: 1, pitch: 4, ring: 3, tone: 3, level: 2, seconds: 2, note: 29, off: true };
  const corner = (mask: number) => Object.fromEntries(KEYS.map((k, i) => [k, mask & (1 << i) ? HIGH[k] : LOW[k]]));

  it('the two cases found: a built-in at extreme settings, and a recipe whose reference nearly cancels', () => {
    expect(peakOf(renderSound('pickup', { pitch: 4, ring: 0.3, tone: 0.3, intensity: 1 }, { material: 'wood' }))).toBeLessThanOrEqual(1);
    define('cancelling', { about: 'x', level: 0.4, parts: [{ at: 0, contactMs: 0.5, g: 1, modes: [{ f: 500, ms: 20, g: 1 }, { f: 500, ms: 20, g: -0.999999 }] }] });
    for (let seed = 0; seed < 20; seed++) expect(peakOf(renderSound('cancelling', {}, { seed }))).toBeLessThanOrEqual(1);
  });

  it('every sound at every combination of extremes, in wood and glass', () => {
    for (const material of ['wood', 'glass'] as const) {
      for (const name of Object.keys(sounds)) {
        for (let mask = 0; mask < 1 << KEYS.length; mask++) {
          const s = renderSound(name, corner(mask), { material, seed: mask });
          expect(peakOf(s) <= 1 && allFinite(s), `${name} ${material} ${JSON.stringify(corner(mask))}`).toBe(true);
        }
      }
    }
  }, 120000);

  it('random mixes of extremes and in-between values, in every material, rate and seed', () => {
    let state = 12345;
    const rnd = () => ((state = (state * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const names = Object.keys(sounds);
    for (let i = 0; i < 600; i++) {
      const o = Object.fromEntries(KEYS.map((k) => [k, k === 'off' ? rnd() < 0.5 : rnd() < 0.6 ? (rnd() < 0.5 ? LOW[k] : HIGH[k]) : LOW[k] + rnd() * ((HIGH[k] as number) - (LOW[k] as number))]));
      const name = names[Math.floor(rnd() * names.length)];
      const material = materials[Math.floor(rnd() * 4)];
      const sampleRate = [8000, 22050, 44100, 48000, 96000, 192000][Math.floor(rnd() * 6)];
      const s = renderSound(name, o, { material, sampleRate, seed: Math.floor(rnd() * 1e9) });
      expect(peakOf(s) <= 1 && allFinite(s), `${name} ${material} ${sampleRate} ${JSON.stringify(o)}`).toBe(true);
    }
  }, 120000);

  it('adversarial recipes, at extreme defaults and options, stay within full scale', () => {
    const loud = { f: 300, ms: 5000, g: 4 };
    const adversaries = {
      'all-max': { about: 'x', level: 1, parts: Array.from({ length: 16 }, () => ({ at: 0, contactMs: 0.02, g: 4, modes: Array(16).fill(loud), noise: { f: 3000, q: 0.1, attackMs: 0, ms: 5000, g: 4 } })) },
      'near-nyquist': { about: 'x', level: 1, parts: [{ at: 0, contactMs: 0.02, g: 4, modes: [{ f: 20000, ms: 5000, g: 4 }, { f: 3990, ms: 5000, g: 4 }] }] },
      silent: { about: 'x', level: 1, parts: [{ at: 0, contactMs: 1, g: 0, modes: [{ f: 500, ms: 10, g: 0 }] }] },
      'cancel-many': { about: 'x', level: 1, parts: [0, 1].map((k) => ({ at: 0, contactMs: 1, g: k ? -1 : 1, modes: [{ f: 800, ms: 50, g: 1 }, { f: 1600, ms: 50, g: -1 }] })) },
      tuned: { about: 'x', level: 1, tuned: true, parts: [{ at: 0, contactMs: 0.02, g: 4, modes: [{ f: 440, ms: 5000, g: 4 }] }] },
    };
    for (const [name, recipe] of Object.entries(adversaries)) {
      define(`adv-${name}`, recipe, { intensity: 1, tone: 3, size: 4, ring: 3 });
      for (const material of materials) {
        for (const sampleRate of [8000, 192000]) {
          for (const o of [{}, corner(0), corner(255), { pitch: 0.25, ring: 3, level: 2, intensity: 1 }]) {
            const s = renderSound(`adv-${name}`, o, { material, sampleRate });
            expect(peakOf(s) <= 1 && allFinite(s), `${name} ${material} ${sampleRate}`).toBe(true);
          }
        }
      }
    }
  }, 120000);
});

describe('names are only names (round 2, items 2, 3 and 6, and the same class everywhere)', () => {
  const NAMES = ['constructor', '__proto__', 'toString', 'hasOwnProperty'];
  it('every pure entry point that takes a name refuses an inherited one', () => {
    for (const n of NAMES) {
      expect(() => renderSound(n), n).toThrow(/Unknown sound/);
      expect(() => renderSound('click', {}, { material: n as never }), n).toThrow(/Not a material/);
      expect(() => renderSound('tinkle', {}, { material: n as never }), n).toThrow(/Not a material/); // not only mechanical sounds
      expect(() => renderSound('fold', {}, { key: `C ${n}` }), n).toThrow(/Not a key/);
      expect(() => renderSound('fold', {}, { key: n }), n).toThrow(/Not a key/);
      expect(() => keyNote(`C ${n}`, 1), n).toThrow(/Not a key/);
      expect(() => keyChord(`C ${n}`, 1), n).toThrow(/Not a key/);
      expect(() => keyNote({ tonic: n, scale: [0, 4, 7] }, 1), n).toThrow(/custom key/);
      expect(() => noteHz(n), n).toThrow(/Not a note name/);
      expect(() => renderSound('bloom', { chord: [n] }), n).toThrow(/Not a note name/);
      expect(() => setKey(`C ${n}`), n).toThrow(/Not a key/);
      expect(() => setMaterial(n as never), n).toThrow(/Not a material/);
    }
  });
  it('an unknown material is refused for every sound, not only the mechanical ones', () => {
    expect(() => renderSound('tinkle', {}, { material: 'stone' as never })).toThrow(/Not a material/);
  });
  it('a sparse custom scale is refused', () => {
    // eslint-disable-next-line no-sparse-arrays
    expect(() => keyNote({ tonic: 'C', scale: [0, ,] as number[] }, 1)).toThrow(/custom key/);
  });
  it('the setters check their value before init() too, as the docs say', () => {
    expect(() => setKey('invalid')).toThrow(/Not a key/);
    expect(() => setMaterial('stone' as never)).toThrow(/Not a material/);
    expect(() => setLevel(NaN)).toThrow(RangeError);
  });
  it('a custom sound may have any of these names, and is then that sound', () => {
    for (const n of NAMES) {
      define(n, recipes.tap);
      expect(renderSound(n).length, n).toBeGreaterThan(0);
    }
  });
});

// ---- Review round 3 ----

describe('arrays with holes are refused, not skipped (round 3, item 1)', () => {
  it('a chord with a hole', () => {
    expect(() => renderSound('fold', { chord: new Array(1) })).toThrow(/note names/);
    // eslint-disable-next-line no-sparse-arrays
    expect(() => renderSound('bloom', { chord: ['A3', , 'E4'] as string[] })).toThrow(/note names/);
  });
  it('a recipe with a hole in its parts or modes', () => {
    const part = { at: 0, contactMs: 0.3, g: 1, modes: [{ f: 1800, ms: 10, g: 1 }] };
    expect(() => define('holey-parts', { about: 'x', level: 0.4, parts: [part, , part] as never })).toThrow(/parts\[1\] must be a part/);
    expect(() => define('holey-modes', { about: 'x', level: 0.4, parts: [{ ...part, modes: new Array(2) }] })).toThrow(/modes\[0\] must be a mode/);
  });
  it('a scale with holes, or too long to copy', () => {
    expect(() => keyNote({ tonic: 'C', scale: new Array(3) }, 1)).toThrow(/custom key/);
    expect(() => keyNote({ tonic: 'C', scale: new Array(1e9) }, 1)).toThrow(/custom key/);
  });
});
