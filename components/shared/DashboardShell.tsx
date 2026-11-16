'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Activity,
  BadgeCheck,
  Briefcase,
  CircleUser,
  ClipboardList,
  FileText,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Settings,
  Store,
  Users,
  Video,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import LandingRoot from '@/components/home/LandingRoot';
import ThemeToggle from '@/components/home/ThemeToggle';
import Wordmark from '@/components/home/Wordmark';
import { cx } from '@/lib/utils';
import styles from './DashboardShell.module.css';

/** Icons by name: the shell is rendered from Server Components, which can
 *  only pass plain data, so items name their icon instead of passing it. */
const ICONS = {
  home: Home,
  dashboard: LayoutDashboard,
  search: Search,
  briefcase: Briefcase,
  campaigns: ClipboardList,
  profile: CircleUser,
  settings: Settings,
  users: Users,
  store: Store,
  brief: FileText,
  inbox: Inbox,
  approvals: BadgeCheck,
  leads: Megaphone,
  health: Activity,
  earnings: Wallet,
  video: Video,
} satisfies Record<string, LucideIcon>;

export type NavIcon = keyof typeof ICONS;

export interface NavItem {
  label: string;
  href: string;
  icon?: NavIcon;
  /** A count shown beside the label (e.g. approvals waiting), hidden at 0. */
  badge?: number;
  /** Also highlighted on pages under these paths, or whose path contains
   *  any of `within`, unless it contains any of `except`. Without these,
   *  only `href` itself highlights it. */
  under?: string[];
  within?: string[];
  except?: string[];
  /**
   * Pages inside this section, shown under it only while the section is open
   * (its link was followed). Used only where a section has several pages of
   * its own. A child is highlighted when its path matches and every query
   * value in its address is the current one; a child with no query is the
   * section's default page.
   */
  children?: { label: string; href: string; badge?: number }[];
}

/** A labeled section of nav items. */
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export type NavEntry = NavItem | NavGroup;

function isGroup(entry: NavEntry): entry is NavGroup {
  return 'items' in entry;
}

function isActive(item: NavItem, pathname: string): boolean {
  if (pathname === item.href) return true;
  if (item.except?.some((part) => pathname.includes(part))) return false;
  return Boolean(
    item.under?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
      item.within?.some((part) => pathname.includes(part))
  );
}

/** Is this sub-page the one showing? Same path, and every query value in its own address is the current one. */
function isChildActive(child: { href: string }, siblings: { href: string }[], pathname: string, params: URLSearchParams): boolean {
  const [path, query = ''] = child.href.split('?');
  if (pathname !== path) return false;
  const wanted = new URLSearchParams(query);
  if ([...wanted.keys()].length > 0) return [...wanted.entries()].every(([k, v]) => params.get(k) === v);
  // The default page: none of its siblings on the same path claims the current query.
  return !siblings.some((s) => s !== child && s.href.split('?')[0] === path && s.href.includes('?') && isChildActive(s, [], pathname, params));
}

/**
 * The frame of every portal: creator, brand and admin. Rendered once by
 * each portal's layout, so moving between pages doesn't redraw it.
 *
 * - From 961px: a full-height sidebar with the nav, who is signed in, the
 *   theme switch and Log out.
 * - Below: a top bar with the wordmark and a menu button that slides the
 *   same sidebar in. `tabs` (creator, brand) also adds a bottom tab bar for
 *   the main pages, the way phone apps work.
 */
