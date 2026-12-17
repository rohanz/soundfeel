// Messages: chat and calls. Soft rounded tones from the small voice synth in game.ts, tuned to the site's key from
// `note`, plus one struck recipe (typing). Distinct from the core's send (a swish) and notify (two bells): these
// are for a conversation already open, where something lighter fits.
import { family, k, struck, type Entry } from './kit';
import { synth } from './game';

const M = 'messages' as const;
// A rounded tone: a sine with a whisper of 2nd and 3rd harmonics, so `tone` has something to brighten.
const ROUND = [1, 0.12, 0.05];

export const messages: Record<string, Entry> = family({
  // Two soft bubbly notes a third apart, each bending up into pitch as a water drop does.
  incoming: synth(
    M,
    'incoming: two soft bubbly notes rising a third, each bending up into its pitch',
    'a message received in an open conversation: a reply arriving in a chat, a new comment in a thread',
    { level: 0.06, wet: 0.2, low: k.registers.TINE_LOW },
    ({ n }) => [
      { at: 0, dur: 0.16, f: n(1) * 0.7, to: n(1), glide: 0.02, wave: ROUND, t60: 0.16, attack: 0.003 },
      { at: 0.085, dur: 0.22, f: n(3) * 0.7, to: n(3), glide: 0.02, wave: ROUND, t60: 0.22, attack: 0.003 },
    ],
  ),

  // A quick upward flick: one tone sweeping up a sixth in 60 ms and stopping short.
  outgoing: synth(
    M,
    'outgoing: a quick soft tone flicking upward and stopping short',
    'a message sent in an open conversation: a chat reply posted, a comment submitted',
    { level: 0.06 },
    ({ n }) => [{ at: 0, dur: 0.11, f: n(1), to: n(6), glide: 0.06, wave: ROUND, t60: 0.15, attack: 0.003 }],
  ),

  // Three soft muffled taps, like fingertips on a quiet keyboard. Leaves room before its end, so played on a
  // repeat it reads as continuous typing.
  typing: struck(
    M,
    4,
    {
      about: 'typing: three soft muffled taps, fingertips on a quiet keyboard',
      level: 0.48,
      parts: [0, 95, 175].map((at, i) => ({
        at,
        jitter: 12,
        contactMs: 1.2,
        g: [0.8, 1, 0.7][i],
        modes: [{ f: 950, ms: 14, g: 1, from: 1.15, glideMs: 3 }, { f: 1900, ms: 7, g: 0.4 }, { f: 330, ms: 18, g: 0.5 }],
        noise: { f: 2200, q: 0.8, attackMs: 0.5, ms: 5, g: 0.25 },
      })),
    },
    'someone else is typing: a reply being written, a person or agent composing (repeat it while they type)',
    { intensity: 0.45 },
  ),

  // A bright two-strike ping on one high note, the second firmer: you, specifically.
  mention: synth(
    M,
    'mention: a bright double ping on one high note, the second strike firmer',
    'you were named: a mention or a direct reply to you, an assignment, a tag',
    { level: 0.05, wet: 0.4 },
    ({ n }) =>
      [0, 0.1].flatMap((at, i) => [
        { at, dur: 0.5, f: n(8), wave: [1, 0.3, 0.1], t60: 0.55, attack: 0.002, g: i ? 1 : 0.65 },
        { at, dur: 0.05, f: n(8) * 2.76, t60: 0.05, attack: 0.001, g: i ? 0.35 : 0.25 },
      ]),
  ),

  // One ring of a soft electronic phone ringer: a tone trilling fast between two notes a third apart, swelling in
  // and out. `seconds` sets how long the ring lasts.
  ring: synth(
    M,
    'ring: one soft electronic phone ring, a fast warbling trill between two notes',
    'an incoming call: a voice or video call ringing, someone asking to join a live session',
    { level: 0.04, seconds: 1.1, intensity: 0.4 },
    ({ n, secs }) => {
      // Alternating 60 ms notes, overlapping slightly, so the trill is smooth rather than clicky.
      const count = Math.max(1, Math.round(secs / 0.06));
      return Array.from({ length: count }, (_, i) => ({
        at: 0.06 * i,
        dur: 0.07,
        f: n(i % 2 ? 10 : 8),
        wave: [1, 0, 0.2, 0, 0.06],
        attack: 0.01,
        g: Math.min(1, (i + 1) / 4, (count - i) / 4),
      }));
    },
  ),

  // Two short dull beeps falling a fifth to the root, then nothing: the line closed.
  hangup: synth(
    M,
    'hangup: two short dull beeps falling a fifth, a call ending',
    'a call or live session ended: hanging up, leaving a meeting, a connection closed by the other side',
    { level: 0.05, low: k.registers.GLIDE_LOW },
    ({ n }) => [
      { at: 0, dur: 0.12, f: n(5), wave: [1, 0, 0.25, 0, 0.08], attack: 0.006 },
      { at: 0.16, dur: 0.2, f: n(1), wave: [1, 0, 0.25, 0, 0.08], attack: 0.006, t60: 0.6 },
    ],
  ),

  // A springy boing: a tone whose pitch wobbles wide and settles as it fades, like something bouncing into place.
  reaction: synth(
    M,
    'reaction: a short springy boing that wobbles and settles, something landing with a bounce',
    'a reaction landed: an emoji reaction added to a message, a like, a quick acknowledgement',
    { level: 0.06, wet: 0.2 },
    ({ n }) => [
      { at: 0, dur: 0.35, f: n(5) * 1.4, to: n(5), glide: 0.15, wave: [1, 0.5, 0.3, 0.2, 0.1], vib: [14, 150, 0.15], t60: 0.35, attack: 0.002 },
    ],
  ),
});
