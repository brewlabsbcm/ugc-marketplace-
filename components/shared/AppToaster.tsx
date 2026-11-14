'use client';

import { useEffect, useState } from 'react';
import { Toaster } from 'sileo';

type Theme = 'light' | 'dark';

/** Toast fills, the inverse of the page so a toast always stands out. */
const FILL: Record<Theme, string> = { dark: '#f4f4f0', light: '#0b0b0b' };

function currentTheme(): Theme {
  const root = document.querySelector<HTMLElement>('[data-landing-root]');
  const theme = root?.dataset.theme;
  if (theme === 'light' || theme === 'dark') return theme;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

/**
 * The one toast viewport for the whole site, mounted in app/layout.tsx.
 * Fire toasts through lib/toast.ts, never by importing sileo directly.
 *
 * Sileo draws each toast as an SVG and sets its colour as an SVG attribute,
 * where CSS variables don't resolve, so the fill is picked here. It follows
 * the site's light/dark switch (the landing root's data-theme): a light
 * toast on the dark theme, a dark one on the light theme.
 */
export function AppToaster() {
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    setTheme(currentTheme());
    const observer = new MutationObserver(() => setTheme(currentTheme()));
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  // Sileo's "dark" theme means dark text, for a light fill, and the reverse.
  return <Toaster position="top-center" theme={theme === 'dark' ? 'dark' : 'light'} options={{ fill: FILL[theme], duration: 4000 }} />;
}
