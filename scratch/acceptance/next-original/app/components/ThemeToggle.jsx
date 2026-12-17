'use client';
import { useEffect, useState } from 'react';

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  return (
    <button type="button" aria-pressed={dark} onClick={() => setDark(!dark)}>
      dark
    </button>
  );
}
