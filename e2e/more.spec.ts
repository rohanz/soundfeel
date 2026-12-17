// The extended catalogue in a real browser: once dist/more.js is imported, its sounds play by attribute and by
// play(), take tuning and the new materials, appear in the debug log, and automatic mode still uses only the core.
import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    more: typeof import('../src/more/index');
  }
}
// Counts buffers started (window.__started; wiring.spec.ts declares window.__starts with another shape).
const started = (page: import('@playwright/test').Page) => page.evaluate(() => (window as unknown as { __started: number }).__started);

test('catalogue sounds play through the same engine as the core', async ({ page }) => {
  const messages: string[] = [];
  page.on('console', (m) => messages.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => messages.push(`pageerror: ${e.message}`));
  await page.addInitScript(() => {
    (window as unknown as { __started: number }).__started = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      (window as unknown as { __started: number }).__started++;
      return start.apply(this, args);
    };
  });
  await page.goto('/e2e/more.html');
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
  await page.click('#plain'); // the first press unlocks audio
  await page.waitForTimeout(100);

  await page.click('#latch');
  await page.waitForTimeout(100);
  await page.click('#marimba');
  await page.waitForTimeout(100);
  await page.click('#plain-button'); // automatic mode: still the core click
  await page.waitForTimeout(100);
  await page.evaluate(() => window.soundfeel.setMaterial('rubber'));
  await page.evaluate(() => window.soundfeel.play('coin'));
  await page.evaluate(() => window.soundfeel.play('levelup', { note: 3 }));
  await page.waitForTimeout(150);
  expect(await started(page)).toBe(5);
  expect(await page.evaluate(() => Object.keys(window.more.catalogue))).toEqual(await page.evaluate(() => [...window.more.FAMILIES]));
  expect(await page.evaluate(() => Object.keys(window.more.allSounds).length)).toBeGreaterThanOrEqual(150);
  // The material is checked by name, so a misspelling still fails loudly.
  expect(await page.evaluate(() => { try { window.soundfeel.setMaterial('rubbr'); return 'accepted'; } catch (e) { return (e as Error).message; } })).toContain('rubber, ceramic');
  // recipeOf works on a catalogue sound in the browser too, and the derived sound plays.
  expect(await page.evaluate(() => {
    const { recipe, defaults } = window.soundfeel.recipeOf('latch')!;
    window.soundfeel.define('my-latch', { ...recipe, level: 0.2 }, defaults);
    return window.soundfeel.renderSound('my-latch').length > 0;
  })).toBe(true);

  const log = messages.filter((m) => m.startsWith('info: [soundfeel]')).map((m) => m.slice('info: [soundfeel] '.length));
  expect(log).toEqual([
    'played latch, from <button#latch> "close the panel"',
    'played marimba, from <button#marimba> "marimba on 5"',
    'played click, from <button#plain-button> "a plain button"',
    'played coin, from play()',
    'played levelup, from play()',
  ]);
  expect(messages.filter((m) => !m.startsWith('info: [soundfeel]'))).toEqual([]);
});

test('one family can be imported alone, and the whole catalogue after it without harm', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/e2e/fixture.html');
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
  const result = await page.evaluate(async () => {
    const load = (path: string) => import(path); // a function, so TypeScript does not resolve the browser paths
    await load('/dist/more/objects.js');
    const alone = [window.soundfeel.renderSound('keys').length > 0, (() => { try { window.soundfeel.renderSound('kick'); return 'kick found'; } catch { return 'kick absent'; } })()];
    await load('/dist/more.js'); // registers the rest; the objects already there are skipped
    return [...alone, window.soundfeel.renderSound('kick').length > 0];
  });
  expect(result).toEqual([true, 'kick absent', true]);
  expect(errors).toEqual([]);
});

test('a slow sound renders on its first play only: a repeat at the same options is the kept render (round 5)', async ({ page }) => {
  await page.goto('/e2e/more.html');
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
  await page.click('#plain'); // the first press unlocks audio
  await page.waitForTimeout(100);
  const times = await page.evaluate(() => {
    const time = (f: () => void) => {
      const t = performance.now();
      f();
      return performance.now() - t;
    };
    return [
      time(() => window.soundfeel.play('drone')),
      time(() => window.soundfeel.play('drone')),
      time(() => window.soundfeel.play('drone', { note: 5 })), // other options: rendered afresh
    ];
  });
  expect(times[0], times.join(' ')).toBeGreaterThan(16);
  expect(times[1], times.join(' ')).toBeLessThan(times[0] / 4);
  expect(times[2], times.join(' ')).toBeGreaterThan(16);
});
