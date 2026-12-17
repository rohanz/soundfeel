import Link from 'next/link';
import ThemeToggle from './components/ThemeToggle';
import './globals.css';

export const metadata = { title: 'Ines Okafor, furniture' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="site">
          <Link href="/" className="name">Ines Okafor</Link>
          <nav>
            <Link href="/">work</Link>
            <Link href="/about">about</Link>
            <Link href="/contact">contact</Link>
          </nav>
          <ThemeToggle />
        </header>
        <main>{children}</main>
        <footer>
          <a href="https://example.com/instagram">instagram</a> · <a href="mailto:studio@example.com">email</a>
        </footer>
      </body>
    </html>
  );
}
