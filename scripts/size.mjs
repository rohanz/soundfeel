// Prints the built size of the one-file browser build: raw, minified and gzipped.
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

for (const file of ['dist/index.js', 'dist/soundfeel.min.js']) {
  const bytes = readFileSync(new URL(`../${file}`, import.meta.url));
  console.log(`${file}: ${(bytes.length / 1024).toFixed(1)} KB, gzipped ${(gzipSync(bytes, { level: 9 }).length / 1024).toFixed(1)} KB`);
}
