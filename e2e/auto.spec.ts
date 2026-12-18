// Automatic mode in real Chromium: what ordinary elements sound like with no markup, what stays silent, and how
// attributes override and silence it. Sounds are told apart from outside the library by their length and shape.
import { expect, test, type Page } from './test';

type Start = { length: number; peakAt: number; peak: number; rising: boolean; crossings: number };
declare global {
  interface Window {
    __heard: Start[]; // window.soundfeel is declared in wiring.spec.ts
  }
}

// Which sound a started buffer was, from its length in samples at 48 kHz (ranges measured over 60 seeds) and,
// where two overlap, from where its peak falls (the detent's snap comes 7 ms in; a tap peaks at once). The hook in
// open() records length, peakAt and crossings in samples at 48 kHz whatever the context's rate (the default output's:
// 44.1 kHz on Bluetooth headphones), so these numbers and the lengths asserted below hold at any rate.
function nameOf({ length, peakAt, rising }: Start): string {
  if (length === 15360) return rising ? 'lift' : 'settle'; // a disclosure's lift, and its off version
  if (length === 14400) return 'bloom';
  if (length === 11520) return 'fold';
  if (length >= 5500 && length <= 5800) return 'error';
  if (length >= 3600 && length <= 4200) return 'discard';
  if (length <= 330) return 'tick';
  if (length <= 740) return 'click';
  // A detent can run a little past the 1100 samples seen in 60 seeds; the next sounds up start near 1700.
  if (length <= 1300) return peakAt > 200 ? 'detent' : 'tap';
  if (length >= 1600 && length <= 1950 && peakAt > 1000) return 'copy'; // its second snap, 28 ms in, is the louder
  if (length <= 2400) return 'toggle'; // 1754 to 2105 samples over 800 hits, on and off; discard starts near 3600
  return `unknown(${length})`;
}

async function open(page: Page, messages: string[] = []) {
  page.on('console', (m) => messages.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => messages.push(`pageerror: ${e.message}`));
  await page.addInitScript(() => {
    window.__heard = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      const d = this.buffer!.getChannelData(0);
      const at48 = (n: number) => Math.round((n * 48000) / this.context.sampleRate); // samples at 48 kHz
      let peakAt = 0;
      for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > Math.abs(d[peakAt])) peakAt = i;
      // Zero crossings in the first and last quarter: more at the end means the pitch rose.
      const crossings = (from: number, to: number) => {
        let n = 0;
        for (let i = from + 1; i < to; i++) if (d[i - 1] < 0 && d[i] >= 0) n++;
        return n;
      };
      const q = Math.floor(d.length / 4);
      window.__heard.push({
        length: at48(d.length),
        peakAt: at48(peakAt),
        peak: Math.abs(d[peakAt]),
        rising: crossings(3 * q, d.length) > crossings(0, q),
        crossings: crossings(0, d.length) / at48(d.length),
      });
      return start.apply(this, args);
    };
  });
  // Tall enough that nothing scrolls: page.hover scrolls an element into view, and a scroll under the pointer
  // sounds whatever arrives there, which would add sounds the tests do not expect.
  await page.setViewportSize({ width: 1000, height: 2000 });
  await page.goto('/e2e/auto.html');
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
  await page.click('#text'); // a neutral press: the gesture that lets audio start (a text field is silent)
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
}

// The names of the sounds started since the last call.
async function heard(page: Page, wait = 150): Promise<string[]> {
  await page.waitForTimeout(wait);
  const starts = await page.evaluate(() => window.__heard.splice(0));
  return starts.map(nameOf);
}

test('hover: navigation links, the site header and heading links click; text, footer and article-header links do not', async ({ page }) => {
  await open(page);
  for (const id of ['nav-a', 'logo', 'title']) {
    await page.hover(`#${id}`);
    expect(await heard(page), id).toEqual(['detent']);
    await page.hover('#text');
    await heard(page);
  }
  for (const id of ['prose', 'footer-link', 'byline', 'save', 'quiet-link']) {
    await page.hover(`#${id}`);
    expect(await heard(page), id).toEqual([]);
  }
  // A link the page marked itself plays what it was given, even inside text.
  await page.hover('#prose-explicit');
  expect(await heard(page)).toEqual(['tick']);
});

test('a modifier attribute shapes the automatic sound without taking the element out of automatic mode', async ({ page }) => {
  await open(page);
  const rate = async (id: string) => {
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      await page.hover(`#${id}`);
      await page.waitForTimeout(120);
      await page.hover('#text');
      await page.waitForTimeout(120);
      const [hit] = await page.evaluate(() => window.__heard.splice(0));
      expect(nameOf(hit), id).toBe('detent');
      sum += hit.crossings;
    }
    return sum;
  };
  expect(await rate('nav-small')).toBeGreaterThan((await rate('nav-a')) * 1.15); // data-sound-pitch="1.4": smaller, higher
});

test('press: a plain button clicks; links, disabled and silenced buttons do not', async ({ page }) => {
  await open(page);
  await page.click('#save');
  expect(await heard(page)).toEqual(['click']);
  await page.click('#nav-b');
  expect(await heard(page)).toEqual(['detent']); // the hover on the way in, and no press sound
  await page.click('#quiet-button');
  expect(await heard(page)).toEqual([]);
  await page.click('#disabled', { force: true });
  expect(await heard(page)).toEqual([]);
});

test('buttons with a state answer with the state, not a click: pressed, expanded, switch, tab', async ({ page }) => {
  await open(page);
  for (let i = 0; i < 4; i++) {
    await page.click('#like');
    await page.waitForTimeout(100); // two presses closer than 60 ms are one action
  }
  const like = await page.evaluate(() => window.__heard.slice(-4).map((s) => s.peak));
  expect(await heard(page)).toEqual(['toggle', 'toggle', 'toggle', 'toggle']);
  // Turning off is the softer version. Hits vary, so a single off hit can (rarely) beat an on hit: compare two each.
  expect(like[1] + like[3]).toBeLessThan(like[0] + like[2]);
  await page.click('#menu');
  expect(await heard(page)).toEqual(['lift']);
  await page.click('#menu');
  expect(await heard(page)).toEqual(['settle']); // closing falls
  await page.click('#switch');
  expect(await heard(page)).toEqual(['toggle']);
  await page.click('#tab2');
  expect(await heard(page)).toEqual(['tap']); // one sound, though two tabs changed
});

test('form controls: checkbox, radio and select sound; typing and fine sliders do not; coarse sliders tick', async ({ page }) => {
  await open(page);
  await page.click('#check');
  expect(await heard(page)).toEqual(['toggle']);
  await page.click('#radio');
  expect(await heard(page)).toEqual(['tap']);
  await page.selectOption('#select', 'b');
  expect(await heard(page)).toEqual(['tap']);
  await page.fill('#text', 'hello');
  expect(await heard(page)).toEqual([]);
  await page.focus('#coarse');
  await page.keyboard.press('ArrowRight');
  expect(await heard(page)).toEqual(['tick']);
  await page.focus('#fine');
  await page.keyboard.press('ArrowRight');
  expect(await heard(page)).toEqual([]);
});

