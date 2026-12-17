// A site that defines a sound under a catalogue name before importing the catalogue (a dynamic import later): play()
// keeps the site's sound, and says so once, while the catalogue's own exports still describe the catalogue's sound.
// A file of its own, so the core starts without the catalogue.
import { describe, expect, it, vi } from 'vitest';
import { define, recipeOf, renderSound } from '../src/index';

describe('a site sound defined under a catalogue name before the catalogue is imported', () => {
  it("keeps the site's sound for play(), and the catalogue's exports describe the catalogue's", async () => {
    const { recipe } = recipeOf('knock')!;
    define('pluck', { ...recipe, about: 'my pluck' });
    const mine = renderSound('pluck', {}, { seed: 2 });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { catalogue, allSounds } = await import('../src/more/index');
    expect(warn.mock.calls.some(([m]) => String(m).includes('"pluck" is defined by the site'))).toBe(true);
    warn.mockRestore();
    expect(Array.from(renderSound('pluck', {}, { seed: 2 }))).toEqual(Array.from(mine));
    for (const def of [catalogue.instruments.pluck, allSounds.pluck]) {
      expect(def.family).toBe('instruments');
      expect((def as { batch?: number }).batch).toBe(1);
      expect(def.about).toMatch(/^pluck/);
    }
  });
});
