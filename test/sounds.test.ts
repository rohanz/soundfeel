// Every sound tested as numbers: these are pure functions returning samples.
import { describe, expect, it } from 'vitest';
import { define, keyNote, materials, renderSound, sounds, type Family, type Material, type SoundName } from '../src/index';
import { madeOf } from '../src/materials';
import { spectrum } from '../scripts/spectrum';
import { recipes } from '../src/recipes';
import { DEFAULT_FEEL, MIN_GAP_MS, peak, rapidGain, render } from '../src/strike';
import { renderBloom, renderFold, renderGlide, renderTinkle, reverbTail } from '../src/tones';

const SR = 48000;
const names = Object.keys(sounds) as SoundName[];
const varied = names.filter((n) => sounds[n].family !== 'swell'); // the swells are the same every time, by design

// A sound's main pitch near `expected`: the strongest frequency within a
// semitone of it, by a scan in 1-cent steps (Goertzel), over samples [from, to).
function pitchNear(s: Float32Array, expected: number, from = 0.05, to = 0.3): number {
  const a = Math.round(from * SR);
  const b = Math.min(s.length, Math.round(to * SR));
  let best = 0;
  let bestPower = -1;
  for (let cents = -100; cents <= 100; cents++) {
    const f = expected * 2 ** (cents / 1200);
    const c = 2 * Math.cos((2 * Math.PI * f) / SR);
    let s1 = 0;
    let s2 = 0;
    for (let i = a; i < b; i++) {
      const s0 = s[i] + c * s1 - s2;
      s2 = s1;
      s1 = s0;
    }
    const power = s1 * s1 + s2 * s2 - c * s1 * s2;
    if (power > bestPower) [best, bestPower] = [f, power];
  }
  return best;
}
const cents = (f: number, ref: number) => 1200 * Math.log2(f / ref);

// Fingerprints of every sound, taken from the code it was approved on, at its default settings (seed 5). If one
// of these fails, the sound has changed: audition it before accepting.
const fingerprint = (s: Float32Array) => [s.length, s.reduce((a, x) => a + Math.abs(x), 0), s.reduce((a, x, i) => a + x * (i % 97), 0)];
const C_ADD9 = [261.63, 392, 587.33, 659.25, 783.99]; // the swells' chord as originally written, in Hz
const approved: [string, () => Float32Array, number[]][] = [
  ['detent', () => renderSound('detent', {}, { seed: 5 }), [1052, 5.403318, 74.42178]],
  ['notch', () => renderSound('notch', {}, { seed: 5 }), [1250, 24.07763, 150.027397]],
  ['rocker', () => renderSound('rocker', {}, { seed: 5 }), [1885, 29.121202, 303.089913]],
  ['tine', () => render(recipes.tine, { ...DEFAULT_FEEL, intensity: 0.58 }, 5, SR), [19269, 202.995491, -36.241262]],
  ['tinkle', () => renderSound('tinkle', {}, { seed: 5 }), [24000, 126.585206, 72.764604]],
  // The fold changed in 0.3.0 (the pluck at its start taken out, by the owner's decision): refingerprinted.
  ['fold', () => renderFold(C_ADD9, 0.24, 0.105, SR), [11520, 208.369504, 1.240208]],
  ['bloom', () => renderBloom(C_ADD9, 0.3, 0.095, SR), [14400, 165.008818, 18.172861]],
  ['lift', () => renderGlide(261.63, 523.25, 0.32, 0.082, SR), [15360, 356.533049, 180.808217]],
  ['settle', () => renderGlide(523.25, 261.63, 0.32, 0.082, SR), [15360, 355.081182, 109.653145]],
  // The same five through the public path, so a change to their defaults in sounds.ts shows too.
  ['tine (as played)', () => renderSound('tine', {}, { seed: 5 }), [19269, 203.003825, -36.95728]],
  ['fold (as played)', () => renderSound('fold', {}, { seed: 5 }), [11520, 208.302422, 1.238815]],
  ['bloom (as played)', () => renderSound('bloom', {}, { seed: 5 }), [14400, 165.031604, 18.175288]],
  ['lift (as played)', () => renderSound('lift', {}, { seed: 5 }), [15360, 356.504661, 180.149589]],
  ['settle (as played)', () => renderSound('settle', {}, { seed: 5 }), [15360, 355.073594, 109.379047]],
  // Approved by ear on the demo page in the second round.
  ['click', () => renderSound('click', {}, { seed: 5 }), [628, 7.554619, 55.582552]],
  ['tap', () => renderSound('tap', {}, { seed: 5 }), [945, 12.442774, 263.962811]],
  ['knock', () => renderSound('knock', {}, { seed: 5 }), [1818, 46.687935, 142.387083]],
  ['toggle', () => renderSound('toggle', {}, { seed: 5 }), [1950, 7.877203, 21.155389]],
  ['bell', () => renderSound('bell', {}, { seed: 5 }), [67200, 273.759237, 46.974706]],
  ['success', () => renderSound('success', {}, { seed: 5 }), [30720, 298.659100, 31.502204]],
  ['error', () => renderSound('error', {}, { seed: 5 }), [5583, 31.248647, 314.314133]],
  ['notify', () => renderSound('notify', {}, { seed: 5 }), [73440, 310.639476, -2.388103]],
  // Approved by ear on the demo page in the third round.
  ['tick', () => renderSound('tick', {}, { seed: 5 }), [309, 1.917285, 7.300416]],
  ['copy', () => renderSound('copy', {}, { seed: 5 }), [1750, 5.491059, 34.626908]],
  ['pickup', () => renderSound('pickup', {}, { seed: 5 }), [957, 5.104277, 48.896066]],
  ['dismiss', () => renderSound('dismiss', {}, { seed: 5 }), [3221, 15.75414, -12.39394]],
  ['send', () => renderSound('send', {}, { seed: 5 }), [3029, 14.907067, -25.833408]],
  ['discard', () => renderSound('discard', {}, { seed: 5 }), [3951, 48.694278, 759.253209]],
];

