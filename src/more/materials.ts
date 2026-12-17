// More materials. Each remakes every struck sound (core and catalogue) the way the core's wood, metal and glass do:
// see src/materials.ts for what each number means. Tuned sounds keep their pitch; `level` is the trim that brings
// the material to the default's average A-weighted loudness (`npm run measure` prints it).
import type { Physics } from '../materials';

export const moreMaterials: Record<string, Physics> = {
  // Rubber: soft and dead. A long, giving contact (dull), almost no ring, the highs gone at once, a little low rub.
  rubber: { ring: 0.35, slope: 1.4, spread: 0.95, contact: 3.5, noise: 0.6, noiseHz: 0.5, level: 1.3 },
  // Ceramic: hard and brittle. The shortest contact (a sharp clink), a moderate ring between plastic's and glass's,
  // upper modes a little stretched, and a gritty, bright rub.
  ceramic: { ring: 1.2, slope: 0.5, spread: 1.04, contact: 0.5, noise: 0.6, noiseHz: 1.8, level: 1.09 },

  // Batch 2 (2026-12-18), approved the same day. Each was measured against the six above by the mean `distance` over the
  // struck core sounds (scripts/spectrum.ts) and kept only if at least 5.7 from every one, the closest approved
  // pair (plastic and ceramic). Felt was tried (very soft, long contact) and dropped: 4.7 from rubber.
  // Paper: almost no ring, the strike mostly a crisp, bright rustle of the sheet.
  paper: { ring: 0.25, slope: 1.2, spread: 1.0, contact: 1.5, noise: 2.5, noiseHz: 1.4, level: 1.16 },
  // Stone: the hardest contact of all, a short, dead clack with spread-out (inharmonic) upper modes.
  stone: { ring: 0.45, slope: 0.7, spread: 1.2, contact: 0.35, noise: 1.0, noiseHz: 1.0, level: 1.4 },
  // Brass: rings nearly as long as metal but warmer: a softer contact and modes drawn closer (more harmonic).
  brass: { ring: 2.6, slope: 0.25, spread: 0.98, contact: 1.2, noise: 0.3, noiseHz: 0.9, level: 0.8 },
  // Clay (an unglazed pot): hollow and earthy. Rings as long as plastic, but the second darkest of all (only
  // rubber is darker), with its upper modes drawn closest together of any material. First drafted as "bamboo";
  // renamed 2026-12-18, since it sounds more like a clay pot than like wood.
  clay: { ring: 1.0, slope: 0.5, spread: 0.72, contact: 1.4, noise: 0.9, noiseHz: 0.6, level: 1.16 },
};

/** What each catalogue material sounds like, in one line, and the batch it arrived in (for the docs and the demo). */
export const materialNotes: Record<string, { about: string; batch: number }> = {
  rubber: { about: 'soft and dead: a long, giving contact, almost no ring', batch: 1 },
  ceramic: { about: 'hard and brittle: a sharp clink, a ring between plastic and glass', batch: 1 },
  paper: { about: 'a crisp, bright rustle of the sheet with almost no ring', batch: 2 },
  stone: { about: 'the hardest contact: a short, dead clack', batch: 2 },
  brass: { about: 'rings nearly as long as metal, but warmer and rounder', batch: 2 },
  clay: { about: 'hollow and earthy, like an unglazed pot: a dark knock with a moderate ring', batch: 2 },
};
