# AGENTS.md: maintaining soundfeel

A small TypeScript library of synthesised interface sounds for websites. Working name of the folder is
`ui-sound-lib`; the package name is `soundfeel` (see "Naming"). The public repository is
github.com/rohanz/soundfeel, branch `main`. The owner publishes to npm himself; check `npm view soundfeel version`
for what is released.

## Commands

```sh
npm install
npm test            # unit tests (vitest, Node): every sound measured as numbers, the key helper, docs consistency
npm run typecheck   # tsc --noEmit over src, tests, scripts
# npm pack / npm publish run `prepack` first: it empties dist and builds fresh, so no stale hashed type chunk
# (dist/kit-*.d.ts, shared by the per-family types) from an earlier build is packed.
npm run build       # tsup -> dist/index.js (+ .d.ts) and dist/soundfeel.min.js (one file, no imports, script-tag only);
                    #   dist/more.js (+ .d.ts) and dist/soundfeel.more.min.js (the catalogue, importing the core beside it)
npm run e2e         # builds, then Playwright in real Chromium: automatic mode, the attribute wiring, the demo page,
                    #   and e2e/import-forms.spec.ts (Node, on the built files: every import form and order alike)
npm run e2e:all     # the same in Chromium, Firefox and WebKit (see Browsers under "Not done yet" for paths)
npm run measure     # tables: every sound (length, peak, A-weighted loudness, brightness, silent ends); the catalogue
                    #   with each sound's nearest neighbour by distance; each material, core and catalogue
npm run options-table  # measure what every sound responds to; rewrite the generated blocks in llms.txt (that table,
                       #   the catalogue table, the materials paragraph), the material names in README.md, and
                       #   demo/responds.json
npx tsx scripts/fingerprints.ts  # rewrite test/more-fingerprints.json from the code (only when approving)
npx tsx scripts/catalogue-check.ts [family|name]  # the catalogue bar, per sound (see the rules below)
npm run demo        # builds, serves http://localhost:4173/demo/ to audition every sound
npm run check       # typecheck + unit + e2e + size, everything before calling work done
node scripts/size.mjs   # built size, minified and gzipped
```

The browser tests pass at any output rate. A page's AudioContext runs at the machine's default output rate (48 kHz,
or 44.1 kHz on Bluetooth headphones); `e2e/auto.spec.ts` tells sounds apart by buffer length and shape, and its hook
records those in samples at 48 kHz whatever the rate (`at48` in `open()`), so `nameOf` and every length it asserts
are written once, at 48 kHz. (Until 2026-12-18 it compared raw lengths, and a 44.1 kHz output failed 20 tests with
names like `unknown(14112)`.) Specs import `test` and `expect` from `e2e/test.ts`, not `@playwright/test`: it adds
`AUDIO_RATE`, which runs every AudioContext in the tests at a rate of your choice, so a rate can be checked without
changing the output device (`AUDIO_RATE=48000 npx playwright test --project=chromium`; 44100 and 22050 pass too).
The library itself never asks for a rate.

Playwright is pinned to 1.64.0 because that matches the Chromium already cached on the owner's machine
(`~/Library/Caches/ms-playwright/chromium_headless_shell-1248`). Upgrading it needs `npx playwright install chromium`.

## Layout

- `src/strike.ts`: the struck-object model (modal synthesis: a smooth contact push exciting a few resonances, plus a
  noise puff). Pure.
- `src/recipes.ts`: the mechanical recipes.
- `src/materials.ts`: remakes a recipe in wood, metal or glass (ring, damping slope, mode spacing, contact, rub,
  level trim). Plastic returns the recipe itself. Pure.
- `src/tones.ts`: tinkle, bell, fold, bloom, glide, and the generated reverb tail. Pure.
- `src/music.ts`: keys, scale degrees, calm chord voicings. Pure.
- `src/limits.ts`: the one boundary for numbers: documented ranges, the finite/clamp rule, recipe and defaults
  checks. Pure.
- `src/sounds.ts`: the palette: each name, its family, one-line about/use, stated level, reverb send, and how
  play options map onto the renderers. Also `define`, `lookup`, `renderSound`. Pure.
- `src/engine.ts`: Web Audio for one AudioContext: master level, limiter, shared reverb, voices, pads, fade/suspend.
- `src/auto.ts`: automatic mode's decisions: which elements sound and with what, from element type, role and ARIA
  state. Pure functions of one element; the reasoning is in its header.
- `src/page.ts`: the public browser functions and the wiring: delegated listeners and one MutationObserver that
  serve both attributes and automatic mode, gesture unlock, switch, persistence, away.
- `src/index.ts`: the public exports. Anything not exported here is internal, except `internals` (from `src/kit.ts`):
  the core's own functions, exported only for the catalogue so both share one instance. Not an API for sites.
- `src/more/`: the extended catalogue, `soundfeel/more`. `index.ts` registers everything (side-effect import) and
  exports `catalogue` (by family), `allSounds` (core plus catalogue), `catalogueMaterials`, `materialNotes` and
  `approved`. `kit.ts` is its one import of the core (`../index`, rewritten by `tsup.config.ts` to the built core
  file beside it) and holds the helpers every family builds with: `struck`, `texture`, `phrase` (several sounds in
  time, every option passed on uniformly) and `fit`, plus `FAMILIES`, the family order. One file per family
  (`objects.ts` ... `pads.ts`; `game.ts` also holds the small band-limited synth voice the timers and messages use)
  and `materials.ts`. `families/*.ts` are the per-family entry points (`soundfeel/more/<family>`, and
  `soundfeel/more/materials`); registering twice is harmless, so they can be mixed with `soundfeel/more`.
  `test/more.test.ts`, `test/more-limits.test.ts`, `test/options.test.ts` and `e2e/more.spec.ts` (with
  `e2e/more.html`) test it; `test/more-fingerprints.json` holds the approved fingerprints.