// A compile-time check as much as a test (npm run typecheck covers test/): a core sound's family is one of the
// core's four names, not widened by the catalogue's families.
it("a core sound's family has the core's narrow type", () => {
  const family: Family = sounds.detent.family;
  expect(['mechanical', 'chime', 'swell', 'cue']).toContain(family);
});

describe('the sounds approved by ear', () => {
  for (const [name, make, expected] of approved) {
    it(`${name} is unchanged from the version approved by ear`, () => {
      const [length, sum, weighted] = fingerprint(make());
      expect(length).toBe(expected[0]);
      expect(sum).toBeCloseTo(expected[1], 4);
      expect(weighted).toBeCloseTo(expected[2], 4);
    });
  }
});

describe('every sound', () => {
  for (const name of names) {
    const def = sounds[name];

    it(`${name} starts and ends silent, never clips, and stays near its stated level`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const s = renderSound(name, {}, { seed });
        expect(Math.abs(s[0])).toBeLessThan(0.01);
        expect(Math.abs(s[s.length - 1])).toBe(0);
        // A mechanical sound's stated level is worked out from its recipe; a soft hit is also a longer, duller
        // contact, which lowers the peak a little more than that, so the band below is wider for them.
        // The swishes are noise alone, and the peak of noise varies more from hit to hit than a resonance's.
        const swish = recipes[name as keyof typeof recipes]?.parts.every((part) => part.modes.length === 0);
        expect(peak(s)).toBeGreaterThan(def.level * (def.family === 'mechanical' ? 0.6 : 0.75));
        expect(peak(s)).toBeLessThan(def.level * (swish ? 1.8 : 1.25));
        // Played as hard as it goes, it still has headroom.
        expect(peak(renderSound(name, { intensity: 1 }, { seed }))).toBeLessThan(0.9);
      }
    });

    it(`${name} is quiet by default and as short as its job`, () => {
      expect(def.level).toBeLessThan(0.4);
      const seconds = renderSound(name).length / SR;
      expect(seconds).toBeLessThan(def.family === 'mechanical' && name !== 'tine' ? 0.1 : 1.6);
    });

    it(`${name}: level and off make it quieter`, () => {
      const p = (o = {}) => peak(renderSound(name, o, { seed: 3 }));
      expect(p({ level: 0.5 })).toBeCloseTo(p() * 0.5, 5);
      // Mechanical sounds go softer through intensity, which has a floor, so a soft one (the hover detent)
      // only drops a little; the others drop by a third.
      // Swells' off version is the opposite move (bloom becomes the fold), so it is only somewhat quieter.
      expect(p({ off: true })).toBeLessThan(p() * (def.family === 'mechanical' ? 0.9 : def.family === 'swell' ? 0.8 : 0.7));
    });
  }

  for (const name of varied) {
    it(`${name} repeats for a seed and differs across seeds`, () => {
      const a = Array.from(renderSound(name, {}, { seed: 1 }));
      expect(Array.from(renderSound(name, {}, { seed: 1 }))).toEqual(a);
      expect(Array.from(renderSound(name, {}, { seed: 2 }))).not.toEqual(a);
    });
  }

  for (const name of names.filter((n) => sounds[n].family === 'mechanical')) {
    it(`${name} is quieter and duller when soft`, () => {
      expect(peak(renderSound(name, { intensity: 0.2 }, { seed: 3 }))).toBeLessThan(peak(renderSound(name, { intensity: 1 }, { seed: 3 })) * 0.6);
    });
  }

  it('the pitch option moves an untuned mechanical sound, and off lowers it', () => {
    // Zero crossings per sample, averaged over hits, follow the object's size: pitch 1.5 is a part 1.5 times
    // smaller (about 1.44 measured), off a part 0.8 times the size (about 0.83 measured).
    const rate = (o: object) => {
      let total = 0;
      for (let seed = 1; seed <= 8; seed++) {
        const s = renderSound('knock', o, { seed });
        let n = 0;
        for (let i = 1; i < s.length; i++) if (s[i - 1] < 0 && s[i] >= 0) n++;
        total += n / s.length;
      }
      return total / 8;
    };
    const plain = rate({});
    expect(rate({ pitch: 1.5 }) / plain).toBeGreaterThan(1.3);
    expect(rate({ pitch: 1.5 }) / plain).toBeLessThan(1.6);
    expect(rate({ off: true }) / plain).toBeGreaterThan(0.72);
    expect(rate({ off: true }) / plain).toBeLessThan(0.9);
  });

  it('rejects unknown names with the list of real ones', () => {
    expect(() => renderSound('clank')).toThrow(/Core sounds: detent.*soundfeel\/more/);
  });
});

