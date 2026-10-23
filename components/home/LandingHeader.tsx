'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import Wordmark from './Wordmark';
import ThemeToggle from './ThemeToggle';
import { BRAND_LAYOUT_ID } from './hero3d/constants';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import landing from './landing.module.css';
import styles from './LandingHeader.module.css';

const SECTIONS = [
  { href: '#services', label: 'Services' },
  { href: '#process', label: 'How it works' },
  { href: '#creators', label: 'For creators' },
];

/**
 * Wordmark left; section links, theme switch, log in and the one primary
 * action right. Clear over the hero, frosted once the page moves.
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

        <div className={cx(styles.chrome, chromeReady && styles.chromeReady)}>
          <nav className={styles.nav} aria-label="Sections">
            {SECTIONS.map((section) => (
              <a key={section.href} href={section.href} className={styles.navLink}>
                {section.label}
              </a>
            ))}
          </nav>
          <ThemeToggle />
          <Link href={ROUTES.login} className={cx(styles.navLink, styles.login)}>
            Log in
          </Link>
          <a href="#contact" className={cx(landing.button, landing.primary, styles.cta)}>
            <span className={styles.ctaLong}>Start a campaign</span>
            <span className={styles.ctaShort}>Contact us</span>
          </a>
        </div>
      </div>
    </header>
  );
}