test('disclosures and dialogs open and close with a swell; a press that closes a dialog also clicks, as the fold starts quiet (0.3.0)', async ({ page }) => {
  await open(page);
  await page.click('#summary');
  expect(await heard(page)).toEqual(['lift']);
  await page.click('#summary');
  expect(await heard(page)).toEqual(['settle']);
  await page.click('#open-dialog');
  expect(await heard(page)).toEqual(['bloom']);
  await page.click('#close-dialog'); // a <dialog> closed by its method=dialog form
  expect(await heard(page)).toEqual(['fold', 'click']);
  await page.click('#open-modal'); // role=dialog, added and removed
  expect(await heard(page)).toEqual(['bloom']);
  await page.click('#close-modal'); // the button removes itself with the modal before the click reaches the root
  expect(await heard(page)).toEqual(['fold', 'click']);
  // The same inside data-sound-off: silent, though the removed button can no longer see the silence around it.
  await page.evaluate(() => {
    const modal = document.createElement('div');
    modal.setAttribute('role', 'dialog');
    modal.innerHTML = '<button id="quiet-close">close</button>';
    modal.querySelector('button')!.onclick = () => modal.remove();
    document.querySelector('[data-sound-off]')!.append(modal);
  });
  expect(await heard(page)).toEqual([]);
  await page.click('#quiet-close');
  expect(await heard(page)).toEqual([]);
});

test("a fold on a press, the page's own or an attribute's, is paired with the click; any other sound still replaces it (0.3.0)", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const add = (id: string, run: () => void) => {
      const b = Object.assign(document.createElement('button'), { id, textContent: id, onclick: run });
      document.querySelector('#main')!.append(b);
    };
    add('own-fold', () => window.soundfeel.play('fold'));
    add('own-bloom-off', () => window.soundfeel.play('bloom', { off: true }));
    add('own-pair', () => {
      window.soundfeel.play('tap');
      window.soundfeel.play('fold');
    });
    add('own-bloom', () => window.soundfeel.play('bloom'));
    const link = (id: string, press: string, run?: () => void) => {
      const a = Object.assign(document.createElement('a'), { id, href: '#', textContent: id, onclick: run ?? null });
      a.setAttribute('data-sound-press', press);
      document.querySelector('#main')!.append(a);
    };
    link('attr-fold', 'fold');
    link('attr-tap', 'tap');
    link('attr-paired', 'fold', () => window.soundfeel.play('tap'));
  });
  await page.click('#own-fold');
  expect(await heard(page)).toEqual(['fold', 'click']);
  await page.click('#own-bloom-off');
  expect(await heard(page)).toEqual(['fold', 'click']);
  await page.click('#own-pair'); // the page paired it itself: nothing added
  expect(await heard(page)).toEqual(['tap', 'fold']);
  await page.click('#own-bloom');
  expect(await heard(page)).toEqual(['bloom']);
  // An element's own data-sound-press: a fold gets the click with it, anything else plays alone.
  await page.click('#attr-fold');
  expect(await heard(page)).toEqual(['fold', 'click']);
  await page.click('#attr-tap');
  expect(await heard(page)).toEqual(['tap']);
  await page.click('#attr-paired'); // the page's own tap pairs it: nothing added
  expect(await heard(page)).toEqual(['tap', 'fold']);
});

test('a stateful button whose handler plays only a fold, without changing its state, gets the click too; a state change still sounds alone (0.3.0 review)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const b = Object.assign(document.createElement('button'), { id: 'stateful-fold', textContent: 'x', onclick: () => window.soundfeel.play('fold') });
    b.setAttribute('aria-pressed', 'false');
    document.querySelector('#main')!.append(b);
  });
  await page.click('#stateful-fold');
  expect(await heard(page)).toEqual(['fold', 'click']);
  await page.click('#like'); // aria-pressed flips: its toggle alone
  expect(await heard(page)).toEqual(['toggle']);
});

test('the fold is paired with the click on keyboard activation too: Enter and Space (0.3.0 review)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const b = Object.assign(document.createElement('button'), { id: 'key-fold', textContent: 'x', onclick: () => window.soundfeel.play('fold') });
    document.querySelector('#main')!.append(b);
  });
  for (const key of ['Enter', ' ']) {
    await page.focus('#key-fold');
    await page.keyboard.press(key);
    expect(await heard(page), key).toEqual(['fold', 'click']);
    await page.waitForTimeout(100);
  }
});

test('a button that removes itself as it is pressed still clicks, unless silenced where it was (0.3.0 review)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    for (const [id, where] of [['gone', '#main'], ['gone-quiet', '[data-sound-off]']]) {
      const b = Object.assign(document.createElement('button'), { id, textContent: id });
      b.onclick = () => b.remove();
      document.querySelector(where)!.append(b);
    }
  });
  await page.click('#gone');
  expect(await heard(page)).toEqual(['click']);
  await page.click('#gone-quiet');
  expect(await heard(page)).toEqual([]);
});

test('open shadow roots: the host decides, as in 0.2.0: silenced, disabled and hover-only hosts are silent (0.3.0 review)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const host = (id: string, tag: string, attrs: Record<string, string>, where = '#main') => {
      const h = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) h.setAttribute(k, v);
      h.attachShadow({ mode: 'open' }).innerHTML = `<button id="${id}">${id}</button>`;
      document.querySelector(where)!.append(h);
    };
    host('in-plain', 'x-button', { role: 'button' }); // the control: an enabled button host clicks
    host('in-silenced', 'div', {}, '[data-sound-off]');
    host('in-silenced-button', 'x-button', { role: 'button' }, '[data-sound-off]');
    host('in-disabled', 'x-button', { role: 'button', 'aria-disabled': 'true' });
    host('in-hover', 'x-button', { role: 'button', 'data-sound-hover': '' });
  });
  await page.click('#in-plain');
  expect(await heard(page)).toEqual(['click']);
  // Forced: Playwright will not click inside an aria-disabled host, though a visitor's press reaches it.
  for (const id of ['in-silenced', 'in-silenced-button', 'in-disabled']) {
    await page.click(`#${id}`, { force: true });
    expect.soft(await heard(page), id).toEqual([]);
  }
  await page.hover('#in-hover');
  expect(await heard(page)).toEqual(['detent']);
  await page.click('#in-hover'); // its own attributes wire it: no automatic press
  expect.soft(await heard(page), 'in-hover').toEqual([]);
});

