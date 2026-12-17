import { defineConfig } from 'vitest/config';

// Unit tests only; e2e/ holds the Playwright browser tests (npm run e2e).
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
