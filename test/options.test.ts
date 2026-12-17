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
});
