// The extended catalogue (soundfeel/more): it registers through the core, leaves the core untouched, and each of
// its sounds meets the core's standards, is distinct from every other sound, and sits at the core's loudness.
// Approved sounds and materials are fingerprinted (test/more-fingerprints.json); the limits sweep is in
// more-limits.test.ts and the options every sound responds to in options.test.ts.
import { describe, expect, it } from 'vitest';
import { define, materials, recipeOf, renderSound, sounds } from '../src/index';
import { internals } from '../src/kit';
import { distance, profile, spectrum } from '../scripts/spectrum';
import { MIN_DISTANCE } from '../scripts/catalogue-check-rules';
import fingerprints from './more-fingerprints.json';

const core = Object.keys(sounds);
// Rendered before the catalogue is imported, to show importing it changes nothing in the core.
const before = Object.fromEntries(core.map((n) => [n, Array.from(renderSound(n, {}, { seed: 4 }))]));
const { catalogue, catalogueMaterials, approved, allSounds, FAMILIES } = await import('../src/more/index');
const names = Object.values(catalogue).flatMap((f) => Object.keys(f));
const def = (n: string) => Object.values(catalogue).find((f) => n in f)![n];
const peak = (s: Float32Array) => s.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
const dB = (x: number) => 20 * Math.log10(x);
const fingerprint = (s: Float32Array) => [s.length, s.reduce((a, x) => a + Math.abs(x), 0), s.reduce((a, x, i) => a + x * (i % 97), 0)];

describe('the catalogue registers through the core', () => {
  it('families in order, every sound in one, all names unique, and allSounds is the core plus the catalogue', () => {
    expect(Object.keys(catalogue)).toEqual([...FAMILIES]);
    expect(new Set(names).size).toBe(names.length);
    expect(Object.keys(allSounds)).toEqual([...core, ...names]);
  });

  it('the docs state the numbers as they are: sounds, families, materials, and sound-and-material variants', async () => {
    const { readFileSync } = await import('node:fs');
    const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');
    const total = Object.keys(allSounds).length;
    const allMaterials = 4 + catalogueMaterials.length;
    // A variant is a sound in a material that changes its render; a sound no material changes counts once.
    const mats = ['plastic', 'wood', 'metal', 'glass', ...catalogueMaterials];
    const changed = (n: string) => new Set(mats.map((m) => fingerprint(renderSound(n, {}, { seed: 5, material: m })).join())).size;
    const variants = Object.keys(allSounds).reduce((sum, n) => sum + changed(n), 0);
    const struckCount = Object.keys(allSounds).filter((n) => changed(n) > 1).length;
    const readme = read('README.md');
    expect(readme).toContain(`${total} built-in sounds and ${allMaterials} materials`);
    expect(readme).toContain(`${names.length} more in ${FAMILIES.length} families`);
    expect(readme).toContain(`that is ${variants} distinct sounds: the ${struckCount} struck sounds in all ${allMaterials} materials, and the ${total - struckCount} others`);
    expect(read('llms.txt')).toContain(`${total} built-in sounds: the core 23 and ${names.length} more in ${FAMILIES.length} families`);
  }, 120000);

  it('importing it leaves every core sound sample-identical and the core lists unchanged', () => {
    for (const n of core) expect(Array.from(renderSound(n, {}, { seed: 4 })), n).toEqual(before[n]);
    expect(Object.keys(sounds)).toHaveLength(23);
    expect(materials).toEqual(['plastic', 'wood', 'metal', 'glass']);
  });

  it('every sound plays by name, with a family, a batch, an about line and a job', () => {
    for (const [family, entries] of Object.entries(catalogue)) {
      for (const [n, d] of Object.entries(entries)) {
        expect(d.family, n).toBe(family);
        expect(d.batch, n).toBeGreaterThanOrEqual(1);
        expect(d.about.startsWith(`${n}:`), n).toBe(true);
        expect(d.use.length, n).toBeGreaterThan(30);
        expect(renderSound(n).length, n).toBeGreaterThan(0);
      }
    }
  });

  it('no core sound or material can be replaced, and no name registered twice', () => {
    expect(() => internals.register('click', def('latch'))).toThrow(/already a sound/);
    expect(() => internals.register('latch', def('latch'))).toThrow(/already a sound/);
    const physics = { ring: 1, slope: 1, spread: 1, contact: 1, noise: 1, noiseHz: 1, level: 1 };
    expect(() => internals.addMaterial('wood', physics)).toThrow(/already a material/);
    expect(() => internals.addMaterial('rubber', physics)).toThrow(/already a material/);
  });

  it('textures do not change with the material', () => {
    for (const n of Object.keys(catalogue.textures)) expect(Array.from(renderSound(n, {}, { material: 'rubber', seed: 2 })), n).toEqual(Array.from(renderSound(n, {}, { seed: 2 })));
  });
});

