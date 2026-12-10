'use client';

import { useEffect, useRef, useState } from 'react';
import { Moon, Sun } from '@/components/shared/glyphs';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { saveTheme, type LandingTheme } from './theme';
import styles from './LandingHeader.module.css';

type DocumentWithTransitions = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Light/dark switch for the landing page. The landing root's data-theme
 * attribute is the source of truth (set before paint by THEME_BOOT_SCRIPT);
 * this reads it on mount and flips it. Where the browser supports view
 * transitions the whole page cross-fades instead of snapping.
 */
export default function ThemeToggle() {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [theme, setTheme] = useState<LandingTheme | null>(null);

  useEffect(() => {
    const root = buttonRef.current?.closest<HTMLElement>('[data-landing-root]');
    const current = root?.dataset.theme;
    if (current === 'light' || current === 'dark') setTheme(current);
  }, []);

  const toggle = () => {
    const root = buttonRef.current?.closest<HTMLElement>('[data-landing-root]');
    if (!root) return;
    const next: LandingTheme = root.dataset.theme === 'light' ? 'dark' : 'light';
    const apply = () => {
      root.dataset.theme = next;
    };

    const doc = document as DocumentWithTransitions;
    if (doc.startViewTransition && !prefersReducedMotion()) doc.startViewTransition(apply);
    else apply();

    saveTheme(next);
    setTheme(next);
  };

  const label = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';

  return (
    <button ref={buttonRef} type="button" className={styles.themeToggle} onClick={toggle} aria-label={label} title={label}>
      {theme === 'light' ? <Moon size={17} strokeWidth={1.75} aria-hidden="true" /> : <Sun size={17} strokeWidth={1.75} aria-hidden="true" />}
    </button>
  );
}