- `test/`: vitest unit tests. `e2e/`: Playwright tests; `fixture.html` (attributes), `auto.html` (ordinary
  markup for automatic mode) and `scroll.html` (long lists to scroll under a still pointer). `demo/index.html`: the audition page.
- `scripts/catalogue-check.ts [family or name ...]`: the catalogue bar, one row per sound (level, loudness, nearest
  neighbour, the options it responds to), failures listed; `scripts/responds.ts`: which options audibly change a
  sound, measured; `scripts/options-table.ts` (`npm run options-table`): writes that as the table in `llms.txt`
  and `demo/responds.json` (the demo greys out dials a sound ignores).
- `scripts/`: measure, the shared A-weighted loudness (`spectrum.ts`, also used by the material tests), size, a
  tiny static server.
- `scratch/acceptance/`: the acceptance test. `site-original/` is a small plain-HTML site; `site/` (round 1) and
  `site2/` (round 2, automatic mode) are what a fresh agent made of it given only the packed package (`npm pack`,
  unpacked to `package/`) and the instruction "add tasteful sound to this site". To re-run: copy `site-original`
  to a new folder, pack and unpack, and give a fresh agent only those two folders. Not part of the package.
- `test/pitch.test.ts` and `test/spectra.ts`: the note and alias sweep (see the rules below). `test/core-0.1.0.test.ts`
  with `test/core-0.1.0.json` and `test/core-cases.ts`: the core's renders against 0.1.0's own; the data was written
  by `scripts/core-0.1.0.ts` run in a checkout of the 0.1.0 commit (38eab2a), not to be regenerated from current code.
- `CHANGELOG.md`: changes per version, in the package.
- `assets/logo/`: the logo (a block with a slot and a tab home in it; accent `#ff5c38`, light `#f3f1ea`, dark
  `#101214`). `lockup.svg` (mark and wordmark on their own dark panel) is the image at the top of `README.md`;
  `lockup-on-light.svg`, `lockup-on-dark.svg`, `mark-on-light.svg` and `mark-on-dark.svg` are the same without a
  ground; `favicon.svg` (follows light and dark) and `favicon.ico` are the demo page's icon. They are copies: the
  source is the owner's local `soundfeel-logo` folder beside this one (`final.py` builds `final/`, whose
  `README.md` has the colours and the clear-space rule), so change them there and copy, never here by hand. Not in
  the npm package (`files` in `package.json`): the README names the image by its absolute raw GitHub address, so it
  shows on the npm page too, and a README published to npm keeps showing whatever is on `main`. One image on a
  dark panel is used, not a light and dark pair in `<picture>`, because it was not confirmed that the npm page
  honours `<picture>` (if it strips it and keeps the `<img>` inside, the pair can replace the panel).
- `README.md`, `llms.txt`, `SKILL.md`: public docs. `llms.txt` is the full reference; `SKILL.md` is the procedure
  for an agent adding sound to a site.

## Rules that are easy to break

- **Approved sounds must not change.** Every sound and material was approved by ear: detent, notch, rocker, tine,
  tinkle, fold, bloom, lift, settle, the reverb and the pad in real use; click, tap, knock, toggle, bell, success,
  error and notify on the demo page in round 2; tick, copy, pickup, dismiss, send, discard and the wood, metal and
  glass materials in round 3. `test/sounds.test.ts` fingerprints all twenty-three at their defaults, and every
  mechanical sound plus `error` in each material; if a fingerprint test fails, the sound changed. Only update a
  fingerprint after the owner has listened. This covers `strike.ts`, `tones.ts`, `materials.ts` (`PHYSICS`) as well
  as the recipe numbers. A future new sound is placed by `npm run measure` first, then listened to, then
  fingerprinted. One deliberate change since: in 0.3.0 the owner had the pluck taken out of the fold's start (the
  fold is now the reversed chord alone, and is paired with a struck sound on a press); only the fold's two
  fingerprints changed, and `test/core-0.1.0.test.ts` leaves the fold out.
- **The core is the library; the catalogue is optional and separate.** The 23 core sounds are the default import,
  the only set automatic mode uses, and what every doc shows first. Nothing in `src/more` may change a core sound
  (`test/more.test.ts` renders every core sound before and after importing it) or the simple path in the docs; the
  catalogue lives only in the last section of `llms.txt` and one paragraph each in `README.md` and `SKILL.md`. The
  core grew by 0.5 KB gzipped (`internals` for the catalogue, `recipeOf`, the uniform options); keep it that way:
  catalogue code goes in `src/more`, not the core.
