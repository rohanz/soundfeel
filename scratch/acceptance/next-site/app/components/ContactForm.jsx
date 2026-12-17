'use client';
import { useState } from 'react';
import { play } from 'soundfeel';

export default function ContactForm() {
  const [status, setStatus] = useState('');
  async function submit(e) {
    e.preventDefault();
    setStatus('Sending…');
    const res = await fetch('/api/contact', { method: 'POST', body: new FormData(e.currentTarget) });
    setStatus(res.ok ? 'Thanks, message sent.' : 'Sorry, that did not go through.');
    // The polite status line is silent in automatic mode, so the outcome is sounded here. The request takes
    // over 300 ms, so the send button keeps its automatic click and the outcome follows it.
    play(res.ok ? 'success' : 'error');
    if (res.ok) e.target.reset();
  }
  return (
    <form onSubmit={submit}>
      <label>
        email <input name="email" type="email" required />
      </label>
      <label>
        message <textarea name="message" required />
      </label>
      <button type="submit">send</button>
      <p aria-live="polite">{status}</p>
    </form>
  );
}
