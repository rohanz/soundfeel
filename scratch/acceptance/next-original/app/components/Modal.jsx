'use client';
import { useEffect } from 'react';

// A hand-made modal: rendered only while open, so it mounts and unmounts with each use.
export default function Modal({ project, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={project.title} onClick={(e) => e.stopPropagation()}>
        <h2>{project.title}</h2>
        <p>
          Made in {project.material} in {project.year}. Available to order in other woods.
        </p>
        <button type="button" onClick={onClose}>close</button>
      </div>
    </div>
  );
}
