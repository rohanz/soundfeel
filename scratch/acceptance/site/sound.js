// Interface sound (detent, copied from the package's dist/detent.min.js; MIT, see detent.LICENSE).
// Where sounds go is set by data-sound-* attributes in the HTML; this file only starts the library and
// plays the contact form's outcome. To silence the whole site, remove the <script src="sound.js"> tags;
// to make it quieter, pass a `level` below 1 to init().
//
// Kept separate from main.js on purpose: a module script does not load from file://, and main.js (theme,
// form) must keep working when the pages are opened directly from disk. Sound needs the site to be served.
import { init, play } from './detent.min.js';

// Off until the visitor turns it on with the header switch (the cautious default for a portfolio).
init({ key: 'C major', enabled: false });

// main.js dispatches 'contact:result' when the pretend server answers. Only proven sounds are used here
// (the package's `success`/`error` cues were not yet auditioned by ear): a chime for sent, a falling
// glide for refused. The Send button has no press sound, so each submit makes one sound, not two.
document.querySelector('#contact')?.addEventListener('contact:result', (e) => {
  play(e.detail.ok ? 'tinkle' : 'settle');
});