describe('approval', () => {
  it('every approved sound and material has a fingerprint, and every fingerprint is approved', () => {
    const printed = [...Object.keys(fingerprints.sounds), ...Object.keys(fingerprints.materials)];
    expect(printed.sort()).toEqual([...approved].sort());
    for (const n of approved) expect(names.includes(n) || catalogueMaterials.includes(n), n).toBe(true);
  });
  for (const [n, expected] of Object.entries(fingerprints.sounds)) {
    it(`${n} is unchanged from the version approved by ear`, () => {
      const [length, sum, weighted] = fingerprint(renderSound(n, {}, { seed: 5 }));
      expect(length).toBe(expected[0]);
      expect(sum).toBeCloseTo(expected[1], 4);
      expect(weighted).toBeCloseTo(expected[2], 4);
    });
  }
  for (const [material, byName] of Object.entries(fingerprints.materials)) {
    it(`${material} is unchanged from the version approved by ear`, () => {
      for (const [n, expected] of Object.entries(byName)) {
        const [length, sum, weighted] = fingerprint(renderSound(n, {}, { seed: 5, material }));
        expect(length, n).toBe(expected[0]);
        expect(sum, n).toBeCloseTo(expected[1], 4);
        expect(weighted, n).toBeCloseTo(expected[2], 4);
      }
    });
  }
});

describe('every catalogue sound meets the core standards', () => {
  for (const n of names) {
    const d = def(n);
    it(`${n}: starts and ends silent, near its stated level, quiet, varied per seed, softer with level and off`, () => {
      for (let seed = 1; seed <= 6; seed++) {
        const s = renderSound(n, {}, { seed });
        expect(Math.abs(s[0]), 'first sample').toBeLessThan(0.01);
        expect(Math.abs(s[s.length - 1]), 'last sample').toBe(0);
        expect(s.length).toBeLessThanOrEqual(2.1 * 48000);
      }
      let mean = 0;
      for (let seed = 1; seed <= 6; seed++) mean += peak(renderSound(n, {}, { seed })) / 6;
      expect(mean).toBeGreaterThan(d.level * 0.6);
      expect(mean).toBeLessThan(d.level * 1.3);
      expect(d.level).toBeLessThan(0.4);
      expect(Array.from(renderSound(n, {}, { seed: 1 }))).toEqual(Array.from(renderSound(n, {}, { seed: 1 })));
      expect(peak(renderSound(n, { level: 0.5 }, { seed: 3 }))).toBeLessThan(peak(renderSound(n, {}, { seed: 3 })) * 0.6);
      expect(peak(renderSound(n, { off: true }, { seed: 3 }))).toBeLessThan(peak(renderSound(n, {}, { seed: 3 })));
    });
  }
});

describe('distinct and balanced', () => {
  const all = [...core, ...names];
  const profiles = Object.fromEntries(all.map((n) => [n, profile(renderSound(n, {}, { seed: 1 }))]));

  it(`no catalogue sound is within ${MIN_DISTANCE} of any other sound, core or catalogue`, () => {
    const close: string[] = [];
    for (const n of names) for (const m of all) if (m !== n && distance(profiles[n], profiles[m]) <= MIN_DISTANCE) close.push(`${n} ~ ${m}`);
    expect(close).toEqual([]);
  }, 120000);

  it('every catalogue sound is inside the core loudness range (A-weighted)', () => {
    const loud = (n: string) => dB(spectrum(renderSound(n, {}, { seed: 1 })).loudness);
    const coreLoud = core.map(loud);
    const [lo, hi] = [Math.min(...coreLoud), Math.max(...coreLoud)];
    const outside = names.filter((n) => !(loud(n) > lo && loud(n) < hi));
    expect(outside).toEqual([]);
  }, 120000);
});

