// Holds catalogue sounds to the bar before anyone listens: npx tsx scripts/catalogue-check.ts [family or name ...]
// (no arguments: the whole catalogue). One row per sound; anything that fails is listed after the table, and the
// exit code is 1. The same rules are tests in test/more.test.ts and test/options.test.ts.
import { renderSound, sounds } from '../src/index';
import { catalogue, catalogueMaterials } from '../src/more/index';
import { distance, profile, spectrum } from './spectrum';
import { CHARACTER, respondsTo, SIZE } from './responds';
import { MIN_DISTANCE } from './catalogue-check-rules';

const SR = 48000;
const dB = (x: number) => 20 * Math.log10(x);
const peak = (s: Float32Array) => s.reduce((a, x) => Math.max(a, Math.abs(x)), 0);

const more = Object.assign({}, ...Object.values(catalogue));
const all = [...Object.keys(sounds), ...Object.keys(more)];
const args = process.argv.slice(2);
const targets = args.length ? args.flatMap((a) => (a in catalogue ? Object.keys(catalogue[a as keyof typeof catalogue]) : [a])) : Object.keys(more);

const loud = (n: string) => dB(spectrum(renderSound(n, {}, { seed: 1 })).loudness);
const coreLoud = Object.keys(sounds).map(loud);
const [lo, hi] = [Math.min(...coreLoud), Math.max(...coreLoud)];
const profiles = Object.fromEntries(all.map((n) => [n, profile(renderSound(n, {}, { seed: 1 }))]));

const failures: string[] = [];
const rows = targets.map((n) => {
  const def = more[n];
  if (!def) throw new Error(`Not a catalogue sound: ${n}`);
  const fail = (why: string) => failures.push(`${n}: ${why}`);
  let mean = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const s = renderSound(n, {}, { seed });
    mean += peak(s) / 6;
    if (Math.abs(s[0]) >= 0.01) fail(`first sample ${Math.abs(s[0]).toFixed(3)} (seed ${seed})`);
    if (s[s.length - 1] !== 0) fail('last sample not 0');
    if (s.length > 2.1 * SR) fail(`${(s.length / SR).toFixed(2)} s long`);
  }
  if (mean < def.level * 0.6 || mean > def.level * 1.3) fail(`mean peak ${mean.toFixed(3)} vs stated level ${def.level}`);
  if (def.level >= 0.4) fail('stated level 0.4 or more');
  const l = loud(n);
  if (l <= lo || l >= hi) fail(`loudness ${l.toFixed(1)} dB outside the core's ${lo.toFixed(1)} to ${hi.toFixed(1)}`);
  const [near, d] = all.filter((m) => m !== n).map((m) => [m, distance(profiles[n], profiles[m])] as const).sort((a, b) => a[1] - b[1])[0];
  if (d <= MIN_DISTANCE) fail(`only ${d.toFixed(1)} from ${near}`);
  // A sample of the limits sweep: random extremes, every material of the catalogue's.
  for (let t = 0; t < 12; t++) {
    const x = (i: number) => ((t * 7 + i * 3) % 5) / 4;
    const o = { intensity: x(1), pitch: 0.25 + 3.75 * x(2), note: -21 + 50 * x(3), ring: 0.3 + 2.7 * x(4), tone: 0.3 + 2.7 * x(5), seconds: 0.1 + 1.9 * x(6), level: 2 * x(7), off: t % 2 === 0 };
    const s = renderSound(n, o, { seed: t, material: catalogueMaterials[t % catalogueMaterials.length] });
    if (!(peak(s) <= 1) || s.length > 2.1 * SR) fail(`limits: ${JSON.stringify(o)}`);
  }
  const responds = respondsTo(n);
  if (!SIZE.some((o) => responds.includes(o))) fail('responds to neither pitch nor note');
  if (!CHARACTER.some((o) => responds.includes(o))) fail(`responds to no character control (${CHARACTER.join(', ')})`);
  let end = renderSound(n, {}, { seed: 1 }).length - 1;
  const s1 = renderSound(n, {}, { seed: 1 });
  while (end > 0 && Math.abs(s1[end]) < peak(s1) * 1e-3) end--;
  return {
    name: n,
    family: def.family,
    level: def.level.toFixed(3),
    peak: mean.toFixed(3),
    ms: ((end / SR) * 1000).toFixed(0),
    'A dB': l.toFixed(1),
    centroid: spectrum(s1).centroid.toFixed(0),
    nearest: `${near} ${d.toFixed(1)}`,
    responds: responds.join(' '),
  };
});
console.table(rows);
console.log(`core loudness range ${lo.toFixed(1)} to ${hi.toFixed(1)} dB; minimum distance ${MIN_DISTANCE}`);
if (failures.length) {
  console.log(`\nFAILED (${failures.length}):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log('all pass');
