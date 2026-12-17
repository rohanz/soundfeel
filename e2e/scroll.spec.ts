// Scrolling under a still mouse pointer: when the browser reports the pointer over a new hover-sounding element,
// it highlights, and it should click too. Browsers report this at their own pace (after the scroll moves, not per
// pixel), so the test counts sounds against the number of links that passed under the pointer.
import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    __played: { length: number; peak: number }[];
  }
}

async function open(page: Page) {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.addInitScript(() => {
    window.__played = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      const d = this.buffer!.getChannelData(0);
      window.__played.push({ length: d.length, peak: d.reduce((a, x) => Math.max(a, Math.abs(x)), 0) });
      return start.apply(this, args);
    };
  });
  await page.goto('/e2e/scroll.html');
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
}

// Puts the pointer still over a column, starts audio with a press there, then scrolls with the wheel in steps,
// pausing between them as a person does. Returns the sounds played and how many links passed under the pointer.
async function scrollUnder(page: Page, x: number, steps: number, pause: number) {
  await page.mouse.move(x, 300);
  await page.mouse.down(); // a press that starts audio; on a link it would also navigate, so it is released off it
  await page.mouse.move(x, 300);
  await page.mouse.up();
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__played.splice(0));
  const before = await page.evaluate(() => scrollY);
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(pause);
  }
  await page.waitForTimeout(400);
  const passed = Math.round(((await page.evaluate(() => scrollY)) - before) / 40);
  return { played: await page.evaluate(() => window.__played.splice(0)), passed };
}

for (const [column, x, name] of [['automatic mode', 150, 'detent'], ['data-sound-hover', 450, 'tick']] as const) {
  test(`${column}: scrolling a list under a still pointer clicks for the links that arrive under it`, async ({ page }) => {
    await open(page);
    const { played, passed } = await scrollUnder(page, x, 8, 250);
    expect(passed).toBeGreaterThan(8);
    // At least one sound per scroll step, never more than one per link that passed (one sound per element).
    expect(played.length, `${name}: ${played.length} sounds for ${passed} links`).toBeGreaterThanOrEqual(6);
    expect(played.length).toBeLessThanOrEqual(passed + 1);
  });
}

test('a fast scroll stays under the fast-repeat loudness rule', async ({ page }) => {
  await open(page);
  const { played } = await scrollUnder(page, 150, 20, 30);
  const stated = await page.evaluate(() => window.soundfeel.sounds.detent.level);
  expect(played.length).toBeGreaterThan(0);
  expect(Math.max(...played.map((p) => p.peak))).toBeLessThan(stated * 1.25);
  const later = played.slice(1).map((p) => p.peak);
  if (later.length) expect(later.reduce((a, b) => a + b) / later.length).toBeLessThan(stated * 0.9);
});

test('an infinite list that adds items as it is scrolled still clicks for the links that arrive under the pointer', async ({ page }) => {
  await open(page);
  // As an infinite list does: each scroll adds more at the end, a moment later (content changing because the
  // visitor scrolled). Firefox and WebKit report what is under the pointer once the scroll settles, after these
  // additions: a rule that held hover after any addition was silent there (Chromium reports before them).
  await page.evaluate(() => {
    const list = document.querySelector('#auto')!;
    const more = () => list.insertAdjacentHTML('beforeend', '<a href="#more">more</a>');
    addEventListener('scroll', () => [0, 16, 32, 64, 128].forEach((ms) => setTimeout(more, ms)), { passive: true });
  });
  const { played, passed } = await scrollUnder(page, 150, 8, 250);
  expect(passed).toBeGreaterThan(8);
  expect(played.length, `${played.length} sounds for ${passed} links`).toBeGreaterThanOrEqual(6);
});