describe('tuned sounds are in tune', () => {
  // The strongest frequency within a semitone of `expected`, scanned in 1-cent steps (Goertzel), as the core's tests.
  function pitchNear(s: Float32Array, expected: number, from: number, to: number, sr = 48000): number {
    let best = expected;
    let bestPower = -1;
    for (let c = -100; c <= 100; c++) {
      const f = expected * 2 ** (c / 1200);
      const w = 2 * Math.cos((2 * Math.PI * f) / sr);
      let s1 = 0;
      let s2 = 0;
      for (let i = Math.round(from * sr); i < Math.min(s.length, Math.round(to * sr)); i++) [s1, s2] = [s[i] + w * s1 - s2, s1];
      const power = s1 * s1 + s2 * s2 - w * s1 * s2;
      if (power > bestPower) [bestPower, best] = [power, f];
    }
    return best;
  }
  const cents = (f: number, g: number) => 1200 * Math.log2(f / g);
  const { GLIDE_LOW, TINE_LOW } = internals.registers;
  const scales = { 'C major': { tonic: 0, steps: [0, 2, 4, 5, 7, 9, 11] }, 'A minor': { tonic: 9, steps: [0, 2, 3, 5, 7, 8, 10] }, 'F# minor': { tonic: 6, steps: [0, 2, 3, 5, 7, 8, 10] }, 'Bb major': { tonic: 10, steps: [0, 2, 4, 5, 7, 9, 11] } };
  const cases = [['C major', 1], ['C major', 5], ['A minor', 3], ['F# minor', 1], ['Bb major', 6]] as const;

  it('batch 1 instruments play the degree asked for, within 5 cents, in several keys', () => {
    for (const [key, degree] of cases) {
      for (const [n, low, from, to] of [['pluck', GLIDE_LOW, 0.1, 0.4], ['marimba', GLIDE_LOW, 0.1, 0.4], ['woodblock', TINE_LOW, 0.005, 0.06], ['mug', TINE_LOW, 0.02, 0.2]] as const) {
        const f = internals.noteIn(scales[key], degree, low);
        expect(Math.abs(cents(pitchNear(renderSound(n, { note: degree }, { key }), f, from, to), f)), `${n} ${key} ${degree}`).toBeLessThan(5);
      }
    }
  });

  it('every tuned struck sound (a tuned recipe) plays its written pitch on degree 1 in C, in every catalogue material', () => {
    for (const n of names) {
      const r = recipeOf(n);
      if (!r?.recipe.tuned) continue;
      const f = internals.noteIn(scales['C major'], 1, r.recipe.low!);
      // A sound that glides into its note is checked as designed (plastic): a dead material (rubber) silences it
      // before the glide has settled, so there is no settled pitch to measure.
      const glides = r.recipe.parts[0].modes[0].glideMs !== undefined;
      for (const material of glides ? ['plastic'] : ['plastic', ...catalogueMaterials]) {
        const s = renderSound(n, {}, { material });
        // Measured once any designed glide into the note has settled: four time constants of the first mode's glide
        // (gong bends up into its note with 150 ms), otherwise early in the ring.
        // Only the first strike is degree 1 (later ones may be other notes): measured from just after it to the next
        // strike, or once any designed glide into the note has settled (five time constants: gong bends up over 150 ms).
        const [first, ...rest] = r.recipe.parts;
        const glide = first.modes[0].glideMs;
        const from = first.at / 1000 + (glide ? (5 * glide) / 1000 : 0.003);
        const next = Math.min(...rest.map((p) => p.at / 1000).filter((at) => at > first.at / 1000), from + 0.25, s.length / 48000);
        expect(Math.abs(cents(pitchNear(s, f, from, next), f)), `${n} ${material}`).toBeLessThan(5);
      }
    }
  });
});

