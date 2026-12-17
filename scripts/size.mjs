// Prints the built sizes, raw and gzipped: the core (readable and minified) and the extended catalogue. Fails if the
// sizes the docs state (README.md and llms.txt: the core and the whole catalogue, minified and gzipped, in whole KB)
// are not the measured ones rounded, so a change that grows the library must update them.
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url));
const gzipped = {};
for (const file of ['dist/index.js', 'dist/soundfeel.min.js', 'dist/more.js', 'dist/soundfeel.more.min.js']) {
  const bytes = read(file);
  gzipped[file] = gzipSync(bytes, { level: 9 }).length / 1024;
  console.log(`${file}: ${(bytes.length / 1024).toFixed(1)} KB, gzipped ${gzipped[file].toFixed(1)} KB`);
}
const core = Math.round(gzipped['dist/soundfeel.min.js']);
const catalogue = Math.round(gzipped['dist/soundfeel.more.min.js']);
const stated = [
  ['README.md', /23 core sounds in (\d+) KB/, core],
  ['llms.txt', /the core about (\d+) KB gzipped/, core],
  ['README.md', /import 'soundfeel\/more'; +\/\/ everything, about (\d+) KB gzipped/, catalogue],
  ['llms.txt', /import 'soundfeel\/more'; +\/\/ every catalogue sound and material \(about (\d+) KB gzipped\)/, catalogue],
];
let wrong = 0;
for (const [file, pattern, measured] of stated) {
  const found = pattern.exec(read(file).toString())?.[1];
  if (Number(found) !== measured) {
    console.error(`${file} states ${found ?? 'no size'} KB where ${pattern} is; measured ${measured} KB`);
    wrong++;
  }
}
if (wrong) process.exit(1);
