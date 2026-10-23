'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutGroup } from 'motion/react';
import SmoothScroll from '@/components/motion/SmoothScroll';
import LandingHeader from './LandingHeader';
import LandingHero from './LandingHero';
import LandingBrands from './LandingBrands';
import LandingServices from './LandingServices';
import LandingProcess from './LandingProcess';
import LandingCreators from './LandingCreators';
import LandingContact from './LandingContact';
import LandingFooter from './LandingFooter';
import { THEME_BOOT_SCRIPT, resolveTheme } from './theme';
import type { Reel } from './hero3d/reels';
import styles from './HomePage.module.css';

/**
 * The blackcoffee network landing page. The loader and the hero are one 3D
 * scene (LandingHero → hero3d/HeroScene). Two signals come out of it:
 * `loaderCleared` (the brand word flies into the header's wordmark, which
 * is what the LayoutGroup is for) and `chromeReady` (header and headline
 * start while the ring is still settling).
 *
 * The root carries data-theme. THEME_BOOT_SCRIPT sets it before first
 * paint on a full page load; the effect below covers arriving here by
 * client-side navigation, where an inline script never runs.
 * suppressHydrationWarning is for that pre-hydration attribute only.
 */
export default function HomePage({ reels }: { reels: Reel[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [loaderCleared, setLoaderCleared] = useState(false);
  const [chromeReady, setChromeReady] = useState(false);

  const onLoaderCleared = useCallback(() => setLoaderCleared(true), []);
  const onChromeReady = useCallback(() => setChromeReady(true), []);

  useEffect(() => {
    const root = rootRef.current;
    if (root && !root.dataset.theme) root.dataset.theme = resolveTheme();
  }, []);

  return (
    <LayoutGroup>
      <div ref={rootRef} className={styles.root} data-landing-root suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <SmoothScroll />

        <LandingHeader loaderCleared={loaderCleared} chromeReady={chromeReady} />
        <main>
          <LandingHero
            reels={reels}
            chromeReady={chromeReady}
            onLoaderCleared={onLoaderCleared}
            onChromeReady={onChromeReady}
          />
          <LandingBrands />
          <LandingServices />
          <LandingProcess />
          <LandingCreators reel={reels[1] ?? reels[0] ?? null} />
          <LandingContact />
        </main>
        <LandingFooter />
      </div>
    </LayoutGroup>
  );
}