describe('materials', () => {
  const struck = core.filter((n) => sounds[n as keyof typeof sounds].family === 'mechanical' || n === 'error');
  const all = ['plastic', 'wood', 'metal', 'glass', ...catalogueMaterials];
  const measure = (material: string) => {
    let loudness = 0;
    let centroid = 0;
    let ms = 0;
    for (const n of struck) {
      const s = renderSound(n, {}, { seed: 1, material });
      const sp = spectrum(s);
      const p = peak(s);
      let end = s.length - 1;
      while (end > 0 && Math.abs(s[end]) < p * 1e-3) end--;
      loudness += dB(sp.loudness) / struck.length;
      centroid += sp.centroid / struck.length;
      ms += ((end / 48000) * 1000) / struck.length;
    }
    return { loudness, centroid, ms };
  };
  const m = Object.fromEntries(all.map((x) => [x, measure(x)]));
  const profiles = Object.fromEntries(all.map((x) => [x, struck.map((n) => profile(renderSound(n, {}, { seed: 1, material: x })))]));
  const apart = (a: string, b: string) => profiles[a].reduce((s, p, i) => s + distance(p, profiles[b][i]), 0) / struck.length;

  it("each catalogue material is trimmed to within 1 dB of plastic's average loudness", () => {
    for (const x of catalogueMaterials) expect(Math.abs(m[x].loudness - m.plastic.loudness), x).toBeLessThan(1);
  });
  it('each catalogue material is at least 5.7 from every other material (the closest approved pair, plastic and ceramic)', () => {
    for (const x of catalogueMaterials) for (const y of all) if (x !== y) expect(apart(x, y), `${x} vs ${y}`).toBeGreaterThanOrEqual(5.7);
  }, 60000);
  it('rubber is the dullest of the approved six and shorter than all but paper; ceramic the brightest of those six', () => {
    for (const x of ['plastic', 'wood', 'metal', 'glass', 'ceramic']) {
      expect(m.rubber.ms, x).toBeLessThan(m[x].ms);
      expect(m.rubber.centroid, x).toBeLessThan(m[x].centroid);
    }
    for (const x of ['plastic', 'wood', 'metal', 'glass']) expect(m.ceramic.centroid, x).toBeGreaterThan(m[x].centroid);
    expect(m.ceramic.ms).toBeGreaterThan(m.plastic.ms);
    expect(m.ceramic.ms).toBeLessThan(m.glass.ms);
  });
  it('every material keeps the struck sounds under full scale at full intensity', () => {
    for (const material of catalogueMaterials) for (const n of struck) expect(peak(renderSound(n, { intensity: 1 }, { material })), `${n} ${material}`).toBeLessThan(0.9);
  });
});

describe('recipeOf: a new sound from a built-in one', () => {
  it('round-trips: every sound recipeOf accepts, defined from its copy, plays the same samples in every material', () => {
    // Textures included: they keep their fixed material through the recipe (Recipe.material), so a copy does too.
    const all = ['plastic', 'wood', 'metal', 'glass', ...catalogueMaterials];
    const names = Object.keys(allSounds).filter((n) => recipeOf(n));
    expect(names.length).toBeGreaterThan(60); // 72 today: the core's 14 mechanical sounds and the catalogue's struck sounds and textures
    for (const n of names) {
      const { recipe, defaults } = recipeOf(n)!;
      define(`my-${n}`, recipe, defaults);
      for (const material of all) {
        for (const o of [{}, { pitch: 1.2, note: 3, ring: 1.4, tone: 0.8, intensity: 0.9 }]) {
          const mine = renderSound(`my-${n}`, o, { seed: 3, material });
          const theirs = renderSound(n, o, { seed: 3, material });
          expect(mine.length === theirs.length && mine.every((x, i) => x === theirs[i]), `${n} ${material} ${JSON.stringify(o)}`).toBe(true);
        }
      }
    }
  }, 120000);
  it("a texture's copy keeps the texture's fixed material: it does not change with the site's", () => {
    const { recipe, defaults } = recipeOf('page')!;
    expect(recipe.material).toBe('plastic');
    define('my-page-2', recipe, defaults);
    expect(Array.from(renderSound('my-page-2', {}, { material: 'metal' }))).toEqual(Array.from(renderSound('page', {}, { material: 'plastic' })));
  });
  it("define() refuses a catalogue sound's name once the catalogue is imported, so play() and allSounds agree", () => {
    const { recipe } = recipeOf('knock')!;
    for (const n of ['latch', 'coin', 'pluck']) expect(() => define(n, recipe), n).toThrow(/built-in sound/);
  });
  it('a derived sound can change anything, and the copy is not the original', () => {
    const { recipe, defaults } = recipeOf('latch')!;
    recipe.parts[0].g = 0;
    define('soft-latch', { ...recipe, level: 0.1 }, { ...defaults, ring: 2 });
    expect(peak(renderSound('soft-latch'))).toBeLessThan(peak(renderSound('latch')));
    expect(recipeOf('latch')!.recipe.parts[0].g).not.toBe(0);
  });
  it('is undefined for sounds not made from a recipe, and for names that are not sounds', () => {
    for (const n of ['tinkle', 'fold', 'success', 'pluck', 'countdown', 'nothing', 'constructor']) expect(recipeOf(n), n).toBeUndefined();
  });
});
