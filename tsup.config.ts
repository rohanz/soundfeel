import { defineConfig } from 'tsup';

// Two builds of the same entry, both single-file ESM with no imports:
// - dist/index.js (+ index.d.ts): for bundlers; readable, tree-shakeable.
// - dist/soundfeel.min.js: the same, minified, for a plain <script type="module">.
// No clean: each build overwrites both files in place, so a demo page open during a rebuild never finds dist missing.
export default defineConfig([
  { entry: { index: 'src/index.ts' }, format: 'esm', dts: true, clean: false, target: 'es2020' },
  // The banner keeps the licence with the file for sites that copy it in by hand.
  { entry: { 'soundfeel.min': 'src/index.ts' }, format: 'esm', minify: true, target: 'es2020', banner: { js: '/*! soundfeel | MIT licence */' } },
]);
