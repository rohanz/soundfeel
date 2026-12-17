// What the extended catalogue (src/more, published as soundfeel/more) needs from the core, in one object.
//
// The catalogue is a separate file in dist that imports the core at runtime (see tsup.config.ts), so the two share
// one instance: one registry of sounds and materials, one engine. It cannot import these modules directly, or it
// would carry its own copies, with registries nobody reads. Exported from the core as `internals`: not an API for
// sites, and it may change in any version (the catalogue ships in the same package, so it always matches).
// Everything here is already in the core bundle; the object itself costs a few bytes.
import { addMaterial, allMaterials } from './materials';
import { chordIn, noteHz, noteIn, playable, playableChord } from './music';
import { recipes } from './recipes';
import { catalogued, CHIME_LOW, CHORD_LOW, GLIDE_LOW, guard, levelOf, mechanical, mix, PAD_LOW, register, registered, scaleBy, sounds, TINE_LOW } from './sounds';
import { DEFAULT_FEEL, render, seeded } from './strike';
import { renderBell, renderBloom, renderFold, renderGlide, renderTinkle } from './tones';

/**
 * Not part of the public API: what the extended catalogue (soundfeel/more) uses from the core. It may change in any
 * version, patch releases included, without notice. Do not use it in a site; use the exported functions instead.
 */
export const internals = {
  register,
  registered,
  catalogued,
  guard,
  addMaterial,
  allMaterials,
  mechanical,
  render,
  seeded,
  noteIn,
  chordIn,
  noteHz,
  playable,
  playableChord,
  mix,
  scaleBy,
  levelOf,
  renderTinkle,
  renderBell,
  renderGlide,
  renderFold,
  renderBloom,
  sounds,
  recipes,
  DEFAULT_FEEL,
  registers: { TINE_LOW, CHIME_LOW, GLIDE_LOW, CHORD_LOW, PAD_LOW },
};
export type Internals = typeof internals;
