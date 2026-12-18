# Changelog

## 0.3.0

Changed
- `fold` (and `bloom` with `off`, which is the fold) no longer has the soft pluck at its start: it is the reversed
  chord alone, swelling into its root. Its first 5 ms are about 16 dB quieter (20 ms, about 12 dB); its peak, its
  length and everything from 120 ms on are unchanged at the default `seconds`. This is a change to how an approved
  sound renders, made on purpose.
- The fold is now meant to be paired with a struck sound on the same press. If your site played the fold alone on
  a press and relied on the pluck to answer it at once, play a struck sound with it:
  `play('tap'); play('fold', { note: 4 })`.
- The library pairs it where a press is answered only by a fold (`fold`, or `bloom` with `off`): the pressed
  element's `click` now plays with the fold (in 0.2.0 the fold replaced the click). That is a button press that
  closes a dialog (a `<dialog>` closing, or a `role=dialog` removed), a button whose own click handler plays only
  the fold (also a button with a state, such as `aria-pressed`, when its state did not change or changed without a
  sound of its own), and an element whose `data-sound-press` is a fold. If anything else was played for the press
  (your handler's `play('tap')`, a state change's `toggle`), there is no automatic click, as before.
- A button that removes itself from the page as it is pressed (a modal's close button removing the modal) now
  clicks; 0.2.0 could no longer find it when the click arrived. Everything a press plays (whether it may sound,
  which sound, its `data-sound-*` options) is read as it is pressed, before the page's own handler runs: a link
  whose handler removes its `data-sound-press` (marking it the current page) plays the sound it had, where 0.2.0
  was silent or fell back to `click`. Elements inside a shadow root are judged by their host, as in 0.2.0. A
  press that no listener saw begin (the handler calls `init()` for the first time, or widens its `root` to reach
  the element) is decided as its click reaches the new listener, as in 0.2.0. One difference stays: a press the
  running instance decided plays nothing (automatic mode off) still plays nothing if its handler calls `init()`
  turning automatic mode on; 0.2.0 clicked.
- Known limit: which sounds answered a press is judged by time, not tracked per press, so two presses under 10 ms
  apart (scripted clicks) can be credited with each other's sounds.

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
