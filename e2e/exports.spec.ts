// Every pair of the package's entry points, imported in either order, shares one core: one registry of sounds and
// materials, the same samples. Run through the package's own "exports" (Node resolves `soundfeel/...` to this
// package by name), each pair in a fresh Node process. Node only: it runs once, under the chromium project.
// The paired standalone files (dist/soundfeel.min.js and dist/soundfeel.more.min.js, for a site without a bundler)
// are deliberately not entry points: imported beside these they would be a second core.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import { catalogue } from '../src/more/index';
import { FAMILIES } from '../src/more/kit';

const run = promisify(execFile);
// The sounds exports.mjs renders for these entry points: one per family for soundfeel/more, every sound of each
// family imported alone. A pair that renders fewer (or more) fails before any hash is compared.
const expected = (specifiers: string[]) =>
  [...new Set(specifiers.flatMap((s) => {
    if (s === 'soundfeel/more') return Object.values(catalogue).map((f) => Object.keys(f)[0]);
    const family = s.startsWith('soundfeel/more/') ? (catalogue as Record<string, Record<string, unknown>>)[s.slice(15)] : undefined;
    return family ? Object.keys(family) : [];
  }))].sort();
type Seen = { oneCore: boolean; renders: Record<string, string>; materials: string[] };
const imported = async (...specifiers: string[]) => JSON.parse((await run('node', ['e2e/exports.mjs', ...specifiers], { maxBuffer: 16 << 20 })).stdout) as Seen;

// Every entry point the package exports, the wildcard expanded to each family and the materials.
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { exports: Record<string, unknown> };
const entries = Object.keys(pkg.exports).flatMap((k) =>
  k === './more/*' ? [...FAMILIES, 'materials'].map((f) => `soundfeel/more/${f}`) : [k === '.' ? 'soundfeel' : `soundfeel/${k.slice(2)}`],
);

test.describe.configure({ mode: 'parallel' });
test('the package exports what the docs and this test expect', () => {
  expect(Object.keys(pkg.exports)).toEqual(['.', './min', './more', './more/*']);
});
for (const first of entries) {
  test(`${first}, then each other entry point, and the reverse: one core, the same samples`, async ({ browserName }) => {
    test.skip(browserName !== 'chromium', 'Node only; once is enough');
    test.setTimeout(300000);
    const reference = await imported('soundfeel/more', ...FAMILIES.map((f) => `soundfeel/more/${f}`));
    expect(Object.keys(reference.renders).length, 'every catalogue sound is compared').toBe(140);
    const pairs = entries.filter((e) => e !== first).flatMap((other) => [[first, other], [other, first]]);
    const seen = await Promise.all(pairs.map((pair) => imported(...pair)));
    for (const [i, s] of seen.entries()) {
      const label = pairs[i].join(' then ');
      expect(s.oneCore, `${label}: soundfeel and soundfeel/min are one instance`).toBe(true);
      expect(Object.keys(s.renders).sort(), `${label}: the sounds rendered`).toEqual(expected(pairs[i]));
      for (const [name, h] of Object.entries(s.renders)) expect(h, `${label}: ${name}`).toBe(reference.renders[name]);
      const materials = pairs[i].some((p) => p === 'soundfeel/more' || p === 'soundfeel/more/materials');
      expect(s.materials, label).toEqual(materials ? reference.materials : ['plastic', 'wood', 'metal', 'glass']);
    }
  });
}
