// The audition page: every sound plays and draws, with no console errors.
import { expect, test } from '@playwright/test';

test('the demo page plays and draws every sound without console errors', async ({ page }) => {
  test.setTimeout(240000); // every sound, core and catalogue, is played and drawn once
  const messages: string[] = [];
  page.on('console', (m) => messages.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => messages.push(`pageerror: ${e.message}`));
  await page.addInitScript(() => {
    (window as any).__starts = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      (window as any).__starts++;
      return start.apply(this, args);
    };
  });
  await page.goto('/demo/');
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
  const names = await page.locator('.sound[data-name]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.name!));
  // Every sound, core and catalogue, once each.
  const expected = await page.evaluate(async () => {
    const path = '/dist/more.js'; // a variable, so TypeScript does not try to resolve the browser path
    const more: { catalogue: Record<string, object> } = await import(path);
    return 23 + Object.values(more.catalogue).reduce((n: number, f) => n + Object.keys(f).length, 0);
  });
  expect(names.length).toBe(expected);
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) {
    await page.click(`.sound[data-name="${name}"]`);
    await expect(page.locator('#name')).toContainText(name);
    // The big waveform has ink on it.
    const inked = await page.locator('#wave').evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n;
    });
    expect(inked, name).toBeGreaterThan(300);
  }
  await page.waitForTimeout(100);
  // One sound per audition: data-sound-off keeps automatic mode from clicking under each one.
  expect(await page.evaluate(() => (window as any).__starts)).toBe(names.length);
  // Every material renders every sound in the grid.
  for (const material of await page.locator('#material option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value))) {
    await page.selectOption('#material', material);
    await page.click('.sound[data-name="knock"]');
  }
  // The automatic-mode example: an ordinary button clicks with no markup.
  const before = await page.evaluate(() => (window as any).__starts);
  await page.click('text=a plain button');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => (window as any).__starts)).toBe(before + 1);
  // Dials, key change and the pad run without errors too.
  await page.selectOption('#tonic', 'F#');
  await page.selectOption('#mode', 'minor');
  await page.selectOption('#pad-degree', '4');
  await page.click('.sound[data-name="tinkle"]');
  await page.locator('.dial input[type=range]').first().fill('0.9');
  await page.click('#again');
  // A tuning dial gives a snippet for the whole site as well as for one call.
  await page.click('.sound[data-name="detent"]');
  await page.locator('.dial', { hasText: 'ring' }).locator('input').fill('0.8');
  await expect(page.locator('#code')).toContainText("init({ tuning: { detent: { ring: 0.8 } } })");
  await page.click('#again');
  await page.selectOption('#pad-degree', '');
  // Search narrows the palette by name or job; the family filter hides the rest.
  await page.fill('#search', 'payment');
  await expect(page.locator('.sound[data-name="coin"]')).toBeVisible();
  await expect(page.locator('.sound[data-name="detent"]')).toBeHidden();
  await page.fill('#search', '');
  await page.selectOption('#show', 'core');
  await expect(page.locator('.sound[data-name="latch"]')).toBeHidden();
  await expect(page.locator('#count')).toContainText('23 of');
  await page.selectOption('#show', 'objects');
  await expect(page.locator('.sound[data-name="latch"]')).toBeVisible();
  await expect(page.locator('.sound[data-name="detent"]')).toBeHidden();
  await page.selectOption('#show', 'all');
  // Every panel has a snippet that says how to load a catalogue sound.
  await page.click('.sound[data-name="latch"]');
  await expect(page.locator('#code')).toContainText("import 'soundfeel/more/objects'");
  await page.waitForTimeout(300);
  // Chromium's hint about this test's own repeated getImageData is not the page's doing.
  expect(messages.filter((m) => !m.includes('willReadFrequently'))).toEqual([]);
});
