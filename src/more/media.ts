// Media: playback controls. The transport keys (play, pause, stop, skip) are the keys of a tape deck, in the core's
// strike model, so they follow the site's material; rewind, record, mute and volume add electronic tones (`electronic` in
// system.ts) where a real machine would make one: a spooling whine, a record beep, a tuned step.
import { family, k, struck, type Entry } from './kit';
import { BEEP, click, electronic, noise, SOFT } from './system';

const { CHIME_LOW } = k.registers;

/** Tape hiss under rewind's whine: broad, bright noise swelling over a quarter second as the tape speeds past. */
const HISS = { about: 'hiss', level: 1, parts: [{ at: 0, contactMs: 1, g: 1, modes: [], noise: { f: 4000, q: 0.6, attackMs: 180, ms: 140, g: 1 } }] };

export const media: Record<string, Entry> = family({
  // A tape deck's play key: the key goes down, the pinch roller engages with a low clunk a moment later, and the
  // capstan motor whirs briefly as the tape starts to move.
  play: struck(
    'media',
    4,
    {
      about: 'play: a key pressed, a low clunk as the mechanism engages, and a brief motor whir',
      level: 0.3,
      parts: [
        { at: 0, contactMs: 0.4, g: 0.6, modes: [{ f: 1900, ms: 8, g: 1 }, { f: 3300, ms: 5, g: 0.5 }], noise: { f: 3000, q: 1.2, attackMs: 0.3, ms: 3, g: 0.3 } },
        { at: 18, jitter: 2, contactMs: 0.8, g: 1, modes: [{ f: 260, ms: 40, g: 1, from: 1.2, glideMs: 5 }, { f: 750, ms: 20, g: 0.5 }] },
        { at: 26, contactMs: 1, g: 0.35, modes: [{ f: 420, ms: 160, g: 0.4, from: 0.6, glideMs: 70 }], noise: { f: 650, q: 1.2, attackMs: 40, ms: 120, g: 1 } },
      ],
    },
    'starting playback: play on a video, an audio clip or a slideshow',
    { intensity: 0.6 },
  ),

  // A tape deck's pause key: a lighter key that latches halfway, its little catch spring pinging thinly. No clunk
  // and no motor, so it is not play reversed.
  pause: struck(
    'media',
    4,
    {
      about: 'pause: a light key catching halfway, with a thin ping from its spring',
      level: 0.2,
      parts: [
        { at: 0, contactMs: 0.3, g: 1, modes: [{ f: 2600, ms: 6, g: 1 }, { f: 4200, ms: 4, g: 0.5 }], noise: { f: 4000, q: 1.2, attackMs: 0.2, ms: 2, g: 0.2 } },
        { at: 22, jitter: 2, contactMs: 0.2, g: 0.45, modes: [{ f: 3400, ms: 45, g: 1 }, { f: 5150, ms: 25, g: 0.4 }] },
      ],
    },
    'holding playback: pause on a video, an audio clip or a slideshow',
    { intensity: 0.6 },
  ),

  // A tape deck's stop key: a heavy key whose mechanism lets go with a deep thunk, and loose parts rattling after.
  stop: struck(
    'media',
    4,
    {
      about: 'stop: a heavy key, a deep thunk as the mechanism lets go, and a small rattle after',
      level: 0.35,
      parts: [
        { at: 0, contactMs: 0.5, g: 0.7, modes: [{ f: 1500, ms: 10, g: 1 }, { f: 2600, ms: 6, g: 0.5 }] },
        { at: 6, contactMs: 1.2, g: 1, modes: [{ f: 150, ms: 55, g: 1, from: 1.3, glideMs: 5 }, { f: 420, ms: 25, g: 0.5 }], noise: { f: 900, q: 0.8, attackMs: 0.5, ms: 8, g: 0.3 } },
        ...[30, 46, 61].map((at, i) => ({ at, jitter: 2, contactMs: 0.15, g: [0.22, 0.15, 0.1][i], modes: [{ f: 5200 - 400 * i, ms: 4, g: 1 }] })),
      ],
    },
    'ending playback for good: stop, closing a player, ending a call or a presentation',
    { intensity: 0.6 },
  ),

  // A quick forward flick of air, then the key landing crisply: jumping on to the next thing.
  skip: struck(
    'media',
    4,
    {
      about: 'skip: a quick forward flick of air, then a crisp key landing',
      level: 0.35,
      parts: [
        { at: 0, contactMs: 1, g: 0.5, modes: [], noise: { f: 1700, q: 2, attackMs: 5, ms: 12, g: 1 } },
        { at: 12, contactMs: 1, g: 0.7, modes: [], noise: { f: 3400, q: 2, attackMs: 5, ms: 12, g: 1 } },
        { at: 30, jitter: 1.5, contactMs: 0.2, g: 1, modes: [{ f: 2900, ms: 7, g: 1 }, { f: 4700, ms: 4, g: 0.6 }, { f: 900, ms: 12, g: 0.4 }] },
      ],
    },
    'jumping to the next item: next track, next video, skip ahead',
    { intensity: 0.6 },
  ),

  // A tape rewinding: a key click, then the spool's whine rising as the reels speed up, over a bed of tape hiss,
  // stopping after about a third of a second.
  rewind: electronic(
    'media',
    'rewind: a key click, then a thin whine rising quickly as tape spools back',
    'going back: rewind, skip back a few seconds, scrub to the start',
    { level: 0.05, wet: 0, extra: (o, c) => [click('click', o, c, 0, 1.2, { intensity: 0.5 }), noise(HISS, o, c, 0.012, 0.3)] },
    (o) => [{ at: 0.012, f: 1500 * (o.pitch ?? 1), from: 0.4, glide: 0.3, partials: [[1, 1], [2, 0.45], [3, 0.2]], attack: 0.08, hold: 0.2, decay: 0.08 }],
  ),

  // A key pressed home, then one short hollow beep: the record light coming on.
  record: electronic(
    'media',
    'record: a key pressed home, then one short hollow beep',
    'recording begins: a microphone armed, a voice note or screen capture started',
    { level: 0.035, wet: 0.1, extra: (o, c) => [click('click', o, c, 0, 1, { intensity: 0.6, pitch: 0.85 })] },
    (o, c) => [{ at: 0.03, f: k.noteIn(c.key, (o.note ?? 1) + 4, CHIME_LOW, c.sampleRate), partials: BEEP, attack: 0.004, hold: 0.13, decay: 0.08 }],
  ),

  // A short tone stopped dead by a soft felt damper: sound cut off. With `off`, quieter, for unmuting.
  mute: electronic(
    'media',
    'mute: a short tone stopped dead by a soft padded thump',
    'silencing: muting a microphone, a video or a tab (off for unmuting)',
    { level: 0.05, wet: 0, extra: (o, c) => [click('tap', o, c, 0.072, 0.45, { intensity: 0.5, pitch: 0.7 })] },
    (o, c) => [{ at: 0, f: k.noteIn(c.key, (o.note ?? 1) + 4, CHIME_LOW, c.sampleRate), partials: SOFT, attack: 0.004, hold: 0.07, decay: 0.012 }],
  ),

  // One short round blip that drops a little into its note (a soft pop), tuned: played on rising degrees, a series of steps climbs, as a volume control's does.
  volume: electronic(
    'media',
    'volume: one short round blip dropping into its note, tuned, so a run of them climbs or falls',
    'one step of a level control: volume up or down, brightness, zoom (play note 1, 2, 3 as it rises)',
    { level: 0.05, wet: 0 },
    (o, c) => [{ at: 0, f: k.noteIn(c.key, o.note ?? 1, CHIME_LOW, c.sampleRate), from: 1.3, glide: 0.012, partials: [[1, 1], [2, 0.3], [3, 0.1]], attack: 0.002, hold: 0.012, decay: 0.07 }],
  ),
});
