// The browser side: the public functions an app calls (init, play, ...), the
// HTML attributes, and the browser behaviour that is easy to get wrong:
//
// - Audio may only start from a user gesture. The AudioContext is made inside
//   the first press or key (never before, so the browser has nothing to warn
//   about), and until then every sound is silently skipped.
// - On/off is the visitor's choice, kept in localStorage when allowed.
// - A tab or window the visitor has left goes quiet (see `away`).
// - Fast repeats of one sound keep a steady loudness (rapidGain).
// - Listeners are delegated from one root, so elements added later (client-side
//   page swaps, lists that grow) sound without any extra call.
// - Automatic mode (auto.ts) sounds ordinary controls by what they are. An
//   element with its own data-sound-* attribute is wired only by those, and
//   data-sound-off silences automatic sound in a region. Every handler does a
//   few closest()/matches() calls on the one element involved, so the cost does
//   not grow with the size of the page.
//
// Nothing runs at import: every browser global is touched only inside these
// functions, so importing during server rendering is safe.
import { changeChoice, DIALOG, hovers, inputChoice, LIVE, PRESS, pressClicks, stateChoice, URGENT, type Choice } from './auto';
import { createEngine, type Engine, type PadVoice } from './engine';
import { checkMaterial, type Material, type MaterialName } from './materials';
import { chordIn, noteHz, parseKey, type Key, type Scale } from './music';
import { checkChord, checkOptions, finite, OPTION_RANGES } from './limits';
import { isFold, lookup, PAD_LOW, sounds, type AnySound, type PlayOptions, type SoundName } from './sounds';
import { rapidGain } from './strike';

export type InitOptions = {
  /** Whether sound is on for a visitor who has not chosen yet. Default true. */
  enabled?: boolean;
  /** Keep the visitor's on/off choice in localStorage. Default true. */
  remember?: boolean;
  /** Master level, 0 to 1. Default 1 (the sounds are already quiet). */
  level?: number;
  /** The key every tuned sound plays in. Default 'C major'. */
  key?: Key;
  /** Where the data-sound-* attributes are watched. Default the whole document. */
  root?: Document | Element;
  /** Asked before every sound; return false to stay silent (your own policy, e.g. reduced motion). */
  allow?: () => boolean;
  /** Sound ordinary links, buttons and controls by what they are, with no markup. Default true. */
  auto?: boolean;
  /**
   * What the mechanical sounds are made of. Default 'plastic' (the sounds as designed). The type is the core's four,
   * as in 0.1.0, so code reading it still switches over four; init() itself also takes a catalogue material's name.
   */
  material?: Material;
  /**
   * Tuning by ear: default options per sound, used wherever that sound plays (attributes, automatic mode, play()),
   * e.g. `{ detent: { pitch: 1.1, ring: 0.8 } }` for a smaller, drier hover sound site-wide. Options given at
   * the call win. Leave it out unless the site's owner has asked: the defaults are the tested ones.
   */
  tuning?: Partial<Record<SoundName | (string & {}), PlayOptions>>;
  /**
   * Logs every sound to the console as it plays or is skipped: its name, what asked for it (an element, or play()),
   * and why it was skipped. For checking a setup; leave it off in production. Default false.
   */
  debug?: boolean;
};

const STORE = 'soundfeel'; // the localStorage key for the visitor's choice
const IDLE_MS = 4000;
const PAD_LEVEL = 0.019; // a pad at level 1: very quiet, it sits under everything
// The attributes whose change makes a data-sound-change element sound, besides a form control's change event.
const STATES = ['aria-pressed', 'aria-checked', 'aria-expanded', 'aria-selected', 'open'];
// What an empty attribute plays: data-sound-hover="" is the same as data-sound-hover="detent".
const DEFAULTS = { hover: 'detent', press: 'click', change: 'toggle' };
// The library's own attributes: an element with any of them is left to them (the sound switch makes no sound).
const EXPLICIT = '[data-sound-hover], [data-sound-press], [data-sound-change], [data-sound-toggle]';
// Sounds that answer an action closer together than this are one answer: only the first plays.
const ONE_ANSWER_MS = 60;
// How many unknown sound names are warned about, once each, before the rest are left unsaid.
const WARNED_NAMES = 32;
// How long an automatic click waits for the press's own answer (see the click handler).
const PRESS_WAIT_MS = 10;

type Pad = { notes: number[]; level: number; voice?: PadVoice };

type State = {
  enabled: boolean;
  remember: boolean;
  level: number;
  key: Scale;
  root: Document | Element;
  allow: () => boolean;
  auto: boolean;
  debug: boolean;
  tuning: Map<string, PlayOptions>; // a Map, so a sound name like "__proto__" or "constructor" is only a name
  material: MaterialName;
  answeredAt: number; // when an automatic state, open/close or outcome sound last played (for ONE_ANSWER_MS)
  // When play() was last asked for any sound but a fold, and for a fold (for the click on a press, see the click
  // handler).
  struckAt: number;
  foldedAt: number;
  opened: WeakSet<Element>; // dialogs that bloomed as they were added, so they fold as they go
  ctx?: AudioContext;
  engine?: Engine;
  listeners: AbortController;
  unlock: AbortController; // ends the wait for a first gesture
  observer: MutationObserver;
  pads: Set<Pad>;
  last: Map<string, number>; // when each sound (at each note or chord) last played, for rapidGain
  kept: Map<string, { def: AnySound; samples: Float32Array }>; // slow renders, reused (see playAs)
  warned: Set<string>;
  active: number; // when the pointer last moved, or the page was scrolled or typed in
  over: Element | null; // the hover element the pointer is in
  // A hover sounds only after a visitor's input more recent than the last change to the page made without one (see
  // the pointerover listener):
  at?: { x: number; y: number }; // where the mouse last was, from its own events
  inputAt: number; // when the mouse last moved or the visitor last scrolled (wheel, scroll keys, touch)
  scrolledAt: number; // when the visitor last scrolled
  changedAt: number; // when content was last added, not by the visitor's scrolling
  pending: Element | null; // a hover element that arrived under a still mouse after such a change: it sounds when the mouse moves
  // What the visitor last pressed (a pointer down or a key), let go after PRESS_MEMORY_MS (`forget`) or when it is
  // removed from the page; and when, which is kept (contentAdded).
  pressed?: Element;
  forget?: ReturnType<typeof setTimeout>;
  pressedAt: number;
  wasAway: boolean;
  idle?: ReturnType<typeof setTimeout>;
};

