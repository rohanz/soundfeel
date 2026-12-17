import { defineConfig, devices } from '@playwright/test';

// Browser tests of the wiring against the built file. `npm run e2e` (it builds first) runs Chromium;
// `npm run e2e:all` adds Firefox and WebKit.
// Firefox and WebKit run from the builds Playwright installed, or from FIREFOX_PATH / WEBKIT_PATH when set: on the
// owner's machine the cached builds are a little older than this Playwright expects, and work (see AGENTS.md).
const at = (path: string | undefined) => (path ? { launchOptions: { executablePath: path } } : {});

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:4174' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], ...at(process.env.FIREFOX_PATH) } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], ...at(process.env.WEBKIT_PATH) } },
  ],
  webServer: { command: 'PORT=4174 node scripts/serve.mjs', url: 'http://localhost:4174/e2e/fixture.html', reuseExistingServer: false },
});
