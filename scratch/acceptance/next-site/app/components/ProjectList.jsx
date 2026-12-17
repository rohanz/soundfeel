'use client';
import { useState } from 'react';
import Link from 'next/link';
import Modal from './Modal';

export default function ProjectList({ projects }) {
  const [items, setItems] = useState(projects);
  const [shown, setShown] = useState(() => new Set(projects.map((p) => p.material)));
  const [open, setOpen] = useState(null);
  const materials = [...new Set(projects.map((p) => p.material))];

  const toggle = (m) =>
    setShown((s) => {
      const next = new Set(s);
      next.has(m) ? next.delete(m) : next.add(m);
      return next;
    });

  return (
    <section>
      <div className="filters">
        {materials.map((m) => (
          <label key={m}>
            <input type="checkbox" checked={shown.has(m)} onChange={() => toggle(m)} /> {m}
          </label>
        ))}
      </div>
      <ul className="cards">
        {items
          .filter((p) => shown.has(p.material))
          .map((p) => (
            <li className="card" key={p.id}>
              <h3>
                <Link href={`/about#${p.id}`}>{p.title}</Link>
              </h3>
              <p>
                {p.material}, {p.year}
              </p>
              <button type="button" onClick={() => setOpen(p)}>details</button>{' '}
              {/* Hiding brushes the card aside: a swish instead of the plain click. */}
              <button
                type="button"
                data-sound-press="dismiss"
                onClick={() => setItems((xs) => xs.filter((x) => x.id !== p.id))}
              >
                hide
              </button>
            </li>
          ))}
      </ul>
      {open && <Modal project={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
