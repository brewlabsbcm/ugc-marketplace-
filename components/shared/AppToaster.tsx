'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Toaster } from 'sileo';
import { toast } from '@/lib/toast';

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

  // A toast left by the server before a redirect (logged in, logged out):
  // show it once on the page that opens, then clear it (lib/flash.ts).
  const pathname = usePathname();
  useEffect(() => {
    const raw = document.cookie.split('; ').find((c) => c.startsWith('bcn_flash='));
    if (!raw) return;
    document.cookie = 'bcn_flash=; Max-Age=0; path=/';
    try {
      const flash = JSON.parse(decodeURIComponent(raw.slice('bcn_flash='.length))) as { kind: 'success' | 'info'; title: string; description?: string };
      // Next tick, so the toaster is mounted before the first toast.
      window.setTimeout(() => (flash.kind === 'success' ? toast.success(flash.title, flash.description) : toast.info(flash.title, flash.description)), 50);
    } catch {
      /* a malformed note is just skipped */
    }
  }, [pathname]);

  // Sileo's "dark" theme means dark text, for a light fill, and the reverse.
  return <Toaster position="top-center" theme={theme === 'dark' ? 'dark' : 'light'} options={{ fill: FILL[theme], duration: 4000 }} />;
}
