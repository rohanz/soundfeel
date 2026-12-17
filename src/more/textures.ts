// Textures: sounds of surfaces and materials rubbing, made of many short noise grains (the core's strike model with
// noise contacts, as its swishes are). They do not change with the material (see `texture` in kit.ts).
import { family, k, texture, type Entry } from './kit';

// A fixed scatter for the grains, so each texture's design is the same every build; the strike model's per-hit
// jitter then varies them on every play.
const scatter = (n: number, seed: number) => Array.from({ length: n }, (_, i) => ((Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1 + 1) % 1);

export const textures: Record<string, Entry> = family({
  // A page turned: the sheet lifts with a rising swish, crackles as it bends, and lands with a soft low flap.
  page: texture(
    'textures',
    1,
    {
      about: 'page: a sheet of paper turned, a swish with a little crackle and a soft landing',
      level: 0.1,
      parts: [
        { at: 0, contactMs: 1, g: 1, modes: [], noise: { f: 2500, q: 0.6, attackMs: 90, ms: 120, g: 1 } },
        ...[40, 70, 95, 130, 160].map((at, i) => ({
          at,
          jitter: 12,
          contactMs: 0.2,
          g: [0.6, 0.8, 0.5, 0.7, 0.5][i],
          modes: [{ f: 3800 + 900 * i, ms: 3, g: 0.3 }],
          noise: { f: 4500, q: 1.2, attackMs: 0.3, ms: 6, g: 1 },
        })),
        { at: 210, jitter: 10, contactMs: 3, g: 0.8, modes: [{ f: 220, ms: 20, g: 0.4 }], noise: { f: 900, q: 0.8, attackMs: 2, ms: 25, g: 1 } },
      ],
    },
    'moving through pages: the next page of a reader, a step in a multi-page form, flipping a card',
  ),

  // A rustle: a handful of paper or a bag moved, a dense run of grains over a soft bed.
  rustle: texture(
    'textures',
    1,
    {
      about: 'rustle: a short dry rustle, like a paper bag moved',
      level: 0.12,
      parts: [
        { at: 0, contactMs: 1, g: 0.5, modes: [], noise: { f: 3000, q: 0.5, attackMs: 40, ms: 120, g: 1 } },
        ...scatter(13, 1).map((r, i) => ({
          at: 8 + i * 13 + r * 8,
          jitter: 5,
          contactMs: 0.3,
          g: 0.4 + 0.6 * scatter(13, 2)[i],
          modes: [],
          noise: { f: 2500 + 3500 * scatter(13, 3)[i], q: 0.8, attackMs: 1 + 2 * r, ms: 8 + 12 * scatter(13, 4)[i], g: 1 },
        })),
      ],
    },
    'gathering or sorting: items filed into a folder, a list reordered, a bag of things packed',
  ),

  // A zip pulled closed: a fast run of tiny tooth clicks, rising a little in pitch as the slider speeds up.
  zipper: texture(
    'textures',
    1,
    {
      about: 'zipper: a quick run of tiny clicks, rising as it closes',
      level: 0.2,
      parts: [
        { at: 0, contactMs: 1, g: 0.3, modes: [], noise: { f: 3500, q: 1, attackMs: 30, ms: 200, g: 1 } },
        ...Array.from({ length: 15 }, (_, i) => ({
          at: 230 * (1 - (1 - i / 14) ** 1.3),
          jitter: 1.5,
          contactMs: 0.15,
          g: 0.55 + 0.03 * i,
          modes: [{ f: 2600 * (1 + 0.03 * i), ms: 3, g: 1 }, { f: 5200 * (1 + 0.03 * i), ms: 2, g: 0.4 }],
          noise: { f: 4000, q: 1, attackMs: 0.2, ms: 3, g: 0.4 },
        })),
      ],
    },
    'packing things up: zipping files, archiving a project, closing a bundle',
  ),

  // Paper balled up in a fist: irregular clusters of sharp crackles (the sheet's creases snapping), loud and quiet
  // mixed, over a soft bed, about half a second. Sparser and spikier than rustle.
  crumple: grainy('textures', 2, 'crumple: a sheet of paper balled up, a run of sharp irregular crackles', 'throwing something away for good: discarding a draft, clearing a canvas, deleting a note', {
    level: 0.12,
    make(r) {
      const out: Grain[] = [{ at: 0, f: 2500, q: 0.5, attackMs: 60, ms: 350, g: 0.12 }];
      for (const at of [0, 70, 150, 230, 330]) {
        const n = 5 + Math.floor(r() * 7);
        for (let i = 0; i < n; i++) {
          out.push({ at: at + r() * 45, f: 1500 + 6000 * r(), q: 1.5 + 2.5 * r(), attackMs: 0.1, ms: 1 + 3 * r(), g: 0.15 + 0.85 * r() ** 3 });
        }
        out.push({ at: at + r() * 20, f: 700 + 600 * r(), q: 4, attackMs: 0.2, ms: 6, g: 0.4 });
      }
      return out;
    },
  }),

  // Paper torn: a crack as the first fibres go, then a steady jagged rip (fibre snaps every few ms, with the sheet
  // itself buzzing low under them) for a third of a second, ending in a last snap as it parts.
  tear: grainy('textures', 2, 'tear: a sheet of paper torn, a crack and a jagged rip that ends in a snap', 'taking something off for good: detaching an item, cancelling a ticket, removing a page', {
    level: 0.1,
    make(r) {
      const out: Grain[] = [{ at: 0, f: 2500, q: 0.7, attackMs: 0.2, ms: 12, g: 0.5 }, { at: 2, f: 1400, q: 0.7, attackMs: 30, ms: 300, g: 0.1 }];
      for (let t = 3; t < 330; t += 2 + 5 * r()) {
        const jag = 0.5 + 0.5 * Math.sin(t / 23 + 3 * r()); // the rip speeds up and slows as the hand pulls
        out.push({ at: t, f: 2500 + 8000 * r(), q: 1.5, attackMs: 0.1, ms: 0.6 + 1.5 * r(), g: jag * (0.2 + 0.5 * r()) });
        if (r() < 0.4) out.push({ at: t, f: 400 + 900 * r(), q: 3, attackMs: 0.3, ms: 5, g: jag * 0.5 });
      }
      out.push({ at: 335, f: 3000, q: 0.8, attackMs: 0.2, ms: 8, g: 0.5 });
      return out;
    },
  }),

  // A pencil scribbled back and forth: four quick strokes of fine graphite grit (high, dense, light), each swelling
  // and fading as the hand turns, with the paper's softer hiss under it.
  scribble: grainy('textures', 2, 'scribble: a pencil scribbled back and forth, four quick gritty strokes', 'writing something down: a note added, a form signed, a comment jotted', {
    level: 0.1,
    corner: 3000,
    make(r) {
      const out: Grain[] = [];
      for (const [i, at] of [0, 75, 145, 220].entries()) {
        const len = 60 + 10 * r();
        out.push({ at, f: i % 2 ? 2600 : 3200, q: 1.2, attackMs: len * 0.4, ms: len * 0.5, g: 0.25 });
        for (let t = 0; t < len; t += 0.4 + r()) {
          const hump = Math.sin((Math.PI * t) / len);
          out.push({ at: at + t, f: 3500 + 6000 * r(), q: 2, attackMs: 0.1, ms: 0.5 + r(), g: hump * (0.2 + 0.4 * r()) });
        }
      }
      return out;
    },
  }),

  // A rubber eraser rubbed on paper: three strokes of stick-slip, the rubber catching and letting go a few hundred
  // times a second, so each stroke is a soft, slightly buzzy, low rub rather than a hiss.
  eraser: grainy('textures', 2, 'eraser: a rubber rubbed out on paper, three soft buzzy strokes', 'rubbing something out: clearing a field, erasing an entry, undoing a mark', {
    level: 0.1,
    corner: 1200,
    make(r) {
      const out: Grain[] = [];
      for (const [i, at] of [0, 120, 235].entries()) {
        const len = 95 + 10 * r();
        const period = i % 2 ? 3.6 : 3.1; // the stick-slip rate differs with the direction of the stroke
        for (let t = 0; t < len; t += period * (0.85 + 0.3 * r())) {
          const hump = Math.sin((Math.PI * t) / len) ** 0.7;
          out.push({ at: at + t, f: 900 + 900 * r(), q: 1.5, attackMs: 0.3, ms: 2.5, g: hump * (0.5 + 0.5 * r()) });
        }
      }
      return out;
    },
  }),

  // Chalk tapped twice on a board: each tap is a dry, crumbly tick from the chalk tip over a short hollow thud from
  // the board.
  chalk: grainy('textures', 2, 'chalk: two taps of chalk on a board, dry crumbly ticks over a hollow thud', 'pointing something out: a hint, a tip shown, a field that needs attention', {
    level: 0.2,
    corner: 1500,
    make(r) {
      const out: Grain[] = [];
      for (const [i, at] of [0, 150].entries()) {
        const g = i ? 0.8 : 1;
        out.push({ at, f: 165, attackMs: 0.6, ms: 45, g: 0.8 * g }, { at, f: 430, attackMs: 0.4, ms: 18, g: 0.35 * g });
        out.push({ at, f: 3500, q: 1, attackMs: 0.1, ms: 2, g: 0.9 * g });
        for (let j = 0; j < 6; j++) out.push({ at: at + 1 + 8 * r(), f: 2500 + 5000 * r(), q: 3, attackMs: 0.1, ms: 1, g: g * (0.2 + 0.4 * r()) });
      }
      return out;
    },
  }),

  // A card swiped through a reader: the edge clicks into the slot, a fast plastic rub rising as the card speeds
  // through, and a lighter click as it leaves.
  card: grainy('textures', 2, 'card: a card swiped through a reader, a click, a quick rub and a click', 'paying or getting in: a card payment taken, a badge accepted, a pass scanned', {
    level: 0.12,
    make(r) {
      const out: Grain[] = [
        { at: 0, f: 4000, q: 2, attackMs: 0.1, ms: 3, g: 1 },
        { at: 0, f: 1100, q: 4, attackMs: 0.2, ms: 10, g: 0.4 },
        { at: 10, f: 1700, q: 5, attackMs: 70, ms: 50, g: 0.5, to: 1.8, glideMs: 70 },
      ];
      for (let t = 15; t < 150; t += 2 + 2 * r()) {
        const hump = Math.sin((Math.PI * (t - 15)) / 145);
        out.push({ at: t, f: 2000 + 3000 * r() * (1 + (t - 15) / 150), q: 2, attackMs: 0.1, ms: 0.8, g: hump * (0.15 + 0.25 * r()) });
      }
      out.push({ at: 168, f: 4500, q: 2, attackMs: 0.1, ms: 2.5, g: 0.7 }, { at: 168, f: 1300, q: 4, attackMs: 0.2, ms: 8, g: 0.3 });
      return out;
    },
  }),
});

/**
 * One grain of a custom texture, times in ms: a puff of band-passed noise (with `q`) or a short sine (without), with
 * a linear fade-in over `attackMs` and a die-away to -60 dB over `ms`. With `to`, the frequency moves from f toward
 * f times `to`, most of the way within `glideMs` (a water bubble's rising chirp, a gust's whistle).
 */
export type Grain = { at: number; f: number; ms: number; g: number; q?: number; attackMs?: number; to?: number; glideMs?: number };

type Design = {
  /** Mean peak at the defaults. */
  level: number;
  /** The default intensity (louder and brighter as it rises). */
  intensity?: number;
  /** Corner of the tone shelf, Hz: `tone` (and intensity) tilts everything above it up or down. */
  corner?: number;
  /** For a sound with a length: its default in seconds, passed to `make` (and so `seconds` reaches it). */
  seconds?: number;
  /** The grains, from a seeded random (so every play differs a little, the same seed alike). */
  make: (random: () => number, seconds: number) => Grain[];
};

/**
 * A texture too dense or irregular for the strike model's 16 parts (a rip, a crumple, a splash): hundreds of grains
 * laid out by `make`. Options work as on the struck textures: `pitch` scales every frequency, `ring` every die-away,
 * `tone` tilts the spectrum above `corner`, `intensity` is louder and brighter, `seconds` (when the design has a
 * length) reaches `make`. Each render is normalised to its peak, so ring and tone change character, not loudness.
 */
export function grainy(family: Entry['family'], batch: number, about: string, use: string, d: Design): Entry {
  const intensity0 = d.intensity ?? 0.6;
  const gainOf = (i: number) => 0.2 + 0.8 * i ** 1.5;
  return {
    family,
    batch,
    about,
    use,
    level: d.level,
    wet: 0,
    render(o, c) {
      const sr = c.sampleRate;
      let size = (o.pitch ?? 1) * (o.off ? 0.8 : 1);
      const ring = o.ring ?? 1;
      const intensity = Math.min(1, Math.max(0, o.intensity ?? intensity0));
      const random = k.seeded(c.seed);
      const grains = d.make(random, o.seconds ?? d.seconds ?? 1);
      // A small size at a low rate can put every tonal grain past 0.45 of the rate, where they are left out: with no
      // noise grains, nothing would sound (a chirp at pitch 4 at 8 kHz). Then it is made larger by octaves until the
      // lowest point of the lowest grain fits. Untouched whenever anything would sound.
      const lowest = Math.min(...grains.map((g) => (g.q !== undefined ? 0 : g.f * Math.min(1, g.to ?? 1))));
      if (lowest > 0 && lowest < Infinity) while (lowest * size >= 0.45 * sr) size /= 2;
      const end = Math.max(...grains.map((g) => g.at + (g.attackMs ?? 0.3) + g.ms * ring));
      const out = new Float32Array(Math.min(Math.ceil(((end + 5) / 1000) * sr), Math.round(2 * sr)));
      for (const g of grains) addGrain(out, g, size, ring, random, sr);
      // The tone shelf: a one-pole split at `corner`; the part above it is scaled. 1 at the defaults, so untouched.
      const tilt = (o.tone ?? 1) * ((0.5 + intensity) / (0.5 + intensity0));
      if (tilt !== 1) {
        const a = 1 - Math.exp((-2 * Math.PI * Math.min((d.corner ?? 2000) * size, sr * 0.45)) / sr);
        let lp = 0;
        for (let n = 0; n < out.length; n++) out[n] = (lp += a * (out[n] - lp)) + tilt * (out[n] - lp);
      }
      let top = 0;
      for (const x of out) top = Math.max(top, Math.abs(x));
      const gain = (d.level * gainOf(intensity)) / gainOf(intensity0) / (top || 1);
      const fade = Math.min(out.length, Math.round(0.004 * sr)); // last sample exactly 0
      for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
      return k.scaleBy(out, gain * k.levelOf(o));
    },
  };
}

function addGrain(out: Float32Array, g: Grain, size: number, ring: number, random: () => number, sr: number) {
  const start = Math.round((g.at / 1000) * sr);
  const attack = Math.max(1, ((g.attackMs ?? 0.3) / 1000) * sr);
  const ms = g.ms * ring;
  const decay = Math.pow(10, -3 / ((ms / 1000) * sr));
  const length = Math.min(out.length - start, Math.ceil(attack + (ms / 1000) * sr));
  const settle = Math.exp(-1 / (((g.glideMs ?? 1) / 1000) * sr));
  const top = sr * 0.45;
  const target = g.f * size * (g.to ?? 1);
  let away = g.to !== undefined ? 1 - g.to : 0; // how far f still is from its target, as a share of g.f * size
  let f = g.f * size;
  let env = 1;
  let phase = 0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0 = 0, a1 = 0, a2 = 0;
  const coeffs = () => {
    const w = (2 * Math.PI * Math.min(f, top)) / sr;
    const alpha = Math.sin(w) / (2 * (g.q ?? 1));
    b0 = alpha / (1 + alpha);
    a1 = (-2 * Math.cos(w)) / (1 + alpha);
    a2 = (1 - alpha) / (1 + alpha);
  };
  if (g.q !== undefined) coeffs();
  for (let i = 0; i < length; i++) {
    if (i >= attack) env *= decay;
    const e = env * Math.min(1, i / attack) * g.g;
    if (away !== 0) {
      f = target + away * g.f * size;
      away = Math.abs(away) < 1e-4 ? 0 : away * settle;
      if (g.q !== undefined && i % 16 === 0) coeffs();
    }
    if (g.q !== undefined) {
      const x = (random() * 2 - 1) * e;
      const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      out[start + i] += y;
    } else {
      if (f >= top) continue; // above what this rate can hold: silent there, not aliased
      phase += (2 * Math.PI * f) / sr;
      out[start + i] += Math.sin(phase) * e;
    }
  }
}