describe('tuned sounds are in tune', () => {
  const keys = ['C major', 'A minor', 'F# minor', 'Bb major'];
  it('tine, tinkle and bell play the scale degree asked for, within 5 cents, on every hit', () => {
    for (const key of keys) {
      for (const degree of [1, 3, 5, 8]) {
        for (const seed of [1, 2]) {
          const tine = keyNote(key, degree, 698.46);
          expect(Math.abs(cents(pitchNear(renderSound('tine', { note: degree }, { key, seed }), tine), tine))).toBeLessThan(5);
          const chime = keyNote(key, degree);
          expect(Math.abs(cents(pitchNear(renderSound('tinkle', { note: degree }, { key, seed }), chime), chime))).toBeLessThan(5);
          expect(Math.abs(cents(pitchNear(renderSound('bell', { note: degree }, { key, seed }), chime), chime))).toBeLessThan(5);
        }
      }
    }
  });

  it('the tine as written is C6 in C major, to within a cent', () => {
    expect(Math.abs(cents(keyNote('C major', 1, 698.46), 1047))).toBeLessThan(1);
  });

  it('lift rises an octave from the degree asked for, settle falls to it', () => {
    const low = keyNote('D minor', 3, 233.08);
    const lift = renderSound('lift', { note: 3 }, { key: 'D minor' });
    const settle = renderSound('settle', { note: 3 }, { key: 'D minor' });
    // The glide moves in equal musical steps, so a quarter in it is a quarter of an octave up.
    expect(Math.abs(cents(pitchNear(lift, low * 2 ** 0.25, 0.06, 0.1), low * 2 ** 0.25))).toBeLessThan(30);
    expect(Math.abs(cents(pitchNear(settle, low * 2 ** 0.75, 0.06, 0.1), low * 2 ** 0.75))).toBeLessThan(30);
  });

  it('off turns a lift into a fall and a settle into a rise, so one name serves open and close', () => {
    const low = keyNote('C major', 1, 233.08);
    const at = (s: Float32Array) => pitchNear(s, low * 2 ** 0.25, 0.06, 0.1);
    expect(Math.abs(cents(pitchNear(renderSound('lift', { off: true }), low * 2 ** 0.75, 0.06, 0.1), low * 2 ** 0.75))).toBeLessThan(30);
    expect(Math.abs(cents(at(renderSound('settle', { off: true })), low * 2 ** 0.25))).toBeLessThan(30);
  });

  it('success rises through degrees 1, 3, 5 and notify through 5 and 8 of the key', () => {
    const key = 'E major';
    const success = renderSound('success', {}, { key });
    [1, 3, 5].forEach((d, k) => {
      const f = keyNote(key, d);
      expect(Math.abs(cents(pitchNear(success, f, 0.07 * k + 0.01, 0.07 * k + 0.06), f))).toBeLessThan(10);
    });
    const notify = renderSound('notify', {}, { key });
    const top = keyNote(key, 8);
    expect(Math.abs(cents(pitchNear(notify, top, 0.2, 0.5), top))).toBeLessThan(10);
  });
});