test("a sound switch inside an open shadow root: its first press starts sound and leaves it on, as in 0.2.0 (0.3.0 review)", async ({ page }) => {
  await page.goto('/e2e/auto.html');
  await page.locator('body[data-ready]').waitFor({ state: 'attached' });
  await page.evaluate(() => {
    const h = document.createElement('x-switch');
    h.attachShadow({ mode: 'open' }).innerHTML = '<button id="shadow-switch" data-sound-toggle>sound</button>';
    document.querySelector('#main')!.append(h);
  });
  await page.click('#shadow-switch');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.soundfeel.isEnabled())).toBe(true);
});

test('each press keeps its own decision: a click dispatched inside a handler does not take the outer press\'s click (0.3.0 review 2)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const quiet = Object.assign(document.createElement('span'), { id: 'quiet-target' }); // like a hidden file input
    const b = Object.assign(document.createElement('button'), { id: 'nested', textContent: 'upload', onclick: () => quiet.click() });
    document.querySelector('#main')!.append(quiet, b);
  });
  await page.click('#nested');
  expect(await heard(page)).toEqual(['click']);
});

test('a click whose propagation the page stops is silent, and the next press clicks as usual (0.3.0 review 2)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const panel = Object.assign(document.createElement('div'), { id: 'panel' });
    const b = Object.assign(document.createElement('button'), { id: 'stopper', textContent: 'close' });
    b.onclick = (e) => {
      e.stopPropagation();
      panel.remove();
    };
    panel.append(b);
    document.querySelector('#main')!.append(panel, Object.assign(document.createElement('button'), { id: 'plain-after', textContent: 'plain' }));
  });
  await page.click('#stopper');
  expect(await heard(page)).toEqual([]);
  await page.click('#plain-after');
  expect(await heard(page)).toEqual(['click']);
});

test("the click paired with one press's fold is not another press's answer (0.3.0 review 2)", async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  await page.evaluate(() => window.soundfeel.init({ remember: false, debug: true }));
  await page.click('#text');
  await page.waitForTimeout(100);
  await page.evaluate(() => {
    for (const [id, note] of [['fold-a', 1], ['fold-b', 5]] as const) {
      const b = Object.assign(document.createElement('button'), { id, textContent: id, onclick: () => window.soundfeel.play('fold', { note }) });
      document.querySelector('#main')!.append(b);
    }
  });
  await page.waitForTimeout(50);
  messages.splice(0);
  await page.evaluate(() => {
    (document.querySelector('#fold-a') as HTMLElement).click();
    (document.querySelector('#fold-b') as HTMLElement).click(); // pressed before the first press's click plays
  });
  await page.waitForTimeout(150);
  const clicks = messages.filter((m) => m.includes('click, from <button#fold-'));
  // Both presses ask for their click; the second must not be taken for an answer by the first press's click
  // ("replaced by the sound this press caused"). Whether the second then plays depends on when its timer runs: under
  // 14 ms after the first it is a fast repeat of the same sound and dropped as any is, later it plays. Both are
  // right, and a busy machine (Firefox, three browsers at once) gives either, so the test accepts both.
  expect(clicks).toHaveLength(2);
  expect(clicks[0]).toBe('info: [soundfeel] played click, from <button#fold-a> "fold-a"');
  expect([
    'info: [soundfeel] played click, from <button#fold-b> "fold-b"',
    'info: [soundfeel] skipped click, from <button#fold-b> "fold-b": the same sound played a moment ago',
  ]).toContain(clicks[1]);
});

test('one press that plays a fold and changes a state: the state change answers it, no click (0.3.0 review 2)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const b = Object.assign(document.createElement('button'), { id: 'fold-and-state', textContent: 'x' });
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => {
      window.soundfeel.play('fold');
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
    };
    document.querySelector('#main')!.append(b);
  });
  await page.click('#fold-and-state');
  expect(await heard(page)).toEqual(['fold', 'toggle']);
});

test('a menu button whose role=dialog menu is removed as it closes: fold and click (0.3.0 review 2)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const b = Object.assign(document.createElement('button'), { id: 'menu-dialog', textContent: 'menu' });
    b.setAttribute('aria-expanded', 'false');
    b.onclick = () => {
      const open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open));
      if (open) {
        const m = Object.assign(document.createElement('div'), { id: 'the-menu', textContent: 'items' });
        m.setAttribute('role', 'dialog');
        document.querySelector('#main')!.append(m);
      } else document.querySelector('#the-menu')!.remove();
    };
    document.querySelector('#main')!.append(b);
  });
  await page.click('#menu-dialog');
  expect(await heard(page)).toEqual(['bloom']); // its lift is the same action, under 60 ms after
  await page.waitForTimeout(100);
  await page.click('#menu-dialog');
  expect(await heard(page)).toEqual(['fold', 'click']); // its falling lift is dropped the same way
});

test('a press plays what its element said when pressed, though the handler removes the attribute (0.3.0 review 3)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    for (const [id, press] of [['nav-tap', 'tap'], ['nav-fold', 'fold']]) {
      const a = Object.assign(document.createElement('a'), { id, href: '#', textContent: id });
      a.setAttribute('data-sound-press', press);
      a.onclick = () => {
        a.setAttribute('aria-current', 'page'); // a client-side router marking the current page's link
        a.removeAttribute('data-sound-press');
      };
      document.querySelector('#main')!.append(a);
    }
  });
  await page.click('#nav-tap');
  expect.soft(await heard(page), 'tap').toEqual(['tap']);
  await page.click('#nav-fold');
  expect.soft(await heard(page), 'fold').toEqual(['fold', 'click']);
});

test("an element's own data-sound-press plays its on version, whatever the site's tuning says about off, as in 0.2.0 (0.3.0 review 4)", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.soundfeel.init({ remember: false, tuning: { lift: { off: true } } });
    const b = Object.assign(document.createElement('button'), { id: 'press-lift', textContent: 'lift' });
    b.setAttribute('data-sound-press', 'lift');
    document.querySelector('#main')!.append(b);
  });
  await page.click('#text'); // the new instance's first gesture
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  await page.click('#press-lift');
  expect(await heard(page)).toEqual(['lift']);
});

test('a handler that calls init() again, or destroy() then init(), still has its press answered; destroy() alone silences it (0.3.0 review 4)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const add = (id: string, run: () => void, press?: string) => {
      const b = Object.assign(document.createElement('button'), { id, textContent: id, onclick: run });
      if (press) b.setAttribute('data-sound-press', press);
      document.querySelector('#main')!.append(b);
    };
    const again = () => window.soundfeel.init({ remember: false });
    add('reinit', again);
    add('reinit-tap', again, 'tap');
    add('destroy-init', () => {
      window.soundfeel.destroy();
      again();
    });
    add('destroy-only', () => window.soundfeel.destroy());
  });
  for (const [id, expected] of [['reinit', ['click']], ['reinit-tap', ['tap']], ['destroy-init', ['click']], ['destroy-only', []]] as const) {
    await page.click(`#${id}`);
    expect.soft(await heard(page), id).toEqual(expected);
    await page.waitForTimeout(100);
  }
});

