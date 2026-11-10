'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import LandingRoot from '@/components/home/LandingRoot';
import ThemeToggle from '@/components/home/ThemeToggle';
import Wordmark from '@/components/home/Wordmark';
import { cx } from '@/lib/utils';
import styles from './DashboardShell.module.css';

export interface NavItem {
  label: string;
  href: string;
  /** A count shown beside the label (e.g. approvals waiting), hidden at 0. */
  badge?: number;
  /** Also highlighted on pages under these paths, or whose path contains
   *  any of `within`, unless it contains any of `except`. Without these,
   *  only `href` itself highlights it. */
  under?: string[];
  within?: string[];
  except?: string[];
}

function isActive(item: NavItem, pathname: string): boolean {
  if (pathname === item.href) return true;
  if (item.except?.some((part) => pathname.includes(part))) return false;
  return Boolean(
    item.under?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
      item.within?.some((part) => pathname.includes(part))
  );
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
  navExtra,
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
  /** Something above the nav links, e.g. admin's search. */
  navExtra?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();

  const renderLink = (item: NavItem) => (
    <Link key={item.href} href={item.href} className={cx(styles.link, isActive(item, pathname) && styles.linkActive)}>
      {item.label}
      {Boolean(item.badge) && (
        <span className={styles.badge} aria-label={`${item.badge} waiting`}>
          {item.badge}
        </span>
      )}
    </Link>
  );

  // The landing theme root: the portals share the landing page's palette,
  // type, wordmark and light/dark switch.
  return (
    <LandingRoot>
      <div className={cx(styles.shell, glass && styles.shellGlass)}>
        <aside className={cx(styles.sidebar, glass && 'glass')}>
          <div className={styles.brand}>
            <Wordmark />
            <span className={styles.portalLabel}>{portalLabel}</span>
          </div>

          {navExtra}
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
            <div className={styles.footerRow}>
              <form action={onLogout}>
                <button type="submit" className={styles.link}>
                  Log out
                </button>
              </form>
              <ThemeToggle />
            </div>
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
    </LandingRoot>
  );
}