describe('swells', () => {
  it('the fold starts quiet and swells to its end: a press needs a struck sound with it', () => {
    for (const degree of [1, 4, 5, 6]) {
      const fold = renderSound('fold', { note: degree });
      // Under a tenth of its loudest in the first 5 ms (it had a pluck there until 0.3.0, about a quarter).
      expect(peak(fold.slice(0, SR * 0.005))).toBeLessThan(peak(fold) * 0.1);
      // The reverse: loudest at the end, where it lands.
      expect(peak(fold.slice(fold.length * 0.8))).toBeGreaterThan(peak(fold.slice(0, fold.length * 0.5)));
    }
  });

  it('the fold is the struck chord reversed, and bloom with off is the same fold', () => {
    const struck = renderFold(C_ADD9, 0.24, 0.105, SR, 'struck');
    const fold = renderFold(C_ADD9, 0.24, 0.105, SR);
    const head = (s: Float32Array) => peak(s.slice(0, s.length * 0.25));
    const tail = (s: Float32Array) => peak(s.slice(s.length * 0.75));
    expect(head(struck)).toBeGreaterThan(tail(struck) * 2);
    expect(tail(fold)).toBeGreaterThan(head(fold) * 2);
    // bloom's off is the fold, softer by the off level (0.65).
    const a = renderSound('fold', { note: 4 });
    const b = renderSound('bloom', { note: 4, off: true });
    expect(b.length).toBe(a.length);
    for (let i = 0; i < a.length; i += 97) expect(b[i]).toBeCloseTo(a[i] * 0.65, 6);
  });

  it('an explicit chord overrides the key', () => {
    const a = renderSound('bloom', { chord: ['A3', 'E4', 'G4', 'C5', 'D5'] });
    expect(Array.from(a)).not.toEqual(Array.from(renderSound('bloom')));
    expect(() => renderSound('bloom', { chord: ['H4'] })).toThrow(/Not a note name/);
  });
});

