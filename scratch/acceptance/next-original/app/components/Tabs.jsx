'use client';
import { useState } from 'react';

const TABS = {
  studio: 'A shared workshop by the river, with a bench room and a finishing room.',
  process: 'Green woodworking where it suits the piece; everything else by hand tool.',
  press: 'Featured in two regional design shows.',
};

export default function Tabs() {
  const [tab, setTab] = useState('studio');
  return (
    <div>
      <div role="tablist">
        {Object.keys(TABS).map((t) => (
          <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <p role="tabpanel">{TABS[tab]}</p>
    </div>
  );
}
