// Run by import-forms.spec.ts in a fresh Node process per import form, so each starts with an empty registry:
//   node e2e/import-forms.mjs <family> <module> [<module>]   where a module is `more` or `family`
// Imports the built modules in that order, then prints, for every sound of the family, a hash of its samples
// through renderSound and through every exported definition the imported modules hold, under ordinary and extreme
// options, keys and sample rates; and whether each exported definition is the one the registry plays.
const [family, ...order] = process.argv.slice(2);
const dist = new URL('../dist/', import.meta.url);
const mods = {};
for (const m of order) mods[m] = await import(new URL(m === 'more' ? 'more.js' : `more/${family}.js`, dist).href);
const core = await import(new URL('index.js', dist).href);

const records = [];
if (mods.more) records.push(['more catalogue', mods.more.catalogue[family]], ['more allSounds', mods.more.allSounds]);
if (mods.family) records.push([`more/${family}`, mods.family[family]]);
const names = Object.keys(mods.more ? mods.more.catalogue[family] : mods.family[family]);

// Options at their defaults, at the limits, past them, and combined with a one-note scale and a low sample rate.
const OPTIONS = [{}, { note: 25 }, { note: -21, seconds: 2, ring: 3 }, { level: 100 }, { seconds: 3, ring: 3 }, { pitch: 4, tone: 3, intensity: 1, note: 29 }];
const KEYS = [['C major', { tonic: 0, steps: [0, 2, 4, 5, 7, 9, 11] }], [{ tonic: 'C', scale: [0] }, { tonic: 0, steps: [0] }]];
const RATES = [8000, 48000];
// No render may throw (every option here is clamped, not refused): an exception ends this process with an error,
// which fails the test, rather than becoming a string every form could share.
const hash = (f) => {
  const s = f();
  let h = 2166136261;
  for (const b of new Uint8Array(s.buffer, s.byteOffset, s.byteLength)) h = Math.imul(h ^ b, 16777619);
  return `${s.length}:${h >>> 0}`;
};
const out = { renders: {}, same: {} };
for (const name of names) {
  out.same[name] = records.every(([, r]) => r[name] === core.internals.catalogued(name));
  for (const o of OPTIONS) for (const [key, scale] of KEYS) for (const sampleRate of RATES) {
    const label = `${name} ${JSON.stringify(o)} ${JSON.stringify(key)} ${sampleRate}`;
    const context = { key: scale, material: 'plastic', sampleRate, seed: 3 };
    out.renders[`${label} renderSound`] = hash(() => core.renderSound(name, o, { key, sampleRate, seed: 3 }));
    for (const [where, r] of records) out.renders[`${label} ${where}`] = hash(() => r[name].render(o, context));
  }
}
console.log(JSON.stringify(out));
