// Writes test/more-fingerprints.json from the current code: run only when the owner has approved what is there now
// (see AGENTS.md). It fingerprints every catalogue sound at its defaults (seed 5) and, in each catalogue material,
// every sound the material changes (core and catalogue struck sounds), as [length, sum |x|, sum x * (i % 97)].
import { readFileSync, writeFileSync } from 'node:fs';
import { renderSound, sounds } from '../src/index';
import { catalogue, catalogueMaterials } from '../src/more/index';

const fingerprint = (s: Float32Array) => [s.length, s.reduce((a, x) => a + Math.abs(x), 0), s.reduce((a, x, i) => a + x * (i % 97), 0)].map((x) => Number(x.toPrecision(10)));
const names = Object.values(catalogue).flatMap((f) => Object.keys(f));
const same = (a: Float32Array, b: Float32Array) => a.length === b.length && a.every((x, i) => x === b[i]);
// A sound the materials change: its render in rubber differs from its render as designed.
const struck = [...Object.keys(sounds), ...names].filter((n) => !same(renderSound(n, {}, { seed: 5 }), renderSound(n, {}, { seed: 5, material: 'rubber' })));

const path = new URL('../test/more-fingerprints.json', import.meta.url);
const about = JSON.parse(readFileSync(path, 'utf8'))._about;
const line = (o: Record<string, number[]>, indent: string) => `{\n${Object.entries(o).map(([k, v]) => `${indent}  "${k}": ${JSON.stringify(v)}`).join(',\n')}\n${indent}}`;
const soundsOut = Object.fromEntries(names.map((n) => [n, fingerprint(renderSound(n, {}, { seed: 5 }))]));
const materials = catalogueMaterials.map((m) => `    "${m}": ${line(Object.fromEntries(struck.map((n) => [n, fingerprint(renderSound(n, {}, { seed: 5, material: m }))])), '    ')}`);
writeFileSync(path, `{\n  "_about": ${JSON.stringify(about)},\n  "sounds": ${line(soundsOut, '  ')},\n  "materials": {\n${materials.join(',\n')}\n  }\n}\n`);
console.log(`${names.length} sounds; ${struck.length} struck sounds in each of ${catalogueMaterials.length} materials`);
