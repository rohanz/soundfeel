// The public API. Browser functions (init, play, ...) live in page.ts; the
// pure functions (renderSound, the key helpers) touch no browser globals.
export { init, play, setEnabled, isEnabled, setLevel, setKey, setMaterial, pad, destroy } from './page';
export type { InitOptions, PadOptions, PadHandle } from './page';
export { sounds, define, recipeOf, renderSound } from './sounds';
export type { PlayOptions, SoundName, Family } from './sounds';
export { keyNote, keyChord, noteHz } from './music';
export { materials } from './materials';
export type { Material, MaterialName } from './materials';
export type { Key } from './music';
export type { Recipe, Part, Mode, Noise, Feel } from './strike';
/** For soundfeel/more only: not an API for sites, and it may change in any version. */
export { internals } from './kit';
