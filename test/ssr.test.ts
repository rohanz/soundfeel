// Runs in Node, where there is no window: importing and calling must be harmless, for server rendering.
import { expect, it } from 'vitest';

it('imports and runs on a server without touching browser globals', async () => {
  expect(typeof window).toBe('undefined');
  const lib = await import('../src/index');
  expect(() => {
    lib.init({ key: 'D minor' });
    lib.play('detent');
    lib.setEnabled(true);
    lib.setLevel(0.5);
    lib.pad().stop();
    lib.destroy();
  }).not.toThrow();
  expect(lib.isEnabled()).toBe(false);
});