- **Catalogue sounds are approved by the owner, by ear.** Every entry records its `batch`. A sound or material is
  "not yet approved" until the owner has listened and kept it; then it goes in `approved` (`src/more/index.ts`)
  and its fingerprint in `test/more-fingerprints.json` (the test requires both lists to match). An approved sound
  must not change, as in the core. Before approval each must pass the bar (`scripts/catalogue-check.ts`, and the
  same rules as tests): silent ends, at most 2.1 s, near its stated level (under 0.4), inside the core's A-weighted
  loudness range and set by kind (clicks near the clicks, tonal near the chimes), every option extreme in every
  catalogue material under full scale, tuned ones within 5 cents, a distance of more than 7.5 from every other
  sound, core or catalogue (by `distance` in `scripts/spectrum.ts`; detent and pickup, the closest two different
  core sounds, are 7.5), and customisable: an audible size control (pitch, or note when tuned) and an audible
  character control (ring, tone, seconds, intensity or material), measured by `scripts/responds.ts`. A new
  material must be within 1 dB of plastic's average loudness and at least 5.7 from every other material by mean
  distance over the struck core sounds (plastic and ceramic, the closest approved pair, are 5.7).
- **"Customisable" is measured, not asserted.** `llms.txt` has one table of what every sound responds to, written
  by `npm run options-table` from `scripts/responds.ts`; `test/options.test.ts` fails if it is stale. Run it after
  any change to a sound. level, off and wet apply to every sound by construction and are not in the table.
- **Adding a batch**: one entry per sound in its family's file (a new family: add it to `FAMILIES` in kit.ts, the
  record in index.ts, a file in `families/`), with `batch` set, an `about` that starts with its name and a `use`
  line written like the core's. Run `npx tsx scripts/catalogue-check.ts <family>`; set `level` to the measured
  mean peak; replace anything that fails rather than nudging it. Then `npm run options-table`, the family table in
  `llms.txt`, and the counts in `README.md` and `llms.txt` (a test checks them). The demo needs nothing: it reads
  `catalogue` and `demo/responds.json`. While a batch waits for the owner, the demo needs a way for him to listen
  and give a verdict: during the 2026-12-18 round it had a "not yet approved" section with keep / tweak / drop and
  a note per sound, copied out as text; it was retired once everything was approved and must be added back (and the
  docs must mark the new sounds as not yet approved) for the next batch.
- **Approving a batch** (from the owner's verdicts): drop what he dropped, change what he asked to tweak (and have
  him listen again), then raise `APPROVED_THROUGH` in `src/more/index.ts` and run `npx tsx scripts/fingerprints.ts`,
  which rewrites `test/more-fingerprints.json` from the code as it is (check with git that the earlier entries did
  not change: an approved sound must not change).
