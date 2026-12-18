// The browser behaviour, in real browsers (Chromium, Firefox, WebKit). Sounds are observed from outside
// the library: an init script wraps the Web Audio API and records every
// AudioContext made and every buffer started (with its peak), so the library
// needs no test hooks.
import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    __contexts: AudioContext[];
    __starts: { length: number; peak: number }[];
    soundfeel: typeof import('../src/index');
  }
}

async function open(page: Page, messages: string[] = []) {
  page.on('console', (m) => messages.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => messages.push(`pageerror: ${e.message}`));
  await page.addInitScript(() => {
    window.__contexts = [];
    window.__starts = [];
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        window.__contexts.push(this);
      }
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      const data = this.buffer?.getChannelData(0) ?? new Float32Array();
      window.__starts.push({ length: data.length, peak: data.reduce((a, x) => Math.max(a, Math.abs(x)), 0) });
      return start.apply(this, args);
    };
  });
  await page.goto('/e2e/fixture.html');
  // Waits on the DOM, not with page.evaluate: Playwright runs evaluate as a user gesture, which would
  // unlock audio before the test's own first press.
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
}

const starts = (page: Page) => page.evaluate(() => window.__starts.length);
const contexts = (page: Page) => page.evaluate(() => window.__contexts.length);
// Hits of the same sound closer than 14 ms are dropped by design, so the tests leave a little time between actions.
const settle = (page: Page, ms = 120) => page.waitForTimeout(ms);
// A press somewhere neutral: the gesture that lets audio start.
const unlock = async (page: Page) => {
  await page.click('#plain');
  await page.waitForFunction(() => window.__contexts[0]?.state === 'running');
};

test('nothing is made, played or logged before the first press; hover is silent until then', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  // Raw mouse moves, not page.hover(): Playwright's hover runs its checks as a user gesture, and a real
  // pointer moving never is one. Boxes are read first, for the same reason.
  const a = (await page.locator('#link-a').boundingBox())!;
  const b = (await page.locator('#link-b').boundingBox())!;
  await page.waitForTimeout(5500); // any activation from reading the boxes has run out (Chromium keeps it 5 s)
  await page.mouse.move(a.x + 5, a.y + 5);
  await settle(page);
  await page.mouse.move(b.x + 5, b.y + 5);
  await settle(page);
  // Read after the moves: this evaluate is itself a gesture to Chromium.
  expect(await contexts(page)).toBe(0);
  expect(await starts(page)).toBe(0);
  expect(messages).toEqual([]);
});

test('the first press unlocks audio, then hover and press sound', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  await unlock(page);
  expect(await contexts(page)).toBe(1);
  await page.hover('#link-a');
  await settle(page);
  expect(await starts(page)).toBe(1);
  await page.click('#press');
  await settle(page);
  expect(await starts(page)).toBe(2);
  await page.click('#fold'); // the fold and, as it starts quiet, the click with it (0.3.0)
  await settle(page);
  expect(await starts(page)).toBe(4);
  // data-sound-press="true" (JSX's bare attribute) plays the default press sound, not an unknown "true".
  await page.click('#jsx');
  await settle(page);
  expect(await starts(page)).toBe(5);
  expect(messages).toEqual([]);
});

test('a key press also unlocks', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => window.__contexts[0]?.state === 'running');
  await page.hover('#link-a');
  await settle(page);
  expect(await starts(page)).toBe(1);
});

test('hover sounds once per element: not again within it, nor on marked elements nested inside', async ({ page }) => {
  await open(page);
  await unlock(page);
  await page.hover('#card', { position: { x: 5, y: 5 } });
  await settle(page);
  await page.hover('#card-inner');
  await settle(page);
  await page.hover('#card-button');
  await settle(page);
  expect(await starts(page)).toBe(1);
  await page.hover('#plain');
  await settle(page);
  await page.hover('#card-inner');
  await settle(page);
  expect(await starts(page)).toBe(2);
});

