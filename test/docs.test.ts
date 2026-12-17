// The docs are how an agent learns the palette: every sound must be in each of them.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { sounds } from '../src/index';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

it('README and llms.txt describe every sound', () => {
  for (const file of ['README.md', 'llms.txt']) {
    const text = read(file);
    for (const name of Object.keys(sounds)) expect(text, `${file} is missing ${name}`).toContain(`\`${name}\``);
  }
});
