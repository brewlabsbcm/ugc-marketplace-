import type { ReactNode } from 'react';
import Link from 'next/link';
import LandingRoot from '@/components/home/LandingRoot';
import ThemeToggle from '@/components/home/ThemeToggle';
import Wordmark from '@/components/home/Wordmark';
import { ROUTES } from '@/lib/routes';
import styles from './AuthPageShell.module.css';

/** The creator and brand auth pages (login, signup, passwords) and the
 *  application form, on the landing theme: its palette, wordmark and
 *  light/dark switch. */
export default function AuthPageShell({
  title,
  footer,
  children,
}: {
  title: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <LandingRoot>
      <div className={styles.page}>
        <div className={styles.top}>
          <Link href={ROUTES.home} className={styles.brand} aria-label="blackcoffee network, home">
            <Wordmark />
          </Link>
          <ThemeToggle />
        </div>
        <div className={styles.body}>
          <div className={`container ${styles.inner}`}>
            <h1 className={`display ${styles.title}`}>{title}</h1>
            {children}
            {footer && <div className={styles.foot}>{footer}</div>}
          </div>
        </div>
      </div>
    </LandingRoot>
  );
}
