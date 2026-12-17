// Every import form gives the same sounds: soundfeel/more alone, one family alone, or both in either order. The
// builds carry their own copies of the definitions (tsup.config.ts, no code splitting), so this runs the built files,
// each form in a fresh Node process. Within a form, every exported definition must be the registered one and must
// render exactly what renderSound does, under extreme options too (so every one is guarded); and every form must
// match soundfeel/more alone. Node only: it runs once, under the chromium project.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import { FAMILIES } from '../src/more/kit';

const run = promisify(execFile);
const form = async (family: string, ...order: string[]) => {
  const { stdout } = await run('node', ['e2e/import-forms.mjs', family, ...order], { maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(stdout) as { renders: Record<string, string>; same: Record<string, boolean> };
};

test.describe.configure({ mode: 'parallel' });
for (const family of FAMILIES) {
  test(`${family}: the same samples and one definition per name, whichever way it is imported`, async ({ browserName }) => {
    test.skip(browserName !== 'chromium', 'Node only; once is enough');
    test.setTimeout(300000);
    const [reference, ...others] = await Promise.all([form(family, 'more'), form(family, 'family', 'more'), form(family, 'more', 'family'), form(family, 'family')]);
    expect(Object.keys(reference.renders).length, 'something is compared').toBeGreaterThan(0);
    for (const [i, result] of [reference, ...others].entries()) {
      for (const [name, same] of Object.entries(result.same)) expect(same, `form ${i}: ${name} exported is the registered one`).toBe(true);
      // Each label ends with where the render came from; all must equal soundfeel/more's renderSound.
      const wrong = Object.entries(result.renders).filter(([label, h]) => h !== reference.renders[label.replace(/ (renderSound|more catalogue|more allSounds|more\/\S+)$/, ' renderSound')]);
      expect(wrong.slice(0, 5), `form ${i}: renders that differ from soundfeel/more's renderSound`).toEqual([]);
    }
  });
}