let s: State | undefined;
let plays = 0;

// The debug log (init({ debug: true })). `from` is the element that asked, or undefined for the page's own play().
function trace(st: State, name: string, from: Element | undefined, skipped?: string) {
  if (!st.debug) return;
  const by = from ? `<${from.localName}${from.id ? `#${from.id}` : ''}> "${(from.textContent ?? '').trim().slice(0, 24)}"` : 'play()';
  console.info(`[soundfeel] ${skipped ? 'skipped' : 'played'} ${name}, from ${by}${skipped ? `: ${skipped}` : ''}`);
}

const read = () => {
  try {
    return localStorage.getItem(STORE);
  } catch {
    return null; // storage can be refused (some privacy settings throw): the choice then lasts for the visit
  }
};
const write = (on: boolean) => {
  try {
    localStorage.setItem(STORE, on ? 'on' : 'off');
  } catch {
    /* not kept */
  }
};

// True inside a press or key the browser counts as a gesture. Where the browser cannot say, assume so.
const activated = () => navigator.userActivation?.isActive ?? true;

// Is the visitor away? A hidden tab always is. A window that has lost focus is only away once nothing has
// moved in it for a few seconds: on a Mac you can scroll and point at a window without focusing it, and
// treating that as away left the page silent until a click.
const away = (st: State) => document.hidden || (!document.hasFocus() && performance.now() - st.active > IDLE_MS);
const audible = (st: State) => st.enabled && !away(st);

// Called whenever sound may have become available or unavailable.
function changed() {
  if (!s) return;
  s.wasAway = away(s);
  const now = audible(s);
  if (s.engine) s.engine.setAudible(now);
  // Pads follow allow() too: asked here, so a page whose policy changed calls setEnabled(isEnabled()) to re-check.
  const padsOn = now && s.allow();
  for (const p of s.pads) {
    if (padsOn && s.engine && !p.voice) p.voice = s.engine.startPad(p.notes, p.level);
    else if (!padsOn && p.voice) {
      p.voice.stop();
      p.voice = undefined;
    }
  }
}

// Without focus, presence is re-checked a little after the last activity (one timer at a time, not one per move).
function watchIdle() {
  const st = s;
  if (!st || st.idle) return;
  st.idle = setTimeout(() => {
    st.idle = undefined;
    if (away(st) !== st.wasAway) changed();
    if (!document.hasFocus() && !st.wasAway) watchIdle();
  }, Math.max(0, IDLE_MS - (performance.now() - st.active)) + 50);
}

// Makes and starts the AudioContext. Only does anything inside a gesture, and only while sound is on.
function unlock() {
  const st = s;
  if (!st || !st.enabled) return; // off: nothing to start, and no audio work at all
  if (!st.ctx) {
    // No Web Audio (an old or stripped-down browser): stay silent rather than throw in every gesture.
    if (!activated() || typeof AudioContext === 'undefined') return;
    st.ctx = new AudioContext();
    st.engine = createEngine(st.ctx, st.level);
  }
  const ctx = st.ctx;
  // Asked for here, still inside the gesture, in case the browser made the context suspended. Later resumes
  // (after a mute or a visit elsewhere) need no gesture once this one has been allowed.
  if (ctx.state === 'running') st.unlock.abort();
  else void ctx.resume().then(() => ctx.state === 'running' && st.unlock.abort(), () => {});
  changed();
}

// The outermost hover element around `el`, inside the root: moving within a hover element, or onto marked
// elements nested inside it, does not sound again.
function outermostHover(st: State, el: Element): Element | null {
  const inRoot = (at: Element | null) => !!at && st.root.contains(at);
  let found: Element | null = null;
  for (let at: Element | null = el; inRoot(at); at = at!.parentElement) {
    if (at!.hasAttribute('data-sound-hover') || (st.auto && hovers(at!, inRoot))) found = at;
  }
  return found;
}

// The closest element matching `selector` around `el`, inside the root init() was given (the root itself counts):
// the library answers only for what it was given, never for the page around it.
function near(el: Element, selector: string): Element | null {
  const at = el.closest(selector);
  return at && s?.root.contains(at) ? at : null;
}

// The element's own modifiers: every number option of play() as data-sound-<option> (note, pitch, intensity, level,
// ring, tone, seconds, wet). They apply to automatic sounds as well, so data-sound-pitch="1.3" makes an automatic
// link's hover smaller without taking it out of automatic mode.
/**
 * The play options an element may set as data-sound-* attributes, read as numbers. Every other option (a chord) is
 * per call or in init({ tuning }) only, and the material is site-wide: test/docs-routes.test.ts holds the docs to this.
 */
export const ATTRIBUTE_OPTIONS = ['note', 'pitch', 'intensity', 'level', 'ring', 'tone', 'seconds', 'wet'] as const satisfies readonly (keyof PlayOptions)[];

function modifiers(el: Element): PlayOptions {
  const number = (name: string) => {
    const v = el.getAttribute(`data-sound-${name}`);
    // An attribute that is not a finite number is ignored (so the sound plays as it would without it).
    return v === null || v.trim() === '' || !Number.isFinite(Number(v)) ? undefined : Number(v);
  };
  return Object.fromEntries(ATTRIBUTE_OPTIONS.map((o) => [o, number(o)]));
}

