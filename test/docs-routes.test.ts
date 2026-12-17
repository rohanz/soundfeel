// What the docs say can be set per call, per attribute and in init({ tuning }) is checked against what the code
// reads on each route: per call and tuning take PlayOptions; an element's attributes are ATTRIBUTE_OPTIONS (page.ts);
// the material is none of these (it is site-wide, a recipe's own, or renderSound's context).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_OPTIONS } from '../src/page';
import type { PlayOptions } from '../src/sounds';

// Every PlayOptions key, spelled out so a new option has to be added here (the satisfies line fails otherwise).
const PLAY_OPTIONS = ['intensity', 'pitch', 'note', 'chord', 'level', 'off', 'ring', 'tone', 'seconds', 'wet'] as const;
const _all: Record<keyof PlayOptions, true> = Object.fromEntries(PLAY_OPTIONS.map((k) => [k, true])) as Record<(typeof PLAY_OPTIONS)[number], true>;
void _all;
// The attributes that say which sound plays, not how (data-sound-press="coin", data-sound-off, ...).
const KINDS = ['press', 'hover', 'change', 'toggle', 'off'];
const docs = ['README.md', 'llms.txt', 'SKILL.md'].map((f) => [f, readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')] as const);

describe('the docs name only the options each route reads', () => {
  it('every data-sound-* attribute the docs mention is one the page reads', () => {
    for (const [f, text] of docs)
      for (const [, name] of text.matchAll(/data-sound-([a-z]+)/g))
        expect([...KINDS, ...ATTRIBUTE_OPTIONS], `${f}: data-sound-${name}`).toContain(name);
  });

  it('attribute options are play options (so per call and tuning take them too)', () => {
    for (const o of ATTRIBUTE_OPTIONS) expect(PLAY_OPTIONS).toContain(o);
    expect(PLAY_OPTIONS).not.toContain('material');
  });

  // A sentence that says options work per call or per attribute: every option it names in backticks must be one
  // the attribute route reads (or chord, which it must call per call only), and it may not offer the material.
  it('sentences offering options per call or per attribute name only options those routes read', () => {
    let seen = 0;
    for (const [f, text] of docs) {
      for (const sentence of text.replace(/\s+/g, ' ').split(/(?<=[.:;])\s/)) {
        if (!/per call|per attribute|per-call|per-attribute/.test(sentence)) continue;
        seen++;
        const negated = /\b(not|never|no|but|except|only)\b/.test(sentence);
        for (const [, word] of sentence.matchAll(/`([a-z]+)`/g))
          if (PLAY_OPTIONS.includes(word as never) || word === 'material')
            expect(word === 'chord' || word === 'material' ? negated : ATTRIBUTE_OPTIONS.includes(word as never), `${f}: "${sentence}" offers ${word}`).toBe(true);
        if (!negated) expect(sentence, `${f}: offers the material per call or attribute`).not.toMatch(/material/);
      }
    }
    expect(seen).toBeGreaterThan(2);
  });
});
