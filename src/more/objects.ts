// Objects: more struck and mechanical things, from the core's strike model (recipes as in src/recipes.ts).
// Each is one entry: to drop a sound, delete its entry (and its line in the demo's batch list).
import { family, struck, type Entry } from './kit';

export const objects: Record<string, Entry> = family({
  // A cabinet latch: the bolt slides over the strike plate (a short rub), its spring tongue snaps into the catch,
  // and the door's body answers a few ms later with a low knock.
  latch: struck(
    'objects',
    1,
    {
      about: 'latch: a short slide, then a sprung tongue snapping into its catch, with the door knocking behind it',
      level: 0.32,
      parts: [
        { at: 0, contactMs: 1, g: 0.35, modes: [{ f: 3300, ms: 4, g: 0.2 }], noise: { f: 2800, q: 0.8, attackMs: 6, ms: 18, g: 1 } },
        {
          at: 26,
          jitter: 2,
          contactMs: 0.15,
          g: 0.8,
          modes: [{ f: 2400, ms: 10, g: 1 }, { f: 4100, ms: 6, g: 0.6 }, { f: 6300, ms: 3, g: 0.3 }],
          noise: { f: 5000, q: 1.5, attackMs: 0.2, ms: 3, g: 0.2 },
        },
        { at: 31, contactMs: 0.35, g: 1, modes: [{ f: 1250, ms: 22, g: 1 }, { f: 1950, ms: 14, g: 0.6 }, { f: 210, ms: 35, g: 0.9, from: 1.25, glideMs: 5 }] },
      ],
    },
    'something closing and staying shut: a panel or door shutting, a setting locked, a lid closed',
    { intensity: 0.6 },
  ),

  // A drawer pushed shut: a soft slide rumble, then the front meets the carcass with a damped wooden thud and a
  // small rattle from inside.
  drawer: struck(
    'objects',
    1,
    {
      about: 'drawer: a soft slide, then a damped thud as it shuts, and a small rattle inside',
      level: 0.45,
      parts: [
        { at: 0, contactMs: 1, g: 0.5, modes: [], noise: { f: 900, q: 0.7, attackMs: 70, ms: 90, g: 1 } },
        {
          at: 150,
          jitter: 6,
          contactMs: 1.2,
          g: 1,
          modes: [{ f: 140, ms: 60, g: 1, from: 1.2, glideMs: 6 }, { f: 420, ms: 30, g: 0.6 }, { f: 980, ms: 15, g: 0.3 }],
          noise: { f: 1500, q: 1, attackMs: 0.5, ms: 10, g: 0.3 },
        },
        { at: 162, jitter: 3, contactMs: 0.3, g: 0.15, modes: [{ f: 2100, ms: 8, g: 1 }] },
      ],
    },
    'putting something away: a panel or tray sliding shut, a sidebar closing, items stowed',
    { intensity: 0.6 },
  ),

  // A camera shutter at about 1/10 s: the first curtain's click with the mirror slapping up, the whir of the
  // mechanism, then the second curtain and the mirror coming back down.
  shutter: struck(
    'objects',
    1,
    {
      about: 'shutter: a crisp click and mirror slap, a brief whir, then the closing click',
      level: 0.45,
      parts: [
        {
          at: 0,
          contactMs: 0.15,
          g: 0.8,
          modes: [{ f: 3600, ms: 5, g: 1 }, { f: 5800, ms: 3, g: 0.6 }, { f: 1300, ms: 10, g: 0.4 }],
          noise: { f: 6000, q: 1.2, attackMs: 0.2, ms: 4, g: 0.3 },
        },
        { at: 3, contactMs: 0.6, g: 0.7, modes: [{ f: 520, ms: 18, g: 1, from: 1.15, glideMs: 3 }, { f: 1400, ms: 9, g: 0.5 }] },
        { at: 8, contactMs: 1, g: 0.9, modes: [], noise: { f: 3200, q: 1.6, attackMs: 25, ms: 70, g: 1 } },
        { at: 100, jitter: 3, contactMs: 0.15, g: 0.9, modes: [{ f: 3100, ms: 5, g: 1 }, { f: 5200, ms: 3, g: 0.6 }, { f: 1200, ms: 10, g: 0.4 }] },
        { at: 103, contactMs: 0.6, g: 0.6, modes: [{ f: 480, ms: 20, g: 1, from: 1.15, glideMs: 3 }] },
      ],
    },
    'capturing something: a screenshot, a photo taken, a snapshot saved',
    { intensity: 0.6 },
  ),

  // A coin dropped onto a table: a thin metal disc rings at a few inharmonic modes, and bounces in shorter and
  // shorter hops before it settles.
  coin: struck(
    'objects',
    1,
    {
      about: 'coin: a small metal disc landing, ringing, and bouncing to rest',
      level: 0.24,
      parts: [0, 120, 205, 262, 298, 321, 336].map((at, i) => ({
        at,
        jitter: i ? 4 : 0,
        contactMs: 0.15,
        g: [1, 0.7, 0.5, 0.36, 0.26, 0.18, 0.12][i],
        modes: [
          { f: 4300, ms: 350, g: 1 },
          { f: 6900, ms: 250, g: 0.7 },
          { f: 9400, ms: 150, g: 0.5 },
          { f: 2700, ms: 120, g: 0.3 },
          { f: 300, ms: 15, g: 0.2 },
        ],
      })),
    },
    'money: a payment made, credit earned, something bought',
    { intensity: 0.5 },
  ),

  // A desk stapler: a spring squeezed, then the crunch of the staple going through and folding, over a heavy
  // metal body hitting the desk.
  stapler: struck(
    'objects',
    1,
    {
      about: 'stapler: a squeeze, then a crunching metal thump',
      level: 0.38,
      parts: [
        { at: 0, contactMs: 2, g: 0.3, modes: [{ f: 900, ms: 6, g: 0.2 }], noise: { f: 1800, q: 1.5, attackMs: 8, ms: 12, g: 1 } },
        {
          at: 20,
          jitter: 2,
          contactMs: 0.2,
          g: 1,
          modes: [{ f: 1700, ms: 14, g: 1 }, { f: 2900, ms: 9, g: 0.7 }, { f: 4600, ms: 5, g: 0.5 }],
          noise: { f: 3200, q: 0.6, attackMs: 0.3, ms: 14, g: 0.6 },
        },
        { at: 22, contactMs: 0.8, g: 0.9, modes: [{ f: 160, ms: 40, g: 1, from: 1.3, glideMs: 4 }, { f: 480, ms: 20, g: 0.5 }] },
        { at: 27, contactMs: 0.1, g: 0.35, modes: [{ f: 5200, ms: 3, g: 1 }] },
      ],
    },
    'attaching or pinning: pinning a message, attaching a file, fixing something in place',
    { intensity: 0.6 },
  ),

  // A pop: a small air cavity opening, whose resonance rises fast as it opens (a cork, a bubble, a lip pop).
  pop: struck(
    'objects',
    1,
    {
      about: 'pop: a small round pop whose pitch rises as it opens',
      level: 0.45,
      parts: [
        {
          at: 0,
          contactMs: 0.8,
          g: 1,
          modes: [{ f: 700, ms: 20, g: 1, from: 0.55, glideMs: 12 }, { f: 1400, ms: 8, g: 0.25, from: 0.55, glideMs: 12 }],
          noise: { f: 1200, q: 1, attackMs: 0.3, ms: 4, g: 0.2 },
        },
      ],
    },
    'something popping into view: a toast or badge appearing, a new chat bubble, a reaction added',
    { intensity: 0.6 },
  ),

  // ---- Batch 2 ----

  // A bunch of keys shaken once: three small keys and a split ring, each a thin plate with its own few bright,
  // inharmonic modes, knocking into each other in a quick, uneven cluster that thins out.
  keys: struck(
    'objects',
    2,
    {
      about: 'keys: a small bunch of keys jingling once in the hand',
      level: 0.16,
      parts: [0, 14, 31, 47, 70, 92, 121, 150, 188, 232].map((at, i) => ({
        at,
        jitter: i ? 5 : 0,
        contactMs: 0.12,
        g: [1, 0.8, 0.9, 0.6, 0.7, 0.5, 0.45, 0.35, 0.25, 0.18][i],
        modes: [
          [{ f: 3150, ms: 140, g: 1 }, { f: 5450, ms: 90, g: 0.7 }, { f: 8300, ms: 50, g: 0.45 }],
          [{ f: 3750, ms: 120, g: 1 }, { f: 6150, ms: 80, g: 0.6 }, { f: 9350, ms: 45, g: 0.4 }],
          [{ f: 2650, ms: 160, g: 1 }, { f: 4850, ms: 100, g: 0.7 }, { f: 7650, ms: 60, g: 0.5 }],
        ][i % 3],
        noise: { f: 7000, q: 1.5, attackMs: 0.1, ms: 2, g: 0.2 },
      })),
    },
    'getting in: signing in, access granted, an account unlocked',
    { intensity: 0.5 },
  ),

  // A padlock clicked shut: the hardened shackle drops into the body and its spring pawl snaps into the notch a few
  // ms later. Small, heavy steel: a sharp click with a brief metallic ring over a short, solid body knock.
  padlock: struck(
    'objects',
    2,
    {
      about: 'padlock: a steel shackle pressed home, a hard double click with a short metal ring',
      level: 0.2,
      parts: [
        {
          at: 0,
          contactMs: 0.25,
          g: 0.7,
          modes: [{ f: 2300, ms: 60, g: 1 }, { f: 3900, ms: 45, g: 0.6 }, { f: 680, ms: 25, g: 0.6, from: 1.15, glideMs: 3 }],
          noise: { f: 4000, q: 1, attackMs: 0.2, ms: 4, g: 0.3 },
        },
        {
          at: 11,
          jitter: 1,
          contactMs: 0.08,
          g: 1,
          modes: [{ f: 4400, ms: 80, g: 1 }, { f: 6900, ms: 55, g: 0.7 }, { f: 9800, ms: 30, g: 0.4 }, { f: 2900, ms: 70, g: 0.4 }],
          noise: { f: 8000, q: 1.2, attackMs: 0.1, ms: 2, g: 0.3 },
        },
      ],
    },
    'locked or made private: a file locked, a setting secured, a space made private',
    { intensity: 0.6 },
  ),

  // A cash register: the small sale bell is hit, and as it rings the drawer rolls out on its runners and hits the
  // stop, the coins inside chinking.
  register: struck(
    'objects',
    2,
    {
      about: 'register: a bright sale bell, then the cash drawer rolling out to a stop',
      level: 0.12,
      parts: [
        {
          at: 0,
          contactMs: 0.15,
          g: 1,
          modes: [1, 2.32, 4.16, 5.43, 6.8].map((r, i) => ({ f: 1760 * r, ms: [900, 650, 420, 300, 200][i], g: [1, 0.55, 0.4, 0.25, 0.15][i] })),
          noise: { f: 6000, q: 1.2, attackMs: 0.1, ms: 3, g: 0.15 },
        },
        { at: 120, contactMs: 2, g: 0.35, modes: [], noise: { f: 700, q: 0.8, attackMs: 60, ms: 70, g: 1 } },
        {
          at: 230,
          jitter: 4,
          contactMs: 1.2,
          g: 0.8,
          modes: [{ f: 190, ms: 50, g: 1, from: 1.2, glideMs: 5 }, { f: 560, ms: 25, g: 0.5 }],
          noise: { f: 1500, q: 1, attackMs: 0.5, ms: 8, g: 0.3 },
        },
        { at: 236, jitter: 2, contactMs: 0.12, g: 0.25, modes: [{ f: 4300, ms: 70, g: 1 }, { f: 6900, ms: 50, g: 0.6 }] },
        { at: 251, jitter: 3, contactMs: 0.12, g: 0.15, modes: [{ f: 3900, ms: 60, g: 1 }, { f: 6300, ms: 40, g: 0.6 }] },
      ],
    },
    'a sale made: a checkout complete, an order paid, a purchase confirmed',
    { intensity: 0.5 },
  ),

  // A typewriter's carriage return: the margin bell dings, the lever is thrown and the carriage ratchets back across
  // in a fast run of pawl clicks, then slams into its stop.
  typewriter: struck(
    'objects',
    2,
    {
      about: 'typewriter: the margin bell, a fast ratcheting return, and the carriage slamming home',
      level: 0.42,
      parts: [
        {
          at: 0,
          contactMs: 0.12,
          g: 0.8,
          modes: [{ f: 2950, ms: 450, g: 1 }, { f: 2950 * 2.71, ms: 250, g: 0.35 }, { f: 2950 * 0.53, ms: 300, g: 0.2 }],
        },
        ...[230, 248, 265, 281, 296, 310, 323, 335, 346].map((at, i) => ({
          at,
          jitter: 1.5,
          contactMs: 0.15,
          g: 0.22 + 0.03 * i,
          modes: [{ f: 3400, ms: 7, g: 1 }, { f: 5600, ms: 4, g: 0.6 }, { f: 1250, ms: 10, g: 0.4 }],
        })),
        {
          at: 362,
          jitter: 2,
          contactMs: 0.6,
          g: 1,
          modes: [{ f: 230, ms: 45, g: 1, from: 1.3, glideMs: 4 }, { f: 760, ms: 25, g: 0.6 }, { f: 2100, ms: 14, g: 0.4 }],
          noise: { f: 2500, q: 0.8, attackMs: 0.3, ms: 10, g: 0.4 },
        },
      ],
    },
    'a line or entry finished: a form row done, a note saved, a paragraph committed',
    { intensity: 0.6 },
  ),

  // A rubber stamp pressed onto paper on a desk: a soft, dull thump (the rubber is a slow contact, so no click),
  // the paper's slap, and a small tacky peel as it lifts off.
  stamp: struck(
    'objects',
    2,
    {
      about: 'stamp: a soft rubber thump on paper and a tacky lift',
      level: 0.65,
      parts: [
        {
          at: 0,
          contactMs: 4,
          g: 1,
          modes: [{ f: 125, ms: 55, g: 1, from: 1.3, glideMs: 8 }, { f: 340, ms: 25, g: 0.6 }, { f: 820, ms: 12, g: 0.25 }],
          noise: { f: 1300, q: 0.7, attackMs: 1, ms: 14, g: 0.5 },
        },
        { at: 110, jitter: 8, contactMs: 3, g: 0.22, modes: [], noise: { f: 2600, q: 1.1, attackMs: 9, ms: 18, g: 1 } },
      ],
    },
    'approved or certified: a document signed off, a request approved, an item marked done',
    { intensity: 0.6 },
  ),

  // A cup set down on its saucer: the china cup's rim and wall ring briefly at a few high modes, it rocks once on its
  // foot (two quick, softer contacts), and the saucer answers lower underneath.
  cup: struck(
    'objects',
    2,
    {
      about: 'cup: a china cup set down on its saucer, a light clink and a small rock',
      level: 0.2,
      parts: [0, 19, 33].map((at, i) => ({
        at,
        jitter: i ? 2 : 0,
        contactMs: 0.2,
        g: [1, 0.45, 0.25][i],
        modes: [
          { f: 2750, ms: 110, g: 1 },
          { f: 4650, ms: 80, g: 0.6 },
          { f: 7100, ms: 45, g: 0.35 },
          { f: 1580, ms: 140, g: 0.55 },
          { f: 420, ms: 18, g: 0.3 },
        ],
      })),
    },
    'something set down: an item dropped into place, a draft set aside, a break started',
    { intensity: 0.45 },
  ),

  // Two glass bottles clinked together: thick, round glass rings at a few strong, widely spaced modes with a long,
  // clear decay; the two bottles are slightly apart in pitch, so the ring beats a little.
  bottle: struck(
    'objects',
    2,
    {
      about: 'bottle: two glass bottles clinked together, a clear ringing toast',
      level: 0.135,
      parts: [
        {
          at: 0,
          contactMs: 0.1,
          g: 1,
          modes: [
            { f: 1870, ms: 700, g: 1 },
            { f: 1878, ms: 650, g: 0.8 },
            { f: 4950, ms: 380, g: 0.45 },
            { f: 4972, ms: 350, g: 0.35 },
            { f: 9100, ms: 160, g: 0.2 },
          ],
          noise: { f: 7000, q: 1.5, attackMs: 0.1, ms: 2, g: 0.2 },
        },
      ],
    },
    'a toast: a milestone celebrated, a deal closed, a team goal reached',
    { intensity: 0.5 },
  ),

  // A kettle's switch flicking off as it boils: the bimetal disc snaps over, throwing the plastic rocker up with a
  // hollow clack, and the switch spring buzzes for a moment inside the handle.
  kettle: struck(
    'objects',
    2,
    {
      about: 'kettle: a kettle switch snapping off, a hollow plastic clack with a sprung buzz',
      level: 0.23,
      parts: [
        { at: 0, contactMs: 0.1, g: 0.35, modes: [{ f: 5600, ms: 4, g: 1 }, { f: 8200, ms: 3, g: 0.5 }] },
        {
          at: 4,
          jitter: 1,
          contactMs: 0.5,
          g: 1,
          modes: [{ f: 1450, ms: 30, g: 1 }, { f: 2600, ms: 18, g: 0.6 }, { f: 520, ms: 40, g: 0.7, from: 1.1, glideMs: 4 }],
          noise: { f: 3000, q: 1, attackMs: 0.2, ms: 6, g: 0.3 },
        },
        { at: 6, contactMs: 0.3, g: 0.25, modes: [{ f: 3300, ms: 110, g: 1 }, { f: 3345, ms: 100, g: 0.8 }] },
      ],
    },
    'something ready: an export finished, a long task done, a build complete',
    { intensity: 0.6 },
  ),

  // A lighter's flint wheel: the thumb drags the knurled wheel over the flint, a short rasp of tiny sparking
  // scrapes, and the gas catches with a soft breath of flame.
  lighter: struck(
    'objects',
    2,
    {
      about: 'lighter: the rasp of a flint wheel, then the soft breath of a flame catching',
      level: 0.35,
      parts: [
        ...[0, 6, 11, 17, 22, 28, 33, 39].map((at, i) => ({
          at,
          jitter: 1.5,
          contactMs: 0.1,
          g: [0.6, 0.9, 1, 0.8, 0.9, 0.7, 0.5, 0.35][i],
          modes: [{ f: 6200, ms: 3, g: 1 }, { f: 3900, ms: 4, g: 0.5 }],
          noise: { f: 5500, q: 0.8, attackMs: 0.1, ms: 3, g: 0.8 },
        })),
        { at: 42, contactMs: 3, g: 0.35, modes: [], noise: { f: 650, q: 0.6, attackMs: 45, ms: 260, g: 1 } },
      ],
    },
    'starting something: a session begun, a process launched, a stream going live',
    { intensity: 0.6 },
  ),

  // Scissors cutting: each snip is the blades shearing through paper (a short rising hiss) and closing on each other
  // with a small steel click at the pivot. Two snips, the second lighter.
  scissors: struck(
    'objects',
    2,
    {
      about: 'scissors: two quick snips, a short shear and a steel click each',
      level: 0.35,
      parts: [0, 150].flatMap((at, i) => [
        { at, jitter: i ? 6 : 0, contactMs: 2, g: [0.5, 0.4][i], modes: [], noise: { f: 4200, q: 1.3, attackMs: 22, ms: 10, g: 1 } },
        {
          at: at + 26,
          jitter: i ? 6 : 0,
          contactMs: 0.12,
          g: [1, 0.75][i],
          modes: [{ f: 3700, ms: 22, g: 1 }, { f: 6100, ms: 14, g: 0.6 }, { f: 1500, ms: 12, g: 0.3 }],
        },
      ]),
    },
    'cutting: trimming a clip, splitting an item in two, cutting a selection',
    { intensity: 0.6 },
  ),
});