test('a press no listener saw begin is decided as it bubbles, as in 0.2.0: init() in the handler starts sound with that press (0.3.0 review 5)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const add = (id: string, run: () => void, press?: string, where = '#main') => {
      const b = Object.assign(document.createElement('button'), { id, textContent: id, onclick: run });
      if (press) b.setAttribute('data-sound-press', press);
      document.querySelector(where)!.append(b);
    };
    const start = () => window.soundfeel.init({ remember: false });
    add('first-auto', start);
    add('first-tap', start, 'tap');
    // A preview panel the sound was first given, and a button outside it that widens it to the page.
    const preview = Object.assign(document.createElement('section'), { id: 'preview' });
    document.querySelector('#main')!.append(preview);
    add('widen', () => window.soundfeel.init({ remember: false, root: document }), 'tap');
    // A press silenced where it was pressed stays silent, though the handler lifts the silence: it was decided.
    const quiet = Object.assign(document.createElement('div'), { id: 'lifted' });
    quiet.setAttribute('data-sound-off', '');
    document.querySelector('#main')!.append(quiet);
    add('unsilence', () => quiet.removeAttribute('data-sound-off'), undefined, '#lifted');
  });
  for (const id of ['first-auto', 'first-tap']) {
    await page.evaluate(() => window.soundfeel.destroy()); // no instance: this press starts the first
    await page.click(`#${id}`);
    expect.soft(await heard(page), id).toEqual([id === 'first-tap' ? 'tap' : 'click']);
    await page.waitForTimeout(100);
  }
  await page.evaluate(() => window.soundfeel.init({ remember: false, root: document.querySelector('#preview')! }));
  await page.click('#widen');
  expect.soft(await heard(page), 'widen').toEqual(['tap']);
  await page.waitForTimeout(100);
  await page.evaluate(() => window.soundfeel.init({ remember: false }));
  await page.click('#text');
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  await page.click('#unsilence');
  expect.soft(await heard(page), 'unsilence').toEqual([]);
});

test('outcomes: a submit refused by validation plays error, not a click; an alert plays error; a status is silent', async ({ page }) => {
  await open(page);
  await page.click('#submit');
  expect(await heard(page)).toEqual(['error']);
  await page.evaluate(() => (document.querySelector('#status')!.textContent = 'Saved.'));
  expect(await heard(page)).toEqual([]);
  await page.evaluate(() => (document.querySelector('#alert')!.textContent = 'That did not work.'));
  expect(await heard(page)).toEqual(['error']);
});

test("a button whose own handler plays a sound does not also click", async ({ page }) => {
  await open(page);
  await page.click('#copy');
  expect(await heard(page)).toEqual(['copy']);
});

test('an attribute overrides the automatic choice, and data-sound-change on a status region makes it sound', async ({ page }) => {
  await open(page);
  await page.click('#override');
  expect(await heard(page)).toEqual(['discard']);
  await page.evaluate(() => document.querySelector('#status')!.setAttribute('data-sound-change', 'tap'));
  await page.evaluate(() => (document.querySelector('#status')!.textContent = 'Copied.'));
  expect(await heard(page)).toEqual(['tap']);
});

test('elements added later and a whole page swap sound without another call', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  await page.evaluate(() => {
    document.querySelector('#main')!.innerHTML =
      '<nav><a href="#n" id="new-link">new</a></nav><button id="new-button">new</button><label><input type="checkbox" id="new-check"> new</label>';
  });
  await page.hover('#new-link');
  expect(await heard(page)).toEqual(['detent']);
  await page.click('#new-button');
  expect(await heard(page)).toEqual(['click']);
  await page.click('#new-check');
  expect(await heard(page)).toEqual(['toggle']);
  expect(messages).toEqual([]);
});

test('auto: false leaves only the attributes', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.soundfeel.init({ auto: false, remember: false }));
  await page.click('#text'); // a new init needs a new first press
  await heard(page);
  await page.click('#save');
  await page.hover('#nav-a');
  await page.click('#check');
  expect(await heard(page)).toEqual([]);
  await page.click('#override');
  expect(await heard(page)).toEqual(['discard']);
});

test('the material changes what the mechanical sounds are made of', async ({ page }) => {
  await open(page);
  await page.click('#save');
  await page.waitForTimeout(150);
  const plastic = (await page.evaluate(() => window.__heard.splice(0)))[0].length;
  await page.evaluate(() => window.soundfeel.setMaterial('metal'));
  await page.click('#save');
  await page.waitForTimeout(150);
  const metal = (await page.evaluate(() => window.__heard.splice(0)))[0].length;
  expect(metal).toBeGreaterThan(plastic * 1.5); // metal rings on
  await expect(page.evaluate(() => window.soundfeel.setMaterial('stone' as never))).rejects.toThrow(/Not a material/);
});

test('tuning sets a sound once for the whole site, automatic mode included; an attribute on the element wins', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.soundfeel.init({ remember: false, tuning: { lift: { seconds: 0.5 }, detent: { ring: 2.5 } } }));
  await page.click('#text'); // a new init needs a new first press
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  await page.click('#summary');
  await page.waitForTimeout(150);
  const lengths = async () => (await page.evaluate(() => window.__heard.splice(0))).map((s) => s.length);
  expect(await lengths()).toEqual([24000]); // 0.5 s at 48 kHz, where the default lift is 15360
  await page.hover('#nav-a');
  await page.waitForTimeout(150);
  expect((await lengths())[0]).toBeGreaterThan(1500); // the detent rings longer than its usual 900 to 1100 samples
  await page.click('#summary-long');
  await page.waitForTimeout(150);
  expect(await lengths()).toEqual([28800]); // data-sound-seconds="0.6" on the element, over the site's 0.5
});

// ---- The first-release review: each of these failed before its fix. ----

test('a dialog silenced where it opens stays silent when it is removed (review 4)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const quiet = document.querySelector('[data-sound-off]')!;
    const modal = Object.assign(document.createElement('div'), { id: 'quiet-modal', textContent: 'Modal' });
    modal.setAttribute('role', 'dialog');
    quiet.append(modal);
  });
  expect(await heard(page)).toEqual([]);
  await page.evaluate(() => document.querySelector('#quiet-modal')!.remove());
  expect(await heard(page)).toEqual([]);
});

test('added elements are looked at, not the whole page again (review 5)', async ({ page }) => {
  await open(page);
  const scans = await page.evaluate(async () => {
    let n = 0;
    const all = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (this: Document, ...a: [string]) {
      n++;
      return all.apply(this, a);
    } as typeof all;
    for (let i = 0; i < 50; i++) document.body.append(document.createElement('p'));
    await new Promise((r) => setTimeout(r, 50));
    Document.prototype.querySelectorAll = all;
    return n;
  });
  expect(scans).toBe(0);
});

