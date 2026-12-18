// More materials. Each remakes every struck sound (core and catalogue) the way the core's wood, metal and glass do:
// see src/materials.ts for what each number means. Tuned sounds keep their pitch; `level` is the trim that brings
// the material to the default's average A-weighted loudness (`npm run measure` prints it).
import type { Physics } from '../materials';

// One entry per material: its name (the key), what it sounds like in one line and the batch it arrived in (for the
// docs and the demo), and its physics. Renaming a material is changing its key here, then running
// `npm run options-table` (the docs' lists of materials are generated from this) and `npx tsx scripts/fingerprints.ts`.
const MATERIALS: Record<string, { about: string; batch: number; physics: Physics }> = {
  // Rubber: soft and dead. A long, giving contact (dull), almost no ring, the highs gone at once, a little low rub.
  rubber: {
    about: 'soft and dead: a long, giving contact, almost no ring',
    batch: 1,
    physics: { ring: 0.35, slope: 1.4, spread: 0.95, contact: 3.5, noise: 0.6, noiseHz: 0.5, level: 1.3 },
  },
  // Ceramic: hard and brittle. The shortest contact (a sharp clink), a moderate ring between plastic's and glass's,
  // upper modes a little stretched, and a gritty, bright rub.
  ceramic: {
    about: 'hard and brittle: a sharp clink, a ring between plastic and glass',
    batch: 1,
    physics: { ring: 1.2, slope: 0.5, spread: 1.04, contact: 0.5, noise: 0.6, noiseHz: 1.8, level: 1.09 },
  },

  // Batch 2 (2026-12-18), approved the same day. Each was measured against the six above by the mean `distance` over the
  // struck core sounds (scripts/spectrum.ts) and kept only if at least 5.7 from every one, the closest approved
  // pair (plastic and ceramic). Felt was tried (very soft, long contact) and dropped: 4.7 from rubber.
  // Paper: almost no ring, the strike mostly a crisp, bright rustle of the sheet.
  paper: {
    about: 'a crisp, bright rustle of the sheet with almost no ring',
    batch: 2,
    physics: { ring: 0.25, slope: 1.2, spread: 1.0, contact: 1.5, noise: 2.5, noiseHz: 1.4, level: 1.16 },
  },
  // Stone: the hardest contact of all, a short, dead clack with spread-out (inharmonic) upper modes.
  stone: {
    about: 'the hardest contact: a short, dead clack',
    batch: 2,
    physics: { ring: 0.45, slope: 0.7, spread: 1.2, contact: 0.35, noise: 1.0, noiseHz: 1.0, level: 1.4 },
  },
  // Brass: rings nearly as long as metal but warmer: a softer contact and modes drawn closer (more harmonic).
  brass: {
    about: 'rings nearly as long as metal, but warmer and rounder',
    batch: 2,
    physics: { ring: 2.6, slope: 0.25, spread: 0.98, contact: 1.2, noise: 0.3, noiseHz: 0.9, level: 0.8 },
  },
  // Terracotta (an unglazed pot): hollow and earthy. Rings as long as plastic, but the second darkest of all (only
  // rubber is darker), with its upper modes drawn closest together of any material. First drafted as "bamboo";
  // then "clay"; the owner chose terracotta on 2026-12-18, since it sounds like a fired pot, not wood, and
  // "clay" sat too close to ceramic.
  terracotta: {
    about: 'hollow and earthy, like an unglazed pot: a dark knock with a moderate ring',
    batch: 2,
    physics: { ring: 1.0, slope: 0.5, spread: 0.72, contact: 1.4, noise: 0.9, noiseHz: 0.6, level: 1.16 },
  },
};

/** The catalogue's materials' physics, by name (as the core's addMaterial takes them). */
export const moreMaterials: Record<string, Physics> = Object.fromEntries(Object.entries(MATERIALS).map(([n, m]) => [n, m.physics]));

/** What each catalogue material sounds like, in one line, and the batch it arrived in (for the docs and the demo). */
export const materialNotes: Record<string, { about: string; batch: number }> = Object.fromEntries(
  Object.entries(MATERIALS).map(([n, m]) => [n, { about: m.about, batch: m.batch }]),
);
