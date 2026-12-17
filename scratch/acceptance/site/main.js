// Theme switch and the contact form. No build step.
const theme = document.querySelector('#theme');
if (theme) {
  theme.checked = localStorage.getItem('theme') === 'dark';
  document.documentElement.classList.toggle('dark', theme.checked);
  theme.addEventListener('change', () => {
    document.documentElement.classList.toggle('dark', theme.checked);
    localStorage.setItem('theme', theme.checked ? 'dark' : 'light');
  });
}

const form = document.querySelector('#contact');
if (form) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const note = document.querySelector('#form-note');
    const email = form.elements.email.value;
    // A pretend server: addresses at example.com are "rejected".
    setTimeout(() => {
      const ok = !email.endsWith('@example.com');
      if (ok) { note.textContent = 'Thanks, message sent.'; form.reset(); }
      else note.textContent = 'Sorry, that address was refused.';
      // sound.js listens for this to play the outcome; nothing happens if sound is not loaded.
      form.dispatchEvent(new CustomEvent('contact:result', { detail: { ok } }));
    }, 400);
  });
}

const more = document.querySelector('#load-more');
if (more) {
  more.addEventListener('click', () => {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = '<h3><a href="#" data-sound-hover="detent">Older project</a></h3><p>Loaded on demand.</p><p class="tags"><a href="#">archive</a></p>';
    document.querySelector('.cards').append(card);
  });
}