- **Every catalogue definition is guarded where it is made, and there is one per name.** dist/more.js and each
  dist/more/<family>.js carry their own copies of the definitions (no code splitting), and a phrase plays its steps
  through definitions embedded in its own bundle. So each family file wraps its record in `family()` (kit.ts), which
  guards every entry at once (the core's `guard` is idempotent), and `registerAll` points every exported record at
  the registered definition. `e2e/import-forms.spec.ts` imports each family alone, with the full catalogue in both
  orders, and alone with the catalogue, in fresh Node processes, and requires identical samples (extreme options
  too) and the registered definition everywhere. A new family file must use `family()`.
- **Every note goes through `playable()`, and a sound moves as a whole, decided before it renders.** Every route
  from a note, degree, key or chord name to Hz goes through `playable(f, sr, share?)` (`src/music.ts`), core and
  catalogue: the core's chimes, swells, cues, chords and tuned recipes (`mechanical()`), and the catalogue's
  `k.noteIn`, `k.chordIn`, `k.chordHz`, `k.noteHz` (all take the sample rate). Not the query helpers (`keyNote`,
  `keyChord`, `noteHz`). The guard on every sound (`guard()` in `src/sounds.ts`) calls `placing()`: it runs the
  sound at 200 Hz (`COLLECT_RATE`: a few hundred samples, no partials, well under 1 ms) only to collect the notes it
  asks for (its output is dropped, and a throw there is ignored; nested steps keep that rate, as the guard does not
  re-check the rate inside a render), picks the one whole-octave move (`octaveMove`) that puts
  the most of them in 20 Hz to their share of the rate (0.38, at most 20 kHz), the smallest such, so none when all
  fit, then renders once at the real rate with every note moved by it; a note still out is folded on its own
  (`fold`). A sound is never rendered again to search (an earlier version did, up to 13 times, and took seconds at
  192 kHz; `test/render-once.test.ts` holds it to once unless silent: see "No sound is silent"). A render inside another (a phrase's step) is placed with
  the outer one (`placingNow()`). The live pad, which no guard places, uses `placeChord`. A phrase passes its
  transposition to a guarded step as `RenderContext.shift`, applied after the public `note` range (-21..29), so a
  phrase at note 29 asks for 31, 33 and so on instead of clamping each step back to 29. A note derived from
  another (an octave up) must be derived from the unplaced note (`k.unfolded`) and then placed, or the move would
  apply twice. A voice that needs more samples a period places its note with a lower `share` (the plucked string,
  0.2; a glide's low end, 0.19, so the octave it reaches fits). At notes the rate can play nothing moves:
  `test/core-0.1.0.test.ts` holds the core byte for byte to 0.1.0's own renders there, over 3,300 cases (every core
  sound but the fold, changed in 0.3.0, at 8 to 96 kHz, three keys, the default and five notes, three seeds at two
  of them; 3,207 compared, the rest moved). Its data, hashes of 0.1.0's samples, comes from `scripts/core-0.1.0.ts` run against 0.1.0 itself.
- **Nothing is made at or above 0.45 of the rate** (`NYQUIST`, `fits`): each renderer leaves such a partial out
  rather than let it fold back (breath's fifth, rise's and fall's octaves, harp's harmonics, the horn's, the system
  voice's glide start, the glide's fifth in `renderGlide`, a struck mode or one gliding down from past it in
  `addMode`). epiano's FM index is held so its harmonics up to about index + 4 (past that, under -40 dB) fit under
  0.45 of the rate; at a high note and a low rate it is a plain sine. A catalogue noise band (`bandpass` in pads.ts) centred past 0.45 is held there and faded
  out by 0.55. A struck recipe's noise centred past it is held at 0.45 as in 0.1.0 (a click as bright as the rate
  allows; changing it would change 0.1.0's renders). A renderer that draws random numbers per partial draws them
  before deciding to leave one out, so every rate gives the others the same phases (drone).
- **The plucked string** places its note under 0.2 of the rate (5 samples a period; `PLUCK_SHARE`, so a phrase of
  plucks moves as one): shorter strings die within 2 ms in the averaging filter. Its allpass is
  tuned at the string's frequency: a = sin(w(1-d)/2) / sin(w(1+d)/2), not (1-d)/(1+d), exact only at 0 Hz.
- **The sweep that holds all this**: `test/pitch.test.ts` renders every sound that takes a note, core and
  catalogue (and every sound that takes a chord, with chords at both ends of the note names), at 8, 22.05, 44.1,
  48, 96 and 192 kHz, in three keys, at notes -21, 1, 15 and 29: audible; the steady ones within 5 cents of the
  note asked for; every one in shape (every note moved by the same octaves, unless no one move fits them all); and, at the two ends and up to 96 kHz, free of aliasing against the same sound rendered at
  four times the rate with its notes placed alike (`test/spectra.ts` says exactly what counts). It takes about four
  minutes; `RATES=8000,22050 npx vitest run test/pitch.test.ts` runs it at chosen rates while working. An alias that
  overlaps a component the sound really has is invisible to that band comparison: the glide's fifth was one, and
  has its own case under "reported cases". `test/more-limits.test.ts` still sweeps finiteness, peak, length and time.
- **One core per page.** Every npm entry point (`soundfeel`, `soundfeel/min`, `soundfeel/more`,
  `soundfeel/more/<family>`) resolves to dist/index.js for the core. `soundfeel/min` is kept for 0.1.0 code and maps
  to index.js too. dist/soundfeel.min.js and dist/soundfeel.more.min.js are a pair carrying their own core, for a
  plain module script only: they are deliberately not exported. `e2e/exports.spec.ts` imports every pair of entry
  points in both orders, in fresh Node processes, and requires one core and identical samples.
- **Types narrower than inputs.** `Material` and `Family` stay exactly the 0.1.0 unions (code switches over them
  exhaustively); inputs that also take catalogue names use `MaterialName` or `string`. `test/types-0.1.0.test.ts`
  uses every 0.1.0 export as a 0.1.0 site would; if it stops compiling, a change broke existing users.
- **The exported catalogue records come from the catalogue**, through `internals.catalogued(name)`, never
  `lookup()` (which prefers a site's own sound of the same name, as play() should). `test/define-first.test.ts`.
- **Docs and routes.** Per call and in `init({ tuning })` take `PlayOptions`; attributes take `ATTRIBUTE_OPTIONS`
  (`src/page.ts`); the material is site-wide, a recipe's own, or `renderSound`'s context, never per call.
  `test/docs-routes.test.ts` holds README, llms.txt and SKILL.md to that.
- **Renaming a catalogue material** is changing its key in `MATERIALS` (`src/more/materials.ts`), then
  `npm run options-table` (the docs' material lists are generated) and `npx tsx scripts/fingerprints.ts` (the
  fingerprints are keyed by material name; check git shows only the key changed).
- **Dropping a sound**: delete its entry, then `npm run options-table` and the counts in the docs. If a phrase uses
  it (grep its family record, e.g. `instruments.woodblock`), rebuild or drop the phrase too.
- **Plastic is the sounds as designed.** `madeOf(recipe, 'plastic')` returns the recipe object itself; a test checks
  every sound renders identically with and without `material: 'plastic'`.
- **Tuning dials at 1 change nothing.** `ring`, `tone`, `seconds`, `wet` and `init({ tuning })` are multipliers or
  overrides whose absence is the approved sound; a test checks dials at 1 render identically. A tuned ring or tone
  is rescaled to keep the default's peak (`peakKept` in `sounds.ts`), so the dials change character, not loudness.
  The docs tell agents not to use them unless the owner asks; keep it that way.
- **Automatic mode stays sparse and semantic.** It reads element type, role and ARIA state, never class names.
  Before adding a rule, ask whether a visitor would want it every time on an ordinary site; links in text, hover
  on buttons and press on links are silent on purpose (reasons in `src/auto.ts`). Every rule has a case in
  `e2e/auto.spec.ts`, which tells sounds apart by buffer length and shape: if you change a recipe's length, check
  `nameOf` there.
- **One sound per action, except the fold on a press**, is enforced in `page.ts`: the automatic click on a button
  waits 10 ms (WebKit closes a form dialog a task after the click) and is skipped if any sound but a fold was asked
  for since the press (`struckAt` against the event's own `timeStamp`). The exception, since 0.3.0: the fold
  (`fold`, or `bloom` with `off`: `isFold` in sounds.ts) starts quiet, so it never replaces the click. When only
  folds were asked for since the press (`foldedAt`), the click plays with them on any press element that may sound:
  an automatic button (a dialog it closed, its handler's `play('fold')`), an automatic button with a state whose
  state change made no sound of its own (a menu button whose `role=dialog` menu is removed: the fold plays and the
  `lift` falls under the 60 ms rule, so fold and click), and an element whose own `data-sound-press` is a fold.
  Presses answered by a bloom, a state change's own sound, a glide, or any other sound keep one sound. The press
  is decided in a capture-phase click listener at the root, with `closest()` on the target that listener sees (a
  shadow host, as in 0.2.0), while the pressed element is still attached, and acted on in the bubble-phase
  listener; so a close button that removes itself (and its modal) in its handler still clicks, judged where it
  was. Everything about the element is read at capture, and only then: the switch, `data-sound-press` and the
  sound it names, the press element, its state attributes (`pressClicks`), its own attributes, `data-sound-off`
  and disabling (`isAuto`), and its `data-sound-*` options; a handler that removes or changes them (a nav link
  marked current losing `data-sound-press`) changes nothing (a deliberate difference from 0.2.0, which reread
  them). Read later on purpose: whether sound is on and started (the switch, at bubble) and what was played since
  the press (`struckAt`, `foldedAt`, in the timer), and the live instance and its settings (at bubble). The
  decision (`decide`, `act`, `presses` in page.ts) is data in one module-level `WeakMap` keyed by the event, never
  a single slot and never a closure bound to an instance: a click dispatched inside another's handler (a hidden
  file input's `.click()`) has its own, a stopped click holds nothing, and a handler that calls `init()` again (or
  `destroy()` then `init()`) has its press played by the new instance at bubble, as in 0.2.0; after `destroy()`
  alone nothing plays. A press no capture listener saw (a first `init()` in the handler, or one widening `root` to
  reach it) has no entry, and `act()` decides it at bubble, as 0.2.0 did; a press decided at capture to play
  nothing is kept as `null` and not decided again, so a handler's `init()` turning automatic mode on does not make
  it click (0.2.0 did: the one accepted difference). An element's own `data-sound-press` plays with `off: false`, as 0.2.0's `playFrom` did, so a
  site's tuning cannot turn it into its off version. The click
  played as a fold's pair does not set `struckAt` (`pair` in `playAs`), so it never answers another press. Known
  limit: `struckAt`/`foldedAt` are page-wide times, not per press, so two presses under 10 ms apart (only scripted
  clicks do that) can see each other's sounds: a button with a state whose own press made no sound clicks if
  another press's fold played in that window. Do not find the element along `composedPath()`: tried in 0.3.0's first draft, it bypassed the shadow host's
  silence, disabling, own attributes and the sound switch's gesture rule. Automatic answers within
  60 ms of each other are one (`answeredAt`). State changes in one observer batch are answered with the element the
  visitor last pressed (`pressed`, let go after 1 s by a timer, or when removed) first, so a group of switches
  sounds the one pressed. No element is kept after it leaves the page: `over`, `pending` and `pressed` are cleared
  when their subtree is removed, `opened` is a WeakSet, and `destroy()` drops the whole state.
- **What a sighted visitor sees decides** (`shown()` in page.ts): an urgent live region plays `error`, and a
  `role=dialog` added to the page blooms, only if shown. Two separate questions, neither calling the other (an
  earlier version recursed forever on nested `display: contents`): `hiddenAround()` walks up from the element to the
  root; `rendersSomething()` measures the element's box if it is visible, or else, for one with no box
  (`display: contents`), or one whose box does not show (hidden, tiny or off the page) and lets its content overflow,
  walks down its content (`contentShows()`); stops at the
  first that shows, at most 8 levels and 200 nodes, past which it answers shown. A box under 2 px or left of or
  above the page does not count. The rule, property by property (this rule had a finding four review rounds
  running; change a row here, in the code and in the e2e test "the visibility rule, every row" together):

  | hidden by | hides | a descendant can undo it | looking up (`hiddenAround`) | looking down (`contentShows`) |
  | --- | --- | --- | --- | --- |
  | `aria-hidden="true"`, `inert` | the subtree | no | `closest()` | skip the subtree |
  | `display: none`, `opacity: 0` | the subtree | no | on it or any ancestor (`hidesItself`) | skip the subtree |
  | `content-visibility: hidden` | its content (its own box stays) | no | on it or any ancestor (`hidesItself`) | skip the subtree |
  | clip, `clip-path: inset(50%)`, a box of 1 px or less hiding overflow | the subtree | no | on it or any ancestor (`hidesItself`) | skip the subtree |
  | a closed `<details>` | all but its summary | no | an ancestor, unless in the summary | (not checked) |
  | `visibility: hidden` | the element's own box and direct text | yes (`visibility: visible`) | not walked: the element's own computed value answers | ignore its box and text, examine its children |
  | placed left of or above the page | its box | yes, by placing it back | its own box only | that element's box does not count |

  `content-visibility: hidden` on the element itself is treated as hiding it (its box would show, empty: nothing
  to announce). Only reads: a whole
  observer batch (a burst of mutations arrives as one) forces at most one layout, plus one after each sound-switch
  `aria-pressed` write (`reflect`). A box is read only for an element that clips. Each case is in e2e/auto.spec.ts.
  Known route-announcer names are a backstop only (`ANNOUNCERS`). Showing an existing hidden dialog with CSS does not
  count (no class/style observation: too costly on a busy page); the docs tell sites to use `open` with
  `data-sound-change` or `play('bloom')`.
- **The observer never loses a batch**: each record, each state change and each announcement is answered inside its
  own try, so one that throws (a page's broken element) is warned about and the rest still sound.
- **No sound is silent**: a small part at a low rate can leave nothing the rate holds (every partial past 0.45 of
  it is left out). Decided by the result, not predicted (a prediction missed a chirp at pitch 1.285, whose rising
  grain crosses the limit while still silent): the guard in sounds.ts renders a silent render of a sound with
  level above 0 again with pitch an octave lower, at most three times. An ordinary render is never silent, so it
  is rendered once. `test/audible.test.ts` renders every sound at pitch and tone at both ends at all six rates, and
  on a fine pitch grid at 8 and 22.05 kHz.
- **Slow renders are kept** (`rendered()` in page.ts): a play whose render took over 16 ms is kept, the last 8, keyed
  by sound (and its definition), checked options, key, material and rate, and played again (a copy) for the same;
  the seed is ignored for those. At 48 kHz that is drone, warmpad, achievement, poweron, airpad and gameover (llms.txt
  says so). No worker or scheduler, deliberately.
- **A hover needs the visitor's input since the page last changed by itself** (`inputAt`, `changedAt`,
  `scrolledAt`, `pending` in page.ts): input is the mouse moving (coordinates changed: browsers report the pointer
  over new content with unchanged ones) or the visitor scrolling (wheel, scroll keys, touch). Content added counts
  as a change, unless it comes within 1 s of the visitor scrolling with no press since (an infinite list loading
  as it is scrolled). An element that arrived under a still mouse after a change sounds once the mouse moves.
- **Fast repeats are per sound and note** (`last` in playAs), keyed on the checked options as played: an explicit
  chord over the note, the note rounded, 1 when absent. The same sound at different notes is a chord, not a repeat.
  At defaults nothing changed from 0.1.0. The key is built after the options are checked, inside the try, so a bad
  option is a warning.
- **Numbers are checked once, at the public boundary** (`src/limits.ts`). Not finite: a `RangeError` naming the
  option (`play()` turns it into one warning; an attribute is ignored). Finite but out of range: clamped. Every
  sound's `render` is wrapped by `guard()` in `sounds.ts`, so options, sample rate and seed are checked whoever
  calls it; `define()` checks recipes and defaults; `page.ts` checks levels, pad notes and `tuning`. Keep the
  ranges in `OPTION_RANGES` and the table in `llms.txt` ("What a bad value does") in step; the built-in recipes must
  stay inside the recipe limits (a test checks), or checking would change an approved sound. No loop may run on a
  caller's value (`lowestAbove` is arithmetic), and every buffer is bounded (the contact push by the output length).
- **No render peaks above 1** (`ceiling()` in `sounds.ts`, applied by `guard()` to every sound): a render that would
  is scaled down whole, so approved sounds (about 0.53 at most at their defaults, notch in wood) are untouched. `balanceFor` in
  `strike.ts` scales a recipe up by at most 8 (built-ins need 0.14 to 1.46). `test/limits.test.ts` sweeps every
  combination of extremes in two materials, random mixes in all materials and rates, and adversarial recipes.
- **Names from callers are looked up as own data only**: Maps (`MODES`, tuning, the server's types), a
  null-prototype registry (`custom`), `own()` for `sounds`, `includes` for `materials`. Never `obj[name]` on a plain
  object with a caller's string. One test per side (unit and browser) feeds `constructor`, `__proto__`, `toString`
  and `hasOwnProperty` to every entry point that takes a name; extend it when adding one.
- **Remembered state in `page.ts`, and when it goes**: `over` when the pointer leaves the root or window and when
  its element is removed; `opened` when the dialog is removed (used up, so a reused element is judged afresh);
  `warned` is capped at 32 names; `last` holds one time per sound that exists; `answeredAt`/`struckAt`/`foldedAt` are times;
  the idle timer and everything else go with `destroy()` (the press timer checks `s === st`). Engine voices and
  timers are cleared in `engine.close()`. Any new remembered state needs the same: when is it cleared?
- **Arrays from callers are checked slot by slot, holes included**: bound the length, then copy with `slots()` in
  `limits.ts` (`Array.from`) before `some`/`every`/`map`, which skip holes. Chords, recipe parts and modes, scales.
  The render ceiling throws on a peak that is not finite, as a backstop.
- **The library only looks inside `root`** (`near()` in `page.ts`), except `data-sound-off`, which also counts
  above it. Added elements are inspected per subtree, never by rescanning the root. Hover classification
  (`hovers()` in `auto.ts`) counts a nav or heading ancestor only inside the root.
  Dialogs: a role=dialog added visible or a `<dialog>` added open blooms (once per batch, even if `open` is also
  set in it); removal folds if it was remembered as opened, unless its former parent was inside `data-sound-off`.
- **`debug: true`** logs through `trace()` in `page.ts`. Every early return in `playAs` and every automatic
  sound that is refused should call `trace` with the reason, so the log stays the complete account SKILL.md tells
  agents to check with.
- **Nothing may touch a browser global at import.** Server rendering imports this. `test/ssr.test.ts` checks.
- **No AudioContext before a gesture.** Making one earlier makes browsers log a warning. `unlock()` only creates it
  when `navigator.userActivation.isActive`. In Playwright, `page.evaluate` and `page.hover` count as gestures, so
  the test for "nothing before the first press" uses raw `page.mouse.move` and a DOM readiness marker.
- **The switch's own press must not reach the unlock listener** (see `onGesture` in `page.ts`), or a visitor whose
  stored choice is "on" turns sound off with the press meant to start it.
- **Quiet is the design.** Default levels were set by ear against each other; new sounds were placed between the
  approved ones by A-weighted loudness, and each material is trimmed to plastic's average loudness. Do not raise
  defaults to make sounds "more noticeable".
- **`dist` is not cleaned on build** (`tsup.config.ts`), so a demo page open during a rebuild keeps loading.
- **Keep the API small.** Every option must be one an agent adding sound to a site would plausibly need.
- Public text must stay general: no names of people or sites, no claims of novelty.

## Naming

The package is `soundfeel` (chosen by the owner; it was `detent` during development, and the sound called
`detent` keeps that name). The package name appears in: `package.json` (`name`, `description`, `repository`, the
`./min` export, which maps to dist/index.js), `tsup.config.ts` (the `soundfeel.min` entry and the licence banner), `LICENSE`, the localStorage
key `STORE` and the `[soundfeel]` warning prefix in `src/page.ts`, the docs (`README.md`, `llms.txt`, `SKILL.md`),
the demo title, and the e2e pages (`window.soundfeel`). `scratch/acceptance/site` and `site2` are records of runs
made under the old name and still say `detent` there; they are not part of the package.

## Not done yet

- **Extended catalogue**: all four batches approved by the owner on 2026-12-18 (140 sounds, and the materials
  rubber, ceramic, paper, stone, brass and terracotta; terracotta was drafted as "bamboo", then "clay", and
  named by him), with no
  other changes. Tried and dropped along the way: felt (4.7 from rubber), leaves (4.3 from openhat, a paper rustle
  by spectrum), musicbox (the core tine is a music-box tooth), and as near-duplicates of core sounds in batch 1,
  marble, a light switch, a pen click and a glockenspiel. To be published as 0.2.0, the first version with the
  catalogue (0.1.0 is the core alone). The first outside review of 0.2.0 (2026-12-18) found unbounded notes in the
  plucked string, unguarded definitions depending on import order, a widened core `family` type, `define()` able to
  shadow catalogue names, and textures whose recipes did not round-trip; all fixed with tests, approved sounds
  unchanged at their defaults. Rounds 2 and 3 found notes the sample rate cannot play (silent or aliased at high
  notes and low rates, phrases collapsing at the note ceiling, FM and glide partials folding back) and four
  automatic-mode bugs from integrating into a site with a client-side router (route announcer playing `error`,
  hover after a page change, a hidden dialog blooming at load, a switch group sounding the wrong switch). The
  integration also asked again for a switch-state change event and a configurable storage key: still deferred.
  Round 4 found bugs in round 3's own machinery (a render-again octave search, Bessel sums, a hover hold flag,
  press memory), and the instruction was to simplify first: the search became one octave decision before a
  single render, the Bessel sums a cap on the FM index, the hold flag a comparison of two times. At extreme
  settings (8 kHz, notes at the limits, odd keys) a sound must be bounded, finite, audible and not wildly wrong;
  high fidelity there is not a goal. Prefer the smallest rule that is obviously correct. All
  fixed with tests; `CHANGELOG.md` lists what changed from 0.1.0. Keep `CHANGELOG.md` up to date with each
  version, short and factual.
- **A `variation` option** (how much each hit varies; asked about 2026-12-18, not built). The plan: one multiplier,
  default 1, on every per-hit amount in `strike.ts` (`renderRaw`: whole-sound pitch drift 1.2%, per-mode pitch
  0.8%, contact 12%, mode decay 8%, mode balance 12%, noise pitch 5%, each part's `jitter`; `render`: level 10%).
  At 1 it multiplies by exactly 1 and draws the same random numbers, so every approved sound stays identical; at 0
  every hit is the design. Range 0 to 3; about 2 to 2.5 still sounds like one object hit differently, past 3 it
  sounds like different objects. Tuned sounds keep no pitch drift. Per call, per sound in `tuning`, an attribute,
  and site-wide in `init()`. Custom catalogue renders (pluck, pads, phrases' own voices) would ignore it unless
  wired; the options table would show where it applies.

- **Considered and deferred (2026-12-17, from a newcomer's critique of the docs)**: owned instances
  (`createSoundfeel()`), a storage adapter or configurable storage key, action identifiers for "one sound per
  action", an unregister API for `define()`, typed overloads that catch misspelt sound names, a state/suppression
  event API, a true subtree mute, and renaming `data-sound-off`. The core keeps one small surface; the docs state
  the current contracts (singleton, storage, timing rules, precedence) in tables in `llms.txt`, and
  `debug: true` covers diagnosis. Reconsider each if real integrations keep needing it.

- **Automatic mode on real sites**: tested on fixtures and the acceptance site only. Watch for sites whose header
  holds many links (all would click on hover) and for frameworks that toggle `aria-expanded` on things that are not
  disclosures.
- **Licence**: MIT, confirmed by the owner on 2026-12-17.
- **The switch's first press after a reload**: if the stored choice is "on" but nothing has been pressed yet, the
  switch shows on and its first press starts sound instead of turning it off (deliberate since round 1, so a
  returning visitor's first press is not lost). The third acceptance agent found this surprising: the visitor
  sees "on", presses, and nothing changes. Decided 2026-12-17: keep it. The alternative is a switch that needs two presses before anything sounds.
- **Package name**: `soundfeel`, chosen by the owner; npm showed it free on 2026-12-17. Check again just before
  publishing.
- **Repository**: `package.json` points at github.com/rohanz/soundfeel, which does not exist yet.
- **Publishing**: no npm release, no CDN URL in the docs yet. The docs say to copy `dist/soundfeel.min.js` when there
  is no bundler; add a CDN line once published.
- **Browsers**: `npm run e2e:all` runs every browser test in Chromium, Firefox and WebKit (Playwright's builds,
  desktop, headless). On the owner's machine the cached Firefox and WebKit are older builds than Playwright 1.64
  expects; they work when pointed at with `FIREFOX_PATH` and `WEBKIT_PATH` (see `playwright.config.ts`). Real
  Safari, iOS and Android touch gestures have not been tried.
  WebKit can reopen a context after `close()` if a `resume()` was pending; `engine.close()` closes it again
  (the destroy test waits for every context to read closed).
- Size: about 15.5 KB gzipped for the core (stated as 16 KB in README.md and llms.txt, which `scripts/size.mjs` checks; 15.4 KB before 0.3.0's paired fold, unchanged by review round 7; 15.2 KB before review round 6; 14.9 KB before round 5; 14.7 KB before round 4; 13.3 KB before review round 3's folding and automatic-mode fixes; 12.8 KB before the catalogue round; 8.3 KB before automatic mode,
  materials and the six new sounds; 11 KB before the boundary checks and debug log). The whole catalogue adds
  26.5 KB minified and gzipped (`soundfeel.more.min.js`), only when imported; one family is 1 to 9 KB
  (`dist/more/<family>.js`; sequences is the largest because it carries the instruments it plays).
  Unused sounds are not dropped by bundlers, because attributes and automatic mode name sounds as strings at
  runtime, so the palette must be complete. Bundled alone (esbuild, minified, gzipped): the key helpers 0.8 KB,
  `renderSound` 6.3 KB (palette and materials, no browser code), `init`/`play` 10.1 KB. That depends on the
  `/* @__PURE__ */` wrappers around `recipes` and `sounds`.
- **A classic-script build** (an IIFE exposing a global) would let sites with no module scripts, or pages opened
  from `file://`, use the library. The acceptance agent hit this. Not added, to keep one way of loading; the docs
  explain the limit instead. Reconsider if it keeps coming up.

## History worth knowing

- Hover under scrolling (round 3, from the owner): hovers used to be skipped within 300 ms of a scroll, so a link
  scrolled under a still pointer highlighted but stayed silent. Now the click follows the highlight: any
  `pointerover` from a mouse on a new sounding element plays, scroll or not (touch sends none). `e2e/scroll.spec.ts`
  checks it. Browsers report the pointer once per scroll update, not per element passed: a wheel step that moves
  three links gives one sound. In a fast scroll Chromium reports every step (sounds turned down by `rapidGain`);
  Firefox and WebKit report once the scroll settles.

- Round 3 (2026-12-17): everything approved by ear and fingerprinted; renamed `detent` to `soundfeel`; tuning by
  ear (`ring`, `tone`, `seconds`, `wet`, `init({ tuning })`); Firefox and WebKit added to the browser tests. WebKit
  closes a `method=dialog` form's dialog a task after the click, which a 0 ms wait for the automatic click lost
  to; now 10 ms. A stranger's read of the docs found automatic sounds ignored `data-sound-pitch` and other
  modifiers (now applied), and many naming and consistency slips (fixed).
- The third acceptance run used a Next.js App Router site (`scratch/acceptance/next-original`, result in
  `next-site`, package in `package3`). It put `init` in a `'use client'` component in the root layout, returning
  `destroy`; build and dev server clean; strict mode's double init caused no duplicate sounds; elements mounted
  later sounded. It found a real bug: a `role=dialog` removed from the page bloomed again instead of folding
  (the `off` was dropped; fixed, with a test). Its other stumbles were guidance (what an element's own attributes
  take away, the hover-plus-fold pair on navigation, the 300 ms line, when to silence a row) and are now in the
  docs. It ran on the docs as they were before the stranger's-read fixes.

- Round 2 (2026-12-17): automatic mode (default on), materials, six new sounds. The swishes (dismiss, send) first
  measured too loud and hissy and were darkened and brought down to 0.12. Materials first left the swishes about
  5 dB quiet under metal and glass, because the level trim (which makes up for ring length) was applied to sounds
  with no ring; recipes with no resonances now skip the trim.
- The second acceptance run (round 2) added no sound attributes at all (run 1: about 23 across three pages), with
  the same result plus `error` on a refused submit and swells on the FAQ. It stumbled on: how a classic script
  hands a result to the module (now an event pattern in llms.txt), a dead switch on `file://` (now: `hidden`,
  un-hidden by the module), "quick" vs "slow" outcomes (now about 300 ms), mixed advice on materials (now one
  line everywhere: plastic unless the look clearly calls for another), whether `error` follows the material (it
  does; README fixed), the switch with sound starting off (now stated), the licence for a hand-copied file (now a
  banner in `soundfeel.min.js`). Still open: it chose `success` over the NEW `send` out of caution about unheard
  sounds, and it cannot audition anything; both go away once the owner approves the newest sounds.

- The first acceptance run (2026-12-17) found: the docs told agents both to use the new sounds and to avoid them
  (now: the docs use them freely and only mark their status); no word on `file://` (now documented); no way to
  sound a disclosure opening and closing (now `off` reverses lift/settle); unclear whether `play()` after a fetch
  is heard (it is; now stated); hover plus press on one button being two sounds (now in the guidance).
- `src/strike.ts` was copied from code that was being changed at the same time; the copy was set back to the
  version the sounds were approved on, and the fingerprint tests confirm both render identical samples.
