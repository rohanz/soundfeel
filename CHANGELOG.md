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
  into what it can. A sound of several notes (a cue, a phrase, a chord) is moved as a whole, so it keeps its
  intervals. 0.1.0 rendered such notes as silence (a chime at note 29 at 8 kHz) or with wrong notes. Notes the
  rate can play are unchanged: the core renders sample for sample as 0.1.0 did there.
- A partial at or above 0.45 of the sample rate is left out, never folded back as a wrong note: `lift` and
  `settle` no longer play their quiet fifth where it would be past Nyquist (0.1.0 did, folded back).
- Fast repeats are judged per sound and note: the same sound at different notes in quick succession (a chord
  played as several calls) plays every note. The same sound at the same note is turned down or dropped as before.

Fixed in automatic mode (each a change from 0.1.0's behaviour)
- An assertive live region that is visually hidden (for screen readers only, such as the route announcer a
  client-side router adds to read out each new page's title) no longer plays `error` when its text changes. A
  visible `role=alert` still does.
- Content appearing under a pointer that has not moved (a client-side page change drawing a link where the mouse
  rests) no longer plays the hover sound; it plays once the mouse moves. Scrolling with the wheel or keys under a
  still mouse still sounds what arrives under it.
- A dialog added to the page hidden (an always-present lightbox, hidden by `visibility`, `opacity`,
  `aria-hidden` or `inert`) no longer plays `bloom` as it arrives.
- When one press changes several states at once (a group of switches, one turned on and another off), the element
  pressed is the one that sounds, not the first change in page order.
