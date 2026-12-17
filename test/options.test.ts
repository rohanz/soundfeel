// "Customisable" is measured, for every sound, core and catalogue (scripts/responds.ts): each responds audibly to a
// size control (pitch, or note for a tuned sound) and to at least one character control, and llms.txt states
// exactly what each responds to (the table `npm run options-table` writes).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sounds } from '../src/index';
import { catalogue } from '../src/more/index';
import { CHARACTER, respondsTo, SIZE } from '../scripts/responds';
import { END, MATERIALS_END, MATERIALS_START, materialNames, materialsParagraph, NAMES_END, NAMES_START, SOUNDS_END, SOUNDS_START, soundsTable, START, table } from '../scripts/options-table';

const names = [...Object.keys(sounds), ...Object.values(catalogue).flatMap((f) => Object.keys(f))];

describe('every sound is customisable', () => {
  it('responds to a size control and a character control', () => {
    const short: string[] = [];
    for (const n of names) {
      const r = respondsTo(n);
      if (!SIZE.some((o) => r.includes(o))) short.push(`${n}: no size control`);
      if (!CHARACTER.some((o) => r.includes(o))) short.push(`${n}: no character control`);
    }
    expect(short).toEqual([]);
  }, 600000);

  it('llms.txt states what each responds to, as measured', () => {
    const text = readFileSync(new URL('../llms.txt', import.meta.url), 'utf8');
    const stated = text.slice(text.indexOf(START), text.indexOf(END) + END.length);
    expect(stated).toBe(table());
    expect(text.slice(text.indexOf(SOUNDS_START), text.indexOf(SOUNDS_END) + SOUNDS_END.length)).toBe(soundsTable());
    expect(text.slice(text.indexOf(MATERIALS_START), text.indexOf(MATERIALS_END) + MATERIALS_END.length)).toBe(materialsParagraph());
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    expect(readme.slice(readme.indexOf(NAMES_START), readme.indexOf(NAMES_END) + NAMES_END.length)).toBe(materialNames());
  }, 600000);

  it('no hand-written table in the docs says which options a sound takes: only the measured one does', () => {
    // A hand-written one went stale (round 7 found it calling options "ignored" that change the sound). Any table
    // whose header row names two or more options, outside the generated block, fails here.
    const OPTION = /^(intensity|pitch|note|ring|tone|seconds|chord|ring, tone|note, key)$/;
    const found: string[] = [];
    for (const file of ['llms.txt', 'README.md', 'SKILL.md']) {
      let text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
      if (text.includes(START)) text = text.slice(0, text.indexOf(START)) + text.slice(text.indexOf(END));
      const lines = text.split('\n');
      for (const [i, line] of lines.entries()) {
        if (!line.startsWith('|') || !lines[i + 1]?.startsWith('| ---')) continue; // header rows only
        const cells = line.split('|').map((c) => c.trim().replace(/`/g, ''));
        if (cells.filter((c) => OPTION.test(c)).length >= 2) found.push(`${file}: ${line}`);
      }
    }
    expect(found).toEqual([]);
  });
});
