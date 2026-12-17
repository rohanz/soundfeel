# AGENTS.md: maintaining soundfeel

A small TypeScript library of synthesised interface sounds for websites. Working name of the folder is
`ui-sound-lib`; the package name is `detent` (see "Naming" to rename). Nothing is published yet: no npm release,
no git remote.

## Commands

```sh
npm install
npm test            # unit tests (vitest, Node): every sound measured as numbers, the key helper, docs consistency
npm run typecheck   # tsc --noEmit over src, tests, scripts
npm run build       # tsup -> dist/index.js (+ .d.ts) and dist/soundfeel.min.js (one file, no imports)
npm run e2e         # builds, then Playwright in real Chromium: automatic mode, the attribute wiring, the demo page
npm run e2e:all     # the same in Chromium, Firefox and WebKit (see Browsers under "Not done yet" for paths)
npm run measure     # tables: every sound (length, peak, A-weighted loudness, brightness, silent ends); each material
npm run demo        # builds, serves http://localhost:4173/demo/ to audition every sound
npm run check       # typecheck + unit + e2e + size, everything before calling work done
node scripts/size.mjs   # built size, minified and gzipped
```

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
- `src/index.ts`: the public exports. Anything not exported here is internal.
- `test/`: vitest unit tests. `e2e/`: Playwright tests; `fixture.html` (attributes), `auto.html` (ordinary
  markup for automatic mode) and `scroll.html` (long lists to scroll under a still pointer). `demo/index.html`: the audition page.
- `scripts/`: measure, the shared A-weighted loudness (`spectrum.ts`, also used by the material tests), size, a
  tiny static server.
- `scratch/acceptance/`: the acceptance test. `site-original/` is a small plain-HTML site; `site/` (round 1) and
  `site2/` (round 2, automatic mode) are what a fresh agent made of it given only the packed package (`npm pack`,
  unpacked to `package/`) and the instruction "add tasteful sound to this site". To re-run: copy `site-original`
  to a new folder, pack and unpack, and give a fresh agent only those two folders. Not part of the package.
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
  fingerprinted.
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
- **One sound per action** is enforced in `page.ts`: the automatic click on a button waits 10 ms (WebKit closes a
  form dialog a task after the click) and is skipped if anything was played since the press (`playedAt` against the event's own `timeStamp`); automatic answers within
  60 ms of each other are one (`answeredAt`).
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
  `warned` is capped at 32 names; `last` holds one time per sound that exists; `answeredAt`/`playedAt` are times;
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
`./min` export), `tsup.config.ts` (the `soundfeel.min` entry and the licence banner), `LICENSE`, the localStorage
key `STORE` and the `[soundfeel]` warning prefix in `src/page.ts`, the docs (`README.md`, `llms.txt`, `SKILL.md`),
the demo title, and the e2e pages (`window.soundfeel`). `scratch/acceptance/site` and `site2` are records of runs
made under the old name and still say `detent` there; they are not part of the package.

## Not done yet

- **Considered and deferred (2026-12-17, from a newcomer's critique of the docs)**: owned instances
  (`createSoundfeel()`), a storage adapter or configurable storage key, action identifiers for "one sound per
  action", an unregister API for `define()`, typed overloads that catch misspelt sound names, a state/suppression
  event API, a true subtree mute, and renaming `data-sound-off`. 0.1.0 keeps one small surface; the docs state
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
- Size: about 12 KB gzipped for the whole thing (8.3 KB before automatic mode, materials and the six new sounds; 11 KB before the boundary checks and debug log).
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
