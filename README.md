<p align="center">
  <img src="https://raw.githubusercontent.com/rohanz/soundfeel/main/assets/logo/lockup.svg" alt="soundfeel" width="340">
</p>

# soundfeel

Interface sounds for the web, computed in the browser: no audio files. Clicks, detents and switches come from a
physical model of a small object being struck; chimes, swells and pads are tuned to one key you choose, so every
sound on a page is in tune with the others. Each hit varies slightly, as a real one does.

It is for adding a small amount of tasteful sound to a site: a click as the pointer lands on a link, a chord as you
change section, a switch that sounds like a switch. It takes care of the browser behaviour (audio only after a
gesture, an on/off switch that is remembered, quiet when the tab is in the background, no clipping when many sounds
land at once) and its defaults are quiet.

Modal synthesis is textbook, and there are other small synth libraries for the web (ZzFX, jsfxr). This one is
for interface sound specifically: physically modelled, varied, tunable sounds with a musical system and sensible
defaults.

23 core sounds in 16 KB, minified and gzipped. With the optional extended catalogue, 163 built-in sounds and 10
materials. No runtime dependencies. ESM with types.

## Install

```sh
npm install soundfeel
```

Or, without a build step, copy `dist/soundfeel.min.js` (one file, no imports, with its licence in the first line;
copy `LICENSE` beside it too) into your site and import it from a module script, served over http(s): browsers do
not load module scripts from `file://`. With a bundler, import `soundfeel`: `soundfeel/min` is kept for 0.1.0 code
and is now the same module, so a site cannot end up with two copies. The minified file is for a plain module
script only, never beside an import of `soundfeel`.

## Quick start

```html
<button type="button" data-sound-toggle>sound</button>

<script type="module">
  import { init } from './soundfeel.min.js';
  init({ key: 'C major', enabled: false }); // off until the visitor turns it on (true: on); a remembered choice wins
</script>
```

That is the whole setup. Automatic mode decides what each ordinary element sounds like from what it is (element
type, role and ARIA state). Sound starts at the visitor's first press or key (browsers allow nothing sooner), the
switch turns it on and off and remembers the choice, and elements added later sound too. `init({ debug: true })`
logs every sound as it plays or is skipped, and why.

**Call `init()` before anything calls `play()`.** `play()` with no `init()` first starts the library with its
defaults, sound on, so a quick test needs no setup. A site with its own sound switch, or any option of its own
(`enabled: false`, a key, a material), must call `init()` with them first, on every page, before any code of its
own plays a sound.

Changes between versions are in `CHANGELOG.md`.

## Automatic mode

On by default; `init({ auto: false })` turns it off. It is sparse on purpose:

