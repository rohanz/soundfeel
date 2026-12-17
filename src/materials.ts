// Materials: what every mechanical sound is made of. Pure.
//
// A material does not filter or pitch-shift the output. It changes the recipe
// itself, the way the same part would differ if it were made of something else:
// - ring: how long the resonances last. Metal and glass lose little energy per
//   cycle and ring on; wood loses a lot and stops almost at once.
// - slope: how much faster the high resonances die than the low ones. Wood
//   damps its highs hard (a dull thud); metal barely does (it stays bright).
// - spread: how the resonances are spaced above each contact's lowest one, as
//   an exponent on their ratio. Stiff, thin metal and glass push the upper
//   modes further apart (more bell-like, less "woody"); wood packs them closer.
// - contact: how long the contact lasts. Hard surfaces make shorter, brighter
//   contacts; wood gives a little.
// - noise / noiseHz: how much rub or rattle there is in the contact, and its
//   colour. Wood is fibrous and noisy; glass makes almost none.
// - level: a final trim so each material sits at about the loudness of the
//   default, measured A-weighted (`npm run measure`), not by peak: a long ring
//   at the same peak sounds louder.
//
// 'plastic' is the sounds exactly as designed, and the default: its recipes are
// returned untouched, so it is identical sample for sample.
import type { Recipe } from './strike';

/** What the mechanical sounds are made of. 'plastic' is the default (the sounds as designed). */
export type Material = 'plastic' | 'wood' | 'metal' | 'glass';

type Physics = { ring: number; slope: number; spread: number; contact: number; noise: number; noiseHz: number; level: number };

// Chosen from the physical tendencies above, the level trims set from measurement, then approved by ear.
const PHYSICS: Record<Exclude<Material, 'plastic'>, Physics> = {
  wood: { ring: 0.6, slope: 0.9, spread: 0.92, contact: 2, noise: 1.4, noiseHz: 0.55, level: 1.38 },
  metal: { ring: 3, slope: 0.15, spread: 1.07, contact: 0.8, noise: 0.5, noiseHz: 1.3, level: 0.74 },
  glass: { ring: 2.2, slope: 0.35, spread: 1.14, contact: 0.6, noise: 0.3, noiseHz: 1.6, level: 0.88 },
};

export const materials = ['plastic', 'wood', 'metal', 'glass'] as const satisfies readonly Material[];

/** `material` if it is one of `materials`; throws otherwise (a name like "constructor" included). */
export function checkMaterial(material: Material): Material {
  if (!(materials as readonly unknown[]).includes(material)) throw new Error(`Not a material: "${String(material)}". Use ${materials.join(', ')}.`);
  return material;
}

const MAX_RING_MS = 900; // keeps a long metal ring inside the renderer's 1.2 s buffer, so it dies away before the end

const cache = new Map<Material, WeakMap<Recipe, Recipe>>();

/**
 * The recipe as made of `material`. The same recipe object for 'plastic'; for
 * the others a changed copy, cached, so its level balance is measured once.
 */
export function madeOf(recipe: Recipe, material: Material): Recipe {
  if (checkMaterial(material) === 'plastic') return recipe;
  const physics = PHYSICS[material as Exclude<Material, 'plastic'>];
  let byRecipe = cache.get(material);
  if (!byRecipe) cache.set(material, (byRecipe = new WeakMap()));
  let made = byRecipe.get(recipe);
  if (!made) byRecipe.set(recipe, (made = transform(recipe, physics)));
  return made;
}

function transform(recipe: Recipe, p: Physics): Recipe {
  return {
    ...recipe,
    // The trim makes up for how long the resonances ring. A swish has none (it is all noise), so it keeps its
    // level and changes only colour; trimmed, metal and glass left the swishes about 5 dB quiet.
    level: recipe.level * (recipe.parts.some((part) => part.modes.length) ? p.level : 1),
    parts: recipe.parts.map((part) => {
      // Each contact's lowest resonance is its body: it keeps its pitch (so a tuned sound stays in tune), and the
      // others are spread from it and damped relative to it.
      const body = Math.min(...part.modes.map((m) => m.f));
      return {
        ...part,
        contactMs: part.contactMs * p.contact,
        modes: part.modes.map((m) => ({
          ...m,
          f: body * (m.f / body) ** p.spread,
          ms: Math.min(MAX_RING_MS, m.ms * p.ring * (m.f / body) ** -p.slope),
        })),
        noise: part.noise && { ...part.noise, g: part.noise.g * p.noise, f: part.noise.f * p.noiseHz },
      };
    }),
  };
}
