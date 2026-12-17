// Timers: clocks, alarms and the ends of countdowns. The mechanical ones are struck recipes (the core's model, so
// pitch, ring, tone, intensity and material work as on the core's); the electronic and granular ones use the small
// voice synth in game.ts, where `seconds` sets how long they run.
import { family, k, struck, type Entry } from './kit';
import { synth } from './game';

const T = 'timers' as const;

export const timers: Record<string, Entry> = family({
  // A clock escapement: the pallet's bright tick, then a lower, woodier tock as the other pallet catches, both
  // ringing the case briefly. A real clock is a second apart; this pair is squeezed to read as one sound.
  ticktock: struck(
    T,
    4,
    {
      about: 'ticktock: a clock escapement, a bright tick then a lower tock, a quarter second apart',
      level: 0.45,
      parts: [
        {
          at: 0,
          contactMs: 0.12,
          g: 1,
          modes: [{ f: 3400, ms: 7, g: 1 }, { f: 5300, ms: 4, g: 0.5 }, { f: 1250, ms: 18, g: 0.35 }],
          noise: { f: 6000, q: 1.5, attackMs: 0.1, ms: 2, g: 0.2 },
        },
        {
          at: 270,
          jitter: 3,
          contactMs: 0.3,
          g: 0.9,
          modes: [{ f: 1500, ms: 12, g: 1 }, { f: 2350, ms: 7, g: 0.5 }, { f: 620, ms: 25, g: 0.45 }],
          noise: { f: 2500, q: 1.2, attackMs: 0.2, ms: 3, g: 0.2 },
        },
      ],
    },
    'time passing: a timer running, waiting on something slow, a reminder that a clock is ticking',
    { intensity: 0.5 },
  ),

  // A soft digital alarm: two bursts of three round beeps, like a wristwatch alarm heard through a sleeve.
  // `seconds` stretches the pattern.
  alarm: synth(
    T,
    'alarm: two soft bursts of three round beeps, a gentle wristwatch alarm',
    'a time that has come: an alarm, a reminder due now, a scheduled event starting',
    { level: 0.031, seconds: 0.68 },
    ({ n, secs }) =>
      [0, 0.09, 0.18, 0.5, 0.59, 0.68].map((at) => ({ at: (at * secs) / 0.68, dur: 0.06, f: n(8), wave: [1, 0, 0.12], attack: 0.004 })),
  ),

  // A wind-up kitchen timer running out: its hammer rattles a small bell a dozen times, then the bell rings on.
  // Twelve overlapping strikes build a peak above the single-hit level struck() states, so the measured peak is
  // stated over it.
  timeup: {
    ...struck(
      T,
      4,
      {
        about: 'timeup: a small bell rattled fast by a hammer, then left to ring, a kitchen timer running out',
        level: 0.067,
        tuned: true,
        parts: Array.from({ length: 12 }, (_, i) => ({
          at: 34 * i,
          jitter: 2,
          contactMs: 0.15,
          g: 0.75 + 0.25 * Math.sin(i * 1.7) ** 2,
          modes: [
            { f: 1046.5, ms: 700, g: 1 },
            { f: 1046.5 * 2.32, ms: 350, g: 0.45 },
            { f: 1046.5 * 4.05, ms: 150, g: 0.25 },
          ],
          noise: { f: 4500, q: 1.5, attackMs: 0.1, ms: 2, g: 0.1 },
        })),
      },
      'a timer reaching zero: a countdown finished, a focus session over, cooking time up',
      { intensity: 0.5 },
      k.registers.TINE_LOW,
    ),
    level: 0.054,
  },

  // A mechanical stopwatch's crown pressed: a firm metal click as it bottoms out, then the spring's lighter
  // return click, over the small case ringing.
  stopwatch: struck(
    T,
    4,
    {
      about: 'stopwatch: a firm metal click pressed and a lighter click released, the crown of a stopwatch',
      level: 0.3,
      parts: [
        {
          at: 0,
          contactMs: 0.12,
          g: 1,
          modes: [{ f: 4200, ms: 12, g: 1 }, { f: 6900, ms: 8, g: 0.6 }, { f: 2600, ms: 20, g: 0.5 }],
          noise: { f: 7000, q: 1, attackMs: 0.1, ms: 2, g: 0.25 },
        },
        {
          at: 85,
          jitter: 5,
          contactMs: 0.1,
          g: 0.55,
          modes: [{ f: 5200, ms: 8, g: 1 }, { f: 8100, ms: 5, g: 0.5 }, { f: 2600, ms: 15, g: 0.3 }],
        },
      ],
    },
    'timing something by hand: a stopwatch or lap timer started or stopped, a recording armed',
    { intensity: 0.5 },
  ),

  // Sand running through an hourglass: hundreds of tiny grain ticks over a soft hiss, swelling in and thinning out.
  // `seconds` sets how long it runs; `pitch` the size of the grains.
  hourglass: synth(
    T,
    'hourglass: a short run of fine sand, a hiss of tiny grains that swells and thins away',
    'waiting with a known end: a timer set, a short wait started, a slow job counting down',
    { level: 0.05, seconds: 0.9 },
    ({ p, secs, random }) => {
      // Grain density follows a gentle swell: none at the ends, most a third of the way in.
      const grains = Math.round(400 * secs);
      return [
        { at: 0, dur: secs, f: 5000 * p, q: 0.7, attack: secs * 0.25, t60: secs * 2.2, g: 0.18 },
        ...Array.from({ length: grains }, () => {
          const t = random() ** 1.3;
          return { at: t * secs * 0.95, dur: 0.004, f: (2500 + 5000 * random()) * p, attack: 0.0003, t60: 0.004, g: (0.3 + 0.7 * random()) * Math.sin(Math.PI * t) };
        }),
      ];
    },
  ),
});