test('state changes sound: a checkbox, and an aria-expanded flip', async ({ page }) => {
  await open(page);
  await unlock(page);
  await page.click('#check');
  await settle(page);
  expect(await starts(page)).toBe(1);
  // Unchecking plays the softer "off" version.
  await page.click('#check');
  await settle(page);
  const [on, off] = await page.evaluate(() => window.__starts.map((s) => s.peak));
  expect(off).toBeLessThan(on);
  await page.evaluate(() => document.querySelector('#expander')!.setAttribute('aria-expanded', 'true'));
  await settle(page);
  expect(await starts(page)).toBe(3);
  // Setting the same value again is not a change.
  await page.evaluate(() => document.querySelector('#expander')!.setAttribute('aria-expanded', 'true'));
  await settle(page);
  expect(await starts(page)).toBe(3);
});

test('elements added later sound without another call', async ({ page }) => {
  await open(page);
  await unlock(page);
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'late';
    b.textContent = 'added later';
    b.dataset.soundPress = 'knock';
    document.body.append(b);
  });
  await page.click('#late');
  await settle(page);
  expect(await starts(page)).toBe(1);
});

test('the sound switch: off means silent, the choice is remembered, and it is marked for screen readers', async ({ page }) => {
  await open(page);
  await expect(page.locator('[data-sound-toggle]')).toHaveAttribute('aria-pressed', 'true');
  // Sound is on but not started: the first press on the switch starts it rather than turning it off.
  await page.click('[data-sound-toggle]');
  await page.waitForFunction(() => window.__contexts[0]?.state === 'running');
  await expect(page.locator('[data-sound-toggle]')).toHaveAttribute('aria-pressed', 'true');
  // The next press turns it off.
  await page.click('[data-sound-toggle]');
  await expect(page.locator('[data-sound-toggle]')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#press');
  await page.hover('#link-a');
  await settle(page, 400);
  expect(await starts(page)).toBe(0);
  // Off fades out and then suspends the context, so a muted page does no audio work.
  await page.waitForFunction(() => window.__contexts[0]?.state === 'suspended');
  // Remembered across a reload.
  await page.reload();
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
  expect(await page.evaluate(() => window.soundfeel.isEnabled())).toBe(false);
  await page.click('#press');
  await settle(page);
  expect(await contexts(page)).toBe(0); // off: no audio work at all, not even a context
});

test('enabled: false starts silent, and the switch turns it on within the same press', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    localStorage.clear();
    window.soundfeel.init({ enabled: false });
  });
  await page.click('#press');
  await settle(page);
  expect(await starts(page)).toBe(0);
  await page.click('[data-sound-toggle]');
  await page.waitForFunction(() => window.__contexts[0]?.state === 'running');
  await page.click('#press');
  await settle(page);
  expect(await starts(page)).toBe(1);
});

test('a hidden tab goes quiet and comes back', async ({ page }) => {
  await open(page);
  await unlock(page);
  const setHidden = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  await page.waitForFunction(() => window.__contexts[0]?.state === 'suspended');
  await page.evaluate(() => window.soundfeel.play('click'));
  expect(await starts(page)).toBe(0);
  await setHidden(false);
  await page.waitForFunction(() => window.__contexts[0]?.state === 'running');
  await page.evaluate(() => window.soundfeel.play('click'));
  expect(await starts(page)).toBe(1);
});