// The sound an element's own data-sound-<kind> names. Empty means the default for this kind; so does "true", which is
// what JSX writes for a bare attribute.
function named(el: Element, kind: keyof typeof DEFAULTS): string {
  const value = el.getAttribute(`data-sound-${kind}`)?.trim();
  return !value || value === 'true' ? DEFAULTS[kind] : value;
}

function playFrom(el: Element, kind: keyof typeof DEFAULTS, off = false) {
  const name = named(el, kind);
  playAs(name, { ...modifiers(el), off }, el);
}

// A hover element's sound: its own data-sound-hover, or the automatic one.
function hover(st: State, el: Element) {
  if (el.hasAttribute('data-sound-hover')) playFrom(el, 'hover');
  else if (isAuto(st, el, DEFAULTS.hover)) playAs(DEFAULTS.hover, modifiers(el), el);
}

// Keys that scroll the page.
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']);

// Records where the mouse is; true if it has moved since its last event (the first counts as moving), and then
// it counts as the visitor's input. A browser reports the pointer over new content under a still mouse with the
// same coordinates, so that is not a move.
function moved(st: State, e: PointerEvent): boolean {
  const was = st.at;
  st.at = { x: e.clientX, y: e.clientY };
  if (was && was.x === e.clientX && was.y === e.clientY) return false;
  st.inputAt = performance.now();
  return true;
}
// Content added within this long of the visitor scrolling (and after their last press) is the scrolling's doing: an
// infinite list loading more as it is scrolled. Their scroll carries through it, so what lands under the mouse sounds.
const SCROLL_CAUSE_MS = 1000;
function contentAdded(st: State) {
  const now = performance.now();
  if (now - st.scrolledAt > SCROLL_CAUSE_MS || st.pressedAt > st.scrolledAt) st.changedAt = now;
}
function scrolled(st: State) {
  st.inputAt = st.scrolledAt = performance.now();
}

// Whether automatic mode may sound `el`: it is on, the element has no attributes of its own, nothing around it
// says data-sound-off, and it is not disabled.
// With `name`, a refusal by data-sound-off or disabling is logged in debug mode (the element would otherwise sound).
// data-sound-off is looked for above the root too: a silence the page put around the root still holds.
function isAuto(st: State, el: Element, name?: string): boolean {
  if (!st.auto || el.matches(EXPLICIT)) return false;
  const refused = el.closest('[data-sound-off]') ? 'silenced by data-sound-off' : el.matches(':disabled, [aria-disabled=true]') ? 'disabled' : '';
  if (refused && name) trace(st, name, el, refused);
  return !refused;
}

// Plays the sound a state change, an opening or an announcement on `el` calls for: its own data-sound-change if it
// has one, otherwise the automatic `choice`. Either counts as the answer to the press that caused it (see the
// click handler).
function answer(el: Element, choice: Choice | null, off = false) {
  if (!s) return;
  if (!el.hasAttribute('data-sound-change')) return autoAnswer(el, choice);
  s.answeredAt = performance.now();
  playFrom(el, 'change', off);
}

// The automatic answer alone. A second one within ONE_ANSWER_MS is the same action heard twice (a menu button
// expanding as its menu dialog appears), so it is skipped.
function autoAnswer(el: Element, choice: Choice | null) {
  const st = s;
  if (!st || !choice || !isAuto(st, el, choice.name)) return;
  const now = performance.now();
  if (now - st.answeredAt < ONE_ANSWER_MS) return trace(st, choice.name, el, `another sound answered the same action under ${ONE_ANSWER_MS} ms ago`);
  st.answeredAt = now;
  playAs(choice.name, { ...modifiers(el), ...choice.options }, el);
}