describe('the parts underneath', () => {
  it('rapid firing: drops hits too close together and keeps power per second steady as speed rises', () => {
    expect(rapidGain(MIN_GAP_MS - 1)).toBe(0);
    expect(rapidGain(90)).toBe(1);
    expect(rapidGain(500)).toBe(1);
    const power = (gapMs: number) => rapidGain(gapMs) ** 2 * (1000 / gapMs);
    expect(power(45)).toBeCloseTo(power(90), 5);
  });

  it('a tinkle is audible even at intensity 0, and a sharper tone peaks sooner', () => {
    expect(peak(renderTinkle(880, 0, 1, SR))).toBeGreaterThan(0.02);
    const peakAt = (s: Float32Array) => s.reduce((best, x, n) => (Math.abs(x) > Math.abs(s[best]) ? n : best), 0);
    expect(peakAt(renderTinkle(880, 1, 1, SR, 1))).toBeLessThan(peakAt(renderTinkle(880, 1, 1, SR, 0)));
  });

  it('the reverb tail dies away and never starts with a bang', () => {
    const tail = reverbTail(2.4, 11, SR);
    const level = (from: number, to: number) => Math.sqrt(tail.slice(from, to).reduce((a, x) => a + x * x, 0) / (to - from));
    expect(tail[0]).toBe(0);
    expect(level(48000, 52800)).toBeLessThan(level(4800, 9600) * 0.2);
    expect(level(110000, 115000)).toBeLessThan(level(4800, 9600) * 0.01);
  });
});

describe('custom sounds', () => {
  it('define adds a recipe under a new name, played with its own defaults', () => {
    define('latch', { about: 'a cabinet latch', level: 0.4, parts: [{ at: 0, contactMs: 0.3, g: 1, modes: [{ f: 1800, ms: 10, g: 1 }] }] }, { intensity: 0.5 });
    const s = renderSound('latch');
    expect(Math.abs(s[s.length - 1])).toBe(0);
    expect(peak(s)).toBeGreaterThan(0.1);
    expect(peak(s)).toBeLessThan(0.4);
  });

  it('a built-in name cannot be redefined', () => {
    expect(() => define('detent', recipes.click)).toThrow(/built-in/);
  });
});

// The materials as approved by ear: every mechanical sound and error, at seed 5.
const MATERIAL_FINGERPRINTS: Record<Exclude<Material, 'plastic'>, Record<string, number[]>> = {
  wood: {
    detent: [791, 6.588316, 199.864875],
    notch: [765, 35.574373, 581.928618],
    rocker: [1378, 57.508201, 966.064477],
    tine: [11578, 158.445396, -122.995895],
    click: [388, 9.69416, 147.675924],
    tap: [626, 23.520639, 843.600363],
    knock: [1126, 41.427292, 861.216216],
    toggle: [586, 7.671734, 43.672753],
    tick: [196, 2.705518, 21.761227],
    copy: [1578, 7.154598, 83.466616],
    pickup: [798, 11.672239, 211.771804],
    dismiss: [3274, 12.762504, -2.080757],
    send: [3082, 14.2355, -13.876278],
    discard: [3296, 47.050583, 807.185656],
    error: [5098, 46.824735, 957.679973],
  },
  metal: {
    detent: [2409, 10.572845, 25.055221],
    notch: [3727, 43.116845, 147.037635],
    rocker: [4480, 48.731826, 208.223162],
    tine: [41273, 278.211204, -13.012017],
    click: [1866, 12.084719, 49.084382],
    tap: [2742, 20.837351, 196.451594],
    knock: [5398, 87.429704, 209.986177],
    toggle: [4150, 14.161206, 10.217965],
    tick: [909, 3.383007, 9.889407],
    copy: [2648, 12.003762, 35.807388],
    pickup: [1839, 8.925442, 80.811605],
    dismiss: [3211, 14.597031, -6.249587],
    send: [3019, 15.152734, 3.850066],
    discard: [7452, 92.418002, 315.563022],
    error: [8075, 56.289396, 191.615761],
  },
  glass: {
    detent: [1863, 7.707958, 34.79798],
    notch: [2734, 37.467642, 119.885777],
    rocker: [3438, 48.843216, 299.169263],
    tine: [41271, 354.054642, 0.945008],
    click: [1369, 8.947436, 4.208898],
    tap: [2011, 21.740071, 205.958071],
    knock: [3959, 78.791978, 330.757551],
    toggle: [2194, 10.03294, 21.014289],
    tick: [667, 2.81181, 8.534367],
    copy: [2287, 8.214818, 29.872597],
    pickup: [1481, 6.093514, 49.616704],
    dismiss: [3200, 15.07113, 13.350431],
    send: [3008, 14.882983, -3.475076],
    discard: [6038, 85.929169, 359.02053],
    error: [7074, 48.912891, 277.2834],
  },
};