export default function DashboardShell({
  portalLabel,
  navItems,
  tabs,
  sessionName,
  sessionEmail,
  sessionRole,
  onLogout,
  glass,
  navExtra,
  children,
}: {
  portalLabel: string;
  navItems: NavEntry[];
  /** Up to five items for the phone tab bar. */
  tabs?: NavItem[];
  sessionName: string;
  sessionEmail?: string;
  /** Shown under the name, e.g. "Owner" in admin. */
  sessionRole?: string;
  /** A server action, rendered as a form so it works before hydration. */
  onLogout: () => Promise<void>;
  glass?: boolean;
  /** Something above the nav links, e.g. admin's search. */
  navExtra?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  // A link in the menu was followed: close it.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebarRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const renderLink = (item: NavItem) => {
    const Icon = item.icon ? ICONS[item.icon] : null;
    const active = isActive(item, pathname);
    const link = (
      <Link
        key={item.href}
        href={item.href}
        className={cx(styles.link, active && styles.linkActive)}
        aria-current={active && !item.children ? 'page' : undefined}
        aria-expanded={item.children ? active : undefined}
      >
        {Icon && <Icon size={17} strokeWidth={1.8} aria-hidden="true" className={styles.linkIcon} />}
        <span className={styles.linkLabel}>{item.label}</span>
        {Boolean(item.badge) && (
          <span className={styles.badge} aria-label={`${item.badge} waiting`}>
            {item.badge}
          </span>
        )}
      </Link>
    );
    // A section with its own pages opens them under it, only while you're in it.
    if (!item.children || !active) return link;
    return (
      <div key={item.href} className={styles.section}>
        {link}
        <ul className={styles.subnav} aria-label={`${item.label} pages`}>
          {item.children.map((child) => {
            const current = isChildActive(child, item.children!, pathname, search);
            return (
              <li key={child.href}>
                <Link href={child.href} className={cx(styles.subLink, current && styles.subLinkActive)} aria-current={current ? 'page' : undefined}>
                  <span>{child.label}</span>
                  {Boolean(child.badge) && <span className={styles.badge}>{child.badge}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const initials = sessionName
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <LandingRoot>
      <div className={cx(styles.shell, glass && styles.shellGlass, tabs && styles.withTabs)}>
        <a href="#portal-main" className={styles.skip}>
          Skip to content
        </a>

        <header className={styles.topbar}>
          <Link href={(tabs?.[0] ?? (navItems.find((e) => !isGroup(e)) as NavItem | undefined))?.href ?? '/'} className={styles.topbarBrand} aria-label={`${portalLabel} home`}>
            <Wordmark />
          </Link>
          <span className={styles.topbarLabel}>{portalLabel}</span>
          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen(true)}
            aria-expanded={menuOpen}
            aria-controls="portal-sidebar"
            aria-label="Open menu"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </header>

        {menuOpen && <div className={styles.scrim} onClick={() => setMenuOpen(false)} aria-hidden="true" />}

        <aside
          ref={sidebarRef}
          id="portal-sidebar"
          className={cx(styles.sidebar, glass && 'glass', menuOpen && styles.sidebarOpen)}
          aria-label={`${portalLabel} menu`}
        >
          <div className={styles.brand}>
            <Wordmark />
            <span className={styles.portalLabel}>{portalLabel}</span>
            <button type="button" className={styles.closeButton} onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <X size={20} aria-hidden="true" />
            </button>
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
            <div className={styles.who}>
              <span className={styles.avatar} aria-hidden="true">
                {initials || '?'}
              </span>
              <div className={styles.whoText}>
                <p className={styles.session}>{sessionName}</p>
                {(sessionRole || sessionEmail) && <p className={styles.sessionEmail}>{sessionRole ?? sessionEmail}</p>}
              </div>
            </div>
            <div className={styles.footerRow}>
              <form action={onLogout}>
                <button type="submit" className={styles.logout}>
                  <LogOut size={16} aria-hidden="true" />
                  Log out
                </button>
              </form>
              <ThemeToggle />
            </div>
          </div>
        </aside>

        <main id="portal-main" className={styles.main} tabIndex={-1}>
          {children}
        </main>

        {tabs && (
          <nav className={styles.tabbar} aria-label={`${portalLabel} sections`}>
            {tabs.slice(0, 5).map((item) => {
              const Icon = item.icon ? ICONS[item.icon] : null;
              const active = isActive(item, pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cx(styles.tab, active && styles.tabActive)}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className={styles.tabIconWrap}>
                    {Icon && <Icon size={20} strokeWidth={1.8} aria-hidden="true" />}
                    {Boolean(item.badge) && <span className={styles.tabDot} aria-label={`${item.badge} waiting`} />}
                  </span>
                  <span className={styles.tabLabel}>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </LandingRoot>
  );
}
