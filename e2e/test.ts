// The browser tests' `test` and `expect`: Playwright's, plus one option for checking that nothing depends on the
// machine's audio output rate. Every AudioContext a page makes runs at the default output's rate (48 kHz or
// 44.1 kHz, depending on the device), and the tests must pass at either. To try a rate without changing devices:
//   AUDIO_RATE=48000 npx playwright test --project=chromium
// which makes every AudioContext in the tests run at that rate (the library never asks for one: production code
// takes the device's).
import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

const RATE = Number(process.env.AUDIO_RATE) || 0;

export const test = base.extend({
  context: async ({ context }, use) => {
    if (RATE)
      await context.addInitScript((rate) => {
        const Native = window.AudioContext;
        if (!Native) return;
        window.AudioContext = class extends Native {
          constructor(options?: AudioContextOptions) {
            super({ ...options, sampleRate: rate });
          }
        };
      }, RATE);
    await use(context);
  },
});