test('a fast sweep keeps steady loudness: later hovers are turned down, none is louder', async ({ page }) => {
  await open(page);
  await unlock(page);
  const a = (await page.locator('#link-a').boundingBox())!;
  const f = (await page.locator('#link-f').boundingBox())!;
  await page.mouse.move(a.x + 5, a.y + 5);
  await settle(page, 300);
  // One quick sweep down the six links: far faster than 90 ms a link, so each later one is turned down.
  await page.mouse.move(f.x + 5, f.y + 5, { steps: 12 });
  const peaks = await page.evaluate(() => window.__starts.map((s) => s.peak));
  expect(peaks.length).toBeGreaterThanOrEqual(4);
  // Compared with the detent's stated level, not with the first hit: single hits vary by about a fifth.
  const stated = await page.evaluate(() => window.soundfeel.sounds.detent.level);
  const fast = peaks.slice(1);
  expect(Math.max(...fast)).toBeLessThan(stated * 1.25); // no faster hit is louder than a single one can be
  expect(fast.reduce((a, b) => a + b) / fast.length).toBeLessThan(stated * 0.8); // and on average they are turned down
});

test('the allow hook can silence everything, and destroy removes all wiring', async ({ page }) => {
  await open(page);
  await unlock(page);
  await page.evaluate(() => window.soundfeel.init({ allow: () => false }));
  await page.click('#press');
  await settle(page);
  expect(await starts(page)).toBe(0);
  await page.evaluate(() => window.soundfeel.destroy());
  await page.click('#press');
  await settle(page);
  expect(await starts(page)).toBe(0);
  // close() settles asynchronously (WebKit can take longer than the pause above), so wait for it.
  await page.waitForFunction(() => window.__contexts.every((c) => c.state === 'closed'), undefined, { timeout: 5000 });
});

test('play() from your own click handler works even as the very first gesture', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.soundfeel.destroy(); // no listeners at all: only the play() call itself
    document.querySelector('#plain')!.addEventListener('click', () => window.soundfeel.play('success'));
  });
  await page.click('#plain');
  await settle(page);
  expect(await starts(page)).toBe(1);
});

test('an unknown sound name warns once and plays nothing', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  await unlock(page);
  await page.evaluate(() => {
    window.soundfeel.play('clonk');
    window.soundfeel.play('clonk');
  });
  expect(messages).toHaveLength(1);
  expect(messages[0]).toMatch(/^warning: \[soundfeel\] Unknown sound "clonk"\. Core sounds: detent, .*import .soundfeel\/more. first; or add your own with define\(\)\.$/);
  expect(await starts(page)).toBe(0);
});

// Pad oscillators still sounding, counted from outside, per oscillator (so a second stop() of one changes nothing).
// One is silent once it has ended, or once it has been both stopped and disconnected from everything: the engine
// cuts and disconnects pads before suspending, and an oscillator disconnected or frozen that way may never fire
// 'ended'. A delayed stop(t + 0.9) alone does not count: the pad is still fading out until it ends.
// (Counting stop() calls instead fell to zero as soon as a delayed stop was asked for, and could count one twice.)
function countOscillators() {
  const started = new Set<OscillatorNode>();
  const silent = new Set<OscillatorNode>();
  const stopped = new Set<OscillatorNode>();
  const { start, stop, disconnect } = OscillatorNode.prototype;
  OscillatorNode.prototype.start = function (this: OscillatorNode, ...a: Parameters<typeof start>) {
    started.add(this);
    this.addEventListener('ended', () => silent.add(this));
    return start.apply(this, a);
  };
  OscillatorNode.prototype.stop = function (this: OscillatorNode, ...a: Parameters<typeof stop>) {
    stopped.add(this);
    return stop.apply(this, a);
  };
  OscillatorNode.prototype.disconnect = function (this: OscillatorNode, ...a: unknown[]) {
    if (a.length === 0 && stopped.has(this)) silent.add(this);
    return (disconnect as (...x: unknown[]) => void).apply(this, a);
  } as typeof disconnect;
  (window as any).__sounding = () => [...started].filter((o) => !silent.has(o)).length;
}