// Everything the page changed since last time (attributes, added and removed elements, text), in one batch.
function observed(records: MutationRecord[]) {
  const st = s;
  if (!st) return;
  const announced = new Set<Element>();
  const arrivedOpen = new Set<Element>(); // dialogs that bloomed as they were added in this batch
  // State changes in this batch, answered after it in an order that puts the one the visitor pressed first: one
  // press that turns one switch on and another off sounds the one pressed, not the first in page order.
  const changes: { el: Element; run: () => void }[] = [];
  for (const r of records) {
    // One record failing (a page's own element throwing from a getter, say) must not lose the rest of the batch.
    try {
      if (r.type === 'attributes') {
        const el = r.target as Element;
        const now = el.getAttribute(r.attributeName!);
        if (now === r.oldValue) continue;
        const on = r.attributeName === 'open' ? now !== null : now === 'true';
        if (r.attributeName === 'open' && el.localName === 'dialog') {
          if (arrivedOpen.has(el)) continue; // added and opened in one batch: its arrival already bloomed
          // Remembered while open, so removing it open folds; closing first folds here and is forgotten.
          if (on && couldSound(el)) st.opened.add(el);
          else if (!on) st.opened.delete(el); // the fold plays below as before (data-sound-off still silences it)
        }
        // A tab losing its selection is the other half of another one gaining it: one sound, not two.
        if (el.hasAttribute('data-sound-change')) {
          if (on || r.attributeName !== 'aria-selected') changes.push({ el, run: () => answer(el, null, !on) });
        } else {
          const choice = stateChoice(el, r.attributeName!, on);
          if (choice) changes.push({ el, run: () => autoAnswer(el, choice) });
        }
        continue;
      }
      // Text changing inside a live region is an announcement.
      const at = r.target instanceof Element ? r.target : r.target.parentElement;
      const region = at && near(at, LIVE);
      if (region) announced.add(region);
      if (r.type !== 'childList') continue;
      // Only what was added is looked at, never the whole root again: a page that adds many elements pays per element.
      for (const node of r.addedNodes) {
        if (!(node instanceof Element)) continue;
        contentAdded(st); // what lands under a still mouse does not hover until it moves, unless the visitor's scroll did it
        reflect(node); // a sound switch may have arrived with a page swap
        // A live region added with its text already in, alone or inside something added with it, is announced as it
        // arrives: an alert always, a polite region when it carries data-sound-change (see `announced` below).
        for (const region of within(node, LIVE)) if (region.matches(URGENT) || region.hasAttribute('data-sound-change')) announced.add(region);
        // Dialogs that arrive open: a role=dialog added visible, or a <dialog> added with its open attribute.
        for (const dialog of within(node, ARRIVING_OPEN)) {
          // Added but not shown (an always-present lightbox, hidden until used): not opened. Its opening is the
          // `open` attribute, or the site's own sound (data-sound-change or play('bloom')): see the docs.
          if (!shown(dialog)) continue;
          arrivedOpen.add(dialog);
          // A dialog that is silenced where it opens stays silent when it closes: it is only remembered as opened if
          // its opening could sound.
          if (!couldSound(dialog)) continue;
          st.opened.add(dialog);
          answer(dialog, { name: 'bloom' });
        }
      }
      for (const node of r.removedNodes) {
        if (!(node instanceof Element)) continue;
        // Gone from under the pointer: arriving again sounds. Nothing removed is kept hold of.
        if (st.over && node.contains(st.over)) st.over = null;
        if (st.pending && node.contains(st.pending)) st.pending = null;
        if (st.pressed && node.contains(st.pressed)) st.pressed = undefined;
        // Silenced where it was: the place it was removed from (r.target, its former parent) may have gained
        // data-sound-off while it was open, and a removed element has lost that ancestry.
        const wasSilenced = r.target instanceof Element && r.target.closest('[data-sound-off]') !== null;
        for (const dialog of within(node, LEAVING)) {
          // The marker is used up here: the same element added again later is judged afresh.
          if (!st.opened.delete(dialog)) continue;
          if (wasSilenced && !dialog.hasAttribute('data-sound-change')) continue; // explicit attributes still win
          answer(dialog, { name: 'bloom', options: { off: true } }, true); // the fold
        }
      }
    } catch (error) {
      failed(error);
    }
  }
  const by = st.pressed ?? null;
  const pressed = (el: Element) => by !== null && (el === by || el.contains(by) || by.contains(el));
  for (const c of [...changes.filter((c) => pressed(c.el)), ...changes.filter((c) => !pressed(c.el))]) {
    try {
      c.run();
    } catch (error) {
      failed(error);
    }
  }
  for (const region of announced) {
    if (!region.textContent?.trim()) continue; // emptied, not announced
    // An urgent region sounds automatically only where a sighted visitor sees it: one hidden for screen readers
    // alone (a framework's route announcer, which reads out each new page's title) is not an alert on the page.
    // Its own data-sound-change still plays.
    try {
      answer(region, region.matches(URGENT) && shown(region) && !region.closest(ANNOUNCERS) ? { name: 'error' } : null);
    } catch (error) {
      failed(error);
    }
  }
}

// What went wrong while answering a change to the page: warned, and the rest of the batch carries on.
function failed(error: unknown) {
  console.warn(`[soundfeel] a change to the page could not be answered: ${(error as Error)?.message ?? error}`);
}

// How long a press is remembered as the cause of the state changes that follow it.
const PRESS_MEMORY_MS = 1000;
// Route announcers some frameworks add, matched by name only as a backstop: each is also visually hidden, which is
// the rule (shown(), below).
const ANNOUNCERS = '.astro-route-announcer, next-route-announcer, #__next-route-announcer__, #gatsby-announcer, #svelte-announcer';

// Whether `el` is shown to a sighted visitor: nothing around it hides it, and it renders something. Two separate
// questions, so neither calls the other: the first walks up (to the root), the second down. The rule, property by
// property, is the table in AGENTS.md ("What a sighted visitor sees decides"); keep the two in step.
function shown(el: Element): boolean {
  return !hiddenAround(el, s?.root ?? document) && rendersSomething(el);
}

// Hidden by itself or something around it, up to the root, by a property that hides a whole subtree: aria-hidden
// or inert (closest), and per element hidesItself; also inside a closed <details>, past its summary. Not
// visibility: a descendant can override it, so the element's own computed visibility answers that, in
// rendersSomething. Computed style for each element up the way; a box is read only for one that clips. Reads only,
// so a whole observer batch costs at most one layout.
function hiddenAround(el: Element, root: Node): boolean {
  if (el.closest(SUBTREE_HIDDEN)) return true;
  for (let at: Element | null = el; at; at = at === root ? null : at.parentElement) {
    if (hidesItself(at, getComputedStyle(at))) return true;
    if (at !== el && at.localName === 'details' && !(at as HTMLDetailsElement).open && !el.closest('summary')) return true;
  }
  return false;
}
const SUBTREE_HIDDEN = '[aria-hidden=true], [inert]';

// What one element's own style does to it and everything in it (no descendant can undo it), the same looking up
// (hiddenAround) or down (contentShows): not rendered (display: none), transparent (opacity 0), its content not
// rendered (content-visibility: hidden), or clipped to nothing (clip-path inset(50%) or more, a clip rect of 1 px or
// less, or a box of 1 px or less that hides its overflow).
function hidesItself(at: Element, style: CSSStyleDeclaration): boolean {
  if (style.display === 'none' || style.opacity === '0' || style.contentVisibility === 'hidden') return true;
  const inset = /^inset\((\d+(?:\.\d+)?)%\)$/.exec(style.clipPath);
  if (inset && Number(inset[1]) >= 50) return true;
  const rect = /^rect\((-?[\d.]+)px,? (-?[\d.]+)px,? (-?[\d.]+)px,? (-?[\d.]+)px\)$/.exec(style.clip);
  if (rect) {
    const [top, right, bottom, left] = rect.slice(1).map(Number);
    if (right - left <= 1 || bottom - top <= 1) return true;
  }
  if (style.display !== 'contents' && (style.overflowX !== 'visible' || style.overflowY !== 'visible')) {
    const box = at.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) return true;
  }
  return false;
}

