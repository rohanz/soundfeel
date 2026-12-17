import Link from 'next/link';
import ThemeToggle from './components/ThemeToggle';
import Sound from './components/Sound';
import './globals.css';

export const metadata = { title: 'Ines Okafor, furniture' };

// Sound on the section links: they navigate client-side, so a press sound is not cut off. Each section swells
// into its own chord in the site's key (work 1, about 4, contact 5). data-sound-hover keeps the hover click that
// automatic mode would give a header link, since an element's own data-sound-* attributes replace automatic mode.
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="site">
          <Link href="/" className="name" data-sound-hover="detent" data-sound-press="fold" data-sound-note="1">
            Ines Okafor
          </Link>
          <nav>
            <Link href="/" data-sound-hover="detent" data-sound-press="fold" data-sound-note="1">work</Link>
            <Link href="/about" data-sound-hover="detent" data-sound-press="fold" data-sound-note="4">about</Link>
            <Link href="/contact" data-sound-hover="detent" data-sound-press="fold" data-sound-note="5">contact</Link>
          </nav>
          <div className="toggles">
            <ThemeToggle />
            <Sound />
          </div>
        </header>
        <main>{children}</main>
        <footer>
          <a href="https://example.com/instagram">instagram</a> · <a href="mailto:studio@example.com">email</a>
        </footer>
      </body>
    </html>
  );
}
