// The mechanical sounds. Each recipe describes a small object being struck;
// strike.ts turns a recipe into samples (and materials.ts can remake it in
// another material). Frequencies are in Hz and times in ms. Gains inside a
// recipe only set the mix between its parts: the overall level is balanced
// from `level` when the sound is first rendered.
//
// detent, notch, rocker and tine were chosen by ear from about fifty
// candidates; the rest were built on the same reasoning and then approved by
// ear on the demo page. Do not change the numbers without listening again
// (test/sounds.test.ts fingerprints every one).
import type { Recipe } from './strike';

// Inside a function call marked pure, so bundlers can drop it when unused (see `sounds` in sounds.ts).
export const recipes = /* @__PURE__ */ (() => ({
  // A ratchet is two events, and the gap between them is what reads as
  // "mechanical": the pawl lifts off one tooth (a faint tick), then snaps onto
  // the next (the click) and the housing answers with a short low knock.
  detent: {
    about: 'ratchet detent: a faint lift, then a dry snap with a small body behind it',
    level: 0.5,
    parts: [
      { at: 0, contactMs: 0.3, g: 0.18, modes: [{ f: 3900, ms: 5, g: 1 }] },
      {
        at: 7,
        jitter: 1.2,
        contactMs: 0.22,
        g: 1,
        modes: [
          { f: 2150, ms: 9, g: 1 },
          { f: 3480, ms: 6, g: 0.7 },
          { f: 5600, ms: 4, g: 0.45 },
          { f: 430, ms: 16, g: 0.5 },
        ],
        noise: { f: 4200, q: 1.2, attackMs: 0.3, ms: 5, g: 0.25 },
      },
    ],
  },

  // A heavier detent, one step of a big weighted dial: the same dry contact
  // lower down, over a solid knock whose pitch falls as it starts.
  notch: {
    about: 'notch: a heavier detent, one step of a big weighted dial',
    level: 0.5,
    parts: [
      {
        at: 0,
        contactMs: 0.28,
        g: 1,
        modes: [
          { f: 1520, ms: 11, g: 1 },
          { f: 1520 * 1.6, ms: 7, g: 0.5 },
          { f: 1520 * 2.8, ms: 4, g: 0.25 },
          { f: 255, ms: 28, g: 0.85, from: 1.3, glideMs: 4 },
        ],
      },
    ],
  },

  // A rocker switch makes two contacts: leaving one side, arriving on the other.
  rocker: {
    about: 'rocker: a chunky switch, two clicks a moment apart, the second lower',
    level: 0.48,
    parts: [
      { at: 0, contactMs: 0.25, g: 0.75, modes: [{ f: 2700, ms: 6, g: 1 }, { f: 290, ms: 14, g: 0.5, from: 1.2, glideMs: 3 }] },
      {
        at: 13,
        jitter: 2,
        contactMs: 0.3,
        g: 1,
        modes: [
          { f: 1900, ms: 9, g: 1 },
          { f: 3150, ms: 6, g: 0.5 },
          { f: 235, ms: 26, g: 0.8, from: 1.25, glideMs: 4 },
        ],
      },
    ],
  },

  // One tooth of a music box comb: a plucked steel tine. It plays notes, so it
  // is `tuned`: its pitch is set by the size dial and never drifts. As written
  // it sounds 1047 Hz (C6); sounds.ts sets size from the note asked for.
  tine: {
    about: 'tine: one plucked tooth of a music box comb',
    level: 0.2,
    tuned: true,
    parts: [
      {
        at: 0,
        contactMs: 0.25,
        g: 1,
        modes: [{ f: 1047, ms: 420, g: 1 }, { f: 1047 * 6.27, ms: 50, g: 0.1 }],
        noise: { f: 3000, q: 1, attackMs: 0.3, ms: 4, g: 0.15 },
      },
    ],
  },

  // A tactile button: a thin metal dome under the key collapses in one event.
  // The dome is small and stiff, so it rings high and very briefly; the plastic
  // keycap and housing give a mid body and a short low thump whose pitch falls
  // as the housing relaxes (as in notch). One event, not two: that is what
  // tells it from the detent and the rocker.
  click: {
    about: 'click: a tactile button pressed home, one crisp snap on a plastic body',
    level: 0.45,
    parts: [
      {
        at: 0,
        contactMs: 0.18,
        g: 1,
        modes: [
          { f: 4600, ms: 3.5, g: 0.8 },
          { f: 6900, ms: 2.5, g: 0.4 },
          { f: 1250, ms: 8, g: 1 },
          { f: 340, ms: 14, g: 0.45, from: 1.15, glideMs: 3 },
        ],
        noise: { f: 6000, q: 1.5, attackMs: 0.2, ms: 3, g: 0.2 },
      },
    ],
  },

  // A fingertip on a hard panel. Skin is soft, so the contact is long (about a
  // millisecond, four times the clicks'): it cannot excite the high modes, and
  // the finger staying on the panel damps it quickly. The result is short,
  // dull and low: the quietest-sounding of the set at the same level.
  tap: {
    about: 'tap: a fingertip on a hard panel, soft and dull',
    level: 0.45,
    parts: [
      {
        at: 0,
        contactMs: 0.9,
        g: 1,
        modes: [
          { f: 820, ms: 10, g: 1 },
          { f: 1480, ms: 7, g: 0.5 },
          { f: 210, ms: 18, g: 0.7, from: 1.1, glideMs: 3 },
        ],
        noise: { f: 1800, q: 0.8, attackMs: 0.5, ms: 4, g: 0.25 },
      },
    ],
  },

  // A knuckle on a wooden panel. Bone behind skin gives a fairly short contact;
  // wood rings at a low body mode with a few inharmonic ones above, all heavily
  // damped (wood loses energy fast, metal does not). The body mode starts sharp
  // and falls, the squeeze-and-relax that makes a thud sound solid.
  knock: {
    about: 'knock: a knuckle on wood, a solid low thud',
    level: 0.5,
    parts: [
      {
        at: 0,
        contactMs: 0.6,
        g: 1,
        modes: [
          { f: 190, ms: 40, g: 1, from: 1.25, glideMs: 5 },
          { f: 520, ms: 25, g: 0.6 },
          { f: 1130, ms: 12, g: 0.35 },
          { f: 2300, ms: 6, g: 0.15 },
        ],
        noise: { f: 2500, q: 1, attackMs: 0.3, ms: 6, g: 0.3 },
      },
    ],
  },

  // A small bat-handle toggle switch. Pushing the lever scrapes a little (a
  // faint puff of noise, no ringing), then a spring carries it over centre and
  // it snaps hard onto its stop: bright metal modes, a short body, and the
  // spring left ringing very faintly for a few tens of milliseconds.
  toggle: {
    about: 'toggle: a small lever switch, a faint scrape then a sprung metal snap',
    level: 0.45,
    parts: [
      { at: 0, contactMs: 0.5, g: 0.15, modes: [], noise: { f: 3000, q: 0.7, attackMs: 1.5, ms: 4, g: 1 } },
      {
        at: 5,
        jitter: 1,
        contactMs: 0.2,
        g: 1,
        modes: [
          { f: 2900, ms: 7, g: 1 },
          { f: 4700, ms: 5, g: 0.6 },
          { f: 7400, ms: 3, g: 0.3 },
          { f: 600, ms: 12, g: 0.4, from: 1.2, glideMs: 3 },
          { f: 3900, ms: 35, g: 0.08 },
        ],
      },
    ],
  },

  // A fine detent: one step of a small, light dial. One event (no lift, unlike
  // the detent), smaller and higher, so a run of steps reads as a fine ratchet
  // under the finger rather than a row of hover clicks.
  tick: {
    about: 'tick: one step of a small, light dial',
    level: 0.4,
    parts: [
      {
        at: 0,
        contactMs: 0.15,
        g: 1,
        modes: [
          { f: 3300, ms: 3, g: 1 },
          { f: 5200, ms: 2, g: 0.5 },
          { f: 820, ms: 6, g: 0.35 },
        ],
        noise: { f: 6000, q: 1.5, attackMs: 0.15, ms: 2, g: 0.15 },
      },
    ],
  },

  // A small spring clip closing on paper: it slips over the edge (a light
  // snap), then seats a moment later with a brighter snap and a little body.
  // Two quick light events: "taken", without the weight of a button.
  copy: {
    about: 'copy: a small clip snapping shut, two light snaps close together',
    level: 0.42,
    parts: [
      { at: 0, contactMs: 0.2, g: 0.6, modes: [{ f: 2400, ms: 5, g: 1 }, { f: 620, ms: 10, g: 0.4 }] },
      {
        at: 28,
        jitter: 2,
        contactMs: 0.15,
        g: 1,
        modes: [
          { f: 3600, ms: 4, g: 1 },
          { f: 5800, ms: 3, g: 0.5 },
          { f: 900, ms: 9, g: 0.4, from: 1.15, glideMs: 3 },
        ],
        noise: { f: 5000, q: 1.2, attackMs: 0.2, ms: 3, g: 0.2 },
      },
    ],
  },

  // A piece lifted off a board: a short scrape as it slides, then a light tick
  // as it comes free. The counterpart of knock (a piece set down).
  pickup: {
    about: 'pickup: a piece lifted off a surface, a short scrape then a light tick as it comes free',
    level: 0.4,
    parts: [
      { at: 0, contactMs: 0.8, g: 0.4, modes: [], noise: { f: 1800, q: 0.8, attackMs: 4, ms: 8, g: 1 } },
      {
        at: 12,
        jitter: 2,
        contactMs: 0.35,
        g: 1,
        modes: [
          { f: 1900, ms: 6, g: 1 },
          { f: 3100, ms: 4, g: 0.4 },
          { f: 420, ms: 10, g: 0.3 },
        ],
      },
    ],
  },

  // Something brushed aside: air and a light rub, no strike. Three puffs of
  // band-passed noise a few ms apart with falling centres overlap into one
  // short swish that drops away.
  dismiss: {
    about: 'dismiss: a short soft swish falling away',
    level: 0.12,
    parts: [
      { at: 0, contactMs: 1, g: 1, modes: [], noise: { f: 2800, q: 1.6, attackMs: 8, ms: 22, g: 1 } },
      { at: 18, contactMs: 1, g: 0.8, modes: [], noise: { f: 1900, q: 1.6, attackMs: 8, ms: 22, g: 1 } },
      { at: 36, contactMs: 1, g: 0.6, modes: [], noise: { f: 1250, q: 1.6, attackMs: 8, ms: 22, g: 1 } },
    ],
  },

  // The same, rising: something sent off and away.
  send: {
    about: 'send: a short soft swish rising away',
    level: 0.12,
    parts: [
      { at: 0, contactMs: 1, g: 0.6, modes: [], noise: { f: 1250, q: 1.6, attackMs: 8, ms: 22, g: 1 } },
      { at: 16, contactMs: 1, g: 0.8, modes: [], noise: { f: 1900, q: 1.6, attackMs: 8, ms: 22, g: 1 } },
      { at: 32, contactMs: 1, g: 1, modes: [], noise: { f: 2800, q: 1.6, attackMs: 8, ms: 22, g: 1 } },
    ],
  },

  // Something thrown away: a quick swish down, then it lands in the bin with a
  // soft, damped knock (a long contact: it falls onto something soft-sided).
  discard: {
    about: 'discard: a quick swish down, then a soft knock as it lands in the bin',
    level: 0.45,
    parts: [
      { at: 0, contactMs: 1, g: 0.5, modes: [], noise: { f: 3200, q: 1.6, attackMs: 6, ms: 16, g: 1 } },
      { at: 14, contactMs: 1, g: 0.4, modes: [], noise: { f: 2000, q: 1.6, attackMs: 6, ms: 16, g: 1 } },
      {
        at: 45,
        jitter: 3,
        contactMs: 0.9,
        g: 1,
        modes: [
          { f: 170, ms: 35, g: 1, from: 1.2, glideMs: 5 },
          { f: 480, ms: 20, g: 0.5 },
          { f: 1050, ms: 10, g: 0.25 },
        ],
        noise: { f: 1500, q: 0.9, attackMs: 0.4, ms: 6, g: 0.3 },
      },
    ],
  },
}) satisfies Record<string, Recipe>)();