// A box that puts something on the page: over 1 px each way, and not left of or above the page (where no
// scrolling reaches: the off-screen hiding pattern).
const onPage = (box: DOMRect) => box.width > 1 && box.height > 1 && box.right + scrollX > 0 && box.bottom + scrollY > 0;

// Whether `el` puts something on the page: its own box, if it has one and is visible (visibility hides an
// element's own box and text only); otherwise, or when the box is 1 px or less and lets its content overflow, what
// is in it (contentShows).
function rendersSomething(el: Element): boolean {
  const style = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  if (style.display !== 'contents' && style.visibility === 'visible' && onPage(box)) return true;
  // Its own box does not show (none, hidden, tiny or off the page): its content may, wherever it overflows to.
  if (style.display === 'contents' || style.visibility !== 'visible' || (style.overflowX === 'visible' && style.overflowY === 'visible'))
    return contentShows(el, style.visibility === 'visible', { left: CONTENT_LOOKS }, 0);
  return false;
}

// Whether anything inside `el` shows, walking down only (never back up to a parent): text directly in it with a
// box on the page, if `el` is visible (text has no visibility of its own); or an element in it not hidden by
// anything that hides a subtree (aria-hidden, inert, hidesItself), whose own box shows if it is visible, or whose
// content shows (examined whatever its visibility: a descendant can be visible inside a hidden one). Stops at the
// first that shows. Bounded: CONTENT_DEPTH levels and CONTENT_LOOKS nodes in all; past either it answers yes, as
// the Range over the content did before this walk (so a deep or huge tree sounds rather than being silenced by a
// limit).
const CONTENT_DEPTH = 8;
const CONTENT_LOOKS = 200;
function contentShows(el: Element, visible: boolean, budget: { left: number }, depth: number): boolean {
  if (depth > CONTENT_DEPTH) return true;
  for (const node of el.childNodes) {
    if (--budget.left < 0) return true;
    if (node.nodeType === Node.TEXT_NODE) {
      if (!visible || !node.textContent?.trim()) continue;
      const text = document.createRange();
      text.selectNodeContents(node);
      if (onPage(text.getBoundingClientRect())) return true;
      continue;
    }
    if (!(node instanceof Element) || node.matches(SUBTREE_HIDDEN)) continue;
    const style = getComputedStyle(node);
    if (hidesItself(node, style)) continue;
    const seen = style.visibility === 'visible';
    if (seen && style.display !== 'contents' && onPage(node.getBoundingClientRect())) return true;
    // Into its content when that can show past its own box: no box, overflow visible, or a hidden box whose
    // content may be visible. A visible box that clips and is not on the page holds nothing that is.
    const boxless = style.display === 'contents' || (style.overflowX === 'visible' && style.overflowY === 'visible');
    if ((boxless || !seen) && contentShows(node, seen, budget, depth + 1)) return true;
  }
  return false;
}

// What can arrive already open, and what can leave while open (a <dialog> opened by its attribute included).
const ARRIVING_OPEN = `${DIALOG}, dialog[open]`;
const LEAVING = `${DIALOG}, dialog`;
// Whether a dialog opening where it is could sound: its own attribute wins over a data-sound-off around it.
const couldSound = (dialog: Element) => dialog.hasAttribute('data-sound-change') || !dialog.closest('[data-sound-off]');

// `node` itself and everything inside it that matches `selector`.
const within = (node: Element, selector: string) => [...(node.matches(selector) ? [node] : []), ...node.querySelectorAll(selector)];

// Marks every sound switch in `scope` (the root itself included) with the current state, so it reads "pressed" to a
// screen reader and CSS can style it.
function reflect(scope: Element | Document | undefined = s?.root) {
  if (!s || !scope) return;
  const switches = scope instanceof Element ? within(scope, '[data-sound-toggle]') : scope.querySelectorAll('[data-sound-toggle]');
  for (const el of switches) el.setAttribute('aria-pressed', String(s.enabled));
}

/**
 * Starts the library: reads the visitor's stored choice, wires the
 * data-sound-* attributes under `root`, and waits for the first press or key
 * to start audio. Call it once, in the browser. Calling it again starts over
 * with the new options. On the server it does nothing.
 */
