// Run by exports.spec.ts in a fresh Node process: imports the given package entry points (by name, through the
// package's own "exports", as a site would), in order, then prints what one core sees: whether `soundfeel` and
// `soundfeel/min` are the same instance, which catalogue sounds and materials it has, and a hash of each catalogue
// sound the imported entry points brought.
//   node e2e/exports.mjs <specifier> [<specifier> ...]
const order = process.argv.slice(2);
const mods = {};
for (const s of order) mods[s] = await import(s);
const core = await import('soundfeel');
const min = await import('soundfeel/min');
const hash = (s) => {
  let h = 2166136261;
  for (const b of new Uint8Array(s.buffer, s.byteOffset, s.byteLength)) h = Math.imul(h ^ b, 16777619);
  return `${s.length}:${h >>> 0}`;
};
const brought = new Set();
for (const [s, m] of Object.entries(mods)) {
  if (s === 'soundfeel/more') for (const f of Object.values(m.catalogue)) brought.add(Object.keys(f)[0]); // one per family
  else if (s.startsWith('soundfeel/more/') && s !== 'soundfeel/more/materials') for (const n of Object.keys(m[s.slice(15)])) brought.add(n);
}
const renders = {};
// A render that throws ends this process with an error (failing the test), not a string every order could share.
for (const n of brought) renders[n] = hash(core.renderSound(n, {}, { seed: 3 }));
console.log(JSON.stringify({ oneCore: core.internals === min.internals && core.renderSound === min.renderSound, renders, materials: core.internals.allMaterials() }));
