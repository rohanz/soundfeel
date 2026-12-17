// Automatic mode: what an ordinary element sounds like, decided by what it is
// (its element type, role and ARIA state, never its class names), so a site
// gets tasteful sound from init() alone. page.ts calls these; they only read
// the element they are given.
//
// The choices follow the library's own guidance:
// - One hover sound (detent), and only on links that are navigation: links in
//   a nav, menu or the page's header, and links that are (or hold) a heading,
//   which is how card titles are marked up. Links inside running text, and
//   footer links, are silent: a paragraph that clicks as you read is noise.
//   Whether a link goes to another site makes no difference.
// - Links get hover and never press: a link that loads a new page cuts any
//   press sound off, and one sound per element is the rule.
// - Buttons get press and never hover, for the same reason. A button with a
//   state (pressed, expanded, a tab, a switch) sounds through its state change
//   instead, so a toggle answers with a switch sound, not a click.
// - State changes use the switch family; opening and closing use the swells.
// - Nothing for continuous movement: typing, focus, scrolling, fine sliders.
import type { PlayOptions } from './sounds';

export type Choice = { name: string; options?: PlayOptions };

const LINK = ':is(a[href], [role=link])';
const HEADING = 'h1, h2, h3, h4, h5, h6';
// The page's own header, not one inside an article or section (an article's header holds author and date links).
const SITE_HEADER = 'header:not(:is(article, section, aside, main) header), [role=banner]';
const NAVIGATION = `:is(nav, [role=navigation], [role=menu], [role=menubar], ${SITE_HEADER})`;

/**
 * Whether `el` sounds when the pointer arrives on it: a menu item, or a link in navigation, in a heading, or holding
 * one. `inside` says whether an ancestor found counts: only those inside the root init() was given do, so a root
 * placed inside a page's <nav> does not make its links navigation. (No :has(), so it works in every browser.)
 */
export function hovers(el: Element, inside: (ancestor: Element | null) => boolean): boolean {
  if (el.matches('[role=menuitem]')) return true;
  if (!el.matches(LINK)) return false;
  // Search from the parent: the link must be inside navigation or a heading, not be one itself (an
  // <h2 role=link> is not a link in a heading). closest() finds the nearest; if that is outside the root, none is inside.
  const up = el.parentElement;
  return (
    inside(up?.closest(NAVIGATION) ?? null) || inside(up?.closest(HEADING) ?? null) || el.querySelector(HEADING) !== null
  );
}

/** Elements that sound when pressed: buttons without a state of their own. */
export const PRESS =
  'button, [role=button], input[type=button], input[type=submit], input[type=reset], input[type=image]';
// Buttons that have a state sound when it changes (stateChoice), so their press is silent.
const STATEFUL = '[aria-pressed], [aria-expanded], [role=tab], [role=switch], [role=checkbox], [role=radio]';
const BUTTON = 'button, [role=button]';

/** Whether a press on `el` (matched by PRESS) should click. */
export const pressClicks = (el: Element) => !el.matches(STATEFUL);

/** What a form control's change event plays, or null. */
export function changeChoice(el: Element): Choice | null {
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox') return { name: 'toggle', options: { off: !el.checked } };
    if (el.type === 'radio') return { name: 'tap' };
    return null; // text, number, date, range (see inputChoice): typing and dragging are continuous
  }
  return el instanceof HTMLSelectElement ? { name: 'tap' } : null;
}

// A slider with this many steps or fewer is a dial with detents, and each step sounds; finer ones are continuous.
const MAX_TICKED_STEPS = 20;

/** What an input event plays (a slider moving a step), or null. */
export function inputChoice(el: Element): Choice | null {
  if (!(el instanceof HTMLInputElement) || el.type !== 'range') return null;
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const step = el.step === 'any' ? 0 : Number(el.step || 1);
  return step > 0 && (max - min) / step <= MAX_TICKED_STEPS ? { name: 'tick' } : null;
}

/** What a change of a state attribute (aria-*, open) plays, or null. `on` is the new state. */
export function stateChoice(el: Element, attribute: string, on: boolean): Choice | null {
  const off = { off: !on };
  switch (attribute) {
    case 'open':
      if (el.localName === 'details') return { name: 'lift', options: off }; // rises open, falls closed
      if (el.localName === 'dialog') return { name: 'bloom', options: off }; // blooms open, folds closed
      return null;
    case 'aria-expanded': // a disclosure or menu button
      return el.matches(BUTTON) ? { name: 'lift', options: off } : null; // not comboboxes: they open as you type
    case 'aria-pressed':
      return el.matches(BUTTON) ? { name: 'toggle', options: off } : null;
    case 'aria-checked':
      if (el.matches('[role=switch], [role=checkbox], [role=menuitemcheckbox]')) return { name: 'toggle', options: off };
      return on && el.matches('[role=radio], [role=menuitemradio]') ? { name: 'tap' } : null;
    case 'aria-selected': // only the tab gaining selection: the one losing it is the same action
      return on && el.matches('[role=tab]') ? { name: 'tap' } : null;
  }
  return null;
}

/** Live regions: their content changing is an announcement. */
export const LIVE = '[role=alert], [role=status], [role=log], [aria-live]:not([aria-live=off])';
/** The live regions automatic mode sounds for: urgent ones, which by convention carry problems. */
export const URGENT = '[role=alert], [aria-live=assertive]';
/** Dialogs that appear by being added to the page (a <dialog> opens with its open attribute instead). */
export const DIALOG = '[role=dialog], [role=alertdialog]';
