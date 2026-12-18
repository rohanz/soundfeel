// soundfeel/more: the extended catalogue. Importing it adds every sound and material below to the core, so
// play('latch'), attributes, tuning, materials, the debug log and the limits all work for them as for the core.
// Automatic mode never uses them: it keeps to the core 23.
//
// Organised in families (FAMILIES in kit.ts): pick a family, then a sound. Each sound is one entry in its family's
// file, so dropping one is deleting that entry. Each entry records the batch it arrived in; `approved` lists the
// sounds the owner has listened to and kept, each fingerprinted in test/more-fingerprints.json (all of them, today).
import { k, FAMILIES, registerAll, type Entry, type Family } from './kit';
import { materialNotes, moreMaterials } from './materials';
import { objects } from './objects';
import { instruments } from './instruments';
import { percussion } from './percussion';
import { textures } from './textures';
import { nature } from './nature';
import { toys } from './toys';
import { game } from './game';
import { messages } from './messages';
import { navigation } from './navigation';
import { input } from './input';
import { media } from './media';
import { system } from './system';
import { timers } from './timers';
import { motifs } from './motifs';
import { sequences } from './sequences';
import { swells } from './swells';
import { pads } from './pads';

const byFamily: Record<Family, Record<string, Entry>> = {
  objects, instruments, percussion, textures, nature, toys, game, messages, navigation, input, media, system, timers, motifs, sequences, swells, pads,
};
/** The catalogue, by family in FAMILIES order: for each sound, what it is (`about`), what it is for (`use`), its batch. */
export const catalogue = Object.fromEntries(FAMILIES.map((f) => [f, byFamily[f]])) as Record<Family, Record<string, Entry>>;
/** The catalogue's materials. */
export const catalogueMaterials = Object.keys(moreMaterials);
/**
 * The batches the owner has listened to and kept. Batch 1 approved 2026-12-18 with no changes; batches 2 to 4 the
 * same day, with no changes but a new name for one material (drafted as bamboo, now terracotta). A later batch stays out
 * of here, and out of test/more-fingerprints.json, until it is approved.
 */
const APPROVED_THROUGH = 4;
/** The sounds and materials the owner has approved (every one is fingerprinted). */
export const approved: string[] = [
  ...Object.values(catalogue).flatMap((f) => Object.entries(f).filter(([, d]) => d.batch <= APPROVED_THROUGH).map(([n]) => n)),
  ...Object.entries(materialNotes).filter(([, m]) => m.batch <= APPROVED_THROUGH).map(([n]) => n),
];

for (const family of Object.values(catalogue)) registerAll(family);
for (const [name, physics] of Object.entries(moreMaterials)) if (!k.allMaterials().includes(name)) k.addMaterial(name, physics); // as families/materials.ts

/** Every built-in sound once the catalogue is imported, core first: name to definition. */
export const allSounds: Record<string, Entry | (typeof k.sounds)[keyof typeof k.sounds]> = { ...k.sounds, ...Object.assign({}, ...Object.values(catalogue)) };

export { FAMILIES, materialNotes };
export type { Entry, Family };
