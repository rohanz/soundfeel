// Writes test/core-0.1.0.json: hashes of the exact samples of every core sound as 0.1.0 rendered it, at its defaults and across
// notes, keys and rates, for test/core-0.1.0.test.ts (which holds later versions to it wherever the rate can play
// every note the sound asks for). The data is frozen; regenerate only from 0.1.0 itself:
//   git worktree add /tmp/sf010 38eab2a && ln -s "$PWD/node_modules" /tmp/sf010/node_modules
//   npx tsx scripts/core-0.1.0.ts /tmp/sf010 > test/core-0.1.0.json
import { pathToFileURL } from 'node:url';
import { CASES, fingerprint } from '../test/core-cases';

const from = process.argv[2];
if (!from) throw new Error('usage: npx tsx scripts/core-0.1.0.ts <checkout of 38eab2a>');
const { renderSound, sounds } = await import(pathToFileURL(`${from}/src/index.ts`).href);
const out: Record<string, string> = {};
for (const c of CASES(Object.keys(sounds))) out[c.id] = fingerprint(renderSound(c.name, c.options, c.context));
console.log(JSON.stringify(out, null, 0).replace(/",/g, '",\n'));
