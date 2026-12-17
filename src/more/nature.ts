// Nature: water, stone, birds, fire and air, each made of grains (see `grainy` in textures.ts). Water sounds are
// the rising chirp a small air bubble makes as it is pushed into shape under the surface; the rest are clusters of
// noise and tiny clicks. None change with the material.
import { family, type Entry } from './kit';
import { grainy, type Grain } from './textures';

export const nature: Record<string, Entry> = family({
  // A drop falling into water: a faint tick as it hits, then the small bubble it traps rings with a quick upward
  // chirp (the "plip"), gone in a twentieth of a second.
  drip: grainy('nature', 2, 'drip: a drop of water falling into water, a tiny rising plip', 'one small thing arriving: an item added to a queue, a message saved, a gentle nudge', {
    level: 0.13,
    corner: 2500,
    make: () => [
      { at: 0, f: 2500, q: 0.8, attackMs: 0.1, ms: 1.5, g: 0.15 },
      { at: 1, f: 1050, attackMs: 0.5, ms: 60, g: 1, to: 2.2, glideMs: 25 },
    ],
  }),

  // A bubble rising and breaking: a lower, rounder bloop than a drip, its pitch sweeping up as it rises, and a
  // smaller one after it.
  bubble: grainy('nature', 2, 'bubble: a round underwater bloop sweeping up, and a smaller one after', 'something surfacing: a new item popping up, a chat bubble appearing, an idea saved', {
    level: 0.18,
    corner: 1200,
    make: () => [
      { at: 0, f: 330, attackMs: 4, ms: 120, g: 1, to: 2.1, glideMs: 55 },
      { at: 85, f: 560, attackMs: 3, ms: 70, g: 0.55, to: 1.8, glideMs: 35 },
    ],
  }),

  // A small splash: the slap of the surface breaking, a spray of high droplets, and a few bubbles chirping in its
  // wake as it settles.
  splash: grainy('nature', 2, 'splash: a small splash, a wet slap, spray and a few bubbles settling', 'dropping something in: a file dropped onto an upload area, an item dropped into a bucket', {
    level: 0.1,
    make(r) {
      const out: Grain[] = [
        { at: 0, f: 1400, q: 0.6, attackMs: 1.5, ms: 70, g: 1 },
        { at: 3, f: 6000, q: 0.8, attackMs: 8, ms: 140, g: 0.45 },
      ];
      for (let i = 0; i < 7; i++) out.push({ at: 15 + 200 * r(), f: 700 + 1600 * r(), attackMs: 0.5, ms: 25 + 20 * r(), g: 0.25 + 0.3 * r(), to: 1.6 + 0.5 * r(), glideMs: 15 });
      for (let i = 0; i < 6; i++) out.push({ at: 120 + 180 * r(), f: 3000 + 4000 * r(), q: 1.5, attackMs: 0.1, ms: 1.5, g: 0.15 + 0.2 * r() });
      return out;
    },
  }),

  // Two pebbles knocked together: a hard, bright clack (stone rings only very briefly, at high inharmonic modes),
  // a second softer one, and a tiny bounce.
  pebble: grainy('nature', 2, 'pebble: two stones clacked together, a hard bright clack, a softer one and a tiny bounce', 'placing a piece: a token set down, a marker dropped on a map, a game move made', {
    level: 0.2,
    corner: 3000,
    make: (r) =>
      [0, 85, 128].flatMap((at, i) => {
        const g = [1, 0.65, 0.25][i];
        const f = 1 + 0.08 * (r() - 0.5);
        return [
          { at, f: 3800, q: 0.8, attackMs: 0.1, ms: 1.5, g: g * 0.6 },
          { at, f: 2350 * f, attackMs: 0.1, ms: 14, g: g * 0.5 },
          { at, f: 3720 * f, attackMs: 0.1, ms: 10, g: g * 0.4 },
          { at, f: 5150 * f, attackMs: 0.1, ms: 7, g: g * 0.3 },
        ];
      }),
  }),

  // A footstep on gravel: the heel's low thump and a crunch of many small stones grinding past each other, dense at
  // first and thinning out.
  gravel: grainy('nature', 2, 'gravel: a footstep on gravel, a low thump in a crunch of small stones', 'a step forward on a journey: the next stage of a walkthrough, a route step, progress on a trail', {
    level: 0.14,
    corner: 2500,
    make(r) {
      const out: Grain[] = [{ at: 0, f: 140, attackMs: 3, ms: 60, g: 0.7, to: 0.7, glideMs: 25 }];
      for (let i = 0; i < 90; i++) {
        const at = 180 * r() ** 1.8;
        const g = (1 - at / 200) * (0.2 + 0.8 * r() ** 2);
        out.push(r() < 0.6 ? { at, f: 1500 + 5000 * r(), q: 1.5, attackMs: 0.1, ms: 1 + 2 * r(), g } : { at, f: 1800 + 3500 * r(), attackMs: 0.1, ms: 3 + 3 * r(), g: g * 0.4 });
      }
      return out;
    },
  }),

  // A few raindrops on a hard surface: scattered light ticks, each with a tiny high plip of its own, at uneven gaps
  // over half a second.
  rain: grainy('nature', 2, 'rain: a few raindrops pattering, scattered light ticks and plips', 'several small things arriving: a feed refreshed, a batch of items synced, messages coming in', {
    level: 0.12,
    corner: 3000,
    make(r) {
      const out: Grain[] = [];
      for (const [i, at] of [0, 55, 85, 170, 230, 250, 340, 420, 470].entries()) {
        const g = 0.4 + 0.6 * r();
        const t = at + 15 * r() * Math.min(1, i);
        out.push({ at: t, f: 3500 + 2500 * r(), q: 1.2, attackMs: 0.1, ms: 1.2, g: g * 0.5 });
        out.push({ at: t + 0.5, f: 1800 + 1800 * r(), attackMs: 0.3, ms: 14 + 10 * r(), g, to: 1.7, glideMs: 8 });
      }
      return out;
    },
  }),

  // A small bird's chirp: two quick falling whistles and a rising one, the way a sparrow calls (sweeps of a few
  // kilohertz in tens of milliseconds).
  chirp: grainy('nature', 2, 'chirp: a small bird calling, two quick falling whistles and a rising one', 'a short message out: a post published, an update shared, a cheerful hello', {
    level: 0.09,
    corner: 4000,
    make: () => [
      { at: 0, f: 5200, attackMs: 4, ms: 45, g: 1, to: 0.6, glideMs: 22 },
      { at: 70, f: 5400, attackMs: 4, ms: 45, g: 0.9, to: 0.6, glideMs: 22 },
      { at: 150, f: 2800, attackMs: 8, ms: 70, g: 0.8, to: 1.6, glideMs: 40 },
    ],
  }),

  // A fire crackling: a few sharp pops at uneven gaps over a soft low roar and hiss.
  crackle: grainy('nature', 2, 'crackle: a fire crackling, a few sharp pops over a soft roar', 'something warming up: a streak kept going, a hot item, a cosy welcome back', {
    level: 0.16,
    make(r) {
      const out: Grain[] = [
        { at: 0, f: 500, q: 0.6, attackMs: 80, ms: 600, g: 0.06 },
        { at: 0, f: 5000, q: 1, attackMs: 60, ms: 500, g: 0.03 },
      ];
      for (const at of [5, 90, 140, 300, 340, 520]) {
        const g = 0.3 + 0.7 * r() ** 2;
        out.push({ at: at + 15 * r(), f: 2000 + 2000 * r(), q: 0.5, attackMs: 0.1, ms: 2 + 3 * r(), g });
        for (let j = 0; j < 3; j++) out.push({ at: at + 3 + 25 * r(), f: 3000 + 5000 * r(), q: 2, attackMs: 0.1, ms: 1, g: g * 0.3 * r() });
      }
      return out;
    },
  }),

  // A gust of wind: air swelling and falling away, a low rush with a soft whistle that rises as the gust peaks.
  // Its length is `seconds`.
  wind: grainy('nature', 2, 'wind: a short gust of wind, a soft rush rising and falling away', 'a slow clearing or passing: a screen swept clean, a long transition, an empty state', {
    level: 0.06,
    seconds: 1.2,
    corner: 1500,
    make: (_, s) => [
      { at: 0, f: 350, q: 0.8, attackMs: s * 450, ms: s * 700, g: 0.6 },
      { at: s * 100, f: 700, q: 4, attackMs: s * 350, ms: s * 500, g: 0.5, to: 1.6, glideMs: s * 300 },
      { at: s * 250, f: 1600, q: 2, attackMs: s * 200, ms: s * 450, g: 0.15 },
    ],
  }),
});
