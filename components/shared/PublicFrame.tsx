import type { ReactNode } from 'react';
import Link from 'next/link';
import LandingRoot from '@/components/home/LandingRoot';
import ThemeToggle from '@/components/home/ThemeToggle';
import Wordmark from '@/components/home/Wordmark';
import { ROUTES } from '@/lib/routes';
import styles from './PublicFrame.module.css';

/** A bare page in the landing theme: the wordmark bar and the light/dark
 *  switch. For the site-wide 404 and error pages. */
export default function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <LandingRoot>
      <div className={styles.page}>
        <header className={styles.bar}>
          <Link href={ROUTES.home} className={styles.logo} aria-label="blackcoffee network, home">
            <Wordmark />
          </Link>
          <ThemeToggle />
        </header>
        <main className={styles.main}>{children}</main>
      </div>
    </LandingRoot>
  );
}
