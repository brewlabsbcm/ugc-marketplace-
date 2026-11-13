'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import Wordmark from './Wordmark';
import ThemeToggle from './ThemeToggle';
import { BRAND_LAYOUT_ID } from './hero3d/constants';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import { ViewLink, useLandingView } from './landingView';
import landing from './landing.module.css';
import styles from './LandingHeader.module.css';

/**
 * Wordmark and the Creators / Brands / Login tabs
 * left; theme switch and the one action for the side being shown right. Creator and Brand switch the page's view (Creator is
 * the default); the active one carries the accent and underline. Clear
 * over the hero, frosted once the page moves.
 *
 * While the hero loader is up the wordmark is held as an invisible
 * placeholder; when the loader clears, its own brand word unmounts and
 * this one mounts with the same layoutId in the same commit, and Motion
 * flies one into the other. The rest of the bar waits for `chromeReady`.
 */
export default function LandingHeader({
  loaderCleared,
  chromeReady,
}: {
  loaderCleared: boolean;
  chromeReady: boolean;
}) {
  const [scrolled, setScrolled] = useState(false);
  const { view } = useLandingView();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={cx(styles.bar, styles.header, scrolled && styles.solid, !loaderCleared && styles.opaque)}>
      <div className={cx(landing.shell, styles.inner)}>
        <a href="#top" className={styles.logoLink} aria-label="blackcoffee network, back to top">
          {loaderCleared ? (
            <motion.span
              layoutId={BRAND_LAYOUT_ID}
              transition={{ duration: 0.9, ease: [0.5, 0, 0.15, 1] }}
              className={styles.logoSlot}
            >
              <Wordmark />
            </motion.span>
          ) : (
            <span className={cx(styles.logoSlot, styles.logoHeld)}>
              <Wordmark />
            </span>
          )}
        </a>

        <nav className={cx(styles.tabs, styles.chrome, chromeReady && styles.chromeReady)} aria-label="Primary">
          <ViewLink
            view="creator"
            className={cx(styles.tab, view === 'creator' && styles.tabActive)}
            aria-current={view === 'creator' ? 'location' : undefined}
          >
            Creators
          </ViewLink>
          <span className={styles.slash} aria-hidden="true">
            /
          </span>
          <ViewLink
            view="brand"
            className={cx(styles.tab, view === 'brand' && styles.tabActive)}
            aria-current={view === 'brand' ? 'location' : undefined}
          >
            Brands
          </ViewLink>
          <span className={styles.slash} aria-hidden="true">
            /
          </span>
          <Link href={ROUTES.login} className={styles.tab}>
            Login
          </Link>
        </nav>

        <div className={cx(styles.chrome, styles.actions, chromeReady && styles.chromeReady)}>
          <ThemeToggle />
          {/* One action, for the side being shown: creators apply, brands
              send a brief. */}
          {view === 'creator' ? (
            <Link href={ROUTES.becomeCreator} className={cx(landing.button, landing.primary, styles.cta)}>
              <span className={styles.ctaLong}>Apply now</span>
              <span className={styles.ctaShort}>Apply</span>
            </Link>
          ) : (
            <ViewLink view="brand" anchor="contact" className={cx(landing.button, landing.primary, styles.cta)}>
              <span className={styles.ctaLong}>Send your brief</span>
              <span className={styles.ctaShort}>Contact us</span>
            </ViewLink>
          )}
        </div>
      </div>
    </header>
  );
}
