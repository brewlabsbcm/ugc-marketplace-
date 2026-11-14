import type { ReactNode } from 'react';
import Link from 'next/link';
import LandingRoot from '@/components/home/LandingRoot';
import ThemeToggle from '@/components/home/ThemeToggle';
import Wordmark from '@/components/home/Wordmark';
import { ROUTES } from '@/lib/routes';
import styles from './LegalPage.module.css';

/**
 * The privacy policy and terms, in the landing page's theme: the same
 * wordmark bar, light/dark switch and footer as the rest of the public
 * site, a contents list, and readable text width.
 */
export default function LegalFrame({
  title,
  updated,
  contents,
  children,
}: {
  title: string;
  updated: string;
  /** Section headings, in order; each section's h2 has id s1, s2, ... */
  contents: string[];
  children: ReactNode;
}) {
  return (
    <LandingRoot>
      <div className={styles.page}>
        <header className={styles.top}>
          <Link href={ROUTES.home} className={styles.brand} aria-label="blackcoffee network, home">
            <Wordmark />
          </Link>
          <nav className={styles.topNav} aria-label="Site">
            <Link href={ROUTES.home}>Creators</Link>
            <Link href={ROUTES.brands}>Brands</Link>
            <Link href={ROUTES.login}>Log in</Link>
            <ThemeToggle />
          </nav>
        </header>

        <div className={styles.layout}>
          <aside className={styles.toc}>
            <p className={styles.tocTitle}>On this page</p>
            <ol>
              {contents.map((heading, i) => (
                <li key={heading}>
                  <a href={`#s${i + 1}`}>{heading.replace(/^\d+\.\s*/, '')}</a>
                </li>
              ))}
            </ol>
          </aside>

          <main className={styles.body}>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.updated}>{updated}</p>
            {children}
          </main>
        </div>

        <footer className={styles.footer}>
          <span>&copy; {new Date().getFullYear()} Blackcoffee Media LLP</span>
          <nav className={styles.footerNav} aria-label="Legal">
            <Link href={ROUTES.privacy}>Privacy</Link>
            <Link href={ROUTES.terms}>Terms</Link>
            <a href="mailto:brew@blackcoffee.media">brew@blackcoffee.media</a>
          </nav>
        </footer>
      </div>
    </LandingRoot>
  );
}