test('a wrapper with data-sound-press decides what the button inside it plays (review 6)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div data-sound-press="discard"><button id="wrapped">Delete</button></div>'));
  await page.click('#wrapped');
  expect(await heard(page)).toEqual(['discard']);
});

test('only what is inside the root counts, and a root that is a sound switch is marked (review 7)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div data-sound-press="discard"><section id="inner-root"><button id="inner">Go</button></section></div><button id="root-switch" data-sound-toggle>sound</button>');
    window.soundfeel.init({ remember: false, root: document.querySelector('#inner-root')! });
  });
  await page.click('#inner'); // the new init's first press: the click sounds once the context runs
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  await page.click('#inner');
  expect(await heard(page)).toEqual(['click']); // not the discard set outside the root
  await page.evaluate(() => window.soundfeel.init({ remember: false, root: document.querySelector('#root-switch')! }));
  expect(await page.getAttribute('#root-switch', 'aria-pressed')).toBe('true');
});

test('an alert that arrives inside a wrapper, text already in, is announced (review 8)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div><div role="alert">That did not work.</div></div>'));
  expect(await heard(page)).toEqual(['error']);
});

test('modifier attributes shape slider ticks and drag pickups too (review 10)', async ({ page }) => {
  await open(page);
  const tick = async () => {
    await page.focus('#coarse');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(150);
    return (await page.evaluate(() => window.__heard.splice(0)))[0].length;
  };
  const plain = await tick();
  await page.evaluate(() => document.querySelector('#coarse')!.setAttribute('data-sound-ring', '3'));
  expect(await tick()).toBeGreaterThan(plain * 1.5);
  const pickup = async (ring: string | null) => {
    await page.waitForTimeout(150);
    await page.evaluate((r) => {
      const el = Object.assign(document.createElement('div'), { draggable: true, textContent: 'drag' });
      if (r) el.setAttribute('data-sound-ring', r);
      document.querySelector('#main')!.append(el);
      el.dispatchEvent(new DragEvent('dragstart', { bubbles: true }));
    }, ring);
    await page.waitForTimeout(150);
    return (await page.evaluate(() => window.__heard.splice(0)))[0].length;
  };
  const lifted = await pickup(null);
  expect(await pickup('3')).toBeGreaterThan(lifted * 1.5);
});

test('debug: true logs each sound as played or skipped, with what asked and why', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  await page.evaluate(() => window.soundfeel.init({ remember: false, debug: true }));
  await page.click('#text'); // the new init's first press
  await page.waitForTimeout(100);
  await page.click('#save');
  await page.click('#copy'); // its handler plays copy: the automatic click is replaced
  await page.click('#quiet-button');
  await page.evaluate(() => window.soundfeel.setEnabled(false));
  await page.evaluate(() => window.soundfeel.play('tap'));
  await page.waitForTimeout(150);
  const log = messages.filter((m) => m.startsWith('info: [soundfeel]')).map((m) => m.slice('info: [soundfeel] '.length));
  expect(log).toEqual([
    'played click, from <button#save> "Save"',
    'played copy, from play()',
    'skipped click, from <button#copy> "Copy": replaced by the sound this press caused',
    'skipped click, from <button#quiet-button> "Quiet": silenced by data-sound-off',
    'skipped tap, from play(): sound is off',
  ]);
});

// ---- Review round 2: stale state and names ----

test('leaving the root and coming straight back to the same element sounds again (round 2, item 4)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.soundfeel.init({ remember: false, root: document.querySelector('header')! }));
  await page.click('#text'); // the new init's first press
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  await page.hover('#nav-a');
  expect(await heard(page)).toEqual(['detent']);
  await page.hover('#text'); // outside the root
  await page.hover('#nav-a');
  expect(await heard(page)).toEqual(['detent']);
});

test('a hover element removed and put back under the pointer sounds again', async ({ page }) => {
  await open(page);
  await page.hover('#nav-a');
  expect(await heard(page)).toEqual(['detent']);
  await page.evaluate(() => {
    const a = document.querySelector('#nav-a')!;
    const next = a.nextSibling;
    const parent = a.parentElement!;
    a.remove();
    parent.insertBefore(a, next);
  });
  await page.waitForTimeout(50);
  const box = (await page.locator('#nav-a').boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  expect(await heard(page)).toEqual(['detent']);
});

test('a dialog reused inside data-sound-off after a normal open and close stays silent (round 2, item 5)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const modal = Object.assign(document.createElement('div'), { textContent: 'Modal' });
    modal.setAttribute('role', 'dialog');
    (window as any).__modal = modal; // the page keeps the element and reuses it, as some frameworks do
    document.querySelector('#main')!.append(modal);
  });
  expect(await heard(page)).toEqual(['bloom']);
  await page.evaluate(() => (window as any).__modal.remove());
  expect(await heard(page)).toEqual(['fold']);
  await page.evaluate(() => document.querySelector('[data-sound-off]')!.append((window as any).__modal));
  expect(await heard(page)).toEqual([]);
  await page.evaluate(() => (window as any).__modal.remove());
  expect(await heard(page)).toEqual([]);
});

test('names are only names in the browser: play, attributes, tuning, init, setters and pads (round 2)', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  for (const n of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    const result = await page.evaluate((name) => {
      const s = window.soundfeel;
      const threw = (f: () => unknown) => {
        try {
          f();
          return 'no error';
        } catch (e) {
          return (e as Error).message.split(':')[0];
        }
      };
      s.play(name); // unknown: one warning, nothing played
      const b = Object.assign(document.createElement('button'), { textContent: 'x' });
      b.setAttribute('data-sound-press', name);
      document.querySelector('#main')!.append(b);
      b.click();
      b.remove();
      return {
        material: threw(() => s.init({ material: name as never })),
        setMaterial: threw(() => s.setMaterial(name as never)),
        setKey: threw(() => s.setKey(`C ${name}`)),
        pad: threw(() => s.pad({ chord: [name] })),
      };
    }, n);
    expect(result, n).toEqual({ material: 'Not a material', setMaterial: 'Not a material', setKey: 'Not a key', pad: 'Not a note name' });
  }
  // init() threw above, so start again; tuning keyed by these names is per name and nothing else.
  await page.evaluate(() => window.soundfeel.init({ remember: false, tuning: JSON.parse('{"__proto__": {"ring": 3}, "constructor": {"ring": 3}}') }));
  await page.click('#text');
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  await page.hover('#nav-a');
  expect(await heard(page)).toEqual(['detent']); // untouched by either entry
  await page.evaluate(() => {
    window.soundfeel.define('constructor', { about: 'x', level: 0.4, parts: [{ at: 0, contactMs: 0.3, g: 1, modes: [{ f: 1800, ms: 10, g: 1 }] }] });
    window.soundfeel.play('constructor');
  });
  const [own] = await page.evaluate(() => window.__heard.splice(0));
  expect(own.length).toBeGreaterThan(1200); // its tuning (ring 3) applied: 30 ms of ring, not the recipe's 10 ms (about 500 samples)
  // One warning per name: the play() and the attribute name the same unknown sound.
  expect(messages.filter((m) => m.includes('Unknown sound')).length).toBe(4);
});

