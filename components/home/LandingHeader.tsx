'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import Wordmark from './Wordmark';
import { BRAND_LAYOUT_ID } from './hero3d/constants';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import styles from './LandingHeader.module.css';

export type LandingTab = 'creator' | 'brand';

const TABS: { key: LandingTab | 'login'; label: string; href: string }[] = [
  { key: 'creator', label: 'Creator', href: ROUTES.home },
  { key: 'brand', label: 'Brand', href: ROUTES.forBrands },
  { key: 'login', label: 'Login', href: ROUTES.login },
];

/**
 * `blackcoffee. / Creator / Brand / Login` — a light paper bar, serif
 * tabs, the active one black with a thin blue rule under it.
 *
 * On the creator landing page the wordmark is held as an invisible
 * placeholder while the hero loader is up; when the loader clears, its
 * own brand word unmounts and this one mounts with the same layoutId in
 * the same commit, and Motion flies one into the other. Pages with no
 * loader (the brand landing page) just leave both flags at their default.
 */
export default function LandingHeader({
  active,
  loaderCleared = true,
  chromeReady = true,
}: {
  active: LandingTab;
  loaderCleared?: boolean;
  chromeReady?: boolean;
}) {
  return (
    <header className={cx(styles.bar, styles.header, !loaderCleared && styles.headerOpaque)}>
      <Link href={ROUTES.home} className={styles.logoLink} aria-label="Blackcoffee Creator Network, home">
        {loaderCleared ? (
          <motion.span
            layoutId={BRAND_LAYOUT_ID}
            transition={{ duration: 0.9, ease: [0.5, 0, 0.15, 1] }}
            style={{ display: 'inline-flex' }}
          >
            <Wordmark />
          </motion.span>
        ) : (
          <span style={{ display: 'inline-flex', visibility: 'hidden' }}>
            <Wordmark />
          </span>
        )}
      </Link>

      <nav className={cx(styles.tabs, chromeReady && styles.tabsReady)} aria-label="Primary">
        {TABS.map((tab) => (
          <Fragment key={tab.key}>
            <span className={styles.slash} aria-hidden="true">
              /
            </span>
            <Link
              href={tab.href}
              className={cx(styles.tab, tab.key === active && styles.tabActive)}
              aria-current={tab.key === active ? 'page' : undefined}
            >
              {tab.label}
            </Link>
          </Fragment>
        ))}
      </nav>
    </header>
  );
}