describe('materials', () => {
  const madeOfSomething = names.filter((n) => sounds[n].family === 'mechanical' || n === 'error');
  const db = (x: number) => 20 * Math.log10(x);
  // Audible length: to where the sound has fallen 60 dB below its peak.
  const audible = (s: Float32Array) => {
    let end = s.length - 1;
    while (end > 0 && Math.abs(s[end]) < peak(s) * 1e-3) end--;
    return end;
  };
  const brightness = (s: Float32Array) => {
    // Zero crossings per second: a crude but stable measure of where the energy sits.
    let n = 0;
    for (let i = 1; i < s.length; i++) if (s[i - 1] < 0 && s[i] >= 0) n++;
    return n / (s.length / SR);
  };
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b) / xs.length;

  it('plastic, the default, is the sounds exactly as designed, sample for sample', () => {
    for (const name of names) {
      for (const seed of [1, 2, 3]) {
        expect(Array.from(renderSound(name, {}, { seed, material: 'plastic' }))).toEqual(Array.from(renderSound(name, {}, { seed })));
      }
    }
    expect(madeOf(recipes.detent, 'plastic')).toBe(recipes.detent);
  });

  for (const material of materials) {
    it(`${material}: every mechanical sound starts and ends silent, never clips, and is near the default's level`, () => {
      for (const name of madeOfSomething) {
        for (const seed of [1, 2, 3, 4]) {
          const s = renderSound(name, {}, { seed, material });
          expect(Math.abs(s[0]), name).toBeLessThan(0.01);
          expect(Math.abs(s[s.length - 1]), name).toBe(0);
          expect(peak(renderSound(name, { intensity: 1 }, { seed, material })), name).toBeLessThan(0.9);
        }
        // A-weighted loudness (as `npm run measure` reports it) within 5 dB of the same sound in plastic. The
        // per-material trims make the average equal; single sounds spread by up to about 4.5 dB.
        const loud = (m: Material) => spectrum(renderSound(name, {}, { material: m })).loudness;
        expect(Math.abs(db(loud(material) / loud('plastic'))), name).toBeLessThan(5);
      }
    }, 30000); // about 120 renders: well over vitest's 5 s default on a busy machine
  }

  it('the materials measure differently: metal and glass ring longest, wood shortest; glass brightest, wood dullest', () => {
    const ring = (m: Material) => mean(madeOfSomething.map((n) => audible(renderSound(n, {}, { material: m }))));
    const bright = (m: Material) => mean(madeOfSomething.map((n) => brightness(renderSound(n, {}, { material: m }).slice(0, 2400))));
    expect(ring('metal')).toBeGreaterThan(ring('plastic') * 1.6);
    expect(ring('glass')).toBeGreaterThan(ring('plastic') * 1.4);
    expect(ring('wood')).toBeLessThan(ring('plastic') * 0.9);
    expect(bright('glass')).toBeGreaterThan(bright('plastic'));
    expect(bright('wood')).toBeLessThan(bright('plastic'));
  });

  it('the tine stays in tune in every material, and chimes and swells do not change with it', () => {
    for (const material of materials) {
      const f = keyNote('C major', 1, 698.46);
      expect(Math.abs(cents(pitchNear(renderSound('tine', {}, { material }), f), f))).toBeLessThan(5);
      for (const name of ['tinkle', 'bell', 'fold', 'success', 'notify'] as const) {
        expect(Array.from(renderSound(name, {}, { material }))).toEqual(Array.from(renderSound(name)));
      }
    }
  });

  it('wood, metal and glass are unchanged from the versions approved by ear', () => {
    for (const [material, byName] of Object.entries(MATERIAL_FINGERPRINTS)) {
      for (const [name, expected] of Object.entries(byName)) {
        const [length, sum, weighted] = fingerprint(renderSound(name, {}, { seed: 5, material: material as Material }));
        expect(length, `${material} ${name}`).toBe(expected[0]);
        expect(sum, `${material} ${name}`).toBeCloseTo(expected[1], 4);
        expect(weighted, `${material} ${name}`).toBeCloseTo(expected[2], 4);
      }
    }
  });

  it('an unknown material is refused with the list', () => {
    expect(() => renderSound('click', {}, { material: 'stone' as Material })).toThrow(/plastic, wood, metal, glass/);
  });
});