// ---- Review round 3 ----

test('a dialog whose surroundings were silenced while it was open does not fold when removed (round 3, item 2)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<section id="holder"><div role="dialog" id="held">Modal</div></section>');
  });
  expect(await heard(page)).toEqual(['bloom']);
  await page.evaluate(() => document.querySelector('#holder')!.setAttribute('data-sound-off', ''));
  await page.evaluate(() => document.querySelector('#held')!.remove());
  expect(await heard(page)).toEqual([]);
  // Its own attribute still wins.
  await page.evaluate(() => {
    document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<section id="holder2"><div role="dialog" id="held2" data-sound-change="bloom">Modal</div></section>');
  });
  expect(await heard(page)).toEqual(['bloom']);
  await page.evaluate(() => document.querySelector('#holder2')!.setAttribute('data-sound-off', ''));
  await page.evaluate(() => document.querySelector('#held2')!.remove());
  expect(await heard(page)).toEqual(['fold']);
});

test('a <dialog open> added already open blooms, folds when removed, once each (round 3, item 3)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<dialog open id="native">Hello</dialog>'));
  expect(await heard(page)).toEqual(['bloom']);
  await page.evaluate(() => document.querySelector('#native')!.remove());
  expect(await heard(page)).toEqual(['fold']);
  // Added, then opened in the same task: one bloom, not two.
  await page.evaluate(() => {
    const d = Object.assign(document.createElement('dialog'), { id: 'native2', textContent: 'Hi' });
    document.querySelector('#main')!.append(d);
    d.show();
  });
  expect(await heard(page)).toEqual(['bloom']);
  await page.evaluate(() => (document.querySelector('#native2') as HTMLDialogElement).close());
  expect(await heard(page)).toEqual(['fold']);
  await page.evaluate(() => document.querySelector('#native2')!.remove()); // closed already: no second fold
  expect(await heard(page)).toEqual([]);
  // Its own data-sound-change is used.
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<dialog open data-sound-change="tap">Hi</dialog>'));
  expect(await heard(page)).toEqual(['tap']);
});

test('a polite region added with data-sound-change and its text in sounds once (round 3, item 4)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div><div role="status" data-sound-change="tap">Saved</div></div>'));
  expect(await heard(page)).toEqual(['tap']);
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div role="status">Saved</div>')); // unmarked: silent
  expect(await heard(page)).toEqual([]);
});

test('a root inside a nav does not make its links navigation (round 3, item 5)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<nav><section id="nav-root"><a href="#h" id="inner-link">Home</a><nav><a href="#i" id="own-nav-link">Own</a></nav></section></nav>');
    window.soundfeel.init({ remember: false, root: document.querySelector('#nav-root')! });
  });
  await page.click('#text'); // the new init's first press
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  await page.hover('#inner-link');
  expect(await heard(page)).toEqual([]); // its nav is outside the root
  await page.hover('#own-nav-link');
  expect(await heard(page)).toEqual(['detent']); // a nav inside the root counts
});

test('a heading that is itself a link does not hover-sound; a link inside a heading does (round 4)', async ({ page }) => {
  await open(page);
  await page.evaluate(() =>
    document.querySelector('#main')!.insertAdjacentHTML(
      'beforeend',
      '<h2 id="h-link" role="link" tabindex="0">Title</h2><h2><a id="in-h" href="#x">Linked title</a></h2>',
    ),
  );
  await page.hover('#h-link');
  expect(await heard(page)).toEqual([]);
  await page.hover('#in-h');
  expect(await heard(page)).toEqual(['detent']);
});

// ---- 0.2.0: found by integrating the library into a site with a client-side router ----

test('a route announcer (a visually hidden assertive region) is silent; a visible alert still plays error', async ({ page }) => {
  await open(page);
  // The shapes routers use: Astro's div (by class), Next's role=alert paragraph, and an unnamed screen-reader-only
  // region. Each is announced to screen readers only, and is not an alert on the page.
  await page.evaluate(() => {
    const hidden = 'position:absolute;left:0;top:0;clip:rect(0 0 0 0);clip-path:inset(50%);overflow:hidden;white-space:nowrap;width:1px;height:1px';
    document.querySelector('#main')!.insertAdjacentHTML(
      'beforeend',
      `<div class="astro-route-announcer" aria-live="assertive" aria-atomic="true" style="${hidden}"></div>` +
        `<next-route-announcer><p id="__next-route-announcer__" role="alert" aria-live="assertive" style="${hidden}"></p></next-route-announcer>` +
        `<div id="sr-only" aria-live="assertive" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)"></div>`,
    );
  });
  await page.waitForTimeout(50);
  for (const sel of ['.astro-route-announcer', '#__next-route-announcer__', '#sr-only']) {
    await page.evaluate((s) => (document.querySelector(s)!.textContent = 'Page two'), sel);
    expect(await heard(page), sel).toEqual([]);
  }
  await page.evaluate(() => (document.querySelector('#alert')!.textContent = 'That did not work.'));
  expect(await heard(page)).toEqual(['error']);
});

test('a page change drawing a link under a still mouse does not hover-sound until the mouse moves', async ({ page }) => {
  await open(page);
  await page.mouse.move(500, 900);
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  // A client-side page change: the content is replaced, and a navigation link now lies under the pointer.
  await page.evaluate(() => {
    document.querySelector('#main')!.innerHTML =
      '<nav><a href="#n" id="under" style="position:absolute;left:0;top:0;width:1000px;height:2000px">new page</a></nav>';
  });
  await page.waitForTimeout(300);
  expect(await heard(page)).toEqual([]);
  await page.mouse.move(503, 902); // the visitor moves: now it is a hover
  expect(await heard(page)).toEqual(['detent']);
});

test('a dialog present but hidden when it arrives does not bloom; a visible one does', async ({ page }) => {
  await open(page);
  await page.evaluate(() =>
    document.querySelector('#main')!.insertAdjacentHTML(
      'beforeend',
      '<div role="dialog" id="lb1" style="opacity:0;pointer-events:none">Lightbox</div>' +
        '<div role="dialog" id="lb2" style="visibility:hidden">Lightbox</div>' +
        '<div role="dialog" id="lb3" aria-hidden="true">Lightbox</div>' +
        '<div aria-hidden="true"><div role="dialog" id="lb4">Lightbox</div></div>',
    ),
  );
  expect(await heard(page)).toEqual([]);
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div role="dialog" id="shown">Hello</div>'));
  expect(await heard(page)).toEqual(['bloom']);
});