- Navigation links (in `nav`, a menu or the page's header) and heading links such as card titles click on hover
  (`detent`). Links in running text, footers and lists are silent, and no link sounds on press: a page that
  clicks as you read is noise, and a press sound on a link that loads a page is cut off.
- Buttons click when pressed (`click`), unless the press does something with its own sound: a toggle button, a
  switch or a checkbox sounds like a switch (`toggle`, softer and lower turning off); disclosures and dialogs open
  and close with a swell (a press that closes a dialog also clicks: the fold starts quiet); a submit refused by
  validation plays `error`. One sound per action (decided by timing; the exact rules are in `llms.txt`).
- Radios, selects and tabs `tap`; sliders with a few steps `tick` at each; urgent alerts (`role=alert`) shown on
  the page play `error` (one visually hidden for screen readers alone, such as a client-side router's route
  announcer, does not); drag and drop plays `pickup` and `knock`.
- Nothing for typing, focus, scrolling, fine sliders, polite status messages or disabled controls, nor for content
  that appears under a pointer that has not moved (a client-side page change): hover waits for the mouse to move.
  When one press changes several states (a group of switches), the element pressed is the one that sounds.

The full mapping is in `llms.txt`. What is left is taking away and overriding:

| attribute | effect |
| --- | --- |
| `data-sound-off` | silences automatic sound on the element and everything inside it (not attributes inside it, nor `play()`) |
| `data-sound-hover`, `-press`, `-change` or `-toggle` | the element is wired by its attributes only; automatic mode leaves it alone |
| `data-sound-note`, `-pitch` (and the tuning attributes) | shape the sound the element makes, automatic or not, e.g. `data-sound-pitch="1.3"` for a smaller click on a small link |

## Attributes and code

**Attributes** override automatic mode, or wire everything by hand with `auto: false`:

| attribute | plays when | empty value means |
| --- | --- | --- |
| `data-sound-hover="detent"` | the pointer arrives on the element (mouse only, including when the visitor scrolls it under a still pointer; not when the page puts it there, until the mouse moves; not again while the pointer stays within it) | `detent` |
| `data-sound-press="click"` | the element is clicked or activated by keyboard | `click` |
| `data-sound-change="toggle"` | a checkbox, radio, select, `<details>` or `<dialog>` changes, or `aria-pressed`, `aria-checked`, `aria-expanded`, `aria-selected` flips. Turning off plays a softer, lower version (`lift` falls instead) | `toggle` |
| `data-sound-note="3"` | with any of the above: the scale degree for tuned sounds | |
| `data-sound-pitch="1.3"` | with any of the above: object size for mechanical sounds (1.3 = a smaller part) | |
| `data-sound-intensity`, `-level`, `-ring`, `-tone`, `-seconds`, `-wet` | with any of the above: how hard, how loud, and tuning by ear (see below) | |
| `data-sound-toggle` | on a button: it becomes the sound on/off switch and gets `aria-pressed` | |

There is no attribute for a sound's off version (`data-sound-off` silences; it does not choose the off version).
The off version plays by itself when a state turns off (`data-sound-change`), or from code: `play('toggle', { off: true })`.

**Code.** Play a named sound with a few plain options:

```js
import { play } from 'soundfeel';
play('success');
play('tinkle', { note: 5 });            // the fifth note of the key
play('knock', { intensity: 0.8 });      // harder: louder and brighter
play('fold', { note: 4, level: 0.7 });  // the chord on degree 4, a little quieter
```

The fold starts quiet, so on a press it is paired with a struck sound at the same moment:
`play('tap'); play('fold', { note: 4 })`. Automatic mode and `data-sound-press="fold"` add the `click` for you.

**Materials.** One setting changes what every mechanical sound is made of:

```js
init({ material: 'wood' }); // 'plastic' (default, the sounds as designed), 'wood', 'metal', 'glass'
```

The material changes the model, not the output: how long the resonances ring, how much faster high ones die than
low ones, how they are spaced, the contact and its rub. Measured over the mechanical sounds, at matched loudness
(within 0.4 dB on average): wood rings about a quarter shorter and is duller (spectral centroid 2.0 kHz against
plastic's 2.5); metal rings about twice as long (125 ms to -60 dB against 64) and is a little brighter (2.7 kHz);
glass rings nearly as long as metal and is the brightest (3.0 kHz). `error` follows the material (it is two
notches, the heavier detent); chimes, swells and the other cues stay as they are: they are tuned notes, and the material is the
character of the things being pressed. All four were chosen by ear; plastic suits most sites, and the others
suit a site whose look calls for them. The extended catalogue adds six more (see below).

**Custom.** Your own mechanical sound from the same recipe type the built-ins use, an explicit chord, or your own scale:

```js
import { define, play, init } from 'soundfeel';
define('cabinet', {
  about: 'a cabinet door catch',
  level: 0.4,
  parts: [{ at: 0, contactMs: 0.3, g: 1, modes: [{ f: 1800, ms: 10, g: 1 }, { f: 300, ms: 20, g: 0.5 }] }],
});
play('cabinet');
play('bloom', { chord: ['A3', 'E4', 'G4', 'C5', 'D5'] });
init({ key: { tonic: 'D', scale: [0, 2, 4, 7, 9] } }); // D major pentatonic
```

## The palette

| sound | family | what it is | use it for |
| --- | --- | --- | --- |
| `detent` | mechanical | a ratchet: faint lift, then a dry snap | the hover sound, site-wide |
| `notch` | mechanical | a heavier detent, one step of a weighted dial | a step that lands: stepper, pager, slider value |
| `rocker` | mechanical | a chunky switch, two clicks, the second lower | turning a setting or panel on and off |
| `tine` | mechanical | one plucked tooth of a music box, tuned | notes of a toy keyboard, a sequence of items |
| `click` | mechanical | a tactile button pressed home | a button press: submit, add, confirm |
| `tap` | mechanical | a fingertip on a hard panel, soft and dull | light presses: tabs, chips, segmented controls |
| `knock` | mechanical | a knuckle on wood, a solid low thud | something solid arriving: a drop, a drawer closing |
| `toggle` | mechanical | a small lever switch, scrape then sprung snap | a checkbox or switch changing state |
| `tick` | mechanical | one step of a small, light dial; the quietest | a slider with few steps, a stepper, a progress step |
| `copy` | mechanical | a small clip snapping shut, two light snaps | copying to the clipboard, duplicating |
| `pickup` | mechanical | a piece lifted off a surface, scrape then tick | starting a drag (`knock` is the drop) |
| `dismiss` | mechanical | a short soft swish falling away | closing a toast, removing a chip or filter |
| `send` | mechanical | a short soft swish rising away | sending a message, a form, a share |
| `discard` | mechanical | a swish down, then a soft knock in the bin | deleting, moving to the bin |
| `tinkle` | chime | a small glassy note, rings half a second | something appearing or completing |
| `bell` | chime | a small tuned bell with a slow warble | a message or reminder: attention without alarm |
| `fold` | swell | a chord in reverse, swelling into its root; starts quiet | going to a section (one chord degree per section), paired with a struck sound on a press |
| `bloom` | swell | the same chord struck low to high and left to ring | opening something: an article, a dialog (off: the fold, closing) |
| `lift` | swell | one soft tone sliding up an octave | forward or up: next, expand, send |
| `settle` | swell | one soft tone sliding down an octave | back or down: previous, collapse, dismiss |
| `success` | cue | three tinkle notes rising through the chord | a task finished well |
| `error` | cue | two heavy detents, the second lower | something refused |
| `notify` | cue | two bell notes rising a fourth | something arrived that the visitor did not cause |
| `pad()` | (a function) | a soft held chord that slowly drifts | an ambient bed under one section, very sparingly |

Every sound was chosen by ear. The demo page plays every sound in every material; it is in the source repository,
not the npm package: clone github.com/rohanz/soundfeel, then `npm install` and `npm run demo`.

## Tuning by ear

For a site owner who listens and wants to adjust: `pitch` (size) and `ring`, `tone` for the mechanical sounds,
`seconds` for the swells (fold, bloom, lift, settle), `ring` for the chimes, and `wet` (reverb) for any sound,
though only the chimes and cues have reverb by default. Every sound responds to some of these; the table in
`llms.txt` says which. On `play()`; as attributes (`data-sound-ring`, `-tone`, `-seconds`, `-wet`); or once per
site:

```js
init({ tuning: { detent: { pitch: 1.1, ring: 0.8 } } }); // a smaller, drier hover sound everywhere
```

Leave them alone otherwise: the defaults are the tested ones. The demo page has every dial and writes this line
for what you hear. Details in `llms.txt`.

## Using it well

- Sound for things that happen, not for continuous movement: nothing follows scrolling, dragging or typing as it
  goes (a link arriving under the pointer as the page scrolls is a thing that happens, and clicks once).
- Fewer is better. Automatic mode is already sparse; most of the remaining work is taking sounds out with
  `data-sound-off`.
- One hover sound for the whole site. For small links use the same sound smaller (`data-sound-pitch="1.3"`), not a
  different sound.
- Do not mark both a card and the links inside it: hover already treats everything inside a marked element as one.
- Keep the defaults quiet: keep `level` at or under 1.
- Always give a visible switch (`data-sound-toggle`), and do not give the switch a sound of its own.
- One key per site. Give each section its own chord degree (`data-sound-note`) so moving between them is a small
  harmonic change, not a jump.
- On a site where links load a new page, a press sound on a link is cut off as the page unloads. Use hover sounds
  on such links; keep press and swell sounds for buttons and client-side navigation.
- `prefers-reduced-motion` is about motion, not sound. If the site's owner wants it to mean silence, pass
  `allow: () => !matchMedia('(prefers-reduced-motion: reduce)').matches`.

## Extended catalogue

The 23 sounds above are the default, and the only ones automatic mode uses. When a site wants a specific sound or
character they do not have (a coin for payments, a marimba, playful game cues), the extended catalogue brings the
built-in sounds to 163: 140 more in 17 families (objects, instruments, percussion, textures, nature, toys, game,
messages, navigation, input, media, system, timers, motifs, sequences, swells, pads) and six more materials (<!-- catalogue-material-names: generated by `npm run options-table` -->rubber, ceramic, paper, stone, brass, terracotta<!-- catalogue-material-names end -->), ten in all. They play through the same `play()`, attributes and options.

```js
import 'soundfeel/more';         // everything, about 27 KB gzipped
import 'soundfeel/more/objects'; // or one family, 1 to 9 KB
```

Counting each sound once for every material that changes it, that is 883 distinct sounds: the 80 struck sounds
in all 10 materials, and the 83 others (chimes, swells, textures, tuned voices, pads) once each. The full list,
by family and with each sound's job, is at the end of `llms.txt`.

## Customising any sound

Every built-in sound is customisable the same way: `level`, a size (`pitch`, or `note` in the site's key), and its
character (`ring`, `tone`, `seconds`, `intensity`), per call, per attribute or once for the site in
`init({ tuning })`. The material is not one of these: it is one setting for the whole site (`init({ material })` or
`setMaterial()`), fixed for one sound by its recipe's `material`, or chosen for an offline render in `renderSound`'s
last argument. What each sound responds to is measured, and listed in a table in `llms.txt`. To make a new sound
from a struck one, start from its recipe:

```js
import { define, recipeOf } from 'soundfeel';
const { recipe, defaults } = recipeOf('knock');
define('thud', { ...recipe, level: 0.3 }, { ...defaults, ring: 0.7 });
```

## More

- `llms.txt`: the full API, every sound, and worked examples (plain HTML, React, Astro), in one file.
- `SKILL.md`: step-by-step instructions for a coding agent adding sound to an existing site.
- `demo/index.html` (source repository only, see above): audition every sound with its waveform, dials and
  material, and try automatic mode on ordinary controls.

MIT licence.
