// Percussion: a small drum kit for playful and rhythmic interfaces (rhythm games, beat makers, timers that count in
// beats). All untuned: `pitch` makes the drum bigger or smaller. Drums with a skin or a shell are struck recipes
// (so they follow the material, as a drum made of something else would); the noise-only ones (hats, shaker, clap)
// are textures, which render as written whatever the material.
import { family, struck, texture, type Entry } from './kit';

export const percussion: Record<string, Entry> = family({
  // A kick drum: a big loose skin hit by a felt beater. The skin's pitch drops fast as the first big push relaxes
  // (the "boom" sweeping down), with the beater's click on top so it is heard on small speakers.
  kick: struck(
    'percussion',
    3,
    {
      about: 'kick: a bass drum, a deep thump that drops in pitch, with a soft beater click',
      level: 0.38,
      parts: [
        {
          at: 0,
          contactMs: 2,
          g: 1,
          modes: [{ f: 58, ms: 280, g: 1, from: 2.6, glideMs: 22 }, { f: 120, ms: 70, g: 0.35, from: 1.8, glideMs: 15 }],
          noise: { f: 3000, q: 0.9, attackMs: 0.3, ms: 8, g: 3 },
        },
      ],
    },
    'the downbeat: a hit on the main beat of a rhythm game, the first beat of a bar in a beat maker',
    { intensity: 0.7 },
  ),

  // A snare drum: a tight top skin (two low modes) and the wires under the bottom skin, which buzz as a burst of
  // bright noise that outlasts the skin.
  snare: struck(
    'percussion',
    3,
    {
      about: 'snare: a tight drum crack with a bright, rattling buzz of wires',
      level: 0.21,
      parts: [
        {
          at: 0,
          contactMs: 0.5,
          g: 1,
          modes: [{ f: 185, ms: 90, g: 1, from: 1.15, glideMs: 8 }, { f: 330, ms: 60, g: 0.6 }],
          noise: { f: 4200, q: 0.6, attackMs: 0.5, ms: 170, g: 1.4 },
        },
      ],
    },
    'the backbeat: an off-beat hit in a rhythm game, a strong accent in a beat maker',
    { intensity: 0.65 },
  ),

  // A closed hi-hat: two cymbals held together, so the hit is a tight, very high tick of metal noise.
  hihat: texture(
    'percussion',
    3,
    {
      about: 'hihat: a closed hi-hat, a tight, very high metallic tick',
      level: 0.28,
      parts: [
        {
          at: 0,
          contactMs: 0.1,
          g: 1,
          modes: [{ f: 6100, ms: 35, g: 0.3 }, { f: 8300, ms: 30, g: 0.25 }, { f: 9900, ms: 25, g: 0.2 }],
          noise: { f: 9500, q: 1.2, attackMs: 0.1, ms: 40, g: 1 },
        },
      ],
    },
    'the pulse between beats: off-beats in a rhythm game, the subdivisions of a beat maker or a metronome',
    { intensity: 0.6 },
  ),

  // An open hi-hat: the same cymbals let ring apart, so the metal noise washes on for a while and the pitch is lower.
  openhat: texture(
    'percussion',
    3,
    {
      about: 'openhat: an open hi-hat, a sizzling metallic wash that rings on',
      level: 0.125,
      parts: [
        {
          at: 0,
          contactMs: 0.15,
          g: 1,
          modes: [{ f: 5300, ms: 380, g: 0.25 }, { f: 7400, ms: 330, g: 0.2 }, { f: 8900, ms: 300, g: 0.15 }],
          noise: { f: 8000, q: 0.9, attackMs: 0.5, ms: 420, g: 1 },
        },
      ],
    },
    'an accent that lingers: the last beat of a bar, a lift into a new section in a rhythm game',
    { intensity: 0.6 },
  ),

  // A rimshot: the stick hits the rim and the skin at once, a hard crack of the metal hoop over the drum's body.
  rimshot: struck(
    'percussion',
    3,
    {
      about: 'rimshot: a sharp, ringing crack of stick on a drum rim',
      level: 0.22,
      parts: [
        {
          at: 0,
          contactMs: 0.12,
          g: 1,
          modes: [
            { f: 1650, ms: 45, g: 1 },
            { f: 2480, ms: 35, g: 0.6 },
            { f: 410, ms: 80, g: 0.7, from: 1.1, glideMs: 5 },
            { f: 3700, ms: 20, g: 0.3 },
          ],
          noise: { f: 3000, q: 0.8, attackMs: 0.1, ms: 25, g: 0.6 },
        },
      ],
    },
    'a sharp accent: a perfect hit in a rhythm game, a punchline, a beat maker cue',
    { intensity: 0.65 },
  ),

  // A hand clap: a few people (or one pair of hands) never land at once, so it is three quick slaps of bandpassed
  // noise and then the room's short tail.
  clap: texture(
    'percussion',
    3,
    {
      about: 'clap: a hand clap, a few slaps landing together with a short room tail',
      level: 0.225,
      parts: [
        { at: 0, jitter: 1, contactMs: 0.5, g: 0.8, modes: [], noise: { f: 1500, q: 2.5, attackMs: 0.2, ms: 7, g: 1 } },
        { at: 11, jitter: 1.5, contactMs: 0.5, g: 0.9, modes: [], noise: { f: 1300, q: 2.5, attackMs: 0.2, ms: 7, g: 1 } },
        { at: 23, jitter: 1.5, contactMs: 0.5, g: 0.9, modes: [], noise: { f: 1650, q: 2.5, attackMs: 0.2, ms: 7, g: 1 } },
        { at: 34, jitter: 1.5, contactMs: 0.5, g: 1, modes: [{ f: 950, ms: 18, g: 0.6 }], noise: { f: 1400, q: 1.2, attackMs: 0.2, ms: 50, g: 1 } },
        // The room answering: a broad, quieter tail.
        { at: 36, contactMs: 1, g: 0.35, modes: [], noise: { f: 2200, q: 0.7, attackMs: 5, ms: 240, g: 1 } },
      ],
    },
    'applause in one hit: a round won, a streak, the backbeat in a playful rhythm',
    { intensity: 0.6 },
  ),

  // A shaker: seeds in a tube thrown one way then back, each throw a smear of fine grains that swells and stops.
  shaker: texture(
    'percussion',
    3,
    {
      about: 'shaker: a seed shaker thrown forward and back, a soft gritty swish',
      level: 0.185,
      parts: [
        { at: 0, contactMs: 1, g: 0.6, modes: [], noise: { f: 6500, q: 1, attackMs: 35, ms: 45, g: 1 } },
        { at: 95, jitter: 3, contactMs: 1, g: 1, modes: [], noise: { f: 7000, q: 1, attackMs: 18, ms: 55, g: 1 } },
      ],
    },
    'a soft, busy pulse: a timer counting in beats, a waiting loop in a game, a light rhythmic accent',
    { intensity: 0.6 },
  ),

  // A tom: a mid-sized drum, a skin that rings with a clear falling pitch (lower and longer than the snare, no wires).
  tom: struck(
    'percussion',
    3,
    {
      about: 'tom: a round, singing drum hit that falls slightly in pitch',
      level: 0.34,
      parts: [
        {
          at: 0,
          contactMs: 0.8,
          g: 1,
          modes: [{ f: 125, ms: 420, g: 1, from: 1.3, glideMs: 40 }, { f: 125 * 1.59, ms: 200, g: 0.4 }, { f: 125 * 2.14, ms: 120, g: 0.25 }],
          noise: { f: 2200, q: 0.8, attackMs: 0.3, ms: 10, g: 1.5 },
        },
      ],
    },
    'a fill: steps of a drum roll, a level transition, a dramatic beat in a game',
    { intensity: 0.65 },
  ),

  // A tambourine: a shake of small brass jingles in a frame. Each pair of jingles rings at its own high pitches and
  // they land a few ms apart, so the hit is a bright, scattered shimmer.
  tambourine: struck(
    'percussion',
    3,
    {
      about: 'tambourine: a bright jangle of small metal jingles',
      level: 0.12,
      parts: [0, 6, 13, 22, 34].map((at, i) => ({
        at,
        jitter: 2,
        contactMs: 0.15,
        g: [1, 0.8, 0.7, 0.55, 0.4][i],
        modes: [
          { f: [4200, 4650, 3900, 5100, 4400][i], ms: 160, g: 1 },
          { f: [6900, 7400, 6300, 7900, 7100][i], ms: 110, g: 0.7 },
          { f: [9800, 10600, 9300, 11200, 10100][i], ms: 70, g: 0.4 },
        ],
        noise: { f: 8000, q: 1, attackMs: 0.2, ms: 15, g: 0.3 },
      })),
    },
    'a festive accent: a celebration in a game, a bonus collected, a party or holiday theme',
    { intensity: 0.6 },
  ),

  // A conga: a tall hand drum struck open, a warm low-mid tone with the palm's slap on top, bending down a little
  // as the skin, stretched by the hit, settles.
  conga: struck(
    'percussion',
    3,
    {
      about: 'conga: an open hand-drum tone, warm and bouncy',
      level: 0.195,
      parts: [
        {
          at: 0,
          contactMs: 1.4,
          g: 1,
          modes: [{ f: 330, ms: 260, g: 1, from: 1.06, glideMs: 25 }, { f: 330 * 1.52, ms: 120, g: 0.35 }, { f: 330 * 2.3, ms: 60, g: 0.2 }],
          noise: { f: 1300, q: 1, attackMs: 0.5, ms: 12, g: 0.8 },
        },
      ],
    },
    'a light, bouncy beat: steps of a playful rhythm, a friendly turn in a game, a step in a beat maker',
    { intensity: 0.6 },
  ),
});