export function init(options: Omit<InitOptions, 'material'> & { material?: MaterialName } = {}): void {
  if (typeof window === 'undefined') return;
  destroy();
  const remember = options.remember ?? true;
  const stored = remember ? read() : null;
  const st: State = {
    enabled: stored === null ? (options.enabled ?? true) : stored === 'on',
    remember,
    level: finite('level', options.level ?? 1, [0, 1]),
    key: parseKey(options.key ?? 'C major'),
    root: options.root ?? document,
    allow: options.allow ?? (() => true),
    auto: options.auto ?? true,
    debug: options.debug ?? false,
    tuning: checkTuning(options.tuning ?? {}),
    material: checkMaterial(options.material ?? 'plastic'),
    answeredAt: -1e9,
    struckAt: -1e9,
    foldedAt: -1e9,
    opened: new WeakSet(),
    listeners: new AbortController(),
    unlock: new AbortController(),
    observer: new MutationObserver(observed),
    pads: new Set(),
    last: new Map(),
    kept: new Map(),
    warned: new Set(),
    active: -1e9,
    over: null,
    inputAt: 0,
    scrolledAt: -Infinity,
    pressedAt: -Infinity,
    changedAt: -Infinity,
    pending: null,
    wasAway: false,
  };
  s = st;
  st.wasAway = away(st);
  const signal = st.listeners.signal;

  // ---- presence ----
  document.addEventListener('visibilitychange', changed, { signal });
  window.addEventListener('focus', changed, { signal });
  window.addEventListener(
    'blur',
    () => {
      if (away(st) !== st.wasAway) changed();
      watchIdle();
    },
    { signal },
  );
  for (const type of ['pointermove', 'wheel', 'scroll', 'keydown']) {
    window.addEventListener(
      type,
      () => {
        st.active = performance.now();
        if (st.wasAway && !document.hidden) changed(); // back, by moving in the window
        if (!document.hasFocus()) watchIdle();
      },
      { passive: true, signal },
    );
  }

  // ---- the first gesture ----
  // 'click' and 'touchend' are here because on a touch screen a touch only counts once it ends.
  const onGesture = (e: Event) => {
    // A press on a sound switch: its own handler starts the sound (below). Were this to start it first,
    // that handler could not tell the press that woke the sound from one meant to switch it off.
    if (e.target instanceof Element && near(e.target, '[data-sound-toggle]')) return;
    unlock();
  };
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) {
    window.addEventListener(type, onGesture, { capture: true, signal: st.unlock.signal });
  }

  // ---- the attributes ----
  const root = st.root;
  root.addEventListener(
    'pointerover',
    (e) => {
      const event = e as PointerEvent;
      const el = event.target instanceof Element ? outermostHover(st, event.target) : null;
      // Mouse only: a touch has no hover, and touch scrolling sends no pointerover. Scrolling under a still mouse
      // counts: the browser reports the pointer over each new element as the page moves (at its own pace, not per
      // pixel), the element highlights, and the click follows the highlight. Once per element, and a fast run of
      // them is turned down by rapidGain like any other.
      // But content appearing under a still mouse does not (a client-side page change draws the new page's link
      // where the pointer rests): that element sounds only once the mouse moves (see pointermove below).
      if (event.pointerType === 'mouse') moved(st, event);
      if (el && el !== st.over && event.pointerType === 'mouse') {
        if (st.inputAt <= st.changedAt) st.pending = el;
        else hover(st, el);
      }
      if (el !== st.over && el !== st.pending) st.pending = null;
      st.over = el;
    },
    { signal },
  );
  root.addEventListener(
    'pointermove',
    (e) => {
      const event = e as PointerEvent;
      if (event.pointerType !== 'mouse' || !moved(st, event)) return;
      if (st.pending && st.pending === st.over) hover(st, st.pending);
      st.pending = null;
    },
    { signal },
  );
  // The visitor scrolling (a wheel, or the keys that scroll) moves the page under a still mouse on purpose: what
  // arrives under it sounds. A page scrolling itself (to the top after a page change) does not count.
  window.addEventListener('wheel', () => scrolled(st), { passive: true, signal });
  window.addEventListener('touchmove', () => scrolled(st), { passive: true, signal });
  window.addEventListener('keydown', (e) => SCROLL_KEYS.has(e.key) && scrolled(st), { signal });
  // What the visitor pressed, so a press that changes several states sounds the one they pressed (see observed).
  for (const type of ['pointerdown', 'keydown'])
    root.addEventListener(
      type,
      (e) => {
        if (!(e.target instanceof Element)) return;
        st.pressedAt = performance.now();
        st.pressed = e.target;
        clearTimeout(st.forget);
        st.forget = setTimeout(() => (st.pressed = undefined), PRESS_MEMORY_MS);
      },
      { capture: true, signal },
    );
  // Leaving the root (or the window) forgets the hover element, so coming straight back to it sounds again.
  root.addEventListener(
    'pointerout',
    (e) => {
      const to = (e as PointerEvent).relatedTarget;
      if (!(to instanceof Node) || !root.contains(to)) st.over = st.pending = null;
    },
    { signal },
  );
  // A press is decided as its click starts (capture, at the root), while the pressed element is still where it was
  // pressed, and acted on as the click bubbles back (so a page that stops the click still silences it, as before).
  // See `decide` and `act` below.
  root.addEventListener('click', (e) => presses.set(e, decide(st, e)), { capture: true, signal });
  root.addEventListener('click', (e) => act(e), { signal });
  root.addEventListener(
    'change',
    (e) => {
      if (!(e.target instanceof Element)) return;
      const el = near(e.target, '[data-sound-change]');
      const input = e.target as HTMLInputElement;
      if (el) answer(el, null, input.type === 'checkbox' && !input.checked);
      else autoAnswer(e.target, changeChoice(e.target));
    },
    { signal },
  );
  // A slider with few steps ticks at each one (auto.ts decides which sliders).
  root.addEventListener(
    'input',
    (e) => {
      const el = e.target instanceof Element ? e.target : null;
      const choice = el && !near(el, '[data-sound-change]') ? inputChoice(el) : null;
      if (el && choice && isAuto(st, el, choice.name)) playAs(choice.name, modifiers(el), el);
    },
    { signal },
  );
  // A submit the browser refused because a field is invalid. 'invalid' does not bubble, hence capture.
  root.addEventListener('invalid', (e) => e.target instanceof Element && autoAnswer(e.target, { name: 'error' }), { capture: true, signal });
  // Drag and drop: lifting a draggable element, and landing on a drop target.
  root.addEventListener(
    'dragstart',
    (e) => {
      const el = e.target instanceof Element ? near(e.target, '[draggable=true]') : null;
      if (el && isAuto(st, el, 'pickup')) playAs('pickup', modifiers(el), el);
    },
    { signal },
  );
  root.addEventListener('drop', (e) => e.target instanceof Element && autoAnswer(e.target, { name: 'knock' }), { signal });
  st.observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true, attributeFilter: STATES });
  reflect();
}

// ---- presses ----
// A click is decided at capture and played at bubble. Decided at capture because by bubble the page's handler may
// have changed the element: a close button that removed itself with its dialog, a nav link marked current that lost
// its data-sound-press. Read then, and only then: the target (for a press inside a shadow root, its host, as in
// 0.2.0), the switch, data-sound-press and the sound it names, the press element, its state attributes
// (pressClicks), its own attributes, data-sound-off and disabling (isAuto), and its data-sound-* options. Read later
// on purpose: the live instance and its settings (at bubble), and what was played since the press (in the timer).
// The decision is data kept with its own event, in one map for the module, not per instance: a click dispatched
// inside another's handler (a hidden file input's .click()) has its own entry, a stopped click holds nothing, and a
// handler that calls init() again (or destroy() then init()) has its press played by the new instance, as 0.2.0's
// bubble listener did. After destroy() alone no listener is left, so nothing plays.
type Press = { toggle: true } | { toggle?: false; el: Element; name: string | false; options: PlayOptions; clicks: boolean; pressed: number };
// null: decided at capture that the press plays nothing (kept, so the bubble step does not decide again).
const presses = new WeakMap<Event, Press | null>();