test('one press that turns one switch on and another off sounds the one pressed', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  await page.evaluate(() => window.soundfeel.init({ remember: false, debug: true }));
  await page.click('#text');
  await page.waitForTimeout(100);
  // Two switches in a group: pressing the second turns it on and the first (earlier in the page) off.
  await page.evaluate(() => {
    document.querySelector('#main')!.insertAdjacentHTML(
      'afterbegin',
      '<button role="switch" aria-checked="true" id="sw-a">A</button><button role="switch" aria-checked="false" id="sw-b">B</button>',
    );
    // Like a framework re-rendering the group: every switch is updated, in page order.
    const all = ['#sw-a', '#sw-b'].map((s) => document.querySelector(s)!);
    for (const me of all) me.addEventListener('click', () => all.forEach((x) => x.setAttribute('aria-checked', String(x === me))));
  });
  await page.waitForTimeout(50);
  messages.splice(0);
  await page.click('#sw-b');
  await page.waitForTimeout(150);
  const played = messages.filter((m) => m.startsWith('info: [soundfeel] played'));
  expect(played).toEqual(['info: [soundfeel] played toggle, from <button#sw-b> "B"']);
});

test('the same sound at two notes at once plays both; at one note twice, once', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.soundfeel.play('tine', { note: 1 });
    window.soundfeel.play('tine', { note: 3 });
    window.soundfeel.play('tine', { note: 5 });
  });
  expect(await heard(page)).toHaveLength(3);
  await page.evaluate(() => {
    window.soundfeel.play('tine', { note: 1 });
    window.soundfeel.play('tine', { note: 1 });
  });
  expect(await heard(page)).toHaveLength(1);
});

test('repeats are judged on the options as played: rounded notes, the default note, and a chord over a note (round 4)', async ({ page }) => {
  const messages: string[] = [];
  await open(page, messages);
  await page.evaluate(() => {
    window.soundfeel.play('tine', { note: 1.1 });
    window.soundfeel.play('tine', { note: 1.2 }); // both degree 1
  });
  expect(await heard(page)).toHaveLength(1);
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    window.soundfeel.play('tine');
    window.soundfeel.play('tine', { note: 1 }); // the default note is 1
  });
  expect(await heard(page)).toHaveLength(1);
  // A bad chord is warned about, not thrown out of play().
  const threw = await page.evaluate(() => {
    try {
      window.soundfeel.play('bloom', { chord: [Symbol('x')] as unknown as string[] });
      window.soundfeel.play('bloom', { chord: new Array(1e6).fill('C4') });
      return false;
    } catch {
      return true;
    }
  });
  expect(threw).toBe(false);
  expect(messages.filter((m) => m.startsWith('warning: [soundfeel] play("bloom")'))).toHaveLength(2);
});

test('what counts as shown: alerts and dialogs without a box of their own, or hidden in the ways pages hide things (round 4)', async ({ page }) => {
  await open(page);
  const cases: [string, string, boolean][] = [
    ['plain', '<div role="alert" id="x"></div>', true],
    ['display: contents', '<div role="alert" id="x" style="display:contents"></div>', true],
    ['zero-height, overflow visible', '<div role="alert" id="x" style="height:0"></div>', true],
    ['inside zero-size parent, overflow visible', '<div style="width:0;height:0"><div role="alert" id="x" style="width:300px"></div></div>', true],
    ['content-visibility: hidden above', '<div style="content-visibility:hidden"><div role="alert" id="x"></div></div>', false],
    ['off-screen left', '<div role="alert" id="x" style="position:absolute;left:-10000px;width:300px"></div>', false],
    ['clip rect', '<div role="alert" id="x" style="position:absolute;clip:rect(1px,1px,1px,1px);width:300px"></div>', false],
    ['clip-path inset(50%)', '<div role="alert" id="x" style="clip-path:inset(50%);width:300px"></div>', false],
    ['one pixel, overflow hidden', '<div role="alert" id="x" style="width:1px;height:1px;overflow:hidden"></div>', false],
    ['in a closed details', '<details><summary>s</summary><div role="alert" id="x"></div></details>', false],
    ['in a closed popover', '<div popover><div role="alert" id="x"></div></div>', false],
    ['in a closed dialog', '<dialog><div role="alert" id="x"></div></dialog>', false],
    ['visibility: hidden', '<div role="alert" id="x" style="visibility:hidden"></div>', false],
    ['opacity 0 above', '<div style="opacity:0"><div role="alert" id="x"></div></div>', false],
    // Round 5: nested boxless elements (this recursed forever), and wrappers that hide what is in them.
    ['display: contents, two deep', '<div style="display:contents"><div role="alert" id="x" style="display:contents"></div></div>', true],
    ['display: contents, three deep', '<div style="display:contents"><div style="display:contents"><div role="alert" id="x" style="display:contents"></div></div></div>', true],
    ['clip-path inset(50%) on a wrapper', '<div style="clip-path:inset(50%)"><div role="alert" id="x" style="width:300px"></div></div>', false],
    ['clip rect on a wrapper', '<div style="position:absolute;clip:rect(0 0 0 0)"><div role="alert" id="x" style="width:300px"></div></div>', false],
    ['one-pixel overflow-hidden wrapper', '<div style="position:absolute;width:1px;height:1px;overflow:hidden"><div role="alert" id="x" style="width:300px"></div></div>', false],
    ['zero-size wrapper, overflow visible', '<div style="width:0;height:0;overflow:visible"><div role="alert" id="x" style="width:300px"></div></div>', true],
    ['wrapper placed off the page', '<div style="position:absolute;left:-10000px;top:0"><div role="alert" id="x" style="width:300px"></div></div>', false],
    ['wrapper at opacity 0, two up', '<div style="opacity:0"><div><div role="alert" id="x"></div></div></div>', false],
  ];
  for (const [label, html, sounds] of cases) {
    await page.evaluate((h) => {
      document.querySelector('#host')?.remove();
      document.querySelector('#main')!.insertAdjacentHTML('beforeend', `<div id="host">${h}</div>`);
    }, html);
    await page.waitForTimeout(50);
    await page.evaluate(() => window.__heard.splice(0));
    await page.evaluate(() => (document.querySelector('#x')!.textContent = 'That did not work.'));
    expect(await heard(page), label).toEqual(sounds ? ['error'] : []);
    await page.waitForTimeout(150);
  }
  // Round 6: an element with no box of its own is judged by its content, walking down: hidden content is not shown.
  // Each arrives with its content in, as an alert (announced on arrival) and as a dialog.
  const content: [string, string, boolean][] = [
    ['contents, opacity 0 child', '<div style="opacity:0">Hidden</div>', false],
    ['contents, visibility hidden child', '<div style="visibility:hidden">Hidden</div>', false],
    ['contents, display none child', '<div style="display:none">Hidden</div>', false],
    ['contents, clipped child', '<div style="clip-path:inset(50%)">Hidden</div>', false],
    ['contents, one hidden and one shown child', '<div style="opacity:0">Hidden</div><div>Shown</div>', true],
    ['contents two deep, ending in a hidden child', '<div style="display:contents"><div style="opacity:0">Hidden</div></div>', false],
  ];
  for (const [role, name] of [['alert', 'error'], ['dialog', 'bloom']]) {
    for (const [label, inner, sounds] of content) {
      await page.evaluate(() => document.querySelector('#host')?.remove()); // a dialog removed folds: not counted
      await page.waitForTimeout(100);
      await page.evaluate(() => window.__heard.splice(0));
      await page.evaluate(([r, h]) => {
        document.querySelector('#main')!.insertAdjacentHTML('beforeend', `<div id="host"><div role="${r}" style="display:contents">${h}</div></div>`);
      }, [role, inner]);
      expect(await heard(page), `${role}: ${label}`).toEqual(sounds ? [name] : []);
    }
  }
  await page.evaluate(() => document.querySelector('#host')?.remove());
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__heard.splice(0));
  // The same rule for a dialog arriving: one with no box of its own blooms by its content; one in a visually
  // hidden wrapper does not.
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div style="clip-path:inset(50%)"><div role="dialog">Hidden</div></div>'));
  expect(await heard(page)).toEqual([]);
  await page.evaluate(() => document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div role="dialog" style="display:contents"><p>Hello</p></div>'));
  expect(await heard(page)).toEqual(['bloom']);
  // One element that throws while the batch is answered does not lose the rest of it.
  await page.evaluate(() => {
    const bad = document.createElement('div');
    Object.defineProperty(bad, 'matches', { value: () => { throw new Error('a page bug'); } });
    document.querySelector('#main')!.append(bad);
    document.querySelector('#main')!.insertAdjacentHTML('beforeend', '<div role="alert">Still heard</div>');
  });
  expect(await heard(page)).toEqual(['error']);
});

