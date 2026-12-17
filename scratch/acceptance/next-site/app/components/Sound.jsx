'use client';
import { useEffect } from 'react';
import { init, destroy } from 'soundfeel';

// Interface sound for the whole site (soundfeel). Started once in the root layout, which persists across
// client-side navigation, so the listeners survive page changes.
// - enabled: false: silent for first-time visitors until they press the sound switch (the choice is remembered).
// - material 'wood': the mechanical clicks are modelled as wood, to suit a furniture maker's site.
// - Most sounds come from automatic mode (nav hover, buttons, checkboxes, tabs, <details>, the project dialog).
//   The few exceptions are marked with data-sound-* attributes where they are rendered.
// To turn all sound off, remove <Sound /> from app/layout.jsx; to quieten it, add `level` (0..1) to init().
export default function Sound() {
  useEffect(() => {
    init({ key: 'F major', material: 'wood', enabled: false });
    return destroy;
  }, []);
  return (
    <button type="button" className="sound-toggle" data-sound-toggle aria-label="sound">
      sound
    </button>
  );
}
