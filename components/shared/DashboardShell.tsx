'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@/lib/utils';
import styles from './DashboardShell.module.css';

export interface NavItem {
  label: string;
  href: string;
}

/** A labeled section of nav items — e.g. admin's "Creators" vs "Campaigns". */
export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Nav entries can mix standalone links (e.g. admin's Dashboard, sitting
 *  above any group) with labeled groups — a portal with nothing to group
 *  just passes an all-NavItem array, unchanged from before. */
export type NavEntry = NavItem | NavGroup;

function isGroup(entry: NavEntry): entry is NavGroup {
  return 'items' in entry;
}

export default function DashboardShell({
  portalLabel,
  navItems,
  sessionName,
  sessionEmail,
  onLogout,
  pageTitle,
  pageSub,
  glass,
  children,
}: {
  portalLabel: string;
  navItems: NavEntry[];
  sessionName: string;
  sessionEmail: string;
  /** A server action. Rendered inside a form so the shell stays a Server Component. */
  onLogout: () => Promise<void>;
  pageTitle: string;
  pageSub?: string;
  /** Creator/brand portals opt into the glass treatment (see app/globals.css's
   *  `.glass`) — admin keeps the original flat look, so this is off by default. */
  glass?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();

  const renderLink = (item: NavItem) => (
    <Link key={item.href} href={item.href} className={cx(styles.link, pathname === item.href && styles.linkActive)}>
      {item.label}
    </Link>
  );

  return (
    <div className={cx(styles.shell, glass && styles.shellGlass)}>
      <aside className={cx(styles.sidebar, glass && 'glass')}>
        <div className={styles.brand}>
          <span className={styles.wordmark}>
            blackcoffee<span>.</span>
          </span>
          <span className={styles.portalLabel}>{portalLabel}</span>
        </div>

        <nav className={styles.nav} aria-label={`${portalLabel} navigation`}>
          {navItems.map((entry) =>
            isGroup(entry) ? (
              <div key={entry.label} className={styles.navGroup}>
                <p className={styles.navGroupLabel}>{entry.label}</p>
                {entry.items.map(renderLink)}
              </div>
            ) : (
              renderLink(entry)
            )
          )}
        </nav>

        <div className={styles.footer}>
          <p className={styles.session}>{sessionName}</p>
          <p className={styles.sessionEmail}>{sessionEmail}</p>
          <form action={onLogout}>
            <button type="submit" className={styles.link}>
              Log out
            </button>
          </form>
        </div>
      </aside>

      <main className={styles.main}>
        <div className={styles.pageHead}>
          <div>
            <h1 className={styles.pageTitle}>{pageTitle}</h1>
            {pageSub && <p className={styles.pageSub}>{pageSub}</p>}
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