function decide(st: State, e: Event): Press | null {
  if (!(e.target instanceof Element)) return null;
  if (near(e.target, '[data-sound-toggle]')) return { toggle: true };
  // The closest data-sound-press wins, even around an element automatic mode would click for: a wrapper that
  // says what its contents play is obeyed.
  const explicit = near(e.target, '[data-sound-press]');
  const el = explicit ?? (st.auto ? near(e.target, PRESS) : null);
  if (!el) return null;
  // A button with a state of its own sounds through its state change, so it does not click (pressClicks).
  const clicks = !explicit && pressClicks(el);
  if (!explicit && !isAuto(st, el, clicks ? DEFAULTS.press : undefined)) return null;
  return { el, name: explicit ? named(el, 'press') : false, options: modifiers(el), clicks, pressed: e.timeStamp };
}

function act(e: Event) {
  const st = s;
  if (!st) return;
  // A press no capture listener saw (the handler called init() for the first time, or widened the root to reach
  // it) is decided now, as it bubbles, as 0.2.0 decided every press.
  const p = presses.has(e) ? presses.get(e) : decide(st, e);
  presses.delete(e);
  if (!p) return;
  if (p.toggle) {
    // Sound is on but has not started yet (browsers wait for a first press, and this is it): start it and leave it
    // on. Otherwise pressing a silent "sound on" switch would turn it off.
    if (st.enabled && st.ctx?.state !== 'running') unlock();
    else setEnabled(!st.enabled);
    return;
  }
  const { el, name, options, clicks, pressed } = p;
  if (!name && !st.auto) return; // automatic mode turned off by an init() in the handler
  // An element's own press sound is its on version (off: false, so a site's tuning cannot turn it into its off).
  if (name) playAs(name, { ...options, off: false }, el);
  // The click waits a moment: if this press opens a dialog, changes a state, fails validation, or the page's own
  // handler plays a sound (play('copy') in an onclick), that sound is the answer instead (one sound per action).
  // Some of those come before the click reaches the root (the observer runs between the page's listeners and ours),
  // some after (a form's default action), so the test is against the event's own time, which is before both. 10 ms,
  // not 0: WebKit closes a <dialog> from a method=dialog form in a task after the click, and that task can come after
  // a 0 ms timer. 10 ms is far below what anyone hears as a delay.
  // Except the fold (fold, or bloom's off): it starts quiet and is meant to be paired with a struck sound on the same
  // press, so it does not count as the answer. When only folds were asked for since the press, the click plays with
  // them: on a button (a dialog it closed, or its handler's play('fold')), a button with a state whose state change
  // made no sound of its own, and an element whose own data-sound-press is a fold. The click is another sound than
  // the fold, so not a repeat of it, and it does not set answeredAt.
  setTimeout(() => {
    if (s !== st) return;
    const answered = st.struckAt >= pressed;
    const paired = st.foldedAt >= pressed;
    // A click played as a fold's pair is not another press's answer (`pair`), so two presses close together each
    // keep theirs.
    if (!answered && (clicks || paired)) playAs(DEFAULTS.press, options, el, paired);
    else if (clicks) trace(st, DEFAULTS.press, el, 'replaced by the sound this press caused');
  }, PRESS_WAIT_MS);
}

/**
 * Plays one sound. Silent, without error, when sound is off, before the
 * visitor's first press or key, while they are away, or when `allow` says no.
 * Calls init() with defaults if it has not been called.
 */
export function play(name: SoundName | (string & {}), options: PlayOptions = {}): void {
  playAs(name, options);
}

// play(), with the element that asked for the sound when it was the library's own wiring (for the debug log). `pair`:
// the click the library adds to a fold on a press, which does not count as answering any press (see the click handler).
function playAs(name: string, options: PlayOptions, from?: Element, pair = false): void {
  if (typeof window === 'undefined') return;
  if (!s) init();
  const st = s!;
  const def = lookup(name);
  if (!def) {
    // Once per name, and at most WARNED_NAMES names: attribute values can be anything, and this must not grow.
    if (!st.warned.has(name) && st.warned.size < WARNED_NAMES) {
      console.warn(`[soundfeel] Unknown sound "${name}". Core sounds: ${Object.keys(sounds).join(', ')}; the extended catalogue's need import 'soundfeel/more' first; or add your own with define().`);
      st.warned.add(name);
    }
    return;
  }
  // The site's tuning for this sound, under whatever the call gives (an attribute that is absent gives undefined).
  const o: PlayOptions = { ...st.tuning.get(name) };
  for (const [k, v] of Object.entries(options)) if (v !== undefined) (o as Record<string, unknown>)[k] = v;
  if (isFold(def, o.off)) st.foldedAt = performance.now();
  else if (!pair) st.struckAt = performance.now();
  if (!st.enabled) return trace(st, name, from, 'sound is off');
  if (away(st)) return trace(st, name, from, 'the visitor is away (tab hidden, or window unfocused and idle)');
  if (!st.allow()) return trace(st, name, from, 'allow() returned false');
  if (!st.engine) unlock(); // play() called from your own click handler before our listeners saw a gesture
  const waiting = 'audio has not started (it starts at the first press or key)';
  if (!st.engine || !st.ctx) return trace(st, name, from, waiting);
  // A context the browser has not let run yet would play this late, all at once: skip it unless in a gesture.
  if (st.ctx.state !== 'running' && !activated()) return trace(st, name, from, waiting);

  try {
    const checked = checkOptions(o); // throws on a value that is not a finite number: warned below
    // A fast repeat is the same sound at the same note, as it will be played: an explicit chord wins over the note,
    // and a note is a rounded degree, 1 when not given. A chord played as several calls (one sound, different
    // notes) is not a repeat.
    const now = performance.now();
    const same = `${name} ${checked.chord?.length ? checked.chord.join(' ') : Math.round(checked.note ?? 1)}`;
    if (st.last.size > 256) st.last.clear(); // bounded: chords from code can be any strings
    const gain = rapidGain(now - (st.last.get(same) ?? -Infinity));
    if (gain === 0) return trace(st, name, from, 'the same sound played a moment ago');
    st.last.set(same, now);
    const samples = rendered(st, name, def, checked, st.ctx.sampleRate);
    if (gain !== 1) for (let i = 0; i < samples.length; i++) samples[i] *= gain;
    st.engine.play(samples, checked.wet ?? def.wet);
    trace(st, name, from);
  } catch (error) {
    console.warn(`[soundfeel] play("${name}"): ${(error as Error).message}`); // a bad option (say, a misspelt chord note) must not break the page
  }
}

