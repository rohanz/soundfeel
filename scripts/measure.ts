// Prints a table measuring every sound at its default settings: length, peak,
// loudness, brightness, and whether it starts and ends silent. This is how a
// new sound is placed among the others before anyone listens to it.
// The extended catalogue (src/more) gets the same table plus each sound's nearest neighbour by `distance`, and its
// materials join the material tables.
// Run with: npm run measure
import { materials as coreMaterials, renderSound, sounds, type MaterialName } from '../src/index';
import { catalogue, catalogueMaterials } from '../src/more/index';
import { distance, profile, spectrum } from './spectrum';

const materials = [...coreMaterials, ...catalogueMaterials];
const more = Object.assign({}, ...Object.values(catalogue));

const SR = 48000;
const db = (x: number) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) : '-inf');

function measure(name: string, material: MaterialName = 'plastic') {
  const def = sounds[name as keyof typeof sounds] ?? more[name];
  const peaks: number[] = [];
  let s: Float32Array = new Float32Array();
  for (let seed = 1; seed <= 20; seed++) {
    s = renderSound(name, {}, { seed, material });
    peaks.push(s.reduce((a, x) => Math.max(a, Math.abs(x)), 0));
  }
  const peak = peaks.reduce((a, b) => a + b) / peaks.length;
  // Length to where it has fallen 60 dB below its peak.
  let end = s.length - 1;
  while (end > 0 && Math.abs(s[end]) < peak * 1e-3) end--;
  let atPeak = 0;
  for (let i = 0; i < s.length; i++) if (Math.abs(s[i]) > Math.abs(s[atPeak])) atPeak = i;
  return { def, s, peak, peaks, end, atPeak, ...spectrum(s) };
}

console.log('Every sound at its default settings (material plastic):');
console.table(
  Object.keys(sounds).map((name) => {
    const { def, s, peak, peaks, end, atPeak, centroid, loudness } = measure(name);
    return {
      name,
      family: def.family,
      'stated level': def.level.toFixed(3),
      'mean peak (20 seeds)': peak.toFixed(3),
      'peak spread': `${Math.min(...peaks).toFixed(3)}-${Math.max(...peaks).toFixed(3)}`,
      'ms to peak': ((atPeak / SR) * 1000).toFixed(1),
      'audible ms': ((end / SR) * 1000).toFixed(0),
      'A-wtd RMS dBFS': db(loudness),
      'centroid Hz': centroid.toFixed(0),
      first: Math.abs(s[0]).toExponential(1),
      last: Math.abs(s[s.length - 1]).toString(),
    };
  }),
);

const everything = [...Object.keys(sounds), ...Object.keys(more)];
const profiles = Object.fromEntries(everything.map((n) => [n, profile(renderSound(n, {}, { seed: 1 }))]));
console.log('The extended catalogue at its defaults, with its nearest sound (core or catalogue) by distance; keep it above 7.5:');
console.table(
  Object.keys(more).map((name) => {
    const { def, peak, end, centroid, loudness } = measure(name);
    const [near, d] = everything.filter((m) => m !== name).map((m) => [m, distance(profiles[name], profiles[m])] as const).sort((a, b) => a[1] - b[1])[0];
    return {
      name,
      family: def.family,
      'stated level': def.level.toFixed(3),
      'mean peak (20 seeds)': peak.toFixed(3),
      'audible ms': ((end / SR) * 1000).toFixed(0),
      'A-wtd RMS dBFS': db(loudness),
      'centroid Hz': centroid.toFixed(0),
      nearest: `${near} ${d.toFixed(1)}`,
    };
  }),
);

// Every sound a material changes, in each material: how loud (A-weighted), how long, how bright.
const madeOfSomething = Object.keys(sounds).filter((n) => sounds[n as keyof typeof sounds].family === 'mechanical' || n === 'error');
console.log('Materials: A-weighted loudness dBFS / audible ms / centroid Hz, per sound:');
console.table(
  madeOfSomething.map((name) =>
    Object.fromEntries([
      ['name', name],
      ...materials.map((m) => {
        const r = measure(name, m);
        return [m, `${db(r.loudness)} / ${((r.end / SR) * 1000).toFixed(0)} / ${r.centroid.toFixed(0)}`];
      }),
    ]),
  ),
);
console.log('Materials: averages over those sounds (difference from plastic in loudness):');
const base = madeOfSomething.map((n) => measure(n).loudness);
console.table(
  materials.map((m) => {
    const rs = madeOfSomething.map((n) => measure(n, m));
    const mean = (f: (r: (typeof rs)[number], i: number) => number) => rs.reduce((a, r, i) => a + f(r, i), 0) / rs.length;
    return {
      material: m,
      'loudness vs plastic dB': mean((r, i) => 20 * Math.log10(r.loudness / base[i])).toFixed(1),
      'audible ms': mean((r) => (r.end / SR) * 1000).toFixed(0),
      'centroid Hz': mean((r) => r.centroid).toFixed(0),
      'max peak': Math.max(...rs.map((r) => Math.max(...r.peaks))).toFixed(3),
    };
  }),
);
