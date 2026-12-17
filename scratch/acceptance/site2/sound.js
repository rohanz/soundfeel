// Interface sound (detent 0.1.0, copied from its package into vendor/detent/).
// A module script, kept apart from main.js so the theme switch and the form still work when a page is
// opened from disk (file://), where browsers refuse module scripts. Then this file never runs and the
// sound switch stays hidden.
//
// Automatic mode does most of it: nav and card-title links click on hover, buttons click on press,
// the theme checkbox sounds like a switch, the FAQ <details> rise and fall, a submit refused by the
// browser's own validation plays `error`. Choices made without the owner:
// - off until the visitor turns it on (sound on a portfolio is a surprise);
// - wood, because she is a cabinetmaker working in ash and walnut;
// - C major (the default; only the FAQ swells and the success cue are tuned);
// - the same on touch devices and with reduced motion (no `allow` policy).
import { init, play } from './vendor/detent/detent.min.js';

init({ key: 'C major', material: 'wood', enabled: false });

const toggle = document.querySelector('[data-sound-toggle]');
if (toggle) toggle.hidden = false;

// The contact form's answer arrives after a pretend request (main.js); the polite status line is
// silent in automatic mode because it cannot tell good news from bad, so sound the outcome here.
document.querySelector('#contact')?.addEventListener('contact:result', (e) => {
  play(e.detail.ok ? 'success' : 'error');
});
