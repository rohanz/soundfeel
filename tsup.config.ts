import { defineConfig } from 'tsup';
import type { Plugin } from 'esbuild';
import { readdirSync } from 'node:fs';

// src/more/families/*.ts: one entry per catalogue family, and one for the materials.
const FAMILY_ENTRIES = readdirSync('src/more/families').map((f) => f.replace(/\.ts$/, ''));

// The core, two builds of the same entry, both single-file ESM with no imports:
// - dist/index.js (+ index.d.ts): for bundlers; readable, tree-shakeable.
// - dist/soundfeel.min.js: the same, minified, for a plain <script type="module">. Not a package export (the
//   `./min` export maps to index.js): imported beside `soundfeel` it would be a second core.
// The extended catalogue (src/more), two builds that import the core file beside them instead of carrying a copy,
// so both share one instance (one registry, one engine):
// - dist/more.js (+ more.d.ts), importing ./index.js: `import 'soundfeel/more'`.
// - dist/soundfeel.more.min.js, importing ./soundfeel.min.js: copied beside it for a plain module script. Not exported.
// No clean: each build overwrites its files in place, so a demo page open during a rebuild never finds dist missing.
const core = (file: string): Plugin => ({
  name: 'core-external',
  setup(build) {
    // src/more/kit.ts is the catalogue's only import of the core.
    build.onResolve({ filter: /^\.\.\/index$/ }, () => ({ path: file, external: true }));
  },
});

export default defineConfig([
  { entry: { index: 'src/index.ts' }, format: 'esm', dts: true, clean: false, target: 'es2020' },
  // The banner keeps the licence with the file for sites that copy it in by hand.
  { entry: { 'soundfeel.min': 'src/index.ts' }, format: 'esm', minify: true, target: 'es2020', banner: { js: '/*! soundfeel | MIT licence */' } },
  { entry: { more: 'src/more/index.ts' }, format: 'esm', dts: true, clean: false, target: 'es2020', esbuildPlugins: [core('./index.js')] },
  // One family at a time, for a site that wants only a few sounds: dist/more/<family>.js, importing ../index.js.
  // Each is self-contained (a sequence carries the instrument definitions it plays), so they need no shared chunk.
  {
    entry: Object.fromEntries(FAMILY_ENTRIES.map((f) => [`more/${f}`, `src/more/families/${f}.ts`])),
    format: 'esm',
    splitting: false, // one file per family, no shared chunks (dist is not cleaned, so chunks would pile up)
    dts: true,
    clean: false,
    target: 'es2020',
    esbuildPlugins: [core('../index.js')],
  },
  {
    entry: { 'soundfeel.more.min': 'src/more/index.ts' },
    format: 'esm',
    minify: true,
    target: 'es2020',
    banner: { js: '/*! soundfeel/more | MIT licence */' },
    esbuildPlugins: [core('./soundfeel.min.js')],
  },
]);