// A render that takes longer than a frame (SLOW_MS: the long sustained pads and fanfares, a handful of sounds) is
// kept and played again for the same sound, options, key, material and rate, so only its first play blocks the page.
// Those sounds are long and smooth: the per-play variation a new seed gives is not worth the wait. Bounded, the
// least recently played let go first. A copy is played, as playAs scales what it plays.
const SLOW_MS = 16;
const KEPT_RENDERS = 8;
function rendered(st: State, name: string, def: AnySound, checked: PlayOptions, sampleRate: number): Float32Array {
  const id = `${name} ${JSON.stringify(checked)} ${JSON.stringify(st.key)} ${st.material} ${sampleRate}`;
  const kept = st.kept.get(id);
  if (kept && kept.def === def) {
    st.kept.delete(id);
    st.kept.set(id, kept);
    return kept.samples.slice();
  }
  const started = performance.now();
  const samples = def.render(checked, { key: st.key, material: st.material, sampleRate, seed: (plays++ * 7919 + Math.random() * 1e9) | 0 });
  if (performance.now() - started > SLOW_MS) {
    st.kept.set(id, { def, samples: samples.slice() });
    if (st.kept.size > KEPT_RENDERS) st.kept.delete(st.kept.keys().next().value!);
  }
  return samples;
}

/** Turns sound on or off, as a sound switch does, and remembers the choice if `remember` is on. */
export function setEnabled(on: boolean): void {
  if (typeof window === 'undefined') return;
  if (!s) init();
  const st = s!;
  st.enabled = on;
  if (st.remember) write(on);
  reflect();
  if (on) unlock(); // inside a gesture this starts audio at once; otherwise it waits for the next one
  changed();
}

/** Whether sound is on (the visitor's choice, not whether audio has started yet). */
export function isEnabled(): boolean {
  return s?.enabled ?? false;
}

/** Sets the master level, 0 to 1 (clamped; throws a RangeError if not a finite number). */
export function setLevel(level: number): void {
  const checked = finite('level', level, [0, 1]);
  if (!s) return;
  s.level = checked;
  s.engine?.setLevel(s.level);
}

/** Changes the key for sounds played from now on. Throws if the key cannot be read. */
export function setKey(key: Key): void {
  const scale = parseKey(key); // checked first: a bad key throws whether or not init() has run
  if (s) s.key = scale;
}

/** Changes what the mechanical sounds are made of, for sounds played from now on. */
export function setMaterial(material: MaterialName): void {
  const checked = checkMaterial(material); // checked first, as setKey
  if (s) s.material = checked;
}

// Each sound's tuning is checked at init, so a value that is not a finite number shows at once, not at every play.
function checkTuning(tuning: Partial<Record<string, PlayOptions>>): Map<string, PlayOptions> {
  const out = new Map<string, PlayOptions>();
  for (const [name, o] of Object.entries(tuning)) if (o) out.set(name, checkOptions(o));
  return out;
}


export type PadOptions = {
  /** The chord's scale degree in the current key. Default 1. */
  note?: number;
  /** An explicit chord instead, low to high, as note names. */
  chord?: string[];
  /** 1 is as designed (very quiet). There is a ceiling, whatever is asked. */
  level?: number;
};
export type PadHandle = { setLevel(level: number): void; stop(): void };

/**
 * Starts a pad: a soft held chord that slowly drifts, under everything else.
 * It sounds while sound is on and the visitor is here, and comes back by
 * itself after a mute or a visit elsewhere. Call stop() when it is done.
 */
export function pad(options: PadOptions = {}): PadHandle {
  if (typeof window === 'undefined') return { setLevel() {}, stop() {} };
  if (!s) init();
  const st = s!;
  const notes = options.chord?.length
    ? checkChord(options.chord).map(noteHz)
    : chordIn(st.key, Math.round(finite('note', options.note ?? 1, OPTION_RANGES.note)), PAD_LOW, 4);
  const p: Pad = { notes, level: PAD_LEVEL * finite('level', options.level ?? 1, OPTION_RANGES.level) };
  st.pads.add(p);
  changed();
  return {
    setLevel(level) {
      p.level = PAD_LEVEL * finite('level', level, OPTION_RANGES.level);
      p.voice?.setLevel(p.level);
    },
    stop() {
      st.pads.delete(p);
      p.voice?.stop();
      p.voice = undefined;
    },
  };
}

/** Removes every listener, stops every sound and closes the audio context. init() can be called again after. */
export function destroy(): void {
  if (!s) return;
  s.listeners.abort();
  s.unlock.abort();
  s.observer.disconnect();
  clearTimeout(s.idle);
  clearTimeout(s.forget);
  s.engine?.close();
  s = undefined;
}
