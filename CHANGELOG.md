# Changelog

## 0.2.0

Added
- The extended catalogue, `soundfeel/more`: 140 more sounds in 17 families, importable whole or one family at a
  time (`soundfeel/more/<family>`), and six more materials (`soundfeel/more/materials`). It adds to the same
  instance as the core: one registry, one engine.
- `recipeOf(name)`, to start a new sound from a struck one's recipe; `Recipe.low` and `Recipe.material`.
- The `MaterialName` type, for the material options (a core material or a catalogue one's name). `Material` is
  still the core's four.
- `internals`, exported for the catalogue only. Not an API: it may change in any version.

Changed
- `soundfeel/min` is now the same module as `soundfeel` (it was the standalone minified file), so a site that
  imports both gets one instance. `dist/soundfeel.min.js` is still built, for a plain module script, and is not a
  package export.
- A note the sample rate cannot play (above 0.38 of the rate, at most 20 kHz, or under 20 Hz) is moved by octaves
  into what it can. A sound of several notes (a cue, a phrase, a chord) is moved as a whole where the rate can hold
  its span, so it keeps its intervals. 0.1.0 rendered such notes as silence (a chime at note 29 at 8 kHz) or with
  wrong notes. Where every note is playable nothing changes: over 3,450 test cases (every core sound at 8 to
  96 kHz, three keys, six notes, three seeds), the 3,357 with every note playable render byte for byte as in 0.1.0.
- A sound that renders as silence because every part is too high for a low sample rate (a clicker at pitch 4 at
  8 kHz, which 0.1.0's core could also render as silence) is rendered again an octave lower, up to three times.
- A partial at or above 0.45 of the sample rate is left out, never folded back as a wrong note: `lift` and
  `settle` no longer play their quiet fifth where it would be past Nyquist (0.1.0 did, folded back).
- `play()` keeps a sound whose computation took over 16 ms (the last 8: in the catalogue, the long pads and
  fanfares) and plays it again for the same options, key and material, so only its first play waits. Repeats of
  those are identical rather than varied.
- Fast repeats are judged per sound and note, as played (an explicit chord over the note; a note rounded to its
  degree, 1 when not given): the same sound at different notes in quick succession (a chord played as several
  calls) plays every note. The same sound at the same note is turned down or dropped as before.

Fixed in automatic mode (each a change from 0.1.0's behaviour)
- An assertive live region that is visually hidden (for screen readers only, such as the route announcer a
  client-side router adds to read out each new page's title) no longer plays `error` when its text changes. A
  visible `role=alert` still does.
- Content appearing under a pointer that has not moved (a client-side page change drawing a link where the mouse
  rests) no longer plays the hover sound; it plays once the mouse moves. Scrolling with the wheel or keys under a
  still mouse still sounds what arrives under it, including in a list that loads more as it is scrolled.
- A dialog added to the page hidden (an always-present lightbox, hidden by `display`, `visibility`, `opacity`,
  `aria-hidden` or `inert`) no longer plays `bloom` as it arrives. What counts as shown is listed in `llms.txt`.
- When one press changes several states at once (a group of switches, one turned on and another off), the element
  pressed is the one that sounds, not the first change in page order.
