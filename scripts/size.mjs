// Prints the built sizes, raw and gzipped: the core (readable and minified) and the extended catalogue.
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

for (const file of ['dist/index.js', 'dist/soundfeel.min.js', 'dist/more.js', 'dist/soundfeel.more.min.js']) {
  const bytes = readFileSync(new URL(`../${file}`, import.meta.url));
  console.log(`${file}: ${(bytes.length / 1024).toFixed(1)} KB, gzipped ${(gzipSync(bytes, { level: 9 }).length / 1024).toFixed(1)} KB`);
}
