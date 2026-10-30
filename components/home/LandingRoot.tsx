'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { THEME_BOOT_SCRIPT, resolveTheme } from './theme';
import styles from './HomePage.module.css';

/**
 * The landing theme's root: every --lp-* token, the light/dark switch, and
 * the shared form tokens re-pointed at the landing palette. Used by the
 * landing page and by everything that should look like it: the login and
 * auth pages and the creator, brand and admin portals.
 *
 * It carries data-theme. THEME_BOOT_SCRIPT sets it before first paint on a
 * full page load; the effect below covers arriving by client-side
 * navigation, where an inline script never runs. suppressHydrationWarning
 * is for that pre-hydration attribute only.
 */
export default function LandingRoot({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (root && !root.dataset.theme) root.dataset.theme = resolveTheme();
  }, []);

  return (
    <div ref={rootRef} className={styles.root} data-landing-root suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      {children}
    </div>
  );
}