// The visibility rule, row by row (the table in AGENTS.md), each row as an alert announced as it arrives and as a
// dialog arriving, looking up (wrappers around it) and down (inside a boxless one). Round 7.
test('the visibility rule, every row, up and down, for alerts and dialogs', async ({ page }) => {
  await open(page);
  const R = (inner: string, style = '') => `<div role="ROLE"${style ? ` style="${style}"` : ''}>${inner}</div>`;
  const C = (inner: string, style = '') => R(inner, `display:contents${style ? `;${style}` : ''}`);
  const W = (style: string, inner: string, attrs = '') => `<div${style ? ` style="${style}"` : ''}${attrs ? ` ${attrs}` : ''}>${inner}</div>`;
  const rows: [string, string, boolean][] = [
    ['plain', R('Text'), true],
    // Looking up: a wrapper around the element.
    ['up: display none', W('display:none', R('Text')), false],
    ['up: opacity 0', W('opacity:0', R('Text')), false],
    ['up: content-visibility hidden', W('content-visibility:hidden', R('Text')), false],
    ['up: clip-path inset(50%)', W('clip-path:inset(50%)', R('Text', 'width:300px')), false],
    ['up: clip rect', W('position:absolute;clip:rect(0 0 0 0)', R('Text', 'width:300px')), false],
    ['up: 1 px, overflow hidden', W('position:absolute;width:1px;height:1px;overflow:hidden', R('Text', 'width:300px')), false],
    ['up: aria-hidden', W('', R('Text'), 'aria-hidden="true"'), false],
    ['up: inert', W('', R('Text'), 'inert'), false],
    ['up: closed details', `<details><summary>s</summary>${R('Text')}</details>`, false],
    ['up: placed off the page', W('position:absolute;left:-10000px;top:0', R('Text', 'width:300px')), false],
    ['self: placed off the page, an overflowing child on the page', R('<div style="position:relative;left:600px;width:200px">Text</div>', 'position:absolute;left:-400px;top:0;width:300px'), true],
    ['up: visibility hidden, inherited', W('visibility:hidden', R('Text')), false],
    ['up: visibility hidden, overridden on the element', W('visibility:hidden', R('Text', 'visibility:visible')), true],
    ['self: visibility hidden', R('Text', 'visibility:hidden'), false],
    ['self: visibility hidden, a visible child', R('<span style="visibility:visible">Text</span>', 'visibility:hidden'), true],
    // Looking down: a boxless element judged by what is in it.
    ['down: text', C('Text'), true],
    ['down: a plain child', C('<div>Text</div>'), true],
    ['down: display none child', C('<div style="display:none">Text</div>'), false],
    ['down: opacity 0 child', C('<div style="opacity:0">Text</div>'), false],
    ['down: content-visibility hidden child', C('<div style="content-visibility:hidden">Text</div>'), false],
    ['down: clip-path child', C('<div style="clip-path:inset(50%)">Text</div>'), false],
    ['down: clip rect child', C('<div style="position:absolute;clip:rect(0 0 0 0)">Text</div>'), false],
    ['down: 1 px overflow-hidden child', C('<div style="width:1px;height:1px;overflow:hidden">Text</div>'), false],
    ['down: aria-hidden child', C('<div aria-hidden="true">Text</div>'), false],
    ['down: inert child', C('<div inert>Text</div>'), false],
    ['down: child placed off the page', C('<div style="position:absolute;left:-10000px">Text</div>'), false],
    ['down: visibility hidden child', C('<div style="visibility:hidden">Text</div>'), false],
    ['down: visibility hidden child, a visible grandchild', C('<div style="visibility:hidden"><span style="visibility:visible">Text</span></div>'), true],
    ['down: itself visibility hidden, text', C('Text', 'visibility:hidden'), false],
    ['down: itself visibility hidden, a visible child', C('<span style="visibility:visible">Text</span>', 'visibility:hidden'), true],
    ['down: two deep, ending in a hidden child', C(C('<div style="opacity:0">Text</div>').replace('role="ROLE" ', '')), false],
  ];
  for (const [role, name] of [['alert', 'error'], ['dialog', 'bloom']]) {
    for (const [label, html, sounds] of rows) {
      await page.evaluate(() => document.querySelector('#host')?.remove()); // a dialog removed folds: not counted
      await page.waitForTimeout(100);
      await page.evaluate(() => window.__heard.splice(0));
      await page.evaluate((h) => document.querySelector('#main')!.insertAdjacentHTML('beforeend', `<div id="host">${h}</div>`), html.replace(/ROLE/g, role));
      expect(await heard(page), `${role}, ${label}`).toEqual(sounds ? [name] : []);
    }
  }
});
