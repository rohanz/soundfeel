---
name: add-interface-sound
description: Add tasteful synthesised interface sound (hover clicks, press sounds, switch sounds, opening swells) to an existing website with the soundfeel library. Use when asked to "add sound", "add UI sounds", "make the site click", or similar.
---

# Adding interface sound to a site with soundfeel

Goal: a small amount of quiet, consistent sound that answers what the visitor does. One `init()` call already
sounds the site's ordinary links, buttons and controls by what they are (automatic mode). Your job is to start
it, then take away what does not suit this site, and add the few things only the site's own code knows. You
probably cannot hear the result, so you work from the markup and the mapping in `llms.txt` (section "Automatic
mode"), which is the full reference, and check with the library's debug log (step 8).

## 1. Look before asking

Find out, from the code:

- How the site is built: plain HTML pages, a framework (React, Vue, Svelte, Astro, Next), a bundler or none.
- Where a site-wide layout or every page's `<head>`/end of `<body>` is, for `init()` and the sound switch.
- Whether the markup is semantic: links in a `<nav>`, real `<button>`s, `<input type=checkbox>`, `<details>`,
  `<dialog>`, `aria-pressed`/`aria-expanded`/`aria-checked` on custom widgets. Automatic mode reads exactly
  these. A `<div onclick>` posing as a button is silent; making it a `<button>` is the better fix than an
  attribute.
- Places with many controls in a row (filter lists, toolbars, tag clouds, data tables): candidates for silence.
- Actions whose meaning the markup cannot show: copy, send, delete, a form submitted with `fetch`.

## 2. Ask the owner (keep it to these)

1. Should sound be on or off for a first-time visitor? (Off is the cautious choice; on means the first press
   starts it.) This sets `enabled`.
2. Is there a mood or key in mind? If not, propose one: a major key feels bright and open, a minor key calmer and
   darker. Default to 'C major' (or 'A minor' for a quiet, dark-toned site): the key matters less than one key
   for the whole site. The default material, `plastic`, suits most sites; `wood`, `metal` or `glass` where
   the site's look calls for it. One for the whole site, set in `init({ material })` (or `setMaterial()`): there is
   no per-call or per-attribute material.
3. Should phones get sound? (Touch has no hover, so they would hear presses only.) And should reduced-motion
   visitors get silence? Both are their call; the library does neither by itself.

If you cannot ask, use: off by default, 'C major', plastic, sound on all devices, and say so in your summary.

## 3. Install and start

- With a bundler: `npm install soundfeel`.
- Without one: copy `dist/soundfeel.min.js` from the package into the site's static files and import it from a
  `<script type="module">`. Module scripts only load over http(s), not from a file opened on disk (`file://`):
  test through a local server. If the site's other scripts are classic scripts, leave them as they are and add
  one small module script for sound, on every page. If the pages must also work opened from disk, give the
  switch `hidden` and un-hide it in that module script. Copying by hand, copy `LICENSE` beside it.
- The switch: one `<button type="button" data-sound-toggle>sound</button>` in the site-wide header or footer, on
  every page. The library sets its `aria-pressed`; style `[aria-pressed="true"]` so on and off look different, and
  give it a visible focus style. It makes no sound.
- `init({ key, enabled })`, always with `enabled` written out (the owner's answer to question 1; a visitor's
  remembered choice overrides it), once per page load, where it runs in the browser. In React, inside a `useEffect` in
  the root component (in Next.js, a small `'use client'` component rendered in the root layout), returning
  `destroy`. On the server `init()` does nothing, so a call only in server code means no sound at all.
  It must run before any `play()` in the site's own code: a `play()` with no `init()` before it starts the library
  with sound on, ignoring the owner's `enabled: false`.

That alone gives: navigation and card-title links click on hover, buttons click on press, checkboxes and
switches sound like switches, disclosures and dialogs swell open and closed, refused submits and alerts play
`error`. Text links, typing and scrolling stay silent.

## 4. Prune

Go through the page with the mapping table in `llms.txt` beside you and ask of each sounding element: would a
visitor want to hear this, every time? Take away with `data-sound-off` (on an element or a whole region):

- Rows of many similar controls (more than about five, or any used in quick succession): long filter lists,
  toolbar buttons, pagination numbers, table row actions. A few deliberate filter checkboxes can keep their sound.
- Controls used rapidly or repeatedly: a counter's plus and minus, a carousel's arrows if they are pressed many
  times in a row.
- Buttons whose result you will sound from code (step 5) if the result follows at once.
- Anything inside an embedded widget or editor that has its own behaviour.

If a link that should click on hover is silent (a navigation list not marked up as `<nav>`), prefer fixing the
markup (`<nav>`) over adding `data-sound-hover`. Do not add hover to links in running text.

## 5. Add only what the markup cannot say

- **Outcomes**, in code: `play('success')` when a form is accepted, `play('error')` when it is refused, even after
  a fetch (audio started at the press, so a later `play()` is heard). By when the outcome arrives: in the click
  handler before any `await`, it replaces the automatic click by itself; from a promise that settles almost at
  once (a clipboard write, a local save), put `data-sound-off` on the button; after a network request, keep the
  click, then the outcome. (300 ms is the rule of thumb for "almost at once"; the library does not measure it.) If
  the result is decided in a classic script, see `llms.txt` (Setup) for passing it to the module.
- **Meaning**, in code or by attribute: `play('copy')` in a copy button's handler, `play('send')` when a message
  goes, `data-sound-press="discard"` on a delete button, `play('dismiss')` when a toast or chip is closed. A sound
  played by the button's own click handler replaces its automatic click, so there is no double sound.
- **A polite status message** the visitor should hear ("Saved", "Copied"): `data-sound-change="tap"` on the
  `role=status` element. Polite regions are otherwise silent.
- **Navigation swells, only with client-side navigation** (a router, Astro view transitions):
  `data-sound-hover data-sound-press="fold" data-sound-note="4"` on section links, a different degree per section
  (home 1, work 4, writing 6, about 5). Own attributes replace the automatic choice, so write the hover too. The
  hover and the fold are the one allowed pair of sounds on one element: arriving, then going. The fold starts
  quiet, so the library plays the `click` with it on the press; to pair it with another struck sound, play that
  in the link's own click handler (`play('tap')`), which replaces the click.

Stop there. Every addition is a sound the visitor hears again and again.

## 6. Tuning by ear: not unless the owner asks

`llms.txt` describes dials (`ring`, `tone`, `seconds`, `wet`, and `init({ tuning })`) for an owner who listens and
wants a sound adjusted. Do not use them on your own judgement: you cannot hear the result, and the defaults are
the tested ones. If the owner asks for a change ("the hover click is too ringy"), set it once in `init({ tuning })`
(`{ detent: { ring: 0.8 } }`), not at every call or attribute, and point them to the demo page to find values.

Likewise the extended catalogue (`import 'soundfeel/more'`, last section of `llms.txt`): the core 23 are the
default and cover a site. Reach for the catalogue only when the owner asks for a specific sound or character the
core lacks (a coin for payments, a marimba). Pick a family, then a sound, from the table in `llms.txt`; import
only that family (`import 'soundfeel/more/objects'`). Its six extra materials come with `soundfeel/more`, or
with `import 'soundfeel/more/materials'` beside a family.

## 7. What not to do

- No sound that follows continuous movement (scrolling, dragging, typing as it goes), none on page load, and none
  on a timer or animation of its own. Discrete moments are fine: a link arriving under the pointer, an outcome
  after a request.
- No different hover sound per element; no hover sound on text links or buttons.
- No raising `level` above 1, and no `pad()` unless the owner asks for an ambient sound.
- No two sounds for one moment, except a fold on a press: it starts quiet, so it always comes with a struck sound
  (`play('tap'); play('fold')` in code; the library adds the click for automatic buttons and
  `data-sound-press="fold"`). A press and, later, its outcome are two moments; so are a nav link's hover and its
  fold.
- No `bell` or `notify` for frequent events: they ring for over a second.
- Do not add dependencies beyond soundfeel, or audio files; everything is in the one package.
- Do not change the library's defaults to make sounds more noticeable. Quiet is the design.

## 8. Check

Use the debug log, not guesses: start with `init({ ..., debug: true })` while checking, and remove it after.
Every sound then logs one console line as it plays or is skipped, e.g.
`[soundfeel] played click, from <button#save> "Save"` or
`[soundfeel] skipped click, from <button#copy> "Copy": replaced by the sound this press caused`.

- Load the page: no console errors or warnings before you click anything.
- If the site starts with sound off (`enabled: false`), turn it on first: click the switch. Otherwise press
  something neutral; sound starts at the first press or key. Use a fresh browser profile, since a stored choice
  wins over `enabled`.
- Go through each place you expect sound (hover with real mouse moves, not scripted events): exactly one `played`
  line, with the sound you meant. Each place you expect silence: no `played` line (a `skipped` line with the reason
  is fine).
- Turn the switch off: lines now say `skipped ...: sound is off`; reload: it stays off.
- If the site swaps pages on the client, navigate and come back: sounds still log on the new content, and the
  switch still shows the right state.

The log proves which sounds are played and when; it does not prove anyone can hear them or that they sound
right. If you can capture or listen to the page's audio, do. If not, say plainly in your report that nobody has
listened yet and the owner should, with the switch on, before shipping.

## 9. Report to the owner

Say that automatic mode is on and what it does on this site in a few lines (which links click on hover, which
controls sound), then list what you silenced and why, what you added in code, the key, the material, and whether
sound starts on or off, and anything you decided without asking. Tell them how to switch it all off in one place
(`allow: () => false` in `init()`: removing the `init()` call is not enough, because any `play()` or `pad()` in
the site's code starts the library by itself), how to quieten it (`level` in `init()`), and how to silence the automatic sound of any element or region
(`data-sound-off`; sounds the site's code plays, and attributes inside it, still play). Say whether anyone has
listened (step 8).