describe('tuning by ear', () => {
  const mechanicalNames = names.filter((n) => sounds[n].family === 'mechanical');
  const audibleEnd = (s: Float32Array) => {
    let end = s.length - 1;
    while (end > 0 && Math.abs(s[end]) < peak(s) * 1e-3) end--;
    return end;
  };

  it('the dials at 1 (and absent) change nothing, sample for sample', () => {
    for (const name of names) {
      const plain = Array.from(renderSound(name, {}, { seed: 3 }));
      expect(Array.from(renderSound(name, { ring: 1, tone: 1, wet: 0.2 }, { seed: 3 })), name).toEqual(plain);
    }
  });

  it('ring makes mechanical sounds ring longer or shorter without changing their peak', () => {
    for (const name of mechanicalNames.filter((n) => recipes[n as keyof typeof recipes].parts.some((p) => p.modes.length))) {
      const at = (o: object) => renderSound(name, o, { seed: 2 });
      expect(audibleEnd(at({ ring: 1.6 })), name).toBeGreaterThan(audibleEnd(at({})));
      expect(audibleEnd(at({ ring: 0.6 })), name).toBeLessThan(audibleEnd(at({})));
      // Averaged over hits (each varies by about a fifth); untuned, a long ring would raise it up to twofold.
      const mean = (o: object) => [1, 2, 3, 4, 5, 6].reduce((sum, seed) => sum + peak(renderSound(name, o, { seed })), 0) / 6;
      const ratio = mean({ ring: 2.5 }) / mean({});
      expect(ratio, name).toBeGreaterThan(0.8);
      expect(ratio, name).toBeLessThan(1.2);
    }
  });

  it('tone makes the snaps and clicks brighter or duller (the low thuds barely change, by design of the model)', () => {
    for (const name of ['detent', 'notch', 'rocker', 'tine', 'click', 'toggle', 'tick', 'copy']) {
      const at = (o: object) => renderSound(name, o, { seed: 2 });
      expect(spectrum(at({ tone: 2 })).centroid, name).toBeGreaterThan(spectrum(at({ tone: 0.5 })).centroid);
    }
  });

  it('every mechanical sound stays clean at the ends of the dials, in every material', () => {
    for (const name of mechanicalNames) {
      for (const material of materials) {
        for (const o of [{ ring: 3, tone: 0.3 }, { ring: 0.3, tone: 3 }, { ring: 3, tone: 3, intensity: 1 }]) {
          const s = renderSound(name, o, { seed: 4, material });
          expect(Math.abs(s[s.length - 1]), `${name} ${material}`).toBe(0);
          expect(peak(s), `${name} ${material}`).toBeLessThan(0.9);
        }
      }
    }
  });

  it('seconds sets the length of swells and glides, within 0.1 to 2 s', () => {
    for (const name of ['fold', 'bloom', 'lift', 'settle'] as const) {
      expect(renderSound(name, { seconds: 0.5 }).length / SR, name).toBeCloseTo(0.5, 1);
      expect(renderSound(name, { seconds: 9 }).length / SR, name).toBeLessThanOrEqual(2.05);
      const s = renderSound(name, { seconds: 0.1 });
      expect(Math.abs(s[s.length - 1]), name).toBeLessThan(1e-3);
    }
  });
});