test('a pad sounds while sound is on and the visitor is here, and stops for good on stop()', async ({ page }) => {
  await page.addInitScript(countOscillators);
  const messages: string[] = [];
  await open(page, messages);
  await unlock(page);
  const live = () => page.evaluate(() => (window as any).__sounding() as number);
  const setHidden = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await page.evaluate(() => ((window as any).pad = window.soundfeel.pad({ note: 4 })));
  const voices = await live();
  expect(voices).toBe(13); // four notes, each a twin pair plus a slow drift, and one shared breath
  await setHidden(true);
  await expect.poll(live).toBe(0);
  await setHidden(false);
  await expect.poll(live).toBe(voices); // back by itself
  await page.evaluate(() => window.soundfeel.setEnabled(false));
  await expect.poll(live).toBe(0);
  await page.evaluate(() => window.soundfeel.setEnabled(true));
  await expect.poll(live).toBe(voices);
  await page.evaluate(() => (window as any).pad.stop());
  await expect.poll(live).toBe(0);
  await setHidden(true);
  await setHidden(false);
  await settle(page);
  expect(await live()).toBe(0); // a stopped pad does not come back
  expect(messages).toEqual([]);
});

test('a pad follows allow(): re-checked when the page calls setEnabled(isEnabled()) (review 9)', async ({ page }) => {
  await page.addInitScript(countOscillators);
  await open(page);
  await page.evaluate(() => {
    (window as any).__allow = true;
    window.soundfeel.init({ remember: false, allow: () => (window as any).__allow });
  });
  await page.click('#plain');
  await page.waitForFunction(() => window.__contexts.at(-1)?.state === 'running');
  const live = () => page.evaluate(() => (window as any).__sounding() as number);
  await page.evaluate(() => window.soundfeel.pad());
  expect(await live()).toBe(13);
  await page.evaluate(() => {
    (window as any).__allow = false;
    window.soundfeel.setEnabled(window.soundfeel.isEnabled());
  });
  await expect.poll(live).toBe(0);
  await page.evaluate(() => {
    (window as any).__allow = true;
    window.soundfeel.setEnabled(window.soundfeel.isEnabled());
  });
  await expect.poll(live).toBe(13);
});

test('setters and pads refuse values that are not finite numbers, before they reach Web Audio (review 3)', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  await unlock(page);
  const thrown = (fn: string) =>
    page.evaluate((f) => {
      try {
        new Function('s', f)(window.soundfeel);
        return 'no error';
      } catch (e) {
        return (e as Error).name;
      }
    }, fn);
  expect(await thrown('s.setLevel(NaN)')).toBe('RangeError');
  expect(await thrown('s.pad({ level: Infinity })')).toBe('RangeError');
  expect(await thrown('s.pad({ note: NaN })')).toBe('RangeError');
  expect(await thrown('s.pad().setLevel(NaN)')).toBe('RangeError');
  expect(await thrown('s.setLevel(5)')).toBe('no error'); // clamped to 1
  await page.evaluate(() => window.soundfeel.play('click', { pitch: NaN })); // play() warns instead of throwing
  expect(messages).toEqual(['warning: [soundfeel] play("click"): pitch must be a finite number, not NaN.']);
});

test('a browser without Web Audio stays silent without errors', async ({ page }) => {
  const messages: string[] = [];
  await page.addInitScript(() => delete (window as any).AudioContext);
  page.on('pageerror', (e) => messages.push(`pageerror: ${e.message}`));
  await page.goto('/e2e/fixture.html');
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
  await page.click('#press');
  await page.evaluate(() => window.soundfeel.play('click'));
  await settle(page);
  expect(messages).toEqual([]);
});

test('every number option is also an attribute: data-sound-level and -intensity make a press quieter', async ({ page }) => {
  await open(page);
  await unlock(page);
  await settle(page);
  const peaks = async (id: string) => {
    const before = await starts(page);
    await page.click(id);
    await settle(page);
    return page.evaluate((from) => window.__starts.slice(from).map((s) => s.peak), before);
  };
  const plain = (await peaks('#press'))[0];
  const quiet = (await peaks('#press-quiet'))[0];
  expect(quiet).toBeLessThan(plain * 0.4); // level 0.4 alone would be 0.4; intensity 0.2 lowers it further
});
